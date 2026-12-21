/* Mailbox → Zoho Mail: each signed-in person's own Zoho mailbox, stored in MySQL.
   Every query is limited to req.user.id — nobody can read or change another person's mail or settings
   (a Super Admin sees only the sync status overview, never message content). */
import { Router } from 'express';
import { pool } from '../db.js';
import { seal, open, redirectUri, serverClientConfigured, getAccount } from '../zoho.js';
import { PRESETS, loadConfig, testImap, friendlyError, kick, isRunning, remoteFlags, remoteAttachment, sendAs, remoteFolderCreate, remoteFolderRename, remoteFolderDelete, remoteMove } from '../mailsync.js';
import { mailBus } from '../mailevents.js';

export const mailboxRouter = Router();

const DCS = ['in', 'com', 'eu', 'com.au', 'jp', 'ca', 'sa', 'uk', 'com.cn'];
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/;
const bad = (res, error, extra = {}) => res.status(400).json({ error, ...extra });
const fail = (res, e) => { const fe = e.status ? { text: e.message } : friendlyError(e); res.status(e.status || (fe.auth ? 409 : 502)).json({ error: fe.text, code: e.code || (fe.auth ? 'auth' : undefined) }); };
const wrap = fn => async (req, res) => { try { await fn(req, res); } catch (e) { console.error('[mailbox]', e); fail(res, e); } };

/* internal staff only — client portal accounts have no mailbox here */
mailboxRouter.use('/mailbox', (req, res, next) => (/^client/.test(req.user.role_id) ? res.status(403).json({ error: 'The mailbox is for Voltech staff accounts.' }) : next()));

/* ---------------------------------------------------------------- settings */
const publicConfig = (c, acc, oc) => c && ({
  mode: c.mode, email: c.email, displayName: c.display_name || '', aliases: c.aliases || '', loginUser: c.login_user || '', hasPassword: !!c.app_password,
  accountType: c.account_type, dc: c.dc, imapHost: c.imap_host, imapPort: c.imap_port, smtpHost: c.smtp_host, smtpPort: c.smtp_port,
  clientId: oc?.client_id || c.client_id || '', hasClientSecret: !!(oc?.client_secret || c.client_secret), syncEnabled: !!c.sync_enabled, syncMinutes: c.sync_minutes, includeJunk: !!c.include_junk,
  historyFrom: c.history_from ? String(c.history_from).slice(0, 10) : '', verifiedAt: c.verified_at, status: c.status, lastError: c.last_error,
  oauth: { connected: !!acc, email: acc?.email || null },
});
mailboxRouter.get('/mailbox/config', wrap(async (req, res) => {
  const c = await loadConfig(req.user.id), acc = await getAccount(req.user.id);
  const [[oc]] = await pool.query('SELECT client_id, client_secret, dc FROM zoho_oauth_clients WHERE user_id = ?', [req.user.id]);
  res.json({
    config: publicConfig(c, acc, oc), oauthConnected: !!acc, oauthEmail: acc?.email || null,
    defaults: { email: req.user.email, displayName: req.user.name, presets: Object.fromEntries(DCS.map(d => [d, { org: PRESETS.org(d), personal: PRESETS.personal(d) }])) },
    redirectUri: redirectUri(), serverClient: serverClientConfigured(),
  });
}));

/** validate the form → the row to save. `prev` supplies stored secrets the form left blank. */
function readForm(b, prev) {
  const mode = b.mode === 'api' ? 'api' : 'imap';
  const email = String(b.email || '').trim().toLowerCase();
  const dc = DCS.includes(b.dc) ? b.dc : 'in';
  const type = ['org', 'personal', 'custom'].includes(b.accountType) ? b.accountType : 'org';
  const hosts = type === 'custom' ? { imap: String(b.imapHost || '').trim(), smtp: String(b.smtpHost || '').trim() } : PRESETS[type](dc);
  const row = {
    mode, email, display_name: String(b.displayName || '').trim().slice(0, 150) || null,
    aliases: String(b.aliases || '').split(/[,;\s]+/).map(s => s.trim().toLowerCase()).filter(s => EMAIL.test(s)).join(', ').slice(0, 1000) || null,
    login_user: String(b.loginUser || '').trim() || email, account_type: type, dc,
    imap_host: hosts.imap, imap_port: Math.min(65535, Math.max(1, +b.imapPort || 993)), smtp_host: hosts.smtp, smtp_port: Math.min(65535, Math.max(1, +b.smtpPort || 465)),
    client_id: String(b.clientId || '').trim().slice(0, 120) || null,
    sync_enabled: b.syncEnabled === false ? 0 : 1, sync_minutes: Math.min(60, Math.max(1, Math.round(+b.syncMinutes || 2))), include_junk: b.includeJunk ? 1 : 0,
    history_from: /^\d{4}-\d{2}-\d{2}$/.test(b.historyFrom || '') ? b.historyFrom : null,
  };
  const pass = String(b.appPassword || '').replace(/\s+/g, '');   // Zoho shows app passwords in groups of four
  const secret = String(b.clientSecret || '').trim();
  if (mode === 'imap') {
    if (!EMAIL.test(email)) return { error: 'Enter your Zoho email address, like name@voltechhr.in.' };
    if (!pass && !prev?.app_password) return { error: 'Enter the app password you created in Zoho (Accounts → Security → App Passwords).' };
    if (!/^[a-z0-9.-]+$/i.test(row.imap_host) || !/^[a-z0-9.-]+$/i.test(row.smtp_host)) return { error: 'Enter the IMAP and SMTP server names.' };
  } else if (email && !EMAIL.test(email)) return { error: 'Enter a valid email address, or leave it empty to use the Zoho account’s own.' };
  if (row.client_id && !secret && !((prev?.client_secret && prev.client_id === row.client_id) || (prev?.oc && prev.oc.client_id === row.client_id))) return { error: 'Enter the Client Secret for this Client ID.' };
  if (mode === 'api' && !row.client_id && !prev?.oc && !serverClientConfigured()) return { error: 'Zoho OAuth needs a Zoho API client. Enter your Client ID and Client Secret (Zoho API Console → Add client → Server-based Applications), or use “Zoho email + app password” instead.' };
  if (mode === 'api' && !redirectUri()) return { error: 'The server address is not set: add APP_URL=http://localhost:4000 (your Square address) to backend\\.env and restart Square.' };
  if (!row.client_id && secret) return { error: 'Enter the Client ID that goes with this Client Secret.' };
  return { row, pass, secret };
}

/* sign in with the settings on the form, without saving */
mailboxRouter.post('/mailbox/config/test', wrap(async (req, res) => {
  const prev = await loadConfig(req.user.id);
  const f = readForm({ ...req.body, mode: 'imap' }, prev);
  if (f.error) return bad(res, f.error);
  const pass = f.pass || (prev?.app_password ? open(prev.app_password) : '');
  try { res.json({ ok: true, ...(await testImap(f.row, pass)) }); }
  catch (e) { const fe = friendlyError(e); res.status(400).json({ error: fe.text, code: fe.auth ? 'auth' : 'connect' }); }
}));

mailboxRouter.put('/mailbox/config', wrap(async (req, res) => {
  const uid = req.user.id, prev = await loadConfig(uid);
  const [[oc]] = await pool.query('SELECT client_id, client_secret, dc FROM zoho_oauth_clients WHERE user_id = ?', [uid]);
  if (prev) prev.oc = oc; 
  const f = readForm(req.body || {}, prev || { oc });
  if (f.error) return bad(res, f.error);
  const { row } = f;
  if (row.mode === 'api' && !row.email) row.email = (await getAccount(uid))?.email || prev?.email || req.user.email;

  /* a different mailbox: the stored emails belong to the old one — replace them only when the person agrees */
  const switching = prev && (prev.mode !== row.mode || prev.email !== row.email);
  if (switching) {
    const [[n]] = await pool.query('SELECT COUNT(*) n FROM zoho_mail_messages WHERE user_id = ?', [uid]);
    if (n.n && !req.body.confirmSwitch) return res.status(409).json({ code: 'switch', count: n.n, error: `Square holds ${n.n.toLocaleString('en-IN')} emails from ${prev.email}${prev.mode !== row.mode ? ' (other connection type)' : ''}. They stay stored under “Previous mailbox”; the emails of ${row.email} are fetched next.` });
  }

  /* app password: prove it works before saving it */
  let test = null;
  if (row.mode === 'imap' && (f.pass || !prev?.verified_at || prev.imap_host !== row.imap_host || prev.login_user !== row.login_user || prev.imap_port !== row.imap_port || prev.smtp_host !== row.smtp_host)) {
    const pass = f.pass || open(prev.app_password);
    try { test = await testImap(row, pass); }
    catch (e) { const fe = friendlyError(e); return res.status(400).json({ error: fe.text, code: fe.auth ? 'auth' : 'connect' }); }
  }

  /* the emails of the old mailbox stay stored (they can't be deleted), set apart as "Previous mailbox" */
  if (switching) await pool.query("UPDATE zoho_mail_folders SET remote_id = LEFT(CONCAT('old:', DATE_FORMAT(UTC_TIMESTAMP(), '%Y%m%d%H%i%s'), ':', remote_id), 255), present = 0, synced = 0 WHERE user_id = ? AND remote_id NOT LIKE 'old:%'", [uid]);
  const vals = {
    ...row,
    app_password: f.pass ? seal(f.pass) : prev?.app_password || null,
    client_id: null, client_secret: null,   // kept in zoho_oauth_clients (shared with Zoho Cliq)
  };
  if (row.client_id) {
    const sec = f.secret ? seal(f.secret) : oc && oc.client_id === row.client_id ? oc.client_secret : prev?.client_id === row.client_id ? prev.client_secret : null;
    if (sec) await pool.query('INSERT INTO zoho_oauth_clients (user_id, client_id, client_secret, dc) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE client_id = VALUES(client_id), client_secret = VALUES(client_secret), dc = VALUES(dc)', [uid, row.client_id, sec, row.dc]);
  } else if (row.mode === 'api' && oc) await pool.query('UPDATE zoho_oauth_clients SET dc = ? WHERE user_id = ?', [row.dc, uid]);
  const cols = Object.keys(vals);
  await pool.query(`INSERT INTO zoho_mail_configs (user_id, ${cols.join(', ')}, status, next_sync_at${test ? ', verified_at' : ''}) VALUES (?, ${cols.map(() => '?').join(', ')}, 'new', UTC_TIMESTAMP()${test ? ', UTC_TIMESTAMP()' : ''})
    ON DUPLICATE KEY UPDATE ${cols.map(c => `${c} = VALUES(${c})`).join(', ')}, fail_count = 0, last_error = NULL, status = IF(status = 'running', status, 'new'), next_sync_at = UTC_TIMESTAMP()${test ? ', verified_at = UTC_TIMESTAMP()' : ''}`,
    [uid, ...cols.map(c => vals[c])]);
  if (row.mode === 'api' && !await getAccount(uid)) await pool.query("UPDATE zoho_mail_configs SET status = 'connect' WHERE user_id = ?", [uid]);
  else if (row.sync_enabled) kick(uid, 'settings');
  res.json({ ok: true, test, warning: test && !test.smtp ? `Reading mail works, but sending was refused: ${test.smtpError || 'check the SMTP server'}.` : null });
}));

mailboxRouter.delete('/mailbox/config', wrap(async (req, res) => {
  const uid = req.user.id;
  await pool.query('DELETE FROM zoho_mail_configs WHERE user_id = ?', [uid]);
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------- sync status */
mailboxRouter.get('/mailbox/status', wrap(async (req, res) => {
  const uid = req.user.id, c = await loadConfig(uid);
  if (!c) return res.json({ configured: false });
  const [[n]] = await pool.query("SELECT COUNT(*) total, SUM(is_read = 0 AND remote_deleted = 0 AND direction = 'in' AND folder_id IN (SELECT id FROM zoho_mail_folders WHERE user_id = ? AND kind NOT IN ('junk', 'trash', 'sent') AND remote_id NOT LIKE 'old:%')) unread, MAX(updated_at) changed, MAX(id) maxid FROM zoho_mail_messages WHERE user_id = ?", [uid, uid]);
  const [runs] = await pool.query('SELECT trigger_src, started_at, finished_at, status, added, updated, removed, error FROM zoho_mail_sync_runs WHERE user_id = ? ORDER BY id DESC LIMIT 8', [uid]);
  let progress = null; try { progress = c.progress ? JSON.parse(c.progress) : null; } catch { /* ignore */ }
  res.json({
    configured: true, mode: c.mode, email: c.email, status: isRunning(uid) || (c.lock_until && c.status === 'running') ? 'running' : c.status, progress,
    lastSyncAt: c.last_sync_at, lastOkAt: c.last_ok_at, nextSyncAt: c.next_sync_at, lastError: c.last_error, syncEnabled: !!c.sync_enabled, syncMinutes: c.sync_minutes,
    total: +n.total || 0, unread: +n.unread || 0, rev: `${n.maxid || 0}:${n.changed || ''}:${n.total}`, runs,
  });
}));
mailboxRouter.post('/mailbox/sync', wrap(async (req, res) => {
  const c = await loadConfig(req.user.id);
  if (!c) return bad(res, 'Set up your Zoho Mail first.');
  if (isRunning(req.user.id)) return res.json({ ok: true, already: true });
  await kick(req.user.id, 'manual');
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------- live notifications
   The browser keeps one Server-Sent Events connection open; the sync engine announces each new email
   (src/mailevents.js), so the popup appears without refreshing the page. */
mailboxRouter.get('/mailbox/events', (req, res) => {
  const uid = req.user.id;
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  let closed = false;
  res.on('error', () => { closed = true; });
  const send = (ev, data) => { if (closed || res.writableEnded || res.destroyed) return; try { res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`); if (res.flush) res.flush(); } catch { closed = true; } };
  res.write('retry: 5000\n\n');
  send('hello', { at: Date.now() });
  const onMail = (u, d) => { if (u === uid) send('mail', d); };
  const onChanged = (u, d) => { if (u === uid) send('changed', d); };
  mailBus.on('mail', onMail); mailBus.on('changed', onChanged);
  const hb = setInterval(() => { if (closed || res.writableEnded || res.destroyed) return; try { res.write(': ping\n\n'); if (res.flush) res.flush(); } catch { closed = true; } }, 25000);
  req.on('close', () => { closed = true; clearInterval(hb); mailBus.off('mail', onMail); mailBus.off('changed', onChanged); });
});
/* emails that arrived while the page was closed or offline (shown once when it reconnects) */
mailboxRouter.get('/mailbox/new', wrap(async (req, res) => {
  const uid = req.user.id, after = Math.max(0, +req.query.after || 0);
  const [[mx]] = await pool.query('SELECT COALESCE(MAX(id), 0) id FROM zoho_mail_messages WHERE user_id = ?', [uid]);
  if (!after) return res.json({ maxId: +mx.id, rows: [], total: 0 });
  const where = `m.user_id = ? AND m.id > ? AND m.direction = 'in' AND m.is_read = 0 AND f.kind NOT IN ('junk', 'trash', 'sent', 'drafts') AND m.received_at > UTC_TIMESTAMP() - INTERVAL 3 DAY`;
  const [[n]] = await pool.query(`SELECT COUNT(*) n FROM zoho_mail_messages m JOIN zoho_mail_folders f ON f.id = m.folder_id WHERE ${where}`, [uid, after]);
  const [rows] = await pool.query(`SELECT m.id, m.thread_key thread, m.from_name fromName, m.from_addr fromAddr, m.subject, m.snippet, m.received_at at FROM zoho_mail_messages m JOIN zoho_mail_folders f ON f.id = m.folder_id
    WHERE ${where} ORDER BY m.id DESC LIMIT 3`, [uid, after]);
  res.json({ maxId: +mx.id, rows, total: +n.n });
}));

/* ---------------------------------------------------------------- Client Master → a client's emails
   Only emails of the signed-in person sent to or received from the client's registered contact addresses
   (exact address match through zoho_mail_addrs). Other emails in the same conversation are not shown. */
async function clientContacts(clientId) {
  const [[r]] = await pool.query("SELECT v FROM kv_store WHERE scope = 'global' AND k = 'sq.customers.v1'");
  if (!r) return null;
  let j; try { j = JSON.parse(r.v); } catch { return null; }
  const c = (j.list || []).find(x => String(x.id) === String(clientId));
  if (!c) return null;
  const list = Array.isArray(c.contacts) && c.contacts.length ? c.contacts : [{ id: 'spoc', name: c.contact, email: c.email, primary: true }];
  const contacts = list.map(x => ({ id: String(x.id), name: x.name || '', designation: x.designation || '', primary: !!x.primary, email: String(x.email || '').trim().toLowerCase() })).filter(x => EMAIL.test(x.email));
  return { id: c.id, name: c.name, contacts };
}
async function clientScope(req) {
  const cl = await clientContacts(req.query.client);
  if (!cl) return { error: 'Client not found.' };
  const pick = req.query.contact && req.query.contact !== 'all' ? cl.contacts.filter(x => x.id === String(req.query.contact)) : cl.contacts;
  return { cl, emails: [...new Set(pick.map(x => x.email))] };
}
const CLIENT_MATCH = `m.user_id = ? AND f.kind NOT IN ('junk', 'trash', 'drafts') AND m.id IN (SELECT a.message_pk FROM zoho_mail_addrs a WHERE a.user_id = ? AND a.addr IN (?))`;
mailboxRouter.get('/mailbox/client-mail', wrap(async (req, res) => {
  const uid = req.user.id, sc = await clientScope(req);
  if (sc.error) return res.status(404).json({ error: sc.error });
  const contacts = sc.cl.contacts;
  const cfg = await loadConfig(uid);
  if (!sc.emails.length) return res.json({ configured: !!cfg, contacts, total: 0, rows: [] });
  const size = 30, page = Math.max(1, +req.query.page || 1);
  const from = 'FROM zoho_mail_messages m JOIN zoho_mail_folders f ON f.id = m.folder_id';
  const p = [uid, uid, sc.emails];
  const [[{ n }]] = await pool.query(`SELECT COUNT(DISTINCT m.thread_key) n ${from} WHERE ${CLIENT_MATCH}`, p);
  const [th] = await pool.query(`SELECT m.thread_key, MAX(m.received_at) last_at ${from} WHERE ${CLIENT_MATCH} GROUP BY m.thread_key ORDER BY last_at DESC LIMIT ? OFFSET ?`, [...p, size, (page - 1) * size]);
  let rows = [];
  if (th.length) {
    const [ms] = await pool.query(`SELECT ${LIST_COLS}, m.message_id mid ${from} WHERE ${CLIENT_MATCH} AND m.thread_key IN (?) ORDER BY m.received_at DESC, m.id DESC`, [...p, th.map(t => t.thread_key)]);
    const [ad] = await pool.query('SELECT message_pk, addr FROM zoho_mail_addrs WHERE user_id = ? AND message_pk IN (?) AND addr IN (?)', [uid, ms.map(m => m.id), sc.emails]);
    const who = id => [...new Set(ad.filter(a => a.message_pk === id).map(a => a.addr))];
    rows = th.map(t => {
      const list = ms.filter(m => m.thread === t.thread_key); if (!list.length) return null;
      const people = [...new Set(list.flatMap(m => who(m.id)))].map(a => (contacts.find(c => c.email === a) || { email: a }));
      return { ...row(list[0]), count: new Set(list.map(m => m.mid || `#${m.id}`)).size, unread: list.filter(m => !m.read && m.dir === 'in').length, hasIn: list.some(m => m.dir === 'in'), hasOut: list.some(m => m.dir === 'out'), contacts: people.map(c => ({ name: c.name || '', email: c.email })), ids: list.map(m => m.id) };
    }).filter(Boolean);
  }
  res.json({ configured: !!cfg, contacts, total: Math.max(n, (page - 1) * size + rows.length), page, size, rows });
}));
mailboxRouter.get('/mailbox/client-mail/thread/:key', wrap(async (req, res) => {
  if (!/^[a-f0-9]{40}$/.test(req.params.key)) return res.status(404).json({ error: 'Conversation not found.' });
  const uid = req.user.id, sc = await clientScope(req);
  if (sc.error || !sc.emails.length) return res.status(404).json({ error: sc.error || 'No contact email addresses for this client.' });
  const [ms] = await pool.query(`${MSG_SQL} WHERE ${CLIENT_MATCH} AND m.thread_key = ? ORDER BY COALESCE(m.sent_at, m.received_at), m.id`, [uid, uid, sc.emails, req.params.key]);
  if (!ms.length) return res.status(404).json({ error: 'Conversation not found.' });
  const seen = new Set(), uniq = ms.filter(m => { const k = m.message_id || `#${m.id}`; if (seen.has(k)) return false; seen.add(k); return true; });
  res.json({ key: req.params.key, subject: uniq[uniq.length - 1].subject, ids: ms.map(m => m.id), messages: await bodies(uid, uniq) });
}));

/* ---------------------------------------------------------------- folders and lists */
mailboxRouter.get('/mailbox/folders', wrap(async (req, res) => {
  const [rows] = await pool.query(`SELECT f.id, f.remote_id, f.name, f.kind, f.synced, f.present, f.synced_at, COUNT(m.id) total, COALESCE(SUM(m.is_read = 0), 0) unread
    FROM zoho_mail_folders f LEFT JOIN zoho_mail_messages m ON m.folder_id = f.id AND m.remote_deleted = 0
    WHERE f.user_id = ? GROUP BY f.id ORDER BY FIELD(f.kind, 'inbox', 'sent', 'other', 'archive', 'junk', 'trash', 'drafts'), f.name`, [req.user.id]);
  const [[gone]] = await pool.query('SELECT COUNT(*) n FROM zoho_mail_messages WHERE user_id = ? AND remote_deleted = 1', [req.user.id]);
  const [[prevBox]] = await pool.query("SELECT COUNT(*) n FROM zoho_mail_messages m JOIN zoho_mail_folders f ON f.id = m.folder_id WHERE m.user_id = ? AND f.remote_id LIKE 'old:%'", [req.user.id]);
  res.json({ rows: rows.filter(r => !String(r.remote_id || '').startsWith('old:')).map(r => ({ ...r, total: +r.total, unread: +r.unread, synced: !!r.synced, present: !!r.present })), removed: +gone.n, previous: +prevBox.n });
}));

/** WHERE for a list request (always this person's mail) */
function listWhere(req) {
  const uid = req.user.id, q = req.query, w = ['m.user_id = ?'], p = [uid];
  const box = String(q.box || 'inbox');
  if (/^\d+$/.test(box)) { w.push('m.folder_id = ?', 'm.remote_deleted = 0'); p.push(+box); }
  else if (box === 'removed') w.push('m.remote_deleted = 1');
  else if (box === 'previous') w.push("f.remote_id LIKE 'old:%'");
  else {
    w.push('m.remote_deleted = 0', "f.kind NOT IN ('junk', 'trash')", "f.remote_id NOT LIKE 'old:%'");
    if (box === 'inbox') w.push("f.kind = 'inbox'");
    else if (box === 'sent' || box === 'out') w.push("m.direction = 'out'");
    else if (box === 'in') w.push("m.direction = 'in'");
    else if (box === 'flagged') w.push('m.is_flagged = 1');
    else if (box === 'unread') w.push('m.is_read = 0', "m.direction = 'in'");
  }
  if (q.unread === '1') w.push('m.is_read = 0');
  if (q.attach === '1') w.push('m.attach_count > 0');
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.from || '')) { w.push('m.received_at >= ?'); p.push(`${q.from} 00:00:00`); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.to || '')) { w.push('m.received_at < ? + INTERVAL 1 DAY'); p.push(`${q.to} 00:00:00`); }
  const s = String(q.q || '').trim().slice(0, 200);
  if (s) {
    /* the whole phrase in subject / preview / people, OR every word in the text (whole-text index for words of 3+ letters) */
    const esc = t => `%${t.replace(/[\\%_]/g, c => `\\${c}`)}%`;
    const words = [...new Set(s.split(/[^\p{L}\p{N}_]+/u).filter(Boolean))].slice(0, 8);
    const long = words.filter(t => t.length >= 3), short = words.filter(t => t.length < 3);
    const phrase = '(m.subject LIKE ? OR m.snippet LIKE ? OR m.from_addr LIKE ? OR m.from_name LIKE ? OR m.to_addrs LIKE ? OR m.cc_addrs LIKE ?)';
    const like = esc(s);
    if (long.length) {
      w.push(`(${phrase} OR (MATCH(m.subject, m.from_addr, m.from_name, m.to_addrs, m.body_text) AGAINST (? IN BOOLEAN MODE)${short.map(() => ' AND (m.subject LIKE ? OR m.snippet LIKE ?)').join('')}))`);
      p.push(like, like, like, like, like, like, long.map(t => `+${t}*`).join(' '), ...short.flatMap(t => [esc(t), esc(t)]));
    } else { w.push(phrase); p.push(like, like, like, like, like, like); }
  }
  return { sql: w.join(' AND '), p };
}
const LIST_COLS = "m.id, m.folder_id folderId, f.name folder, f.kind, m.thread_key thread, m.direction dir, m.from_addr fromAddr, m.from_name fromName, m.to_addrs `to`, m.subject, m.snippet, m.attach_count attach, m.is_read `read`, m.is_flagged flagged, m.is_answered answered, m.received_at at, m.remote_deleted removed, (m.remote_key LIKE 'app:%' AND m.remote_key NOT LIKE 'app:mv:%') pending";
const row = r => ({ ...r, read: !!r.read, flagged: !!r.flagged, answered: !!r.answered, removed: !!r.removed, pending: !!r.pending });

mailboxRouter.get('/mailbox/messages', wrap(async (req, res) => {
  const size = Math.min(100, Math.max(10, +req.query.size || 50)), page = Math.max(1, +req.query.page || 1);
  const { sql, p } = listWhere(req);
  const from = 'FROM zoho_mail_messages m JOIN zoho_mail_folders f ON f.id = m.folder_id';
  if (req.query.view === 'messages') {
    const [[{ n }]] = await pool.query(`SELECT COUNT(*) n ${from} WHERE ${sql}`, p);
    const [rows] = await pool.query(`SELECT ${LIST_COLS} ${from} WHERE ${sql} ORDER BY m.received_at DESC, m.id DESC LIMIT ? OFFSET ?`, [...p, size, (page - 1) * size]);
    return res.json({ total: Math.max(n, (page - 1) * size + rows.length), page, size, rows: rows.map(row) });
  }
  /* conversations: one row per thread, newest first */
  const [[{ n }]] = await pool.query(`SELECT COUNT(DISTINCT m.thread_key) n ${from} WHERE ${sql}`, p);
  const [th] = await pool.query(`SELECT m.thread_key, MAX(m.received_at) last_at ${from} WHERE ${sql} GROUP BY m.thread_key ORDER BY last_at DESC LIMIT ? OFFSET ?`, [...p, size, (page - 1) * size]);
  if (!th.length) return res.json({ total: n, page, size, rows: [] });
  const keys = th.map(t => t.thread_key);
  const [all] = await pool.query(`SELECT ${LIST_COLS}, m.message_id mid ${from} WHERE m.user_id = ? AND m.thread_key IN (?) AND f.kind NOT IN ('junk', 'trash') ORDER BY m.received_at DESC, m.id DESC`, [req.user.id, keys]);
  const rows = keys.map(k => {
    const ms = all.filter(m => m.thread === k);
    if (!ms.length) return null;
    const uniq = new Set(ms.map(m => m.mid || `#${m.id}`));
    const people = [...new Map(ms.map(m => (m.dir === 'out' ? ['me', 'me'] : [m.fromAddr, m.fromName || m.fromAddr]))).values()].slice(0, 4);
    return { ...row(ms[0]), count: uniq.size, unread: ms.filter(m => !m.read && m.dir === 'in').length, flagged: ms.some(m => m.flagged), attach: ms.reduce((s, m) => s + m.attach, 0), hasOut: ms.some(m => m.dir === 'out'), hasIn: ms.some(m => m.dir === 'in'), people, ids: ms.map(m => m.id) };
  }).filter(Boolean);
  res.json({ total: Math.max(n, (page - 1) * size + rows.length), page, size, rows });   /* counts can trail rows while an import runs */
}));

/* ---------------------------------------------------------------- reading */
async function bodies(uid, msgs) {
  if (!msgs.length) return [];
  const [atts] = await pool.query('SELECT id, message_pk, filename, mime, size_bytes size, content_id cid, inline_part inline, data IS NOT NULL stored, IF(inline_part = 1 AND size_bytes <= 3145728, data, NULL) data FROM zoho_mail_attachments WHERE user_id = ? AND message_pk IN (?)', [uid, msgs.map(m => m.id)]);
  const [eds] = await pool.query('SELECT message_id, subject_edit, body_edit, note, UNIX_TIMESTAMP(edited_at) * 1000 edited_ms FROM zoho_mail_edits WHERE user_id = ? AND message_id IN (?)', [uid, msgs.map(m => `L${m.id}`)]);
  return msgs.map(m => {
    const mine = atts.filter(a => a.message_pk === m.id);
    let html = m.body_html;
    /* inline pictures (cid:) become data: URLs so they show inside the sandboxed reader */
    if (html) for (const a of mine) if (a.cid && a.data) html = html.split(`cid:${a.cid}`).join(`data:${a.mime || 'image/png'};base64,${Buffer.from(a.data).toString('base64')}`);
    const ed = eds.find(e => e.message_id === `L${m.id}`);
    return {
      id: m.id, folderId: m.folder_id, folder: m.fname, kind: m.kind, dir: m.direction, fromAddr: m.from_addr, fromName: m.from_name, to: m.to_addrs, cc: m.cc_addrs, bcc: m.bcc_addrs, replyTo: m.reply_to,
      subject: m.subject, at: m.received_at, sentAt: m.sent_at, read: !!m.is_read, flagged: !!m.is_flagged, answered: !!m.is_answered, removed: !!m.remote_deleted, pending: String(m.remote_key).startsWith('app:') && !String(m.remote_key).startsWith('app:mv:'),
      html, text: m.body_text, note: m.body_note, messageId: m.message_id,
      attachments: mine.filter(a => !(a.inline && a.cid && html && !html.includes(`cid:${a.cid}`) && a.data)).map(a => ({ id: a.id, name: a.filename, mime: a.mime, size: a.size, stored: !!a.stored })),
      edit: ed ? { subject: ed.subject_edit, body: ed.body_edit, note: ed.note, at: +ed.edited_ms } : null,
    };
  });
}
const MSG_SQL = 'SELECT m.*, f.name fname, f.kind FROM zoho_mail_messages m JOIN zoho_mail_folders f ON f.id = m.folder_id';

mailboxRouter.get('/mailbox/messages/:id', wrap(async (req, res) => {
  const [ms] = await pool.query(`${MSG_SQL} WHERE m.user_id = ? AND m.id = ?`, [req.user.id, +req.params.id]);
  if (!ms.length) return res.status(404).json({ error: 'Email not found.' });
  res.json((await bodies(req.user.id, ms))[0]);
}));
mailboxRouter.get('/mailbox/threads/:key', wrap(async (req, res) => {
  if (!/^[a-f0-9]{40}$/.test(req.params.key)) return res.status(404).json({ error: 'Conversation not found.' });
  const [ms] = await pool.query(`${MSG_SQL} WHERE m.user_id = ? AND m.thread_key = ? ORDER BY COALESCE(m.sent_at, m.received_at), m.id`, [req.user.id, req.params.key]);
  if (!ms.length) return res.status(404).json({ error: 'Conversation not found.' });
  /* the same email can sit in two folders (e.g. sent to yourself): show it once, preferring Inbox/Sent over Trash */
  const rank = k => ({ inbox: 0, sent: 1, other: 2, archive: 3, junk: 4, trash: 5 }[k] ?? 6);
  const best = new Map();
  for (const m of ms) { const k = m.message_id || `#${m.id}`; const b = best.get(k); if (!b || rank(m.kind) < rank(b.kind)) best.set(k, m); }
  const uniq = ms.filter(m => best.get(m.message_id || `#${m.id}`) === m);
  res.json({ key: req.params.key, subject: uniq[uniq.length - 1].subject, ids: ms.map(m => m.id), messages: await bodies(req.user.id, uniq) });
}));

mailboxRouter.get('/mailbox/attachments/:id', wrap(async (req, res) => {
  const uid = req.user.id;
  const [[a]] = await pool.query(`SELECT a.*, m.remote_uid, m.remote_id, m.remote_key, f.remote_id fpath FROM zoho_mail_attachments a JOIN zoho_mail_messages m ON m.id = a.message_pk JOIN zoho_mail_folders f ON f.id = m.folder_id
    WHERE a.id = ? AND a.user_id = ? AND m.user_id = ?`, [+req.params.id, uid, uid]);
  if (!a) return res.status(404).json({ error: 'Attachment not found.' });
  let data = a.data;
  if (!data) {
    const cfg = await loadConfig(uid);
    if (!cfg) return res.status(409).json({ error: 'Set up your Zoho Mail again to download this attachment.' });
    data = await remoteAttachment(uid, cfg, a);
  }
  const name = a.filename.replace(/[\r\n"]/g, '_');
  res.setHeader('Content-Type', req.query.inline === '1' && /^(image\/(png|jpe?g|gif|webp)|application\/pdf)$/i.test(a.mime || '') ? a.mime : 'application/octet-stream');
  res.setHeader('Content-Disposition', `${req.query.inline === '1' ? 'inline' : 'attachment'}; filename="${name.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(a.filename)}`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(Buffer.from(data));
}));

/* ---------------------------------------------------------------- managing */
async function ownRows(uid, ids) {
  ids = (Array.isArray(ids) ? ids : []).map(Number).filter(n => Number.isInteger(n) && n > 0).slice(0, 1000);
  if (!ids.length) return [];
  const [rows] = await pool.query('SELECT m.id, m.remote_uid, m.remote_id, m.remote_key, f.remote_id fpath FROM zoho_mail_messages m JOIN zoho_mail_folders f ON f.id = m.folder_id WHERE m.user_id = ? AND m.id IN (?) AND m.remote_deleted = 0', [uid, ids]);
  return rows;
}
mailboxRouter.post('/mailbox/messages/flags', wrap(async (req, res) => {
  const uid = req.user.id, { read, flagged } = req.body || {};
  const rows = await ownRows(uid, req.body?.ids);
  if (!rows.length) return res.json({ ok: true, changed: 0 });
  const set = [], p = [];
  if (typeof read === 'boolean') { set.push('is_read = ?'); p.push(read ? 1 : 0); }
  if (typeof flagged === 'boolean') { set.push('is_flagged = ?'); p.push(flagged ? 1 : 0); }
  if (!set.length) return bad(res, 'Nothing to change.');
  await pool.query(`UPDATE zoho_mail_messages SET ${set.join(', ')} WHERE user_id = ? AND id IN (?)`, [...p, uid, rows.map(r => r.id)]);
  let warning = null;
  const cfg = await loadConfig(uid);
  if (cfg && cfg.status !== 'auth') {
    try { await remoteFlags(uid, cfg, rows, { read: typeof read === 'boolean' ? read : undefined, flagged: typeof flagged === 'boolean' ? flagged : undefined }); }
    catch (e) { warning = `Saved in Square, but Zoho Mail was not updated: ${friendlyError(e).text}`; }
  }
  res.json({ ok: true, changed: rows.length, warning });
}));
/* No delete: emails can't be deleted from Square (they stay stored for the record). */

/* ---------------------------------------------------------------- custom folders and moving */
const SYSTEM = ['inbox', 'sent', 'drafts', 'junk', 'trash'];
const FOLDER_NAME = /^[^/\\\x00-\x1f]{1,60}$/;
async function ownFolder(uid, id) { const [[f]] = await pool.query('SELECT * FROM zoho_mail_folders WHERE id = ? AND user_id = ?', [+id, uid]); return f || null; }
const needCfg = async (res, uid) => { const cfg = await loadConfig(uid); if (!cfg) { bad(res, 'Set up your Zoho Mail first.'); return null; } if (cfg.status === 'auth') { res.status(409).json({ error: 'Your Zoho Mail sign-in needs attention — open Settings and save it again.', code: 'auth' }); return null; } return cfg; };
mailboxRouter.post('/mailbox/folders', wrap(async (req, res) => {
  const uid = req.user.id, name = String(req.body?.name || '').trim();
  if (!FOLDER_NAME.test(name)) return bad(res, 'Give the folder a name (up to 60 characters, no slashes).');
  const parent = req.body?.parentId ? await ownFolder(uid, req.body.parentId) : null;
  const [[dup]] = await pool.query('SELECT id FROM zoho_mail_folders WHERE user_id = ? AND present = 1 AND LOWER(name) = LOWER(?)', [uid, name]);
  if (dup) return bad(res, 'You already have a folder with this name.');
  const cfg = await needCfg(res, uid); if (!cfg) return;
  try {
    const r = await remoteFolderCreate(uid, cfg, name, parent);
    if (!r.remote_id) return res.status(502).json({ error: 'Zoho Mail didn’t confirm the new folder. Try Sync now.' });
    await pool.query('INSERT INTO zoho_mail_folders (user_id, remote_id, name, kind, synced, present) VALUES (?,?,?,?,1,1) ON DUPLICATE KEY UPDATE name = VALUES(name), present = 1, synced = 1', [uid, r.remote_id, r.name, 'other']);
    const [[f]] = await pool.query('SELECT id, remote_id, name, kind FROM zoho_mail_folders WHERE user_id = ? AND remote_id = ?', [uid, r.remote_id]);
    res.json({ ok: true, folder: f });
  } catch (e) { fail(res, e.status ? e : Object.assign(new Error(`Zoho Mail didn’t create the folder: ${friendlyError(e).text}`), { status: 502 })); }
}));
mailboxRouter.put('/mailbox/folders/:id', wrap(async (req, res) => {
  const uid = req.user.id, f = await ownFolder(uid, req.params.id), name = String(req.body?.name || '').trim();
  if (!f) return res.status(404).json({ error: 'Folder not found.' });
  if (SYSTEM.includes(f.kind)) return bad(res, 'Inbox, Sent, Drafts, Spam and Trash can’t be renamed.');
  if (!FOLDER_NAME.test(name)) return bad(res, 'Give the folder a name (up to 60 characters, no slashes).');
  const cfg = await needCfg(res, uid); if (!cfg) return;
  const r = await remoteFolderRename(uid, cfg, f, name);
  await pool.query('UPDATE zoho_mail_folders SET name = ?, remote_id = ? WHERE id = ?', [name, r.remote_id || f.remote_id, f.id]);
  res.json({ ok: true });
}));
mailboxRouter.delete('/mailbox/folders/:id', wrap(async (req, res) => {
  const uid = req.user.id, f = await ownFolder(uid, req.params.id);
  if (!f) return res.status(404).json({ error: 'Folder not found.' });
  if (SYSTEM.includes(f.kind)) return bad(res, 'This folder can’t be deleted.');
  const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM zoho_mail_messages WHERE folder_id = ? AND user_id = ? AND remote_deleted = 0', [f.id, uid]);
  if (n) return bad(res, `The folder still has ${n} email${n === 1 ? '' : 's'}. Move them to another folder first.`);
  const cfg = await needCfg(res, uid); if (!cfg) return;
  await remoteFolderDelete(uid, cfg, f);
  await pool.query('UPDATE zoho_mail_folders SET present = 0, synced = 0 WHERE id = ?', [f.id]);
  res.json({ ok: true });
}));
mailboxRouter.post('/mailbox/messages/move', wrap(async (req, res) => {
  const uid = req.user.id, dest = await ownFolder(uid, req.body?.folderId);
  if (!dest || !dest.present) return bad(res, 'Choose the folder to move to.');
  if (dest.kind === 'drafts') return bad(res, 'Emails can’t be moved to Drafts.');
  const rows = (await ownRows(uid, req.body?.ids)).filter(r => r.fpath !== dest.remote_id);
  if (!rows.length) return res.json({ ok: true, moved: 0 });
  const pending = rows.filter(r => String(r.remote_key).startsWith('app:')), real = rows.filter(r => !String(r.remote_key).startsWith('app:'));
  const cfg = await needCfg(res, uid); if (!cfg) return;
  const out = await remoteMove(uid, cfg, real, dest);
  for (const o of out) {
    if (o.refetch) await pool.query('UPDATE zoho_mail_messages SET folder_id = ?, remote_key = ?, remote_uid = NULL WHERE id = ? AND user_id = ?', [dest.id, `app:mv:${o.id}`, o.id, uid]);
    else await pool.query('UPDATE IGNORE zoho_mail_messages SET folder_id = ?, remote_key = ?, remote_uid = ? WHERE id = ? AND user_id = ?', [dest.id, o.remote_key, o.remote_uid ?? null, o.id, uid]);
  }
  if (out.some(o => o.refetch)) kick(uid, 'move', 1500);
  res.json({ ok: true, moved: out.length, skipped: pending.length, folder: dest.name, warning: pending.length ? `${pending.length} email${pending.length === 1 ? ' is' : 's are'} still being sent and stayed where ${pending.length === 1 ? 'it was' : 'they were'}.` : null });
}));

/* ---------------------------------------------------------------- sending */
const addrs = v => String(v || '').split(/[,;]/).map(s => s.trim()).filter(Boolean);
const validAddrs = list => list.every(a => EMAIL.test((/<([^>]+)>/.exec(a) || [, a])[1].trim()));
mailboxRouter.post('/mailbox/send', wrap(async (req, res) => {
  const uid = req.user.id, b = req.body || {};
  const cfg = await loadConfig(uid);
  if (!cfg) return bad(res, 'Set up your Zoho Mail first.');
  const to = addrs(b.to), cc = addrs(b.cc), bcc = addrs(b.bcc);
  if (!to.length && !cc.length && !bcc.length) return bad(res, 'Add at least one recipient.');
  if (!validAddrs([...to, ...cc, ...bcc])) return bad(res, 'One of the email addresses isn’t valid. Separate addresses with commas.');
  if (to.length + cc.length + bcc.length > 100) return bad(res, 'Send to at most 100 people at a time.');
  const subject = String(b.subject || '').slice(0, 900);
  const html = String(b.html || '');
  if (!subject.trim() && !html.replace(/<[^>]*>|&nbsp;/g, '').trim()) return bad(res, 'Write a subject or a message.');

  const attachments = (Array.isArray(b.attachments) ? b.attachments : []).map(a => ({ name: String(a.name || 'file').slice(0, 200), type: String(a.type || ''), data: String(a.data || '') }));
  let orig = null;
  if (b.replyTo) { const [[o]] = await pool.query('SELECT id, message_id, references_hdr FROM zoho_mail_messages WHERE id = ? AND user_id = ?', [+b.replyTo, uid]); orig = o || null; }
  /* forwarding: the original's attachments (own mail only) */
  if (Array.isArray(b.forwardAttachments) && b.forwardAttachments.length) {
    const [fa] = await pool.query(`SELECT a.*, m.remote_uid, m.remote_id, m.remote_key, f.remote_id fpath FROM zoho_mail_attachments a JOIN zoho_mail_messages m ON m.id = a.message_pk JOIN zoho_mail_folders f ON f.id = m.folder_id
      WHERE a.user_id = ? AND m.user_id = ? AND a.id IN (?)`, [uid, uid, b.forwardAttachments.map(Number).filter(Boolean)]);
    for (const a of fa) attachments.push({ name: a.filename, type: a.mime || '', data: Buffer.from(a.data || await remoteAttachment(uid, cfg, a)).toString('base64') });
  }
  const total = attachments.reduce((s, a) => s + a.data.length * 0.75, 0);
  if (total > 20 * 1024 * 1024) return bad(res, 'Attachments can be up to 20 MB in total.');
  try {
    const out = await sendAs(uid, cfg, {
      to: to.join(', '), cc: cc.join(', '), bcc: bcc.join(', '), subject, html, text: String(b.text || '') || undefined, attachments,
      fromName: req.user.name || '', inReplyTo: orig?.message_id || undefined, references: orig?.message_id ? `${orig.references_hdr || ''} ${orig.message_id}`.trim() : undefined, replyToPk: orig?.id,
    });
    res.json({ ok: true, ...out });
  } catch (e) { fail(res, e); }
}));

/* ---------------------------------------------------------------- edited copies (the stored email itself never changes) */
mailboxRouter.put('/mailbox/messages/:id/edit', wrap(async (req, res) => {
  const uid = req.user.id, b = req.body || {};
  const [[m]] = await pool.query('SELECT id, folder_id, from_addr, from_name, received_at, subject, body_html, body_text FROM zoho_mail_messages WHERE id = ? AND user_id = ?', [+req.params.id, uid]);
  if (!m) return res.status(404).json({ error: 'Email not found.' });
  if (!String(b.body || '').replace(/<[^>]*>|&nbsp;/g, '').trim()) return bad(res, 'The edited email can’t be empty.');
  await pool.query(`INSERT INTO zoho_mail_edits (user_id, message_id, folder_id, from_addr, received_at, subject_orig, body_orig, subject_edit, body_edit, note) VALUES (?,?,?,?,?,?,?,?,?,?)
    ON DUPLICATE KEY UPDATE subject_edit = VALUES(subject_edit), body_edit = VALUES(body_edit), note = VALUES(note)`,
    [uid, `L${m.id}`, String(m.folder_id), `${m.from_name || ''} <${m.from_addr || ''}>`.slice(0, 255), m.received_at, String(m.subject || '').slice(0, 500), m.body_html || m.body_text || '', String(b.subject || '').slice(0, 500), String(b.body), String(b.note || '').slice(0, 500)]);
  res.json({ ok: true });
}));
mailboxRouter.delete('/mailbox/messages/:id/edit', wrap(async (req, res) => {
  await pool.query('DELETE FROM zoho_mail_edits WHERE user_id = ? AND message_id = ?', [req.user.id, `L${+req.params.id}`]);
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------- Super Admin: who is connected (no message content) */
mailboxRouter.get('/mailbox/admin/overview', wrap(async (req, res) => {
  if (req.user.role_id !== 'superadmin') return res.status(403).json({ error: 'Only a Super Admin can see this.' });
  const [rows] = await pool.query(`SELECT u.name, u.email login, c.email mailbox, c.mode, c.status, c.last_ok_at lastOk, c.last_error lastError, c.sync_enabled syncEnabled,
      (SELECT COUNT(*) FROM zoho_mail_messages m WHERE m.user_id = c.user_id) stored
    FROM zoho_mail_configs c JOIN app_users u ON u.id = c.user_id ORDER BY u.name`);
  res.json({ rows });
}));
