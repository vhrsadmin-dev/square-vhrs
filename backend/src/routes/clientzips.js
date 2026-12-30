/* ZIP files from clients (src/clientzips.js). CRT Intake → ZIP files: CRT looks at them and assigns them, to the Data Entry Team Lead or directly to the Data Entry team.
   Team Candidates → ZIP files: the Team Lead assigns them to the team, or puts the documents into cases.
   My Candidates → ZIP files: the member puts the documents into cases; a candidate the member adds is theirs for data entry. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { needs, accessFor, staffAccess, verifyTeams, TEAMS } from '../rbac.js';
import { parse, nowSql, fail, event, lockCand, fileGuard, filesChanged, move, allocationLock } from '../workflow.js';
import { UNSORTED, store, FILE_MAX } from '../docfiles.js';
import { zipFile } from '../clientzips.js';
import { autoPool, balance } from '../allocation.js';
import { workloads } from '../casework.js';

export const clientZipsRouter = Router();
const wrap = f => async (req, res, next) => { try { await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
const GIVE = needs('workflow.mail', 'workflow.assign'), SEE = needs('workflow.mail', 'workflow.assign', 'workflow.collect');
const has = async (req, k) => (req.access || (req.access = await accessFor(req.user))).actions.includes(k), crt = req => has(req, 'workflow.mail');
/* the Team Lead sees a ZIP file once CRT has assigned it, a member of the team only the own ones */
const seen = async (req, id) => { const z = await get(id); if (await crt(req) || z.worker_id === req.user.id) return z; if (!(await has(req, 'workflow.assign'))) fail(403, 'This ZIP file is not assigned to you.'); if (z.status === 'new') fail(403, 'CRT has not assigned this ZIP file yet.'); return z; };
/* who puts the documents into cases: the Team Lead, or the member who has the ZIP file */
const working = async (req, id) => { const z = await get(id); if (z.status === 'new') fail(await has(req, 'workflow.assign') ? 409 : 403, 'CRT has not assigned this ZIP file yet.'); if (z.worker_id !== req.user.id && !(await has(req, 'workflow.assign'))) fail(403, z.worker_name ? `This ZIP file is assigned to ${z.worker_name}.` : 'This ZIP file is not assigned to you.'); return z; };
/* who may receive one: the Data Entry Team Lead first; a deputy or a manager only when nobody else is there */
async function leads() { const all = (await staffAccess()).filter(u => u.acts.has('workflow.assign') && !(!u.acts.has('roles.manage') && verifyTeams(u.team).some(t => TEAMS[t]))), own = all.filter(u => !u.deputy && !u.acts.has('roles.manage') && !u.acts.has('mails.oversee')); return (own.length ? [...own, ...all.filter(u => u.deputy)] : all).map(u => ({ id: u.id, name: u.name, role: u.deputy ? 'Deputy' : u.role, away: u.away, main: !u.deputy && own.includes(u) })); }
const get = async id => { const [[z]] = await pool.query("SELECT * FROM wf_client_zips WHERE id = ? AND status <> 'uploading'", [+id]); if (!z) fail(404, 'This ZIP file was not found.'); z.F = parse(z.files) || []; z.U = parse(z.used) || {}; return z; };
const out = z => ({ id: z.id, name: z.file_name, client: z.client_code, clientName: z.client_name, size: +z.size_bytes, note: z.note, by: z.created_name, at: z.created_at, status: z.status, docs: z.docs, done: Object.keys(parse(z.used) || {}).length, doneBy: z.done_name, doneAt: z.done_at, lead: z.lead_id, leadName: z.lead_name, assignedBy: z.assigned_name, assignedAt: z.assigned_at, leadNote: z.lead_note, worker: z.worker_id, workerName: z.worker_name, workerBy: z.worker_by_name, workerAt: z.worker_at, workerNote: z.worker_note });

clientZipsRouter.get('/workflow/client-zips', SEE, wrap(async (req, res) => {
  const v = req.query.view, only = v === 'mine' || !((await crt(req)) || (await has(req, 'workflow.assign'))) ? ' AND worker_id = ?' : v === 'lead' || !(await crt(req)) ? ' AND (lead_id IS NOT NULL OR worker_id IS NOT NULL)' : '';
  const [r] = await pool.query("SELECT id, file_name, client_code, client_name, size_bytes, note, created_name, created_at, status, docs, used, done_name, done_at, lead_id, lead_name, assigned_name, assigned_at, lead_note, worker_id, worker_name, worker_by_name, worker_at, worker_note FROM wf_client_zips WHERE status <> 'uploading'" + only + ' ORDER BY id DESC LIMIT 1000', [req.user.id]); res.set('Cache-Control', 'no-store'); res.json({ rows: r.map(out) });
}));
clientZipsRouter.get('/workflow/client-zips/leads', GIVE, wrap(async (req, res) => { res.set('Cache-Control', 'no-store'); res.json({ rows: await leads() }); }));
/* { ids, note, to: user } → the Data Entry Team Lead (CRT only)
   { ids, note, team: true, auto: true | to: [users] } → the Data Entry team, from CRT or the Team Lead: to the lowest pending workload, or balanced between the chosen people
   Also to change the person, until the ZIP file is completed */
clientZipsRouter.post('/workflow/client-zips/assign', GIVE, wrap(async (req, res) => {
  const b = req.body || {}, team = b.team === true, isCrt = await crt(req), at = nowSql(), note = String(b.note || '').trim().slice(0, 1000) || null, ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(Number))].filter(Boolean).slice(0, 200);
  if (!ids.length) fail(400, 'Choose the ZIP files.'); if (!team && !isCrt) fail(403, 'Choose somebody of the Data Entry team.');
  const want = [].concat(b.to || []).map(Number), staff = team ? await staffAccess() : [], P = !team ? (await leads()).filter(u => want[0] === u.id) : b.auto === true ? autoPool(staff) : staff.filter(u => want.includes(u.id) && u.acts.has('workflow.collect'));
  if (!P.length) fail(400, !team ? 'Choose the Team Lead.' : b.auto ? 'Nobody in the Data Entry team is available. Choose a person.' : 'Choose a Data Entry member.', { field: 'to' });
  const given = new Map();
  await allocationLock(async c => {
    const [R] = await c.query("SELECT id, client_name, file_name, docs, status, lead_id, worker_id, worker_name FROM wf_client_zips WHERE id IN (?) AND status <> 'uploading' ORDER BY id FOR UPDATE", [ids]); if (R.length !== ids.length) fail(404, 'A ZIP file was not found. Reload the page.');
    const done = R.find(z => z.status === 'done'); if (done) fail(409, `${done.file_name} is already completed.`); if (!isCrt && R.some(z => z.status === 'new')) fail(403, 'CRT has not assigned this ZIP file yet.');
    const plan = team ? balance(R.map(z => ({ id: z.id, now: z.worker_id })), P, await workloads(c)) : R.map(() => P[0]);
    for (const [i, z] of R.entries()) {
      const to = plan[i]; if (team ? z.worker_id === to.id : z.lead_id === to.id && !z.worker_id) continue; given.set(to.name, (given.get(to.name) || 0) + 1);
      const set = team ? { worker_id: to.id, worker_name: to.name, worker_by: req.user.id, worker_by_name: req.user.name, worker_at: at, worker_note: note, ...(z.status === 'new' ? { assigned_by: req.user.id, assigned_name: req.user.name, assigned_at: at } : {}) }
        : { lead_id: to.id, lead_name: to.name, assigned_by: req.user.id, assigned_name: req.user.name, assigned_at: at, lead_note: note, worker_id: null, worker_name: null, worker_by: null, worker_by_name: null, worker_at: null, worker_note: null };
      await c.query("UPDATE wf_client_zips SET status = 'assigned', ? WHERE id = ?", [set, z.id]);
      const text = `${z.client_name} · ${z.file_name} · ${z.docs} document${z.docs === 1 ? '' : 's'}${note ? ` · ${note}` : ''}`;
      await event(c, { action: 'ZIP file assigned to you', note: text, target: to.id === req.user.id ? null : to.id, act: '-', user: req.user });
      if (z.worker_id && z.worker_id !== to.id) await event(c, { action: 'ZIP file is with somebody else now', note: `${z.client_name} · ${z.file_name} · ${to.name}`, target: z.worker_id, act: '-', user: req.user });
    }
  });
  res.json({ ok: true, to: [...given].map(([n, k]) => (given.size > 1 ? `${n} (${k})` : n)).join(', ') || P[0].name });
}));
clientZipsRouter.get('/workflow/client-zips/:id', SEE, wrap(async (req, res) => {
  const z = await seen(req, req.params.id), [C] = await pool.query("SELECT cand_id id, name, emp_code emp, stage, docs_available docs FROM wf_candidates WHERE client_code = ? AND (stage = 'crt' OR stage = 'tl' OR (stage = 'collected' AND docs_available = 1 AND collected_by IS NULL) OR (stage IN ('docs','entry') AND assigned_to = ?)) ORDER BY created_at DESC LIMIT 1000", [z.client_code, req.user.id]);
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
clientZipsRouter.post('/workflow/client-zips/:id/to-case', SEE, wrap(async (req, res) => {
  const z = await working(req, req.params.id), cand = String(req.body?.cand || ''), ix = [...new Set((Array.isArray(req.body?.files) ? req.body.files : []).map(Number))]; if (!ix.length) fail(400, 'Tick the files of this candidate.'); if (ix.length > 60) fail(400, 'Up to 60 files at once.'); if (z.status !== 'assigned') fail(409, 'This ZIP file is completed. Open it again first.');
  const [[w0]] = await pool.query('SELECT client_code, stage FROM wf_candidates WHERE cand_id = ?', [cand]); if (!w0) fail(404, 'Choose the candidate.'); if (w0.client_code !== z.client_code) fail(409, 'This candidate belongs to another client.');
  /* the member who has the ZIP file may add to the client's cases that nobody works on yet */
  const no = z.worker_id === req.user.id && ['crt', 'tl', 'collected'].includes(w0.stage) ? null : await fileGuard(cand, req.user, new Set((await accessFor(req.user)).actions)); if (no) fail(403, no);
  const files = [], left = []; for (const i of ix) { const f = z.F[i]; if (!f) fail(404, 'A file is not in this ZIP.'); if (f.no) { left.push(f.name); continue; } const x = await zipFile(z.id, f); if (!x.type || x.buf.length > FILE_MAX) left.push(f.name); else files.push({ ...x, i }); }
  if (!files.length) fail(400, 'None of these files is a PDF or image.');
  await tx(async c => {
    const [[k]] = await c.query('SELECT used FROM wf_client_zips WHERE id = ? FOR UPDATE', [z.id]), U = parse(k.used) || {}, w = await lockCand(c, cand);
    const twice = files.filter(f => U[f.i] === cand); if (twice.length) fail(409, `${twice[0].name} is already in this case.`);
    if (!['crt', 'tl', 'collected'].includes(w.stage) && !(['docs', 'entry'].includes(w.stage) && w.assigned_to === req.user.id)) fail(409, 'This case has moved on. Reload the page.');
    await store(c, cand, UNSORTED, files, req.user.id); files.forEach(f => { U[f.i] = cand; }); await c.query('UPDATE wf_client_zips SET used = ? WHERE id = ?', [JSON.stringify(U), z.id]);
    if (w.stage === 'crt' && !w.docs_available) await move(c, w, 'crt', { user: req.user, action: 'Documents received from the client', note: `${w.name} · ${z.file_name}`, act: '-', set: { docs_available: 1 } });
  });
  await filesChanged(cand, UNSORTED, req.user, 'Document uploaded', `${files.length} file${files.length === 1 ? '' : 's'} from ${z.file_name}`);
  res.json({ ok: true, files: files.length, skipped: left });
}));
clientZipsRouter.post('/workflow/client-zips/:id/status', SEE, wrap(async (req, res) => {
  const z = await working(req, req.params.id), done = !!req.body?.done; await pool.query('UPDATE wf_client_zips SET status = ?, done_by = ?, done_name = ?, done_at = ? WHERE id = ?', done ? ['done', req.user.id, req.user.name, nowSql(), z.id] : ['assigned', null, null, null, z.id]);
  for (const target of new Set([z.assigned_by, z.lead_id, z.worker_id].filter(x => x && x !== req.user.id))) await event(pool, { action: done ? 'Client ZIP file completed' : 'Client ZIP file opened again', note: `${z.client_name} · ${z.file_name}`, target, act: '-', user: req.user }); res.json({ ok: true });
}));
