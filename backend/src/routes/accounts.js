/* User Management → Client users: client portal sign-in accounts (internal staff accounts follow the Users list). */
import { Router } from 'express';
import { pool } from '../db.js';
import { tempPassword, hashPassword } from '../auth.js';
import { can } from '../rbac.js';

export const accountsRouter = Router();
/* Roles & Permissions → "Manage users and teams" */
const mgr = async (req, res) => { if (await can(req, 'users.manage')) return true; res.status(403).json({ error: 'You don’t have permission to manage accounts.', code: 'forbidden', permission: 'users.manage' }); return false; };
const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

accountsRouter.get('/accounts/client-users', async (req, res) => {
  if (!(await mgr(req, res))) return;
  const [rows] = await pool.query("SELECT id, email, name, role_id role, client_code client, active, last_login_at lastLogin, created_at created FROM app_users WHERE role_id IN ('clientadmin','clientuser') ORDER BY client_code, name");
  res.json({ rows: rows.map(r => ({ ...r, active: !!r.active })) });
});

accountsRouter.post('/accounts/client-users', async (req, res) => {
  if (!(await mgr(req, res))) return;
  const name = String(req.body?.name || '').trim(), email = String(req.body?.email || '').trim().toLowerCase();
  const role = req.body?.role === 'clientuser' ? 'clientuser' : 'clientadmin', client = String(req.body?.client || '').trim();
  if (!name) return res.status(400).json({ error: 'Enter the person’s name.', field: 'name' });
  if (!okEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.', field: 'email' });
  if (!client) return res.status(400).json({ error: 'Choose the client.', field: 'client' });
  const [[dup]] = await pool.query('SELECT id FROM app_users WHERE email = ?', [email]);
  if (dup) return res.status(409).json({ error: 'Someone already signs in with this email.', field: 'email' });
  const pw = tempPassword();
  const [r] = await pool.query('INSERT INTO app_users (email, name, role_id, client_code, password_hash, must_change_pw, active) VALUES (?,?,?,?,?,1,1)', [email, name, role, client, await hashPassword(pw)]);
  res.json({ id: r.insertId, name, email, tempPassword: pw });
});

accountsRouter.patch('/accounts/client-users/:id', async (req, res) => {
  if (!(await mgr(req, res))) return;
  const [[u]] = await pool.query("SELECT * FROM app_users WHERE id = ? AND role_id IN ('clientadmin','clientuser')", [req.params.id]);
  if (!u) return res.status(404).json({ error: 'Account not found' });
  const name = req.body?.name != null ? String(req.body.name).trim() || u.name : u.name;
  const role = ['clientadmin', 'clientuser'].includes(req.body?.role) ? req.body.role : u.role_id;
  const active = req.body?.active != null ? (req.body.active ? 1 : 0) : u.active;
  await pool.query('UPDATE app_users SET name = ?, role_id = ?, active = ? WHERE id = ?', [name, role, active, u.id]);
  res.json({ ok: true });
});

accountsRouter.post('/accounts/client-users/:id/reset-password', async (req, res) => {
  if (!(await mgr(req, res))) return;
  const [[u]] = await pool.query("SELECT id, name, email FROM app_users WHERE id = ? AND role_id IN ('clientadmin','clientuser')", [req.params.id]);
  if (!u) return res.status(404).json({ error: 'Account not found' });
  const pw = tempPassword();
  await pool.query('UPDATE app_users SET password_hash = ?, must_change_pw = 1, failed_logins = 0, locked_until = NULL WHERE id = ?', [await hashPassword(pw), u.id]);
  res.json({ name: u.name, email: u.email, tempPassword: pw });
});
