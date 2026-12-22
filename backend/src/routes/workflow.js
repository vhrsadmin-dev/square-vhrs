/* Candidate workflow API: Mail → CRT → Team Lead → Data Entry → Operations. Rules: src/workflow.js. Permissions: src/rbac.js. */
import crypto from 'node:crypto';
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { accessFor, needs, staffAccess } from '../rbac.js';
import { loadConfig, remoteAttachment } from '../mailsync.js';
import { STAGES, parse, nowSql, fail, event, lockCand, patchRecord, move, readFields, recordFields, typedFields, findDuplicates, createCandidate, candidateLock, setRequired, cleanReq, recordChecks, refreshDocs, openItems, fileGuard } from '../workflow.js';

export const workflowRouter = Router();
const wrap = f => async (req, res, next) => { try { await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
const ANY = ['workflow.mail', 'workflow.assign', 'workflow.collect', 'workflow.verify'];
const acts = async req => new Set((req.access || (req.access = await accessFor(req.user))).actions);
const txt = (v, n = 1000) => String(v ?? '').trim().slice(0, n);
const code = id => `HO-${String(id).padStart(5, '0')}`;
/* Data Entry members see their own candidates; CRT, Team Leads and Operations see all */
const ownOnly = A => !A.has('workflow.mail') && !A.has('workflow.assign') && !A.has('workflow.verify');
const VIEW = { id: 'cand_id', name: 'name', client: 'client_code', clientName: 'client_name', mobile: 'mobile', email: 'email', empCode: 'emp_code', batch: 'batch_id', handover: 'handover_id', source: 'source', docsAvailable: 'docs_available', stage: 'stage', returnReason: 'return_reason', returnedBy: 'returned_by',
  createdBy: 'created_name', createdAt: 'created_at', sharedBy: 'shared_name', sharedAt: 'shared_at', assignedTo: 'assigned_to', assignedName: 'assigned_name', assignedBy: 'assigned_by_name', assignedAt: 'assigned_at', contacts: 'contact_count', lastContactAt: 'last_contact_at', lastContact: 'last_contact',
  completedBy: 'completed_name', completedAt: 'completed_at', verifiedBy: 'verified_name', verifiedAt: 'verified_at', verifyRemarks: 'verify_remarks', updatedBy: 'updated_name', updatedAt: 'updated_at' };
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
  for (const r of ready) made.push(await createCandidate(c, { ...common, fields: r.f, checks: r.checks, req: r.req, docsAvailable: !!r.docsAvailable, dupReason: txt(r.dupReason, 500), user }));
  return made;
}
const madeOut = L => L.map(m => ({ k: m.id, p: m.pos, d: m.doc }));

/* ---------------------------------------------------------------- people, counts, notices */
workflowRouter.get('/workflow/people', needs(...ANY), wrap(async (req, res) => {
  const [load] = await pool.query("SELECT assigned_to id, COUNT(*) n FROM wf_candidates WHERE stage IN ('docs','entry') GROUP BY assigned_to"), L = new Map(load.map(r => [r.id, +r.n]));
  const all = await staffAccess(), out = u => ({ id: u.id, staffId: u.staffId, name: u.name, role: u.role, team: u.team, away: u.away, open: L.get(u.id) || 0, lead: u.acts.has('workflow.assign') });
  /* managers may do everything; the pickers offer the people whose job it is first */
  const pick = (key, not) => all.filter(u => u.acts.has(key)).sort((a, b) => a.acts.has(not) - b.acts.has(not) || a.name.localeCompare(b.name)).map(out);
  res.json({ me: req.user.id, leads: pick('workflow.assign', 'roles.manage'), members: pick('workflow.collect', 'workflow.assign') });
}));

workflowRouter.get('/workflow/summary', needs(...ANY), wrap(async (req, res) => {
  const A = await acts(req), me = req.user.id;
  const [rows] = await pool.query('SELECT stage, COUNT(*) n, SUM(assigned_to = ?) mine, SUM(return_reason IS NOT NULL) ret FROM wf_candidates GROUP BY stage', [me]);
  const n = Object.fromEntries(Object.keys(STAGES).map(k => [k, 0])), mine = { ...n }, ret = { ...n };
  rows.forEach(r => { n[r.stage] = +r.n; mine[r.stage] = +r.mine || 0; ret[r.stage] = +r.ret || 0; });
  const [[h]] = await pool.query("SELECT COUNT(*) n FROM wf_handovers WHERE status = 'Returned'");
  /* what happened for me since the last look */
  const after = +req.query.after || 0, [[mx]] = await pool.query('SELECT COALESCE(MAX(id), 0) id FROM wf_events');
  let news = [];
  if (after) {
    const w = ['target_user = ?'], p = [after, me, me];
    if (A.has('workflow.assign')) w.push("(target_user IS NULL AND to_stage = 'tl')", "(target_user IS NULL AND action = 'Email sent to Team Lead')");
    if (A.has('workflow.verify')) w.push("(target_user IS NULL AND to_stage = 'ops')");
    if (A.has('workflow.mail')) w.push("(target_user IS NULL AND to_stage = 'crt' AND from_stage IS NOT NULL)");
    [news] = await pool.query(`SELECT id, cand_id cand, handover_id handover, action, to_stage toStage, note, by_name byName, at FROM wf_events WHERE id > ? AND COALESCE(by_user, 0) <> ? AND (${w.join(' OR ')}) ORDER BY id DESC LIMIT 5`, p);
  }
  res.set('Cache-Control', 'no-store');
  res.json({ stages: STAGES, counts: ownOnly(A) ? mine : n, mine, returned: { ...ret, handovers: +h.n }, lastEvent: +mx.id, news });
}));

/* ---------------------------------------------------------------- step 1–2 · CRT sends an email to the Team Lead */
const hashOf = m => crypto.createHash('sha256').update(m.message_id ? m.message_id.trim().toLowerCase() : `${m.from_addr}|${m.subject}|${m.received_at}|${(m.body_text || '').slice(0, 500)}`).digest('hex');

/* was this email already sent? (the mail reader shows it) */
workflowRouter.get('/workflow/mail/:id', needs('workflow.mail', 'workflow.assign'), wrap(async (req, res) => {
  const [[m]] = await pool.query('SELECT message_id, from_addr, subject, received_at, body_text FROM zoho_mail_messages WHERE id = ? AND user_id = ?', [+req.params.id, req.user.id]);
  if (!m) fail(404, 'Email not found.');
  const [[h]] = await pool.query('SELECT id, status, sent_name, sent_at FROM wf_handovers WHERE message_hash = ?', [hashOf(m)]);
  res.json({ handover: h ? { id: h.id, code: code(h.id), status: h.status, by: h.sent_name, at: h.sent_at } : null });
}));

workflowRouter.post('/workflow/handovers', needs('workflow.mail'), wrap(async (req, res) => {
  const b = req.body || {}, uid = req.user.id, rows = Array.isArray(b.candidates) ? b.candidates.slice(0, 100) : [];
  const [[m]] = await pool.query("SELECT * FROM zoho_mail_messages WHERE id = ? AND user_id = ? AND direction = 'in'", [+b.mail, uid]);
  if (!m) fail(404, 'Open a received email first, then send it to the Team Lead.');
  const hash = hashOf(m), [[was]] = await pool.query('SELECT id, sent_name, sent_at FROM wf_handovers WHERE message_hash = ?', [hash]);
  if (was) fail(409, `This email was already sent to the Team Lead by ${was.sent_name} (${code(was.id)}). Open it in CRT Intake to add candidates.`, { code: 'sent', handover: was.id });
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
    await event(c, { handover: h.insertId, action: 'Email sent to Team Lead', note: [`${rows.length} candidates`, lead && `to ${lead.name}`, txt(b.note, 500)].filter(Boolean).join(' · '), target: lead?.id, user: req.user });
    const made = await createRows(c, rows, { client: cl.code, clientName: cl.name, batchId: null, handover: h.insertId, source: 'Email', stage: 'tl' }, req.user);
    return { id: h.insertId, made };
  }).catch(e => { if (e.code === 'ER_DUP_ENTRY') fail(409, 'This email was just sent to the Team Lead by someone else.', { code: 'sent' }); throw e; });
  res.json({ ok: true, id: out.id, code: code(out.id), records: madeOut(out.made), missing });
}));

workflowRouter.get('/workflow/handovers', needs('workflow.mail', 'workflow.assign', 'workflow.verify'), wrap(async (req, res) => {
  const w = [], p = [];
  if (['Sent', 'Returned', 'Closed'].includes(req.query.status)) { w.push('status = ?'); p.push(req.query.status); }
  const [rows] = await pool.query(`SELECT id, client_code client, client_name clientName, from_addr fromAddr, from_name fromName, subject, received_at receivedAt, note, status, status_note statusNote, sent_name sentBy, sent_to sentTo, sent_to_name sentToName, sent_at sentAt FROM wf_handovers ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY id DESC LIMIT 500`, p);
  const [n] = await pool.query("SELECT handover_id id, COUNT(*) n, SUM(stage = 'tl') tl, SUM(stage IN ('ops','verified')) done FROM wf_candidates WHERE handover_id IS NOT NULL GROUP BY handover_id"), [f] = await pool.query('SELECT handover_id id, COUNT(*) n FROM wf_handover_files GROUP BY handover_id');
  const N = new Map(n.map(r => [r.id, r])), F = new Map(f.map(r => [r.id, +r.n]));
  res.json({ rows: rows.map(r => ({ ...r, code: code(r.id), candidates: +(N.get(r.id)?.n || 0), waiting: +(N.get(r.id)?.tl || 0), done: +(N.get(r.id)?.done || 0), files: F.get(r.id) || 0 })) });
}));
/* the person must be allowed to see all, or be the one assigned to a candidate of this email */
async function handoverFor(req, id) {
  const A = await acts(req), [[h]] = await pool.query('SELECT * FROM wf_handovers WHERE id = ?', [+id]);
  if (!h) fail(404, 'Email not found.');
  if (ownOnly(A)) { const [[k]] = await pool.query('SELECT COUNT(*) n FROM wf_candidates WHERE handover_id = ? AND assigned_to = ?', [h.id, req.user.id]); if (!+k.n) fail(403, 'This email belongs to a candidate who is not assigned to you.'); }
  return h;
}
workflowRouter.get('/workflow/handovers/:id', needs(...ANY), wrap(async (req, res) => {
  const h = await handoverFor(req, req.params.id);
  const [files] = await pool.query('SELECT id, file_name name, mime_type mime, size_bytes size, content IS NOT NULL `stored`, error FROM wf_handover_files WHERE handover_id = ? ORDER BY id', [h.id]);
  const [cands] = await pool.query('SELECT * FROM wf_candidates WHERE handover_id = ? ORDER BY cand_id', [h.id]), [ev] = await pool.query('SELECT id, action, note, by_name byName, at FROM wf_events WHERE handover_id = ? AND cand_id IS NULL ORDER BY id DESC', [h.id]);
  res.set('Cache-Control', 'no-store');
  res.json({ handover: { id: h.id, code: code(h.id), client: h.client_code, clientName: h.client_name, fromAddr: h.from_addr, fromName: h.from_name, to: h.to_addrs, cc: h.cc_addrs, subject: h.subject, html: h.body_html, text: h.body_text, receivedAt: h.received_at, note: h.note, status: h.status, statusNote: h.status_note, sentBy: h.sent_name, sentAt: h.sent_at, sentToName: h.sent_to_name },
    files: files.map(f => ({ ...f, stored: !!f.stored })), candidates: cands.map(view), events: ev });
}));
workflowRouter.get('/workflow/handovers/:id/files/:file', needs(...ANY), wrap(async (req, res) => {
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
    if (op === 'close') { const [[k]] = await c.query("SELECT COUNT(*) n FROM wf_candidates WHERE handover_id = ? AND stage IN ('crt','tl')", [h.id]); if (+k.n) fail(409, `${k.n} candidates of this email are not assigned yet.`); }
    await c.query('UPDATE wf_handovers SET status = ?, status_note = ? WHERE id = ?', [O[1], note || null, h.id]);
    await event(c, { handover: h.id, action: O[2], note, target: op === 'return' ? h.sent_by : op === 'resend' ? h.sent_to : null, user: req.user });
  });
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------- step 3 · entering candidates */
workflowRouter.post('/workflow/candidates', needs('workflow.mail', 'workflow.assign', 'workflow.collect'), wrap(async (req, res) => {
  const b = req.body || {}, A = await acts(req), batchId = txt(b.batch, 60) || null, share = b.share !== false;
  const crt = A.has('workflow.mail') || A.has('workflow.assign');
  if (!batchId && !crt) fail(403, 'Data Entry creates candidates inside an allocated batch.');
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
    if (b.handover) { const [[h]] = await c.query('SELECT id, client_code FROM wf_handovers WHERE id = ?', [+b.handover]); if (!h) fail(404, 'The email was not found.'); if (h.client_code !== cl.code) fail(400, 'The client is not the one of the email.', { field: 'client' }); handover = h.id; }
    const made = await createRows(c, [{ fields: b.fields, checks: b.checks, req: b.req, docsAvailable: b.docsAvailable, dupReason: b.dupReason }],
      { client: cl.code, clientName: cl.name, batchId, tat, handover, source: batchId ? 'Batch' : handover ? 'Email' : 'CRT', stage: assignee ? 'docs' : share ? 'tl' : 'crt', assignee }, req.user);
    if (assignee) await refreshDocs(c, made[0].w, req.user);                      // no documents needed → straight to data entry
    const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ?', [made[0].id]); made[0].doc = parse(r.doc);
    return made;
  });
  res.json({ ok: true, record: madeOut(out)[0] });
}));

/* lists: view = crt · tl · mine · ops · all */
workflowRouter.get('/workflow/candidates', needs(...ANY), wrap(async (req, res) => {
  const A = await acts(req), v = String(req.query.view || 'all'), w = [], p = [];
  if (ownOnly(A) || v === 'mine') { w.push('assigned_to = ?'); p.push(req.user.id); }
  if (v === 'crt') w.push("(stage = 'crt' OR source IN ('CRT','Email'))"); if (v === 'tl') w.push("stage IN ('tl','docs','entry')"); if (v === 'ops') w.push("stage IN ('ops','verified')");
  if (STAGES[req.query.stage]) { w.push('stage = ?'); p.push(req.query.stage); }
  const [rows] = await pool.query(`SELECT * FROM wf_candidates ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY updated_at DESC, cand_id DESC LIMIT 2000`, p);
  const ids = rows.map(r => r.cand_id), D = new Map();
  if (ids.length) { const [d] = await pool.query("SELECT cand_id id, COUNT(*) n, SUM(status IN ('Received','Not needed')) done FROM wf_documents WHERE cand_id IN (?) GROUP BY cand_id", [ids]); d.forEach(x => D.set(x.id, x)); }
  res.set('Cache-Control', 'no-store');
  res.json({ rows: rows.map(r => ({ ...view(r), docs: +(D.get(r.cand_id)?.n || 0), docsDone: +(D.get(r.cand_id)?.done || 0) })) });
}));

async function candFor(req, id) {
  const A = await acts(req), [[w]] = await pool.query('SELECT * FROM wf_candidates WHERE cand_id = ?', [String(id)]);
  if (!w) fail(404, 'This candidate is not in the workflow.');
  if (ownOnly(A) && w.assigned_to !== req.user.id) fail(403, 'This candidate is not assigned to you.');
  return w;
}
workflowRouter.get('/workflow/candidates/:id', needs(...ANY), wrap(async (req, res) => {
  const w = await candFor(req, req.params.id), id = w.cand_id;
  const [[r]] = await pool.query('SELECT pos, doc FROM candidates WHERE rec_key = ? AND deleted = 0', [id]);
  if (!r) fail(404, 'The candidate record no longer exists.');
  const [docs] = await pool.query('SELECT doc_key `key`, doc_name doc, checks, status, remark, updated_name updatedBy, updated_at updatedAt FROM wf_documents WHERE cand_id = ? ORDER BY doc_name', [id]);
  const [files] = await pool.query("SELECT id, check_key checkKey, file_name name, mime_type type, size_bytes size, uploaded_by, uploaded_at uploadedAt FROM documents WHERE cand_id = ? AND (check_key LIKE 'doc:%' OR check_key = 'applicant') ORDER BY id DESC", [id]);
  const [events] = await pool.query('SELECT id, action, from_stage fromStage, to_stage toStage, note, by_name byName, at FROM wf_events WHERE cand_id = ? ORDER BY id DESC LIMIT 500', [id]);
  const d = parse(r.doc), left = await openItems(pool, w), A = await acts(req);
  const [[fd]] = await pool.query("SELECT doc FROM collection_docs WHERE name = 'FORM_DATA'"), all = parse(fd?.doc) || {}, forms = Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith(`${id}:`)));
  const mine = w.assigned_to === req.user.id, work = ['docs', 'entry'].includes(w.stage);
  res.set('Cache-Control', 'no-store');
  res.json({ cand: view(w), fields: typedFields(d), record: { k: id, p: r.pos, d }, docs, files, events, left, forms,
    can: { files: !(await fileGuard(id, req.user, A)), edit: (w.stage === 'crt' && A.has('workflow.mail')) || A.has('workflow.assign') || (work && mine && A.has('workflow.collect')) || (w.stage === 'ops' && A.has('workflow.verify')), share: w.stage === 'crt' && A.has('workflow.mail'),
      assign: A.has('workflow.assign') && ['tl', 'docs', 'entry'].includes(w.stage), waive: A.has('workflow.assign') && ['tl', 'docs', 'entry'].includes(w.stage), collect: work && (mine || A.has('workflow.assign')), complete: work && (mine || A.has('workflow.assign')), returnCrt: w.stage === 'tl' && A.has('workflow.assign'), verify: w.stage === 'ops' && A.has('workflow.verify') } });
}));

workflowRouter.put('/workflow/candidates/:id', needs(...ANY), wrap(async (req, res) => {
  const A = await acts(req);
  const d = await candidateLock(async c => {
    const w = await lockCand(c, req.params.id), work = ['docs', 'entry'].includes(w.stage);
    const ok = A.has('workflow.assign') ? w.stage !== 'verified' : w.stage === 'crt' ? A.has('workflow.mail') : work ? w.assigned_to === req.user.id && A.has('workflow.collect') : w.stage === 'ops' && A.has('workflow.verify');
    if (!ok) fail(403, `You can’t change the details while the candidate is “${STAGES[w.stage]}”.`);
    const { f, e } = readFields(req.body?.fields || {});
    if (!Object.keys(e).length) Object.assign(e, (await findDuplicates(c, w.client_code, w.batch_id, f, w.cand_id)).blocks);
    if (Object.keys(e).length) fail(409, 'Check the highlighted fields.', { code: 'fields', fields: e });
    let changed = [];
    const doc = await patchRecord(c, w.cand_id, rec => { const was = typedFields(rec); changed = Object.keys(f).filter(k => String(was[k] || '') !== String(f[k] || '')); Object.assign(rec, recordFields(f)); });
    if (!changed.length) return doc;
    await c.query('UPDATE wf_candidates SET name = ?, mobile = ?, email = ?, emp_code = ?, updated_by = ?, updated_name = ?, updated_at = ? WHERE cand_id = ?', [doc.name, f.contact || null, f.email || null, f.emp || null, req.user.id, req.user.name, nowSql(), w.cand_id]);
    const L = { first: 'first name', last: 'last name', emp: 'employee code', contact: 'mobile', email: 'email', dob: 'date of birth', gender: 'gender', father: 'father’s name', a1: 'address', a2: 'address line 2', a3: 'address line 3', dist: 'district', town: 'town / city', state: 'state', country: 'country', pin: 'pincode', remarks: 'remarks' };
    await event(c, { cand: w.cand_id, action: 'Details updated', note: changed.map(k => L[k] || k).join(', '), user: req.user });
    return doc;
  });
  res.json({ ok: true, record: { k: d.id, d } });
}));

/* CRT → Data Entry */
workflowRouter.post('/workflow/share', needs('workflow.mail'), wrap(async (req, res) => {
  const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).map(String).slice(0, 200); if (!ids.length) fail(400, 'Choose the candidates.');
  await tx(async c => { for (const id of ids) { const w = await lockCand(c, id); if (w.stage !== 'crt') fail(409, `${w.name} is already “${STAGES[w.stage]}”.`);
    await move(c, w, 'tl', { user: req.user, action: 'Shared with Data Entry', note: txt(req.body?.note), set: { shared_by: req.user.id, shared_name: req.user.name, shared_at: nowSql(), return_reason: null, returned_by: null } }); } });
  res.json({ ok: true, n: ids.length });
}));

/* ---------------------------------------------------------------- step 4 · assigning
   items: [{ id, checks, req }] — checks / req fill a candidate that was entered before the client had its checks set up */
workflowRouter.post('/workflow/assign', needs('workflow.assign'), wrap(async (req, res) => {
  const items = (Array.isArray(req.body?.items) ? req.body.items : []).slice(0, 200), note = txt(req.body?.note); if (!items.length) fail(400, 'Choose the candidates.');
  const to = (await staffAccess()).find(u => u.id === +req.body?.to && u.acts.has('workflow.collect')); if (!to) fail(400, 'Choose a Data Entry member.', { field: 'to' });
  await tx(async c => {
    for (const x of items) {
      const w = await lockCand(c, String(x.id));
      if (!['tl', 'docs', 'entry'].includes(w.stage)) fail(409, `${w.name} can’t be assigned: “${STAGES[w.stage]}”.`);
      if (w.assigned_to === to.id) continue;
      const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ?', [w.cand_id]), rec = parse(r.doc); let n = (rec.checks || []).length;
      if (!n && Array.isArray(x.checks) && x.checks.length) { const ck = recordChecks(w.cand_id, x.checks.map(k => ({ ...k, tatd: +k.tatd || 10 })), new Date()); n = ck.length; await patchRecord(c, w.cand_id, d => { d.checks = ck; d.total = n; d.deChecks = ck.map(k => k.form); }); await setRequired(c, w.cand_id, cleanReq(x.req), req.user); }
      if (!n) fail(409, `${w.client_name || w.client_code} has no checks set up, so nothing can be collected for ${w.name}. Assign the client’s checks in User Management → Client Master → Assigned checks first.`, { code: 'nochecks' });
      const was = w.assigned_name, first = w.stage === 'tl';
      await move(c, w, first ? 'docs' : w.stage, { user: req.user, action: was ? 'Reassigned' : 'Assigned to Data Entry', note: [was ? `${was} → ${to.name}` : to.name, note].filter(Boolean).join(' · '), target: to.id === req.user.id ? null : to.id,
        set: { assigned_to: to.id, assigned_name: to.name, assigned_by: req.user.id, assigned_by_name: req.user.name, assigned_at: nowSql(), return_reason: null, returned_by: null }, record: d => { d.de = to.name; } });
      await refreshDocs(c, w, req.user);
    }
  });
  res.json({ ok: true, n: items.length, to: to.name });
}));

/* ---------------------------------------------------------------- step 5 · documents */
workflowRouter.post('/workflow/candidates/:id/contact', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const how = ['Call', 'WhatsApp', 'Email', 'SMS'].includes(req.body?.how) ? req.body.how : 'Call', result = txt(req.body?.result, 80), note = txt(req.body?.note, 1000); if (!result) fail(400, 'Choose what happened.');
  await tx(async c => { const w = await lockCand(c, req.params.id), A = await acts(req); if (!['docs', 'entry'].includes(w.stage) || (w.assigned_to !== req.user.id && !A.has('workflow.assign'))) fail(403, 'This candidate is not with you.');
    await c.query('UPDATE wf_candidates SET contact_count = contact_count + 1, last_contact_at = ?, last_contact = ?, updated_by = ?, updated_name = ?, updated_at = ? WHERE cand_id = ?', [nowSql(), `${how} · ${result}`, req.user.id, req.user.name, nowSql(), w.cand_id]);
    await event(c, { cand: w.cand_id, action: `Candidate contacted (${how})`, note: [result, note].filter(Boolean).join(' · '), user: req.user }); });
  res.json({ ok: true });
}));
workflowRouter.put('/workflow/candidates/:id/documents/:key', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const A = await acts(req), st = req.body?.status, remark = txt(req.body?.remark, 500);
  if (!['Pending', 'Requested', 'Not needed'].includes(st)) fail(400, 'Choose a status. “Received” is set when a file is uploaded.');
  if (st === 'Not needed' && !A.has('workflow.assign')) fail(403, 'Only a Team Lead can mark a document as not needed.');
  if (st === 'Not needed' && remark.length < 3) fail(400, 'Say why the document is not needed.', { field: 'remark' });
  await tx(async c => {
    const w = await lockCand(c, req.params.id);
    if (!['tl', 'docs', 'entry'].includes(w.stage) || (w.assigned_to !== req.user.id && !A.has('workflow.assign'))) fail(403, 'This candidate is not with you.');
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
  if (!/^(image\/(png|jpe?g|webp|bmp|tiff?)|application\/pdf)$/.test(f.mime_type || '')) fail(400, 'Only a PDF or an image can be used as a document.');
  if (f.content.length > 10 * 1048576) fail(413, 'Files can be up to 10 MB.');
  await tx(async c => {
    const cur = await lockCand(c, w.cand_id), [[d]] = await c.query('SELECT doc_name FROM wf_documents WHERE cand_id = ? AND doc_key = ?', [w.cand_id, req.params.key]);
    if (!d) fail(404, 'This document is not on the candidate’s list.');
    await c.query('INSERT INTO documents (cand_id, check_key, file_name, mime_type, size_bytes, content, uploaded_by) VALUES (?,?,?,?,?,?,?)', [w.cand_id, req.params.key, f.file_name, f.mime_type, f.content.length, f.content, req.user.id]);
    await event(c, { cand: w.cand_id, action: 'Document taken from the email', note: `${d.doc_name} · ${f.file_name}`, user: req.user });
    await refreshDocs(c, cur, req.user);
  });
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------- step 6–7 · data entry complete → Operations */
workflowRouter.post('/workflow/candidates/:id/complete', needs('workflow.collect', 'workflow.assign'), wrap(async (req, res) => {
  const A = await acts(req);
  const d = await tx(async c => {
    const w = await lockCand(c, req.params.id);
    if (!['docs', 'entry'].includes(w.stage)) fail(409, `This candidate is “${STAGES[w.stage]}”.`);
    if (w.assigned_to !== req.user.id && !A.has('workflow.assign')) fail(403, `This candidate is assigned to ${w.assigned_name || 'nobody yet'}.`);
    await refreshDocs(c, w, req.user);
    const left = await openItems(c, w), n = left.details.length + left.documents.length + left.checks.length;
    if (n || w.stage !== 'entry') fail(409, 'The candidate can’t go to Operations yet: some documents, details or check forms are still open.', { code: 'incomplete', left });
    const at = nowSql();
    await move(c, w, 'ops', { user: req.user, action: 'Data entry completed · sent to Operations', note: txt(req.body?.note), set: { completed_by: req.user.id, completed_name: req.user.name, completed_at: at, return_reason: null, returned_by: null }, record: x => { x.deStatus = 'Entry Completed'; x.docPct = 100; } });
    const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ?', [w.cand_id]); return parse(r.doc);
  });
  res.json({ ok: true, record: { k: d.id, d } });
}));
workflowRouter.post('/workflow/candidates/:id/verify', needs('workflow.verify'), wrap(async (req, res) => {
  const b = req.body || {}; if (!b.details || !b.documents || !b.checks) fail(400, 'Confirm the details, the documents and the checks first.');
  const d = await tx(async c => {
    const w = await lockCand(c, req.params.id); if (w.stage !== 'ops') fail(409, `This candidate is “${STAGES[w.stage]}”.`);
    if (w.completed_by === req.user.id && !(await acts(req)).has('roles.manage')) fail(403, 'You completed the data entry of this candidate. Someone else in Operations must verify it.');
    const left = await openItems(c, w); if (left.details.length + left.documents.length + left.checks.length) fail(409, 'Something was removed after data entry. Return the candidate to Data Entry.', { code: 'incomplete', left });
    await move(c, w, 'verified', { user: req.user, action: 'Verified by Operations', note: [`Details, documents and checks confirmed`, txt(b.remarks)].filter(Boolean).join(' · '), set: { verified_by: req.user.id, verified_name: req.user.name, verified_at: nowSql(), verify_remarks: txt(b.remarks) || null } });
    const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ?', [w.cand_id]); return parse(r.doc);
  });
  res.json({ ok: true, record: { k: d.id, d } });
}));
/* Team Lead → CRT, or Operations → the Data Entry member who did it */
workflowRouter.post('/workflow/candidates/:id/return', needs('workflow.assign', 'workflow.verify'), wrap(async (req, res) => {
  const A = await acts(req), why = txt(req.body?.reason, 2000); if (why.length < 3) fail(400, 'Say what must be corrected.', { field: 'reason' });
  await tx(async c => {
    const w = await lockCand(c, req.params.id), set = { return_reason: why, returned_by: req.user.name };
    if (w.stage === 'tl' && A.has('workflow.assign')) await move(c, w, 'crt', { user: req.user, action: 'Returned to CRT', note: why, target: w.shared_by, set });
    else if (w.stage === 'ops' && A.has('workflow.verify')) { await move(c, w, 'entry', { user: req.user, action: 'Returned to Data Entry', note: why, target: w.assigned_to, set: { ...set, completed_by: null, completed_name: null, completed_at: null }, record: d => { d.deStatus = 'Entry Pending'; } }); await refreshDocs(c, w, req.user); }
    else fail(409, `A candidate who is “${STAGES[w.stage]}” can’t be returned from here.`);
  });
  res.json({ ok: true });
}));
