/* Automatic follow-ups (checked every 5 minutes)
     candidates   a reminder with the same upload link every 24 hours, until everything is uploaded, the documents are submitted, or it is switched off
     employers …  a follow-up of the verification email every 1–7 days, until an answer arrives
     answers      a reply in the sender's mailbox moves the check to "confirmation received" by itself */
import { pool, tx } from './db.js';
import { nowSql, event } from './workflow.js';
import { setCheck, confirmName } from './casework.js';
import { sendWork } from './workmail.js';
import { ensureUploadTables, linkUrl } from './routes/uploadlinks.js';

const DAY = 86400e3, sql = d => new Date(d).toISOString().slice(0, 19).replace('T', ' ');
const when = s => new Date(`${String(s).replace(' ', 'T')}Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: process.env.APP_TZ || 'Asia/Kolkata' });

/** email the upload link; kind: first · again · reminder */
export async function sendLinkMail(uid, link, w, kind) {
  const [docs] = await pool.query("SELECT doc_name, status FROM wf_documents WHERE cand_id = ? AND status <> 'Not needed' ORDER BY doc_name", [w.cand_id]), left = docs.filter(d => d.status !== 'Received'), L = left.length ? left : docs;
  const [[l]] = await pool.query('SELECT expires_at FROM upload_links WHERE id = ?', [link.id]), first = String(w.name).split(' ')[0];
  const text = `Dear ${first},\n\n${kind === 'reminder' ? 'This is a reminder: we are still waiting for the documents below for your background verification' : 'Please upload the documents below for your background verification'}${w.client_name ? ` with ${w.client_name}` : ''}.\n\n${L.map(d => `- ${d.doc_name}`).join('\n')}\n\nUpload them here:\n${link.url}\n\nThe link works until ${when(l.expires_at)}. A PDF or a clear photo of each document is fine, up to 10 MB each. You can come back to the same link to add more, and press Submit when you are done.\n\nRegards,\nVoltech HR Services, BGV team`;
  const r = await sendWork(uid, { to: w.email, subject: `${kind === 'reminder' ? 'Reminder: documents' : 'Documents'} for your background verification${w.client_name ? ` (${w.client_name})` : ''}`, text, context: `upload-link:${w.cand_id}` });
  if (kind !== 'reminder' && r.ok) await pool.query('UPDATE upload_links SET sent_to = ?, sent_at = UTC_TIMESTAMP(), reminded_at = NULL, remind_error = NULL WHERE id = ?', [w.email, link.id]);
  return r;
}

export async function remindCandidates() {
  await ensureUploadTables();
  const [rows] = await pool.query(`SELECT w.*, w.assigned_to who FROM wf_candidates w WHERE w.stage = 'docs' AND w.on_hold = 0 AND w.remind = 1 AND w.docs_done_at IS NULL AND w.email IS NOT NULL`); let n = 0;
  for (const w of rows) {
    const [[l]] = await pool.query('SELECT * FROM upload_links WHERE cand_id = ? ORDER BY id DESC LIMIT 1', [w.cand_id]);
    if (!l || !l.sent_at || l.revoked_at || l.submitted_at || !l.url_enc) continue;
    const last = l.reminded_at || l.sent_at; if (Date.now() - new Date(`${String(last).replace(' ', 'T')}Z`) < DAY) continue;
    const made = +new Date(`${String(l.created_at).replace(' ', 'T')}Z`), exp = +new Date(`${String(l.expires_at).replace(' ', 'T')}Z`);
    if (Date.now() - made > 30 * DAY) continue;                                         // 30 days without documents: a person decides
    /* claim it first, so two servers never send the same reminder */
    const [x] = await pool.query('UPDATE upload_links SET reminded_at = ?, expires_at = ? WHERE id = ? AND reminded_at <=> ?', [nowSql(), sql(Math.max(exp, Date.now() + 3 * DAY)), l.id, l.reminded_at]);
    if (!x.affectedRows) continue;
    const r = await sendLinkMail(w.who || l.created_by, { id: l.id, url: linkUrl(l) }, w, 'reminder');
    /* not sent: try again in an hour, and show why */
    if (!r.ok) { await pool.query('UPDATE upload_links SET reminded_at = ?, remind_error = ? WHERE id = ?', [sql(Date.now() - DAY + 3600e3), String(r.error).slice(0, 500), l.id]); continue; }
    await pool.query('UPDATE upload_links SET reminders = reminders + 1, remind_error = NULL WHERE id = ?', [l.id]); n++;
    await event(pool, { cand: w.cand_id, action: 'Reminder sent to the candidate', note: w.email, act: '-', by: 'Square' });
  }
  return n;
}

export async function followUpChecks() {
  const [rows] = await pool.query("SELECT k.*, w.name cand_name FROM wf_checks k JOIN wf_candidates w ON w.cand_id = k.cand_id WHERE k.stage = 'waiting' AND k.follow_on = 1 AND k.next_follow_at <= ?", [nowSql()]); let n = 0;
  for (const k of rows) {
    const next = sql(Date.now() + k.follow_days * DAY), [x] = await pool.query("UPDATE wf_checks SET next_follow_at = ? WHERE id = ? AND stage = 'waiting' AND next_follow_at = ?", [next, k.id, k.next_follow_at]);
    if (!x.affectedRows) continue;
    const [[m]] = await pool.query("SELECT * FROM wf_check_mails WHERE check_id = ? AND dir = 'out' AND kind = 'request' ORDER BY id DESC LIMIT 1", [k.id]); if (!m) continue;
    const subject = /^re:/i.test(m.subject) ? m.subject : `Re: ${m.subject}`, text = `Dear Sir / Madam,\n\nThis is a follow-up on our verification request below for ${k.cand_name}. Please send us your confirmation by replying to this email.\n\nRegards,\n${m.by_name}\nVoltech HR Services\n\n----- Our request of ${when(m.at)} -----\n${m.body}`;
    const r = await sendWork(k.mail_by, { to: m.addr, subject, text, inReplyTo: m.message_id || undefined, references: m.message_id || undefined, context: `check:${k.id}` });
    if (!r.ok) { await pool.query('UPDATE wf_checks SET follow_error = ?, next_follow_at = ? WHERE id = ?', [String(r.error).slice(0, 500), sql(Date.now() + 3600e3), k.id]); continue; }
    await pool.query('UPDATE wf_checks SET follow_n = follow_n + 1, follow_error = NULL WHERE id = ?', [k.id]);
    await pool.query("INSERT INTO wf_check_mails (check_id, dir, kind, addr, subject, body, message_id, by_user, by_name, at) VALUES (?,'out','followup',?,?,?,?,?,?,?)", [k.id, m.addr, subject, text, r.messageId || null, k.mail_by, 'Square (automatic)', nowSql()]);
    await event(pool, { cand: k.cand_id, check: k.id, action: 'Follow-up email sent', note: `${k.label} · ${m.addr}`, act: '-', by: 'Square' }); n++;
  }
  return n;
}

const AUTO = /^(automatic reply|auto(matic)?[- ]?(reply|response)|out of (the )?office|undeliver|delivery (status|failure)|mail delivery|returned mail|failure notice)/i, bare = s => String(s || '').trim().replace(/^<|>$/g, '');
/** look for answers to the verification emails in the senders' mailboxes */
export async function findReplies() {
  const [open] = await pool.query("SELECT k.id, k.cand_id, k.label, k.team, k.assigned_to, k.mail_by, k.mail_at FROM wf_checks k WHERE k.stage = 'waiting' AND k.mail_by IS NOT NULL"); let n = 0;
  for (const k of open) {
    const [sent] = await pool.query("SELECT message_id FROM wf_check_mails WHERE check_id = ? AND dir = 'out' AND message_id IS NOT NULL", [k.id]), ids = sent.map(m => bare(m.message_id)).filter(Boolean);
    const [mails] = await pool.query(`SELECT id, from_addr, from_name, subject, body_text, snippet, in_reply_to, received_at FROM zoho_mail_messages WHERE user_id = ? AND direction = 'in' AND received_at >= ? AND (subject LIKE ?${ids.length ? ` OR in_reply_to IN (?)${ids.map(() => ' OR references_hdr LIKE ?').join('')}` : ''}) ORDER BY id`,
      [k.mail_by, sql(new Date(`${String(k.mail_at).replace(' ', 'T')}Z`) - 60e3), `%[${k.id}]%`, ...(ids.length ? [ids.flatMap(i => [i, `<${i}>`]), ...ids.map(i => `%${i.replace(/[\\%_]/g, '\\$&')}%`)] : [])]);
    for (const m of mails) {
      if (/^(mailer-daemon|postmaster|no-?reply)@/i.test(m.from_addr || '') || AUTO.test(String(m.subject || '').replace(/^(re|fw|fwd):\s*/i, ''))) continue;
      const done = await tx(async c => {
        const [[cur]] = await c.query('SELECT * FROM wf_checks WHERE id = ? FOR UPDATE', [k.id]); if (!cur || cur.stage !== 'waiting') return false;
        const [x] = await c.query("INSERT IGNORE INTO wf_check_mails (check_id, dir, kind, addr, subject, body, mail_pk, by_name, at) VALUES (?,'in','reply',?,?,?,?,?,?)", [k.id, String(m.from_addr || '').slice(0, 500), String(m.subject || '').slice(0, 500), String(m.body_text || m.snippet || '').slice(0, 200000), m.id, String(m.from_name || m.from_addr || '').slice(0, 190), m.received_at || nowSql()]);
        if (!x.affectedRows) return false;                                              // already looked at (it was put back to waiting)
        await setCheck(c, cur, { stage: 'confirmed', confirmed_at: nowSql(), confirmed_how: `Email from ${m.from_addr}`.slice(0, 255), next_follow_at: null });
        await event(c, { cand: k.cand_id, check: k.id, action: confirmName(k.team), note: `${k.label} · ${m.from_addr}`, target: k.assigned_to || k.mail_by, by: 'Square' });
        return true;
      });
      if (done) { n++; break; }
    }
  }
  return n;
}

export function startFollowUps(minutes = 5) {
  let busy = false;
  const run = async () => { if (busy) return; busy = true; try { for (const f of [findReplies, followUpChecks, remindCandidates]) await f().catch(e => console.warn(`[follow-ups] ${f.name}:`, e.message)); } finally { busy = false; } };
  setTimeout(run, 15000); setInterval(run, minutes * 60e3).unref();
}
