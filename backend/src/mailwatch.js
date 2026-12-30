/* Client email checkpoint: no email of a client is missed.
     Every 5 minutes the new emails in the CRT mailboxes are read. An email from a client (a contact or an email domain in Client Master), or
     from anybody outside who writes about a new case, gets a row in wf_mail_watch and stays open until something is done with it:
       sent to the Team Lead    by itself, from “Send to Team Lead” in the Inbox
       answered                 by itself, for emails that are not a new case
       no action needed · done  by a person, with a reason
     Not acted on: first the CRT person is alerted, then the Operations Head, Admin and Super Admin (permission mails.oversee).
     Only working time counts: Monday to Saturday, 09:00 to 19:00. */
import crypto from 'node:crypto';
import { pool } from './db.js';
import { nowSql, event, parse } from './workflow.js';
import { staffAccess } from './rbac.js';
import { sendMail, smtpConfigured } from './mailer.js';

export const hashOf = m => crypto.createHash('sha256').update(m.message_id ? m.message_id.trim().toLowerCase() : `${m.from_addr}|${m.subject}|${m.received_at}|${(m.body_text || '').slice(0, 500)}`).digest('hex');
const FREE = /^(gmail|googlemail|yahoo|ymail|outlook|hotmail|live|rediffmail|icloud|protonmail|aol)\./i, AUTO = /^(automatic reply|auto(matic)?[- ]?(reply|response)|out of (the )?office|undeliver|delivery (status|failure)|mail delivery|returned mail|failure notice)/i;
const NOBODY = /^(mailer-daemon|postmaster|no-?reply|do-?not-?reply|notifications?|bounce)[^@]*@/i;
const NEW = /\b(new|fresh|additional)\s+(\w+\s+){0,2}(cases?|candidates?|joiners?|joinees?|request|initiation)\b|\b(initiate|start|process|proceed with)\b[^.\n]{0,60}\b(bgv|bgc|background|verification|cases?)\b|\b(bgv|bgc|background (verification|check))\s+(initiation|request|required)\b|\bplease (find|initiate)[^.\n]{0,60}\b(candidates?|cases?)\b/i;
const INSUFF = /insuff|stop check|pending document|clearance|clarification/i;
/** only what this person wrote: not the older emails quoted below it */
export const ownText = t => String(t || '').split(/^\s*(?:-{2,}\s*(?:original|forwarded) message|on .{5,120}wrote:|from:\s.+|_{8,}|>)/im)[0].slice(0, 6000);
export const kindOfMail = (m, openQuery) => {
  const s = String(m.subject || ''), text = ownText(m.body_text || m.snippet), reply = !!m.in_reply_to || /^(re|aw):/i.test(s.trim());
  if (NEW.test(text) || (!reply && NEW.test(s))) return 'New case';                       // also a new case written into a reply
  if (reply) return INSUFF.test(`${s} ${text}`) || openQuery ? 'Insufficiency reply' : 'Reply';
  return 'Other';
};

/* ---------- working time ---------- */
const TZ = process.env.APP_TZ || 'Asia/Kolkata', FROM = 9 * 60, TO = 19 * 60;
const offset = d => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).map(x => [x.type, +x.value])); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(+d / 60e3) * 60e3) / 60e3); };
/** minutes of working time between two moments */
export function workMinutes(from, to = new Date()) {
  const o = offset(from) * 60e3, a = (+from + o) / 60e3, b = (+to + o) / 60e3; let n = 0;
  for (let day = Math.floor(a / 1440); day * 1440 < b && day - a / 1440 < 60; day++) if ((day + 4) % 7 !== 0) n += Math.max(0, Math.min(b, day * 1440 + TO) - Math.max(a, day * 1440 + FROM));   // day 0 = Thursday 1 Jan 1970
  return Math.floor(n);
}
const utc = s => new Date(`${String(s).replace(' ', 'T')}Z`);

export const WATCH_DEFAULT = { alert: 30, escalate: 120 };
export async function watchSettings() { const [r] = await pool.query("SELECT k, v FROM wf_settings WHERE k IN ('mail.alert', 'mail.escalate')"), o = { ...WATCH_DEFAULT }; r.forEach(x => { if (+x.v > 0) o[x.k.slice(5)] = +x.v; }); return o; }

/** who the client is: a contact's address, or the domain of the client */
async function clientFinder() {
  const [M] = await pool.query("SELECT code, name, doc FROM client_master"), [C] = await pool.query('SELECT rec_key code, doc FROM clients WHERE deleted = 0'), addr = new Map(), dom = new Map();
  const put = (x, cl) => { const e = String(x || '').trim().toLowerCase(), d = e.split('@')[1]; if (!d) return; addr.set(e, cl); if (!FREE.test(d)) dom.set(d, dom.has(d) && dom.get(d).code !== cl.code ? { code: null, name: null, many: 1 } : cl); };
  for (const m of M) for (const x of (parse(m.doc) || {}).contacts || []) put(x.email, { code: m.code, name: m.name });
  for (const r of C) { const d = parse(r.doc) || {}, cl = { code: r.code, name: d.name || r.code }; put(d.email, cl); for (const x of d.domains || []) if (x && !FREE.test(x) && !dom.has(String(x).toLowerCase())) dom.set(String(x).toLowerCase(), cl); }
  return a => { const e = String(a || '').trim().toLowerCase(), d = e.split('@')[1] || ''; return addr.get(e) || dom.get(d) || [...dom].find(([k]) => d.endsWith(`.${k}`))?.[1] || null; };
}

let busy = false;
export async function watchMails() {
  if (busy) return 0; busy = true;
  try { const n = await readNew(); await closeAnswered(); await alerts(); return n; } finally { busy = false; }
}
async function readNew() {
  /* the CRT mailboxes. When nobody in CRT has a mailbox in Square, those of the managers who may do CRT work */
  const staff = await staffAccess(), [boxes] = await pool.query('SELECT DISTINCT user_id id FROM zoho_mail_messages'), B = new Set(boxes.map(b => b.id)), all = staff.filter(u => u.acts.has('workflow.mail') && B.has(u.id)), job = all.filter(u => !u.acts.has('mails.oversee')), crt = job.length ? job : all, names = new Map(crt.map(u => [u.id, u.name])); if (!crt.length) return 0;
  const [[s]] = await pool.query("SELECT v FROM wf_settings WHERE k = 'mail.last'"), [[mx]] = await pool.query('SELECT COALESCE(MAX(id), 0) id FROM zoho_mail_messages'); let last = +(s ? s.v : mx.id), n = 0;
  if (last > +mx.id) last = 0;                                                             // the mail tables were emptied
  const own = new Set(staff.flatMap(u => [String(u.email || '').split('@')[1]]).filter(d => d && !FREE.test(d)).map(d => d.toLowerCase()));
  const [accts] = await pool.query('SELECT DISTINCT email FROM zoho_mail_configs'); accts.forEach(a => { const d = String(a.email || '').split('@')[1]; if (d && !FREE.test(d)) own.add(d.toLowerCase()); });
  const clientOf = await clientFinder();
  while (last < +mx.id) {
    const [L] = await pool.query("SELECT m.id, m.user_id, m.message_id, m.in_reply_to, m.thread_key, m.from_addr, m.from_name, m.subject, m.snippet, m.body_text, m.received_at, m.direction, f.kind FROM zoho_mail_messages m JOIN zoho_mail_folders f ON f.id = m.folder_id WHERE m.id > ? ORDER BY m.id LIMIT 300", [last]); if (!L.length) { last = +mx.id; break; }
    for (const m of L) { if (await look(m, { names, own, clientOf })) n++; }
    last = L[L.length - 1].id; await save(last);
  }
  await save(last); return n;
}
const save = v => pool.query("INSERT INTO wf_settings (k, v, updated_at) VALUES ('mail.last', ?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v), updated_at = VALUES(updated_at)", [String(v), nowSql()]);
async function look(m, { names, own, clientOf }) {
  const from = String(m.from_addr || '').trim().toLowerCase(), d = from.split('@')[1] || '';
  if (m.direction !== 'in' || !names.has(m.user_id) || ['junk', 'trash', 'sent', 'drafts'].includes(m.kind) || !d || own.has(d) || NOBODY.test(from) || AUTO.test(String(m.subject || '').replace(/^((re|fwd?):\s*)+/i, ''))) return false;
  if (!m.received_at || Date.now() - utc(m.received_at) > 7 * 86400e3) return false;       // the first sync of a mailbox brings years of old emails
  const cl = clientOf(from); let q = 0;
  if (cl && cl.code) { const [[x]] = await pool.query("SELECT COUNT(*) n FROM wf_queries q JOIN wf_candidates w ON w.cand_id = q.cand_id WHERE q.status = 'client' AND w.client_code = ?", [cl.code]); q = +x.n; }
  const kind = kindOfMail(m, q); if (!cl && kind !== 'New case') return false;
  if (!cl) { const [[c]] = await pool.query('SELECT 1 x FROM wf_candidates WHERE email = ? LIMIT 1', [from]); if (c) return false; }     // a candidate who writes to us
  const [[r]] = await pool.query("SELECT 1 x FROM wf_check_mails WHERE addr = ? AND dir = 'out' LIMIT 1", [from]); if (r && kind !== 'New case') return false;      // an employer answering a verification request
  const hash = hashOf(m), [[h]] = await pool.query('SELECT id, sent_by, sent_name, sent_at FROM wf_handovers WHERE message_hash = ?', [hash]), [[a]] = await pool.query('SELECT COUNT(*) n FROM zoho_mail_attachments WHERE message_pk = ?', [m.id]);
  const [x] = await pool.query('INSERT IGNORE INTO wf_mail_watch SET ?', [{ message_hash: hash, message_id: m.message_id, mail_pk: m.id, user_id: m.user_id, user_name: names.get(m.user_id), thread_key: m.thread_key, client_code: cl?.code || null, client_name: cl?.name || null, from_addr: m.from_addr, from_name: m.from_name, subject: m.subject, snippet: String(m.snippet || m.body_text || '').slice(0, 500), files: +a.n, received_at: m.received_at, kind,
    ...(h ? { status: 'done', action: 'Sent to the Team Lead', handover_id: h.id, acted_by: h.sent_by, acted_name: h.sent_name, acted_at: h.sent_at } : {}) }]);
  return !!x.affectedRows;
}
/* an answer in the same conversation is an action, except for a new case: that needs the case */
async function closeAnswered() {
  const [L] = await pool.query("SELECT k.id, k.user_id, k.thread_key, k.received_at, k.user_name, k.message_id FROM wf_mail_watch k WHERE k.status = 'open' AND k.kind <> 'New case'");
  for (const k of L) { const [[a]] = await pool.query("SELECT received_at at FROM zoho_mail_messages WHERE user_id = ? AND thread_key = ? AND direction = 'out' AND received_at > ? ORDER BY received_at LIMIT 1", [k.user_id, k.thread_key, k.received_at]);
    if (a) await pool.query("UPDATE wf_mail_watch SET status = 'done', action = 'Answered', acted_by = ?, acted_name = ?, acted_at = ? WHERE id = ? AND status = 'open'", [k.user_id, k.user_name, a.at, k.id]); }
}
async function alerts() {
  const set = await watchSettings(), [L] = await pool.query("SELECT * FROM wf_mail_watch WHERE status = 'open' AND escalated_at IS NULL ORDER BY received_at"), up = [];
  for (const k of L) {
    const min = workMinutes(utc(k.received_at)), what = `${k.client_name || k.from_addr} · ${k.subject || '(no subject)'} · ${k.kind}`;
    if (!k.alerted_at && min >= set.alert) { const [x] = await pool.query('UPDATE wf_mail_watch SET alerted_at = ? WHERE id = ? AND alerted_at IS NULL', [nowSql(), k.id]); if (x.affectedRows) await event(pool, { action: 'Client email waiting for your action', note: what, target: k.user_id, act: '-', by: 'Square' }); }
    if (min >= set.escalate) { const [x] = await pool.query('UPDATE wf_mail_watch SET escalated_at = ? WHERE id = ? AND escalated_at IS NULL', [nowSql(), k.id]); if (x.affectedRows) { up.push(k); await event(pool, { action: 'Client email not acted on', note: `${what} · ${k.user_name}`, act: 'mails.oversee', by: 'Square' }); } }
  }
  if (up.length && smtpConfigured()) {                                                     // one email for all of them, for people who are not in Square now
    const to = (await staffAccess()).filter(u => u.acts.has('mails.oversee') && u.email).map(u => u.email);
    if (to.length) await sendMail({ to, subject: `${up.length} client email${up.length === 1 ? '' : 's'} not acted on`, text: `These client emails have been waiting for more than ${set.escalate} working minutes:\n\n${up.map(k => `- ${k.client_name || k.from_addr}: ${k.subject || '(no subject)'} (${k.kind}), in the mailbox of ${k.user_name}`).join('\n')}\n\nOpen Square → Client Emails to see them.`, context: 'mail-checkpoint' }).catch(() => {});
  }
}
/** “Send to Team Lead” is the action for an email. m: zoho_mail_messages row */
export async function noteHandover(c, m, { id, user, client, cases, held, heldNote }) {
  const at = nowSql(), set = { status: 'done', action: 'Sent to the Team Lead', handover_id: id, acted_by: user.id, acted_name: user.name, acted_at: at, client_code: client.code, client_name: client.name, cases_sent: cases, cases_held: held || 0, held_note: heldNote || null };
  const [x] = await c.query('UPDATE wf_mail_watch SET ? WHERE message_hash = ?', [set, hashOf(m)]);
  if (!x.affectedRows) await c.query('INSERT INTO wf_mail_watch SET ?', [{ message_hash: hashOf(m), message_id: m.message_id, mail_pk: m.id, user_id: m.user_id, user_name: user.name, thread_key: m.thread_key, from_addr: m.from_addr, from_name: m.from_name, subject: m.subject, snippet: String(m.snippet || '').slice(0, 500), received_at: m.received_at || at, kind: 'New case', ...set }]);
}
