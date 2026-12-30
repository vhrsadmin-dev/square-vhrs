/* ZIP files from clients (src/clientzips.js). CRT Intake → ZIP files: CRT looks at them and assigns them to the Data Entry Team Lead.
   Team Candidates → ZIP files: the Team Lead puts the documents into cases. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { needs, accessFor, staffAccess, verifyTeams, TEAMS } from '../rbac.js';
import { parse, nowSql, fail, event, lockCand, fileGuard, filesChanged, move } from '../workflow.js';
import { UNSORTED, store, FILE_MAX } from '../docfiles.js';
import { zipFile } from '../clientzips.js';

export const clientZipsRouter = Router();
const wrap = f => async (req, res, next) => { try { await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
const CRT = needs('workflow.mail'), LEAD = needs('workflow.assign'), SEE = needs('workflow.mail', 'workflow.assign');
const crt = async req => (req.access || (req.access = await accessFor(req.user))).actions.includes('workflow.mail');
/* the Team Lead sees a ZIP file once CRT has assigned it */
const seen = async (req, id) => { const z = await get(id); if (z.status === 'new' && !(await crt(req))) fail(403, 'CRT has not assigned this ZIP file yet.'); return z; };
/* who may receive one: the Data Entry Team Lead first; a deputy or a manager only when nobody else is there */
async function leads() { const all = (await staffAccess()).filter(u => u.acts.has('workflow.assign') && !(!u.acts.has('roles.manage') && verifyTeams(u.team).some(t => TEAMS[t]))), own = all.filter(u => !u.deputy && !u.acts.has('roles.manage') && !u.acts.has('mails.oversee')); return (own.length ? [...own, ...all.filter(u => u.deputy)] : all).map(u => ({ id: u.id, name: u.name, role: u.deputy ? 'Deputy' : u.role, away: u.away, main: !u.deputy && own.includes(u) })); }
const get = async id => { const [[z]] = await pool.query("SELECT * FROM wf_client_zips WHERE id = ? AND status <> 'uploading'", [+id]); if (!z) fail(404, 'This ZIP file was not found.'); z.F = parse(z.files) || []; z.U = parse(z.used) || {}; return z; };
const out = z => ({ id: z.id, name: z.file_name, client: z.client_code, clientName: z.client_name, size: +z.size_bytes, note: z.note, by: z.created_name, at: z.created_at, status: z.status, docs: z.docs, done: Object.keys(parse(z.used) || {}).length, doneBy: z.done_name, doneAt: z.done_at, lead: z.lead_id, leadName: z.lead_name, assignedBy: z.assigned_name, assignedAt: z.assigned_at, leadNote: z.lead_note });

clientZipsRouter.get('/workflow/client-zips', SEE, wrap(async (req, res) => {
  const [r] = await pool.query("SELECT id, file_name, client_code, client_name, size_bytes, note, created_name, created_at, status, docs, used, done_name, done_at, lead_id, lead_name, assigned_name, assigned_at, lead_note FROM wf_client_zips WHERE status <> 'uploading'" + (req.query.view === 'lead' || !(await crt(req)) ? ' AND lead_id IS NOT NULL' : '') + ' ORDER BY id DESC LIMIT 1000'); res.set('Cache-Control', 'no-store'); res.json({ rows: r.map(out) });
}));
clientZipsRouter.get('/workflow/client-zips/leads', CRT, wrap(async (req, res) => { res.set('Cache-Control', 'no-store'); res.json({ rows: await leads() }); }));
/* { ids, to, note }: CRT → Data Entry Team Lead. Also to change the person, until it is completed */
clientZipsRouter.post('/workflow/client-zips/assign', CRT, wrap(async (req, res) => {
  const ids = [...new Set((Array.isArray(req.body?.ids) ? req.body.ids : []).map(Number))].filter(Boolean).slice(0, 200), to = (await leads()).find(u => u.id === +req.body?.to), note = String(req.body?.note || '').trim().slice(0, 1000) || null;
  if (!ids.length) fail(400, 'Choose the ZIP files.'); if (!to) fail(400, 'Choose the Team Lead.', { field: 'to' });
  await tx(async c => {
    const [R] = await c.query("SELECT id, client_name, file_name, docs, status, lead_id FROM wf_client_zips WHERE id IN (?) AND status <> 'uploading' FOR UPDATE", [ids]); if (R.length !== ids.length) fail(404, 'A ZIP file was not found. Reload the page.');
    const done = R.find(z => z.status === 'done'); if (done) fail(409, `${done.file_name} is already completed.`);
    for (const z of R) { if (z.lead_id === to.id) continue;
      await c.query("UPDATE wf_client_zips SET status = 'assigned', lead_id = ?, lead_name = ?, assigned_by = ?, assigned_name = ?, assigned_at = ?, lead_note = ? WHERE id = ?", [to.id, to.name, req.user.id, req.user.name, nowSql(), note, z.id]);
      await event(c, { action: 'ZIP file assigned to you', note: `${z.client_name} · ${z.file_name} · ${z.docs} document${z.docs === 1 ? '' : 's'}${note ? ` · ${note}` : ''}`, target: to.id, act: '-', user: req.user }); }
  });
  res.json({ ok: true, to: to.name });
}));
clientZipsRouter.get('/workflow/client-zips/:id', SEE, wrap(async (req, res) => {
  const z = await seen(req, req.params.id), [C] = await pool.query("SELECT cand_id id, name, emp_code emp, stage, docs_available docs FROM wf_candidates WHERE client_code = ? AND (stage = 'crt' OR stage = 'tl' OR (stage = 'collected' AND docs_available = 1 AND collected_by IS NULL)) ORDER BY created_at DESC LIMIT 1000", [z.client_code]);
  const ids = [...new Set(Object.values(z.U))], N = new Map(); if (ids.length) { const [n] = await pool.query('SELECT cand_id id, name FROM wf_candidates WHERE cand_id IN (?)', [ids]); n.forEach(x => N.set(x.id, x.name)); }
  res.set('Cache-Control', 'no-store'); res.json({ ...out(z), files: z.F.map((f, i) => ({ i, name: f.name, dir: f.dir, size: f.size, no: f.no, cand: z.U[i] || '', candName: N.get(z.U[i]) || '' })), cands: C });
}));
clientZipsRouter.get('/workflow/client-zips/:id/download', SEE, wrap(async (req, res) => {
  const z = await seen(req, req.params.id), [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM wf_client_zip_parts WHERE zip_id = ?', [z.id]);
  res.set({ 'Content-Type': 'application/zip', 'Content-Length': String(z.size_bytes), 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(z.file_name)}`, 'Cache-Control': 'private, no-store' });
  try { for (let i = 0; i < n && !res.destroyed; i++) { const [[p]] = await pool.query('SELECT content FROM wf_client_zip_parts WHERE zip_id = ? AND part = ?', [z.id, i]); if (!res.write(p.content)) await new Promise(ok => { res.once('drain', ok); res.once('close', ok); }); } res.end(); } catch (e) { res.destroy(e); }
}));
/* one file: PDFs and images open in the browser, anything else (an Excel list) is downloaded */
clientZipsRouter.get('/workflow/client-zips/:id/file/:i', SEE, wrap(async (req, res) => {
  const z = await seen(req, req.params.id), f = z.F[+req.params.i]; if (!f) fail(404, 'This file is not in the ZIP.'); const x = await zipFile(z.id, f);
  res.set({ 'Content-Type': x.type || 'application/octet-stream', 'Content-Disposition': `${x.type ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' }); res.send(x.buf);
}));
/* { cand, files: [index] } → the documents of this case, sorted later by Data Entry */
clientZipsRouter.post('/workflow/client-zips/:id/to-case', LEAD, wrap(async (req, res) => {
  const z = await get(req.params.id), cand = String(req.body?.cand || ''), ix = [...new Set((Array.isArray(req.body?.files) ? req.body.files : []).map(Number))]; if (!ix.length) fail(400, 'Tick the files of this candidate.'); if (ix.length > 60) fail(400, 'Up to 60 files at once.'); if (z.status !== 'assigned') fail(409, z.status === 'done' ? 'This ZIP file is completed. Open it again first.' : 'CRT has not assigned this ZIP file yet.');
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
clientZipsRouter.post('/workflow/client-zips/:id/status', LEAD, wrap(async (req, res) => {
  const z = await get(req.params.id), done = !!req.body?.done; if (z.status === 'new') fail(409, 'CRT has not assigned this ZIP file yet.'); await pool.query('UPDATE wf_client_zips SET status = ?, done_by = ?, done_name = ?, done_at = ? WHERE id = ?', done ? ['done', req.user.id, req.user.name, nowSql(), z.id] : [z.lead_id ? 'assigned' : 'new', null, null, null, z.id]);
  await event(pool, { action: done ? 'Client ZIP file completed' : 'Client ZIP file opened again', note: `${z.client_name} · ${z.file_name}`, target: z.assigned_by, act: '-', user: req.user }); res.json({ ok: true });
}));
