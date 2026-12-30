/* CRT Intake → ZIP files: what clients sent in one ZIP, and putting the documents into cases (src/clientzips.js) */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { needs, accessFor } from '../rbac.js';
import { parse, nowSql, fail, event, lockCand, fileGuard, filesChanged, move } from '../workflow.js';
import { UNSORTED, store, FILE_MAX } from '../docfiles.js';
import { zipFile } from '../clientzips.js';

export const clientZipsRouter = Router();
const wrap = f => async (req, res, next) => { try { await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
const CRT = needs('workflow.mail'), get = async id => { const [[z]] = await pool.query("SELECT * FROM wf_client_zips WHERE id = ? AND status <> 'uploading'", [+id]); if (!z) fail(404, 'This ZIP file was not found.'); z.F = parse(z.files) || []; z.U = parse(z.used) || {}; return z; };
const out = z => ({ id: z.id, name: z.file_name, client: z.client_code, clientName: z.client_name, size: +z.size_bytes, note: z.note, by: z.created_name, at: z.created_at, status: z.status, docs: z.docs, done: Object.keys(parse(z.used) || {}).length, doneBy: z.done_name, doneAt: z.done_at });

clientZipsRouter.get('/workflow/client-zips', CRT, wrap(async (req, res) => {
  const [r] = await pool.query("SELECT id, file_name, client_code, client_name, size_bytes, note, created_name, created_at, status, docs, used, done_name, done_at FROM wf_client_zips WHERE status <> 'uploading' ORDER BY id DESC LIMIT 1000"); res.set('Cache-Control', 'no-store'); res.json({ rows: r.map(out) });
}));
clientZipsRouter.get('/workflow/client-zips/:id', CRT, wrap(async (req, res) => {
  const z = await get(req.params.id), [C] = await pool.query("SELECT cand_id id, name, emp_code emp, stage, docs_available docs FROM wf_candidates WHERE client_code = ? AND (stage = 'crt' OR stage = 'tl' OR (stage = 'collected' AND docs_available = 1 AND collected_by IS NULL)) ORDER BY created_at DESC LIMIT 1000", [z.client_code]);
  const ids = [...new Set(Object.values(z.U))], N = new Map(); if (ids.length) { const [n] = await pool.query('SELECT cand_id id, name FROM wf_candidates WHERE cand_id IN (?)', [ids]); n.forEach(x => N.set(x.id, x.name)); }
  res.set('Cache-Control', 'no-store'); res.json({ ...out(z), files: z.F.map((f, i) => ({ i, name: f.name, dir: f.dir, size: f.size, no: f.no, cand: z.U[i] || '', candName: N.get(z.U[i]) || '' })), cands: C });
}));
clientZipsRouter.get('/workflow/client-zips/:id/download', CRT, wrap(async (req, res) => {
  const z = await get(req.params.id), [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM wf_client_zip_parts WHERE zip_id = ?', [z.id]);
  res.set({ 'Content-Type': 'application/zip', 'Content-Length': String(z.size_bytes), 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(z.file_name)}`, 'Cache-Control': 'private, no-store' });
  try { for (let i = 0; i < n && !res.destroyed; i++) { const [[p]] = await pool.query('SELECT content FROM wf_client_zip_parts WHERE zip_id = ? AND part = ?', [z.id, i]); if (!res.write(p.content)) await new Promise(ok => { res.once('drain', ok); res.once('close', ok); }); } res.end(); } catch (e) { res.destroy(e); }
}));
/* one file: PDFs and images open in the browser, anything else (an Excel list) is downloaded */
clientZipsRouter.get('/workflow/client-zips/:id/file/:i', CRT, wrap(async (req, res) => {
  const z = await get(req.params.id), f = z.F[+req.params.i]; if (!f) fail(404, 'This file is not in the ZIP.'); const x = await zipFile(z.id, f);
  res.set({ 'Content-Type': x.type || 'application/octet-stream', 'Content-Disposition': `${x.type ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' }); res.send(x.buf);
}));
/* { cand, files: [index] } → the documents of this case, sorted later by Data Entry */
clientZipsRouter.post('/workflow/client-zips/:id/to-case', CRT, wrap(async (req, res) => {
  const z = await get(req.params.id), cand = String(req.body?.cand || ''), ix = [...new Set((Array.isArray(req.body?.files) ? req.body.files : []).map(Number))]; if (!ix.length) fail(400, 'Tick the files of this candidate.'); if (ix.length > 60) fail(400, 'Up to 60 files at once.');
  const [[w0]] = await pool.query('SELECT client_code FROM wf_candidates WHERE cand_id = ?', [cand]); if (!w0) fail(404, 'Choose the candidate.'); if (w0.client_code !== z.client_code) fail(409, 'This candidate belongs to another client.');
  const no = await fileGuard(cand, req.user, new Set((await accessFor(req.user)).actions)); if (no) fail(403, no);
  const files = [], left = []; for (const i of ix) { const f = z.F[i]; if (!f) fail(404, 'A file is not in this ZIP.'); if (f.no) { left.push(f.name); continue; } const x = await zipFile(z.id, f); if (!x.type || x.buf.length > FILE_MAX) left.push(f.name); else files.push({ ...x, i }); }
  if (!files.length) fail(400, 'None of these files is a PDF or image.');
  await tx(async c => {
    const [[k]] = await c.query('SELECT used FROM wf_client_zips WHERE id = ? FOR UPDATE', [z.id]), U = parse(k.used) || {}, w = await lockCand(c, cand);
    const twice = files.filter(f => U[f.i] === cand); if (twice.length) fail(409, `${twice[0].name} is already in this case.`);
    if (!['crt', 'tl', 'collected'].includes(w.stage)) fail(409, 'This case has moved on. Reload the page.');
    await store(c, cand, UNSORTED, files, req.user.id); files.forEach(f => { U[f.i] = cand; }); await c.query('UPDATE wf_client_zips SET used = ? WHERE id = ?', [JSON.stringify(U), z.id]);
    if (w.stage === 'crt' && !w.docs_available) await move(c, w, 'crt', { user: req.user, action: 'Documents received from the client', note: `${w.name} · ${z.file_name}`, act: '-', set: { docs_available: 1 } });
  });
  await filesChanged(cand, UNSORTED, req.user, 'Document uploaded', `${files.length} file${files.length === 1 ? '' : 's'} from ${z.file_name}`);
  res.json({ ok: true, files: files.length, skipped: left });
}));
clientZipsRouter.post('/workflow/client-zips/:id/status', CRT, wrap(async (req, res) => {
  const z = await get(req.params.id), done = !!req.body?.done; await pool.query('UPDATE wf_client_zips SET status = ?, done_by = ?, done_name = ?, done_at = ? WHERE id = ?', done ? ['done', req.user.id, req.user.name, nowSql(), z.id] : ['new', null, null, null, z.id]);
  await event(pool, { action: done ? 'Client ZIP file completed' : 'Client ZIP file opened again', note: `${z.client_name} · ${z.file_name}`, act: '-', user: req.user }); res.json({ ok: true });
}));
