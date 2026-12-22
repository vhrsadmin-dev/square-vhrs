/* Zoho OAuth (Connect Zoho) and Zoho Cliq (chats in the mini widget).
   Zoho Mail itself is synchronised into MySQL by src/mailsync.js and read through routes/mailbox.js. */
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { config } from '../config.js';
import { zohoConfigured, clientCreds, redirectUri, authUrl, exchangeCode, seal, getAccount, zcall, mailHost, cliqHost, accountsHost, ZOHO_SCOPES, serverClientConfigured } from '../zoho.js';
import { kick, loadConfig } from '../mailsync.js';

export const zohoRouter = Router();          // signed-in routes
export const zohoPublicRouter = Router();    // OAuth callback (identified by the signed state)

const frontUrl = req => (process.env.APP_URL || config.frontendOrigins[0] || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const fail = (res, e) => res.status(e.status || 500).json({ error: e.message, code: e.code });

const CLIQ_SCOPES = ZOHO_SCOPES.filter(x => x.startsWith('ZohoCliq'));
zohoRouter.get('/zoho/status', async (req, res) => {
  const a = await getAccount(req.user.id);
  const [[oc]] = await pool.query('SELECT client_id, dc FROM zoho_oauth_clients WHERE user_id = ?', [req.user.id]);
  const granted = String(a?.scopes || '').split(',');
  res.json({
    configured: await zohoConfigured(req.user.id).catch(() => false), connected: !!a, email: a?.email || null, name: a?.display_name || null,
    dc: a?.dc || oc?.dc || process.env.ZOHO_DC || 'in', since: a?.connected_at || null,
    ownClient: oc ? { clientId: oc.client_id, dc: oc.dc } : null, serverClient: serverClientConfigured(), redirectUri: redirectUri(),
    cliqReady: !!a && CLIQ_SCOPES.every(x => granted.includes(x)),
  });
});
/* a person's own Zoho API client (Client ID + Secret), for Connect Zoho — Cliq and the OAuth way of Mail */
const DCS = ['in', 'com', 'eu', 'com.au', 'jp', 'ca', 'sa', 'uk', 'com.cn'];
zohoRouter.put('/zoho/client', async (req, res) => {
  const id = String(req.body?.clientId || '').trim(), secret = String(req.body?.clientSecret || '').trim(), dc = DCS.includes(req.body?.dc) ? req.body.dc : 'in';
  if (!/^[\w.-]{6,120}$/.test(id)) return res.status(400).json({ error: 'Enter the Client ID from the Zoho API Console (it starts with 1000.).' });
  const [[oc]] = await pool.query('SELECT client_id, client_secret FROM zoho_oauth_clients WHERE user_id = ?', [req.user.id]);
  if (!secret && !(oc && oc.client_id === id)) return res.status(400).json({ error: 'Enter the Client Secret.' });
  if (!redirectUri()) return res.status(400).json({ error: 'The server address is not set: add APP_URL (your Square address, e.g. http://localhost:4000) to backend\\.env and restart Square.' });
  await pool.query('INSERT INTO zoho_oauth_clients (user_id, client_id, client_secret, dc) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE client_id = VALUES(client_id), client_secret = VALUES(client_secret), dc = VALUES(dc)',
    [req.user.id, id, secret ? seal(secret) : oc.client_secret, dc]);
  res.json({ ok: true });
});
zohoRouter.delete('/zoho/client', async (req, res) => { await pool.query('DELETE FROM zoho_oauth_clients WHERE user_id = ?', [req.user.id]); res.json({ ok: true }); });
zohoRouter.get('/zoho/connect', async (req, res) => {
  try {
    const creds = await clientCreds(req.user.id);
    if (!creds || !redirectUri()) return res.status(400).json({ error: 'No Zoho API client is set up. Add your Client ID and Secret in Mailbox → Zoho Mail → Settings, or ask an administrator to add ZOHO_CLIENT_ID and ZOHO_CLIENT_SECRET to backend/.env.' });
    await pool.query("UPDATE zoho_mail_configs SET last_error = NULL WHERE user_id = ? AND mode = 'api'", [req.user.id]).catch(() => {});
    const state = jwt.sign({ uid: req.user.id, back: String(req.query.back || 'inbox').replace(/^[#/]+/, '').slice(0, 60) }, config.jwtSecret, { expiresIn: '15m' });
    res.json({ url: authUrl(state, creds) });
  } catch (e) { fail(res, e); }
});
zohoRouter.delete('/zoho/connect', async (req, res) => {
  await pool.query('DELETE FROM zoho_accounts WHERE user_id = ?', [req.user.id]);
  res.json({ ok: true });
});

zohoPublicRouter.get('/zoho/callback', async (req, res) => {
  let st; try { st = jwt.verify(String(req.query.state || ''), config.jwtSecret); } catch { return res.status(400).send('This Zoho sign-in link has expired. Go back to Square and try again.'); }
  const page = String(st.back || '').replace(/^[#/]+/, ''), path = /^[\w-]+$/.test(page) ? page : 'inbox';   // older links carried "#inbox"
  const back = s => `${frontUrl(req)}/${path}?zoho=${s}`;
  if (req.query.error) return res.redirect(back('denied'));
  try {
    const creds = await clientCreds(st.uid);
    if (!creds) throw new Error('no Zoho API client');
    const host = !process.env.ZOHO_ACCOUNTS_URL && /^https:\/\/accounts\.zoho\.[a-z.]+$/.test(String(req.query['accounts-server'] || '')) ? String(req.query['accounts-server']) : accountsHost(creds.dc);
    const dc = /accounts\.zoho\./.test(host) ? host.replace('https://accounts.zoho.', '') : creds.dc;
    const t = await exchangeCode(String(req.query.code || ''), host, creds);
    if (!t.refresh_token) throw new Error('Zoho did not return a refresh token');
    await pool.query(`INSERT INTO zoho_accounts (user_id, dc, refresh_token, access_token, expires_at, scopes) VALUES (?,?,?,?, UTC_TIMESTAMP() + INTERVAL ? SECOND, ?)
      ON DUPLICATE KEY UPDATE dc = VALUES(dc), refresh_token = VALUES(refresh_token), access_token = VALUES(access_token), expires_at = VALUES(expires_at), scopes = VALUES(scopes), connected_at = UTC_TIMESTAMP()`,
      [st.uid, dc, seal(t.refresh_token), seal(t.access_token), Math.max(60, (+t.expires_in || 3600) - 60), ZOHO_SCOPES.join(',')]);
    /* the mailbox this person reads */
    const acc = await zcall(st.uid, mailHost, '/api/accounts');
    const m = (acc.data || [])[0];
    if (m) await pool.query('UPDATE zoho_accounts SET mail_account_id = ?, email = ?, display_name = ? WHERE user_id = ?', [String(m.accountId), m.primaryEmailAddress || m.mailboxAddress || null, m.displayName || m.accountDisplayName || null, st.uid]);
    /* API-mode mailbox: take the address from Zoho and start the first import */
    const cfg = await loadConfig(st.uid);
    if (cfg && cfg.mode === 'api') {
      if (m) await pool.query('UPDATE zoho_mail_configs SET email = COALESCE(?, email), display_name = COALESCE(display_name, ?) WHERE user_id = ?', [(m.primaryEmailAddress || m.mailboxAddress || '').toLowerCase() || null, m.displayName || null, st.uid]);
      if (cfg.sync_enabled) kick(st.uid, 'settings');
    }
    res.redirect(back('connected'));
  } catch (e) {
    console.error('[zoho] callback', e.message);
    /* remembered for the Settings page, so the person sees why */
    await pool.query("UPDATE zoho_mail_configs SET last_error = ?, status = IF(mode = 'api', 'connect', status) WHERE user_id = ?", [String(e.message).slice(0, 1000), st.uid]).catch(() => {});
    res.redirect(back(e.code === 'cert' ? 'cert' : e.code === 'invalid_client' ? 'client' : 'failed'));
  }
});

/* Mail: read from MySQL — see routes/mailbox.js (synchronised by src/mailsync.js) */

/* ---------- Cliq ---------- */
zohoRouter.get('/zoho/cliq/chats', async (req, res) => {
  try { const j = await zcall(req.user.id, cliqHost, '/api/v2/chats', { query: { limit: String(Math.min(50, +req.query.limit || 30)) } });
    res.json({ rows: (j.chats || []).filter(c => !c.removed).map(c => ({ id: String(c.chat_id), name: c.name || (c.recipients_summary || []).map(r => r.name).join(', ') || 'Chat', type: c.chat_type, pinned: !!c.pinned, members: c.participant_count || null,
      last: c.last_message_info ? { text: c.last_message_info.text || (c.last_message_info.message_type === 'file' ? '📎 File' : ''), from: c.last_message_info.sender_name || '', fromId: String(c.last_message_info.sender_id || ''), time: +c.last_message_info.time || Date.parse(c.last_modified_time) || null } : null,
      modified: Date.parse(c.last_modified_time) || null })) }); }
  catch (e) { fail(res, e); }
});
zohoRouter.get('/zoho/cliq/chats/:id/messages', async (req, res) => {
  try { const q = { limit: String(Math.min(100, +req.query.limit || 40)) }; if (req.query.since) q.fromtime = String(+req.query.since + 1);
    const j = await zcall(req.user.id, cliqHost, `/api/v2/chats/${encodeURIComponent(req.params.id)}/messages`, { query: q });
    res.json({ rows: (j.data || []).map(m => ({ id: String(m.id), from: m.sender?.name || '', fromId: String(m.sender?.id || ''), time: +m.time || null, type: m.type, text: m.content?.text || m.content?.comment || (m.type === 'file' ? `📎 ${m.content?.file?.name || 'File'}` : '') })).sort((a, b) => a.time - b.time) }); }
  catch (e) { fail(res, e); }
});
/* message a colleague who has no chat open yet: Zoho Cliq creates the direct chat (POST /buddies/{email}/message) */
zohoRouter.post('/zoho/cliq/users/message', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase(), text = String(req.body?.text || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ error: 'Choose a colleague or enter their Zoho email address.' });
  if (!text) return res.status(400).json({ error: 'Type a message.' });
  if (text.length > 5000) return res.status(400).json({ error: 'Messages can be up to 5,000 characters.' });
  try { await zcall(req.user.id, cliqHost, `/api/v2/buddies/${encodeURIComponent(email)}/message`, { method: 'POST', body: { text } }); res.json({ ok: true }); }
  catch (e) { fail(res, e.zohoStatus === 404 || e.zohoStatus === 400 ? Object.assign(new Error(`Zoho Cliq couldn’t find ${email}. Check the address — the person needs a Zoho Cliq account in your organisation.`), { status: 400 }) : e); }
});
zohoRouter.post('/zoho/cliq/chats/:id/message', async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Type a message.' });
  if (text.length > 5000) return res.status(400).json({ error: 'Messages can be up to 5,000 characters.' });
  try { const j = await zcall(req.user.id, cliqHost, `/api/v2/chats/${encodeURIComponent(req.params.id)}/message`, { method: 'POST', body: { text, sync_message: true } }); res.json({ ok: true, id: j?.message_id ? String(j.message_id) : null }); }
  catch (e) { fail(res, e); }
});
