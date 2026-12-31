/* Our side of the client login: requests of clients (re-initiation, stop check), invitations, invoices and payments, limits, activity log. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { needs } from '../rbac.js';
import { fail, event, lockCand, nowSql } from '../workflow.js';
import { stopCase, resumeCase, askReinit, startReinit, inviteState } from '../caseflow.js';
import { notice } from '../notices.js';
import { resend } from '../invites.js';

export const clientDeskRouter = Router();
const txt = (v, n = 1000) => String(v ?? '').trim().slice(0, n);
const wrap = f => async (req, res, next) => { try { res.set('Cache-Control', 'no-store'); await f(req, res); } catch (e) { if (e.code === 'ER_DUP_ENTRY') res.status(409).json({ error: 'This invoice number is already used.', field: 'no' }); else if (e.status) res.status(e.status).json({ error: e.message, ...(e.extra || {}) }); else next(e); } };
const CRT = needs('workflow.mail');

/* ---------------------------------------------------------------- requests of clients */
clientDeskRouter.get('/requests', CRT, wrap(async (req, res) => {
  const [R] = await pool.query("SELECT r.*, w.name, w.client_name, w.stage FROM wf_reinits r JOIN wf_candidates w ON w.cand_id = r.cand_id ORDER BY FIELD(r.status, 'pending', 'progress', 'done', 'declined'), r.id DESC LIMIT 1000");
  const [S] = await pool.query("SELECT cand_id, name, client_name, stage, stop_ask, stop_reason, stop_by, stop_at FROM wf_candidates WHERE stage = 'stop' OR (stop_ask IS NOT NULL AND stage <> 'done') ORDER BY stage = 'stop', updated_at DESC LIMIT 1000");
  const [K] = R.length ? await pool.query('SELECT id, cand_id, label, result FROM wf_checks WHERE cand_id IN (?) ORDER BY id', [R.map(r => r.cand_id)]) : [[]];
  res.json({ reinits: R.map(r => ({ id: r.id, cand: r.cand_id, name: r.name, clientName: r.client_name, reason: r.reason, status: r.status, by: r.asked_name, at: r.asked_at, startedBy: r.started_name, startedAt: r.started_at, checks: r.checks, doneAt: r.done_at, result: r.result, note: r.note, all: K.filter(k => k.cand_id === r.cand_id) })),
    stops: S.map(s => ({ cand: s.cand_id, name: s.name, clientName: s.client_name, stopped: s.stage === 'stop', reason: s.stop_reason, by: s.stop_by, at: s.stop_at || s.stop_ask })) });
}));
clientDeskRouter.post('/requests/reinit/:id/:op', CRT, wrap(async (req, res) => {
  const { op } = req.params, note = txt(req.body?.note); if (!['start', 'decline'].includes(op)) fail(404, 'Not found.');
  await tx(async c => {
    const [[x]] = await c.query('SELECT cand_id FROM wf_reinits WHERE id = ?', [+req.params.id]); if (!x) fail(404, 'Not found.'); const w = await lockCand(c, x.cand_id), [[R]] = await c.query('SELECT * FROM wf_reinits WHERE id = ? FOR UPDATE', [+req.params.id]);
    if (op === 'start') return startReinit(c, w, R, { user: req.user, checks: (Array.isArray(req.body?.checks) ? req.body.checks : []).map(String), note });
    if (R.status !== 'pending') fail(409, 'This re-initiation was already handled.'); if (note.length < 3) fail(400, 'Write the reason for the client.', { field: 'note' });
    await c.query("UPDATE wf_reinits SET status = 'declined', note = ?, started_name = ?, started_at = ? WHERE id = ?", [note, req.user.name, nowSql(), R.id]); await event(c, { cand: w.cand_id, action: 'Re-initiation declined', note, user: req.user }); await notice(c, { client: w.client_code, cand: w.cand_id, title: 'Re-initiation declined', body: note, page: 'portal' });
  });
  res.json({ ok: true });
}));
/* on the case itself: stop · keep (decline the client's stop request) · resume · reinitiate */
clientDeskRouter.post('/requests/cases/:id/:op', CRT, wrap(async (req, res) => {
  const { op } = req.params, reason = txt(req.body?.reason || req.body?.note);
  await tx(async c => {
    const w = await lockCand(c, req.params.id);
    if (op === 'stop') { const why = reason || w.stop_reason || ''; if (why.length < 3) fail(400, 'Write the reason.', { field: 'reason' }); await stopCase(c, w, { user: req.user, reason: why }); }
    else if (op === 'keep') { if (!w.stop_ask) fail(409, 'The client did not ask to stop this case.'); if (reason.length < 3) fail(400, 'Write the reason for the client.', { field: 'reason' }); await c.query('UPDATE wf_candidates SET stop_ask = NULL, stop_reason = NULL, stop_by = NULL, updated_at = ? WHERE cand_id = ?', [nowSql(), w.cand_id]); await event(c, { cand: w.cand_id, action: 'Stop request declined', note: reason, user: req.user }); await notice(c, { client: w.client_code, cand: w.cand_id, title: 'The case goes on', body: reason, page: 'portal' }); }
    else if (op === 'resume') await resumeCase(c, w, { user: req.user });
    else if (op === 'reinitiate') { if (reason.length < 3) fail(400, 'Write the reason.', { field: 'reason' }); const id = await askReinit(c, w, { user: req.user, reason }), [[R]] = await c.query('SELECT * FROM wf_reinits WHERE id = ?', [id]); await startReinit(c, w, R, { user: req.user, checks: (Array.isArray(req.body?.checks) ? req.body.checks : []).map(String) }); }
    else fail(404, 'Not found.');
  });
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------- invitations */
clientDeskRouter.get('/requests/invites', CRT, wrap(async (req, res) => {
  const [L] = await pool.query("SELECT i.*, l.opened_at, w.name, w.email, w.client_name, w.stage FROM cand_invites i JOIN wf_candidates w ON w.cand_id = i.cand_id LEFT JOIN upload_links l ON l.id = i.link_id ORDER BY i.created_at DESC LIMIT 3000");
  res.json({ rows: L.map(i => ({ cand: i.cand_id, name: i.name, email: i.email, clientName: i.client_name, stage: i.stage, by: i.by_name, at: i.created_at, sentAt: i.sent_at, submittedAt: i.submitted_at, state: inviteState(i), error: i.mail_state === 'failed' && !i.submitted_at ? i.mail_error : '' })) });
}));
clientDeskRouter.post('/requests/invites/:id/resend', CRT, wrap(async (req, res) => { const [[w]] = await pool.query('SELECT * FROM wf_candidates WHERE cand_id = ?', [req.params.id]); if (!w) fail(404, 'Case not found.'); await resend(req, w); res.json({ ok: true }); }));

/* ---------------------------------------------------------------- invoices */
const INV = needs('invoices.manage'), money = (v, f, label, zero = true) => { const n = Math.round(Number(String(v ?? '').replace(/[₹,\s]/g, '')) * 100) / 100; if (!Number.isFinite(n) || n < 0 || (!zero && !n) || n > 999999999) fail(400, `Enter the ${label}.`, { field: f }); return n; };
const date = (v, f, label) => { const s = txt(v, 10), d = new Date(`${s}T00:00:00Z`); if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(+d)) fail(400, `Enter the ${label}.`, { field: f }); return s; };
const TYPES = { pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }, FILE = 14 * 1048576;
const day = v => (v instanceof Date ? v.toISOString() : String(v || '')).slice(0, 10) || null;
export const invoiceRow = (i, staff) => ({ id: i.id, no: i.no, year: i.year, month: i.month, date: day(i.date), amount: +i.amount, gst: +i.gst, total: +i.total, status: i.status, received: +i.received, receivedOn: day(i.received_on), balance: Math.max(0, Math.round((i.total - i.received) * 100) / 100), hasInvoice: /invoice/.test(i.files || ''), hasAnnexure: /annexure/.test(i.files || ''), ...(staff ? { client: i.client_code, clientName: i.client_name, reference: i.reference, note: i.note, by: i.created_name, payBy: i.pay_name, payAt: i.pay_at } : {}) });
export async function sendInvoiceFile(res, id, kind, dl) {
  if (!['invoice', 'annexure'].includes(kind)) fail(404, 'Not found.'); const [[f]] = await pool.query('SELECT name, type, content FROM client_invoice_files WHERE invoice_id = ? AND kind = ?', [id, kind]); if (!f) fail(404, kind === 'invoice' ? 'The invoice file is not uploaded yet.' : 'This invoice has no annexure.');
  res.set({ 'Content-Type': f.type, 'Content-Disposition': `${dl || f.type !== TYPES.pdf ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }); res.send(f.content);
}
async function saveFiles(c, id, b) {
  for (const kind of ['invoice', 'annexure']) { const f = b[`${kind}File`]; if (f === null && kind === 'annexure') { await c.query('DELETE FROM client_invoice_files WHERE invoice_id = ? AND kind = ?', [id, kind]); continue; } if (!f || !f.data) continue;
    const ext = (/\.(\w+)$/.exec(f.name || '') || [])[1]?.toLowerCase(), buf = Buffer.from(String(f.data).replace(/^data:[^,]*,/, ''), 'base64'), sig = buf.subarray(0, 4).toString('hex'), ok = { pdf: '25504446', xlsx: '504b0304', docx: '504b0304', xls: 'd0cf11e0' }[ext] === sig;
    if (!ok || (kind === 'invoice' && ext !== 'pdf')) fail(400, kind === 'invoice' ? 'The invoice must be a PDF.' : 'The annexure must be a PDF, Excel or Word file.', { field: `${kind}File` }); if (buf.length > FILE) fail(413, 'The file can be up to 14 MB.', { field: `${kind}File` });
    await c.query('REPLACE INTO client_invoice_files (invoice_id, kind, name, type, content) VALUES (?,?,?,?,?)', [id, kind, txt(f.name, 255), TYPES[ext], buf]); }
}
const readInvoice = b => { const no = txt(b.no, 60), year = +b.year, month = +b.month; if (!no) fail(400, 'Enter the invoice number.', { field: 'no' }); if (!(month >= 1 && month <= 12)) fail(400, 'Choose the month.', { field: 'month' }); if (!(year >= 2000 && year <= 2100)) fail(400, 'Enter the year.', { field: 'year' });
  const amount = money(b.amount, 'amount', 'invoice amount', false), gst = money(b.gst, 'gst', 'GST amount'); return { no, year, month, date: date(b.date, 'date', 'invoice date'), amount, gst, total: Math.round((amount + gst) * 100) / 100, note: txt(b.note) || null }; };
clientDeskRouter.get('/invoices', INV, wrap(async (req, res) => {
  const [R] = await pool.query('SELECT i.*, (SELECT GROUP_CONCAT(kind) FROM client_invoice_files f WHERE f.invoice_id = i.id) files FROM client_invoices i ORDER BY i.year DESC, i.month DESC, i.id DESC LIMIT 5000'), [C] = await pool.query('SELECT code, name, status FROM client_master ORDER BY name');
  res.json({ rows: R.map(i => invoiceRow(i, true)), clients: C });
}));
clientDeskRouter.post('/invoices', INV, wrap(async (req, res) => {
  const b = req.body || {}, v = readInvoice(b), [[cl]] = await pool.query('SELECT code, name FROM client_master WHERE code = ?', [txt(b.client, 60)]); if (!cl) fail(400, 'Choose the client.', { field: 'client' }); if (!b.invoiceFile || !b.invoiceFile.data) fail(400, 'Upload the invoice as a PDF.', { field: 'invoiceFile' });
  const id = await tx(async c => { const [r] = await c.query('INSERT INTO client_invoices SET ?', [{ ...v, client_code: cl.code, client_name: cl.name, created_name: req.user.name, created_at: nowSql(), updated_at: nowSql() }]); await saveFiles(c, r.insertId, b); await notice(c, { client: cl.code, title: `New invoice ${v.no}`, body: `Amount payable: Rs. ${v.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, page: 'portal-invoices', admin: true }); return r.insertId; });
  res.json({ ok: true, id });
}));
clientDeskRouter.put('/invoices/:id', INV, wrap(async (req, res) => {
  const b = req.body || {}, v = readInvoice(b); await tx(async c => { const [[i]] = await c.query('SELECT * FROM client_invoices WHERE id = ? FOR UPDATE', [+req.params.id]); if (!i) fail(404, 'The invoice was not found.'); if (i.status === 'Paid' && +i.total !== v.total) fail(409, 'This invoice is paid. Set the payment to Pending first to change the amounts.', { field: 'amount' }); await c.query('UPDATE client_invoices SET ? WHERE id = ?', [{ ...v, updated_at: nowSql() }, i.id]); await saveFiles(c, i.id, b); }); res.json({ ok: true });
}));
/* { paid, date, received, reference }: the status the client sees */
clientDeskRouter.put('/invoices/:id/payment', INV, wrap(async (req, res) => {
  const b = req.body || {}, paid = b.paid === true, received = money(b.received || 0, 'received', 'amount received'), on = paid || received ? date(b.date, 'date', 'date of the payment') : null, reference = txt(b.reference, 190) || null; if (paid && !received) fail(400, 'Enter the amount received.', { field: 'received' });
  if (on && on > new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10)) fail(400, 'The date of the payment is in the future.', { field: 'date' });
  await tx(async c => { const [[i]] = await c.query('SELECT * FROM client_invoices WHERE id = ? FOR UPDATE', [+req.params.id]); if (!i) fail(404, 'The invoice was not found.'); if (received > +i.total) fail(400, 'The amount received is higher than the invoice.', { field: 'received' });
    await c.query('UPDATE client_invoices SET status = ?, received = ?, received_on = ?, reference = ?, pay_name = ?, pay_at = ?, updated_at = ? WHERE id = ?', [paid ? 'Paid' : 'Pending', received, on, reference, req.user.name, nowSql(), nowSql(), i.id]);
    if (paid && i.status !== 'Paid') await notice(c, { client: i.client_code, title: `Payment received: invoice ${i.no}`, body: `Rs. ${received.toLocaleString('en-IN', { minimumFractionDigits: 2 })} received. Thank you.`, page: 'portal-invoices', admin: true }); });
  res.json({ ok: true });
}));
clientDeskRouter.delete('/invoices/:id', INV, wrap(async (req, res) => {
  await tx(async c => { const [[i]] = await c.query('SELECT * FROM client_invoices WHERE id = ? FOR UPDATE', [+req.params.id]); if (!i) return; if (i.status === 'Paid' || +i.received) fail(409, 'An invoice with a payment can’t be deleted.'); await c.query('DELETE FROM client_invoice_files WHERE invoice_id = ?', [i.id]); await c.query('DELETE FROM client_invoices WHERE id = ?', [i.id]); }); res.json({ ok: true });
}));
clientDeskRouter.get('/invoices/cases', INV, wrap(async (req, res) => {      // completed cases of a month, for the annexure
  const y = +req.query.year, m = +req.query.month; if (!(m >= 1 && m <= 12) || !(y >= 2000)) fail(400, 'Choose the month and year.'); const tz = 330 * 60e3, at = d => new Date(+d - tz).toISOString().slice(0, 19).replace('T', ' ');
  const [R] = await pool.query("SELECT cand_id id, name, emp_code emp, created_at receivedAt, qc_at completedAt, result, days, (SELECT GROUP_CONCAT(label ORDER BY id SEPARATOR ', ') FROM wf_checks k WHERE k.cand_id = w.cand_id) checks FROM wf_candidates w WHERE client_code = ? AND stage = 'done' AND qc_at >= ? AND qc_at < ? ORDER BY qc_at", [txt(req.query.client, 60), at(new Date(Date.UTC(y, m - 1, 1))), at(new Date(Date.UTC(y, m, 1)))]); res.json({ rows: R });
}));
clientDeskRouter.get('/invoices/:id/:kind', INV, wrap(async (req, res) => { await sendInvoiceFile(res, +req.params.id, req.params.kind, !!req.query.dl); }));

/* ---------------------------------------------------------------- settings of a client's login · activity log */
const LOGIN = needs('clients.manage', 'users.manage');
clientDeskRouter.get('/client-portal-settings/:code', LOGIN, wrap(async (req, res) => { const [[s]] = await pool.query('SELECT month_limit, portal_mail FROM wf_client_settings WHERE client_code = ?', [req.params.code]); res.json({ limit: s ? s.month_limit : null, mail: s ? !!s.portal_mail : true }); }));
clientDeskRouter.put('/client-portal-settings/:code', LOGIN, wrap(async (req, res) => {
  const v = String(req.body?.limit ?? '').trim(), n = v === '' ? null : +v; if (n !== null && (!Number.isInteger(n) || n < 1 || n > 100000)) fail(400, 'Enter a number from 1 to 100000, or leave it empty.', { field: 'limit' }); const [[c]] = await pool.query('SELECT code FROM client_master WHERE code = ?', [req.params.code]); if (!c) fail(404, 'The client was not found.');
  await pool.query('INSERT INTO wf_client_settings (client_code, month_limit, portal_mail, updated_name, updated_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE month_limit = VALUES(month_limit), portal_mail = VALUES(portal_mail), updated_name = VALUES(updated_name), updated_at = VALUES(updated_at)', [c.code, n, req.body?.mail === false ? 0 : 1, req.user.name, nowSql()]); res.json({ ok: true });
}));
clientDeskRouter.get('/activity', needs('users.manage', 'mails.oversee'), wrap(async (req, res) => {
  const q = txt(req.query.q, 100), w = [], p = [], d = x => (/^\d{4}-\d{2}-\d{2}$/.test(x || '') ? new Date(`${x}T00:00:00+05:30`) : null), a = d(req.query.from), b = d(req.query.to), sql = x => x.toISOString().slice(0, 19).replace('T', ' ');
  if (q) { const l = `%${q.replace(/[\\%_]/g, '\\$&')}%`; w.push('(user_name LIKE ? OR action LIKE ? OR detail LIKE ? OR client_code LIKE ?)'); p.push(l, l, l, l); } if (a) { w.push('at >= ?'); p.push(sql(a)); } if (b) { w.push('at < ?'); p.push(sql(new Date(+b + 864e5))); }
  if (req.query.who === 'client') w.push('client_code IS NOT NULL'); if (req.query.who === 'staff') w.push('client_code IS NULL');
  const [R] = await pool.query(`SELECT id, at, user_name name, role_id role, client_code client, action, detail, ip FROM activity_log ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY id DESC LIMIT 3000`, p); res.json({ rows: R });
}));
