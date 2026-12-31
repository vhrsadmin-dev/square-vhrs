/* What a client is told: a notice in the client login (bell) and an email to the client's own accounts.
     notice()       one row in portal_notices. body and title are read by the client: no internal names or remarks
     flushMails()   sends the waiting emails (after the request, and every 5 minutes with the follow-ups)
   Who sees a notice: Client Admin all of the organisation, Client User the ones about the cases they added.
   Emails to clients and candidates go out through SMTP (backend/.env); without it through the mailbox of the client's internal SPOC, or of another CRT. */
import { pool } from './db.js';
import { nowSql, parse } from './workflow.js';
import { sendWork } from './workmail.js';
import { smtpConfigured } from './mailer.js';
import { loadConfig } from './mailsync.js';
import { staffAccess } from './rbac.js';

const s = (v, n) => String(v ?? '').trim().slice(0, n);
export const appUrl = () => (process.env.PUBLIC_URL || process.env.APP_URL || '').replace(/\/$/, '');

/** { client, cand, user (only this client account), title, body, page, admin: only Client Admins, mail: false = no email } */
export async function notice(c, n) {
  await c.query('INSERT INTO portal_notices (client_code, cand_id, user_id, title, body, page, admin_only, mail_state, at) VALUES (?,?,?,?,?,?,?,?,?)',
    [n.client, n.cand || null, n.user || null, s(n.title, 160), s(n.body, 2000) || null, s(n.page, 40) || 'portal', n.admin ? 1 : 0, n.mail === false ? 'none' : 'wait', nowSql()]);
  if (n.mail !== false) kick();
}
/** SQL for the notices one client account may see; needs the join portal_notices n */
export const mayRead = u => (u.role_id === 'clientadmin' ? ['n.client_code = ? AND (n.user_id IS NULL OR n.user_id = ?)', [u.client_code, u.id]]
  : ['n.client_code = ? AND n.admin_only = 0 AND (n.user_id = ? OR (n.user_id IS NULL AND n.cand_id IN (SELECT cand_id FROM wf_candidates WHERE created_by = ?)))', [u.client_code, u.id, u.id]]);

/** whose mailbox sends to this client and its candidates; 0 = SMTP */
export async function senderFor(client) {
  if (smtpConfigured()) return 0;
  const [[m]] = await pool.query('SELECT doc FROM client_master WHERE code = ?', [client]), sp = (parse(m?.doc) || {}).ispoc, L = (await staffAccess()).filter(u => u.acts.has('workflow.mail'));
  L.sort((a, b) => (b.staffId === sp) - (a.staffId === sp) || a.acts.has('roles.manage') - b.acts.has('roles.manage'));
  for (const u of L) { try { const k = await loadConfig(u.id); if (k && (k.mode === 'api' || k.app_password)) return u.id; } catch { /* this mailbox needs to be connected again */ } }
  return null;
}
export async function sendForClient(client, m) {
  const uid = await senderFor(client); if (uid === null) return { ok: false, error: 'No mailbox is connected. Set up SMTP in backend/.env, or connect a CRT mailbox in Inbox → Settings.' };
  return sendWork(uid, m);
}

let timer = 0, busy = false; const jobs = [];
/** other queues that go with the emails (invitations) */
export const onKick = f => jobs.push(f);
export const kick = () => { clearTimeout(timer); timer = setTimeout(() => flushMails().catch(e => console.warn('[client emails]', e.message)), 800); };
export async function flushMails() {
  if (busy) { kick(); return 0; } busy = true; let sent = 0;
  try {
    const [N] = await pool.query("SELECT n.*, w.created_by owner, w.name cand FROM portal_notices n LEFT JOIN wf_candidates w ON w.cand_id = n.cand_id WHERE n.mail_state = 'wait' AND n.mail_try < 4 AND (n.mail_next IS NULL OR n.mail_next <= UTC_TIMESTAMP()) ORDER BY n.id LIMIT 200");
    for (const n of N) {
      const [U] = await pool.query("SELECT id, email, role_id FROM app_users WHERE active = 1 AND client_code = ? AND role_id IN ('clientadmin','clientuser')", [n.client_code]);
      const [[set]] = await pool.query('SELECT portal_mail FROM wf_client_settings WHERE client_code = ?', [n.client_code]);
      const to = set && !set.portal_mail ? [] : [...new Set(U.filter(u => !String(u.email).endsWith('.invalid') && (n.user_id ? u.id === n.user_id : u.role_id === 'clientadmin' || (!n.admin_only && u.id === n.owner))).map(u => u.email))];
      if (!to.length) { await pool.query("UPDATE portal_notices SET mail_state = 'none' WHERE id = ?", [n.id]); continue; }
      const link = appUrl() ? `\n\nOpen it in Square: ${appUrl()}/${n.page}` : '';
      const r = await sendForClient(n.client_code, { to, subject: `${n.title}${n.cand ? `: ${n.cand}` : ''}`, text: `Dear Sir / Madam,\n\n${n.title}${n.cand ? `\nCandidate: ${n.cand} (${n.cand_id})` : ''}${n.body ? `\n\n${n.body}` : ''}${link}\n\nRegards,\nVoltech HR Services, BGV team`, context: `client-notice:${n.id}` });
      if (r.ok) { sent++; await pool.query("UPDATE portal_notices SET mail_state = 'sent', mail_error = NULL WHERE id = ?", [n.id]); }
      else await pool.query("UPDATE portal_notices SET mail_try = mail_try + 1, mail_state = IF(mail_try >= 4, 'failed', 'wait'), mail_next = UTC_TIMESTAMP() + INTERVAL 1 HOUR, mail_error = ? WHERE id = ?", [s(r.error, 500), n.id]);
    }
    for (const f of jobs) await f();
  } finally { busy = false; }
  return sent;
}
