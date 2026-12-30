/* Client portal: a client signs in to Square and shares cases, with or without documents. They arrive in CRT Intake; CRT processes them. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { isClient, clientRecord } from '../clientaccess.js';
import { UNSORTED, unpack, store } from '../docfiles.js';
import { rulesFor } from '../docrules.js';
import { PART, BULK_MAX, listZip } from '../clientzips.js';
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

/* the client, and only the checks that are set up for it */
async function setup(c, code, b) {
  const [[r]] = await c.query('SELECT doc FROM clients WHERE rec_key = ? AND deleted = 0', [code]), cl = r && parse(r.doc);
  if (!cl || cl.status !== 'Active') fail(409, 'Your organisation is not active in Square. Contact Voltech.');
  const [[cc]] = await c.query("SELECT doc FROM collection_docs WHERE name = 'CLIENT_CHECKS'"), have = new Set((parse(cc?.doc) || {})[code] || []), checks = (Array.isArray(b.checks) ? b.checks : []).filter(k => k && have.has(k.form));
  if (!checks.length) fail(409, 'No checks are set up for your organisation yet. Contact Voltech.');
  return { code, name: cl.name, checks, req: cleanReq(b.req), docs: !!b.documents };
}
const readCase = x => { const { f, e } = readFields(x || {}); if (!f.contact) e.contact ||= 'Enter the contact number'; if (!f.email) e.email ||= 'Enter the email ID'; return { f, e }; };
/* one case → { made } or { blocks }. A match at another client is never shown here: CRT sees it on the case */
async function addCase(c, S, f, user) {
  const { blocks, warns } = await findDuplicates(c, S.code, null, f); if (Object.keys(blocks).length) return { blocks };
  return { made: await createCandidate(c, { fields: f, client: S.code, clientName: S.name, checks: S.checks, req: S.req, source: 'BGV Portal', channel: 'BGV Portal', docsAvailable: S.docs, stage: 'crt', dupReason: warns.length ? warns.map(w => `${w.name} (${w.id}): ${w.why}`).join('; ').slice(0, 480) : '', user }) };
}
/* { documents: true|false, fields, checks, req } → one case. Files follow one by one (below), so a large set never fails as a whole */
portalRouter.post('/portal/cases', wrap(async (req, res) => {
  const b = req.body || {}, { f, e } = readCase(b.fields); if (Object.keys(e).length) fail(409, 'Check the highlighted fields.', { fields: e });
  const out = await candidateLock(async c => {
    const S = await setup(c, req.user.client_code, b), { made, blocks } = await addCase(c, S, f, req.user); if (blocks) fail(409, 'This candidate was already submitted.', { fields: blocks });
    await event(c, { cand: made.id, action: 'New case from the client portal', note: `${made.doc.name} · ${S.name} · ${S.docs ? 'with documents' : 'without documents'}`, act: 'workflow.mail', user: req.user });
    return made;
  });
  res.json({ ok: true, record: { k: out.id, p: out.pos, d: clientRecord(out.doc) } });
}));
/* { documents, checks, req, rows: [fields] } from the Excel template → a case per correct row; the others come back with the reason */
portalRouter.post('/portal/cases/bulk', wrap(async (req, res) => {
  const b = req.body || {}, rows = Array.isArray(b.rows) ? b.rows : []; if (!rows.length) fail(400, 'The list has no candidates.'); if (rows.length > 300) fail(400, 'Upload at most 300 candidates at a time.');
  const errors = {}, records = [];
  await candidateLock(async c => {
    const S = await setup(c, req.user.client_code, b);
    for (const [i, x] of rows.entries()) { const { f, e } = readCase(x), r = Object.keys(e).length ? { blocks: e } : await addCase(c, S, f, req.user); if (r.blocks) errors[i] = r.blocks; else records.push({ i, k: r.made.id, p: r.made.pos, d: clientRecord(r.made.doc) }); }
    if (records.length) await event(c, { action: 'New cases from the client portal', note: `${S.name} · ${records.length} candidate${records.length === 1 ? '' : 's'} from an Excel list · ${S.docs ? 'with documents' : 'without documents'}`, act: 'workflow.mail', user: req.user });
  });
  res.json({ ok: true, records, errors });
}));

/* a ZIP with the documents of many candidates → CRT. { name, size, note } → parts of 4 MB → finish */
const mineZip = async (req, st) => { const [[z]] = await pool.query('SELECT * FROM wf_client_zips WHERE id = ? AND created_by = ? AND client_code = ?', [+req.params.id, req.user.id, req.user.client_code]); if (!z || (st && z.status !== st)) fail(404, 'This upload was not found. Start it again.'); return z; };
const dropZip = async id => { await pool.query('DELETE FROM wf_client_zip_parts WHERE zip_id = ?', [id]); await pool.query('DELETE FROM wf_client_zips WHERE id = ?', [id]); };
portalRouter.get('/portal/zips', wrap(async (req, res) => {
  const [r] = await pool.query(`SELECT id, file_name name, size_bytes size, docs, note, status, created_name \`by\`, created_at at FROM wf_client_zips WHERE client_code = ? AND status <> 'uploading'${req.user.role_id === 'clientuser' ? ' AND created_by = ?' : ''} ORDER BY id DESC LIMIT 200`, [req.user.client_code, req.user.id]);
  res.set('Cache-Control', 'no-store'); res.json({ rows: r.map(z => ({ ...z, status: z.status === 'done' ? 'Completed' : 'Received' })) });
}));
portalRouter.post('/portal/zips', wrap(async (req, res) => {
  const name = String(req.body?.name || '').replace(/[\\/\r\n\0]/g, '_').trim().slice(-255), size = Number(req.body?.size), note = String(req.body?.note || '').trim().slice(0, 1000);
  if (!/\.zip$/i.test(name)) fail(400, 'Choose a ZIP file.'); if (!Number.isInteger(size) || size < 22) fail(400, 'The file is empty.'); if (size > BULK_MAX) fail(413, 'A ZIP file can be up to 300 MB. Split it into several ZIP files.');
  const [[r]] = await pool.query('SELECT doc FROM clients WHERE rec_key = ? AND deleted = 0', [req.user.client_code]), cl = r && parse(r.doc); if (!cl || cl.status !== 'Active') fail(409, 'Your organisation is not active in Square. Contact Voltech.');
  const [old] = await pool.query("SELECT id FROM wf_client_zips WHERE status = 'uploading' AND (created_at < UTC_TIMESTAMP() - INTERVAL 1 DAY OR (created_by = ? AND created_at < UTC_TIMESTAMP() - INTERVAL 3 HOUR))", [req.user.id]); for (const o of old) await dropZip(o.id);     // uploads that broke off
  const [x] = await pool.query('INSERT INTO wf_client_zips (client_code, client_name, file_name, size_bytes, note, created_by, created_name, created_at) VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP())', [req.user.client_code, cl.name, name, size, note || null, req.user.id, req.user.name]);
  res.json({ id: x.insertId, part: PART });
}));
portalRouter.put('/portal/zips/:id/parts/:n', wrap(async (req, res) => {
  const z = await mineZip(req, 'uploading'), n = +req.params.n, parts = Math.ceil(z.size_bytes / PART); if (!Number.isInteger(n) || n < 0 || n >= parts) fail(400, 'Unknown part.');
  const buf = Buffer.from(String(req.body?.data || '').replace(/^data:[^,]*,/, ''), 'base64'); if (buf.length !== (n === parts - 1 ? z.size_bytes - n * PART : PART)) fail(400, 'A part of the file did not arrive completely.');
  await pool.query('REPLACE INTO wf_client_zip_parts (zip_id, part, content) VALUES (?,?,?)', [z.id, n, buf]); res.json({ ok: true });
}));
portalRouter.post('/portal/zips/:id/finish', wrap(async (req, res) => {
  const z = await mineZip(req, 'uploading'); let F;
  try { F = await listZip(z.id, z.size_bytes); if (!F.some(f => !f.no)) fail(400, 'There is no PDF or image in this ZIP file.'); } catch (e) { if (e.status) await dropZip(z.id); throw e; }
  const docs = F.filter(f => !f.no).length;
  await pool.query("UPDATE wf_client_zips SET status = 'new', docs = ?, files = ? WHERE id = ?", [docs, JSON.stringify(F), z.id]);
  await event(pool, { action: 'ZIP file from a client', note: `${z.client_name} · ${z.file_name} · ${docs} document${docs === 1 ? '' : 's'}`, act: 'workflow.mail', user: req.user });
  res.json({ ok: true, docs, other: F.filter(f => f.no).map(f => f.name).slice(0, 50) });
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
