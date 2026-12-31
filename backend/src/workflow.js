/*
 * Candidate workflow — the rules. Routes: routes/workflow.js. Tables: wf_* (src/migrations.js).
 *
 *   crt       CRT is entering the candidate (or the Team Lead returned it, or the client added it in the portal)
 *   tl        shared with Data Entry · waiting for the Data Entry Team Lead to assign it
 *   docs      assigned to a Data Entry member for document collection
 *   collected ready for a data entry batch: the documents came with the case (straight from CRT, no collection), or were collected
 *   entry     assigned to a Data Entry member for data entry
 *   verify    data entry submitted · every check is with its verification team (wf_checks, src/casework.js)
 *   qc        every check is completed · quality control
 *   stop      the client stopped the case (Stop Check); CRT can resume it. A completed case can be re-initiated (src/caseflow.js)
 *   done      QC cleared it · the report is in the CRT's completed list
 *
 * The candidate record itself stays in the candidates table (doc), where every other screen reads it. wf_candidates holds the
 * stage and who did what; wf_documents the required documents; wf_events the full history. A candidate can only move on through
 * the functions here, so a stage can't be skipped from the browser.
 */
import { pool, tx } from './db.js';
import { tracks, dueDates, entryStarted } from './allocation.js';
import { rulesFor, groupOf, docState } from './docrules.js';

export const STAGES = { crt: 'With CRT', tl: 'With Team Lead', docs: 'Document collection', collected: 'Ready for batch', entry: 'Data entry', verify: 'In verification', qc: 'Quality control', done: 'Completed', stop: 'Stopped' };
/* stage → what the other screens show on the candidate record */
const RECORD = { crt: ['Not Started', 'Documents'], tl: ['Not Started', 'Documents'], docs: ['Pending Documents', 'Documents'], collected: ['Documents Received', 'Documents'], entry: ['Documents Received', 'Documents'], verify: ['Under Verification', 'Verification'], qc: ['QC Pending', 'QC'], done: ['Closed', 'Terminal'], stop: ['Closed', 'Terminal'] };

export const parse = v => { try { return JSON.parse(v); } catch { return null; } };
export const nowSql = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
export const fail = (status, error, extra = {}) => { throw Object.assign(new Error(error), { status, extra }); };
const s = (v, n) => String(v ?? '').trim().slice(0, n);
export const mob10 = v => String(v || '').replace(/\D/g, '').slice(-10);
const nm = v => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const like = v => `%${String(v).replace(/[\\%_]/g, '\\$&')}%`;

/* target: one person to tell · act (+ team): everybody with this permission (in this verification team) · act '-': nobody */
export const event = (c, e) => c.query('INSERT INTO wf_events (cand_id, handover_id, check_id, action, from_stage, to_stage, note, target_user, target_act, target_team, by_user, by_name, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
  [e.cand || null, e.handover || null, e.check || null, s(e.action, 80), e.from || null, e.to || null, e.note ? s(e.note, 4000) : null, e.target || null, e.act || null, e.team || null, e.user?.id || null, e.user?.name || e.by || 'Candidate (upload link)', nowSql()]);

/** the workflow row, locked for this transaction */
export async function lockCand(c, id) {
  const [[w]] = await c.query('SELECT * FROM wf_candidates WHERE cand_id = ? FOR UPDATE', [id]);
  if (!w) fail(404, 'This candidate is not in the workflow.');
  return w;
}
/** change the candidate record; rev tells browsers with an older copy not to write it back */
export async function patchRecord(c, id, fn) {
  const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ? AND deleted = 0 FOR UPDATE', [id]);
  if (!r) fail(404, 'The candidate record no longer exists.');
  const d = parse(r.doc); fn(d); d.rev = (+d.rev || 0) + 1;
  await c.query('UPDATE candidates SET doc = ? WHERE rec_key = ?', [JSON.stringify(d), id]);
  return d;
}
/** move to a stage: workflow row + record + history */
export async function move(c, w, to, { user, action, note, target, act, team, set = {}, record } = {}) {
  const cols = { stage: to, updated_by: user?.id || null, updated_name: user?.name || 'Candidate (upload link)', updated_at: nowSql(), ...(await dueDates(c, w.stage, to)), ...set };
  Object.assign(cols, tracks(to, { ...w, ...set }));
  await c.query(`UPDATE wf_candidates SET ${Object.keys(cols).map(k => `${k} = ?`).join(', ')} WHERE cand_id = ?`, [...Object.values(cols), w.cand_id]);
  await patchRecord(c, w.cand_id, d => { d.wfStage = to; [d.status, d.group] = RECORD[to]; if (record) record(d); });
  await event(c, { cand: w.cand_id, action, from: w.stage, to, note, target, act, team, user });
  Object.assign(w, cols);
}

/* ---------------------------------------------------------------- creating candidates */
const NAME = /^[A-Za-z][A-Za-z .'-]{0,59}$/;
/** clean and check what was typed. `full` = everything data entry must have before the hand-over to the verification teams */
export function readFields(b, full = false) {
  const f = { first: s(b.first, 60), last: s(b.last, 60), emp: s(b.emp, 40), email: s(b.email, 120).toLowerCase(), dob: s(b.dob, 10), gender: s(b.gender, 10), father: s(b.father, 120),
    a1: s(b.a1, 200), a2: s(b.a2, 200), a3: s(b.a3, 200), dist: s(b.dist, 80), town: s(b.town, 80), state: s(b.state, 60), country: s(b.country, 60) || 'India', pin: s(b.pin, 10), remarks: s(b.remarks, 1000) };
  const raw = s(b.contact, 20).replace(/[\s-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0)/, ''), e = {};
  f.contact = raw;
  if (!f.first) e.first = 'Enter the first name'; else if (!NAME.test(f.first)) e.first = 'Use letters, spaces, dots, hyphens or apostrophes';
  if (f.last && !NAME.test(f.last)) e.last = 'Use letters, spaces, dots, hyphens or apostrophes';
  if (raw && !/^[6-9]\d{9}$/.test(raw)) e.contact = 'Enter a valid 10-digit mobile number';
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) e.email = 'Enter a valid email address';
  if (!raw && !f.email) e.contact = 'Enter a mobile number or an email address';
  if (f.dob) { const d = new Date(`${f.dob}T00:00:00Z`); if (Number.isNaN(+d)) e.dob = 'Enter a valid date'; else if (Date.now() - d < 16 * 365.25 * 864e5) e.dob = 'The candidate must be at least 16 years old'; }
  if (f.pin && !/^[1-9]\d{5}$/.test(f.pin) && f.country === 'India') e.pin = 'Enter a 6-digit pincode';
  if (full) for (const [k, l] of MUST) if (!f[k] && !e[k]) e[k] = `Enter the ${l}`;
  return { f, e };
}
export const MUST = [['first', 'first name'], ['contact', 'mobile number'], ['dob', 'date of birth'], ['gender', 'gender'], ['a1', 'address'], ['town', 'town / city'], ['state', 'state'], ['pin', 'pincode']];
const fmtDob = iso => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—');
const age = iso => (iso ? String(Math.floor((Date.now() - new Date(`${iso}T00:00:00Z`)) / (365.25 * 864e5))) : '');
const fullName = f => [f.first, f.last].filter(Boolean).join(' ');
/** typed fields → the keys of the candidate record */
export const recordFields = f => ({ name: fullName(f), first: f.first, last: f.last, mobile: f.contact, email: f.email, dob: fmtDob(f.dob), dobIso: f.dob, age: age(f.dob), gender: f.gender, father: f.father || '—', empCode: f.emp, ref: f.emp, city: f.town || '—', remarks: f.remarks,
  address: { line1: f.a1, line2: f.a2, line3: f.a3, district: f.dist, town: f.town, state: f.state, country: f.country, pin: f.pin } });
export const typedFields = d => { const a = d.address || {}, dash = v => (v && v !== '—' ? v : ''); return { first: d.first || '', last: d.last || '', emp: d.empCode || '', contact: mob10(d.mobile), email: d.email || '', dob: d.dobIso || '', gender: d.gender || '', father: dash(d.father), a1: a.line1 || '', a2: a.line2 || '', a3: a.line3 || '', dist: a.district || '', town: a.town || dash(d.city), state: a.state || '', country: a.country || 'India', pin: a.pin || '', remarks: d.remarks || '' }; };

/** is this person already a candidate? blocks: { field: message } · warns: [{ id, name, why, … }] (allowed with a reason)
    Same client: same email · employee code · name + date of birth · mobile (inside one batch, or both without a batch). Another client: same email or mobile, or name + date of birth. */
export async function findDuplicates(c, client, batchId, f, skipId = '') {
  const w = [], p = [], name = fullName(f);
  if (f.contact) { w.push('doc LIKE ?'); p.push(like(f.contact.slice(-5))); }
  if (f.email) { w.push('doc LIKE ?'); p.push(like(f.email)); }
  if (f.emp) { w.push('doc LIKE ?'); p.push(like(f.emp)); }
  if (f.dob) { w.push('doc LIKE ?'); p.push(like(f.dob)); w.push('doc LIKE ?'); p.push(like(fmtDob(f.dob))); }
  if (!w.length) return { blocks: {}, warns: [] };
  const [rows] = await c.query(`SELECT rec_key, doc FROM candidates WHERE deleted = 0 AND rec_key <> ? AND (${w.join(' OR ')})`, [skipId, ...p]);
  const blocks = {}, warns = [];
  for (const r of rows) {
    const d = parse(r.doc); if (!d) continue;
    const who = `${d.name} (${r.rec_key}${d.batchId ? `, ${d.batchId}` : ''})`, sameDob = !!f.dob && (d.dobIso === f.dob || d.dob === fmtDob(f.dob));
    const M = !!f.contact && mob10(d.mobile) === f.contact, E = !!f.email && String(d.email || '').toLowerCase() === f.email, N = sameDob && nm(d.name) === nm(name);
    if (d.client === client) {
      if (M && (d.batchId || null) === (batchId || null)) blocks.contact ||= `This mobile number already belongs to ${who}`;
      if (E) blocks.email ||= `Already a candidate for this client: ${who}`;
      if (f.emp && String(d.empCode || '').trim().toLowerCase() === f.emp.toLowerCase()) blocks.emp ||= `This employee code is already used by ${who}`;
      if (N) blocks.first ||= `Same name and date of birth as ${who}`;
      else if (M && !blocks.contact && nm(d.name) === nm(name)) warns.push({ id: r.rec_key, name: d.name, client: d.client, why: `same name and mobile in ${d.batchId || 'the candidates without a batch'}` });
    } else if (E || M || N) warns.push({ id: r.rec_key, name: d.name, client: d.client, why: [E && 'same email', M && 'same mobile', N && 'same name and date of birth'].filter(Boolean).join(', ') });
  }
  return { blocks, warns: warns.slice(0, 5) };
}

const cleanChecks = L => (Array.isArray(L) ? L : []).filter(k => k && k.code && k.form).slice(0, 40).map(k => ({ code: s(k.code, 20), cat: s(k.cat, 60), label: s(k.label, 120), form: s(k.form, 40), tat: s(k.tat, 20), tatd: Math.min(365, +k.tatd || 10) }));
export const cleanReq = L => { const seen = new Set(); return (Array.isArray(L) ? L : []).map(d => ({ key: s(d.key, 60), doc: s(d.doc, 120), checks: (Array.isArray(d.checks) ? d.checks : []).map(x => s(x, 80)).join(', ').slice(0, 500) })).filter(d => /^doc:[a-z0-9-]{1,55}$/.test(d.key) && d.doc && !seen.has(d.key) && seen.add(d.key)).slice(0, 40); };
export const recordChecks = (id, checks, made) => checks.map((k, i) => ({ id: `CHK-${id.replace(/\D/g, '')}-${i + 1}`, code: k.code, cat: k.cat, label: k.label, status: 'Not Started', assignee: '', tat: k.tat, due: { $d: new Date(+made + k.tatd * 864e5).toISOString() }, pct: 4, attempts: 0, detail: '', form: k.form }));

/** the check forms set up for a client (Client Master → Assigned checks) */
export async function clientForms(c, client) { const [[cc]] = await c.query("SELECT doc FROM collection_docs WHERE name = 'CLIENT_CHECKS'"); return (parse(cc?.doc) || {})[client] || []; }
/** checks a client asked for one candidate only, on top of its usual ones */
export const addOnOf = async (c, client, forms) => { const own = await clientForms(c, client); return own.length ? forms.filter(k => !own.includes(k)) : []; };

/** one new candidate: record + workflow row + required documents + history. Call inside candidateLock(). */
export async function createCandidate(c, { fields: f, client, clientName, batchId, tat, checks, req, handover, source, channel, docsAvailable, stage, assignee, dupReason, user, task, quiet }) {
  const [ids] = await c.query("SELECT rec_key FROM candidates WHERE rec_key LIKE 'CAN-%'");
  const n = Math.max(26000, ...ids.map(r => +((/^CAN-(\d+)$/.exec(r.rec_key) || [])[1]) || 0)) + 1, id = `CAN-${n}`;
  const made = new Date(), ck = cleanChecks(checks), days = Math.min(365, +tat || Math.max(10, ...ck.map(k => k.tatd))), at = nowSql(), [status, group] = RECORD[stage];
  const [[mx]] = await c.query('SELECT COALESCE(MAX(pos), -1) p FROM candidates');
  const doc = { id, nw: true, by: user.name, ...recordFields(f), client, pkg: 'Selected checks', status, group, created: { $d: made.toISOString() }, source, de: assignee?.name || '', exec: '', pan: '', aad: '—',
    checks: recordChecks(id, ck, made), pct: 4, docPct: 0, done: 0, total: ck.length, result: 'N', batch: null, batchId: batchId || null, priority: 'Normal', consent: 'Pending', day: 1, tatd: days, due: { $d: new Date(+made + days * 864e5).toISOString() }, exp: '—',
    deChecks: ck.map(k => k.form), addOn: await addOnOf(c, client, ck.map(k => k.form)), deStatus: 'Entry Pending', docCol: {}, wfStage: stage, rev: 1, ...(dupReason ? { dupNote: dupReason } : {}) };
  await c.query('INSERT INTO candidates (rec_key, pos, doc, deleted, updated_by) VALUES (?,?,?,0,?)', [id, mx.p + 1, JSON.stringify(doc), user.id]);
  const w = { cand_id: id, name: doc.name.slice(0, 255), client_code: client, client_name: s(clientName, 255), mobile: f.contact || null, email: f.email || null, emp_code: f.emp || null, batch_id: batchId || null, task_id: task || null, handover_id: handover || null, source, channel: channel || null, docs_available: docsAvailable ? 1 : 0, stage, ...tracks(stage, { docs_available: docsAvailable }), ...(await dueDates(c, 'crt', stage)),
    created_by: user.id, created_name: user.name, created_at: at, updated_by: user.id, updated_name: user.name, updated_at: at,
    ...(stage !== 'crt' ? { shared_by: user.id, shared_name: user.name, shared_at: at } : {}), ...(assignee ? { assigned_to: assignee.id, assigned_name: assignee.name, assigned_by: user.id, assigned_by_name: user.name, assigned_at: at } : {}) };
  await c.query('INSERT INTO wf_candidates SET ?', [w]);
  await setRequired(c, id, cleanReq(req), user);
  await event(c, { cand: id, handover, action: 'Candidate created', to: 'crt', note: [`${doc.name} · ${ck.length} checks`, dupReason && `Possible duplicate — ${dupReason}`].filter(Boolean).join(' · '), user });
  if (stage !== 'crt') await event(c, { cand: id, handover, action: assignee ? 'Assigned to Data Entry' : stage === 'collected' ? 'Received with documents · ready for batch' : 'Shared with Data Entry', from: 'crt', to: stage, note: assignee ? assignee.name : docsAvailable ? `${doc.name} · ${w.client_name}` : 'Documents not available yet', target: assignee && assignee.id !== user.id ? assignee.id : null, act: quiet ? '-' : stage === 'collected' ? 'workflow.assign' : null, user });
  return { id, pos: mx.p + 1, doc, w };
}
/** creating is one at a time across the whole team, so two people can't add the same person (or get the same number) in the same second */
const oneAtATime = (name, busy) => fn => tx(async c => {
  const [[l]] = await c.query('SELECT GET_LOCK(?, 15) ok', [name]);
  if (!l.ok) fail(503, busy);
  try { const out = await fn(c); await c.commit(); return out; } catch (e) { await c.rollback(); throw e; } finally { await c.query('SELECT RELEASE_LOCK(?)', [name]).catch(() => {}); }
});
export const candidateLock = oneAtATime('square_new_candidate', 'The server is busy creating other candidates. Try again.');
/** the same for allocating: two people allocating at once must not both count the same workload */
export const allocationLock = oneAtATime('square_allocation', 'Someone else is allocating cases right now. Try again.');

/* ---------------------------------------------------------------- required documents */
export const docName = (key, name) => (key === 'doc:relieving-letter' ? 'Relieving / experience letter' : name);
export async function setRequired(c, id, req, user) {
  const [[w]] = await c.query('SELECT client_code FROM wf_candidates WHERE cand_id = ?', [id]), rule = await rulesFor(c, w && w.client_code);
  const [cur] = await c.query('SELECT doc_key, status FROM wf_documents WHERE cand_id = ?', [id]), have = new Map(cur.map(r => [r.doc_key, r])), want = new Set(req.map(d => d.key));
  for (const d of req) {
    if (have.has(d.key)) await c.query('UPDATE wf_documents SET checks = ? WHERE cand_id = ? AND doc_key = ?', [d.checks, id, d.key]);
    else await c.query("INSERT INTO wf_documents (cand_id, doc_key, doc_name, checks, rule, grp, status, updated_by, updated_name, updated_at) VALUES (?,?,?,?,?,?,'Pending',?,?,?)", [id, d.key, docName(d.key, d.doc), d.checks, rule(d.key), groupOf(d.key), user.id, user.name, nowSql()]);
  }
  for (const k of have.keys()) if (!want.has(k)) await c.query('DELETE FROM wf_documents WHERE cand_id = ? AND doc_key = ?', [id, k]);
}
/** files changed: recompute each document's status. The Data Entry member checks them and submits them to the Team Lead (routes/workflow.js) */
export async function refreshDocs(c, w, user) {
  const [docs] = await c.query('SELECT * FROM wf_documents WHERE cand_id = ? FOR UPDATE', [w.cand_id]);
  const [files] = await c.query("SELECT check_key k, COUNT(*) n FROM documents WHERE cand_id = ? AND check_key LIKE 'doc:%' GROUP BY check_key", [w.cand_id]);
  const n = new Map(files.map(r => [r.k, +r.n]));
  for (const d of docs) {
    const to = n.get(d.doc_key) ? 'Received' : d.status === 'Received' ? 'Pending' : d.status;
    if (to !== d.status) { d.status = to; await c.query('UPDATE wf_documents SET status = ?, updated_by = ?, updated_name = ?, updated_at = ? WHERE cand_id = ? AND doc_key = ?', [to, user?.id || null, user?.name || 'Candidate (upload link)', nowSql(), w.cand_id, d.doc_key]); }
  }
  const st = docState(docs), all = st.complete, unsorted = n.get('doc:unsorted') || 0; n.delete('doc:unsorted');
  await patchRecord(c, w.cand_id, d => { d.docCol = Object.fromEntries([...n].map(([k, v]) => [k, { ...((d.docCol || {})[k] || {}), n: v }])); d.docPct = all ? 100 : Math.round(st.received / st.need * 100); });
  if (all && !w.docs_done_at) {
    w.docs_done_at = nowSql(); await c.query('UPDATE wf_candidates SET docs_done_at = ? WHERE cand_id = ?', [w.docs_done_at, w.cand_id]);
    if (docs.length) await event(c, { cand: w.cand_id, action: st.optional.length ? 'Mandatory documents received' : 'All documents received', note: `${w.name} · ${st.received} document${st.received === 1 ? '' : 's'} in${st.optional.length ? `, optional ones open: ${st.optional.join(', ')}` : ''}`, target: ['docs', 'entry'].includes(w.stage) && w.assigned_to !== user?.id ? w.assigned_to : null, act: '-', user });
  } else if (!all && w.docs_done_at) { w.docs_done_at = null; await c.query('UPDATE wf_candidates SET docs_done_at = NULL WHERE cand_id = ?', [w.cand_id]); }
  return { docs, all, st, unsorted };
}
/** called by routes/documents.js and routes/uploadlinks.js after a file was added or removed */
export async function filesChanged(candId, checkKey, user, action, fileName) {
  if (!String(checkKey).startsWith('doc:') && checkKey !== 'applicant') return;
  await tx(async c => {
    const [[w]] = await c.query('SELECT * FROM wf_candidates WHERE cand_id = ? FOR UPDATE', [candId]);
    if (!w) return;
    const [[d]] = await c.query('SELECT doc_name FROM wf_documents WHERE cand_id = ? AND doc_key = ?', [candId, checkKey]);
    await event(c, { cand: candId, action, note: `${d ? d.doc_name : checkKey === 'doc:unsorted' ? 'To be sorted' : 'Other file'} · ${fileName}`, user });
    if (w.stage === 'entry') await entryStarted(c, candId);
    await refreshDocs(c, w, user);
    /* a document that was still open when the case went on: tell the people who verify it */
    if (!user && w.stage === 'verify') { const [K] = await c.query("SELECT DISTINCT assigned_to id FROM wf_checks WHERE cand_id = ? AND stage NOT IN ('done','stopped') AND assigned_to IS NOT NULL", [candId]); for (const k of K) await event(c, { cand: candId, action: 'The candidate sent another document', note: `${w.name} · ${d ? d.doc_name : fileName}`, target: k.id }); }
  });
}
/** may this person change this candidate's files now? → error text or null */
export async function fileGuard(candId, user, acts) {
  const [[w]] = await pool.query('SELECT stage, assigned_to, assigned_name, docs_available, collected_by FROM wf_candidates WHERE cand_id = ?', [candId]);
  if (!w) return null;
  if (w.stage === 'stop') return 'This case is stopped.';
  if (w.stage === 'qc' || w.stage === 'done') return 'The checks of this candidate are completed. The documents can’t be changed any more.';
  if (w.stage === 'verify') return acts.has('checks.assign') ? null : 'This candidate is being verified. Ask the verification Team Lead if a document must change.';
  if (acts.has('workflow.assign')) return null;
  if (w.stage === 'collected' && w.docs_available && !w.collected_by) return acts.has('workflow.mail') ? null : 'This case is waiting for a data entry batch.';
  if (w.stage === 'collected') return `The documents of this candidate were submitted to the Team Lead.`;
  if (w.stage === 'crt' || w.stage === 'tl') return acts.has('workflow.mail') ? null : 'This candidate is not assigned to you yet.';
  return w.assigned_to === user.id && acts.has('workflow.collect') ? null : `This candidate is assigned to ${w.assigned_name || 'someone else'}.`;
}

/** what is still missing before the verification teams can have the candidate */
export async function openItems(c, w) {
  const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ? AND deleted = 0', [w.cand_id]), d = parse(r?.doc) || {};
  const { e } = readFields(typedFields(d), true);
  const [docs] = await c.query('SELECT doc_key, doc_name, status, rule, grp FROM wf_documents WHERE cand_id = ? ORDER BY doc_name', [w.cand_id]), st = docState(docs);
  const [[fd]] = await c.query("SELECT doc FROM collection_docs WHERE name = 'FORM_DATA'"), forms = parse(fd?.doc) || {};
  /* the check forms Data Entry can open: the candidate's checks that the client still has (Client Master → Assigned checks) */
  const ofClient = await clientForms(c, w.client_code);
  const keys = (Array.isArray(d.deChecks) ? d.deChecks : []).filter(k => ofClient.includes(k) || (d.addOn || []).includes(k));
  return { details: Object.values(e), documents: st.miss, optional: st.optional, checks: keys.length ? keys.filter(k => !forms[`${w.cand_id}:${k}`]) : ['none'], formsDone: keys.filter(k => forms[`${w.cand_id}:${k}`]).length, formsAll: keys.length };
}
