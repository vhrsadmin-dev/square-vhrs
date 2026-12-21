/* Zoho Mail → MySQL synchronisation, one mailbox per Square user.

   How nothing is missed
   - IMAP (app password): every run asks Zoho for the full list of message UIDs in each folder and compares it
     with what is stored. Anything missing — new mail, mail that arrived while the server was off, a failed earlier
     run — is downloaded, newest first. Messages removed in Zoho are marked remote_deleted, never deleted here.
     If Zoho renumbers a folder (UIDVALIDITY change) stored messages are matched again by their Message-ID.
   - Zoho Mail API (OAuth): new mail is read page by page from the newest down to the last stored message, and a
     complete comparison with Zoho runs once a day (and on the first import).
   - Every message is stored in one transaction with its attachments. The unique key (user, folder, remote key)
     makes re-runs safe: a message is never stored twice.
   - Mail sent from Square is stored at once; if Zoho has not filed it in Sent within 5 minutes, Square adds it.

   One run per person at a time, across several API servers too (row lock in zoho_mail_configs). */
import crypto from 'node:crypto';
import os from 'node:os';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import MailComposer from 'nodemailer/lib/mail-composer/index.js';
import { pool, tx } from './db.js';
import { open, zcall, zcallRaw, mailHost, getAccount } from './zoho.js';
import { explainCert, isCertError } from './tlscheck.js';
import { mailBus } from './mailevents.js';

const env = process.env;
const MB = 1024 * 1024;
const WORKER = `${os.hostname()}:${process.pid}`;
const LOCK_MIN = 15;
const BATCH = 25;
const MAX_PARALLEL = Math.max(1, +env.MAIL_SYNC_PARALLEL || 3);
const MAX_MSG = (+env.MAIL_MAX_MESSAGE_MB || 25) * MB;           // larger messages: headers and text only
const ATTACH_MAX = (+env.MAIL_ATTACH_STORE_MB || 10) * MB;       // larger attachments: downloaded from Zoho on request
const SENT_GRACE_MIN = +env.MAIL_SENT_GRACE_MIN || 5;                                        // wait for Zoho to file Square-sent mail before adding it
const TLS = { rejectUnauthorized: env.MAIL_TLS_INSECURE !== 'true' };   // MAIL_TLS_INSECURE=true only for a local test server
let packetMax = 4 * MB;                                          // MySQL max_allowed_packet, read at start-up

export const PRESETS = {
  org: dc => ({ imap: `imappro.zoho.${dc}`, smtp: `smtppro.zoho.${dc}` }),       // paid / organisation (e.g. @voltechhr.in)
  personal: dc => ({ imap: `imap.zoho.${dc}`, smtp: `smtp.zoho.${dc}` }),        // free and personal accounts
};

/* ---------------------------------------------------------------- helpers */
const sha1 = s => crypto.createHash('sha1').update(String(s)).digest('hex');
const clip = (s, n) => (s == null ? null : String(s).slice(0, n));
const lc = s => String(s || '').trim().toLowerCase();
const toSql = d => { const t = d instanceof Date ? d : new Date(d); return isNaN(t) ? null : t.toISOString().slice(0, 19).replace('T', ' '); };
const normId = s => { const v = String(s || '').trim(); return v ? (v.startsWith('<') ? v : `<${v}>`).slice(0, 500) : null; };
const refsOf = s => (Array.isArray(s) ? s : String(s || '').split(/\s+/)).map(normId).filter(Boolean);
const decodeEnt = s => String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const addrList = v => (Array.isArray(v) ? v : v ? [v] : []).flatMap(a => a.value || []).flatMap(a => (a.group ? a.group : [a])).filter(a => a.address);
const fmtAddrs = l => l.map(a => (a.name ? `${a.name.replace(/[<>,]/g, '')} <${a.address}>` : a.address)).join(', ');
const snippetOf = t => String(t || '').replace(/\[(?:https?|mailto|cid|data):[^\]]*\]/gi, '').replace(/\s+/g, ' ').trim().slice(0, 250);   /* no link addresses in the preview */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fromSql = s => new Date(`${String(s).replace(' ', 'T')}Z`);

export function friendlyError(e) {
  const m = String(e?.responseText || e?.response || e?.message || e);
  if (e?.authenticationFailed || /AUTHENTICATIONFAILED|Invalid credentials|LOGIN failed|535|EAUTH/i.test(m) || e?.code === 'EAUTH')
    return { auth: true, text: 'Zoho refused the sign-in. Check the email address and app password, and that IMAP access is on in Zoho Mail → Settings → Mail Accounts → IMAP.' };
  if (e?.code === 'reconnect' || e?.code === 'not_connected') return { auth: true, text: e.message };
  if (/ENOTFOUND|EAI_AGAIN/.test(m) || e?.code === 'ENOTFOUND') return { text: `The mail server name can’t be found (${clip(e.hostname || m, 80)}). Check the IMAP/SMTP server in Settings.` };
  if (/ETIMEDOUT|ECONNREFUSED|ECONNRESET|socket|timeout|greeting/i.test(m)) return { text: 'Can’t reach the Zoho mail server right now. Square will try again.' };
  if (e?.certText) return { text: e.certText };
  if (isCertError(e)) return { text: 'The mail server’s security certificate was not accepted. Run “npm run mail-check” in the Square folder to see why.' };
  return { text: clip(m, 400) };
}

export async function readPacketLimit() {
  try { const [[r]] = await pool.query('SELECT @@max_allowed_packet p'); packetMax = Math.max(MB, +r.p || MB); } catch { /* keep default */ }
  return packetMax;
}

/* ---------------------------------------------------------------- configuration */
export async function loadConfig(uid) {
  const [[c]] = await pool.query('SELECT * FROM zoho_mail_configs WHERE user_id = ?', [uid]);
  return c || null;
}
const myAddrs = cfg => new Set([cfg.email, cfg.login_user, ...String(cfg.aliases || '').split(/[,;\s]+/)].map(lc).filter(s => s.includes('@')));
const password = cfg => { try { return open(cfg.app_password); } catch { throw Object.assign(new Error('The saved app password can’t be read (the server key changed). Enter it again in Settings.'), { authenticationFailed: true }); } };

export function imapClient(cfg, pass) {
  return new ImapFlow({
    host: cfg.imap_host, port: +cfg.imap_port || 993, secure: +cfg.imap_port !== 143 /* 993 (Zoho) = TLS; 143 = STARTTLS */,
    auth: { user: cfg.login_user || cfg.email, pass: pass ?? password(cfg) },
    logger: false, tls: TLS, socketTimeout: 180e3, connectionTimeout: 30e3, greetingTimeout: 20e3, emitLogs: false, maxIdleTime: 4 * 60e3,
  });
}
export function smtpTransport(cfg, pass) {
  const port = +cfg.smtp_port || 465;
  return nodemailer.createTransport({ host: cfg.smtp_host, port, secure: ![587, 25].includes(port) /* 465 (Zoho) = SSL; 587 = STARTTLS */, auth: { user: cfg.login_user || cfg.email, pass: pass ?? password(cfg) }, tls: TLS, connectionTimeout: 30e3 });
}

/** sign in to IMAP (and SMTP) with these settings — nothing is saved */
export async function testImap(cfg, pass) {
  const cli = imapClient(cfg, pass);
  const out = { imap: false, smtp: false, folders: 0, inbox: null };
  cli.on('error', () => {});
  try {
    try { await cli.connect(); }
    catch (e) { e.certText = await explainCert(e, cfg.imap_host, cfg.imap_port); throw e; }
    out.imap = true;
    const list = await cli.list();
    out.folders = list.length;
    const st = await cli.status('INBOX', { messages: true, unseen: true }).catch(() => null);
    if (st) out.inbox = { messages: st.messages, unread: st.unseen };
  } finally { await cli.logout().catch(() => cli.close()); }
  const t = smtpTransport(cfg, pass);
  try { await t.verify(); out.smtp = true; } catch (e) { out.smtpError = (await explainCert(e, cfg.smtp_host, cfg.smtp_port)) || friendlyError(e).text; } finally { t.close(); }
  return out;
}

/* ---------------------------------------------------------------- folders */
const SKIP_NAMES = /^(templates|outbox|drafts?)$/i;
function kindOf(path, name, specialUse) {
  if (String(path).toUpperCase() === 'INBOX' || specialUse === '\\Inbox' || /^inbox$/i.test(name)) return 'inbox';
  const su = { '\\Sent': 'sent', '\\Drafts': 'drafts', '\\Junk': 'junk', '\\Trash': 'trash', '\\Archive': 'archive' }[specialUse];
  if (su) return su;
  const n = String(name || path);
  if (/^sent( items| mail)?$/i.test(n)) return 'sent';
  if (/^(spam|junk)/i.test(n)) return 'junk';
  if (/^(trash|deleted)/i.test(n)) return 'trash';
  if (/^drafts?$/i.test(n)) return 'drafts';
  if (/^archive/i.test(n)) return 'archive';
  if (SKIP_NAMES.test(n)) return 'drafts';
  return 'other';
}
const syncedKind = (kind, cfg) => kind !== 'drafts' && (cfg.include_junk || !['junk', 'trash'].includes(kind));

async function upsertFolders(uid, cfg, remote) {
  const [rows] = await pool.query('SELECT * FROM zoho_mail_folders WHERE user_id = ?', [uid]);
  const byId = new Map(rows.map(r => [r.remote_id, r]));
  for (const f of remote) {
    const synced = syncedKind(f.kind, cfg) ? 1 : 0;
    const ex = byId.get(f.remote_id);
    if (ex) {
      if (ex.name !== f.name || ex.kind !== f.kind || ex.synced !== synced || !ex.present) await pool.query('UPDATE zoho_mail_folders SET name = ?, kind = ?, synced = ?, present = 1 WHERE id = ?', [f.name, f.kind, synced, ex.id]);
      Object.assign(ex, { name: f.name, kind: f.kind, synced, present: 1 });
    } else {
      const [r] = await pool.query('INSERT INTO zoho_mail_folders (user_id, remote_id, name, kind, synced) VALUES (?,?,?,?,?)', [uid, f.remote_id, f.name, f.kind, synced]);
      byId.set(f.remote_id, { id: r.insertId, user_id: uid, remote_id: f.remote_id, name: f.name, kind: f.kind, synced, present: 1, uidvalidity: null, api_complete: 0 });
    }
  }
  const seen = new Set(remote.map(f => f.remote_id));
  const gone = rows.filter(r => !seen.has(r.remote_id) && r.present);
  if (gone.length) await pool.query('UPDATE zoho_mail_folders SET present = 0 WHERE id IN (?)', [gone.map(r => r.id)]);
  /* inbox first, then sent, then the rest — newest mail shows up quickly on the first import */
  const order = { inbox: 0, sent: 1, other: 2, archive: 3, junk: 4, trash: 5, drafts: 6 };
  return [...byId.values()].filter(f => seen.has(f.remote_id)).sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9));
}

/* ---------------------------------------------------------------- storing */
async function threadKey(uid, rec) {
  if (rec.thread_hint) return sha1(rec.thread_hint);
  const refs = [...refsOf(rec.references_hdr), ...(rec.in_reply_to ? [rec.in_reply_to] : [])];
  const look = [...new Set([...refs, ...(rec.message_id ? [rec.message_id] : [])])];
  if (look.length) {
    const [r] = await pool.query('SELECT thread_key FROM zoho_mail_messages WHERE user_id = ? AND message_id IN (?) LIMIT 1', [uid, look]);
    if (r.length) return r[0].thread_key;
  }
  if (rec.message_id) {   // a reply stored before this message (arrived out of order)
    const [r] = await pool.query('SELECT thread_key FROM zoho_mail_messages WHERE user_id = ? AND in_reply_to = ? LIMIT 1', [uid, rec.message_id]);
    if (r.length) return r[0].thread_key;
  }
  return sha1(refs[0] || rec.message_id || `nomid:${rec.remote_key}:${rec.folder_id}`);
}

/** keep a row inside MySQL's packet limit: trim the body (noted) rather than lose the message */
function fitBody(rec) {
  const room = Math.max(256 * 1024, packetMax - 512 * 1024);
  const size = () => Buffer.byteLength(rec.body_html || '') + Buffer.byteLength(rec.body_text || '') + Buffer.byteLength(rec.raw_pending || '');
  if (size() <= room) return;
  if (rec.raw_pending) rec.raw_pending = null;
  if (size() > room && rec.body_html) { rec.body_html = null; rec.body_note = 'Formatted version too large to store — showing plain text. Open in Zoho Mail for the original.'; }
  if (size() > room) { rec.body_text = rec.body_text.slice(0, Math.floor(room / 4)); rec.body_note = 'Email too large to store in full — the start is shown. Open in Zoho Mail for the rest.'; }
}

/**
 * store one message (insert, or re-key a row already known by its Message-ID). Returns 'added' | 'updated' | 'dup'.
 * rec: folder_id, remote_key, remote_uid?, remote_id?, message_id, in_reply_to, references_hdr, from_addr, from_name,
 *      to_addrs, cc_addrs, bcc_addrs, reply_to, subject, body_html, body_text, is_read, is_flagged, is_answered,
 *      sent_at, received_at, size_bytes, thread_hint?
 * atts: [{ filename, mime, size, content_id, inline, part_ref, data? }]
 */
export async function storeMessage(uid, cfg, folder, rec, atts = [], { uvChanged = false, notify = false } = {}) {
  const mine = myAddrs(cfg);
  rec.direction = folder.kind === 'sent' ? 'out' : folder.kind === 'inbox' ? 'in' : mine.has(lc(rec.from_addr)) ? 'out' : 'in';
  rec.snippet = snippetOf(rec.body_text) || null;
  fitBody(rec);

  /* already stored under another key? sent from Square (app:…) or before a UIDVALIDITY change */
  if (rec.message_id) {
    const prefix = rec.remote_key.split(':')[0];
    const [ex] = await pool.query(
      `SELECT id FROM zoho_mail_messages WHERE user_id = ? AND folder_id = ? AND message_id = ? AND (remote_key LIKE 'app:%' ${uvChanged ? 'OR remote_key NOT LIKE ?' : ''}) LIMIT 1`,
      uvChanged ? [uid, folder.id, rec.message_id, `${prefix}:%`] : [uid, folder.id, rec.message_id]);
    if (ex.length) {
      await pool.query('UPDATE zoho_mail_messages SET remote_key = ?, remote_uid = ?, remote_id = ?, raw_pending = NULL, remote_deleted = 0, is_read = ?, is_flagged = ?, received_at = ?, size_bytes = ? WHERE id = ?',
        [rec.remote_key, rec.remote_uid ?? null, rec.remote_id ?? null, rec.is_read ? 1 : 0, rec.is_flagged ? 1 : 0, rec.received_at, rec.size_bytes ?? null, ex[0].id]);
      const [[n]] = await pool.query('SELECT COUNT(*) n FROM zoho_mail_attachments WHERE message_pk = ?', [ex[0].id]);
      if (!n.n && atts.length) await insertAtts(pool, uid, ex[0].id, atts);
      return 'updated';
    }
  }
  rec.thread_key = await threadKey(uid, rec);
  return tx(async conn => {
    const [r] = await conn.query(
      `INSERT IGNORE INTO zoho_mail_messages (user_id, folder_id, remote_key, remote_uid, remote_id, message_id, in_reply_to, references_hdr, thread_key, direction,
         from_addr, from_name, to_addrs, cc_addrs, bcc_addrs, reply_to, subject, snippet, body_html, body_text, body_note, attach_count,
         is_read, is_flagged, is_answered, sent_at, received_at, size_bytes, raw_pending)
       VALUES (?,?,?,?,?,?,?,?,?,?, ?,?,?,?,?,?,?,?,?,?,?,?, ?,?,?,?,?,?,?)`,
      [uid, folder.id, rec.remote_key, rec.remote_uid ?? null, rec.remote_id ?? null, rec.message_id, rec.in_reply_to, rec.references_hdr, rec.thread_key, rec.direction,
        clip(rec.from_addr, 320), clip(rec.from_name, 255), rec.to_addrs || null, rec.cc_addrs || null, rec.bcc_addrs || null, clip(rec.reply_to, 500), clip(rec.subject, 1000), rec.snippet, rec.body_html || null, rec.body_text || null, rec.body_note || null,
        atts.filter(a => !a.inline).length, rec.is_read ? 1 : 0, rec.is_flagged ? 1 : 0, rec.is_answered ? 1 : 0, rec.sent_at, rec.received_at, rec.size_bytes ?? null, rec.raw_pending || null]);
    if (!r.affectedRows) return 'dup';
    await insertAtts(conn, uid, r.insertId, atts);
    await insertAddrs(conn, uid, r.insertId, rec);
    rec.id = r.insertId;
    return 'added';
  }).then(res => {
    /* a new email arrived: tell the person's open browsers (not on the first import, not for old mail, not spam / own mail) */
    if (res === 'added' && notify && rec.direction === 'in' && !['junk', 'trash', 'sent', 'drafts'].includes(folder.kind) && Date.now() - Date.parse(`${String(rec.received_at).replace(' ', 'T')}Z`) < 3 * 864e5)
      mailBus.emit('mail', uid, { id: rec.id, thread: rec.thread_key, fromName: rec.from_name, fromAddr: rec.from_addr, subject: rec.subject, snippet: rec.snippet, at: rec.received_at, folder: folder.name });
    return res;
  });
}
/** every address on the email, for exact contact matching (Client Master → Emails) */
const ADDR_RE = /[^\s<>,;:"'()\[\]]+@[^\s<>,;:"'()\[\]]+\.[a-z]{2,}/gi;
export const addrsIn = s => [...new Set((String(s || '').match(ADDR_RE) || []).map(a => a.toLowerCase().slice(0, 320)))];
async function insertAddrs(conn, uid, pk, rec) {
  const rows = [];
  for (const [role, v] of [['from', rec.from_addr], ['to', rec.to_addrs], ['cc', rec.cc_addrs], ['bcc', rec.bcc_addrs]]) for (const a of addrsIn(v)) rows.push([pk, uid, a, role]);
  if (rows.length) await conn.query('INSERT IGNORE INTO zoho_mail_addrs (message_pk, user_id, addr, role) VALUES ?', [rows]);
}
/** emails stored before the address index existed: index them once (runs in the background at start-up) */
export async function backfillAddrs() {
  for (;;) {
    const [rows] = await pool.query(`SELECT m.id, m.user_id, m.from_addr, m.to_addrs, m.cc_addrs, m.bcc_addrs FROM zoho_mail_messages m
      WHERE NOT EXISTS (SELECT 1 FROM zoho_mail_addrs a WHERE a.message_pk = m.id) AND (m.from_addr IS NOT NULL OR m.to_addrs <> '') LIMIT 500`);
    if (!rows.length) return;
    let done = 0;
    for (const r of rows) { await insertAddrs(pool, r.user_id, r.id, r); done++; }
    if (done < 500) {
      const [[left]] = await pool.query('SELECT COUNT(*) n FROM zoho_mail_messages m WHERE NOT EXISTS (SELECT 1 FROM zoho_mail_addrs a WHERE a.message_pk = m.id) AND (m.from_addr IS NOT NULL OR m.to_addrs <> \'\')');
      if (!left.n) return;
      const [[same]] = await pool.query('SELECT COUNT(*) n FROM zoho_mail_messages m WHERE m.id IN (?) AND NOT EXISTS (SELECT 1 FROM zoho_mail_addrs a WHERE a.message_pk = m.id)', [rows.map(r => r.id)]);
      if (same.n === rows.length) return;   // addresses that hold no valid email: nothing more to do
    }
  }
}
async function insertAtts(conn, uid, pk, atts) {
  const cap = Math.min(ATTACH_MAX, packetMax - 256 * 1024);
  for (const a of atts) {
    const data = a.data && a.data.length <= cap ? a.data : null;
    await conn.query('INSERT INTO zoho_mail_attachments (message_pk, user_id, filename, mime, size_bytes, content_id, inline_part, part_ref, data) VALUES (?,?,?,?,?,?,?,?,?)',
      [pk, uid, clip(a.filename || 'attachment', 255), clip(a.mime, 150), a.size ?? (a.data ? a.data.length : null), clip(a.content_id, 255), a.inline ? 1 : 0, clip(a.part_ref, 100), data]);
  }
}

/** a parsed MIME message → record + attachments */
export function fromParsed(p, extra = {}) {
  const from = addrList(p.from)[0] || {};
  const replyTo = addrList(p.replyTo);
  const atts = (p.attachments || []).map((a, i) => ({
    filename: a.filename || (a.contentType === 'message/rfc822' ? 'message.eml' : `attachment-${i + 1}`), mime: a.contentType, size: a.size ?? a.content?.length,
    content_id: a.contentId ? String(a.contentId).replace(/^<|>$/g, '') : null, inline: a.contentDisposition === 'inline' && !!a.contentId, part_ref: a.partId || null, data: a.content,
  }));
  return {
    rec: {
      message_id: normId(p.messageId), in_reply_to: normId(Array.isArray(p.inReplyTo) ? p.inReplyTo[0] : p.inReplyTo), references_hdr: refsOf(p.references).join(' ') || null,
      from_addr: lc(from.address) || null, from_name: from.name || null,
      to_addrs: fmtAddrs(addrList(p.to)), cc_addrs: fmtAddrs(addrList(p.cc)), bcc_addrs: fmtAddrs(addrList(p.bcc)), reply_to: fmtAddrs(replyTo) || null,
      subject: p.subject || '', body_html: typeof p.html === 'string' ? p.html : null, body_text: p.text || '',
      sent_at: p.date ? toSql(p.date) : null, ...extra,
    },
    atts,
  };
}

/* ---------------------------------------------------------------- IMAP sync */
async function syncImap(uid, cfg, stats, prog) {
  const cli = imapClient(cfg);
  cli.on('error', () => {});   // reported through the awaited calls
  await cli.connect();
  try {
    const list = await cli.list();
    const remote = list.filter(f => !(f.flags && (f.flags.has('\\Noselect') || f.flags.has('\\NonExistent')))).map(f => ({ remote_id: f.path, name: f.delimiter ? f.path.split(f.delimiter).join(' / ') : f.path, kind: kindOf(f.path, f.name, f.specialUse) }));
    const folders = await upsertFolders(uid, cfg, remote);
    for (const f of folders.filter(x => x.synced)) {
      await imapFolder(uid, cli, cfg, f, stats, prog);
      stats.folders++;
      await extendLock(uid);
    }
    const sent = folders.find(x => x.kind === 'sent');
    if (sent) await appendPendingSent(uid, cli, sent);
  } finally { await cli.logout().catch(() => cli.close()); }
}

async function imapFolder(uid, cli, cfg, f, stats, prog) {
  const box = await cli.mailboxOpen(f.remote_id, { readOnly: true });
  const uv = Number(box.uidValidity);
  const uvChanged = !!f.uidvalidity && Number(f.uidvalidity) !== uv;
  const since = cfg.history_from ? new Date(`${String(cfg.history_from).slice(0, 10)}T00:00:00Z`) : null;
  const serverUids = box.exists ? ((await cli.search(since ? { since } : { all: true }, { uid: true })) || []) : [];
  const serverSet = new Set(serverUids);
  const [rows] = await pool.query('SELECT id, remote_uid, is_read, is_flagged, is_answered, remote_deleted, received_at FROM zoho_mail_messages WHERE user_id = ? AND folder_id = ? AND remote_key LIKE ?', [uid, f.id, `${uv}:%`]);
  const have = new Map(rows.map(r => [Number(r.remote_uid), r]));
  const missing = serverUids.filter(u => !have.has(u)).sort((a, b) => b - a);

  for (let i = 0; i < missing.length; i += BATCH) {
    await prog({ folder: f.name, done: i, total: missing.length });
    await fetchStore(uid, cli, cfg, f, uv, missing.slice(i, i + BATCH), uvChanged, stats, !!f.synced_at && !uvChanged);
    if (i % (BATCH * 8) === 0) await extendLock(uid);
  }

  /* removed in Zoho → kept here, marked */
  const gone = rows.filter(r => !r.remote_deleted && !serverSet.has(Number(r.remote_uid)) && (!since || fromSql(r.received_at) >= since)).map(r => r.id);
  if (uvChanged) {   // rows of the old numbering that were not matched again
    const [old] = await pool.query("SELECT id FROM zoho_mail_messages WHERE user_id = ? AND folder_id = ? AND remote_deleted = 0 AND remote_key NOT LIKE ? AND remote_key NOT LIKE 'app:%'", [uid, f.id, `${uv}:%`]);
    gone.push(...old.map(r => r.id));
  }
  for (let i = 0; i < gone.length; i += 500) await pool.query('UPDATE zoho_mail_messages SET remote_deleted = 1 WHERE id IN (?)', [gone.slice(i, i + 500)]);
  stats.removed += gone.length;
  /* back in Zoho (restored) */
  const back = rows.filter(r => r.remote_deleted && serverSet.has(Number(r.remote_uid))).map(r => r.id);
  if (back.length) await pool.query('UPDATE zoho_mail_messages SET remote_deleted = 0 WHERE id IN (?)', [back]);

  /* read / flagged / answered changes made in Zoho */
  const known = serverUids.filter(u => have.has(u));
  if (known.length) {
    const range = known.length > 3000 ? `${known.sort((a, b) => a - b)[known.length - 3000]}:*` : '1:*';
    const ups = [];
    for await (const m of cli.fetch(range, { uid: true, flags: true }, { uid: true })) {
      const r = have.get(m.uid); if (!r) continue;
      const fl = m.flags || new Set();
      const seen = fl.has('\\Seen') ? 1 : 0, flag = fl.has('\\Flagged') ? 1 : 0, ans = fl.has('\\Answered') ? 1 : 0;
      if (seen !== r.is_read || flag !== r.is_flagged || ans !== r.is_answered) ups.push([seen, flag, ans, r.id]);
    }
    for (const u of ups) await pool.query('UPDATE zoho_mail_messages SET is_read = ?, is_flagged = ?, is_answered = ? WHERE id = ?', u);
    stats.updated += ups.length;
  }
  await pool.query('UPDATE zoho_mail_folders SET uidvalidity = ?, last_uid = ?, server_count = ?, synced_at = UTC_TIMESTAMP(), full_scan_at = UTC_TIMESTAMP() WHERE id = ?',
    [uv, serverUids.length ? Math.max(...serverUids) : f.last_uid || null, box.exists, f.id]);
  f.uidvalidity = uv;
}

async function fetchStore(uid, cli, cfg, f, uv, uids, uvChanged, stats, notify = false) {
  const meta = [];
  for await (const m of cli.fetch(uids.join(','), { uid: true, size: true, flags: true, internalDate: true, envelope: true }, { uid: true })) meta.push(m);
  const small = meta.filter(m => (m.size || 0) <= MB).map(m => m.uid);
  const sources = new Map();
  if (small.length) for await (const m of cli.fetch(small.join(','), { uid: true, source: true }, { uid: true })) sources.set(m.uid, m.source);
  for (const m of meta.sort((a, b) => b.uid - a.uid)) {
    let src = sources.get(m.uid);
    if (!src && (m.size || 0) <= MAX_MSG) src = (await cli.fetchOne(String(m.uid), { uid: true, source: true }, { uid: true }))?.source;
    const fl = m.flags || new Set();
    const base = { folder_id: f.id, remote_key: `${uv}:${m.uid}`, remote_uid: m.uid, is_read: fl.has('\\Seen'), is_flagged: fl.has('\\Flagged'), is_answered: fl.has('\\Answered'), received_at: toSql(m.internalDate || Date.now()), size_bytes: m.size || null };
    let rec, atts = [];
    if (src) {
      const p = await simpleParser(src, { skipImageLinks: true, skipTextLinks: true });
      ({ rec, atts } = fromParsed(p, base));
    } else {   // too large to download in full: keep the envelope so the record exists
      const e = m.envelope || {};
      const from = (e.from || [])[0] || {};
      const fa = l => (l || []).map(a => (a.name ? `${a.name} <${a.address}>` : a.address)).join(', ');
      rec = { ...base, message_id: normId(e.messageId), in_reply_to: normId(e.inReplyTo), references_hdr: null, from_addr: lc(from.address), from_name: from.name || null, to_addrs: fa(e.to), cc_addrs: fa(e.cc), bcc_addrs: fa(e.bcc), reply_to: fa(e.replyTo) || null,
        subject: e.subject || '', body_html: null, body_text: '', body_note: `Email of ${(m.size / MB).toFixed(1)} MB — too large to store. Open it in Zoho Mail.`, sent_at: e.date ? toSql(e.date) : null };
    }
    rec.sent_at = rec.sent_at || rec.received_at;
    const r = await storeMessage(uid, cfg, f, rec, atts, { uvChanged, notify });
    if (r === 'added') stats.added++; else if (r === 'updated') stats.updated++;
  }
}

/* mail sent from Square that Zoho did not file in Sent within SENT_GRACE_MIN → add it there */
async function appendPendingSent(uid, cli, sent) {
  const [rows] = await pool.query(`SELECT id, raw_pending, sent_at FROM zoho_mail_messages WHERE user_id = ? AND folder_id = ? AND remote_key LIKE 'app:%' AND raw_pending IS NOT NULL AND created_at < NOW() - INTERVAL ? MINUTE`   /* created_at is the server's local time */, [uid, sent.id, SENT_GRACE_MIN]);
  for (const r of rows) {
    try {
      await cli.append(sent.remote_id, r.raw_pending, ['\\Seen'], fromSql(r.sent_at));
      await pool.query('UPDATE zoho_mail_messages SET raw_pending = NULL WHERE id = ?', [r.id]);   // matched by Message-ID on the next run
    } catch (e) { console.warn('[mail] append to Sent failed', uid, e.message); }
  }
}

/* ---------------------------------------------------------------- Zoho Mail API sync */
const API_PAGE = 200;
const apiKind = t => ({ inbox: 'inbox', sent: 'sent', drafts: 'drafts', templates: 'drafts', outbox: 'drafts', spam: 'junk', trash: 'trash' }[lc(t)] || 'other');

async function apiAccount(uid) {
  const a = await getAccount(uid);
  if (!a) throw Object.assign(new Error('Connect your Zoho account first (Settings → Connect Zoho).'), { code: 'not_connected' });
  if (!a.mail_account_id) throw new Error('No Zoho Mail mailbox was found for this Zoho account.');
  return a;
}
async function syncApi(uid, cfg, stats, prog) {
  const a = await apiAccount(uid);
  const acc = a.mail_account_id;
  const fj = await zcall(uid, mailHost, `/api/accounts/${acc}/folders`);
  const remote = (fj.data || []).map(f => ({ remote_id: String(f.folderId), name: f.folderName || f.path || 'Folder', kind: apiKind(f.folderType || f.folderName) }));
  const folders = await upsertFolders(uid, cfg, remote);
  for (const f of folders.filter(x => x.synced)) {
    const full = !f.api_complete || !f.full_scan_at || Date.now() - fromSql(f.full_scan_at) > 24 * 3600e3;
    await apiFolder(uid, cfg, acc, f, full, stats, prog);
    stats.folders++;
    await extendLock(uid);
  }
}
async function apiFolder(uid, cfg, acc, f, full, stats, prog) {
  const [rows] = await pool.query('SELECT id, remote_id, is_read, is_flagged, remote_deleted FROM zoho_mail_messages WHERE user_id = ? AND folder_id = ? AND remote_key LIKE ?', [uid, f.id, 'api:%']);
  const have = new Map(rows.map(r => [r.remote_id, r]));
  const seen = new Set();
  const stopBelow = full ? 0 : Math.max(0, (+f.api_watermark || 0) - 6 * 3600e3);   // 6 h overlap
  const historyMs = cfg.history_from ? Date.parse(`${String(cfg.history_from).slice(0, 10)}T00:00:00Z`) : 0;
  let start = 1, newest = +f.api_watermark || 0, done = false, scanned = 0;
  while (!done) {
    const j = await zcall(uid, mailHost, `/api/accounts/${acc}/messages/view`, { query: { folderId: f.remote_id, start: String(start), limit: String(API_PAGE), sortorder: 'false', includeto: 'true' } });
    const page = j.data || [];
    for (const m of page) {
      const id = String(m.messageId), t = +m.receivedTime || +m.sentDateInGMT || Date.now();
      if (historyMs && t < historyMs) { done = true; break; }
      seen.add(id); newest = Math.max(newest, t);
      const ex = have.get(id);
      const read = String(m.status) === '1' || m.status === 'read' ? 1 : 0, flag = m.flagid && m.flagid !== 'flag_not_set' ? 1 : 0;
      if (ex) {
        if (ex.is_read !== read || ex.is_flagged !== flag || ex.remote_deleted) { await pool.query('UPDATE zoho_mail_messages SET is_read = ?, is_flagged = ?, remote_deleted = 0 WHERE id = ?', [read, flag, ex.id]); stats.updated++; }
        continue;
      }
      const r = await apiStoreOne(uid, cfg, acc, f, m, read, flag, t, !!f.api_complete);
      if (r === 'added') stats.added++; else if (r === 'updated') stats.updated++;
      await sleep(env.ZOHO_API_DELAY_MS ? +env.ZOHO_API_DELAY_MS : 120);   /* stay well inside Zoho's rate limits */
    }
    scanned += page.length;
    await prog({ folder: f.name, done: scanned, total: null });
    if (page.length < API_PAGE) done = true;
    if (!full && page.length && page.every(m => (+m.receivedTime || 0) < stopBelow)) done = true;
    start += API_PAGE;
    if (start % (API_PAGE * 10) === 1) await extendLock(uid);
  }
  if (full) {
    const gone = rows.filter(r => !r.remote_deleted && !seen.has(r.remote_id)).map(r => r.id);
    if (!historyMs) for (let i = 0; i < gone.length; i += 500) await pool.query('UPDATE zoho_mail_messages SET remote_deleted = 1 WHERE id IN (?)', [gone.slice(i, i + 500)]);
    if (!historyMs) stats.removed += gone.length;
  }
  await pool.query(`UPDATE zoho_mail_folders SET api_watermark = ?, synced_at = UTC_TIMESTAMP() ${full ? ', api_complete = 1, full_scan_at = UTC_TIMESTAMP(), server_count = ?' : ''} WHERE id = ?`, full ? [newest || null, seen.size, f.id] : [newest || null, f.id]);
}
async function apiStoreOne(uid, cfg, acc, f, m, read, flag, t, notify = false) {
  const id = String(m.messageId);
  const base = `/api/accounts/${acc}/folders/${encodeURIComponent(f.remote_id)}/messages/${encodeURIComponent(id)}`;
  let html = '';
  try { html = (await zcall(uid, mailHost, `${base}/content`, { query: { includeBlockContent: 'true' } })).data?.content || ''; } catch (e) { if (e.zohoStatus !== 404) throw e; }
  let atts = [];
  if (String(m.hasAttachment) === '1') {
    try { const ai = await zcall(uid, mailHost, `${base}/attachmentinfo`); atts = (ai.data?.attachments || []).map(x => ({ filename: x.attachmentName, mime: null, size: +x.attachmentSize || null, part_ref: String(x.attachmentId), inline: false })); } catch { /* listed again on the next full comparison */ }
  }
  const text = decodeEnt(html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ').replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
  const fromRaw = decodeEnt(m.fromAddress || m.sender || ''), fm = /<([^>]+)>/.exec(fromRaw);
  const rec = {
    folder_id: f.id, remote_key: `api:${id}`, remote_id: id, message_id: null, in_reply_to: null, references_hdr: null, thread_hint: `z:${m.threadId || id}`,   /* Zoho's thread id is the first message's id */
    from_addr: lc(fm ? fm[1] : fromRaw), from_name: decodeEnt(m.sender || '').replace(/<[^>]*>/g, '').trim() || null,
    to_addrs: decodeEnt(m.toAddress || ''), cc_addrs: decodeEnt(m.ccAddress && m.ccAddress !== 'Not Provided' ? m.ccAddress : ''), bcc_addrs: '', reply_to: null,
    subject: decodeEnt(m.subject || ''), body_html: html || null, body_text: text || decodeEnt(m.summary || ''),
    is_read: read, is_flagged: flag, is_answered: 0, received_at: toSql(t), sent_at: toSql(+m.sentDateInGMT || t), size_bytes: +m.size || null,
  };
  return storeMessage(uid, cfg, f, rec, atts, { notify });
}

/* ---------------------------------------------------------------- running a sync */
async function lock(uid) {
  const [r] = await pool.query("UPDATE zoho_mail_configs SET lock_until = UTC_TIMESTAMP() + INTERVAL ? MINUTE, lock_by = ?, status = 'running' WHERE user_id = ? AND (lock_until IS NULL OR lock_until < UTC_TIMESTAMP())", [LOCK_MIN, WORKER, uid]);
  return r.affectedRows === 1;
}
const extendLock = uid => pool.query('UPDATE zoho_mail_configs SET lock_until = UTC_TIMESTAMP() + INTERVAL ? MINUTE WHERE user_id = ? AND lock_by = ?', [LOCK_MIN, uid, WORKER]);

const running = new Set();
const pendingPush = new Set();   // new mail announced while a run was busy: run again right after
export const isRunning = uid => running.has(uid);

/** synchronise one person's mailbox now. Never throws; the outcome is saved on the config row and in zoho_mail_sync_runs. */
export async function syncUser(uid, trigger = 'schedule') {
  if (running.has(uid)) return { skipped: 'running' };
  running.add(uid);
  try {
    const cfg = await loadConfig(uid);
    if (!cfg) return { skipped: 'no-config' };
    if (!await lock(uid)) return { skipped: 'running' };
    const [run] = await pool.query('INSERT INTO zoho_mail_sync_runs (user_id, trigger_src, started_at) VALUES (?,?, UTC_TIMESTAMP())', [uid, trigger]);
    const stats = { added: 0, updated: 0, removed: 0, folders: 0 };
    let lastProg = 0;
    const prog = async p => { if (Date.now() - lastProg < 1500) return; lastProg = Date.now(); await pool.query('UPDATE zoho_mail_configs SET progress = ? WHERE user_id = ?', [JSON.stringify({ ...p, added: stats.added }), uid]).catch(() => {}); };
    try {
      if (cfg.mode === 'api' && !await getAccount(uid)) {   /* OAuth chosen but "Connect Zoho" not done yet: wait, it is not a failure */
        await pool.query("UPDATE zoho_mail_configs SET status = 'connect', last_error = NULL, fail_count = 0, progress = NULL, next_sync_at = UTC_TIMESTAMP() + INTERVAL 1 DAY, lock_until = NULL, lock_by = NULL WHERE user_id = ?", [uid]);
        await pool.query("UPDATE zoho_mail_sync_runs SET finished_at = UTC_TIMESTAMP(), status = 'skipped', error = 'Zoho not connected yet' WHERE id = ?", [run.insertId]);
        return { ok: false, connect: true };
      }
      if (cfg.mode === 'api') await syncApi(uid, cfg, stats, prog); else await syncImap(uid, cfg, stats, prog);
      await pool.query(`UPDATE zoho_mail_configs SET status = 'ok', last_error = NULL, fail_count = 0, progress = NULL, last_sync_at = UTC_TIMESTAMP(), last_ok_at = UTC_TIMESTAMP(),
          next_sync_at = UTC_TIMESTAMP() + INTERVAL sync_minutes MINUTE, lock_until = NULL, lock_by = NULL WHERE user_id = ?`, [uid]);
      await pool.query("UPDATE zoho_mail_sync_runs SET finished_at = UTC_TIMESTAMP(), status = 'ok', added = ?, updated = ?, removed = ?, folders = ? WHERE id = ?", [stats.added, stats.updated, stats.removed, stats.folders, run.insertId]);
      if (stats.added || stats.updated || stats.removed) mailBus.emit('changed', uid, { added: stats.added, updated: stats.updated });
      return { ok: true, ...stats };
    } catch (e) {
      if (!e.certText && isCertError(e)) e.certText = cfg.mode === 'api' ? await explainCert(e, new URL(mailHost(cfg.dc)).host, 443) : await explainCert(e, cfg.imap_host, cfg.imap_port);
      const fe = friendlyError(e);
      /* back off: wrong password → hourly (Zoho locks accounts after repeated failures); otherwise doubling up to 30 min */
      const wait = fe.auth ? 60 : Math.min(30, Math.max(1, cfg.sync_minutes) * 2 ** Math.min(4, cfg.fail_count));
      await pool.query(`UPDATE zoho_mail_configs SET status = ?, last_error = ?, fail_count = fail_count + 1, progress = NULL, last_sync_at = UTC_TIMESTAMP(),
          next_sync_at = UTC_TIMESTAMP() + INTERVAL ? MINUTE, lock_until = NULL, lock_by = NULL WHERE user_id = ?`, [fe.auth ? 'auth' : 'error', clip(fe.text, 1000), wait, uid]);
      await pool.query("UPDATE zoho_mail_sync_runs SET finished_at = UTC_TIMESTAMP(), status = 'error', added = ?, updated = ?, removed = ?, folders = ?, error = ? WHERE id = ?", [stats.added, stats.updated, stats.removed, stats.folders, clip(fe.text, 1000), run.insertId]);
      if (!fe.auth) console.warn(`[mail] sync user ${uid}:`, e.message);
      return { ok: false, error: fe.text, ...stats };
    }
  } finally {
    running.delete(uid);
    if (pendingPush.delete(uid)) setTimeout(() => { syncUser(uid, 'push').catch(() => {}); }, 1000);
  }
}

/** ask for a run soon (after saving settings, sending, or "Sync now") */
export async function kick(uid, trigger = 'manual', delayMs = 0) {
  await pool.query('UPDATE zoho_mail_configs SET next_sync_at = UTC_TIMESTAMP() + INTERVAL ? SECOND WHERE user_id = ?', [Math.round(delayMs / 1000), uid]);
  if (!delayMs) setImmediate(() => { syncUser(uid, trigger).catch(() => {}); });
}

/** background worker: runs every person's sync when it is due */
export function startMailSync() {
  if (env.MAIL_SYNC === 'off') { console.log('[mail] automatic sync is off (MAIL_SYNC=off)'); return; }
  readPacketLimit();
  pool.query("UPDATE zoho_mail_configs SET lock_until = NULL, lock_by = NULL, status = IF(status = 'running', 'ok', status) WHERE lock_by LIKE ?", [`${os.hostname()}:%`]).catch(() => {});
  const tick = async () => {
    try {
      const free = MAX_PARALLEL - running.size;
      if (free <= 0) return;
      const [due] = await pool.query(`SELECT user_id FROM zoho_mail_configs WHERE sync_enabled = 1 AND (next_sync_at IS NULL OR next_sync_at <= UTC_TIMESTAMP())
          AND (lock_until IS NULL OR lock_until < UTC_TIMESTAMP()) ORDER BY next_sync_at LIMIT ?`, [free + running.size]);
      due.map(r => r.user_id).filter(u => !running.has(u)).slice(0, free).forEach(u => { syncUser(u, 'schedule').catch(() => {}); });
    } catch (e) { if (!/ECONNREFUSED/.test(e.message)) console.warn('[mail] scheduler', e.message); }
  };
  setInterval(tick, (+env.MAIL_SYNC_TICK_SECONDS || 20) * 1000).unref();
  setTimeout(tick, 3000).unref();
  backfillAddrs().catch(e => console.warn('[mail] address index', e.message));
  if (env.MAIL_IDLE !== 'off') { setTimeout(reconcileWatchers, 5000).unref(); setInterval(reconcileWatchers, 60e3).unref(); }
}

/* ---------------------------------------------------------------- new mail within seconds (IMAP IDLE)
   One quiet IMAP connection per app-password mailbox waits on the Inbox. When Zoho announces a new email the
   mailbox is synchronised at once, so the person's notification appears within seconds instead of at the next
   scheduled check. The scheduled checks keep running as the safety net. MAIL_IDLE=off turns this off. */
const watchers = new Map();   // uid → { key, cli, stopped, retry }
const IDLE_MAX = +env.MAIL_IDLE_MAX || 200;
function pushSync(uid) { if (running.has(uid)) pendingPush.add(uid); else syncUser(uid, 'push').catch(() => {}); }
function stopWatcher(uid) {
  const w = watchers.get(uid); if (!w) return;
  w.stopped = true; watchers.delete(uid);
  if (w.cli) w.cli.logout().catch(() => { try { w.cli.close(); } catch { /* gone */ } });
}
function startWatcher(cfg, key) {
  const uid = cfg.user_id, w = { key, cli: null, stopped: false, retry: 0 };
  watchers.set(uid, w);
  const connect = async () => {
    if (w.stopped) return;
    let cli;
    try { cli = imapClient(cfg); } catch { stopWatcher(uid); return; }
    w.cli = cli;
    let t = null;
    cli.on('error', () => {});
    cli.on('exists', () => { clearTimeout(t); t = setTimeout(() => pushSync(uid), 1500); });
    cli.on('close', () => { if (w.stopped || w.cli !== cli) return; w.retry++; setTimeout(connect, Math.min(300e3, 5e3 * 2 ** Math.min(6, w.retry))).unref(); });
    try { await cli.connect(); await cli.mailboxOpen('INBOX'); w.retry = 0; }
    catch (e) {
      if (friendlyError(e).auth) { stopWatcher(uid); return; }   // wrong password: the scheduled sync reports it
      try { cli.close(); } catch { /* close handler retries */ }
    }
  };
  connect();
}
async function reconcileWatchers() {
  try {
    const [rows] = await pool.query("SELECT * FROM zoho_mail_configs WHERE mode = 'imap' AND sync_enabled = 1 AND status NOT IN ('auth') AND app_password IS NOT NULL ORDER BY user_id LIMIT ?", [IDLE_MAX]);
    const want = new Map(rows.map(c => [c.user_id, c]));
    for (const uid of [...watchers.keys()]) if (!want.has(uid)) stopWatcher(uid);
    for (const c of rows) {
      const key = [c.imap_host, c.imap_port, c.login_user, c.email, c.app_password].join('|');
      const w = watchers.get(c.user_id);
      if (w && w.key === key) continue;
      if (w) stopWatcher(c.user_id);
      startWatcher(c, key);
    }
  } catch (e) { if (!/ECONNREFUSED/.test(e.message)) console.warn('[mail] instant sync', e.message); }
}
export const watcherCount = () => watchers.size;

/* ---------------------------------------------------------------- actions in Zoho (flags, delete, send) */
async function withImap(cfg, fn) {
  const cli = imapClient(cfg);
  cli.on('error', () => {});
  await cli.connect();
  try { return await fn(cli); } finally { await cli.logout().catch(() => cli.close()); }
}
/** rows: [{ remote_uid, remote_id, folder remote_id (fpath) }] grouped by folder */
const byFolder = rows => rows.reduce((m, r) => (m[r.fpath] = m[r.fpath] || []).push(r) && m, {});

export async function remoteFlags(uid, cfg, rows, { read, flagged, answered }) {
  rows = rows.filter(r => !String(r.remote_key).startsWith('app:'));
  if (!rows.length) return;
  if (cfg.mode === 'api') {
    const acc = (await apiAccount(uid)).mail_account_id, ids = rows.map(r => r.remote_id).filter(Boolean);
    if (read !== undefined) await zcall(uid, mailHost, `/api/accounts/${acc}/updatemessage`, { method: 'PUT', body: { mode: read ? 'markAsRead' : 'markAsUnread', messageId: ids } });
    if (flagged !== undefined) await zcall(uid, mailHost, `/api/accounts/${acc}/updatemessage`, { method: 'PUT', body: { mode: 'setFlag', flagid: flagged ? 'important' : 'flag_not_set', messageId: ids } });
    return;
  }
  await withImap(cfg, async cli => {
    for (const [path, list] of Object.entries(byFolder(rows))) {
      const lk = await cli.getMailboxLock(path);
      try {
        const set = list.map(r => r.remote_uid).join(',');
        if (read !== undefined) await (read ? cli.messageFlagsAdd(set, ['\\Seen'], { uid: true }) : cli.messageFlagsRemove(set, ['\\Seen'], { uid: true }));
        if (flagged !== undefined) await (flagged ? cli.messageFlagsAdd(set, ['\\Flagged'], { uid: true }) : cli.messageFlagsRemove(set, ['\\Flagged'], { uid: true }));
        if (answered) await cli.messageFlagsAdd(set, ['\\Answered'], { uid: true });
      } finally { lk.release(); }
    }
  });
}
/** download an attachment that was too large to store */
export async function remoteAttachment(uid, cfg, att) {
  if (cfg.mode === 'api') {
    const acc = (await apiAccount(uid)).mail_account_id;
    const { buf } = await zcallRaw(uid, mailHost, `/api/accounts/${acc}/folders/${encodeURIComponent(att.fpath)}/messages/${encodeURIComponent(att.remote_id)}/attachments/${encodeURIComponent(att.part_ref)}`);
    return buf;
  }
  return withImap(cfg, async cli => {
    const lk = await cli.getMailboxLock(att.fpath, { readOnly: true });
    try {
      const msg = await cli.fetchOne(String(att.remote_uid), { uid: true, source: true }, { uid: true });
      if (!msg?.source) throw new Error('This email is no longer in Zoho Mail.');
      const p = await simpleParser(msg.source);
      const a = (p.attachments || []).find(x => x.filename === att.filename && (!att.size_bytes || Math.abs((x.size || 0) - att.size_bytes) < 16)) || (p.attachments || []).find(x => x.filename === att.filename);
      if (!a) throw new Error('The attachment was not found in the email.');
      return a.content;
    } finally { lk.release(); }
  });
}

/** send an email as this person. Stored at once in their Sent folder (direction 'out'). */
export async function sendAs(uid, cfg, msg) {
  const from = { name: cfg.display_name || msg.fromName || '', address: cfg.email };
  if (cfg.mode === 'api') {
    if (msg.attachments?.length) throw Object.assign(new Error('Attachments can be sent with the app-password connection. Remove them, or switch the connection type in Settings.'), { status: 400 });
    const acc = (await apiAccount(uid)).mail_account_id;
    await zcall(uid, mailHost, `/api/accounts/${acc}/messages`, { method: 'POST', body: { fromAddress: cfg.email, toAddress: msg.to, ccAddress: msg.cc || undefined, bccAddress: msg.bcc || undefined, subject: msg.subject, content: msg.html, mailFormat: 'html', askReceipt: 'no' } });
    kick(uid, 'send', 15000);   // Zoho files API-sent mail in Sent; it is stored on the next run
    return { stored: false };
  }
  const mail = new MailComposer({
    from, to: msg.to, cc: msg.cc || undefined, bcc: msg.bcc || undefined, subject: msg.subject, html: msg.html, text: msg.text,
    inReplyTo: msg.inReplyTo || undefined, references: msg.references || undefined,
    attachments: (msg.attachments || []).map(a => ({ filename: a.name, contentType: a.type || undefined, content: Buffer.from(a.data, 'base64') })),
  }).compile();
  const raw = await mail.build();              // what recipients get: no Bcc header
  mail.keepBcc = true;
  const rawCopy = await mail.build();          // the Sent copy keeps Bcc, like Zoho's own Sent folder
  const messageId = mail.messageId();
  const t = smtpTransport(cfg);
  try { await t.sendMail({ envelope: mail.getEnvelope(), raw }); }
  catch (e) {
    const ct = await explainCert(e, cfg.smtp_host, cfg.smtp_port);
    if (ct) throw Object.assign(new Error(`The email was not sent. ${ct}`), { status: 502 });
    if (friendlyError(e).auth) throw Object.assign(new Error('Zoho refused to send with your app password. Check it in Settings → Mailbox sign-in.'), { status: 409, code: 'auth' });
    throw Object.assign(new Error(`The email was not sent: ${friendlyError(e).text}`), { status: 502 });
  } finally { t.close(); }

  /* store it now so it is never missed, even before Zoho files it */
  const [[sent]] = await pool.query("SELECT * FROM zoho_mail_folders WHERE user_id = ? AND kind = 'sent' AND present = 1 ORDER BY id LIMIT 1", [uid]);
  let stored = false;
  if (sent) {
    const p = await simpleParser(rawCopy);
    const now = toSql(new Date());
    const { rec, atts } = fromParsed(p, { folder_id: sent.id, remote_key: `app:${crypto.randomUUID()}`, is_read: 1, is_flagged: 0, is_answered: 0, received_at: now, size_bytes: rawCopy.length });
    rec.message_id = normId(messageId); rec.sent_at = now; rec.raw_pending = rawCopy.toString('utf8');
    await storeMessage(uid, cfg, sent, rec, atts);
    stored = true;
  }
  if (msg.replyToPk) {   /* mark the original as answered, here and in Zoho */
    await pool.query('UPDATE zoho_mail_messages SET is_answered = 1 WHERE id = ? AND user_id = ?', [msg.replyToPk, uid]);
    const [o] = await pool.query('SELECT m.id, m.remote_uid, m.remote_id, m.remote_key, f.remote_id fpath FROM zoho_mail_messages m JOIN zoho_mail_folders f ON f.id = m.folder_id WHERE m.id = ? AND m.user_id = ?', [msg.replyToPk, uid]);
    await remoteFlags(uid, cfg, o, { answered: true }).catch(() => {});
  }
  kick(uid, 'send', 20000);
  return { stored, messageId };
}

/* ---------------------------------------------------------------- folders and moving (Inbox → custom folders, Move to…) */
/** create a folder in the mailbox; returns { remote_id, name } */
export async function remoteFolderCreate(uid, cfg, name, parent) {
  if (cfg.mode === 'api') {
    const acc = (await apiAccount(uid)).mail_account_id;
    const j = await zcall(uid, mailHost, `/api/accounts/${acc}/folders`, { method: 'POST', body: { folderName: name, ...(parent ? { parentFolderId: parent.remote_id } : {}) } });
    return { remote_id: String(j.data?.folderId || ''), name: j.data?.folderName || name };
  }
  return withImap(cfg, async cli => {
    const path = parent ? `${parent.remote_id}${(await cli.list()).find(f => f.path === parent.remote_id)?.delimiter || '/'}${name}` : name;
    const r = await cli.mailboxCreate(path);
    try { await cli.mailboxSubscribe(r.path || path); } catch { /* not every server needs it */ }
    return { remote_id: r.path || path, name };
  });
}
export async function remoteFolderRename(uid, cfg, folder, name) {
  if (cfg.mode === 'api') {
    const acc = (await apiAccount(uid)).mail_account_id;
    await zcall(uid, mailHost, `/api/accounts/${acc}/folders/${folder.remote_id}`, { method: 'PUT', body: { mode: 'rename', folderName: name } });
    return { remote_id: folder.remote_id };
  }
  return withImap(cfg, async cli => {
    const list = await cli.list(), me = list.find(f => f.path === folder.remote_id), d = me?.delimiter || '/';
    const parts = String(folder.remote_id).split(d); parts[parts.length - 1] = name;
    const r = await cli.mailboxRename(folder.remote_id, parts.join(d));
    return { remote_id: r.newPath || parts.join(d) };
  });
}
export async function remoteFolderDelete(uid, cfg, folder) {
  if (cfg.mode === 'api') { const acc = (await apiAccount(uid)).mail_account_id; await zcall(uid, mailHost, `/api/accounts/${acc}/folders/${folder.remote_id}`, { method: 'DELETE' }); return; }
  await withImap(cfg, cli => cli.mailboxDelete(folder.remote_id));
}
/** move messages to another folder. rows: [{ id, remote_uid, remote_id, remote_key, fpath }]. Returns [{ id, remote_uid, remote_key } | { id, refetch: true }] */
export async function remoteMove(uid, cfg, rows, dest) {
  rows = rows.filter(r => !String(r.remote_key).startsWith('app:'));
  if (!rows.length) return [];
  if (cfg.mode === 'api') {
    const acc = (await apiAccount(uid)).mail_account_id;
    await zcall(uid, mailHost, `/api/accounts/${acc}/updatemessage`, { method: 'PUT', body: { mode: 'moveMessage', destfolderId: dest.remote_id, messageId: rows.map(r => r.remote_id).filter(Boolean) } });
    return rows.map(r => ({ id: r.id, remote_uid: r.remote_uid, remote_key: r.remote_key }));
  }
  const out = [];
  await withImap(cfg, async cli => {
    for (const [path, list] of Object.entries(byFolder(rows))) {
      const lk = await cli.getMailboxLock(path);
      try {
        const res = await cli.messageMove(list.map(r => r.remote_uid).join(','), dest.remote_id, { uid: true });
        const map = res && res.uidMap, uv = res && res.uidValidity;
        for (const r of list) {
          const nu = map && map.get ? map.get(Number(r.remote_uid)) : null;
          out.push(nu && uv ? { id: r.id, remote_uid: nu, remote_key: `${uv}:${nu}` } : { id: r.id, refetch: true });
        }
      } finally { lk.release(); }
    }
  });
  return out;
}
