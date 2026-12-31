/* What each person sees first: the client email checkpoint (CRT, Operations Head, Admin), the live dashboard (“my work”), the Team Lead's
   deputy, and which documents are mandatory for a client. Rules: src/mailwatch.js, src/docrules.js, src/rbac.js. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { accessFor, needs, staffAccess, deputies, TEAMS } from '../rbac.js';
import { parse, nowSql, fail, event, lockCand, refreshDocs } from '../workflow.js';
import { getSla } from '../allocation.js';
import { isVerifier } from '../casework.js';
import { RULES, stdRule, groupOf, applyRules } from '../docrules.js';
import { watchSettings, workMinutes } from '../mailwatch.js';

export const deskRouter = Router();
const wrap = f => async (req, res, next) => { try { await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
const acc = async req => req.access || (req.access = await accessFor(req.user));
const txt = (v, n = 500) => String(v ?? '').trim().slice(0, n);
const utc = s => (s ? new Date(`${String(s).replace(' ', 'T')}Z`) : null);
const setSetting = (c, k, v, user) => c.query('INSERT INTO wf_settings (k, v, updated_name, updated_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE v = VALUES(v), updated_name = VALUES(updated_name), updated_at = VALUES(updated_at)', [k, String(v), user.name, nowSql()]);

/* ================================================================ client email checkpoint ================================================================ */
const MAIL = ['workflow.mail', 'mails.oversee'];
/** cases in an email against cases entered from it. gap > 0: some are not entered yet; gap < 0: more than the email had */
async function withTally(rows) {
  const H = rows.map(r => r.handover_id).filter(Boolean), M = new Map();
  if (H.length) { const [n] = await pool.query("SELECT handover_id id, COUNT(*) n, SUM(docs_available) docs, SUM(on_hold) hold FROM wf_candidates WHERE handover_id IN (?) GROUP BY handover_id", [H]); n.forEach(x => M.set(x.id, x)); }
  return rows.map(r => { const t = M.get(r.handover_id) || {}, entered = r.handover_id ? +t.n || 0 : r.status === 'done' ? Math.max(0, (r.cases_sent || 0) - r.cases_held) : 0;
    return { ...r, entered, docs: +t.docs || 0, insuff: +t.hold || 0, gap: r.cases_sent == null || r.status !== 'done' ? 0 : r.cases_sent - r.cases_held - entered }; });
}
deskRouter.get('/workflow/mail-check', needs(...MAIL), wrap(async (req, res) => {
  const days = Math.min(180, Math.max(1, +req.query.days || 30)), set = await watchSettings();
  const [rows] = await pool.query("SELECT * FROM wf_mail_watch WHERE status = 'open' OR received_at >= UTC_TIMESTAMP() - INTERVAL ? DAY ORDER BY received_at DESC LIMIT 3000", [days]);
  /* the same email may be in my own mailbox although it was first seen in a colleague's */
  const ids = rows.map(r => r.message_id).filter(Boolean), mine = new Map(); if (ids.length) { const [m] = await pool.query('SELECT id, message_id FROM zoho_mail_messages WHERE user_id = ? AND message_id IN (?)', [req.user.id, ids]); m.forEach(x => mine.set(x.message_id, x.id)); }
  res.set('Cache-Control', 'no-store');
  res.json({ me: req.user.id, settings: set, oversee: (await acc(req)).actions.includes('mails.oversee'), rows: (await withTally(rows)).map(r => { const wait = r.status === 'open' ? workMinutes(utc(r.received_at)) : null;
    return { id: r.id, mail: r.user_id === req.user.id ? r.mail_pk : mine.get(r.message_id) || null, owner: r.user_name, ownerId: r.user_id, client: r.client_code, clientName: r.client_name || '', fromAddr: r.from_addr, fromName: r.from_name, subject: r.subject, snippet: r.snippet, files: r.files, at: r.received_at, kind: r.kind, status: r.status, action: r.action, note: r.note, by: r.acted_name, actedAt: r.acted_at,
      handover: r.handover_id, sent: r.cases_sent, held: r.cases_held, heldNote: r.held_note, entered: r.entered, docs: r.docs, insuff: r.insuff, gap: r.gap, wait, late: wait != null && wait >= set.escalate ? 2 : wait != null && wait >= set.alert ? 1 : 0 }; }) });
}));
/* a person says what was done: { op: done | none | open, note, cases, held, heldNote } */
deskRouter.post('/workflow/mail-check/:id', needs(...MAIL), wrap(async (req, res) => {
  const b = req.body || {}, op = b.op, note = txt(b.note), num = v => (v == null || v === '' ? null : Number(v));
  if (!['done', 'none', 'open', 'count'].includes(op)) fail(400, 'Choose what was done.');
  if (op !== 'open' && op !== 'count' && note.length < 3) fail(400, op === 'none' ? 'Say why no action is needed.' : 'Say what was done.', { field: 'note' });
  const cases = num(b.cases), held = num(b.held) || 0; for (const n of [cases ?? 0, held]) if (!Number.isInteger(n) || n < 0 || n > 5000) fail(400, 'Enter whole numbers.', { field: 'cases' });
  await tx(async c => {
    const [[k]] = await c.query('SELECT * FROM wf_mail_watch WHERE id = ? FOR UPDATE', [+req.params.id]); if (!k) fail(404, 'This email is no longer on the list.');
    if (op === 'open') { if (k.handover_id) fail(409, 'This email was sent to the Team Lead. It can’t be opened again.'); await c.query("UPDATE wf_mail_watch SET status = 'open', action = NULL, note = ?, acted_by = NULL, acted_name = NULL, acted_at = NULL WHERE id = ?", [note || null, k.id]); return; }
    if (op === 'count') { if (cases == null) fail(400, 'Enter how many cases are in this email.', { field: 'cases' }); if (held > cases) fail(400, 'Stopped cases can’t be more than the cases in the email.', { field: 'held' }); if (held && txt(b.heldNote).length < 3) fail(400, 'Say which cases are stopped, and why.', { field: 'heldNote' });
      await c.query('UPDATE wf_mail_watch SET cases_sent = ?, cases_held = ?, held_note = ? WHERE id = ?', [cases, held, txt(b.heldNote) || null, k.id]); return; }
    if (k.status !== 'open') fail(409, `${k.acted_name || 'Someone'} already recorded: ${k.action}.`);
    if (op === 'done' && k.kind === 'New case' && cases == null) fail(400, 'Enter how many cases of this email were entered.', { field: 'cases' });
    await c.query('UPDATE wf_mail_watch SET status = ?, action = ?, note = ?, cases_sent = COALESCE(?, cases_sent), acted_by = ?, acted_name = ?, acted_at = ? WHERE id = ?', [op, op === 'none' ? 'No action needed' : 'Done', note, op === 'done' && k.kind === 'New case' ? cases : null, req.user.id, req.user.name, nowSql(), k.id]);
  });
  res.json({ ok: true });
}));
deskRouter.put('/workflow/mail-check/settings', needs('mails.oversee'), wrap(async (req, res) => {
  const a = Number(req.body?.alert), e = Number(req.body?.escalate); for (const [f, v] of [['alert', a], ['escalate', e]]) if (!Number.isInteger(v) || v < 5 || v > 3000) fail(400, 'Enter whole minutes, from 5 to 3000.', { field: f });
  if (e <= a) fail(400, 'The second alert must come after the first.', { field: 'escalate' });
  await setSetting(pool, 'mail.alert', a, req.user); await setSetting(pool, 'mail.escalate', e, req.user); res.json({ ok: true });
}));
/* cases per client, week by week or month by month */
deskRouter.get('/workflow/volume', needs(...MAIL), wrap(async (req, res) => {
  const month = req.query.by === 'month', n = month ? 6 : 8, tz = 330, local = new Date(Date.now() + tz * 60e3), P = [];       // India time
  let d = month ? new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1)) : new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - (local.getUTCDay() + 6) % 7));
  for (let i = 0; i < n; i++) { P.unshift(d); d = month ? new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)) : new Date(+d - 7 * 86400e3); }
  const from = new Date(+P[0] - tz * 60e3).toISOString().slice(0, 19).replace('T', ' '), at = s => { const t = +utc(s) + tz * 60e3; let i = P.length - 1; while (i > 0 && +P[i] > t) i--; return i; };
  const [C] = await pool.query('SELECT client_code c, client_name n, created_at at FROM wf_candidates WHERE created_at >= ?', [from]), M = new Map();
  for (const x of C) { if (!M.has(x.c)) M.set(x.c, { client: x.c, name: x.n || x.c, v: P.map(() => 0) }); M.get(x.c).v[at(x.at)]++; }
  res.set('Cache-Control', 'no-store'); res.json({ by: month ? 'month' : 'week', periods: P.map(p => p.toISOString().slice(0, 10)), rows: [...M.values()].map(r => ({ ...r, total: r.v.reduce((a, b) => a + b, 0) })) });
}));

/* ================================================================ dashboard: my work ================================================================ */
deskRouter.get('/workflow/my-work', wrap(async (req, res) => {
  if (/^client/.test(req.user.role_id)) fail(403, 'This is for Voltech staff.');
  const a = await acc(req), A = new Set(a.actions), me = req.user.id, sla = await getSla(), now = Date.now(), out = [], admin = A.has('roles.manage') || A.has('mails.oversee');
  const add = (r, soonMs) => { const due = utc(r.due); out.push({ ...r, state: r.hold ? 'hold' : r.group === 'assign' ? (due && due < now ? 'late' : 'new') : !due ? 'ok' : due < now ? 'late' : due - now <= soonMs ? 'soon' : 'ok' }); };
  const cand = (w, group) => add({ k: 'cand', group, id: w.cand_id, name: w.name, client: w.client_name || w.client_code, what: { crt: 'Complete and share', tl: 'Assign for document collection', docs: 'Document collection', collected: 'Assign for data entry', entry: 'Data entry' }[w.stage], stage: w.stage, since: w.assigned_at || w.shared_at || w.created_at, due: w.stage === 'docs' ? w.doc_due_at : w.stage === 'entry' ? w.de_due_at : null, hold: !!w.on_hold, who: w.assigned_name, note: w.return_reason ? `Returned: ${w.return_reason}` : '' }, sla[w.stage] ? sla[w.stage] * 3600e3 * 0.25 : 0);
  const check = (k, group) => add({ k: 'check', group, id: k.id, name: k.name, client: k.client_name || k.client_code, what: k.label, stage: k.stage, since: k.assigned_at || k.received_at, due: k.due_at, hold: k.stage === 'insuff', who: k.assigned_name, note: k.back_note ? 'Returned by QC' : k.stage === 'waiting' ? 'Waiting for confirmation' : k.stage === 'confirmed' ? 'Confirmation received' : '' }, 2 * 86400e3);
  const KQ = 'SELECT k.*, w.name, w.client_name, w.client_code FROM wf_checks k JOIN wf_candidates w ON w.cand_id = k.cand_id';
  if (A.has('workflow.collect')) { const [r] = await pool.query("SELECT * FROM wf_candidates WHERE assigned_to = ? AND stage IN ('docs','entry')", [me]); r.forEach(w => cand(w, 'mine')); }
  if (A.has('workflow.collect')) { const [zs] = await pool.query("SELECT * FROM wf_client_zips WHERE status = 'assigned' AND worker_id = ? ORDER BY id", [me]); for (const z of zs) add({ k: 'zip', at: 'mine', group: 'mine', id: String(z.id), name: z.file_name, client: z.client_name, what: `ZIP file: ${z.docs} documents to put into cases`, since: z.worker_at, due: null, note: z.worker_note || '' }, 0); }
  if (A.has('workflow.verify')) { const [r] = await pool.query(`${KQ} WHERE k.assigned_to = ? AND k.stage NOT IN ('done','stopped')`, [me]); r.forEach(k => check(k, 'mine')); }
  if (A.has('workflow.assign') && !isVerifier(A, a.vteams)) { const [r] = await pool.query("SELECT * FROM wf_candidates WHERE stage IN ('tl','collected') OR (stage IN ('docs','entry') AND assigned_to <> ?)", [me]); r.forEach(w => cand(w, ['tl', 'collected'].includes(w.stage) ? 'assign' : 'team')); }
  if (A.has('workflow.assign') && !admin && !isVerifier(A, a.vteams)) { const [zs] = await pool.query("SELECT * FROM wf_client_zips WHERE status = 'assigned' ORDER BY id"); for (const z of zs) if (z.worker_id !== me) add({ k: 'zip', at: 'lead', group: z.worker_id ? 'team' : 'assign', who: z.worker_name, id: String(z.id), name: z.file_name, client: z.client_name, what: `ZIP file: ${z.docs} documents to put into cases`, since: z.worker_at || z.assigned_at, due: null, note: z.lead_note || '' }, 0); }
  if (A.has('checks.assign')) { const t = (a.vteams || []).filter(x => TEAMS[x]), [r] = await pool.query(`${KQ} WHERE k.stage NOT IN ('done','stopped') AND COALESCE(k.assigned_to, 0) <> ?${t.length ? ' AND k.team IN (?)' : ''}`, t.length ? [me, t] : [me]); r.forEach(k => check(k, k.stage === 'new' ? 'assign' : 'team')); }
  if (A.has('qc.review')) { const [r] = await pool.query("SELECT w.*, (SELECT MAX(due_at) FROM wf_checks k WHERE k.cand_id = w.cand_id) due FROM wf_candidates w WHERE w.stage = 'qc'"); r.forEach(w => add({ k: 'qc', group: w.qc_to === me ? 'mine' : w.qc_to ? 'team' : 'assign', id: w.cand_id, name: w.name, client: w.client_name || w.client_code, what: 'Quality control', stage: 'qc', since: w.updated_at, due: w.due, hold: false, who: w.qc_to_name, note: w.qc_note ? 'Corrected after QC' : '' }, 2 * 86400e3)); }
  if (A.has('workflow.mail') && !admin) {
    const [r] = await pool.query("SELECT * FROM wf_candidates WHERE stage = 'crt'"); r.forEach(w => cand(w, 'mine'));
    const [zs] = await pool.query("SELECT * FROM wf_client_zips WHERE status = 'new' ORDER BY id"); for (const z of zs) add({ k: 'zip', group: 'mine', id: String(z.id), name: z.file_name, client: z.client_name, what: `Assign to Data Entry: ${z.docs} documents`, since: z.created_at, due: null }, 0);
    const set = await watchSettings(), [m] = await pool.query("SELECT * FROM wf_mail_watch WHERE status = 'open' ORDER BY received_at"); for (const k of m) { const min = workMinutes(utc(k.received_at)); out.push({ k: 'mail', group: k.user_id === me ? 'mine' : 'team', id: k.id, name: k.subject || '(no subject)', client: k.client_name || k.from_addr, what: `Client email: ${k.kind.toLowerCase()}`, since: k.received_at, due: null, who: k.user_name, state: min >= set.escalate ? 'late' : min >= set.alert ? 'soon' : 'ok' }); }
  }
  if (A.has('workflow.mail') && !admin) {
    const [ri] = await pool.query("SELECT r.id, r.reason, r.asked_at, w.name, w.client_name FROM wf_reinits r JOIN wf_candidates w ON w.cand_id = r.cand_id WHERE r.status = 'pending'"); ri.forEach(x => add({ k: 'request', group: 'mine', id: String(x.id), name: x.name, client: x.client_name, what: 'Client asks for a re-initiation', since: x.asked_at, due: null, note: txt(x.reason, 120) }, 0));
    const [st] = await pool.query("SELECT cand_id, name, client_name, stop_ask, stop_reason FROM wf_candidates WHERE stop_ask IS NOT NULL AND stage NOT IN ('stop','done')"); st.forEach(x => add({ k: 'request', group: 'mine', id: x.cand_id, name: x.name, client: x.client_name, what: 'Client asks to stop the case', since: x.stop_ask, due: null, note: txt(x.stop_reason, 120) }, 0));
  }
  if (A.has('reports.deliver') && !admin) {
    const [q] = await pool.query("SELECT q.id, q.kind, q.status qs, q.client_text, q.client_at, q.body, q.forwarded_at, w.name, w.client_name, w.client_code FROM wf_queries q JOIN wf_candidates w ON w.cand_id = q.cand_id WHERE q.status IN ('crt','review') AND (q.crt_id IS NULL OR q.crt_id = ?)", [me]); q.forEach(x => add({ k: x.kind === 'Insufficiency' ? 'insuff' : 'suggest', group: 'mine', id: String(x.id), name: x.name, client: x.client_name || x.client_code, what: x.qs === 'review' ? `Client answered the ${x.kind.toLowerCase()}: verify it` : `${x.kind} to send to the client`, since: x.qs === 'review' ? x.client_at : x.forwarded_at, due: null, note: txt(x.qs === 'review' ? x.client_text : x.body, 120) }, 0));
    const [p] = await pool.query('SELECT r.id, r.created_at, w.name, w.client_name, w.client_code FROM wf_reports r JOIN wf_candidates w ON w.cand_id = r.cand_id WHERE r.sent_at IS NULL AND (r.crt_id IS NULL OR r.crt_id = ?)', [me]); p.forEach(x => add({ k: 'report', group: 'mine', id: String(x.id), name: x.name, client: x.client_name || x.client_code, what: 'Final report to send', since: x.created_at, due: null }, 0));
  }
  const rank = { late: 0, soon: 1, new: 2, ok: 3, hold: 4 }, G = { mine: 0, assign: 1, team: 2 }; out.sort((x, y) => G[x.group] - G[y.group] || rank[x.state] - rank[y.state] || String(x.due || x.since || '').localeCompare(String(y.due || y.since || '')));
  /* finished since Monday */
  const [[w1]] = await pool.query("SELECT SUM(collected_by = ? AND collected_at >= UTC_DATE() - INTERVAL WEEKDAY(UTC_DATE()) DAY) d, SUM(completed_by = ? AND completed_at >= UTC_DATE() - INTERVAL WEEKDAY(UTC_DATE()) DAY) e FROM wf_candidates", [me, me]), [[w2]] = await pool.query("SELECT COUNT(*) n FROM wf_checks WHERE closed_by = ? AND closed_at >= UTC_DATE() - INTERVAL WEEKDAY(UTC_DATE()) DAY", [me]);
  res.set('Cache-Control', 'no-store');
  res.json({ rows: out.slice(0, 2000), week: (+w1.d || 0) + (+w1.e || 0) + (+w2.n || 0), leads: A.has('workflow.assign') || A.has('checks.assign') || A.has('qc.review') });
}));

/* ================================================================ deputy of the Data Entry Team Lead ================================================================ */
deskRouter.get('/workflow/deputy', needs('workflow.assign'), wrap(async (req, res) => {
  const D = await deputies(), all = await staffAccess();
  res.json({ may: !(await acc(req)).deputy, ids: D, people: all.filter(u => u.acts.has('workflow.collect') && (u.deputy || !u.acts.has('workflow.assign'))).map(u => ({ id: u.id, name: u.name, role: u.role, team: u.team, away: u.away, deputy: u.deputy })) });
}));
deskRouter.put('/workflow/deputy', needs('workflow.assign'), wrap(async (req, res) => {
  if ((await acc(req)).deputy) fail(403, 'Only the Team Lead or a manager chooses the deputy.');
  const L = [...new Set((Array.isArray(req.body?.ids) ? req.body.ids : []).map(Number))].slice(0, 5), all = await staffAccess(), P = L.map(id => all.find(u => u.id === id && u.acts.has('workflow.collect'))); if (P.includes(undefined)) fail(400, 'Choose people from the Data Entry team.');
  const was = await deputies(); await setSetting(pool, 'deputy.de', L.join(','), req.user);
  for (const u of P) if (!was.includes(u.id)) await event(pool, { action: 'You are the deputy of the Team Lead', note: 'You can allocate and reassign cases in Team Candidates. Reload Square to see the page.', target: u.id, act: '-', user: req.user });
  res.json({ ok: true, names: P.map(u => u.name) });
}));

/* ================================================================ mandatory documents ================================================================ */
deskRouter.get('/workflow/doc-rules', needs('workflow.assign', 'clients.manage'), wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT client_code client, doc_key `key`, rule FROM wf_doc_rules'), keys = String(req.query.keys || '').split(',').filter(k => /^doc:[a-z0-9-]{1,55}$/.test(k)).slice(0, 200);
  res.json({ rows, std: Object.fromEntries(keys.map(k => [k, stdRule(k)])), groups: Object.fromEntries(keys.map(k => [k, groupOf(k)])) });
}));
/* { client: '' | code, rules: { 'doc:…': must | any | opt | '' } } — '' = as usual */
deskRouter.put('/workflow/doc-rules', needs('workflow.assign', 'clients.manage'), wrap(async (req, res) => {
  const client = txt(req.body?.client, 60), R = Object.entries(req.body?.rules || {}).filter(([k, v]) => /^doc:[a-z0-9-]{1,55}$/.test(k) && (v === '' || RULES.includes(v))).slice(0, 200);
  if (client) { const [[x]] = await pool.query('SELECT 1 x FROM clients WHERE rec_key = ? AND deleted = 0', [client]); if (!x) fail(404, 'The client was not found.'); }
  const n = await tx(async c => {
    for (const [k, v] of R) if (v) await c.query('INSERT INTO wf_doc_rules (client_code, doc_key, rule, updated_name, updated_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE rule = VALUES(rule), updated_name = VALUES(updated_name), updated_at = VALUES(updated_at)', [client, k, v, req.user.name, nowSql()]); else await c.query('DELETE FROM wf_doc_rules WHERE client_code = ? AND doc_key = ?', [client, k]);
    const ids = await applyRules(c, client); for (const id of ids) { const w = await lockCand(c, id); await refreshDocs(c, w, req.user); } return ids.length;
  });
  res.json({ ok: true, cases: n });
}));
