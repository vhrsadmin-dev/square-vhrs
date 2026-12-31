/*
 * Verification — the rules after data entry. Routes: routes/cases.js. Timers: followups.js. Tables: wf_checks, wf_check_mails, wf_queries.
 *
 *   a check   new        with the verification Team Lead, to assign
 *             progress   with the team member
 *             waiting    verification email sent · automatic follow-ups run
 *             confirmed  the employer / institution answered ("HR Confirmation Received")
 *             insuff     insufficiency raised · the day count is paused
 *             done       Positive or Negative
 *   a query   (insufficiency or suggestion)  lead → crt → client → cleared → closed
 *             in the client login: client → review (answered) → closed when CRT has verified it
 */
import { pool } from './db.js';
import { parse, nowSql, event, move, patchRecord } from './workflow.js';
import { TEAMS } from './rbac.js';

export { TEAMS };
const EMPLOYMENT = new Set(['EMP', 'UAN', 'REF', 'GAP', 'CV']), EDUCATION = new Set(['ANT']), ADDRESS = new Set(['DB', 'CIBIL', 'DRUG', 'FAM', 'INTG', 'NBR']);
/** check → verification team; Check Master (catalogue) can move a check to another team */
export function teamOf(k, catalog) {
  const own = catalog && ((catalog.edits || {})[k.code] || (catalog.checks || []).find(x => x.code === k.code)), t = own && Array.isArray(own.teams) && own.teams[0];
  if (TEAMS[t]) return t;
  if (EMPLOYMENT.has(k.code) || k.cat === 'Employment') return 'employment';
  if (EDUCATION.has(k.code) || k.cat === 'Education') return 'education';
  return ADDRESS.has(k.code) || k.cat === 'Address' ? 'address' : 'checks';
}
export const secs = (from, to = new Date()) => (from ? Math.max(0, Math.round((to - new Date(`${String(from).replace(' ', 'T')}Z`)) / 1000)) : 0);
export const dayCount = (from, paused) => Math.max(1, Math.ceil((secs(from) - (paused || 0)) / 86400));
export const confirmName = team => (team === 'employment' ? 'HR confirmation received' : 'Confirmation received');

/** data entry is submitted: one row per check, each with its team · the case is in verification */
export async function routeChecks(c, w, user, { set = {}, record, note } = {}) {
  const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ?', [w.cand_id]), d = parse(r.doc), at = nowSql();
  const [[kv]] = await c.query("SELECT v FROM kv_store WHERE scope = 'global' AND k = 'sq.catalog.v1'"), catalog = kv && parse(kv.v);
  let emp = 0; const per = {};
  const used = new Set();
  const rows = (d.checks || []).map((k, i) => {
    /* employers are numbered in the order of the package: Employment 1, Employment 2 … */
    const label = k.code === 'EMP' && /^employment/.test(k.form || '') ? `Employment ${++emp}` : String(k.label || k.code), team = teamOf(k, catalog);
    let id = k.id || `CHK-${w.cand_id.replace(/\D/g, '')}-${i + 1}`; while (used.has(id)) id += 'a'; used.add(id); k.id = id;
    per[team] = (per[team] || 0) + 1; k.label = label;
    return { id, cand_id: w.cand_id, code: String(k.code).slice(0, 20), form: String(k.form || '').slice(0, 40), cat: k.cat || null, label: label.slice(0, 120), team, stage: 'new', received_at: at, due_at: k.due && k.due.$d ? String(k.due.$d).slice(0, 19).replace('T', ' ') : null, updated_at: at };
  });
  await c.query('DELETE FROM wf_checks WHERE cand_id = ?', [w.cand_id]);
  for (const x of rows) await c.query('INSERT INTO wf_checks SET ?', [x]);
  await move(c, w, 'verify', { user, action: 'Data entry submitted · checks sent to the verification teams', note: note || rows.map(x => x.label).join(', '), act: '-', set, record: x => { x.checks = d.checks.map(k => ({ ...k, status: 'Under Verification', assignee: '' })); if (record) record(x); } });
  for (const [team, n] of Object.entries(per)) await event(c, { cand: w.cand_id, action: `New ${TEAMS[team]} check${n === 1 ? '' : 's'}`, note: `${w.name} · ${rows.filter(x => x.team === team).map(x => x.label).join(', ')}`, act: 'checks.assign', team, user });
}

/* a check's stage → what the other screens show on the candidate record */
const shown = k => ({ new: 'Under Verification', progress: 'In Progress', waiting: k.team === 'employment' ? 'Awaiting Employer Response' : k.team === 'education' ? 'Awaiting Institution Response' : 'In Progress', confirmed: 'In Progress', insuff: 'Insufficient', stopped: 'Closed', done: k.result === 'Negative' ? 'Negative' : k.result === 'Amber' ? 'Verified – Discrepancy' : 'Verified – Clear' }[k.stage]);
/** change a check row, and show it on the candidate record */
export async function setCheck(c, k, set) {
  const v = { ...set, updated_at: nowSql() };
  await c.query(`UPDATE wf_checks SET ${Object.keys(v).map(x => `${x} = ?`).join(', ')} WHERE id = ?`, [...Object.values(v), k.id]);
  Object.assign(k, v);
  if (set.stage || set.assigned_name !== undefined) await patchRecord(c, k.cand_id, d => { const x = (d.checks || []).find(y => y.id === k.id); if (x) { x.status = shown(k); x.assignee = k.assigned_name || ''; } d.done = (d.checks || []).filter(y => ['Verified – Clear', 'Verified – Discrepancy', 'Negative'].includes(y.status)).length; d.exec = [...new Set((d.checks || []).map(y => y.assignee).filter(Boolean))].join(', '); });
}
/** the last check is completed → the whole case goes to QC */
export async function caseToQc(c, w, user) {
  const [[n]] = await c.query("SELECT COUNT(*) n, SUM(stage = 'done') d, SUM(result = 'Negative') neg FROM wf_checks WHERE cand_id = ?", [w.cand_id]);
  if (w.stage !== 'verify' || !+n.n || +n.n !== +n.d) return false;
  await move(c, w, 'qc', { user, action: 'All checks completed · sent to QC', note: `${w.name} · ${n.n} checks${+n.neg ? ` · ${n.neg} negative` : ''}`, target: w.qc_to || null, act: w.qc_to ? null : 'qc.review' });
  return true;
}

/** open work of everybody: Map(user id → { docs, entry, employment, education, address, criminal, misc }) */
export async function workloads(c = pool) {
  const M = new Map(), add = (id, k, n) => { if (!id) return; const o = M.get(id) || {}; o[k] = (o[k] || 0) + n; M.set(id, o); };
  const [a] = await c.query("SELECT assigned_to id, stage, COUNT(*) n FROM wf_candidates WHERE stage IN ('docs','entry') GROUP BY assigned_to, stage"); a.forEach(r => add(r.id, r.stage, +r.n));
  const [b] = await c.query("SELECT assigned_to id, team, cat, COUNT(*) n FROM wf_checks WHERE stage NOT IN ('done','stopped') GROUP BY assigned_to, team, cat");
  b.forEach(r => add(r.id, r.team === 'checks' ? (['Criminal', 'Identity'].includes(r.cat) ? 'criminal' : 'misc') : r.team === 'address' && r.cat !== 'Address' ? 'misc' : r.team, +r.n));
  const [z] = await c.query("SELECT worker_id id, COUNT(*) n FROM wf_client_zips WHERE status = 'assigned' AND worker_id IS NOT NULL GROUP BY worker_id").catch(e => { if (['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'].includes(e.code)) return [[]]; throw e; }); z.forEach(r => add(r.id, 'zip', +r.n));      // an older step of the database update is running
  return M;
}

const teamsSql = (A, vteams, col = 'team') => (vteams && vteams.length ? ` AND ${col} IN (${vteams.map(t => pool.escape(t)).join(',')})` : '');
export const inTeams = (vteams, team) => !vteams || !vteams.length || vteams.includes(team);
/** menu counts */
export async function caseSummary(A, me, vteams) {
  const out = { teams: {}, queries: 0, qc: 0, reports: 0 };
  if (A.has('checks.assign')) { const [r] = await pool.query(`SELECT team, COUNT(*) n FROM wf_checks WHERE stage = 'new'${teamsSql(A, vteams)} GROUP BY team`); r.forEach(x => { out.teams[x.team] = +x.n; }); }
  if (A.has('workflow.verify')) { const [r] = await pool.query("SELECT team, COUNT(*) n FROM wf_checks WHERE assigned_to = ? AND stage IN ('progress','confirmed') GROUP BY team", [me]); r.forEach(x => { out.teams[x.team] = (out.teams[x.team] || 0) + +x.n; }); }
  const q = []; if (A.has('workflow.assign') && !isVerifier(A, vteams)) q.push("(status IN ('lead','cleared') AND check_id IS NULL)"); if (A.has('checks.assign')) q.push(`(status IN ('lead','cleared') AND check_id IS NOT NULL${teamsSql(A, vteams)})`); if (A.has('reports.deliver')) q.push("status IN ('crt','review')");
  if (q.length) { const [r] = await pool.query(`SELECT kind, COUNT(*) n FROM wf_queries WHERE ${q.join(' OR ')} GROUP BY kind`); out.insuff = 0; out.suggest = 0; r.forEach(x => { out[x.kind === 'Insufficiency' ? 'insuff' : 'suggest'] = +x.n; }); }
  if (A.has('qc.review')) { const [[r]] = await pool.query("SELECT COUNT(*) n, SUM(qc_to IS NULL) free FROM wf_candidates WHERE stage = 'qc'"); out.qc = +r.n; out.qcFree = +r.free || 0; }
  if (A.has('reports.deliver')) { const [[r]] = await pool.query('SELECT COUNT(*) n FROM wf_reports WHERE sent_at IS NULL AND (crt_id IS NULL OR crt_id = ?)', [me]); out.reports = +r.n; }
  return out;
}
/** which events are for this person → { sql, p } */
/** a verification team's lead has nothing to do with cases before verification: those belong to the Data Entry Team Lead */
export const isVerifier = (A, vteams) => (vteams || []).some(t => TEAMS[t]) && !A.has('roles.manage');
export function newsRules(A, me, vteams) {
  const w = ['target_user = ?'], p = [me], verifier = isVerifier(A, vteams), mine = [...A].filter(k => ['workflow.mail', 'mails.oversee', 'workflow.assign', 'checks.assign', 'qc.review', 'reports.deliver'].includes(k) && !(k === 'workflow.assign' && verifier));
  if (A.has('workflow.assign') && !verifier) w.push("(target_user IS NULL AND target_act IS NULL AND (to_stage = 'tl' OR action = 'Email sent to Team Lead'))");
  if (A.has('workflow.mail')) w.push("(target_user IS NULL AND target_act IS NULL AND to_stage = 'crt' AND from_stage IS NOT NULL)");
  if (mine.length) { w.push(`(target_user IS NULL AND target_act IN (?) AND (target_team IS NULL${vteams && vteams.length ? ' OR target_team IN (?)' : ' OR 1 = 1'}))`); p.push(mine); if (vteams && vteams.length) p.push(vteams); }
  return { sql: `(${w.join(' OR ')})`, p };
}
