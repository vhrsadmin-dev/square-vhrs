/* Re-initiation, Stop Check and the case summary of a client.
     stop       any open case → stage "stop"; its open checks rest ("stopped"), open insufficiencies are closed. resume() brings it back to where it was
     re-initiate  a completed case → back to the verification teams with the chosen checks; QC then makes a new version of the report
   A client asks for both in the client login; CRT decides (CRT Intake → Client requests). CRT can also do it directly on the case.

   Case summary (the numbers of the client dashboard): Overall = Positive + Negative + Amber + In progress + Stop check.
   Insufficiency, Interim and Re-initiation are marks on these cases, so one case can be counted in "In progress" and in one of them. */
import { pool } from './db.js';
import { parse, nowSql, fail, event, move, patchRecord } from './workflow.js';
import { setCheck } from './casework.js';
import { notice } from './notices.js';

const later = ms => new Date(Date.now() + ms).toISOString().slice(0, 19).replace('T', ' '), ms = s => +new Date(`${String(s).replace(' ', 'T')}Z`);

export async function stopCase(c, w, { user, reason }) {
  if (['done', 'stop'].includes(w.stage)) fail(409, w.stage === 'done' ? 'This case is completed.' : 'This case is already stopped.');
  const [K] = await c.query("SELECT * FROM wf_checks WHERE cand_id = ? AND stage <> 'done' FOR UPDATE", [w.cand_id]);
  for (const k of K) await setCheck(c, k, { stage: 'stopped', next_follow_at: null, paused_at: null });
  await c.query("UPDATE wf_queries SET status = 'closed', answer = COALESCE(answer, 'The case was stopped.'), closed_name = ?, closed_at = ? WHERE cand_id = ? AND status <> 'closed'", [user.name, nowSql(), w.cand_id]);
  const who = w.assigned_to && ['docs', 'entry'].includes(w.stage) ? w.assigned_to : null;
  await move(c, w, 'stop', { user, action: 'Case stopped', note: `${w.name} · ${reason}`, target: who, act: '-', set: { stop_from: w.stage, stop_reason: reason, stop_by: user.name, stop_at: nowSql(), stop_ask: null, on_hold: 0, hold_at: null } });
  for (const id of new Set(K.map(k => k.assigned_to).filter(Boolean))) await event(c, { cand: w.cand_id, action: 'Case stopped: no more work on your checks', note: w.name, target: id, act: '-', user });
  await c.query('UPDATE upload_links SET revoked_at = UTC_TIMESTAMP() WHERE cand_id = ? AND revoked_at IS NULL', [w.cand_id]);
  await notice(c, { client: w.client_code, cand: w.cand_id, title: 'Case stopped', body: `Reason: ${reason}`, page: 'portal' });
}
export async function resumeCase(c, w, { user }) {
  if (w.stage !== 'stop') fail(409, 'This case is not stopped.');
  const [K] = await c.query("SELECT * FROM wf_checks WHERE cand_id = ? AND stage = 'stopped' FOR UPDATE", [w.cand_id]), rest = w.stop_at ? Math.max(0, Math.round((Date.now() - ms(w.stop_at)) / 1000)) : 0;
  for (const k of K) await setCheck(c, k, { stage: k.assigned_to ? 'progress' : 'new', paused_sec: k.paused_sec + rest });
  await move(c, w, w.stop_from || 'crt', { user, action: 'Case resumed after Stop Check', note: w.name, target: w.assigned_to || null, act: '-', set: { stop_from: null, stop_reason: null, stop_by: null, stop_at: null, paused_sec: w.paused_sec + rest } });
  for (const id of new Set(K.map(k => k.assigned_to).filter(Boolean))) await event(c, { cand: w.cand_id, action: 'Case resumed: your checks go on', note: w.name, target: id, act: '-', user });
  await notice(c, { client: w.client_code, cand: w.cand_id, title: 'Case resumed', body: 'Our team works on this case again.', page: 'portal' });
}

export async function askReinit(c, w, { user, reason }) {
  if (w.stage !== 'done') fail(409, 'Only a completed case can be re-initiated.');
  const [[o]] = await c.query("SELECT id FROM wf_reinits WHERE cand_id = ? AND status IN ('pending','progress')", [w.cand_id]); if (o) fail(409, 'A re-initiation of this case is already open.');
  const [r] = await c.query('INSERT INTO wf_reinits (cand_id, client_code, reason, asked_by, asked_name, asked_at) VALUES (?,?,?,?,?,?)', [w.cand_id, w.client_code, reason, user.id, user.name, nowSql()]);
  return r.insertId;
}
/** checks: ids of the checks to do again */
export async function startReinit(c, w, R, { user, checks, note }) {
  if (R.status !== 'pending') fail(409, 'This re-initiation was already handled.'); if (w.stage !== 'done') fail(409, 'This case is not completed.');
  const [K] = await c.query('SELECT * FROM wf_checks WHERE cand_id = ? ORDER BY id FOR UPDATE', [w.cand_id]), L = K.filter(k => checks.includes(k.id)); if (!L.length) fail(400, 'Tick the checks to do again.', { field: 'checks' });
  const at = nowSql();
  await move(c, w, 'verify', { user, action: 'Case re-initiated', note: `${w.name} · ${L.map(k => k.label).join(', ')} · ${R.reason}`, act: '-', set: { reinit_at: at, paused_sec: 0, result: null, days: null, qc_note: null, qc_by: null, qc_name: null, qc_at: null }, record: d => { d.result = 'N'; } });
  for (const k of L) {
    const span = k.due_at ? Math.max(864e5, ms(k.due_at) - ms(k.received_at)) : 10 * 864e5;
    await setCheck(c, k, { stage: k.assigned_to ? 'progress' : 'new', result: null, received_at: at, due_at: later(span), paused_at: null, paused_sec: 0, back_note: `Re-initiated by the client: ${R.reason}`.slice(0, 1000), closed_by: null, closed_name: null, closed_at: null, days: null, confirmed_at: null, confirmed_how: null, mail_at: null, next_follow_at: null, follow_n: 0 });
    await event(c, { cand: w.cand_id, check: k.id, action: 'Check re-initiated', note: `${w.name} · ${k.label} · ${R.reason}`, target: k.assigned_to, act: k.assigned_to ? '-' : 'checks.assign', team: k.team, user });
  }
  await c.query("UPDATE wf_reinits SET status = 'progress', started_name = ?, started_at = ?, checks = ?, note = ? WHERE id = ?", [user.name, at, L.map(k => k.label).join(', ').slice(0, 2000), note || null, R.id]);
  await notice(c, { client: w.client_code, cand: w.cand_id, title: 'Re-initiation started', body: `Checks done again: ${L.map(k => k.label).join(', ')}`, page: 'portal' });
}
/** QC cleared the case: an open re-initiation is completed with it */
export async function endReinit(c, w, result) { const [r] = await c.query("UPDATE wf_reinits SET status = 'done', done_at = ?, result = ? WHERE cand_id = ? AND status = 'progress'", [nowSql(), result, w.cand_id]); return r.affectedRows > 0; }

/** an insufficiency or suggestion is settled: files go to the check, the check or the case goes on */
export async function closeQuery(c, { q, w, k }, { user, note, resume }) {
  await c.query("UPDATE wf_queries SET status = 'closed', answer = COALESCE(answer, ?), closed_name = ?, closed_at = ? WHERE id = ?", [note || null, user.name, nowSql(), q.id]);
  await c.query('UPDATE documents SET check_key = ? WHERE check_key = ? AND cand_id = ?', [k ? k.id : 'applicant', `clear-${q.id}`, w.cand_id]);     // the clearance files go to the check
  if (q.kind === 'Insufficiency') {
    const from = k ? k.paused_at : w.hold_at, sec = from ? Math.max(0, Math.round((Date.now() - ms(from)) / 1000)) : 0;
    if (k && k.stage === 'insuff') await setCheck(c, k, { stage: k.assigned_to ? 'progress' : 'new', paused_sec: k.paused_sec + sec, paused_at: null, due_at: k.due_at ? new Date(ms(k.due_at) + sec * 1000).toISOString().slice(0, 19).replace('T', ' ') : null });
    else if (!k) { await c.query("UPDATE wf_candidates SET on_hold = 0, hold_at = NULL, paused_sec = paused_sec + ?, doc_due_at = IF(stage = 'docs', doc_due_at + INTERVAL ? SECOND, doc_due_at), de_due_at = IF(stage = 'entry', de_due_at + INTERVAL ? SECOND, de_due_at) WHERE cand_id = ?", [sec, sec, sec, w.cand_id]); await patchRecord(c, w.cand_id, d => { d.status = w.stage === 'docs' ? 'Pending Documents' : 'Documents Received'; }); }
  }
  await event(c, { cand: w.cand_id, check: q.check_id, user, action: q.kind === 'Insufficiency' ? (resume || 'Case resumed') : 'Suggestion answered', note: `${w.name}${k ? ` · ${k.label}` : ''} · ${note || q.answer || ''}`, target: k?.assigned_to || w.assigned_to || q.raised_by, act: '-' });
}

/* ---------------------------------------------------------------- the client's view */
/* our stages in the client's words */
const SHOWN = { crt: 'Received', tl: 'Collecting documents', docs: 'Collecting documents', collected: 'Data entry', entry: 'Data entry', verify: 'In verification', qc: 'In verification', done: 'Completed', stop: 'Stopped' };
export const inviteState = i => (!i ? '' : i.submitted_at ? 'Submitted' : i.saved_at ? 'Filling in' : i.opened_at ? 'Opened' : i.mail_state === 'sent' ? 'Invited' : i.mail_state === 'failed' ? 'Email not sent' : 'Sending');
export const QSTATE = { client: 'Action needed', review: 'Submitted, being checked', cleared: 'Verified', closed: 'Cleared' };
/** all cases of a client, or only those one Client User added */
export async function clientCases(user, one = null) {
  const own = user.role_id === 'clientuser', p = [user.client_code, ...(own ? [user.id] : []), ...(one ? [one] : [])];
  const [rows] = await pool.query(`SELECT w.*, (SELECT COUNT(*) FROM wf_documents d WHERE d.cand_id = w.cand_id) n, (SELECT COUNT(*) FROM wf_documents d WHERE d.cand_id = w.cand_id AND d.status IN ('Received','Not needed')) got, (SELECT COUNT(*) FROM documents x WHERE x.cand_id = w.cand_id AND x.check_key = 'doc:unsorted') loose,
    (SELECT COUNT(*) FROM wf_queries q WHERE q.cand_id = w.cand_id AND q.kind = 'Insufficiency' AND q.status IN ('client','review') AND q.portal_at IS NOT NULL) ins, (SELECT COUNT(*) FROM wf_checks k WHERE k.cand_id = w.cand_id) kn, (SELECT COUNT(*) FROM wf_checks k WHERE k.cand_id = w.cand_id AND k.stage = 'done') kd
    FROM wf_candidates w WHERE w.client_code = ?${own ? ' AND w.created_by = ?' : ''}${one ? ' AND w.cand_id = ?' : ''} ORDER BY w.created_at DESC, w.cand_id DESC LIMIT 10000`, p);
  const ids = rows.map(r => r.cand_id), R = new Map(), I = new Map(), P = new Map(); if (ids.length) {
    const [ri] = await pool.query('SELECT * FROM wf_reinits WHERE cand_id IN (?) ORDER BY id', [ids]); ri.forEach(x => R.set(x.cand_id, [...(R.get(x.cand_id) || []), x]));
    const [iv] = await pool.query('SELECT i.*, l.opened_at FROM cand_invites i LEFT JOIN upload_links l ON l.id = i.link_id WHERE i.cand_id IN (?)', [ids]); iv.forEach(x => I.set(x.cand_id, x));
    const [rp] = await pool.query("SELECT MAX(id) id, cand_id, kind FROM wf_reports WHERE cand_id IN (?) GROUP BY cand_id, kind", [ids]); rp.forEach(x => P.set(`${x.cand_id}:${x.kind}`, x.id)); }
  return rows.map(w => {
    const re = (R.get(w.cand_id) || []).filter(x => x.status !== 'declined'), last = re[re.length - 1], iv = I.get(w.cand_id), group = w.stage === 'stop' ? 'Stop check' : w.stage === 'done' ? w.result || 'Positive' : 'In progress', waiting = iv && !iv.submitted_at && w.stage === 'crt';
    return { id: w.cand_id, name: w.name, emp: w.emp_code, email: w.email, mobile: w.mobile, group, result: w.stage === 'done' ? w.result : null, insuff: +w.ins, interim: !!w.interim_at && !['done', 'stop'].includes(w.stage), reinit: last ? { pending: 'Pending', progress: 'In progress', done: 'Completed' }[last.status] : '', reinits: re.length, stopAsked: !!w.stop_ask && w.stage !== 'stop',
      status: +w.ins && !['done', 'stop'].includes(w.stage) ? 'Insufficiency' : w.stage === 'stop' ? 'Stopped' : w.stage === 'done' ? 'Completed' : w.on_hold ? 'On hold' : waiting ? 'Waiting for the candidate' : SHOWN[w.stage], invite: inviteState(iv), inviteError: iv && iv.mail_state === 'failed' && !iv.submitted_at ? 'The email could not be sent.' : '', invitedAt: iv ? iv.sent_at || iv.created_at : null, submittedAt: iv ? iv.submitted_at : null,
      checks: +w.kn, checksDone: +w.kd, withDocs: !!w.docs_available, docs: +w.n, docsDone: +w.got, loose: +w.loose, by: w.created_by === user.id ? 'You' : w.channel === 'BGV Portal' ? w.created_name : 'Voltech', at: w.created_at, completedAt: w.stage === 'done' ? w.qc_at : null, days: w.days, report: w.stage === 'done' ? P.get(`${w.cand_id}:final`) || null : P.get(`${w.cand_id}:interim`) || null };
  });
}
export function summary(rows) {
  const n = f => rows.filter(f).length, g = x => n(r => r.group === x), re = rows.filter(r => r.reinit);
  return { overall: rows.length, positive: g('Positive'), negative: g('Negative'), amber: g('Amber'), progress: g('In progress'), insuff: n(r => r.insuff > 0 && r.group === 'In progress'), interim: n(r => r.interim), reinit: re.length, stop: g('Stop check'),
    re: { initiated: re.length, completed: re.filter(r => r.reinit === 'Completed').length, progress: re.filter(r => r.reinit === 'In progress').length, pending: re.filter(r => r.reinit === 'Pending').length } };
}
