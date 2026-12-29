/* Emails the workflow sends for a person: upload links and reminders to candidates, verification requests and follow-ups to employers and
   institutions, insufficiencies and reports to customers.
   They go out through that person's own mailbox (Inbox → Settings), so replies come back to it. Without one, through SMTP in backend/.env. */
import { pool } from './db.js';
import { loadConfig, sendAs } from './mailsync.js';
import { sendMail, smtpConfigured } from './mailer.js';

const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/;
export const emails = v => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[,;\s]+/)).map(x => String(x).trim().toLowerCase()).filter(Boolean))];
export const badEmail = list => list.find(e => !EMAIL.test(e)) || null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const toHtml = t => `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#111">${esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\r?\n/g, '<br>')}</div>`;

/** attachments: [{ name, type, data: Buffer }] → { ok, messageId, error } — never throws */
export async function sendWork(uid, { to, cc, subject, text, attachments = [], inReplyTo, references, context }) {
  const T = emails(to), C = emails(cc);
  if (!T.length) return { ok: false, error: 'There is no email address to send to.' };
  const bad = badEmail([...T, ...C]); if (bad) return { ok: false, error: `“${bad}” is not a valid email address.` };
  if (attachments.reduce((n, a) => n + a.data.length, 0) > 20 * 1048576) return { ok: false, error: 'Attachments can be up to 20 MB in total.' };
  const [[u]] = await pool.query('SELECT name, email FROM app_users WHERE id = ?', [uid || 0]);
  let own = null; try { own = uid ? await loadConfig(uid) : null; } catch { /* use SMTP */ }
  let why = '';
  if (own && (own.mode === 'api' || own.app_password)) {
    try {
      const r = await sendAs(uid, own, { to: T.join(', '), cc: C.join(', '), subject, text, html: toHtml(text), fromName: u?.name || '', inReplyTo, references, attachments: attachments.map(a => ({ name: a.name, type: a.type, data: a.data.toString('base64') })) });
      return { ok: true, messageId: r.messageId || null, from: own.email };
    } catch (e) { why = e.message; }
  }
  if (smtpConfigured()) {
    const r = await sendMail({ to: T, cc: C, subject, text, html: toHtml(text), replyTo: own?.email || u?.email, inReplyTo, references, context, by: uid, attachments: attachments.map(a => ({ filename: a.name, contentType: a.type || undefined, content: a.data })) });
    return r.status === 'sent' ? { ok: true, messageId: r.messageId } : { ok: false, error: r.error };
  }
  return { ok: false, error: why || `${u?.name || 'This person'} has no mailbox connected. Connect it in Inbox → Settings, or set up SMTP in backend/.env.` };
}
