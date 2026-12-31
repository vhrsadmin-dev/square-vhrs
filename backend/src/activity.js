/* Activity log: who did what, for staff and client accounts. One row per change, sign-in and download; reading a page is not logged.
   Shown in User Management → Activity Log, and to a Client Admin for the accounts of the own organisation. Passwords and file contents are never written. */
import { pool } from './db.js';

const s = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
/* [method, address, what it is]. $1 … = parts of the address. A row that starts with '-' is not logged */
const MAP = [
  ['POST', /^\/auth\/login$/, 'Signed in'], ['POST', /^\/auth\/logout$/, 'Signed out'], ['POST', /^\/auth\/change-password$/, 'Changed the own password'],
  ['PUT', /^\/portal\/zips\/\d+\/parts/, '-'], ['POST', /^\/portal\/notices\/read$/, '-'], ['*', /^\/documents\/\d+\/ocr/, '-'], ['*', /^\/(zoho|mailbox|cliq)\/.*(read|seen|sync|presence|typing|draft)/, '-'],
  ['POST', /^\/portal\/cases$/, 'Added a case', b => [b.fields?.first, b.fields?.last].filter(Boolean).join(' ')], ['POST', /^\/portal\/cases\/bulk$/, 'Uploaded cases', b => `${(b.rows || []).length} candidates`],
  ['POST', /^\/portal\/cases\/([^/]+)\/files$/, 'Uploaded a document for $1', b => b.name], ['POST', /^\/portal\/cases\/([^/]+)\/stop$/, 'Asked to stop $1', b => b.reason], ['POST', /^\/portal\/cases\/([^/]+)\/reinitiate$/, 'Asked to re-initiate $1', b => b.reason],
  ['POST', /^\/portal\/zips$/, 'Uploaded a ZIP file', b => b.name], ['POST', /^\/portal\/zips\/\d+\/finish$/, '-'], ['POST', /^\/portal\/invites$/, 'Invited candidates', b => `${(b.rows || []).length} candidates`], ['POST', /^\/portal\/invites\/([^/]+)\/resend$/, 'Sent the invitation of $1 again'],
  ['POST', /^\/portal\/queries\/(\d+)\/answer$/, 'Answered insufficiency $1', b => b.text], ['GET', /^\/portal\/reports\/(\d+)\/file$/, 'Opened report $1'], ['GET', /^\/portal\/invoices\/(\d+)\/(invoice|annexure)$/, 'Opened the $2 of invoice $1'],
  ['POST', /^\/invoices$/, 'Added an invoice', b => b.no], ['PUT', /^\/invoices\/(\d+)$/, 'Changed invoice $1', b => b.no], ['PUT', /^\/invoices\/(\d+)\/payment$/, 'Updated the payment of invoice $1', b => `${b.paid ? 'Paid' : 'Pending'}${b.received ? `, received ${b.received}` : ''}${b.reference ? `, ${b.reference}` : ''}`], ['DELETE', /^\/invoices\/(\d+)$/, 'Deleted invoice $1'], ['GET', /^\/invoices\/(\d+)\/(invoice|annexure)$/, 'Opened the $2 of invoice $1'],
  ['POST', /^\/requests\/reinit\/(\d+)\/(\w+)$/, 'Re-initiation $1: $2', b => b.note], ['POST', /^\/requests\/cases\/([^/]+)\/(\w+)$/, '$2 case $1', b => b.reason || b.note], ['POST', /^\/requests\/invites\/([^/]+)\/resend$/, 'Sent the invitation of $1 again'],
  ['POST', /^\/cases\/queries$/, 'Raised an insufficiency or suggestion', b => b.text], ['POST', /^\/cases\/queries\/(\d+)\/(\w+)$/, 'Insufficiency $1: $2', b => b.note], ['POST', /^\/cases\/queries-mail$|^\/cases\/queries\/mail$/, 'Emailed insufficiencies to a client'],
  ['POST', /^\/cases\/checks\/assign$/, 'Assigned checks', b => `${(b.ids || []).length} checks`], ['POST', /^\/cases\/checks\/([^/]+)\/close$/, 'Completed check $1', b => b.result], ['*', /^\/cases\/checks\/([^/]+)\/(\w+)/, 'Check $1: $2'],
  ['POST', /^\/cases\/qc\/([^/]+)\/(\w+)$/, 'QC of $1: $2'], ['POST', /^\/cases\/reports\/send$/, 'Emailed reports to a client', b => b.to], ['GET', /^\/cases\/reports\/(\d+)\/file$/, 'Opened report $1'], ['GET', /^\/cases\/reports-zip$/, 'Downloaded reports'],
  ['POST', /^\/workflow\/candidates$/, 'Added a candidate', b => [b.fields?.first, b.fields?.last].filter(Boolean).join(' ')], ['POST', /^\/workflow\/assign$/, 'Assigned candidates', b => (b.items || []).map(x => x.id).join(', ')], ['POST', /^\/workflow\/share$/, 'Shared candidates with Data Entry', b => (b.items || b.ids || []).map(x => x.id || x).join(', ')],
  ['POST', /^\/workflow\/client-zips\/assign$/, 'Assigned ZIP files', b => (b.ids || []).join(', ')], ['GET', /^\/workflow\/client-zips\/(\d+)\/download$/, 'Downloaded ZIP file $1'], ['*', /^\/workflow\/client-zips\/(\d+)\/([\w-]+)/, 'ZIP file $1: $2'], ['*', /^\/workflow\/candidates\/([^/]+)\/([\w-]+)/, 'Candidate $1: $2'], ['PUT', /^\/workflow\/candidates\/([^/]+)$/, 'Changed the details of $1'],
  ['GET', /^\/documents\/(\d+)\/file$/, 'Opened document $1'], ['POST', /^\/documents$/, 'Uploaded a document', b => `${b.cand || ''} ${b.name || ''}`], ['DELETE', /^\/documents\/(\d+)$/, 'Deleted document $1'],
  ['PUT', /^\/client-master\/([^/]+)$/, 'Saved client $1', b => b.client?.name], ['POST', /^\/accounts\/client-users$/, 'Created a client login', b => b.username], ['PATCH', /^\/accounts\/client-users\/(\d+)$/, 'Changed client login $1', b => (b.active === false ? 'switched off' : b.active ? 'switched on' : b.username)], ['POST', /^\/accounts\/client-users\/(\d+)\/reset-password$/, 'Set a new password for client login $1'], ['POST', /^\/accounts\/reset-password$/, 'Reset the password of an employee', b => b.staffId],
  ['*', /^\/rbac\//, 'Changed roles or permissions', b => b.name],
];
const words = p => p.split('/').filter(Boolean).map(x => x.replace(/-/g, ' ')).join(' · ');
const OPS = { stop: 'Stopped', resume: 'Resumed', keep: 'Declined to stop', reinitiate: 'Re-initiated' };
function describe(method, path, body) {
  for (const [m, re, text, more] of MAP) { const x = (m === '*' ? method !== 'GET' : m === method) && re.exec(path); if (!x) continue; if (text === '-') return null;
    let d = ''; try { d = more ? s(more(body || {}), 500) : ''; } catch { /* an odd body */ } return [text.replace(/\$(\d)/g, (_, n) => OPS[x[n]] || (/[A-Z]/.test(x[n] || '') ? x[n] : (x[n] || '').replace(/-/g, ' '))).replace(/^./, c => c.toUpperCase()), d]; }
  if (path === '/sync') { const R = Array.isArray(body?.records) ? body.records : [], D = Array.isArray(body?.docs) ? body.docs : [], by = {}; for (const r of R) if (r && r.c && (r.d || r.del)) (by[r.c] ||= []).push(`${r.del ? 'deleted ' : ''}${r.k}`); for (const d of D) if (d && d.c && !['AUDIT', 'NOTIFS'].includes(d.c)) (by[d.c] ||= []).push(...Object.keys(d.patch?.set || {}).slice(0, 5));
    const L = Object.entries(by); return L.length ? ['Saved records', s(L.map(([c, k]) => `${c.toLowerCase().replace(/_/g, ' ')}${k.length ? `: ${k.slice(0, 8).join(', ')}` : ''}`).join(' · '), 500)] : null; }
  return method === 'GET' || method === 'HEAD' || method === 'OPTIONS' ? null : [`${{ POST: 'Did', PUT: 'Changed', PATCH: 'Changed', DELETE: 'Deleted' }[method] || method}: ${words(path)}`, ''];
}
export async function logActivity(u, action, detail, req) {
  await pool.query('INSERT INTO activity_log (at, user_id, user_name, role_id, client_code, action, detail, ip) VALUES (UTC_TIMESTAMP(),?,?,?,?,?,?,?)', [u?.id || null, s(u?.name || 'Unknown', 190), u?.role_id || null, u?.client_code || null, s(action, 190), s(detail, 500) || null, s(req?.ip, 45) || null]).catch(e => { if (e.code !== 'ER_NO_SUCH_TABLE') console.warn('[activity]', e.message); });
}
/** before the routes: writes the row when the answer has gone out */
export const activity = (req, res, next) => {
  const path = req.path.replace(/\/$/, ''), method = req.method, body = req.body;
  res.on('finish', () => {
    if (path === '/auth/login') { if (res.statusCode === 200) logActivity(res.locals.actor, 'Signed in', '', req); else if ([401, 423].includes(res.statusCode)) logActivity({ name: s(body?.email, 100) || 'Unknown' }, res.statusCode === 423 ? 'Sign-in refused: account locked' : 'Sign-in failed', '', req); return; }
    if (res.statusCode >= 400 || !req.user) return; const d = describe(method, path, body); if (d) logActivity(req.user, d[0], d[1], req);
  });
  next();
};
