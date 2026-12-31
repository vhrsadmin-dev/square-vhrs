/* Client login: case summary, candidate invites, insufficiencies, re-initiation, stop check, reports, invoices, notices, accounts and activity.
   Adding cases and ZIP files: routes/portal.js. Every address here answers only for the signed-in client's own organisation, a Client User only for the own cases. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { isClient } from '../clientaccess.js';
import { fail, event, lockCand, nowSql } from '../workflow.js';
import { unpack } from '../docfiles.js';
import { clientCases, summary, askReinit, QSTATE } from '../caseflow.js';
import { mayRead } from '../notices.js';
import { resend } from '../invites.js';
import { limits } from './portal.js';
import { sendInvoiceFile, invoiceRow } from './clientdesk.js';

export const clientPortalRouter = Router();
const txt = (v, n = 1000) => String(v ?? '').trim().slice(0, n);
const wrap = f => async (req, res, next) => { if (!isClient(req.user) || !req.user.client_code) return res.status(403).json({ error: 'This page is for client accounts.' }); try { res.set('Cache-Control', 'no-store'); await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
const admin = req => { if (req.user.role_id !== 'clientadmin') fail(403, 'Only a Client Admin of your organisation can open this.'); };
/* the case, when it belongs to this account */
const mine = async (c, req, id, lock) => { const w = lock ? await lockCand(c, String(id)).catch(() => null) : (await c.query('SELECT * FROM wf_candidates WHERE cand_id = ?', [String(id)]))[0][0]; if (!w || w.client_code !== req.user.client_code || (req.user.role_id === 'clientuser' && w.created_by !== req.user.id)) fail(404, 'Case not found.'); return w; };
const own = (req, a = 'w') => (req.user.role_id === 'clientuser' ? [` AND ${a}.created_by = ?`, [req.user.id]] : ['', []]);

clientPortalRouter.get('/portal/summary', wrap(async (req, res) => { const rows = await clientCases(req.user); res.json({ ...summary(rows), limits: await limits(pool, req.user.client_code) }); }));

/* every 30 seconds: what is new. `stamp` changes with every change of a case, so the page knows when to load again */
clientPortalRouter.get('/portal/updates', wrap(async (req, res) => {
  const [w, p] = mayRead(req.user), [[s]] = await pool.query('SELECT last_id FROM portal_seen WHERE user_id = ?', [req.user.id]), [N] = await pool.query(`SELECT n.id, n.cand_id cand, c.name, n.title, n.body, n.page, n.at FROM portal_notices n LEFT JOIN wf_candidates c ON c.cand_id = n.cand_id WHERE ${w} ORDER BY n.id DESC LIMIT 60`, p), last = s ? s.last_id : 0, [o, op] = own(req);
  const [[t]] = await pool.query(`SELECT COUNT(*) n, MAX(w.updated_at) u FROM wf_candidates w WHERE w.client_code = ?${o}`, [req.user.client_code, ...op]), [[q]] = await pool.query(`SELECT COUNT(*) n, SUM(q.status = 'client') open, SUM(q.status = 'client' AND q.kind = 'Insufficiency') ins, MAX(GREATEST(COALESCE(q.portal_at, '2000-01-01'), COALESCE(q.client_at, '2000-01-01'), COALESCE(q.closed_at, '2000-01-01'))) u FROM wf_queries q JOIN wf_candidates w ON w.cand_id = q.cand_id WHERE w.client_code = ?${o} AND q.portal_at IS NOT NULL`, [req.user.client_code, ...op]), [[i]] = await pool.query('SELECT COUNT(*) n, MAX(updated_at) u FROM client_invoices WHERE client_code = ?', [req.user.client_code]), [[v]] = await pool.query('SELECT MAX(saved_at) u, MAX(sent_at) s, SUM(mail_state = \'wait\') w FROM cand_invites WHERE client_code = ?', [req.user.client_code]);
  res.json({ last, notices: N.map(n => ({ ...n, unread: n.id > last })), unread: N.filter(n => n.id > last).length, toDo: +q.open || 0, stamp: [t.n, t.u, q.n, q.open, q.u, i.n, i.u, v.u, v.s, v.w].join('|') });
}));
clientPortalRouter.post('/portal/notices/read', wrap(async (req, res) => { const id = Math.max(0, +req.body?.last || 0); await pool.query('INSERT INTO portal_seen (user_id, last_id) VALUES (?,?) ON DUPLICATE KEY UPDATE last_id = GREATEST(last_id, VALUES(last_id))', [req.user.id, id]); res.json({ ok: true }); }));

/* one case. The history has only steps the client may know; notes, names and findings of our team stay inside */
const STEP = [[/^New case|^Candidate created/, 'Case received'], [/^Invitation sent/, 'Invitation sent to the candidate'], [/^Candidate submitted the details/, 'Candidate submitted the details'], [/^Documents submitted by the candidate|^All documents received|^Mandatory documents received/, 'Documents received'], [/^Data entry submitted/, 'Verification started'], [/^All checks completed/, 'All checks completed, quality control'], [/^QC cleared/, 'Case completed'], [/^Interim report made/, 'Interim report'], [/^Case stopped$/, 'Case stopped'], [/^Case resumed after Stop/, 'Case resumed'], [/^Case re-initiated/, 'Re-initiation started'], [/sent to the client login$|emailed to the customer$/, 'We asked you for documents or an answer'], [/^Client answered/, 'You answered'], [/^Insufficiency cleared by the client/, 'Insufficiency cleared'], [/^Client asks/, 'You sent a request']];
clientPortalRouter.get('/portal/cases/:id', wrap(async (req, res) => {
  const w = await mine(pool, req, req.params.id), [row] = await clientCases(req.user, w.cand_id), open = ['verify', 'qc', 'done', 'stop'].includes(w.stage);
  const [K] = await pool.query('SELECT label, stage, result, closed_at at FROM wf_checks WHERE cand_id = ? ORDER BY id', [w.cand_id]), [[r]] = await pool.query('SELECT doc FROM candidates WHERE rec_key = ?', [w.cand_id]), d = JSON.parse(r?.doc || '{}');
  const [D] = await pool.query('SELECT doc_name doc, status, rule FROM wf_documents WHERE cand_id = ? ORDER BY doc_name', [w.cand_id]), [E] = await pool.query('SELECT action, at FROM wf_events WHERE cand_id = ? ORDER BY id', [w.cand_id]);
  const [P] = await pool.query('SELECT id, version, kind, file_name file, result, created_at at FROM wf_reports WHERE cand_id = ? ORDER BY id DESC', [w.cand_id]), [R] = await pool.query('SELECT id, reason, status, asked_at askedAt, started_at startedAt, checks, done_at doneAt, result, IF(status = \'declined\', note, NULL) note FROM wf_reinits WHERE cand_id = ? ORDER BY id DESC', [w.cand_id]);
  res.json({ case: row, stopReason: w.stop_reason, checks: open && K.length ? K.map(k => ({ label: k.label, status: k.stage === 'done' ? 'Completed' : k.stage === 'insuff' ? 'Insufficiency' : k.stage === 'stopped' ? 'Stopped' : 'In progress', result: k.stage === 'done' && (w.stage === 'done' || w.interim_at) ? k.result : '', at: k.at })) : (d.checks || []).map(k => ({ label: k.label, status: 'Not started', result: '' })),
    docs: D, steps: E.map(e => ({ at: e.at, what: (STEP.find(x => x[0].test(e.action)) || [])[1] })).filter((e, i, L) => e.what && (!i || L[i - 1].what !== e.what)), reports: P, reinits: R, can: { stop: !['done', 'stop'].includes(w.stage) && !w.stop_ask, reinit: w.stage === 'done' && !R.some(x => ['pending', 'progress'].includes(x.status)) } });
}));
clientPortalRouter.post('/portal/cases/:id/reinitiate', wrap(async (req, res) => {
  const reason = txt(req.body?.reason); if (reason.length < 5) fail(400, 'Write why the case should be verified again.', { field: 'reason' });
  await tx(async c => { const w = await mine(c, req, req.params.id, true); await askReinit(c, w, { user: req.user, reason }); await c.query('UPDATE wf_candidates SET updated_at = ? WHERE cand_id = ?', [nowSql(), w.cand_id]); await event(c, { cand: w.cand_id, action: 'Client asks for a re-initiation', note: `${w.name} · ${w.client_name || w.client_code} · ${reason}`, act: 'workflow.mail', user: req.user }); });
  res.json({ ok: true });
}));
clientPortalRouter.post('/portal/cases/:id/stop', wrap(async (req, res) => {
  const reason = txt(req.body?.reason); if (reason.length < 5) fail(400, 'Write why the case should be stopped.', { field: 'reason' });
  await tx(async c => { const w = await mine(c, req, req.params.id, true); if (['done', 'stop'].includes(w.stage)) fail(409, w.stage === 'done' ? 'This case is already completed.' : 'This case is already stopped.'); if (w.stop_ask) fail(409, 'You have already asked us to stop this case.');
    await c.query('UPDATE wf_candidates SET stop_ask = ?, stop_reason = ?, stop_by = ?, updated_at = ? WHERE cand_id = ?', [nowSql(), reason, req.user.name, nowSql(), w.cand_id]); await event(c, { cand: w.cand_id, action: 'Client asks to stop the case', note: `${w.name} · ${w.client_name || w.client_code} · ${reason}`, act: 'workflow.mail', user: req.user }); });
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------- insufficiencies */
clientPortalRouter.get('/portal/queries', wrap(async (req, res) => {
  const [o, op] = own(req), [Q] = await pool.query(`SELECT q.*, w.name, w.emp_code, w.client_code cc, k.label FROM wf_queries q JOIN wf_candidates w ON w.cand_id = q.cand_id LEFT JOIN wf_checks k ON k.id = q.check_id WHERE w.client_code = ?${o} AND q.portal_at IS NOT NULL ORDER BY q.id DESC LIMIT 3000`, [req.user.client_code, ...op]);
  const bare = Q.filter(q => !q.check_id && !q.need_docs).map(q => q.cand_id), M = new Map(); if (bare.length) { const [d] = await pool.query("SELECT cand_id, doc_name FROM wf_documents WHERE cand_id IN (?) AND (status = 'Requested' OR (rule = 'must' AND status = 'Pending'))", [bare]); d.forEach(x => M.set(x.cand_id, [...(M.get(x.cand_id) || []), x.doc_name])); }
  const [F] = Q.length ? await pool.query('SELECT check_key k, file_name name FROM documents WHERE check_key IN (?)', [Q.map(q => `clear-${q.id}`)]) : [[]];
  res.json({ rows: Q.map(q => ({ id: q.id, kind: q.kind, cand: q.cand_id, name: q.name, emp: q.emp_code, check: q.label || 'Whole case', reason: q.body, docs: q.need_docs || (M.get(q.cand_id) || []).join(', '), raisedAt: q.portal_at, state: QSTATE[q.status] || 'Being checked', open: q.status === 'client', back: q.status === 'client' ? q.reject_note : '', answer: q.client_text, answeredBy: q.client_name, answeredAt: q.client_at, closedAt: q.closed_at, files: F.filter(f => f.k === `clear-${q.id}`).map(f => f.name) })) });
}));
/* { text, files: [{ name, data }] } → CRT */
clientPortalRouter.post('/portal/queries/:id/answer', wrap(async (req, res) => {
  const text = txt(req.body?.text, 4000), files = Array.isArray(req.body?.files) ? req.body.files.slice(0, 10) : [], out = files.flatMap(f => unpack(f.name, Buffer.from(String(f.data || '').replace(/^data:[^,]*,/, ''), 'base64')).files);
  if (!out.length && text.length < 3) fail(400, 'Upload the documents, or write your clarification.', { field: 'text' });
  await tx(async c => {
    const [[x]] = await c.query('SELECT cand_id FROM wf_queries WHERE id = ? AND portal_at IS NOT NULL', [+req.params.id]); if (!x) fail(404, 'Not found.'); const w = await mine(c, req, x.cand_id, true), [[q]] = await c.query('SELECT q.*, k.label FROM wf_queries q LEFT JOIN wf_checks k ON k.id = q.check_id WHERE q.id = ? FOR UPDATE', [+req.params.id]);
    if (q.status !== 'client') fail(409, q.status === 'review' ? 'You have already answered. We check your answer now.' : 'This is already cleared.');
    for (const f of out) await c.query('INSERT INTO documents (cand_id, check_key, file_name, mime_type, size_bytes, content, uploaded_by) VALUES (?,?,?,?,?,?,?)', [w.cand_id, `clear-${q.id}`, f.name.slice(0, 255), f.type, f.buf.length, f.buf, req.user.id]);
    await c.query("UPDATE wf_queries SET status = 'review', client_text = ?, client_id = ?, client_name = ?, client_at = ? WHERE id = ?", [text || `${out.length} document${out.length === 1 ? '' : 's'} uploaded`, req.user.id, req.user.name, nowSql(), q.id]); await c.query('UPDATE wf_candidates SET updated_at = ? WHERE cand_id = ?', [nowSql(), w.cand_id]);
    await event(c, { cand: w.cand_id, check: q.check_id, action: `Client answered the ${q.kind.toLowerCase()}`, note: `${w.name}${q.label ? ` · ${q.label}` : ''} · ${w.client_name || w.client_code}${out.length ? ` · ${out.length} document${out.length === 1 ? '' : 's'}` : ''}${text ? ` · ${text}` : ''}`, target: q.crt_id || null, act: q.crt_id ? '-' : 'reports.deliver', user: req.user });
  });
  res.json({ ok: true, files: out.length });
}));

/* ---------------------------------------------------------------- reports */
clientPortalRouter.get('/portal/reports', wrap(async (req, res) => {
  const [o, op] = own(req), [R] = await pool.query(`SELECT r.id, r.cand_id cand, w.name, w.emp_code emp, r.kind, r.version, r.result, r.created_at at, r.size_bytes size, w.days FROM wf_reports r JOIN wf_candidates w ON w.cand_id = r.cand_id WHERE w.client_code = ?${o} ORDER BY r.id DESC LIMIT 5000`, [req.user.client_code, ...op]); res.json({ rows: R });
}));
clientPortalRouter.get('/portal/reports/:id/file', wrap(async (req, res) => {
  const [o, op] = own(req), [[r]] = await pool.query(`SELECT r.file_name, r.content FROM wf_reports r JOIN wf_candidates w ON w.cand_id = r.cand_id WHERE r.id = ? AND w.client_code = ?${o}`, [+req.params.id, req.user.client_code, ...op]); if (!r) fail(404, 'The report was not found.');
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `${req.query.dl ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(r.file_name)}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }); res.send(r.content);
}));

/* ---------------------------------------------------------------- invitations */
clientPortalRouter.post('/portal/invites/:id/resend', wrap(async (req, res) => { await resend(req, await mine(pool, req, req.params.id)); res.json({ ok: true }); }));

/* ---------------------------------------------------------------- invoices: view and download only */
clientPortalRouter.get('/portal/invoices', wrap(async (req, res) => { admin(req); const [R] = await pool.query("SELECT i.*, (SELECT GROUP_CONCAT(kind) FROM client_invoice_files f WHERE f.invoice_id = i.id) files FROM client_invoices i WHERE i.client_code = ? ORDER BY i.year DESC, i.month DESC, i.id DESC", [req.user.client_code]); res.json({ rows: R.map(i => invoiceRow(i, false)) }); }));
clientPortalRouter.get('/portal/invoices/:id/:kind', wrap(async (req, res) => { admin(req); const [[i]] = await pool.query('SELECT id FROM client_invoices WHERE id = ? AND client_code = ?', [+req.params.id, req.user.client_code]); if (!i) fail(404, 'The invoice was not found.'); await sendInvoiceFile(res, i.id, req.params.kind, !!req.query.dl); }));

/* ---------------------------------------------------------------- accounts and activity of the own organisation */
clientPortalRouter.get('/portal/users', wrap(async (req, res) => { admin(req); const [U] = await pool.query("SELECT id, name, username, email, role_id role, active, last_login_at last FROM app_users WHERE client_code = ? AND role_id IN ('clientadmin','clientuser') ORDER BY name", [req.user.client_code]); res.json({ rows: U.map(u => ({ ...u, username: u.username || u.email, email: undefined, active: !!u.active })) }); }));
clientPortalRouter.get('/portal/activity', wrap(async (req, res) => { admin(req); const [L] = await pool.query('SELECT id, at, user_name name, action, detail FROM activity_log WHERE client_code = ? ORDER BY id DESC LIMIT 1000', [req.user.client_code]); res.json({ rows: L }); }));
