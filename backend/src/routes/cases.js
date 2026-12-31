/* Verification API: checks of the teams · insufficiencies and suggestions · QC · reports. Rules: src/casework.js. Permissions: src/rbac.js. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { accessFor, needs, staffAccess, teamLeads, TEAMS, verifyTeams } from '../rbac.js';
import { parse, nowSql, fail, event, lockCand, patchRecord, move, typedFields, mob10, STAGES } from '../workflow.js';
import { setCheck, caseToQc, workloads, confirmName, dayCount, secs, inTeams, isVerifier } from '../casework.js';
import { sendWork, emails, badEmail } from '../workmail.js';
import { reportPdf, zip } from '../report.js';
import { closeQuery, endReinit } from '../caseflow.js';
import { notice } from '../notices.js';

export const casesRouter = Router();
const wrap = f => async (req, res, next) => { try { await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
const acts = async req => new Set((req.access || (req.access = await accessFor(req.user))).actions);
const txt = (v, n = 1000) => String(v ?? '').trim().slice(0, n);
const TEAM = ['checks.assign', 'workflow.verify'];
const OK_FILE = /^(image\/(png|jpe?g|webp|bmp|tiff?)|application\/pdf)$/;
const ids = (v, n = 300) => (Array.isArray(v) ? v : []).map(String).slice(0, n);
const later = days => new Date(Date.now() + days * 864e5).toISOString().slice(0, 19).replace('T', ' ');

const K = { id: 'id', cand: 'cand_id', label: 'label', cat: 'cat', team: 'team', form: 'form', stage: 'stage', result: 'result', remarks: 'remarks', receivedAt: 'received_at', dueAt: 'due_at', assignedTo: 'assigned_to', assignedName: 'assigned_name', assignedBy: 'assigned_by_name', assignedAt: 'assigned_at', sourceName: 'source_name', sourceRole: 'source_role', sourceEmail: 'source_email', sourcePhone: 'source_phone',
  contacts: 'contacts', lastContact: 'last_contact', lastContactAt: 'last_contact_at', mailAt: 'mail_at', followOn: 'follow_on', followDays: 'follow_days', followN: 'follow_n', nextFollowAt: 'next_follow_at', followError: 'follow_error', confirmedAt: 'confirmed_at', confirmedHow: 'confirmed_how', backNote: 'back_note', closedBy: 'closed_name', closedAt: 'closed_at', days: 'days' };
const kView = k => ({ ...Object.fromEntries(Object.entries(K).map(([a, b]) => [a, k[b]])), followOn: !!k.follow_on, daysNow: k.stage === 'done' ? k.days : dayCount(k.received_at, k.paused_sec + (k.paused_at ? secs(k.paused_at) : 0)) });

/* the check, when this person may work on it: their own, or as Team Lead of the team */
async function mayUse(c, req, id, lock = false) {
  const A = await acts(req), [[k]] = await c.query(`SELECT * FROM wf_checks WHERE id = ?${lock ? ' FOR UPDATE' : ''}`, [String(id)]);
  if (!k) fail(404, 'This check no longer exists.');
  const lead = A.has('checks.assign') && inTeams(req.access.vteams, k.team);
  if (!lead && !(k.assigned_to === req.user.id && A.has('workflow.verify'))) fail(403, k.assigned_name ? `This check is assigned to ${k.assigned_name}.` : 'This check is not assigned to you.');
  k.lead = lead; return k;
}
/* change one check: lock the case first, then the check, so two people never close the last checks at the same time */
const onCheck = (req, stages, fn) => tx(async c => {
  const [[x]] = await c.query('SELECT cand_id FROM wf_checks WHERE id = ?', [String(req.params.id)]); if (!x) fail(404, 'This check no longer exists.');
  const w = await lockCand(c, x.cand_id), k = await mayUse(c, req, req.params.id, true);
  if (w.stage !== 'verify') fail(409, `This case is “${STAGES[w.stage]}”.`);
  if (!stages.includes(k.stage)) fail(409, k.stage === 'new' ? 'Assign this check first.' : k.stage === 'insuff' ? 'This check has an open insufficiency. The Team Lead resumes it when the clearance is in.' : k.stage === 'done' ? 'This check is completed.' : 'This is not possible at the current step.');
  return fn(c, k, w);
});
const OPEN = ['progress', 'waiting', 'confirmed'];

/* ---------------------------------------------------------------- people and lists */
casesRouter.get('/cases/people', needs(...TEAM), wrap(async (req, res) => {
  const L = await workloads(), team = String(req.query.team || ''), all = (await staffAccess()).filter(u => u.acts.has('workflow.verify'));
  const out = all.map(u => { const v = verifyTeams(u.team); return { id: u.id, name: u.name, role: u.role, team: u.team, away: u.away, load: L.get(u.id) || {}, own: v.includes(team), other: v.length > 0 && !v.includes(team) }; });
  res.json({ rows: out.sort((a, b) => b.own - a.own || a.other - b.other || a.name.localeCompare(b.name)) });
}));
/* one Team Lead for each verification team: receives its new checks, assigns them, handles its insufficiencies and suggestions */
const BOSS = ['mails.oversee', 'users.manage'], mayLead = u => u.acts.has('workflow.verify') && !['workflow.assign', 'roles.manage', 'mails.oversee'].some(k => u.acts.has(k));
casesRouter.get('/cases/leads', needs(...TEAM, ...BOSS), wrap(async (req, res) => {
  const A = await acts(req), all = await staffAccess(), L = await teamLeads(), may = BOSS.some(k => A.has(k));
  res.set('Cache-Control', 'no-store');
  res.json({ may, teams: Object.keys(TEAMS).map(t => ({ team: t, name: TEAMS[t], chosen: L[t][0] || null, leads: all.filter(u => u.leads.includes(t)).map(u => ({ id: u.id, name: u.name, away: u.away })) })), people: may ? all.filter(mayLead).map(u => ({ id: u.id, name: u.name, team: u.team, role: u.role, away: u.away })) : [] });
}));
/* { leads: { address: user id or null, … } }; null = as in the user list */
casesRouter.put('/cases/leads', needs(...BOSS), wrap(async (req, res) => {
  const b = req.body?.leads || {}, all = await staffAccess(), was = await teamLeads(), at = later(0), T = Object.keys(TEAMS).filter(t => t in b), P = new Map();
  for (const t of T) { if (!b[t]) continue; const u = all.find(x => x.id === +b[t] && mayLead(x)); if (!u) fail(400, `Choose somebody of the verification teams for ${TEAMS[t]}.`, { field: t }); P.set(t, u); }
  await tx(async c => { for (const t of T) { const u = P.get(t);
    if (u) await c.query('INSERT INTO wf_settings (k, v, updated_name, updated_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE v = VALUES(v), updated_name = VALUES(updated_name), updated_at = VALUES(updated_at)', [`lead.${t}`, String(u.id), req.user.name, at]); else await c.query('DELETE FROM wf_settings WHERE k = ?', [`lead.${t}`]);
    if (u && !was[t].includes(u.id) && !u.leads.includes(t)) await event(c, { action: `You are the Team Lead: ${TEAMS[t]}`, note: 'New checks of this team come to you. Reload Square to see the page.', target: u.id, act: '-', user: req.user }); } });
  res.json({ ok: true });
}));
casesRouter.get('/cases/checks', needs(...TEAM), wrap(async (req, res) => {
  const A = await acts(req), v = req.access.vteams || [], w = [], p = [];
  if (!A.has('checks.assign')) { w.push('k.assigned_to = ?'); p.push(req.user.id); } else if (v.length) { w.push('(k.team IN (?) OR k.assigned_to = ?)'); p.push(v, req.user.id); }
  if (TEAMS[req.query.team]) { w.push('k.team = ?'); p.push(req.query.team); }
  const [rows] = await pool.query(`SELECT k.*, w.name cand_name, w.client_code, w.client_name, w.stage case_stage FROM wf_checks k JOIN wf_candidates w ON w.cand_id = k.cand_id WHERE k.stage <> 'stopped' AND (k.stage <> 'done' OR k.closed_at > ?)${w.length ? ` AND ${w.join(' AND ')}` : ''} ORDER BY k.received_at LIMIT 5000`, [later(-90), ...p]);
  res.set('Cache-Control', 'no-store');
  res.json({ lead: A.has('checks.assign'), teams: v, rows: rows.map(k => ({ ...kView(k), name: k.cand_name, client: k.client_code, clientName: k.client_name, caseStage: k.case_stage })) });
}));

/* reports of vendors (Vendor Master → Checks with vendors), by check */
async function vendorFiles(c, cand) {
  const [a] = await c.query('SELECT rec_key, doc FROM vendor_assignments WHERE deleted = 0 AND doc LIKE ?', [`%"cand":"${cand}"%`]), M = new Map(a.map(x => [`vendor:${x.rec_key}`, (parse(x.doc) || {}).checkId])); if (!M.size) return [];
  const [f] = await c.query('SELECT id, check_key, file_name name, mime_type type, size_bytes size, uploaded_at at FROM documents WHERE cand_id = ? AND check_key IN (?)', [cand, [...M.keys()]]); return f.map(x => ({ id: x.id, name: x.name, type: x.type, size: x.size, at: x.at, check: M.get(x.check_key) }));
}
/* what was declared for a check: the filled check form */
async function formOf(c, cand, form) { const [[fd]] = await c.query("SELECT doc FROM collection_docs WHERE name = 'FORM_DATA'"), v = (parse(fd?.doc) || {})[`${cand}:${form}`]; return v && typeof v === 'object' ? v : {}; }
casesRouter.get('/cases/checks/:id', needs(...TEAM), wrap(async (req, res) => {
  const A = await acts(req), k = await mayUse(pool, req, req.params.id), [[w]] = await pool.query('SELECT * FROM wf_candidates WHERE cand_id = ?', [k.cand_id]), [[r]] = await pool.query('SELECT pos, doc FROM candidates WHERE rec_key = ?', [k.cand_id]), d = parse(r.doc);
  const [docs] = await pool.query('SELECT doc_key, doc_name, checks FROM wf_documents WHERE cand_id = ?', [k.cand_id]), D = new Map(docs.map(x => [x.doc_key, x]));
  const [files] = await pool.query("SELECT id, check_key, file_name name, mime_type type, size_bytes size, uploaded_at at FROM documents WHERE cand_id = ? AND (check_key LIKE 'doc:%' OR check_key = 'applicant' OR check_key = ?) ORDER BY id DESC", [k.cand_id, k.id]);
  const vend = (await vendorFiles(pool, k.cand_id)).filter(f => f.check === k.id);
  /* a document belongs to a check when the check is in its "needed for" list; numbered employers share theirs */
  const word = String(k.label).toLowerCase().replace(/\s*\d+$/, '').replace(/ check$/, ''), fits = f => f.check_key === k.id || (D.get(f.check_key) && String(D.get(f.check_key).checks || '').toLowerCase().includes(word));
  const [mails] = await pool.query('SELECT id, dir, kind, addr, subject, body, files, by_name byName, at FROM wf_check_mails WHERE check_id = ? ORDER BY id DESC', [k.id]);
  const [events] = await pool.query('SELECT id, action, note, by_name byName, at FROM wf_events WHERE check_id = ? ORDER BY id DESC LIMIT 200', [k.id]);
  const [queries] = await pool.query('SELECT id, kind, body, status, raised_name raisedBy, raised_at raisedAt, answer, answered_name answeredBy FROM wf_queries WHERE check_id = ? ORDER BY id DESC', [k.id]);
  const [others] = await pool.query('SELECT id, label, team, stage, result, assigned_name assignedName FROM wf_checks WHERE cand_id = ? AND id <> ? ORDER BY id', [k.cand_id, k.id]);
  const own = k.assigned_to === req.user.id, work = w.stage === 'verify' && OPEN.includes(k.stage) && (own || k.lead);
  res.set('Cache-Control', 'no-store');
  res.json({ check: kView(k), cand: { id: w.cand_id, name: w.name, client: w.client_code, clientName: w.client_name, fields: typedFields(d), stage: w.stage, entryBy: w.completed_name }, record: { k: k.cand_id, p: r.pos, d }, values: await formOf(pool, k.cand_id, k.form),
    files: files.map(f => ({ id: f.id, name: f.name, type: f.type, size: f.size, at: f.at, doc: f.check_key === k.id ? 'Evidence' : (D.get(f.check_key) || {}).doc_name || 'Other', fits: !!fits(f), evidence: f.check_key === k.id })).concat(vend.map(f => ({ ...f, doc: 'Vendor report', fits: true, evidence: false }))), mails, events, queries, others,
    can: { work, assign: k.lead && w.stage === 'verify' && k.stage !== 'done', query: work } });
}));

/* ---------------------------------------------------------------- working on a check */
casesRouter.post('/cases/checks/assign', needs('checks.assign'), wrap(async (req, res) => {
  await acts(req); const L = ids(req.body?.ids), want = [...new Set([].concat(req.body?.to || []).map(Number))], note = txt(req.body?.note), team = (await staffAccess()).filter(u => want.includes(u.id) && u.acts.has('workflow.verify')).sort((a, b) => want.indexOf(a.id) - want.indexOf(b.id));
  if (!L.length) fail(400, 'Choose the checks.'); if (!team.length) fail(400, 'Choose a team member.', { field: 'to' });
  const [cs] = await pool.query('SELECT DISTINCT cand_id FROM wf_checks WHERE id IN (?) ORDER BY cand_id', [L]);
  await tx(async c => {
    for (const x of cs) await lockCand(c, x.cand_id);
    for (const [i, id] of L.entries()) {
      const to = team[i % team.length], k = await mayUse(c, req, id, true); if (!k.lead) fail(403, 'This check belongs to another team.');
      if (k.stage === 'done') fail(409, `${k.label} is already completed.`); if (k.assigned_to === to.id) continue;
      const was = k.assigned_name, [[w]] = await c.query('SELECT name FROM wf_candidates WHERE cand_id = ?', [k.cand_id]);
      await setCheck(c, k, { assigned_to: to.id, assigned_name: to.name, assigned_by_name: req.user.name, assigned_at: nowSql(), ...(k.stage === 'new' ? { stage: 'progress' } : {}) });
      await event(c, { cand: k.cand_id, check: k.id, action: was ? `Reassigned: ${TEAMS[k.team]} check` : `New ${TEAMS[k.team]} check`, note: [`${w.name} · ${k.label}`, was && `${was} → ${to.name}`, note].filter(Boolean).join(' · '), target: to.id === req.user.id ? null : to.id, act: '-', user: req.user });
    }
  });
  res.json({ ok: true, n: L.length, to: team.map(u => u.name).join(', ') });
}));
casesRouter.put('/cases/checks/:id/source', needs(...TEAM), wrap(async (req, res) => {
  const b = req.body || {}, E = emails(b.email), bad = badEmail(E); if (bad) fail(400, `“${bad}” is not a valid email address.`, { field: 'email' });
  await onCheck(req, OPEN, async (c, k) => { await setCheck(c, k, { source_name: txt(b.name, 190) || null, source_role: txt(b.role, 190) || null, source_email: E.join(', ').slice(0, 500) || null, source_phone: txt(b.phone, 40) || null }); await event(c, { cand: k.cand_id, check: k.id, action: 'Contact details saved', note: [k.source_name, k.source_role, k.source_email, k.source_phone].filter(Boolean).join(' · '), user: req.user }); });
  res.json({ ok: true });
}));
casesRouter.post('/cases/checks/:id/contact', needs(...TEAM), wrap(async (req, res) => {
  const how = ['Call', 'WhatsApp', 'Portal', 'Visit'].includes(req.body?.how) ? req.body.how : 'Call', result = txt(req.body?.result, 80); if (!result) fail(400, 'Choose what happened.');
  await onCheck(req, OPEN, async (c, k) => { await setCheck(c, k, { contacts: k.contacts + 1, last_contact: `${how} · ${result}`, last_contact_at: nowSql() }); await event(c, { cand: k.cand_id, check: k.id, action: `${how} recorded`, note: [result, txt(req.body?.note)].filter(Boolean).join(' · '), user: req.user }); });
  res.json({ ok: true });
}));
/* the verification email, with documents of the candidate */
casesRouter.post('/cases/checks/:id/mail', needs(...TEAM), wrap(async (req, res) => {
  const b = req.body || {}, to = emails(b.to), cc = emails(b.cc), text = txt(b.text, 20000), files = ids(b.files, 20).map(Number), every = Math.min(7, Math.max(1, +b.every || 2)); let subject = txt(b.subject, 300);
  if (!to.length) fail(400, 'Enter the email address.', { field: 'to' }); const bad = badEmail([...to, ...cc]); if (bad) fail(400, `“${bad}” is not a valid email address.`, { field: 'to' });
  if (!subject || !text) fail(400, 'Write a subject and a message.');
  const k = await onCheck(req, OPEN, async (c, x) => x); if (!subject.includes(`[${k.id}]`)) subject = `${subject} [${k.id}]`;           // the reference by which an answer is recognised
  const [F] = files.length ? await pool.query('SELECT id, file_name, mime_type, content FROM documents WHERE cand_id = ? AND id IN (?)', [k.cand_id, files]) : [[]]; if (F.length !== files.length) fail(404, 'One of the attachments was removed. Open the check again.');
  const r = await sendWork(req.user.id, { to, cc, subject, text, attachments: F.map(f => ({ name: f.file_name, type: f.mime_type, data: f.content })), context: `check:${k.id}` });
  if (!r.ok) fail(502, `The email was not sent. ${r.error}`);
  await onCheck(req, OPEN, async (c, x) => {
    await c.query("INSERT INTO wf_check_mails (check_id, dir, kind, addr, subject, body, files, message_id, by_user, by_name, at) VALUES (?,'out','request',?,?,?,?,?,?,?,?)", [k.id, [...to, ...cc].join(', ').slice(0, 500), subject, text, F.map(f => f.file_name).join(', ').slice(0, 1000) || null, r.messageId || null, req.user.id, req.user.name, nowSql()]);
    await setCheck(c, x, { stage: 'waiting', source_email: to.join(', ').slice(0, 500), mail_at: nowSql(), mail_by: req.user.id, follow_on: b.follow === false ? 0 : 1, follow_days: every, follow_n: 0, follow_error: null, next_follow_at: later(every), confirmed_at: null, confirmed_how: null });
    await event(c, { cand: k.cand_id, check: k.id, action: 'Verification email sent', note: `${k.label} · ${to.join(', ')}${F.length ? ` · ${F.length} attached` : ''}`, user: req.user });
  });
  res.json({ ok: true });
}));
casesRouter.put('/cases/checks/:id/follow', needs(...TEAM), wrap(async (req, res) => {
  const on = !!req.body?.on, every = Math.min(7, Math.max(1, +req.body?.every || 2));
  await onCheck(req, ['waiting'], async (c, k) => { await setCheck(c, k, { follow_on: on ? 1 : 0, follow_days: every, next_follow_at: on ? later(every) : null, follow_error: null }); await event(c, { cand: k.cand_id, check: k.id, action: on ? `Automatic follow-up every ${every} day${every === 1 ? '' : 's'}` : 'Automatic follow-up switched off', user: req.user }); });
  res.json({ ok: true });
}));
/* an answer that did not come as a reply to the email (phone, letter, portal …) — or one that was no answer yet */
casesRouter.post('/cases/checks/:id/confirm', needs(...TEAM), wrap(async (req, res) => {
  const how = txt(req.body?.how, 255); if (how.length < 3) fail(400, 'Say how the confirmation came in.', { field: 'how' });
  await onCheck(req, ['progress', 'waiting'], async (c, k) => { await setCheck(c, k, { stage: 'confirmed', confirmed_at: nowSql(), confirmed_how: how, next_follow_at: null }); await event(c, { cand: k.cand_id, check: k.id, action: confirmName(k.team), note: how, user: req.user }); });
  res.json({ ok: true });
}));
casesRouter.post('/cases/checks/:id/unconfirm', needs(...TEAM), wrap(async (req, res) => {
  await onCheck(req, ['confirmed'], async (c, k) => { await setCheck(c, k, { stage: k.mail_at ? 'waiting' : 'progress', confirmed_at: null, confirmed_how: null, next_follow_at: k.mail_at && k.follow_on ? later(k.follow_days) : null }); await event(c, { cand: k.cand_id, check: k.id, action: 'Not a confirmation yet · follow-up continues', user: req.user }); });
  res.json({ ok: true });
}));
casesRouter.post('/cases/checks/:id/files', needs(...TEAM), wrap(async (req, res) => {
  const { name, type, data } = req.body || {}; if (!OK_FILE.test(type || '')) fail(400, 'Upload a PDF or an image.');
  const buf = Buffer.from(String(data || '').replace(/^data:[^,]*,/, ''), 'base64'); if (!buf.length) fail(400, 'The file is empty.'); if (buf.length > 10 * 1048576) fail(413, 'Files can be up to 10 MB.');
  await onCheck(req, OPEN, async (c, k) => { await c.query('INSERT INTO documents (cand_id, check_key, file_name, mime_type, size_bytes, content, uploaded_by) VALUES (?,?,?,?,?,?,?)', [k.cand_id, k.id, txt(name, 255) || 'evidence', type, buf.length, buf, req.user.id]); await event(c, { cand: k.cand_id, check: k.id, action: 'Evidence added', note: txt(name, 255), user: req.user }); });
  res.json({ ok: true });
}));
casesRouter.delete('/cases/checks/:id/files/:file', needs(...TEAM), wrap(async (req, res) => {
  await onCheck(req, OPEN, async (c, k) => { const [[f]] = await c.query('SELECT file_name FROM documents WHERE id = ? AND cand_id = ? AND check_key = ?', [+req.params.file, k.cand_id, k.id]); if (!f) fail(404, 'The file was already removed.'); await c.query('DELETE FROM documents WHERE id = ?', [+req.params.file]); await event(c, { cand: k.cand_id, check: k.id, action: 'Evidence removed', note: f.file_name, user: req.user }); });
  res.json({ ok: true });
}));
casesRouter.post('/cases/checks/:id/close', needs(...TEAM), wrap(async (req, res) => {
  const result = req.body?.result, remarks = txt(req.body?.remarks, 4000); if (!['Positive', 'Amber', 'Negative'].includes(result)) fail(400, 'Choose Positive, Amber or Negative.', { field: 'result' });
  if (result !== 'Positive' && remarks.length < 5) fail(400, 'Write what does not match. It is printed in the report.', { field: 'remarks' });
  const qc = await onCheck(req, OPEN, async (c, k, w) => {
    const [[q]] = await c.query("SELECT COUNT(*) n FROM wf_queries WHERE check_id = ? AND status <> 'closed'", [k.id]); if (+q.n) fail(409, 'A suggestion on this check is still open. Wait for the answer, or ask the Team Lead to close it.');
    await setCheck(c, k, { stage: 'done', result, remarks: remarks || null, closed_by: req.user.id, closed_name: req.user.name, closed_at: nowSql(), days: dayCount(k.received_at, k.paused_sec), next_follow_at: null, back_note: null });
    await event(c, { cand: k.cand_id, check: k.id, action: `Check completed: ${result}`, note: `${w.name} · ${k.label} · ${k.days} day${k.days === 1 ? '' : 's'}`, act: 'checks.assign', team: k.team, user: req.user });
    return caseToQc(c, w, req.user);
  });
  res.json({ ok: true, qc });
}));

/* ---------------------------------------------------------------- insufficiencies and suggestions */
const QN = { Insufficiency: 'Insufficiency', Suggestion: 'Suggestion' };
async function crtOf(c, w) {
  const [[m]] = await c.query('SELECT doc FROM client_master WHERE code = ?', [w.client_code]), sp = (parse(m?.doc) || {}).ispoc, L = (await staffAccess(c)).filter(u => u.acts.has('reports.deliver'));
  return L.find(u => sp && u.staffId === sp) || L.find(u => u.id === w.created_by) || null;
}
casesRouter.post('/cases/queries', needs(...TEAM, 'workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const A = await acts(req), kind = QN[req.body?.kind], text = txt(req.body?.text, 4000), check = txt(req.body?.check, 60); if (!kind) fail(400, 'Choose insufficiency or suggestion.'); if (text.length < 5) fail(400, kind === 'Insufficiency' ? 'Say what is missing or unclear.' : 'Write the suggestion.', { field: 'text' });
  const add = (c, w, k) => c.query("INSERT INTO wf_queries (cand_id, check_id, kind, team, body, need_docs, status, raised_by, raised_name, raised_at) VALUES (?,?,?,?,?,?,'lead',?,?,?)", [w.cand_id, k?.id || null, kind, k?.team || null, text, txt(req.body?.docs, 500) || null, req.user.id, req.user.name, nowSql()]);
  if (check) { req.params.id = check; await onCheck(req, OPEN, async (c, k, w) => {
    await add(c, w, k); if (kind === 'Insufficiency') await setCheck(c, k, { stage: 'insuff', paused_at: nowSql(), next_follow_at: null });
    await event(c, { cand: w.cand_id, check: k.id, action: `${kind} raised`, note: `${w.name} · ${k.label} · ${text}`, act: 'checks.assign', team: k.team, user: req.user }); }); }
  else await tx(async c => {
    const w = await lockCand(c, txt(req.body?.cand, 60)); if (!['docs', 'entry'].includes(w.stage) || (w.assigned_to !== req.user.id && !A.has('workflow.assign'))) fail(403, 'This candidate is not with you.'); if (w.on_hold && kind === 'Insufficiency') fail(409, 'This case already has an open insufficiency.');
    await add(c, w); if (kind === 'Insufficiency') { await c.query('UPDATE wf_candidates SET on_hold = 1, hold_at = ? WHERE cand_id = ?', [nowSql(), w.cand_id]); await patchRecord(c, w.cand_id, d => { d.status = 'Insufficient'; }); }
    await event(c, { cand: w.cand_id, action: `${kind} raised`, note: `${w.name} · ${text}`, act: 'workflow.assign', user: req.user }); });
  res.json({ ok: true });
}));
const scope = (A, v, q) => ({ lead: q.check_id ? A.has('checks.assign') && inTeams(v, q.team) : A.has('workflow.assign') && !isVerifier(A, v), crt: A.has('reports.deliver') });
casesRouter.get('/cases/queries', needs(...TEAM, 'workflow.collect', 'workflow.assign', 'reports.deliver'), wrap(async (req, res) => {
  const A = await acts(req), v = req.access.vteams; const [rows] = await pool.query("SELECT q.*, q.client_name client_by_name, w.name cand_name, w.client_code, w.client_name, w.emp_code, k.label, k.stage check_stage, k.assigned_name FROM wf_queries q JOIN wf_candidates w ON w.cand_id = q.cand_id LEFT JOIN wf_checks k ON k.id = q.check_id WHERE q.status <> 'closed' OR q.closed_at > ? ORDER BY q.id DESC LIMIT 3000", [later(-90)]);
  const seen = rows.map(q => [q, scope(A, v, q)]).filter(([q, s]) => s.lead || (s.crt && q.forwarded_at) || q.raised_by === req.user.id);
  /* customer addresses for the email */
  const to = {}; if (A.has('reports.deliver')) { const [m] = await pool.query('SELECT code, doc FROM client_master'); m.forEach(x => { const L = ((parse(x.doc) || {}).contacts || []).filter(y => y && y.email); to[x.code] = [...new Set((L.some(y => y.primary) ? L.filter(y => y.primary) : L.slice(0, 1)).map(y => y.email))].join(', '); }); }
  const [pu] = await pool.query("SELECT DISTINCT client_code c FROM app_users WHERE active = 1 AND role_id IN ('clientadmin','clientuser')"), portal = new Set(pu.map(x => x.c));      // clients that can sign in
  const [F] = seen.length ? await pool.query("SELECT id, check_key, file_name name FROM documents WHERE check_key IN (?)", [seen.map(([q]) => `clear-${q.id}`)]) : [[]];
  res.set('Cache-Control', 'no-store');
  res.json({ me: req.user.id, lead: A.has('checks.assign') || A.has('workflow.assign'), crt: A.has('reports.deliver'), to, rows: seen.map(([q, s]) => ({ id: q.id, kind: q.kind, status: q.status, body: q.body, needDocs: q.need_docs || '', portalAt: q.portal_at, clientText: q.client_text, clientBy: q.client_by_name, clientAt: q.client_at, rejectNote: q.reject_note, portal: portal.has(q.client_code), cand: q.cand_id, name: q.cand_name, emp: q.emp_code, client: q.client_code, clientName: q.client_name, check: q.check_id, label: q.label || (q.kind === 'Insufficiency' ? 'Before verification' : 'Case'), team: q.team, raisedById: q.raised_by, raisedBy: q.raised_name, raisedAt: q.raised_at, leadNote: q.lead_note,
    forwardedBy: q.forwarded_name, forwardedAt: q.forwarded_at, crtId: q.crt_id, crt: q.crt_name, mailedTo: q.mailed_to, mailedAt: q.mailed_at, answer: q.answer, answeredBy: q.answered_name, answeredAt: q.answered_at, closedBy: q.closed_name, closedAt: q.closed_at, handler: q.assigned_name || q.raised_name, files: F.filter(f => f.check_key === `clear-${q.id}`).map(f => ({ id: f.id, name: f.name })), mayLead: s.lead, mayCrt: s.crt })) });
}));
const lockQuery = async (c, req, id) => { const [[x]] = await c.query('SELECT cand_id FROM wf_queries WHERE id = ?', [+id]); if (!x) fail(404, 'Not found.'); const w = await lockCand(c, x.cand_id), [[q]] = await c.query('SELECT * FROM wf_queries WHERE id = ? FOR UPDATE', [+id]), [[k]] = q.check_id ? await c.query('SELECT * FROM wf_checks WHERE id = ? FOR UPDATE', [q.check_id]) : [[]]; return { q, w, k: k || null, s: scope(await acts(req), req.access.vteams, q) }; };
/* release: CRT → client login · reject: CRT sends the client's answer back · accept: CRT verified the client's answer, the case goes on
   forward: Team Lead → CRT · clear: CRT → Team Lead, with the customer's answer · close: Team Lead resumes the case (insufficiency) or passes the answer on */
casesRouter.post('/cases/queries/:id/:op', needs('checks.assign', 'workflow.assign', 'reports.deliver'), wrap(async (req, res) => {
  const op = req.params.op, note = txt(req.body?.note, 4000), files = Array.isArray(req.body?.files) ? req.body.files.slice(0, 10) : []; if (!['forward', 'clear', 'close', 'release', 'reject', 'accept'].includes(op)) fail(404, 'Not found.');
  const bufs = files.map(f => { if (!OK_FILE.test(f.type || '')) fail(400, `${txt(f.name, 80)}: only a PDF or an image.`); const buf = Buffer.from(String(f.data || '').replace(/^data:[^,]*,/, ''), 'base64'); if (!buf.length || buf.length > 10 * 1048576) fail(413, `${txt(f.name, 80)}: files can be up to 10 MB.`); return { ...f, buf }; });
  await tx(async c => {
    const { q, w, k, s } = await lockQuery(c, req, req.params.id), what = `${w.name}${k ? ` · ${k.label}` : ''}`, base = { cand: w.cand_id, check: q.check_id, user: req.user };
    if (op === 'forward') {
      if (!s.lead) fail(403, 'Only the Team Lead can forward this.'); if (q.status !== 'lead') fail(409, 'This was already forwarded.'); const crt = await crtOf(c, w);
      await c.query("UPDATE wf_queries SET status = 'crt', lead_note = ?, forwarded_by = ?, forwarded_name = ?, forwarded_at = ?, crt_id = ?, crt_name = ? WHERE id = ?", [note || null, req.user.id, req.user.name, nowSql(), crt?.id || null, crt?.name || null, q.id]);
      await event(c, { ...base, action: `${q.kind} forwarded to CRT`, note: `${what} · ${q.body}`, target: crt?.id || null, act: crt ? '-' : 'reports.deliver' });
    } else if (['release', 'reject', 'accept'].includes(op)) {
      if (!s.crt) fail(403, 'Only CRT can do this.');
      if (op === 'release') {
        if (!['crt', 'client'].includes(q.status)) fail(409, 'This is not with CRT.'); const [[u]] = await c.query("SELECT COUNT(*) n FROM app_users WHERE active = 1 AND client_code = ? AND role_id IN ('clientadmin','clientuser')", [w.client_code]); if (!+u.n) fail(409, 'This client has no login yet. Create one in Client Master, or send the email.');
        const docs = txt(req.body?.docs, 500) || q.need_docs || null; await c.query("UPDATE wf_queries SET status = 'client', portal_at = ?, need_docs = ? WHERE id = ?", [nowSql(), docs, q.id]);
        await event(c, { ...base, action: `${q.kind} sent to the client login`, note: `${what} · ${q.body}` }); await notice(c, { client: w.client_code, cand: w.cand_id, title: q.kind === 'Insufficiency' ? 'Insufficiency: your action is needed' : 'We need your answer', body: `${k ? `${k.label}: ` : ''}${q.body}${docs ? `\nRequired documents: ${docs}` : ''}`, page: 'portal-insuff' });
      } else {
        if (q.status !== 'review') fail(409, 'There is no new answer of the client.');
        if (op === 'reject') { if (note.length < 3) fail(400, 'Write what is still missing.', { field: 'note' }); await c.query("UPDATE wf_queries SET status = 'client', reject_note = ? WHERE id = ?", [note, q.id]); await event(c, { ...base, action: `${q.kind} sent back to the client`, note: `${what} · ${note}` }); await notice(c, { client: w.client_code, cand: w.cand_id, title: 'We need something more', body: note, page: 'portal-insuff' }); }
        else { const ans = [q.client_text, note].filter(Boolean).join(' · ').slice(0, 4000); await c.query('UPDATE wf_queries SET answer = ?, answered_by = ?, answered_name = ?, answered_at = ? WHERE id = ?', [ans, req.user.id, req.user.name, nowSql(), q.id]); q.answer = ans; await closeQuery(c, { q, w, k }, { user: req.user, note, resume: 'Insufficiency cleared by the client · case resumed' });
          if (q.kind === 'Insufficiency') await event(c, { ...base, action: 'Insufficiency clearance verified by CRT', note: what, act: k ? 'checks.assign' : 'workflow.assign', team: k?.team }); await notice(c, { client: w.client_code, cand: w.cand_id, title: q.kind === 'Insufficiency' ? 'Insufficiency cleared' : 'Thank you for your answer', body: 'Your documents were verified. The case goes on.', page: 'portal-insuff', mail: false }); }
      }
    } else if (op === 'clear') {
      if (!s.crt) fail(403, 'Only CRT can record the customer’s answer.'); if (!['crt', 'client', 'review'].includes(q.status)) fail(409, 'This is not with CRT.'); if (note.length < 3) fail(400, 'Write what the customer answered.', { field: 'note' });
      for (const f of bufs) await c.query('INSERT INTO documents (cand_id, check_key, file_name, mime_type, size_bytes, content, uploaded_by) VALUES (?,?,?,?,?,?,?)', [w.cand_id, `clear-${q.id}`, txt(f.name, 255) || 'clearance', f.type, f.buf.length, f.buf, req.user.id]);
      await c.query("UPDATE wf_queries SET status = 'cleared', answer = ?, answered_by = ?, answered_name = ?, answered_at = ? WHERE id = ?", [note, req.user.id, req.user.name, nowSql(), q.id]);
      await event(c, { ...base, action: q.kind === 'Insufficiency' ? 'Insufficiency clearance received' : 'Customer answered the suggestion', note: `${what} · handled by ${k?.assigned_name || q.raised_name} · ${note}`, act: k ? 'checks.assign' : 'workflow.assign', team: k?.team });
    } else {
      if (!s.lead) fail(403, 'Only the Team Lead can do this.'); if (q.status === 'closed') fail(409, 'This is already closed.'); if (q.status !== 'cleared' && note.length < 3) fail(400, 'Write the answer first.', { field: 'note' });
      await closeQuery(c, { q, w, k }, { user: req.user, note });
    }
  });
  res.json({ ok: true });
}));
/* one email to one customer about several of them */
casesRouter.post('/cases/query-mail', needs('reports.deliver'), wrap(async (req, res) => {
  const b = req.body || {}, L = ids(b.ids).map(Number); if (!L.length) fail(400, 'Choose what to send.'); const subject = txt(b.subject, 300), text = txt(b.text, 20000), to = emails(b.to), cc = emails(b.cc), bad = badEmail([...to, ...cc]); if (!to.length) fail(400, 'Enter the customer’s email address.', { field: 'to' }); if (bad) fail(400, `“${bad}” is not a valid email address.`, { field: 'to' }); if (!subject || !text) fail(400, 'Write a subject and a message.');
  const [Q] = await pool.query('SELECT q.id, q.status, q.kind, q.body, q.portal_at, q.cand_id, q.check_id, w.client_code, w.name FROM wf_queries q JOIN wf_candidates w ON w.cand_id = q.cand_id WHERE q.id IN (?)', [L]); if (Q.length !== L.length || Q.some(q => !['crt', 'client'].includes(q.status))) fail(409, 'Some of these are no longer with CRT. Reload the list.'); if (new Set(Q.map(q => q.client_code)).size > 1) fail(400, 'Choose items of one customer.');
  const r = await sendWork(req.user.id, { to, cc, subject, text, context: `queries:${L.join(',')}` }); if (!r.ok) fail(502, `The email was not sent. ${r.error}`);
  await tx(async c => { await c.query("UPDATE wf_queries SET status = IF(status = 'crt', 'client', status), mailed_to = ?, mailed_at = ?, portal_at = COALESCE(portal_at, ?) WHERE id IN (?)", [to.join(', ').slice(0, 500), nowSql(), nowSql(), L]); for (const q of Q) if (!q.portal_at) await notice(c, { client: q.client_code, cand: q.cand_id, title: q.kind === 'Insufficiency' ? 'Insufficiency: your action is needed' : 'We need your answer', body: q.body, page: 'portal-insuff', mail: false }); for (const q of Q) await event(c, { cand: q.cand_id, check: q.check_id, action: `${q.kind} emailed to the customer`, note: to.join(', '), user: req.user }); });
  res.json({ ok: true, n: L.length });
}));

/* ---------------------------------------------------------------- quality control */
casesRouter.get('/cases/qc', needs('qc.review'), wrap(async (req, res) => {
  const [rows] = await pool.query("SELECT * FROM wf_candidates WHERE stage = 'qc' OR (stage = 'verify' AND qc_note IS NOT NULL) OR (stage = 'done' AND qc_at > ?) ORDER BY updated_at LIMIT 3000", [later(-90)]), I = rows.map(r => r.cand_id), [k] = I.length ? await pool.query('SELECT cand_id id, COUNT(*) n, SUM(result = \'Negative\') neg, MAX(closed_at) at FROM wf_checks WHERE cand_id IN (?) GROUP BY cand_id', [I]) : [[]], M = new Map(k.map(x => [x.id, x]));
  res.set('Cache-Control', 'no-store');
  res.json({ me: req.user.id, rows: rows.map(w => ({ id: w.cand_id, name: w.name, client: w.client_code, clientName: w.client_name, stage: w.stage, checks: +(M.get(w.cand_id)?.n || 0), negative: +(M.get(w.cand_id)?.neg || 0), completedAt: M.get(w.cand_id)?.at, reviewer: w.qc_to, reviewerName: w.qc_to_name, qcBy: w.qc_name, qcAt: w.qc_at, note: w.qc_note, result: w.result, days: w.days })) });
}));
async function caseData(c, id) {
  const [[w]] = await c.query('SELECT * FROM wf_candidates WHERE cand_id = ?', [String(id)]); if (!w) fail(404, 'This case no longer exists.'); const [[r]] = await c.query('SELECT pos, doc FROM candidates WHERE rec_key = ?', [w.cand_id]), d = parse(r.doc);
  const [checks] = await c.query('SELECT * FROM wf_checks WHERE cand_id = ? ORDER BY id', [w.cand_id]), [[fd]] = await c.query("SELECT doc FROM collection_docs WHERE name = 'FORM_DATA'"), forms = parse(fd?.doc) || {};
  const [files] = await c.query('SELECT id, check_key, file_name name, mime_type type FROM documents WHERE cand_id = ? ORDER BY id', [w.cand_id]), [docs] = await c.query('SELECT doc_key, doc_name doc, checks, status, remark FROM wf_documents WHERE cand_id = ? ORDER BY doc_name', [w.cand_id]);
  return { w, d, pos: r.pos, checks, forms, files: files.concat((await vendorFiles(c, w.cand_id)).map(f => ({ ...f, check_key: f.check }))), docs };
}
casesRouter.get('/cases/qc/:id', needs('qc.review'), wrap(async (req, res) => {
  const { w, d, pos, checks, forms, files, docs } = await caseData(pool, req.params.id); if (!['qc', 'done', 'verify'].includes(w.stage)) fail(409, 'This case is not completed yet.');
  const [q] = await pool.query('SELECT kind, body, answer, status, raised_name raisedBy, mailed_to mailedTo FROM wf_queries WHERE cand_id = ? ORDER BY id', [w.cand_id]), [[t]] = await pool.query('SELECT name, note, file_name fileName, created_name createdBy, created_at createdAt FROM wf_tasks WHERE id = ?', [w.task_id || 0]), [mails] = await pool.query("SELECT m.check_id, m.dir, m.kind, m.addr, m.subject, m.body, m.at FROM wf_check_mails m JOIN wf_checks k ON k.id = m.check_id WHERE k.cand_id = ? AND m.kind <> 'followup' ORDER BY m.id", [w.cand_id]);
  const [first] = await pool.query("SELECT note FROM wf_events WHERE cand_id = ? AND action IN ('Check not applicable','Document status') ORDER BY id", [w.cand_id]);
  res.set('Cache-Control', 'no-store');
  res.json({ cand: { id: w.cand_id, name: w.name, client: w.client_code, clientName: w.client_name, stage: w.stage, qcNote: w.qc_note, reviewer: w.qc_to_name, handover: w.handover_id, source: w.source, createdBy: w.created_name, collectedBy: w.collected_name, entryBy: w.completed_name, receivedAt: w.shared_at || w.created_at }, given: { name: w.name, emp: w.emp_code, email: w.email, mobile: w.mobile, task: t || null }, fields: typedFields(d), record: { k: w.cand_id, p: pos, d }, notes: first.map(x => x.note).filter(Boolean),
    docs: docs.map(x => ({ ...x, files: files.filter(f => f.check_key === x.doc_key) })), checks: checks.map(k => ({ ...kView(k), values: forms[`${w.cand_id}:${k.form}`] || {}, files: files.filter(f => f.check_key === k.id), mails: mails.filter(m => m.check_id === k.id) })), queries: q, mine: checks.some(k => k.closed_by === req.user.id) });
}));
casesRouter.post('/cases/qc/assign', needs('qc.review'), wrap(async (req, res) => {
  const L = ids(req.body?.ids), to = (await staffAccess()).find(u => u.id === +req.body?.to && u.acts.has('qc.review')); if (!L.length) fail(400, 'Choose the cases.'); if (!to) fail(400, 'Choose a reviewer.', { field: 'to' });
  await tx(async c => { for (const id of L.sort()) { const w = await lockCand(c, id); if (w.stage !== 'qc') fail(409, `${w.name} is not in quality control any more.`); await c.query('UPDATE wf_candidates SET qc_to = ?, qc_to_name = ? WHERE cand_id = ?', [to.id, to.name, id]); await event(c, { cand: id, action: 'QC reviewer assigned', note: `${w.name} · ${to.name}`, target: to.id === req.user.id ? null : to.id, act: '-', user: req.user }); } });
  res.json({ ok: true, to: to.name });
}));
casesRouter.post('/cases/qc/:id/return', needs('qc.review'), wrap(async (req, res) => {
  const L = ids(req.body?.checks), why = txt(req.body?.reason, 4000); if (!L.length) fail(400, 'Tick the checks that go back.'); if (why.length < 5) fail(400, 'Write what must be corrected.', { field: 'reason' });
  await tx(async c => {
    const w = await lockCand(c, req.params.id); if (w.stage !== 'qc') fail(409, `This case is “${STAGES[w.stage]}”.`);
    await move(c, w, 'verify', { user: req.user, action: 'Returned by QC', note: `${w.name} · ${why}`, act: '-', set: { qc_note: why, qc_to: w.qc_to || req.user.id, qc_to_name: w.qc_to_name || req.user.name } });
    for (const id of L) { const [[k]] = await c.query('SELECT * FROM wf_checks WHERE id = ? AND cand_id = ? FOR UPDATE', [id, w.cand_id]); if (!k) fail(404, 'A check was not found.');
      await setCheck(c, k, { stage: 'progress', result: null, back_note: why, closed_by: null, closed_name: null, closed_at: null, days: null }); await event(c, { cand: w.cand_id, check: k.id, action: 'Check returned by QC', note: `${w.name} · ${k.label} · ${why}`, target: k.assigned_to, act: k.assigned_to ? '-' : 'checks.assign', team: k.team, user: req.user }); }
  });
  res.json({ ok: true });
}));

const human = s => String(s).replace(/_/g, ' ').replace(/^./, x => x.toUpperCase());
/** the PDF of a case; only: the checks that go into it (interim report) */
async function buildReport(c, w, { labels, note, at, version, no, result, days, interim }) {
  const { d, checks: all, forms, files, docs } = await caseData(c, w.cand_id), checks = interim ? all.filter(k => k.stage === 'done') : all, f = typedFields(d);
  return reportPdf({ no, version, client: w.client_name || w.client_code, result, interim: interim ? all.filter(k => k.stage !== 'done').map(k => k.label) : null, received: w.reinit_at || w.shared_at || w.created_at, completed: at, days, qcNote: note, cand: { id: w.cand_id, name: w.name, emp: w.emp_code, dob: d.dob, gender: f.gender, father: f.father, mobile: w.mobile || mob10(d.mobile), email: w.email, address: [f.a1, f.a2, f.a3, f.town, f.dist, f.state, f.pin].filter(Boolean).join(', ') },
    checks: checks.map(k => { const L = labels[k.form] || {}, vals = forms[`${w.cand_id}:${k.form}`] || {}, w0 = k.label.toLowerCase().replace(/\s*\d+$/, '').replace(/ check$/, '');
      return { label: k.label, result: k.result, days: k.days, closed: k.closed_at, remarks: k.remarks, source: [k.source_name, k.source_role, k.source_email].filter(Boolean).join(', '), values: Object.entries(vals).filter(([, x]) => ['string', 'number', 'boolean'].includes(typeof x) && x !== '' && x !== false && String(x).length < 400 && !/^data:/.test(x)).slice(0, 60).map(([n, x]) => [L[n] || human(n), x === true ? 'Yes' : /a+dha+r.*(no|num)/i.test(n) ? `XXXX XXXX ${String(x).replace(/\s/g, '').slice(-4)}` : x]),
        files: [...docs.filter(x => String(x.checks || '').toLowerCase().includes(w0) && files.some(y => y.check_key === x.doc_key)).map(x => x.doc_name || x.doc), ...files.filter(x => x.check_key === k.id).map(x => x.name)] }; }) });
}
const fileOf = (no, w) => `${`${no} ${w.name}`.replace(/[^\w .-]+/g, '').replace(/\s+/g, ' ').trim()}.pdf`;
casesRouter.post('/cases/qc/:id/clear', needs('qc.review'), wrap(async (req, res) => {
  const b = req.body || {}, A = await acts(req), note = txt(b.note, 4000), labels = b.labels && typeof b.labels === 'object' ? b.labels : {}; if (!b.requirements || !b.customer || !b.candidate || !b.findings) fail(400, 'Tick all four points after checking them.');
  const out = await tx(async c => {
    const w = await lockCand(c, req.params.id); if (w.stage !== 'qc') fail(409, `This case is “${STAGES[w.stage]}”.`); const { checks } = await caseData(c, w.cand_id);
    if (checks.some(k => k.closed_by === req.user.id) && !A.has('roles.manage')) fail(403, 'You completed a check of this case. Someone else in QC must review it.');
    const result = checks.some(k => k.result === 'Negative') ? 'Negative' : checks.some(k => k.result === 'Amber') ? 'Amber' : 'Positive', at = nowSql(), days = dayCount(w.reinit_at || w.shared_at || w.created_at, w.paused_sec), [[v]] = await c.query("SELECT COALESCE(MAX(version), 0) + 1 v FROM wf_reports WHERE cand_id = ? AND kind = 'final'", [w.cand_id]), no = `BGV-${w.client_code}-${w.cand_id.replace(/\D/g, '')}${v.v > 1 ? `-V${v.v}` : ''}`;
    const pdf = await buildReport(c, w, { labels, note, at, version: v.v, no, result, days });
    const crt = await crtOf(c, w);
    const [r] = await c.query("INSERT INTO wf_reports (cand_id, client_code, version, file_name, content, size_bytes, crt_id, crt_name, created_name, created_at, kind, result) VALUES (?,?,?,?,?,?,?,?,?,?,'final',?)", [w.cand_id, w.client_code, v.v, fileOf(no, w), pdf, pdf.length, crt?.id || null, crt?.name || null, req.user.name, at, result]);
    await move(c, w, 'done', { user: req.user, action: 'QC cleared · final report ready', note: `${w.name} · ${w.client_name || w.client_code} · ${result}`, target: crt?.id || null, act: crt ? '-' : 'reports.deliver', set: { qc_by: req.user.id, qc_name: req.user.name, qc_at: at, qc_note: note || null, result, days, stop_ask: null }, record: x => { x.result = { Negative: 'R', Amber: 'A' }[result] || 'G'; } });
    const again = await endReinit(c, w, result);
    await notice(c, { client: w.client_code, cand: w.cand_id, title: again ? 'Re-initiation completed: new report' : 'Verification completed: report ready', body: `Result: ${result}`, page: 'portal-reports' });
    return { id: r.insertId, client: w.client_code, crt: crt?.id || null };
  });
  /* automatic delivery, when it is switched on for this customer */
  const [[s]] = await pool.query('SELECT * FROM wf_client_settings WHERE client_code = ? AND auto_report = 1', [out.client]); let auto = null;
  if (s) auto = await deliver([out.id], { uid: out.crt || req.user.id, by: 'Square (automatic)', to: s.report_to });
  res.json({ ok: true, report: out.id, auto });
}));

/* ---------------------------------------------------------------- reports */
async function deliver(list, { uid, by, to, cc, subject, text }) {
  const [R] = await pool.query('SELECT r.*, w.name, w.client_name, COALESCE(r.result, w.result) result FROM wf_reports r JOIN wf_candidates w ON w.cand_id = r.cand_id WHERE r.id IN (?) ORDER BY r.id', [list]); if (!R.length) return { ok: false, error: 'The report was not found.' };
  const L = R.map(r => `- ${r.name} (${r.cand_id}): ${r.kind === 'interim' ? 'interim, so far ' : ''}${r.result}`).join('\n');
  const m = await sendWork(uid, { to, cc, subject: subject || `Background verification report${R.length === 1 ? `: ${R[0].name}` : `s (${R.length})`}`, text: text || `Dear Sir / Madam,\n\nPlease find attached the background verification report${R.length === 1 ? '' : 's'} for:\n\n${L}\n\nRegards,\nVoltech HR Services, BGV team`, attachments: R.map(r => ({ name: r.file_name, type: 'application/pdf', data: r.content })), context: `reports:${list.join(',')}` });
  if (!m.ok) { await pool.query('UPDATE wf_reports SET send_error = ? WHERE id IN (?)', [String(m.error).slice(0, 500), list]); return m; }
  await pool.query('UPDATE wf_reports SET sent_to = ?, sent_at = ?, sent_name = ?, send_error = NULL WHERE id IN (?)', [emails(to).join(', ').slice(0, 500), nowSql(), by, list]);
  for (const r of R) await event(pool, { cand: r.cand_id, action: 'Report sent to the customer', note: emails(to).join(', '), act: '-', by });
  return m;
}
/* a report on the checks completed so far, while the others go on */
casesRouter.post('/cases/interim/:id', needs('reports.deliver', 'qc.review'), wrap(async (req, res) => {
  const labels = req.body?.labels && typeof req.body.labels === 'object' ? req.body.labels : {}, note = txt(req.body?.note, 4000);
  const id = await tx(async c => {
    const w = await lockCand(c, req.params.id); if (!['verify', 'qc'].includes(w.stage)) fail(409, 'An interim report needs a case in verification.');
    const [K] = await c.query("SELECT result FROM wf_checks WHERE cand_id = ? AND stage = 'done'", [w.cand_id]); if (!K.length) fail(409, 'No check is completed yet.');
    const at = nowSql(), so = K.some(k => k.result === 'Negative') ? 'Negative' : K.some(k => k.result === 'Amber') ? 'Amber' : 'Positive', [[v]] = await c.query("SELECT COUNT(*) + 1 v FROM wf_reports WHERE cand_id = ? AND kind = 'interim'", [w.cand_id]), no = `BGV-${w.client_code}-${w.cand_id.replace(/\D/g, '')}-I${v.v}`, crt = await crtOf(c, w);
    const pdf = await buildReport(c, w, { labels, note, at, version: v.v, no, result: so, days: dayCount(w.reinit_at || w.shared_at || w.created_at, w.paused_sec), interim: true });
    const [r] = await c.query("INSERT INTO wf_reports (cand_id, client_code, version, file_name, content, size_bytes, crt_id, crt_name, created_name, created_at, kind, result) VALUES (?,?,?,?,?,?,?,?,?,?,'interim',?)", [w.cand_id, w.client_code, v.v, fileOf(no, w), pdf, pdf.length, crt?.id || null, crt?.name || null, req.user.name, at, so]);
    await c.query('UPDATE wf_candidates SET interim_at = ? WHERE cand_id = ?', [at, w.cand_id]);
    await event(c, { cand: w.cand_id, action: 'Interim report made', note: `${w.name} · ${K.length} checks completed so far · ${so}`, user: req.user }); await notice(c, { client: w.client_code, cand: w.cand_id, title: 'Interim report ready', body: `${K.length} check${K.length === 1 ? ' is' : 's are'} completed so far. The others go on.`, page: 'portal-reports' });
    return r.insertId;
  });
  res.json({ ok: true, report: id });
}));
const mayReport = needs('reports.deliver', 'qc.review');
casesRouter.get('/cases/reports', mayReport, wrap(async (req, res) => {
  const A = await acts(req), [rows] = await pool.query('SELECT r.id, r.cand_id cand, r.client_code client, r.version, r.file_name file, r.size_bytes size, r.crt_id crtId, r.crt_name crt, r.created_name qcBy, r.created_at at, r.sent_to sentTo, r.sent_at sentAt, r.sent_name sentBy, r.send_error sendError, r.kind, w.name, w.client_name clientName, COALESCE(r.result, w.result) result, w.days FROM wf_reports r JOIN wf_candidates w ON w.cand_id = r.cand_id ORDER BY r.id DESC LIMIT 3000');
  const [m] = await pool.query('SELECT code, name, status, doc FROM client_master'), [s] = await pool.query('SELECT * FROM wf_client_settings'), S = new Map(s.map(x => [x.client_code, x]));
  const clients = m.map(x => { const L = ((parse(x.doc) || {}).contacts || []).filter(y => y && y.email), own = S.get(x.code); return { code: x.code, name: x.name, active: x.status === 'Active', auto: !!own?.auto_report, to: own?.report_to || [...new Set((L.some(y => y.primary) ? L.filter(y => y.primary) : L.slice(0, 1)).map(y => y.email))].join(', ') }; }).sort((a, b) => a.name.localeCompare(b.name));
  res.set('Cache-Control', 'no-store'); res.json({ me: req.user.id, send: A.has('reports.deliver'), rows, clients });
}));
casesRouter.get('/cases/reports/:id/file', mayReport, wrap(async (req, res) => {
  const [[r]] = await pool.query('SELECT file_name, content FROM wf_reports WHERE id = ?', [+req.params.id]); if (!r) fail(404, 'The report was not found.');
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `${req.query.dl ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(r.file_name)}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }); res.send(r.content);
}));
casesRouter.get('/cases/reports-zip', mayReport, wrap(async (req, res) => {
  const L = String(req.query.ids || '').split(',').map(Number).filter(Boolean).slice(0, 200); if (!L.length) fail(400, 'Choose the reports.'); const [R] = await pool.query('SELECT file_name name, content data FROM wf_reports WHERE id IN (?) ORDER BY id', [L]);
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="Verification reports ${new Date().toISOString().slice(0, 10)}.zip"`, 'Cache-Control': 'private, no-store' }); res.send(zip(R));
}));
casesRouter.post('/cases/reports/send', needs('reports.deliver'), wrap(async (req, res) => {
  const b = req.body || {}, L = ids(b.ids, 100).map(Number); if (!L.length) fail(400, 'Choose the reports.'); const to = emails(b.to), bad = badEmail([...to, ...emails(b.cc)]); if (!to.length) fail(400, 'Enter the customer’s email address.', { field: 'to' }); if (bad) fail(400, `“${bad}” is not a valid email address.`, { field: 'to' });
  const [c] = await pool.query('SELECT DISTINCT client_code FROM wf_reports WHERE id IN (?)', [L]); if (c.length > 1) fail(400, 'Choose reports of one customer.');
  const r = await deliver(L, { uid: req.user.id, by: req.user.name, to, cc: b.cc, subject: txt(b.subject, 300), text: txt(b.text, 20000) }); if (!r.ok) fail(502, `The email was not sent. ${r.error}`); res.json({ ok: true, n: L.length });
}));
casesRouter.put('/cases/report-settings/:client', needs('reports.deliver'), wrap(async (req, res) => {
  const on = !!req.body?.auto, to = emails(req.body?.to), bad = badEmail(to); if (bad) fail(400, `“${bad}” is not a valid email address.`, { field: 'to' }); if (on && !to.length) fail(400, 'Enter the email address the reports go to.', { field: 'to' });
  const [[c]] = await pool.query('SELECT code FROM client_master WHERE code = ?', [txt(req.params.client, 60)]); if (!c) fail(404, 'The customer was not found.');
  await pool.query('INSERT INTO wf_client_settings (client_code, auto_report, report_to, updated_name, updated_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE auto_report = VALUES(auto_report), report_to = VALUES(report_to), updated_name = VALUES(updated_name), updated_at = VALUES(updated_at)', [c.code, on ? 1 : 0, to.join(', ').slice(0, 500) || null, req.user.name, nowSql()]); res.json({ ok: true });
}));
