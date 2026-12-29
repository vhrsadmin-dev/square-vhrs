/* Outgoing email over SMTP (Zoho Mail: smtp.zoho.in, port 465, SSL). Every attempt is written to mail_log.
   Without SMTP settings nothing is sent: the attempt is logged as "not-configured" and callers show that. */
import nodemailer from 'nodemailer';
import { pool } from './db.js';

const env = process.env;
let transport = null;
export const smtpConfigured = () => !!(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
const getTransport = () => {
  if (!transport) transport = nodemailer.createTransport({
    host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 465), secure: (env.SMTP_SECURE || (Number(env.SMTP_PORT || 465) === 465 ? 'true' : 'false')) === 'true',
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transport;
};
const list = v => (Array.isArray(v) ? v : String(v || '').split(/[,;]/)).map(s => s.trim()).filter(s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));

/** send({ to, cc, subject, text, html, attachments, replyTo, inReplyTo, references, context, by }) → { status, error?, id, messageId? } */
export async function sendMail({ to, cc, subject, text, html, attachments, replyTo, inReplyTo, references, context, by }) {
  const toL = list(to), ccL = list(cc);
  let status = 'sent', error = null, messageId = null;
  if (!toL.length) { status = 'failed'; error = 'No valid recipient email'; }
  else if (!smtpConfigured()) { status = 'not-configured'; error = 'SMTP is not set up in backend/.env'; }
  else {
    try {
      const r = await getTransport().sendMail({ from: env.SMTP_FROM || env.SMTP_USER, to: toL.join(', '), cc: ccL.join(', ') || undefined, subject, text, html, attachments, replyTo, inReplyTo, references });
      messageId = r.messageId || null;
    } catch (e) { status = 'failed'; error = String(e.message || e).slice(0, 480); }
  }
  const [r] = await pool.query('INSERT INTO mail_log (to_addr, cc_addr, subject, body, context, status, error, sent_by) VALUES (?,?,?,?,?,?,?,?)',
    [toL.join(', ') || String(to || '').slice(0, 1000), ccL.join(', ') || null, String(subject).slice(0, 255), text || html || '', context || null, status, error, by || null]);
  return { id: r.insertId, status, error, messageId };
}
