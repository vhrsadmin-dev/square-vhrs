/* Client portal: a client signs in to Square and shares cases, with or without documents. They arrive in CRT Intake; CRT processes them. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { isClient, clientRecord } from '../clientaccess.js';
import { UNSORTED, unpack, store } from '../docfiles.js';
import { rulesFor } from '../docrules.js';
import { clientCases } from '../caseflow.js';
import { invite } from '../invites.js';
import { PART, BULK_MAX, listZip, zipFile } from '../clientzips.js';
import { parse, fail, event, lockCand, readFields, findDuplicates, createCandidate, candidateLock, refreshDocs, cleanReq } from '../workflow.js';

export const portalRouter = Router();
const wrap = f => async (req, res, next) => { if (!isClient(req.user) || !req.user.client_code) return res.status(403).json({ error: 'This page is for client accounts.' }); try { await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
/* cases a client may add: 300 with one upload, and per month what is set for the client (Client Master → Client login); no number = no limit */
export const PER_UPLOAD = 300;
export async function limits(c, code) {
  const tz = 330 * 60e3, n = new Date(Date.now() + tz), from = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), 1) - tz).toISOString().slice(0, 19).replace('T', ' ');
  const [[s]] = await c.query('SELECT month_limit m FROM wf_client_settings WHERE client_code = ?', [code]), [[u]] = await c.query("SELECT COUNT(*) n FROM wf_candidates WHERE client_code = ? AND channel = 'BGV Portal' AND source = 'BGV Portal' AND created_at >= ?", [code, from]), max = s && s.m ? +s.m : null;
  return { upload: PER_UPLOAD, month: max, used: +u.n, left: max === null ? null : Math.max(0, max - +u.n) };
}
const room = async (c, code, n) => { const L = await limits(c, code); if (L.left !== null && n > L.left) fail(409, L.left ? `Your monthly limit is ${L.month} cases, and ${L.left} are left. Upload fewer cases, or ask Voltech for a higher limit.` : `Your monthly limit of ${L.month} cases is used up. Ask Voltech for a higher limit.`, { limits: L }); };

portalRouter.get('/portal/cases', wrap(async (req, res) => {
  const rule = await rulesFor(pool, req.user.client_code), keys = String(req.query.keys || '').split(',').filter(k => /^doc:[a-z0-9-]{1,55}$/.test(k)).slice(0, 100);     // which documents are mandatory for this client
  res.set('Cache-Control', 'no-store');
  res.json({ rules: Object.fromEntries(keys.map(k => [k, rule(k)])), rows: await clientCases(req.user) });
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
    await room(c, req.user.client_code, 1); const S = await setup(c, req.user.client_code, b), { made, blocks } = await addCase(c, S, f, req.user); if (blocks) fail(409, 'This candidate was already submitted.', { fields: blocks });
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
    const S = await setup(c, req.user.client_code, b); await room(c, req.user.client_code, rows.length);
    for (const [i, x] of rows.entries()) { const { f, e } = readCase(x), r = Object.keys(e).length ? { blocks: e } : await addCase(c, S, f, req.user); if (r.blocks) errors[i] = r.blocks; else records.push({ i, k: r.made.id, p: r.made.pos, d: clientRecord(r.made.doc) }); }
    if (records.length) await event(c, { action: 'New cases from the client portal', note: `${S.name} · ${records.length} candidate${records.length === 1 ? '' : 's'} from an Excel list · ${S.docs ? 'with documents' : 'without documents'}`, act: 'workflow.mail', user: req.user });
  });
  res.json({ ok: true, records, errors });
}));

/* { checks, req, rows: [fields] }: a case per row, without documents, and an invitation by email to every candidate */
portalRouter.post('/portal/invites', wrap(async (req, res) => {
  const b = { ...(req.body || {}), documents: false }, rows = Array.isArray(b.rows) ? b.rows : []; if (!rows.length) fail(400, 'The list has no candidates.'); if (rows.length > PER_UPLOAD) fail(400, `Invite at most ${PER_UPLOAD} candidates at a time.`);
  const errors = {}, records = [], W = [];
  await candidateLock(async c => {
    const S = await setup(c, req.user.client_code, b); await room(c, req.user.client_code, rows.length);
    for (const [i, x] of rows.entries()) { const { f, e } = readCase(x), r = Object.keys(e).length ? { blocks: e } : await addCase(c, S, f, req.user); if (r.blocks) errors[i] = r.blocks; else { W.push(r.made.w); records.push({ i, k: r.made.id, p: r.made.pos, d: clientRecord(r.made.doc) }); } }
    if (records.length) await event(c, { action: 'Client invited candidates', note: `${S.name} · ${records.length} candidate${records.length === 1 ? '' : 's'}`, act: 'workflow.mail', user: req.user });
  });
  for (const w of W) await invite(req, w);
  res.json({ ok: true, records, errors });
}));
portalRouter.get('/portal/limits', wrap(async (req, res) => { res.set('Cache-Control', 'no-store'); res.json(await limits(pool, req.user.client_code)); }));

/* the folders (or file names) of a ZIP → the cases of this client that wait at CRT. A name or employee code must fit exactly one case */
const norm = v => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, ''), bare = v => norm(String(v || '').replace(/[_\d.()-]+/g, ' ').replace(/\b(documents?|docs?|emp|bgv)\b/gi, ' '));
async function sortIntoCases(z, F, user) {
  const [C] = await pool.query(`SELECT cand_id id, name, emp_code emp FROM wf_candidates WHERE client_code = ? AND stage = 'crt'${user.role_id === 'clientuser' ? ' AND created_by = ?' : ''}`, [z.client_code, user.id]), U = {}, G = new Map();
  const find = t => { const n = norm(t), m = bare(t), code = c => norm(c.emp).length > 2 && n.includes(norm(c.emp)), L = C.filter(c => norm(c.emp) && norm(c.emp) === n), M = L.length ? L : C.filter(c => norm(c.name) === m || norm(c.name) === n), X = M.length ? M : C.filter(c => code(c) || (norm(c.name).length > 4 && n.includes(norm(c.name)))); return X.length === 1 ? X[0].id : null; };
  F.forEach((f, i) => { if (f.no) return; const parts = f.dir.split('/').filter(Boolean).reverse(); let id = null; for (const p of parts) if ((id = find(p))) break; id ||= find(f.name.replace(/\.\w+$/, '')) || (F.every(x => !x.dir) ? find(z.file_name.replace(/\.zip$/i, '')) : null); if (id) G.set(id, [...(G.get(id) || []), i]); });
  for (const [id, ix] of G) { const files = []; for (const i of ix.slice(0, 60)) { const x = await zipFile(z.id, F[i]).catch(() => null); if (x && x.type && x.buf.length <= 10 * 1048576) files.push({ ...x, i }); } if (!files.length) continue;
    await tx(async c => { const w = await lockCand(c, id); if (w.stage !== 'crt') return; await store(c, id, UNSORTED, files, user.id); files.forEach(f => { U[f.i] = id; }); if (!w.docs_available) { await c.query('UPDATE wf_candidates SET docs_available = 1, updated_at = UTC_TIMESTAMP() WHERE cand_id = ?', [id]); w.docs_available = 1; } await event(c, { cand: id, action: 'Document uploaded by the client', note: `${files.length} file${files.length === 1 ? '' : 's'} from ${z.file_name}`, act: '-', user }); await refreshDocs(c, w, user); }); }
  return U;
}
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
  try { F = await listZip(z.id, z.size_bytes); if (!F.some(f => !f.no)) fail(400, 'There is no document in this ZIP file.'); } catch (e) { if (e.status) await dropZip(z.id); throw e; }
  const docs = F.filter(f => !f.no).length;
  /* match: put the documents into the cases by folder name. What fits no case goes to CRT */
  const U = req.body?.match ? await sortIntoCases(z, F, req.user) : {}, put = Object.keys(U).length, all = put === docs;
  await pool.query("UPDATE wf_client_zips SET status = ?, docs = ?, files = ?, used = ?, done_name = ?, done_at = IF(?, UTC_TIMESTAMP(), NULL) WHERE id = ?", [all ? 'done' : 'new', docs, JSON.stringify(F), put ? JSON.stringify(U) : null, all ? 'Square (by folder name)' : null, all ? 1 : 0, z.id]);
  if (all) return res.json({ ok: true, docs, put, cases: new Set(Object.values(U)).size, other: F.filter(f => f.no).map(f => f.name).slice(0, 50) });
  await event(pool, { action: 'ZIP file from a client', note: `${z.client_name} · ${z.file_name} · ${docs - put} document${docs - put === 1 ? '' : 's'} to put into cases`, act: 'workflow.mail', user: req.user });
  res.json({ ok: true, docs, put, cases: new Set(Object.values(U)).size, other: F.filter(f => f.no).map(f => f.name).slice(0, 50) });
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
    await store(c, w.cand_id, String(key), files, req.user.id); if (!w.docs_available) { await c.query('UPDATE wf_candidates SET docs_available = 1, updated_at = UTC_TIMESTAMP() WHERE cand_id = ?', [w.cand_id]); w.docs_available = 1; }
    await event(c, { cand: w.cand_id, action: 'Document uploaded by the client', note: `${d.doc_name} · ${String(name || 'document').slice(0, 200)}${files.length > 1 ? ` (${files.length} files)` : ''}`, act: '-', user: req.user });
    await refreshDocs(c, w, req.user);
  });
  res.json({ ok: true, files: files.length, skipped });
}));
