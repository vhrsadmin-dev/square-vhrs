/* Candidate invite: the client uploads names and email addresses, every candidate gets an own link and fills in the details without signing in.
     GET  /u/:token                           the page (the same address as the document upload links; routes/uploadlinks.js picks this page for an invitation)
     GET  /api/public/invite/:token           what is asked for, and what was typed so far
     PUT  /api/public/invite/:token           save the draft (after every step)
     POST /api/public/invite/:token/submit    review and submit → the candidate record, a notice to the client and to CRT
   The documents use the upload link's own addresses (/api/public/upload/:token/files). What was typed is kept in cand_invites.data and, after submitting,
   on the candidate record as `self`; Data Entry finds it filled into the check forms. */
import { Router } from 'express';
import { pool, tx } from './db.js';
import { parse, nowSql, fail, event, lockCand, patchRecord, readFields, recordFields, refreshDocs, typedFields } from './workflow.js';
import { createLink, linkOf, closed, wanted, linkUrl, ensureUploadTables } from './routes/uploadlinks.js';
import { notice, sendForClient, onKick, kick } from './notices.js';

const s = (v, n = 200) => String(v ?? '').trim().slice(0, n);
export const invitePublicRouter = Router();

/* ---------- sending ---------- */
const mailText = (w, url, again) => `Dear ${String(w.name).split(' ')[0]},\n\n${again ? 'This is a reminder: ' : ''}${w.client_name || 'Your employer'} has asked us to do your background verification. Please open your personal link and fill in your details:\n\n${url}\n\nYou need about 10 minutes, and photos or PDFs of your documents. You can stop at any time and go on later with the same link.\n\nThe link is only for you. Please don't forward it.\n\nRegards,\nVoltech HR Services, BGV team`;
export async function sendInvites() {
  const [L] = await pool.query("SELECT i.*, l.url_enc, w.name, w.email, w.client_name, w.stage FROM cand_invites i JOIN wf_candidates w ON w.cand_id = i.cand_id LEFT JOIN upload_links l ON l.id = i.link_id WHERE i.mail_state = 'wait' ORDER BY i.created_at LIMIT 300");
  for (const i of L) {
    const url = linkUrl(i), r = i.submitted_at ? { ok: true } : !url ? { ok: false, error: 'The link could not be read. Send the invitation again.' } : await sendForClient(i.client_code, { to: i.email, subject: `Background verification${i.client_name ? ` for ${i.client_name}` : ''}: please fill in your details`, text: mailText(i, url, i.sent_n > 0), context: `invite:${i.cand_id}` });
    if (r.ok) { await pool.query("UPDATE cand_invites SET mail_state = 'sent', mail_error = NULL, sent_at = UTC_TIMESTAMP(), sent_n = sent_n + 1 WHERE cand_id = ?", [i.cand_id]); await pool.query('UPDATE upload_links SET sent_to = ?, sent_at = UTC_TIMESTAMP() WHERE id = ?', [i.email, i.link_id]); await event(pool, { cand: i.cand_id, action: 'Invitation sent to the candidate', note: i.email, act: '-', by: 'Square' }); }
    else await pool.query("UPDATE cand_invites SET mail_state = 'failed', mail_error = ? WHERE cand_id = ?", [s(r.error, 500), i.cand_id]);
  }
}
onKick(sendInvites);
/** a (new) link for a candidate and the email; req.user: who invites */
export async function invite(req, w) {
  await ensureUploadTables(); const [docs] = await pool.query("SELECT doc_key, doc_name, checks FROM wf_documents WHERE cand_id = ? AND status <> 'Not needed'", [w.cand_id]);
  const { id } = await createLink(req, { cand: w.cand_id, name: w.name, client: w.client_code, clientName: w.client_name, days: 30, docs: docs.map(d => ({ key: d.doc_key, doc: d.doc_name, checks: String(d.checks || '').split(', ').filter(Boolean) })) });
  await pool.query("INSERT INTO cand_invites (cand_id, link_id, client_code, by_user, by_name, created_at) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE link_id = VALUES(link_id), mail_state = 'wait', mail_error = NULL", [w.cand_id, id, w.client_code, req.user.id, req.user.name, nowSql()]);
  kick();
}
export async function resend(req, w) {
  const [[i]] = await pool.query('SELECT * FROM cand_invites WHERE cand_id = ?', [w.cand_id]); if (!i) fail(404, 'This candidate was not invited.'); if (i.submitted_at) fail(409, 'This candidate has already submitted the details.'); if (['done', 'stop', 'verify', 'qc'].includes(w.stage)) fail(409, 'This case is not waiting for the candidate any more.');
  await invite(req, w);
}

/* ---------- the candidate ---------- */
const EDU = ['level', 'course', 'institution', 'university', 'reg', 'from', 'to', 'yop', 'mode'], EMP = ['employer', 'code', 'designation', 'from', 'to', 'type', 'salary', 'manager', 'managerRole', 'hrEmail', 'hrPhone', 'reason', 'current'];
const list = (L, keys, max) => (Array.isArray(L) ? L : []).slice(0, max).map(x => Object.fromEntries(keys.map(k => [k, typeof x?.[k] === 'boolean' ? x[k] : s(x?.[k])]))).filter(x => keys.some(k => x[k]));
const PF = ['first', 'last', 'contact', 'email', 'dob', 'gender', 'father'], AF = ['a1', 'a2', 'a3', 'dist', 'town', 'state', 'country', 'pin'];
const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, s(o?.[k])]));
const clean = b => ({ personal: pick(b?.personal, PF), education: list(b?.education, EDU, 8), noEducation: !!b?.noEducation, employment: list(b?.employment, EMP, 8), fresher: !!b?.fresher, address: pick(b?.address, AF), permanent: pick(b?.permanent, AF), same: b?.same !== false, step: Math.min(5, Math.max(0, +b?.step || 0)) });
async function open(req, res) {
  const l = await linkOf(req, res); if (!l) return null;
  const [[i]] = await pool.query('SELECT * FROM cand_invites WHERE link_id = ?', [l.id]); if (!i) { res.status(404).json({ error: 'This link is not valid.' }); return null; }
  if (!i.submitted_at && await closed(l)) { res.status(410).json({ error: 'Your verification has already started. Contact Voltech if something must be changed.' }); return null; }
  return { l, i };
}
const wrap = f => async (req, res, next) => { try { await f(req, res); } catch (e) { if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
const asks = checks => { const x = (checks || []).map(k => String(k.form || k.code || '')); return { education: x.some(k => /^educ/.test(k)), employment: x.filter(k => /^employment/.test(k)).length }; };

invitePublicRouter.get('/public/invite/:token', wrap(async (req, res) => {
  const x = await open(req, res); if (!x) return; const { l, i } = x;
  if (!l.opened_at) await pool.query('UPDATE upload_links SET opened_at = UTC_TIMESTAMP() WHERE id = ?', [l.id]);
  const [[r]] = await pool.query('SELECT doc FROM candidates WHERE rec_key = ?', [i.cand_id]), d = parse(r?.doc) || {}, f = typedFields(d);
  res.set('Cache-Control', 'no-store');
  res.json({ name: String(l.cand_name || '').split(' ')[0] || 'there', client: l.client_name || '', caseId: i.cand_id, submittedAt: i.submitted_at, asks: asks(d.checks), data: parse(i.data) || { ...clean({}), personal: pick(f, PF), address: { ...pick({}, AF), country: 'India' }, permanent: { ...pick({}, AF), country: 'India' } } });
}));
invitePublicRouter.put('/public/invite/:token', wrap(async (req, res) => {
  const x = await open(req, res); if (!x) return; if (x.i.submitted_at) fail(409, 'You have already submitted your details.');
  await pool.query('UPDATE cand_invites SET data = ?, saved_at = UTC_TIMESTAMP() WHERE cand_id = ?', [JSON.stringify(clean(req.body)), x.i.cand_id]); res.json({ ok: true });
}));
invitePublicRouter.post('/public/invite/:token/submit', wrap(async (req, res) => {
  const x = await open(req, res); if (!x) return; if (x.i.submitted_at) fail(409, 'You have already submitted your details.');
  const D = clean(req.body), errs = {}; if (D.same) D.permanent = { ...D.address };
  const { f, e } = readFields({ ...D.personal, ...D.address }, true); if (!f.email) e.email ||= 'Enter your email address'; if (!f.father) e.father ||= 'Enter your father’s name';
  for (const [k, m] of Object.entries(e)) errs[AF.includes(k) ? `address.${k}` : `personal.${k}`] = m;
  if (!D.same) for (const [k, m] of [['a1', 'Enter the address'], ['town', 'Enter the town / city'], ['state', 'Enter the state'], ['pin', 'Enter the pincode']]) if (!D.permanent[k]) errs[`permanent.${k}`] = m;
  const [[r]] = await pool.query('SELECT doc FROM candidates WHERE rec_key = ?', [x.i.cand_id]), A = asks((parse(r?.doc) || {}).checks);
  if (!D.education.length && !D.noEducation) errs['education.0.institution'] = 'Add your highest education'; if (!D.employment.length && !D.fresher) errs['employment.0.employer'] = 'Add your employer, or tick that you have not worked before';
  D.education.forEach((y, n) => { for (const [k, m] of [['course', 'Enter the course'], ['institution', 'Enter the school or college'], ['yop', 'Enter the year of passing']]) if (!y[k]) errs[`education.${n}.${k}`] = m; });
  D.employment.forEach((y, n) => { for (const [k, m] of [['employer', 'Enter the company'], ['designation', 'Enter your designation'], ['from', 'Enter the joining date']]) if (!y[k]) errs[`employment.${n}.${k}`] = m; if (!y.to && !y.current) errs[`employment.${n}.to`] = 'Enter the last working day, or tick “I work here now”'; });
  if (Object.keys(errs).length) fail(409, 'Some details are missing or not correct. They are marked.', { fields: errs });
  const { state } = await wanted(x.l), miss = state ? state.miss : []; if (miss.length && !req.body?.without) fail(409, `These documents are still missing: ${miss.join(', ')}.`, { missing: miss });
  await tx(async c => {
    const w = await lockCand(c, x.i.cand_id), [[n]] = await c.query("SELECT COUNT(*) n FROM documents WHERE cand_id = ? AND check_key LIKE 'doc:%'", [w.cand_id]), name = [f.first, f.last].filter(Boolean).join(' '), at = nowSql(), now = f.contact !== (w.mobile || '') || name !== w.name;
    await patchRecord(c, w.cand_id, d => { const keep = { emp: d.empCode || '', remarks: d.remarks || '' }; Object.assign(d, recordFields({ ...f, emp: keep.emp, remarks: keep.remarks })); d.self = { education: D.education, employment: D.employment, fresher: D.fresher, permanent: D.permanent, at }; });
    await c.query('UPDATE wf_candidates SET name = ?, mobile = ?, email = ?, docs_available = IF(stage = \'crt\' AND ? > 0, 1, docs_available), updated_at = ?, updated_name = ? WHERE cand_id = ?', [name, f.contact || null, f.email, +n.n, at, 'Candidate', w.cand_id]);
    await c.query('UPDATE cand_invites SET data = ?, submitted_at = ?, saved_at = ? WHERE cand_id = ?', [JSON.stringify(D), at, at, w.cand_id]); await c.query('UPDATE upload_links SET submitted_at = ? WHERE id = ?', [at, x.l.id]);
    w.name = name; if (w.stage === 'crt' && +n.n) w.docs_available = 1; await refreshDocs(c, w, null);
    const who = ['docs', 'entry'].includes(w.stage) ? w.assigned_to : null;
    await event(c, { cand: w.cand_id, action: 'Candidate submitted the details', note: `${name} · ${w.client_name || w.client_code} · ${+n.n} document${+n.n === 1 ? '' : 's'}${miss.length ? ` · missing: ${miss.join(', ')}` : ''}${now ? ' · name or mobile changed by the candidate' : ''}`, target: who, act: who ? '-' : ['tl', 'collected'].includes(w.stage) ? 'workflow.assign' : 'workflow.mail', by: 'Candidate (invite link)' });
    await notice(c, { client: w.client_code, cand: w.cand_id, title: 'Candidate submitted the details', body: miss.length ? `Documents still missing: ${miss.join(', ')}` : 'All details and documents are in.', page: 'portal-track' });
  });
  res.json({ ok: true });
}));

/** is this token an invitation? then the invite page is shown instead of the upload page */
export async function isInvite(hash) { const [[x]] = await pool.query('SELECT i.cand_id FROM upload_links l JOIN cand_invites i ON i.link_id = l.id WHERE l.token_hash = ?', [hash]).catch(() => [[]]); return !!x; }
