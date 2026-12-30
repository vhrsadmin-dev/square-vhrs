/* Client sign-in accounts (Client Master → a client → Client login). Internal staff accounts follow the Users list. Rules: src/clientlogins.js */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { hashPassword } from '../auth.js';
import { can } from '../rbac.js';
import { createLogin, listLogins, cleanUsername, checkPassword, cleanRole, freeUsername } from '../clientlogins.js';

export const accountsRouter = Router();
/* whoever may edit clients or manage users */
const mgr = f => async (req, res, next) => {
  try {
    if (/^client/.test(req.user.role_id) || !((await can(req, 'clients.manage')) || (await can(req, 'users.manage')))) return res.status(403).json({ error: 'You don’t have permission to manage client logins.', code: 'forbidden', permission: 'clients.manage' });
    await f(req, res);
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') res.status(409).json({ error: 'This username is already taken.', field: 'username' }); else if (e.status) res.status(e.status).json({ error: e.message, field: e.field }); else next(e); }
};
const one = async id => { const [[u]] = await pool.query("SELECT * FROM app_users WHERE id = ? AND role_id IN ('clientadmin','clientuser')", [id]); if (!u) throw Object.assign(new Error('This login no longer exists.'), { status: 404 }); return u; };

accountsRouter.get('/accounts/client-users', mgr(async (req, res) => { res.set('Cache-Control', 'no-store'); res.json({ rows: await listLogins(String(req.query.client || '')) }); }));

accountsRouter.post('/accounts/client-users', mgr(async (req, res) => {
  const code = String(req.body?.client || '').trim(), out = await tx(async c => {
    const [[m]] = await c.query('SELECT code, name, spoc_email email FROM client_master WHERE code = ?', [code]); if (!m) throw Object.assign(new Error('Choose the client.'), { status: 400, field: 'client' });
    return createLogin(c, req.body, m);
  });
  res.json(out);
}));

accountsRouter.patch('/accounts/client-users/:id', mgr(async (req, res) => {
  const u = await one(req.params.id), b = req.body || {}, name = b.name != null ? String(b.name).trim().slice(0, 190) || u.name : u.name, role = b.role != null ? cleanRole(b.role) : u.role_id, active = b.active != null ? (b.active ? 1 : 0) : u.active;
  let username = u.username, email = u.email;
  if (b.username != null) { username = cleanUsername(b.username); await freeUsername(pool, username, u.id); if (username.includes('@')) email = username; }
  await pool.query('UPDATE app_users SET name = ?, role_id = ?, active = ?, username = ?, email = ? WHERE id = ?', [name, role, active, username, email, u.id]);
  res.json({ ok: true });
}));

/* { password, change }: a new password; also unlocks the account */
accountsRouter.post('/accounts/client-users/:id/reset-password', mgr(async (req, res) => {
  const u = await one(req.params.id), pw = checkPassword(req.body?.password);
  await pool.query('UPDATE app_users SET password_hash = ?, must_change_pw = ?, failed_logins = 0, locked_until = NULL WHERE id = ?', [await hashPassword(pw), req.body?.change ? 1 : 0, u.id]);
  res.json({ ok: true, username: u.username || u.email });
}));
