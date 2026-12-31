/* Candidate workflow API: CRT → Team Lead → Document collection → Team Lead → Data entry → verification teams (routes/cases.js). Rules: src/workflow.js. Permissions: src/rbac.js. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { accessFor, needs, needsOrDesk, staffAccess } from '../rbac.js';
import { loadConfig, remoteAttachment } from '../mailsync.js';
import { STAGES, parse, nowSql, fail, event, lockCand, patchRecord, move, readFields, recordFields, typedFields, findDuplicates, createCandidate, candidateLock, allocationLock, setRequired, cleanReq, recordChecks, refreshDocs, openItems, fileGuard } from '../workflow.js';
import { cleanChannel, getSla, autoPool, balance, entryStarted } from '../allocation.js';
import { routeChecks, workloads, caseSummary, newsRules, isVerifier } from '../casework.js';
import { createLink, latestLink, linkUrl, publicLinkView } from './uploadlinks.js';
import { sendLinkMail } from '../followups.js';
import { zip } from '../report.js';
import { UNSORTED, unpack, store } from '../docfiles.js';
import { inviteState } from '../caseflow.js';
import { RULES, groupOf } from '../docrules.js';
import { noteHandover, hashOf } from '../mailwatch.js';

export const workflowRouter = Router();
const wrap = f => async (req, res, next) => { try { await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
const ANY = ['workflow.mail', 'workflow.assign', 'workflow.collect', 'workflow.verify'];
const acts = async req => new Set((req.access || (req.access = await accessFor(req.user))).actions);
const txt = (v, n = 1000) => String(v ?? '').trim().slice(0, n);
const code = id => `HO-${String(id).padStart(5, '0')}`;
/* Data Entry members work on their own candidates; CRT and Team Leads see all. Team Candidates shows the team's
   candidates (DESK_STAGES) and the emails CRT sent to everybody in the team, to read: changing anything keeps its own permission. */
const DESK_STAGES = ['tl', 'docs', 'collected', 'entry'];
const ownOnly = A => !A.has('workflow.mail') && !A.has('workflow.assign');
const VIEW = { id: 'cand_id', name: 'name', client: 'client_code', clientName: 'client_name', mobile: 'mobile', email: 'email', empCode: 'emp_code', batch: 'batch_id', handover: 'handover_id', source: 'source', docsAvailable: 'docs_available', channel: 'channel', docStatus: 'doc_status', deStatus: 'de_status', docDueAt: 'doc_due_at', deDueAt: 'de_due_at', stage: 'stage', returnReason: 'return_reason', returnedBy: 'returned_by',
  createdBy: 'created_name', createdAt: 'created_at', sharedBy: 'shared_name', sharedAt: 'shared_at', assignedTo: 'assigned_to', assignedName: 'assigned_name', assignedBy: 'assigned_by_name', assignedAt: 'assigned_at', contacts: 'contact_count', lastContactAt: 'last_contact_at', lastContact: 'last_contact',
  docsDoneAt: 'docs_done_at', emailOkAt: 'email_ok_at', remind: 'remind', hold: 'on_hold', collectedBy: 'collected_name', collectedById: 'collected_by', collectedAt: 'collected_at', completedBy: 'completed_name', completedAt: 'completed_at', qcBy: 'qc_name', qcAt: 'qc_at', result: 'result', days: 'days', updatedBy: 'updated_name', updatedAt: 'updated_at' };
const view = w => Object.fromEntries(Object.entries(VIEW).map(([k, col]) => [k, w[col]]));

async function clientOf(c, clientCode) {
  const [[r]] = await c.query('SELECT doc FROM clients WHERE rec_key = ? AND deleted = 0', [txt(clientCode, 60)]), d = r && parse(r.doc);
  if (!d) fail(400, 'Choose the client.', { field: 'client' });
  if (d.status !== 'Active') fail(400, `${d.name} is not active in Client Master.`, { field: 'client' });
  return d;
}
/** create several candidates in one go; the first pass checks all rows, so either all are created or none */
async function createRows(c, rows, common, user) {
  const errors = {}, warns = {}, ready = [], seen = { m: new Map(), e: new Map() };
  for (const [i, r] of rows.entries()) {
    const { f, e } = readFields(r.fields || {});
    if (common.both) { if (!f.contact) e.contact = 'Enter the contact number'; if (!f.email) e.email ||= 'Enter the email ID'; }
    if (f.contact && seen.m.has(f.contact)) e.contact ||= `Same mobile as candidate ${seen.m.get(f.contact) + 1} above`;
    if (f.email && seen.e.has(f.email)) e.email ||= `Same email as candidate ${seen.e.get(f.email) + 1} above`;
    if (f.contact) seen.m.set(f.contact, i); if (f.email) seen.e.set(f.email, i);
    if (!Object.keys(e).length) { const d = await findDuplicates(c, common.client, common.batchId, f); Object.assign(e, d.blocks); if (!Object.keys(e).length && d.warns.length && txt(r.dupReason).length < 5) warns[i] = d.warns; }
    if (Object.keys(e).length) errors[i] = e;
    ready.push({ ...r, f });
  }
  if (Object.keys(errors).length) fail(409, 'Check the highlighted candidates — some details are missing, wrong or already used.', { code: 'rows', rows: errors, warns });
  if (Object.keys(warns).length) fail(409, 'Some candidates may already exist. Give a reason to add them anyway.', { code: 'duplicates', rows: {}, warns });
  const made = [];
  /* received with documents → straight to the data entry batch; without → the Team Lead allocates document collection */
  const at = r => (common.stage === 'tl' && r.docsAvailable ? 'collected' : common.stage);
  for (const r of ready) made.push(await createCandidate(c, { ...common, stage: at(r), fields: r.f, checks: r.checks, req: r.req, docsAvailable: !!r.docsAvailable, dupReason: txt(r.dupReason, 500), user }));
  return made;
}
const madeOut = L => L.map(m => ({ k: m.id, p: m.pos, d: m.doc }));

/* ---------------------------------------------------------------- people, counts, notices */
workflowRouter.get('/workflow/people', needsOrDesk(...ANY), wrap(async (req, res) => {
  const L = await workloads();
  const all = await staffAccess(), auto = new Set(autoPool(all).map(u => u.id)), out = u => ({ deputy: u.deputy, auto: auto.has(u.id), id: u.id, staffId: u.staffId, name: u.name, role: u.role, team: u.team, away: u.away, load: L.get(u.id) || {}, open: ((L.get(u.id) || {}).docs || 0) + ((L.get(u.id) || {}).entry || 0), lead: u.acts.has('workflow.assign') });
  /* managers may do everything; the pickers offer the people whose job it is first */
  const pick = (key, not) => all.filter(u => u.acts.has(key)).sort((a, b) => a.acts.has(not) - b.acts.has(not) || a.name.localeCompare(b.name)).map(out);
  res.json({ me: req.user.id, iAmDeputy: !!req.access.deputy, sla: await getSla(), leads: pick('workflow.assign', 'roles.manage'), members: pick('workflow.collect', 'workflow.assign'), verifiers: pick('workflow.verify', 'checks.assign'), reviewers: pick('qc.review', 'roles.manage') });
}));

/* SLA of document collection and data entry, in hours. New cases use it; cases already running keep their date. */
workflowRouter.get('/workflow/sla', needsOrDesk(...ANY), wrap(async (req, res) => { res.set('Cache-Control', 'no-store'); res.json(await getSla()); }));
workflowRouter.put('/workflow/sla', needs('clients.manage'), wrap(async (req, res) => {
  const v = { docs: Number(req.body?.docs), entry: Number(req.body?.entry) };
  for (const k of ['docs', 'entry']) if (!Number.isInteger(v[k]) || v[k] < 1 || v[k] > 720) fail(400, 'Enter whole hours, from 1 to 720.', { field: k });
  await tx(async c => { for (const k of ['docs', 'entry']) await c.query('INSERT INTO wf_settings (k, v, updated_name, updated_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE v = VALUES(v), updated_name = VALUES(updated_name), updated_at = VALUES(updated_at)', [`sla.${k}`, String(v[k]), req.user.name, nowSql()]); });
  res.json({ ok: true, ...v });
}));

/* client emails nobody acted on yet (menu badge); late: past the time of the alert to the managers */
const openMails = async A => { if (!A.has('workflow.mail') && !A.has('mails.oversee')) return null; const [[r]] = await pool.query("SELECT COUNT(*) n, SUM(escalated_at IS NOT NULL) late FROM wf_mail_watch WHERE status = 'open'"); return { open: +r.n, late: +r.late || 0 }; };
workflowRouter.get('/workflow/summary', needs(...ANY, 'checks.assign', 'qc.review', 'reports.deliver'), wrap(async (req, res) => {
  const A = await acts(req), me = req.user.id;
  const [rows] = await pool.query('SELECT stage, COUNT(*) n, SUM(assigned_to = ?) mine, SUM(return_reason IS NOT NULL) ret FROM wf_candidates GROUP BY stage', [me]);
  const n = Object.fromEntries(Object.keys(STAGES).map(k => [k, 0])), mine = { ...n }, ret = { ...n };
  rows.forEach(r => { n[r.stage] = +r.n; mine[r.stage] = +r.mine || 0; ret[r.stage] = +r.ret || 0; });
  const [[h]] = await pool.query("SELECT COUNT(*) n FROM wf_handovers WHERE status = 'Returned'");
  /* what happened for me since the last look */
  const after = +req.query.after || 0, [[mx]] = await pool.query('SELECT COALESCE(MAX(id), 0) id FROM wf_events');
  let news = [];
  if (after) {
    const { sql, p } = newsRules(A, me, req.access.vteams);
    [news] = await pool.query(`SELECT id, cand_id cand, handover_id handover, check_id \`check\`, target_act act, target_team team, action, to_stage toStage, note, by_name byName, at FROM wf_events WHERE id > ? AND COALESCE(by_user, 0) <> ? AND ${sql} ORDER BY id DESC LIMIT 5`, [after, me, ...p]);
  }
  res.set('Cache-Control', 'no-store');
  res.json({ stages: STAGES, counts: ownOnly(A) ? mine : n, mine, returned: { ...ret, handovers: +h.n }, cases: await caseSummary(A, me, req.access.vteams), mails: await openMails(A), zips: A.has('workflow.mail') ? +(await pool.query("SELECT COUNT(*) n FROM wf_client_zips WHERE status = 'new'"))[0][0].n : 0, requests: A.has('workflow.mail') ? +(await pool.query("SELECT (SELECT COUNT(*) FROM wf_reinits WHERE status = 'pending') + (SELECT COUNT(*) FROM wf_candidates WHERE stop_ask IS NOT NULL AND stage NOT IN ('stop','done')) n"))[0][0].n : 0, leadZips: A.has('workflow.assign') && !isVerifier(A, req.access.vteams) ? +(await pool.query("SELECT COUNT(*) n FROM wf_client_zips WHERE status = 'assigned' AND worker_id IS NULL"))[0][0].n : 0, myZips: A.has('workflow.collect') ? +(await pool.query("SELECT COUNT(*) n FROM wf_client_zips WHERE status = 'assigned' AND worker_id = ?", [me]))[0][0].n : 0, lastEvent: +mx.id, news });
}));

/* everything that was for me, newest first (bell) */
workflowRouter.get('/workflow/updates', needs(...ANY, 'checks.assign', 'qc.review', 'reports.deliver'), wrap(async (req, res) => {
  const A = await acts(req), { sql, p } = newsRules(A, req.user.id, req.access.vteams);
  const [rows] = await pool.query(`SELECT id, cand_id cand, handover_id handover, check_id \`check\`, target_act act, target_team team, action, to_stage toStage, note, by_name byName, at FROM wf_events WHERE COALESCE(by_user, 0) <> ? AND ${sql} ORDER BY id DESC LIMIT 60`, [req.user.id, ...p]);
  res.set('Cache-Control', 'no-store'); res.json({ rows });
}));

/* ---------------------------------------------------------------- CRT · a new case list (Document Collection → New case list)
   { client, name, note, fileName, checks, req, rows: [{ fields, dupReason }] } — all rows or none */
workflowRouter.post('/workflow/tasks', needs('workflow.mail'), wrap(async (req, res) => {
  const b = req.body || {}, rows = Array.isArray(b.rows) ? b.rows : [], name = txt(b.name, 160);
  if (!name) fail(400, 'Enter a name for the batch.', { field: 'name' });
  if (!rows.length) fail(400, 'Upload the candidate list first.');
  if (rows.length > 300) fail(400, 'Upload at most 300 candidates at a time.');
  const out = await candidateLock(async c => {
    const cl = await clientOf(c, b.client);
    const [[same]] = await c.query("SELECT id FROM wf_tasks WHERE kind = 'collect' AND client_code = ? AND name = ?", [cl.code, name]);
    if (same) fail(409, `${cl.name} already has a batch named “${name}”.`, { field: 'name' });
    const [t] = await c.query("INSERT INTO wf_tasks (kind, name, client_code, client_name, note, file_name, created_by, created_name, created_at) VALUES ('collect',?,?,?,?,?,?,?,?)", [name, cl.code, cl.name, txt(b.note, 2000) || null, txt(b.fileName, 255) || null, req.user.id, req.user.name, nowSql()]);
    const made = await createRows(c, rows.map(r => ({ fields: r.fields, dupReason: r.dupReason, checks: b.checks, req: b.req })), { client: cl.code, clientName: cl.name, batchId: null, source: 'Excel', channel: cleanChannel(b.channel, 'Email'), stage: 'tl', task: t.insertId, quiet: true, both: true }, req.user);
    await event(c, { action: 'New case list', to: 'tl', note: `${cl.name} · ${name} · ${made.length} candidate${made.length === 1 ? '' : 's'}`, act: 'workflow.assign', user: req.user });
    return { id: t.insertId, made };
  });
  res.json({ ok: true, id: out.id, records: madeOut(out.made) });
}));

/* ---------------------------------------------------------------- step 1–2 · CRT sends an email to the Team Lead */

/* was this email already sent? (the mail reader shows it) */
workflowRouter.get('/workflow/mail/:id', needs('workflow.mail', 'workflow.assign'), wrap(async (req, res) => {
  const [[m]] = await pool.query('SELECT message_id, from_addr, subject, received_at, body_text FROM zoho_mail_messages WHERE id = ? AND user_id = ?', [+req.params.id, req.user.id]);
  if (!m) fail(404, 'Email not found.');
  const [[h]] = await pool.query('SELECT id, status, sent_name, sent_at FROM wf_handovers WHERE message_hash = ?', [hashOf(m)]);
  const [[k]] = await pool.query('SELECT id, status, action, note, acted_name `by`, acted_at `at`, kind FROM wf_mail_watch WHERE message_hash = ?', [hashOf(m)]);
  res.json({ watch: k || null, handover: h ? { id: h.id, code: code(h.id), status: h.status, by: h.sent_name, at: h.sent_at } : null });
}));

workflowRouter.post('/workflow/handovers', needs('workflow.mail'), wrap(async (req, res) => {
  const b = req.body || {}, uid = req.user.id, rows = Array.isArray(b.candidates) ? b.candidates.slice(0, 100) : [];
  const [[m]] = await pool.query("SELECT * FROM zoho_mail_messages WHERE id = ? AND user_id = ? AND direction = 'in'", [+b.mail, uid]);
  if (!m) fail(404, 'Open a received email first, then send it to the Team Lead.');
  const hash = hashOf(m), [[was]] = await pool.query('SELECT id, sent_name, sent_at FROM wf_handovers WHERE message_hash = ?', [hash]);
  if (was) fail(409, `This email was already sent to the Team Lead by ${was.sent_name} (${code(was.id)}). Open it in CRT Intake to add candidates.`, { code: 'sent', handover: was.id });
  const cases = b.cases == null || b.cases === '' ? rows.length : Number(b.cases), held = Number(b.held) || 0;
  if (!Number.isInteger(cases) || cases < 0 || cases > 5000) fail(400, 'Enter how many cases are in this email.', { field: 'cases' });
  if (!Number.isInteger(held) || held < 0 || held > cases) fail(400, 'Stopped cases can’t be more than the cases in the email.', { field: 'held' });
  if (held && txt(b.heldNote).length < 3) fail(400, 'Say which cases are stopped, and why.', { field: 'heldNote' });
  let lead = null;
  if (b.to) { lead = (await staffAccess()).find(u => u.id === +b.to && u.acts.has('workflow.assign')); if (!lead) fail(400, 'Choose a Team Lead who can assign candidates.', { field: 'to' }); }
  /* keep every attachment: the ones stored in MySQL, and the large ones that are still only in Zoho */
  const [atts] = await pool.query('SELECT a.*, m.remote_uid, m.remote_id, m.remote_key, f.remote_id fpath FROM zoho_mail_attachments a JOIN zoho_mail_messages m ON m.id = a.message_pk JOIN zoho_mail_folders f ON f.id = m.folder_id WHERE a.message_pk = ? AND a.user_id = ? ORDER BY a.id', [m.id, uid]);
  const cfg = atts.some(a => !a.data) ? await loadConfig(uid) : null, missing = [];
  for (const a of atts) if (!a.data) { try { if (!cfg) throw new Error('Mailbox is not connected'); a.data = Buffer.from(await remoteAttachment(uid, cfg, a)); } catch (e) { a.error = `Could not be copied from Zoho Mail: ${e.message}`.slice(0, 255); missing.push(a.filename); } }
  const out = await candidateLock(async c => {
    const cl = await clientOf(c, b.client), at = nowSql();
    const [h] = await c.query('INSERT INTO wf_handovers SET ?', [{ message_hash: hash, message_id: m.message_id, mail_pk: m.id, client_code: cl.code, client_name: cl.name, from_addr: m.from_addr, from_name: m.from_name, to_addrs: m.to_addrs, cc_addrs: m.cc_addrs, subject: m.subject, body_html: m.body_html, body_text: m.body_text, received_at: m.received_at,
      note: txt(b.note, 4000) || null, status: 'Sent', sent_by: uid, sent_name: req.user.name, sent_to: lead?.id || null, sent_to_name: lead?.name || null, sent_at: at }]);
    for (const a of atts) await c.query('INSERT INTO wf_handover_files (handover_id, file_name, mime_type, size_bytes, content, error) VALUES (?,?,?,?,?,?)', [h.insertId, a.filename, a.mime, a.data ? a.data.length : a.size_bytes, a.data || null, a.error || null]);
    await event(c, { handover: h.insertId, action: 'Email received by CRT', note: `${m.from_name || m.from_addr || ''} · ${m.subject || '(no subject)'} · ${atts.length} attachments`, user: req.user });
    await event(c, { handover: h.insertId, action: 'Email sent to Team Lead', note: [`${cases} case${cases === 1 ? '' : 's'} in the email, ${rows.length} entered`, held && `${held} stopped: ${txt(b.heldNote, 300)}`, lead && `to ${lead.name}`, txt(b.note, 500)].filter(Boolean).join(' · '), target: lead?.id, user: req.user });
    const made = await createRows(c, rows, { client: cl.code, clientName: cl.name, batchId: null, handover: h.insertId, source: 'Email', channel: 'Email', stage: 'tl' }, req.user);
    /* one case “with documents” in the email: its attachments are its documents. With several cases nobody can know whose they are */
    if (made.length === 1 && rows[0].docsAvailable) {
      let n = 0; for (const a of atts) if (a.data) try { const { files } = unpack(a.filename, a.data); await store(c, made[0].id, UNSORTED, files, uid); n += files.length; } catch (e) { if (!e.status) throw e; }     // signatures, Word files …: stay with the email
      if (n) await event(c, { cand: made[0].id, action: 'Documents taken from the email', note: `${n} file${n === 1 ? '' : 's'}, to be sorted`, act: '-', user: req.user });
    }
    await noteHandover(c, m, { id: h.insertId, user: req.user, client: cl, cases, held, heldNote: txt(b.heldNote, 500) });
    return { id: h.insertId, made };
  }).catch(e => { if (e.code === 'ER_DUP_ENTRY') fail(409, 'This email was just sent to the Team Lead by someone else.', { code: 'sent' }); throw e; });
  res.json({ ok: true, id: out.id, code: code(out.id), records: madeOut(out.made), missing });
}));

workflowRouter.get('/workflow/handovers', needsOrDesk('workflow.mail', 'workflow.assign', 'workflow.verify'), wrap(async (req, res) => {
  const w = [], p = [];
  if (['Sent', 'Returned', 'Closed'].includes(req.query.status)) { w.push('status = ?'); p.push(req.query.status); }
  const [rows] = await pool.query(`SELECT id, client_code client, client_name clientName, from_addr fromAddr, from_name fromName, subject, received_at receivedAt, note, status, status_note statusNote, sent_name sentBy, sent_to sentTo, sent_to_name sentToName, sent_at sentAt FROM wf_handovers ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY id DESC LIMIT 500`, p);
  const [n] = await pool.query("SELECT handover_id id, COUNT(*) n, SUM(stage = 'tl' OR (stage = 'collected' AND collected_by IS NULL)) tl, SUM(stage IN ('verify','qc','done')) done FROM wf_candidates WHERE handover_id IS NOT NULL GROUP BY handover_id"), [f] = await pool.query('SELECT handover_id id, COUNT(*) n FROM wf_handover_files GROUP BY handover_id');
  const N = new Map(n.map(r => [r.id, r])), F = new Map(f.map(r => [r.id, +r.n]));
  res.json({ rows: rows.map(r => ({ ...r, code: code(r.id), candidates: +(N.get(r.id)?.n || 0), waiting: +(N.get(r.id)?.tl || 0), done: +(N.get(r.id)?.done || 0), files: F.get(r.id) || 0 })) });
}));
/* the person must be allowed to see all, or be the one assigned to a candidate of this email */
async function handoverFor(req, id) {
  const A = await acts(req), [[h]] = await pool.query('SELECT * FROM wf_handovers WHERE id = ?', [+id]);
  if (!h) fail(404, 'Email not found.');
  if (ownOnly(A) && !req.access.desk) { const [[k]] = await pool.query('SELECT COUNT(*) n FROM wf_candidates WHERE handover_id = ? AND assigned_to = ?', [h.id, req.user.id]); if (!+k.n) fail(403, 'This email belongs to a candidate who is not assigned to you.'); }
  return h;
}
workflowRouter.get('/workflow/handovers/:id', needsOrDesk(...ANY), wrap(async (req, res) => {
  const h = await handoverFor(req, req.params.id);
  const [files] = await pool.query('SELECT id, file_name name, mime_type mime, size_bytes size, content IS NOT NULL `stored`, error FROM wf_handover_files WHERE handover_id = ? ORDER BY id', [h.id]);
  const [cands] = await pool.query('SELECT * FROM wf_candidates WHERE handover_id = ? ORDER BY cand_id', [h.id]), [ev] = await pool.query('SELECT id, action, note, by_name byName, at FROM wf_events WHERE handover_id = ? AND cand_id IS NULL ORDER BY id DESC', [h.id]);
  res.set('Cache-Control', 'no-store');
  res.json({ handover: { id: h.id, code: code(h.id), client: h.client_code, clientName: h.client_name, fromAddr: h.from_addr, fromName: h.from_name, to: h.to_addrs, cc: h.cc_addrs, subject: h.subject, html: h.body_html, text: h.body_text, receivedAt: h.received_at, note: h.note, status: h.status, statusNote: h.status_note, sentBy: h.sent_name, sentAt: h.sent_at, sentToName: h.sent_to_name },
    files: files.map(f => ({ ...f, stored: !!f.stored })), candidates: cands.map(view), events: ev });
}));
workflowRouter.get('/workflow/handovers/:id/files/:file', needsOrDesk(...ANY), wrap(async (req, res) => {
  const h = await handoverFor(req, req.params.id), [[f]] = await pool.query('SELECT * FROM wf_handover_files WHERE id = ? AND handover_id = ?', [+req.params.file, h.id]);
  if (!f || !f.content) fail(404, f?.error || 'Attachment not found.');
  const inline = /^(image\/(png|jpe?g|gif|webp)|application\/pdf)$/i.test(f.mime_type || '');
  res.set({ 'Content-Type': inline ? f.mime_type : 'application/octet-stream', 'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.file_name)}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  res.send(f.content);
}));
/* Team Lead: return the email to CRT or close it · CRT: send it again */
workflowRouter.post('/workflow/handovers/:id/:op', needs('workflow.mail', 'workflow.assign'), wrap(async (req, res) => {
  const A = await acts(req), op = req.params.op, note = txt(req.body?.note, 2000), O = { return: ['workflow.assign', 'Returned', 'Email returned to CRT'], close: ['workflow.assign', 'Closed', 'Email closed'], resend: ['workflow.mail', 'Sent', 'Email sent to Team Lead'] }[op];
  if (!O) fail(404, 'Not found.');
  if (!A.has(O[0])) fail(403, 'Your role can’t do this.');
  if (op === 'return' && note.length < 3) fail(400, 'Tell CRT what is missing.', { field: 'note' });
  await tx(async c => {
    const [[h]] = await c.query('SELECT * FROM wf_handovers WHERE id = ? FOR UPDATE', [+req.params.id]);
    if (!h) fail(404, 'Email not found.');
    if (op === 'close') { const [[k]] = await c.query("SELECT COUNT(*) n FROM wf_candidates WHERE handover_id = ? AND stage IN ('crt','tl','collected')", [h.id]); if (+k.n) fail(409, `${k.n} candidates of this email are not assigned yet.`); }
    await c.query('UPDATE wf_handovers SET status = ?, status_note = ? WHERE id = ?', [O[1], note || null, h.id]);
    await event(c, { handover: h.id, action: O[2], note, target: op === 'return' ? h.sent_by : op === 'resend' ? h.sent_to : null, user: req.user });
  });
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------- step 3 · entering candidates */
workflowRouter.post('/workflow/candidates', needs('workflow.mail', 'workflow.assign', 'workflow.collect'), wrap(async (req, res) => {
  const b = req.body || {}, A = await acts(req), batchId = txt(b.batch, 60) || null, share = b.share !== false;
  const crt = A.has('workflow.mail') || A.has('workflow.assign');
  /* from a client's ZIP file that is assigned to this person: the case is theirs at once, for data entry */
  const [[Z]] = b.zip && !batchId ? await pool.query("SELECT client_code FROM wf_client_zips WHERE id = ? AND worker_id = ? AND status = 'assigned'", [+b.zip, req.user.id]) : [[]];
  if (!batchId && !crt && !Z) fail(403, 'Data Entry creates candidates inside an allocated batch, or from a ZIP file assigned to them.');
  if (Z && (txt(b.client, 60) !== Z.client_code || !b.docsAvailable)) fail(400, 'The client is not the one of the ZIP file.', { field: 'client' });
  if (Z && !(Array.isArray(b.checks) && b.checks.length)) fail(409, 'This client has no checks set up yet. Ask the Team Lead or an administrator to assign the client’s checks in Client Master first.', { code: 'nochecks' });
  const out = await candidateLock(async c => {
    const cl = await clientOf(c, b.client); let assignee = null, tat = null, handover = null;
    if (batchId) {
      const [[r]] = await c.query('SELECT doc FROM batches WHERE rec_key = ? AND deleted = 0', [batchId]), B = r && parse(r.doc);
      if (!B || B.client !== cl.code) fail(404, 'The batch was not found. Reload the page.');
      if (!B.assignedId) fail(409, `${batchId} is not allocated yet.`);
      const [[k]] = await c.query('SELECT COUNT(*) n FROM wf_candidates WHERE batch_id = ?', [batchId]);
      if (Math.max(+k.n, 0) >= +(B.cases || B.n || 0)) fail(409, `${batchId} already has all its ${B.cases || B.n} candidates.`);
      const [[u]] = await c.query('SELECT id, name FROM app_users WHERE staff_id = ? AND active = 1', [B.assignedId]);
      if (!crt && u?.id !== req.user.id) fail(403, `${batchId} is allocated to ${B.assignedTo}.`);
      assignee = u || null; tat = B.tatDays;
    }
    if (Z) assignee = { id: req.user.id, name: req.user.name };
    if (b.handover) { const [[h]] = await c.query('SELECT id, client_code FROM wf_handovers WHERE id = ?', [+b.handover]); if (!h) fail(404, 'The email was not found.'); if (h.client_code !== cl.code) fail(400, 'The client is not the one of the email.', { field: 'client' }); handover = h.id; }
    const made = await createRows(c, [{ fields: b.fields, checks: b.checks, req: b.req, docsAvailable: b.docsAvailable, dupReason: b.dupReason }],
      { client: cl.code, clientName: cl.name, both: !batchId && !b.docsAvailable, batchId, tat, handover, source: batchId ? 'Batch' : Z ? 'BGV Portal' : handover ? 'Email' : 'CRT', channel: handover ? 'Email' : cleanChannel(b.channel), stage: assignee ? (b.docsAvailable ? 'entry' : 'docs') : share ? 'tl' : 'crt', assignee }, req.user);
    if (assignee) await refreshDocs(c, made[0].w, req.user);                      // no documents needed → straight to data entry
    const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ?', [made[0].id]); made[0].doc = parse(r.doc);
    return made;
  });
  res.json({ ok: true, record: madeOut(out)[0] });
}));

/* lists: view = crt · tl · mine · all */
workflowRouter.get('/workflow/candidates', needsOrDesk(...ANY), wrap(async (req, res) => {
  const A = await acts(req), v = String(req.query.view || 'all'), w = [], p = [];
  if ((ownOnly(A) && !(v === 'tl' && req.access.desk)) || v === 'mine') { w.push('(assigned_to = ? OR collected_by = ? OR completed_by = ?)'); p.push(req.user.id, req.user.id, req.user.id); }
  if (v === 'crt') w.push("(stage = 'crt' OR source IN ('CRT','Email','Excel','BGV Portal'))"); if (v === 'tl') w.push("stage IN ('tl','docs','collected','entry')");
  if (STAGES[req.query.stage]) { w.push('stage = ?'); p.push(req.query.stage); }
  const [rows] = await pool.query(`SELECT * FROM wf_candidates ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY updated_at DESC, cand_id DESC LIMIT 2000`, p);
  const ids = rows.map(r => r.cand_id), D = new Map();
  if (ids.length) { const [d] = await pool.query("SELECT cand_id id, SUM(status <> 'Not needed') n, SUM(status = 'Received') done, SUM(status = 'Requested') asked FROM wf_documents WHERE cand_id IN (?) GROUP BY cand_id", [ids]); d.forEach(x => D.set(x.id, x)); }
  const [T] = await pool.query('SELECT id, name FROM wf_tasks'), tasks = new Map(T.map(t => [t.id, t.name])), live = rows.filter(r => ['docs', 'entry'].includes(r.stage)).map(r => r.cand_id), K = new Map();
  if (live.length) { await latestLink('-'); const [l] = await pool.query('SELECT l.* FROM upload_links l JOIN (SELECT MAX(id) id FROM upload_links WHERE cand_id IN (?) GROUP BY cand_id) x ON x.id = l.id', [live]); for (const x of l) K.set(x.cand_id, await publicLinkView(x)); }
  res.set('Cache-Control', 'no-store');
  res.json({ rows: rows.map(r => ({ ...view(r), task: tasks.get(r.task_id) || '', entryTask: tasks.get(r.entry_task_id) || '', link: K.get(r.cand_id) || null, docs: +(D.get(r.cand_id)?.n || 0), docsDone: +(D.get(r.cand_id)?.done || 0), asked: +(D.get(r.cand_id)?.asked || 0) })) });
}));

async function candFor(req, id) {
  const A = await acts(req), [[w]] = await pool.query('SELECT * FROM wf_candidates WHERE cand_id = ?', [String(id)]);
  if (!w) fail(404, 'This candidate is not in the workflow.');
  if (ownOnly(A) && ![w.assigned_to, w.collected_by, w.completed_by].includes(req.user.id) && !(req.access.desk && DESK_STAGES.includes(w.stage))) fail(403, 'This candidate is not assigned to you.');
  return w;
}
workflowRouter.get('/workflow/candidates/:id', needsOrDesk(...ANY), wrap(async (req, res) => {
  const w = await candFor(req, req.params.id), id = w.cand_id;
  const [[r]] = await pool.query('SELECT pos, doc FROM candidates WHERE rec_key = ? AND deleted = 0', [id]);
  if (!r) fail(404, 'The candidate record no longer exists.');
  const [docs] = await pool.query('SELECT doc_key `key`, doc_name doc, checks, rule, grp, status, remark, updated_name updatedBy, updated_at updatedAt FROM wf_documents WHERE cand_id = ? ORDER BY rule = \'opt\', rule = \'any\', doc_name', [id]);
  const [files] = await pool.query("SELECT id, check_key checkKey, file_name name, mime_type type, size_bytes size, uploaded_by, uploaded_at uploadedAt FROM documents WHERE cand_id = ? AND (check_key LIKE 'doc:%' OR check_key = 'applicant') ORDER BY id DESC", [id]);
  const [events] = await pool.query('SELECT id, action, from_stage fromStage, to_stage toStage, note, by_name byName, at FROM wf_events WHERE cand_id = ? ORDER BY id DESC LIMIT 500', [id]);
  const d = parse(r.doc), left = await openItems(pool, w), A = await acts(req);
  const [[fd]] = await pool.query("SELECT doc FROM collection_docs WHERE name = 'FORM_DATA'"), all = parse(fd?.doc) || {}, forms = Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith(`${id}:`)));
  const mine = w.assigned_to === req.user.id, work = ['docs', 'entry'].includes(w.stage), l = ['docs', 'collected', 'entry', 'verify'].includes(w.stage) ? await latestLink(id) : null, mayWork = work && (mine || A.has('workflow.assign'));
  const [T] = await pool.query('SELECT id, name FROM wf_tasks WHERE id IN (?, ?)', [w.task_id || 0, w.entry_task_id || 0]), tn = i => (T.find(t => t.id === i) || {}).name || '';
  const [queries] = await pool.query('SELECT id, check_id checkId, kind, body, status, raised_name raisedBy, raised_at raisedAt, answer FROM wf_queries WHERE cand_id = ? ORDER BY id DESC', [id]);
  const [checks] = await pool.query('SELECT id, label, team, stage, result, assigned_name assignedName, days FROM wf_checks WHERE cand_id = ? ORDER BY id', [id]);
  /* the client's side: invitation, requests, interim reports */
  const [reinits] = await pool.query('SELECT id, reason, status, asked_name `by`, asked_at at, checks, result, note FROM wf_reinits WHERE cand_id = ? ORDER BY id DESC', [id]), [[iv]] = await pool.query('SELECT i.*, l.opened_at FROM cand_invites i LEFT JOIN upload_links l ON l.id = i.link_id WHERE i.cand_id = ?', [id]);
  const self = { stopAsk: w.stop_ask, stopReason: w.stop_reason, stopBy: w.stop_by, stopAt: w.stop_at, interimAt: w.interim_at, reinits, invite: iv ? { state: inviteState(iv), at: iv.created_at, submittedAt: iv.submitted_at, error: iv.mail_state === 'failed' && !iv.submitted_at ? iv.mail_error : '' } : null, given: d.self || null, may: A.has('workflow.mail'), interim: ['verify', 'qc'].includes(w.stage) && (A.has('reports.deliver') || A.has('qc.review')) };
  res.set('Cache-Control', 'no-store');
  res.json({ self, cand: { ...view(w), task: tn(w.task_id), entryTask: tn(w.entry_task_id) }, link: l ? await publicLinkView(l) : null, url: l && mayWork ? linkUrl(l) : '', queries, checks, fields: typedFields(d), record: { k: id, p: r.pos, d }, docs, files, events, left, forms,
    can: { files: !(await fileGuard(id, req.user, A)), edit: (w.stage === 'crt' && A.has('workflow.mail')) || A.has('workflow.assign') || (work && mine && A.has('workflow.collect')), share: w.stage === 'crt' && A.has('workflow.mail'),
      assign: A.has('workflow.assign') && ['tl', 'docs', 'collected', 'entry'].includes(w.stage), waive: A.has('workflow.assign') && ['tl', 'docs', 'collected', 'entry'].includes(w.stage), collect: mayWork, request: (mayWork || (w.stage === 'collected' && A.has('workflow.assign'))) && !w.on_hold, submitDocs: w.stage === 'docs' && mayWork, complete: w.stage === 'entry' && mayWork, returnCrt: (w.stage === 'tl' || (w.stage === 'collected' && !w.collected_by)) && A.has('workflow.assign'), returnDocs: w.stage === 'collected' && !!w.collected_by && A.has('workflow.assign'),
      noDocs: !!w.docs_available && !w.collected_by && ((['crt', 'collected'].includes(w.stage) && (A.has('workflow.mail') || A.has('workflow.assign'))) || (w.stage === 'entry' && A.has('workflow.assign'))), gotDocs: !w.docs_available && ['crt', 'tl'].includes(w.stage) && (A.has('workflow.mail') || A.has('workflow.assign')), query: mayWork } });
}));

workflowRouter.put('/workflow/candidates/:id', needs(...ANY), wrap(async (req, res) => {
  const A = await acts(req);
  const d = await candidateLock(async c => {
    const w = await lockCand(c, req.params.id), work = ['docs', 'entry'].includes(w.stage);
    const ok = A.has('workflow.assign') ? !['verify', 'qc', 'done'].includes(w.stage) : w.stage === 'crt' ? A.has('workflow.mail') : work && w.assigned_to === req.user.id && A.has('workflow.collect');
    if (!ok) fail(403, `You can’t change the details while the candidate is “${STAGES[w.stage]}”.`);
    const { f, e } = readFields(req.body?.fields || {});
    if (!Object.keys(e).length) Object.assign(e, (await findDuplicates(c, w.client_code, w.batch_id, f, w.cand_id)).blocks);
    if (Object.keys(e).length) fail(409, 'Check the highlighted fields.', { code: 'fields', fields: e });
    let changed = [];
    const doc = await patchRecord(c, w.cand_id, rec => { const was = typedFields(rec); changed = Object.keys(f).filter(k => String(was[k] || '') !== String(f[k] || '')); Object.assign(rec, recordFields(f)); });
    if (!changed.length) return doc;
    await c.query('UPDATE wf_candidates SET name = ?, mobile = ?, email = ?, emp_code = ?, updated_by = ?, updated_name = ?, updated_at = ? WHERE cand_id = ?', [doc.name, f.contact || null, f.email || null, f.emp || null, req.user.id, req.user.name, nowSql(), w.cand_id]);
    const L = { first: 'first name', last: 'last name', emp: 'employee code', contact: 'mobile', email: 'email', dob: 'date of birth', gender: 'gender', father: 'father’s name', a1: 'address', a2: 'address line 2', a3: 'address line 3', dist: 'district', town: 'town / city', state: 'state', country: 'country', pin: 'pincode', remarks: 'remarks' };
    await entryStarted(c, w.cand_id);
    await event(c, { cand: w.cand_id, action: 'Details updated', note: changed.map(k => L[k] || k).join(', '), user: req.user });
    return doc;
  });
  res.json({ ok: true, record: { k: d.id, d } });
}));

/* CRT → Data Entry */
workflowRouter.post('/workflow/share', needs('workflow.mail', 'workflow.assign'), wrap(async (req, res) => {
  const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).map(String).slice(0, 200); if (!ids.length) fail(400, 'Choose the candidates.');
  await tx(async c => { for (const id of ids) { const w = await lockCand(c, id); if (w.stage !== 'crt') fail(409, `${w.name} is already “${STAGES[w.stage]}”.`);
    await move(c, w, w.docs_available ? 'collected' : 'tl', { user: req.user, action: w.docs_available ? 'Received with documents · ready for batch' : 'Shared with Data Entry', note: [w.docs_available && `${w.name} · ${w.client_name || w.client_code}`, txt(req.body?.note)].filter(Boolean).join(' · '), act: w.docs_available ? 'workflow.assign' : null, set: { shared_by: req.user.id, shared_name: req.user.name, shared_at: nowSql(), return_reason: null, returned_by: null } }); } });
  res.json({ ok: true, n: ids.length });
}));

/* how the case was received: with documents (→ batch) or without (→ document collection). Corrects a wrong choice, and covers
   documents the client sends later, or a case “with documents” where some turn out to be missing. */
workflowRouter.post('/workflow/candidates/:id/received', needs('workflow.mail', 'workflow.assign'), wrap(async (req, res) => {
  const A = await acts(req), on = !!req.body?.documents, note = txt(req.body?.note, 2000);
  if (!on && note.length < 3) fail(400, 'Say which documents are missing.', { field: 'note' });
  await tx(async c => {
    const w = await lockCand(c, req.params.id); if (!!w.docs_available === on) return;
    if (w.collected_by || !(on ? ['crt', 'tl'] : ['crt', 'collected', 'entry']).includes(w.stage)) fail(409, `This can’t be changed while the candidate is “${STAGES[w.stage]}”.`);
    if (w.stage === 'entry' && !A.has('workflow.assign')) fail(403, 'Only the Team Lead can send a case in data entry back for document collection.');
    if (w.on_hold) fail(409, `${w.name} has an open insufficiency. Resume the case first.`);
    const to = w.stage === 'crt' ? 'crt' : on ? 'collected' : 'tl';
    await move(c, w, to, { user: req.user, action: on ? 'Documents received from the client' : 'Documents missing · to be collected', note: [w.name, note].filter(Boolean).join(' · '), act: to === 'crt' ? '-' : 'workflow.assign', set: { docs_available: on ? 1 : 0, ...(w.stage === 'entry' ? { assigned_to: null, assigned_name: null, assigned_at: null } : {}) } });
  });
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------- step 4 · assigning: the Team Lead (or the deputy) only
   auto: true — the server chooses: each case goes to the Data Entry executive with the lowest pending workload
   to: one person, or several (the cases are balanced between them by their pending workload) · batch: name of the data entry batch, for collected documents
   items: [{ id, checks, req }] — checks / req fill a candidate that was entered before the client had its checks set up */
workflowRouter.post('/workflow/assign', needs('workflow.assign'), wrap(async (req, res) => {
  const auto = req.body?.auto === true, given = new Map();
  const items = (Array.isArray(req.body?.items) ? req.body.items : []).slice(0, 200), note = txt(req.body?.note); if (!items.length) fail(400, 'Choose the candidates.');
  const ids = [...new Set([].concat(req.body?.to || []).map(Number))], staff = await staffAccess(), team = auto ? autoPool(staff) : staff.filter(u => ids.includes(u.id) && u.acts.has('workflow.collect')).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  if (!team.length) fail(400, auto ? 'Nobody in the Data Entry team is available for automatic allocation. Choose a person.' : 'Choose a Data Entry member.', { field: 'to' });
  const batch = txt(req.body?.batch, 160);
  await allocationLock(async c => {
    let entryTask = null;
    const [cur] = await c.query('SELECT cand_id, stage, assigned_to, docs_available, collected_by, name FROM wf_candidates WHERE cand_id IN (?)', [items.map(x => String(x.id))]), C = new Map(cur.map(r => [r.cand_id, r]));
    const plan = balance(items.map(x => ({ id: String(x.id), now: (C.get(String(x.id)) || {}).assigned_to })), team, await workloads(c));
    const [ready] = await c.query("SELECT client_code, client_name FROM wf_candidates WHERE stage = 'collected' AND cand_id IN (?)", [items.map(x => String(x.id))]);
    if (ready.length) {
      if (!batch) fail(400, 'Enter a name for the data entry batch.', { field: 'batch' });
      if (new Set(ready.map(r => r.client_code)).size > 1) fail(400, 'A data entry batch has candidates of one customer. Select one customer at a time.');
      const [t] = await c.query("INSERT INTO wf_tasks (kind, name, client_code, client_name, note, created_by, created_name, created_at) VALUES ('entry',?,?,?,?,?,?,?)", [batch, ready[0].client_code, ready[0].client_name, note || null, req.user.id, req.user.name, nowSql()]); entryTask = t.insertId;
    }
    for (const [i, x] of items.entries()) {
      const to = plan[i];
      const w = await lockCand(c, String(x.id));
      if (!['tl', 'docs', 'collected', 'entry'].includes(w.stage)) fail(409, `${w.name} can’t be assigned: “${STAGES[w.stage]}”.`);
      if (w.assigned_to === to.id) continue;
      given.set(to.name, (given.get(to.name) || 0) + 1);
      const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ?', [w.cand_id]), rec = parse(r.doc); let n = (rec.checks || []).length;
      if (!n && Array.isArray(x.checks) && x.checks.length) { const ck = recordChecks(w.cand_id, x.checks.map(k => ({ ...k, tatd: +k.tatd || 10 })), new Date()); n = ck.length; await patchRecord(c, w.cand_id, d => { d.checks = ck; d.total = n; d.deChecks = ck.map(k => k.form); }); await setRequired(c, w.cand_id, cleanReq(x.req), req.user); }
      if (!n) fail(409, `${w.client_name || w.client_code} has no checks set up, so nothing can be collected for ${w.name}. Assign the client’s checks in User Management → Client Master → Assigned checks first.`, { code: 'nochecks' });
      const was = w.assigned_name, goal = { tl: 'docs', collected: 'entry' }[w.stage] || w.stage, why = goal === 'docs' ? 'Document collection' : 'Data entry';
      if (w.on_hold) fail(409, `${w.name} has an open insufficiency. Resume the case first.`);
      await move(c, w, goal, { user: req.user, action: was ? `Reassigned for ${why.toLowerCase()}` : `New case: ${why}`, note: [w.name, was ? `${was} → ${to.name}` : to.name, w.stage === 'collected' && batch, note].filter(Boolean).join(' · '), target: to.id === req.user.id ? null : to.id,
        set: { assigned_to: to.id, assigned_name: to.name, assigned_by: req.user.id, assigned_by_name: req.user.name, assigned_at: nowSql(), return_reason: null, returned_by: null, ...(w.stage === 'collected' ? { entry_task_id: entryTask } : {}) }, record: d => { d.de = to.name; } });
      await refreshDocs(c, w, req.user);
    }
  });
  res.json({ ok: true, n: items.length, to: [...given].map(([n, k]) => (given.size > 1 ? `${n} (${k})` : n)).join(', ') || team[0].name });
}));

/* ---------------------------------------------------------------- step 5 · documents */
workflowRouter.post('/workflow/candidates/:id/contact', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const how = ['Call', 'WhatsApp', 'Email', 'SMS'].includes(req.body?.how) ? req.body.how : 'Call', result = txt(req.body?.result, 80), note = txt(req.body?.note, 1000); if (!result) fail(400, 'Choose what happened.');
  await tx(async c => { const w = await lockCand(c, req.params.id), A = await acts(req); if (!['docs', 'entry'].includes(w.stage) || (w.assigned_to !== req.user.id && !A.has('workflow.assign'))) fail(403, 'This candidate is not with you.');
    await c.query('UPDATE wf_candidates SET contact_count = contact_count + 1, last_contact_at = ?, last_contact = ?, updated_by = ?, updated_name = ?, updated_at = ? WHERE cand_id = ?', [nowSql(), `${how} · ${result}`, req.user.id, req.user.name, nowSql(), w.cand_id]);
    await event(c, { cand: w.cand_id, action: `Candidate contacted (${how})`, note: [result, note].filter(Boolean).join(' · '), user: req.user }); });
  res.json({ ok: true });
}));
/* the collector's steps: confirm the email, send (or resend) the upload link, daily reminder on/off, submit to the Team Lead */
const withMe = async (c, req, stage) => { const w = await lockCand(c, req.params.id), A = await acts(req); if (w.stage !== stage) fail(409, `This candidate is “${STAGES[w.stage]}”.`); if (w.assigned_to !== req.user.id && !A.has('workflow.assign')) fail(403, 'This candidate is not with you.'); return w; };
workflowRouter.post('/workflow/candidates/:id/email', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const email = txt(req.body?.email, 120).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail(400, 'Enter a valid email address.', { field: 'email' });
  const d = await candidateLock(async c => {
    const w = await withMe(c, req, 'docs'), was = w.email || ''; let doc = null;
    if (was !== email) {
      const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ?', [w.cand_id]), f = { ...typedFields(parse(r.doc)), email }, no = (await findDuplicates(c, w.client_code, w.batch_id, f, w.cand_id)).blocks.email; if (no) fail(409, no, { field: 'email' });
      doc = await patchRecord(c, w.cand_id, x => { x.email = email; });
    }
    await c.query('UPDATE wf_candidates SET email = ?, email_ok_at = ?, updated_by = ?, updated_name = ?, updated_at = ? WHERE cand_id = ?', [email, nowSql(), req.user.id, req.user.name, nowSql(), w.cand_id]);
    await event(c, { cand: w.cand_id, action: 'Email confirmed', note: was && was !== email ? `${was} → ${email}` : email, user: req.user });
    return doc;
  });
  res.json({ ok: true, record: d ? { k: d.id, d } : null });
}));
workflowRouter.post('/workflow/candidates/:id/link', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const w = await tx(c => withMe(c, req, 'docs')); if (w.on_hold) fail(409, 'This case has an open insufficiency.'); if (!w.email) fail(400, 'Enter the candidate’s email first.');
  const old = await latestLink(w.cand_id), live = old && !old.revoked_at && new Date(`${String(old.expires_at).replace(' ', 'T')}Z`) > new Date(), again = live && linkUrl(old) && !req.body?.fresh;
  let id = again ? old.id : 0, url = again ? linkUrl(old) : '';
  if (!again) {
    const [docs] = await pool.query("SELECT doc_key, doc_name, checks FROM wf_documents WHERE cand_id = ? AND status <> 'Not needed' ORDER BY doc_name", [w.cand_id]); if (!docs.length) fail(400, 'This candidate has no documents to collect.');
    const l = await createLink(req, { cand: w.cand_id, name: w.name, client: w.client_code, clientName: w.client_name, batch: '', days: req.body?.days, docs: docs.map(d => ({ key: d.doc_key, doc: d.doc_name, checks: String(d.checks || '').split(', ').filter(Boolean) })) }); id = l.id; url = l.url;
  }
  const r = req.body?.mail === false ? { ok: true, skipped: true } : await sendLinkMail(req.user.id, { id, url }, w, old && again && old.sent_at ? 'again' : 'first');
  await event(pool, { cand: w.cand_id, action: r.skipped ? 'Upload link created' : r.ok ? (again && old.sent_at ? 'Upload link sent again' : 'Upload link sent') : 'Upload link not sent', note: r.ok ? w.email : r.error, user: req.user });
  res.json({ ok: true, sent: !!r.ok && !r.skipped, error: r.error || '', url, link: await publicLinkView(await latestLink(w.cand_id)) });
}));
workflowRouter.put('/workflow/candidates/:id/remind', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const on = !!req.body?.on; await tx(async c => { const w = await withMe(c, req, 'docs'); await c.query('UPDATE wf_candidates SET remind = ? WHERE cand_id = ?', [on ? 1 : 0, w.cand_id]); await event(c, { cand: w.cand_id, action: on ? 'Daily reminder switched on' : 'Daily reminder switched off', user: req.user }); });
  res.json({ ok: true });
}));
workflowRouter.post('/workflow/candidates/:id/submit-docs', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  /* everything mandatory is in → submit. Something mandatory is missing → the case can still go on with what is there, when a reason is given;
     the rest stays open and is asked for during data entry */
  const why = txt(req.body?.without, 500);
  await tx(async c => {
    const w = await withMe(c, req, 'docs'); if (w.on_hold) fail(409, 'This case has an open insufficiency. It can go on when the Team Lead resumes it.');
    const { st, unsorted } = await refreshDocs(c, w, req.user);
    if (!st.ok || !st.complete) { if (!st.received && !unsorted && st.need) fail(409, 'No document has been received yet.', { code: 'none' }); if (why.length < 3) fail(409, st.miss.length ? `Mandatory documents are missing: ${st.miss.join(', ')}.` : 'Sort the received files into the documents first.', { code: 'missing', missing: st.miss, unsorted }); }
    await move(c, w, 'collected', { user: req.user, action: 'Documents submitted to the Team Lead', note: [`${w.name} · ${w.client_name || w.client_code} · ${st.received} document${st.received === 1 ? '' : 's'}`, st.miss.length && `without ${st.miss.join(', ')}: ${why}`].filter(Boolean).join(' · '), act: 'workflow.assign', set: { collected_by: w.assigned_to, collected_name: w.assigned_name, collected_at: nowSql(), assigned_to: null, assigned_name: null, assigned_at: null, return_reason: null, returned_by: null } });
  });
  res.json({ ok: true });
}));
/* a check of the package that this person doesn't have (one employer only, no second degree …) */
workflowRouter.post('/workflow/candidates/:id/skip-check', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const form = txt(req.body?.form, 40), why = txt(req.body?.reason, 500); if (why.length < 3) fail(400, 'Say why this check does not apply.', { field: 'reason' });
  const d = await tx(async c => {
    const w = await withMe(c, req, 'entry'); await entryStarted(c, w.cand_id);
    const doc = await patchRecord(c, w.cand_id, x => { const L = (x.checks || []).filter(k => k.form !== form); if (L.length === (x.checks || []).length) fail(404, 'This check is not on the candidate.'); if (!L.length) fail(400, 'A case needs at least one check.'); x.checks = L; x.total = L.length; x.deChecks = (x.deChecks || []).filter(k => k !== form); });
    await event(c, { cand: w.cand_id, action: 'Check not applicable', note: `${txt(req.body?.label, 80) || form.replace(/_/g, ' ')} · ${why}`, user: req.user }); return doc;
  });
  res.json({ ok: true, record: { k: d.id, d } });
}));
workflowRouter.put('/workflow/candidates/:id/documents/:key', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const A = await acts(req), st = req.body?.status, remark = txt(req.body?.remark, 500), rule = req.body?.rule;
  if (rule) {                                                                    // mandatory or optional for this case only
    if (!RULES.includes(rule)) fail(400, 'Choose mandatory, any one or optional.'); if (!A.has('workflow.assign')) fail(403, 'Only a Team Lead can change what is mandatory.');
    await tx(async c => { const w = await lockCand(c, req.params.id); if (!['tl', 'docs', 'collected', 'entry'].includes(w.stage)) fail(409, `This candidate is “${STAGES[w.stage]}”.`);
      const [x] = await c.query('UPDATE wf_documents SET rule = ?, grp = ?, own = 1 WHERE cand_id = ? AND doc_key = ?', [rule, groupOf(req.params.key), w.cand_id, req.params.key]); if (!x.affectedRows) fail(404, 'This document is not on the candidate’s list.');
      await event(c, { cand: w.cand_id, action: 'Document rule changed', note: `${txt(req.body?.doc, 120)}: ${{ must: 'mandatory', any: 'any one is enough', opt: 'optional' }[rule]}`, act: '-', user: req.user }); await refreshDocs(c, w, req.user); });
    return res.json({ ok: true });
  }
  if (!['Pending', 'Requested', 'Not needed'].includes(st)) fail(400, 'Choose a status. “Received” is set when a file is uploaded.');
  if (st === 'Not needed' && !A.has('workflow.assign')) fail(403, 'Only a Team Lead can mark a document as not needed.');
  if (st === 'Not needed' && remark.length < 3) fail(400, 'Say why the document is not needed.', { field: 'remark' });
  await tx(async c => {
    const w = await lockCand(c, req.params.id);
    if (!['tl', 'docs', 'collected', 'entry'].includes(w.stage) || (w.assigned_to !== req.user.id && !A.has('workflow.assign'))) fail(403, 'This candidate is not with you.');
    const [[d]] = await c.query('SELECT * FROM wf_documents WHERE cand_id = ? AND doc_key = ? FOR UPDATE', [w.cand_id, req.params.key]);
    if (!d) fail(404, 'This document is not on the candidate’s list.');
    await c.query('UPDATE wf_documents SET status = ?, remark = ?, updated_by = ?, updated_name = ?, updated_at = ? WHERE cand_id = ? AND doc_key = ?', [st, remark || null, req.user.id, req.user.name, nowSql(), w.cand_id, d.doc_key]);
    await event(c, { cand: w.cand_id, action: 'Document status', note: [`${d.doc_name}: ${d.status} → ${st}`, remark].filter(Boolean).join(' · '), user: req.user });
    await refreshDocs(c, w, req.user);
  });
  res.json({ ok: true });
}));
/* use an attachment of the client's email as one of the candidate's documents */
workflowRouter.post('/workflow/candidates/:id/documents/:key/from-email', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const w = await candFor(req, req.params.id), no = await fileGuard(w.cand_id, req.user, await acts(req)); if (no) fail(403, no);
  const [[f]] = await pool.query('SELECT * FROM wf_handover_files WHERE id = ? AND handover_id = ?', [+req.body?.file, w.handover_id || 0]);
  if (!f || !f.content) fail(404, 'The attachment was not found.');
  const key = req.params.key, { files } = unpack(f.file_name, f.content);          // a ZIP becomes its documents
  await tx(async c => {
    const cur = await lockCand(c, w.cand_id), [[d]] = key === UNSORTED ? [[{ doc_name: 'To be sorted' }]] : await c.query('SELECT doc_name FROM wf_documents WHERE cand_id = ? AND doc_key = ?', [w.cand_id, key]);
    if (!d) fail(404, 'This document is not on the candidate’s list.');
    await store(c, w.cand_id, key, files, req.user.id);
    await event(c, { cand: w.cand_id, action: 'Document taken from the email', note: `${d.doc_name} · ${f.file_name}${files.length > 1 ? ` (${files.length} files)` : ''}`, user: req.user });
    await refreshDocs(c, cur, req.user);
  });
  res.json({ ok: true, n: files.length });
}));

/* a file that came with everything else → the document(s) it is. One PDF with several documents is filed under each of them */
workflowRouter.post('/workflow/candidates/:id/files/:file/sort', needs(...ANY), wrap(async (req, res) => {
  const no = await fileGuard(req.params.id, req.user, await acts(req)); if (no) fail(403, no);
  const keys = [...new Set((Array.isArray(req.body?.keys) ? req.body.keys : []).map(String))].slice(0, 20); if (!keys.length) fail(400, 'Choose which document this is.');
  await tx(async c => {
    const w = await lockCand(c, req.params.id), [[f]] = await c.query("SELECT id, file_name, check_key FROM documents WHERE id = ? AND cand_id = ? AND (check_key LIKE 'doc:%' OR check_key = 'applicant') FOR UPDATE", [+req.params.file, w.cand_id]); if (!f) fail(404, 'The file was removed.');
    const [D] = await c.query('SELECT doc_key, doc_name FROM wf_documents WHERE cand_id = ? AND doc_key IN (?)', [w.cand_id, keys]); if (D.length !== keys.length && !(keys.length === 1 && keys[0] === UNSORTED)) fail(404, 'This document is not on the candidate’s list.');
    await c.query('UPDATE documents SET check_key = ? WHERE id = ?', [keys[0], f.id]);
    for (const k of keys.slice(1)) await c.query('INSERT INTO documents (cand_id, check_key, file_name, mime_type, size_bytes, content, uploaded_by) SELECT cand_id, ?, file_name, mime_type, size_bytes, content, uploaded_by FROM documents WHERE id = ?', [k, f.id]);
    await event(c, { cand: w.cand_id, action: 'File sorted', note: `${f.file_name} → ${D.map(d => d.doc_name).join(', ') || 'to be sorted'}`, act: '-', user: req.user });
    if (w.stage === 'entry') await entryStarted(c, w.cand_id);
    await refreshDocs(c, w, req.user);
  });
  res.json({ ok: true });
}));

/* ask the candidate for missing documents: one email for all of them, with the upload link. The case goes on meanwhile; the daily reminder runs until they are in */
workflowRouter.post('/workflow/candidates/:id/request-docs', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const b = req.body || {}, A = await acts(req), keys = [...new Set((Array.isArray(b.keys) ? b.keys : []).map(String))].slice(0, 40), extra = txt(b.extra, 80), note = txt(b.note, 1000), email = txt(b.email, 120).toLowerCase();
  if (!keys.length && !extra) fail(400, 'Choose the documents to ask for.');
  const w = await tx(async c => {
    const x = await lockCand(c, req.params.id); if (!['docs', 'collected', 'entry'].includes(x.stage) || (x.assigned_to !== req.user.id && !A.has('workflow.assign'))) fail(403, 'This candidate is not with you.');
    if (x.on_hold) fail(409, 'This case has an open insufficiency.');
    if (email && email !== x.email) fail(409, 'Save the new email ID in the candidate details first.'); if (!x.email) fail(400, 'This candidate has no email ID. Add it in the details first.');
    if (extra) {
      const slug = extra.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 55), key = `doc:${slug}`; if (!slug || key === UNSORTED) fail(400, 'Enter the name of the document.', { field: 'extra' });
      await c.query("INSERT IGNORE INTO wf_documents (cand_id, doc_key, doc_name, checks, rule, grp, own, status, updated_by, updated_name, updated_at) VALUES (?,?,?,'Asked for this case','opt',?,1,'Pending',?,?,?)", [x.cand_id, key, extra, groupOf(key), req.user.id, req.user.name, nowSql()]); if (!keys.includes(key)) keys.push(key);
    }
    const [D] = await c.query("SELECT doc_key, doc_name, status FROM wf_documents WHERE cand_id = ? AND doc_key IN (?) AND status <> 'Not needed'", [x.cand_id, keys]); if (D.length !== keys.length) fail(404, 'One of the documents is not on the candidate’s list any more.');
    x.names = D.map(d => d.doc_name); return x;
  });
  const old = await latestLink(w.cand_id), live = old && !old.revoked_at && new Date(`${String(old.expires_at).replace(' ', 'T')}Z`) > new Date(Date.now() + 864e5) && linkUrl(old); let id = live ? old.id : 0, url = live || '';
  if (!live) { const [docs] = await pool.query("SELECT doc_key, doc_name, checks FROM wf_documents WHERE cand_id = ? AND status <> 'Not needed' ORDER BY doc_name", [w.cand_id]), l = await createLink(req, { cand: w.cand_id, name: w.name, client: w.client_code, clientName: w.client_name, batch: '', docs: docs.map(d => ({ key: d.doc_key, doc: d.doc_name, checks: String(d.checks || '').split(', ').filter(Boolean) })) }); id = l.id; url = l.url; }
  const r = await sendLinkMail(req.user.id, { id, url }, w, 'request', { keys, note });
  if (r.ok) await pool.query("UPDATE wf_documents SET status = 'Requested', updated_by = ?, updated_name = ?, updated_at = ? WHERE cand_id = ? AND doc_key IN (?) AND status <> 'Received'", [req.user.id, req.user.name, nowSql(), w.cand_id, keys]);
  if (r.ok) await pool.query('UPDATE wf_candidates SET remind = 1 WHERE cand_id = ?', [w.cand_id]);
  await event(pool, { cand: w.cand_id, action: r.ok ? 'Missing documents requested from the candidate' : 'Request for documents not sent', note: `${w.names.join(', ')} · ${r.ok ? w.email : r.error}`, act: '-', user: req.user });
  res.json({ ok: true, sent: !!r.ok, error: r.error || '', url });
}));

/* every document of the case in one ZIP, a folder per document */
workflowRouter.get('/workflow/candidates/:id/documents.zip', wrap(async (req, res) => {
  const A = await acts(req), id = String(req.params.id), [[w]] = await pool.query('SELECT * FROM wf_candidates WHERE cand_id = ?', [id]); if (!w) fail(404, 'This candidate is not in the workflow.');
  if (!['checks.assign', 'qc.review', 'reports.deliver'].some(k => A.has(k))) {
    if (![...ANY].some(k => A.has(k))) fail(403, 'Your role can’t open the documents of this case.');
    const [[k]] = await pool.query('SELECT COUNT(*) n FROM wf_checks WHERE cand_id = ? AND assigned_to = ?', [id, req.user.id]); if (!+k.n) await candFor(req, id);
  }
  const [F] = await pool.query("SELECT id, check_key, file_name, size_bytes FROM documents WHERE cand_id = ? AND (check_key LIKE 'doc:%' OR check_key = 'applicant') ORDER BY check_key, id", [id]), [N] = await pool.query('SELECT doc_key, doc_name FROM wf_documents WHERE cand_id = ?', [id]), nameOf = new Map(N.map(d => [d.doc_key, d.doc_name]));
  if (!F.length) fail(404, 'This case has no documents yet.');
  if (F.reduce((n, f) => n + +f.size_bytes, 0) > 400 * 1048576) fail(413, 'The documents of this case are too large for one download. Open them one by one.');
  const safe = s => String(s).replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '') || 'file', out = [];
  for (const f of F) { const [[d]] = await pool.query('SELECT content FROM documents WHERE id = ?', [f.id]); if (d) out.push({ name: `${safe(nameOf.get(f.check_key) || (f.check_key === UNSORTED ? 'Not sorted yet' : 'Other files'))}/${safe(f.file_name)}`, data: d.content }); }
  const file = `${safe(w.name)} ${w.cand_id} documents.zip`;
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file)}`, 'Cache-Control': 'private, no-store' }); res.send(zip(out));
}));

/* ---------------------------------------------------------------- data entry submitted → each check goes to its verification team */
workflowRouter.post('/workflow/candidates/:id/complete', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const A = await acts(req);
  const d = await tx(async c => {
    const w = await lockCand(c, req.params.id);
    if (w.stage !== 'entry') fail(409, `This candidate is “${STAGES[w.stage]}”.`);
    if (w.on_hold) fail(409, 'This case has an open insufficiency. It can go on when the Team Lead resumes it.');
    if (w.assigned_to !== req.user.id && !A.has('workflow.assign')) fail(403, `This candidate is assigned to ${w.assigned_name || 'nobody yet'}.`);
    await refreshDocs(c, w, req.user);
    const left = await openItems(c, w), why = txt(req.body?.without, 500), skip = left.documents.length && why.length >= 3 ? left.documents : [];   // go on without a mandatory document, with a reason
    const n = left.details.length + (skip.length ? 0 : left.documents.length) + left.checks.length;
    if (n) fail(409, 'The case can’t be submitted yet: some documents, details or check forms are still open.', { code: 'incomplete', left });
    const at = nowSql();
    if (skip.length) await event(c, { cand: w.cand_id, action: 'Submitted without mandatory documents', note: `${skip.join(', ')} · ${why}`, act: '-', user: req.user });
    await routeChecks(c, w, req.user, { set: { completed_by: req.user.id, completed_name: req.user.name, completed_at: at, return_reason: null, returned_by: null }, record: x => { x.deStatus = 'Entry Completed'; if (!skip.length) x.docPct = 100; } });
    const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ?', [w.cand_id]); return parse(r.doc);
  });
  res.json({ ok: true, record: { k: d.id, d } });
}));
/* Team Lead → CRT, or → the person who collected the documents */
workflowRouter.post('/workflow/candidates/:id/return', needs('workflow.assign'), wrap(async (req, res) => {
  const A = await acts(req), why = txt(req.body?.reason, 2000); if (why.length < 3) fail(400, 'Say what must be corrected.', { field: 'reason' });
  await tx(async c => {
    const w = await lockCand(c, req.params.id), set = { return_reason: why, returned_by: req.user.name };
    if ((w.stage === 'tl' || (w.stage === 'collected' && !w.collected_by)) && A.has('workflow.assign')) await move(c, w, 'crt', { user: req.user, action: 'Returned to CRT', note: why, target: w.shared_by, set });
    else if (w.stage === 'collected' && A.has('workflow.assign')) await move(c, w, 'docs', { user: req.user, action: 'Returned for document collection', note: `${w.name} · ${why}`, target: w.collected_by, set: { ...set, assigned_to: w.collected_by, assigned_name: w.collected_name, assigned_at: nowSql(), collected_by: null, collected_name: null, collected_at: null } });
    else fail(409, `A candidate who is “${STAGES[w.stage]}” can’t be returned from here.`);
  });
  res.json({ ok: true });
}));
