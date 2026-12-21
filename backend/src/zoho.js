/* Zoho OAuth (per person), token storage and authorised calls to Zoho Mail and Zoho Cliq.

   API client: each person may save their own Zoho API client (Client ID + Secret) in Mailbox → Zoho Mail → Settings.
   Without one, the server's client in backend/.env is used: ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_DC.
   Redirect URL to register in the Zoho API Console: ZOHO_REDIRECT_URI, or <APP_URL>/api/zoho/callback. */
import crypto from 'node:crypto';
import { pool } from './db.js';
import { config } from './config.js';
import { explainCert } from './tlscheck.js';

/** fetch, with a refused secure connection explained (office firewall / antivirus inspection …) */
async function sfetch(url, opts) {
  try { return await fetch(url, opts); }
  catch (e) {
    const c = e.cause || e, u = new URL(url);
    const why = await explainCert(c, u.hostname, u.port || 443);
    throw Object.assign(new Error(why || `Can’t reach ${u.hostname} (${c.code || c.message}). Check the internet connection.`), { status: 502, code: why ? 'cert' : 'network', certText: why || undefined });
  }
}

const env = process.env;
export const ZOHO_SCOPES = [
  'ZohoMail.accounts.READ', 'ZohoMail.folders.ALL', 'ZohoMail.messages.ALL',   // folders.ALL: create / rename / delete custom folders (API connection — connect Zoho again once)
  'ZohoCliq.Chats.READ', 'ZohoCliq.Messages.READ', 'ZohoCliq.Webhooks.CREATE',
];
const DC = () => (env.ZOHO_DC || 'in').replace(/^\./, '');
export const redirectUri = () => env.ZOHO_REDIRECT_URI || (env.APP_URL ? `${env.APP_URL.replace(/\/$/, '')}/api/zoho/callback` : '');
/* ZOHO_*_URL override the hosts (testing against a mock, or a corporate proxy) */
export const accountsHost = dc => env.ZOHO_ACCOUNTS_URL || `https://accounts.zoho.${dc || DC()}`;
export const mailHost = dc => env.ZOHO_MAIL_URL || `https://mail.zoho.${dc || DC()}`;
export const cliqHost = dc => env.ZOHO_CLIQ_URL || `https://cliq.zoho.${dc || DC()}`;

/* secrets are encrypted at rest */
const KEY = crypto.createHash('sha256').update(env.ZOHO_TOKEN_KEY || config.jwtSecret).digest();
export const seal = s => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv); const out = Buffer.concat([c.update(String(s), 'utf8'), c.final()]); return [iv, c.getAuthTag(), out].map(b => b.toString('base64url')).join('.'); };
export const open = s => { const [iv, tag, d] = String(s).split('.').map(x => Buffer.from(x, 'base64url')); const c = crypto.createDecipheriv('aes-256-gcm', KEY, iv); c.setAuthTag(tag); return Buffer.concat([c.update(d), c.final()]).toString('utf8'); };

/** the API client used for this person: their own (saved in Settings) or the server's */
export async function clientCreds(userId) {
  const [[o]] = userId ? await pool.query('SELECT client_id, client_secret, dc FROM zoho_oauth_clients WHERE user_id = ?', [userId]) : [[]];
  const [[m]] = userId && !o ? await pool.query('SELECT client_id, client_secret, dc FROM zoho_mail_configs WHERE user_id = ?', [userId]) : [[]];
  const c = o || m;   // own client (Settings or the Cliq panel); older setups kept it on the mailbox row
  if (c && c.client_id && c.client_secret) {
    try { return { id: c.client_id, secret: open(c.client_secret), dc: c.dc || DC(), own: true }; }
    catch { throw Object.assign(new Error('Your saved Zoho client secret can’t be read (the server key changed). Enter it again in Settings.'), { status: 409, code: 'reconnect' }); }
  }
  if (env.ZOHO_CLIENT_ID && env.ZOHO_CLIENT_SECRET) return { id: env.ZOHO_CLIENT_ID, secret: env.ZOHO_CLIENT_SECRET, dc: DC(), own: false };
  return null;
}
export const serverClientConfigured = () => !!(env.ZOHO_CLIENT_ID && env.ZOHO_CLIENT_SECRET && redirectUri());
export const zohoConfigured = async userId => !!(redirectUri() && await clientCreds(userId).catch(() => null));

export const authUrl = (state, creds) => `${accountsHost(creds.dc)}/oauth/v2/auth?${new URLSearchParams({ scope: ZOHO_SCOPES.join(','), client_id: creds.id, response_type: 'code', access_type: 'offline', prompt: 'consent', redirect_uri: redirectUri(), state })}`;

async function tokenCall(host, params, creds) {
  const r = await sfetch(`${host}/oauth/v2/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: creds.id, client_secret: creds.secret, ...params }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw Object.assign(new Error(j.error === 'invalid_client' ? 'Zoho does not recognise this Client ID / Secret for this data centre. Check them in Settings (and that the client was made in the same Zoho data centre).' : j.error === 'invalid_code' ? 'The Zoho sign-in code expired or was already used. Click Connect Zoho again.' : `Zoho sign-in failed: ${j.error || r.status}`), { code: j.error || 'token' });
  return j;
}
export const exchangeCode = (code, host, creds) => tokenCall(host || accountsHost(creds.dc), { grant_type: 'authorization_code', code, redirect_uri: redirectUri() }, creds);

export async function getAccount(userId) {
  const [[a]] = await pool.query('SELECT * FROM zoho_accounts WHERE user_id = ?', [userId]);
  return a || null;
}
/** a valid access token for this person (refreshed when it is about to expire) */
export async function accessToken(userId) {
  const a = await getAccount(userId);
  if (!a) throw Object.assign(new Error('Connect your Zoho account first.'), { status: 409, code: 'not_connected' });
  if (a.access_token && a.expires_at && new Date(String(a.expires_at).replace(' ', 'T') + 'Z') - Date.now() > 120e3) return { token: open(a.access_token), acc: a };
  const creds = await clientCreds(userId);
  if (!creds) throw Object.assign(new Error('No Zoho API client is set up. Add your Client ID and Secret in Settings.'), { status: 409, code: 'reconnect' });
  let j;
  try { j = await tokenCall(accountsHost(a.dc), { grant_type: 'refresh_token', refresh_token: open(a.refresh_token) }, creds); }
  catch (e) { if (e.code === 'cert' || e.code === 'network') throw e; throw Object.assign(new Error('Your Zoho connection has expired. Connect Zoho again (Settings → Connect Zoho).'), { status: 409, code: 'reconnect' }); }
  await pool.query('UPDATE zoho_accounts SET access_token = ?, expires_at = UTC_TIMESTAMP() + INTERVAL ? SECOND WHERE user_id = ?', [seal(j.access_token), Math.max(60, (+j.expires_in || 3600) - 60), userId]);
  return { token: j.access_token, acc: a };
}
async function zfetch(userId, base, path, { method = 'GET', body, query } = {}) {
  const { token, acc } = await accessToken(userId);
  const url = `${base(acc.dc)}${path}${query ? `?${new URLSearchParams(query)}` : ''}`;
  return sfetch(url, { method, headers: { Authorization: `Zoho-oauthtoken ${token}`, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
}
const zerr = (r, j) => {
  const msg = j?.data?.moreInfo || j?.status?.description || j?.data?.errorCode || j?.message || j?.code || `HTTP ${r.status}`;
  return Object.assign(new Error(r.status === 429 ? 'Zoho is limiting requests — try again in a minute.' : `Zoho: ${msg}`), { status: r.status === 401 ? 409 : r.status === 429 ? 429 : 502, code: r.status === 401 ? 'reconnect' : undefined, zohoStatus: r.status });
};
/** authorised JSON call to a Zoho API */
export async function zcall(userId, base, path, opts = {}) {
  const r = await zfetch(userId, base, path, opts);
  const text = await r.text(); let j = {}; try { j = text ? JSON.parse(text) : {}; } catch { j = { raw: text }; }
  if (!r.ok) throw zerr(r, j);
  return j;
}
/** authorised binary download (attachments) */
export async function zcallRaw(userId, base, path) {
  const r = await zfetch(userId, base, path);
  if (!r.ok) { let j = {}; try { j = await r.json(); } catch { /* binary error body */ } throw zerr(r, j); }
  return { buf: Buffer.from(await r.arrayBuffer()), type: r.headers.get('content-type') || 'application/octet-stream' };
}
