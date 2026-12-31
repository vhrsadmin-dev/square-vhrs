import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from './db.js';
import { config } from './config.js';
import { staffActive } from './collections.js';
import { roleOfLabel } from './rbac.js';

const COOKIE = 'sq_session';
const MAX_FAILS = 5, LOCK_MIN = 15;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 11);   // keeps unknown-email replies as slow as wrong-password ones

export const publicUser = u => ({
  id: u.id, email: String(u.email).endsWith('.invalid') ? '' : u.email, username: u.username || null, name: u.name, role: u.role_id, staffId: u.staff_id, clientCode: u.client_code, mustChangePassword: !!u.must_change_pw,
});

const cookieOpts = () => ({ httpOnly: true, sameSite: config.cookieSameSite, secure: config.cookieSecure || config.cookieSameSite === 'none', path: '/', maxAge: config.sessionHours * 3600e3 });

export const tempPassword = () => `Sq-${crypto.randomBytes(5).toString('base64url')}${Math.floor(10 + Math.random() * 89)}`;
export const hashPassword = pw => bcrypt.hash(pw, 11);
export const pwOk = pw => typeof pw === 'string' && pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw);

/** every request after sign-in: verify the session and that the account is still active */
export async function requireAuth(req, res, next) {
  try {
    const tok = req.cookies[COOKIE];
    if (!tok) return res.status(401).json({ error: 'Please sign in.' });
    const { uid } = jwt.verify(tok, config.jwtSecret);
    const [[u]] = await pool.query('SELECT * FROM app_users WHERE id = ? AND active = 1', [uid]);
    if (!u) { res.clearCookie(COOKIE, { path: '/' }); return res.status(401).json({ error: 'Your account is no longer active.' }); }
    req.user = u;
    next();
  } catch {
    res.clearCookie(COOKIE, { path: '/' });
    res.status(401).json({ error: 'Your session has ended. Please sign in again.' });
  }
}

/** create or update sign-in accounts for staff records (Users page). Returns new accounts with their temporary passwords. */
export async function provisionStaffAccounts(conn, staffDocs) {
  const made = [];
  for (const s of staffDocs) {
    const email = String(s.email || '').trim().toLowerCase();
    const role = (await roleOfLabel(s.role, conn))?.base;   // the role's screen profile (rbac_roles)
    if (!email || !role) continue;
    const [[acc]] = await conn.query('SELECT id FROM app_users WHERE staff_id = ? OR email = ? LIMIT 1', [s.id, email]);
    if (acc) {
      await conn.query('UPDATE app_users SET name = ?, role_id = ?, active = ?, staff_id = ? WHERE id = ?', [s.name, role, staffActive(s.status) ? 1 : 0, s.id, acc.id]);
    } else {
      const pw = tempPassword();
      await conn.query('INSERT INTO app_users (email, name, role_id, staff_id, password_hash, must_change_pw, active) VALUES (?,?,?,?,?,1,?)',
        [email, s.name, role, s.id, await hashPassword(pw), staffActive(s.status) ? 1 : 0]);
      made.push({ name: s.name, email, tempPassword: pw });
    }
  }
  return made;
}

/* simple per-IP throttle for the sign-in endpoint */
const hits = new Map();
const throttled = ip => {
  const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 60e3);
  h.push(now); hits.set(ip, h);
  return h.length > 20;
};

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  if (throttled(req.ip)) return res.status(429).json({ error: 'Too many attempts. Wait a minute and try again.' });
  const email = String(req.body?.email || '').trim().toLowerCase(), password = String(req.body?.password || '');
  if (!email || !password) return res.status(400).json({ error: 'Enter your username or email, and your password.' });
  const [[u]] = await pool.query('SELECT * FROM app_users WHERE email = ? OR username = ? ORDER BY email = ? DESC LIMIT 1', [email, email, email]);
  const bad = () => res.status(401).json({ error: 'That username or email and password don’t match an active account.' });
  if (!u) { await bcrypt.compare(password, DUMMY_HASH); return bad(); }
  if (u.locked_until && new Date(String(u.locked_until).replace(' ', 'T') + 'Z') > new Date()) return res.status(423).json({ error: `Account locked after ${MAX_FAILS} failed attempts. Try again in ${LOCK_MIN} minutes.` });
  if (!u.active) return bad();
  if (!(await bcrypt.compare(password, u.password_hash))) {
    const fails = u.failed_logins + 1;
    await pool.query('UPDATE app_users SET failed_logins = ?, locked_until = IF(? >= ?, UTC_TIMESTAMP() + INTERVAL ? MINUTE, NULL) WHERE id = ?', [fails >= MAX_FAILS ? 0 : fails, fails, MAX_FAILS, LOCK_MIN, u.id]);
    return bad();
  }
  await pool.query('UPDATE app_users SET failed_logins = 0, locked_until = NULL, last_login_at = UTC_TIMESTAMP() WHERE id = ?', [u.id]);
  res.cookie(COOKIE, jwt.sign({ uid: u.id }, config.jwtSecret, { expiresIn: `${config.sessionHours}h` }), cookieOpts());
  res.locals.actor = u; res.json({ user: publicUser(u) });
});

authRouter.post('/logout', (req, res) => { res.clearCookie(COOKIE, { path: '/', sameSite: config.cookieSameSite, secure: config.cookieSecure || config.cookieSameSite === 'none' }); res.json({ ok: true }); });

authRouter.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

authRouter.post('/change-password', requireAuth, async (req, res) => {
  const { current, next } = req.body || {};
  if (!(await bcrypt.compare(String(current || ''), req.user.password_hash))) return res.status(400).json({ error: 'Your current password is not correct.', field: 'current' });
  if (!pwOk(next)) return res.status(400).json({ error: 'Use at least 8 characters with a letter and a number.', field: 'next' });
  if (next === current) return res.status(400).json({ error: 'Choose a password you haven’t used for this account.', field: 'next' });
  await pool.query('UPDATE app_users SET password_hash = ?, must_change_pw = 0 WHERE id = ?', [await hashPassword(next), req.user.id]);
  res.json({ ok: true });
});
