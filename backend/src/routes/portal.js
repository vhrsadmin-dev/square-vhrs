/* Client portal: a client signs in to Square and shares cases, with or without documents. They arrive in CRT Intake; CRT processes them. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { isClient, clientRecord } from '../clientaccess.js';
import { UNSORTED, unpack, store } from '../docfiles.js';
import { rulesFor } from '../docrules.js';
import { parse, fail, event, lockCand, readFields, findDuplicates, createCandidate, candidateLock, refreshDocs, cleanReq } from '../workflow.js';

export const portalRouter = Router();
const wrap = f => async (req, res, next) => { if (!isClient(req.user) || !req.user.client_code) return res.status(403).json({ error: 'This page is for client accounts.' }); try { await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
/* our stages in the client's words */
const SHOWN = { crt: 'Received', tl: 'Collecting documents', docs: 'Collecting documents', collected: 'Data entry', entry: 'Data entry', verify: 'In verification', qc: 'In verification', done: 'Completed' };

portalRouter.get('/portal/cases', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT w.*, (SELECT COUNT(*) FROM wf_documents d WHERE d.cand_id = w.cand_id) n, (SELECT COUNT(*) FROM wf_documents d WHERE d.cand_id = w.cand_id AND d.status IN (\'Received\',\'Not needed\')) got, (SELECT COUNT(*) FROM documents x WHERE x.cand_id = w.cand_id AND x.check_key = \'doc:unsorted\') loose FROM wf_candidates w WHERE w.client_code = ? ORDER BY w.created_at DESC, w.cand_id DESC LIMIT 1000', [req.user.client_code]);
  const mine = req.user.role_id === 'clientuser' ? rows.filter(r => r.created_by === req.user.id) : rows;     // Client User: only what they submitted
  const rule = await rulesFor(pool, req.user.client_code), keys = String(req.query.keys || '').split(',').filter(k => /^doc:[a-z0-9-]{1,55}$/.test(k)).slice(0, 100);     // which documents are mandatory for this client
  res.set('Cache-Control', 'no-store');
  res.json({ rules: Object.fromEntries(keys.map(k => [k, rule(k)])), rows: mine.map(w => ({ id: w.cand_id, name: w.name, emp: w.emp_code, status: w.on_hold ? 'On hold' : SHOWN[w.stage], withDocs: !!w.docs_available, docs: +w.n, docsDone: +w.got, loose: +w.loose, by: w.created_by === req.user.id ? 'You' : w.channel === 'BGV Portal' ? w.created_name : 'Voltech', at: w.created_at })) });
}));

/* { documents: true|false, fields, checks, req } → one case. Files follow one by one (below), so a large set never fails as a whole */
portalRouter.post('/portal/cases', wrap(async (req, res) => {
  const b = req.body || {}, code = req.user.client_code, { f, e } = readFields(b.fields || {});
  if (!f.contact) e.contact ||= 'Enter the contact number'; if (!f.email) e.email ||= 'Enter the email ID';
  if (Object.keys(e).length) fail(409, 'Check the highlighted fields.', { fields: e });
  const out = await candidateLock(async c => {
    const [[r]] = await c.query('SELECT doc FROM clients WHERE rec_key = ? AND deleted = 0', [code]), cl = r && parse(r.doc);
    if (!cl || cl.status !== 'Active') fail(409, 'Your organisation is not active in Square. Contact Voltech.');
    /* only checks that are set up for this client */
    const [[cc]] = await c.query("SELECT doc FROM collection_docs WHERE name = 'CLIENT_CHECKS'"), have = new Set((parse(cc?.doc) || {})[code] || []);
    const checks = (Array.isArray(b.checks) ? b.checks : []).filter(k => k && have.has(k.form));
    if (!checks.length) fail(409, 'No checks are set up for your organisation yet. Contact Voltech.');
    const { blocks, warns } = await findDuplicates(c, code, null, f);
    if (Object.keys(blocks).length) fail(409, 'This candidate was already submitted.', { fields: blocks });
    /* a match at another client is never shown here: CRT sees it on the case */
    const made = await createCandidate(c, { fields: f, client: code, clientName: cl.name, checks, req: cleanReq(b.req), source: 'BGV Portal', channel: 'BGV Portal', docsAvailable: !!b.documents, stage: 'crt', dupReason: warns.length ? warns.map(w => `${w.name} (${w.id}): ${w.why}`).join('; ').slice(0, 480) : '', user: req.user });
    await event(c, { cand: made.id, action: 'New case from the client portal', note: `${made.doc.name} · ${cl.name} · ${b.documents ? 'with documents' : 'without documents'}`, act: 'workflow.mail', user: req.user });
    return made;
  });
  res.json({ ok: true, record: { k: out.id, p: out.pos, d: clientRecord(out.doc) } });
}));

/* { key, name, data }: a file of one document, or key "doc:unsorted" for everything together. A ZIP is opened here: its PDFs and images are kept, the rest is
   named in `skipped`. Data Entry sorts them */
portalRouter.post('/portal/cases/:id/files', wrap(async (req, res) => {
  const { key, name, data } = req.body || {}, { files, skipped } = unpack(name, Buffer.from(String(data || '').replace(/^data:[^,]*,/, ''), 'base64'));
  await tx(async c => {
    const w = await lockCand(c, req.params.id);
    if (w.client_code !== req.user.client_code || (req.user.role_id === 'clientuser' && w.created_by !== req.user.id)) fail(404, 'Case not found.');
    if (w.stage !== 'crt') fail(409, 'Our team is already working on this case. Send further documents by email.');
    const [[d]] = key === UNSORTED ? [[{ doc_name: 'To be sorted' }]] : await c.query('SELECT doc_name FROM wf_documents WHERE cand_id = ? AND doc_key = ?', [w.cand_id, String(key)]); if (!d) fail(400, 'Choose which document this is.');
    await store(c, w.cand_id, String(key), files, req.user.id);
    await event(c, { cand: w.cand_id, action: 'Document uploaded by the client', note: `${d.doc_name} · ${String(name || 'document').slice(0, 200)}${files.length > 1 ? ` (${files.length} files)` : ''}`, act: '-', user: req.user });
    await refreshDocs(c, w, req.user);
  });
  res.json({ ok: true, files: files.length, skipped });
}));
