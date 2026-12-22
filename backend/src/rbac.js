/*
 * Role-based access control (RBAC)
 *
 *   Role      system roles (Super Admin … Client User) and custom roles. Each role has
 *               base     the system role whose behaviour it follows (what the screens show, data scope)
 *               pages    the pages it opens (NULL = the built-in menu rules of its base role)
 *               actions  what it may do (NULL = the defaults of its base role, ACTIONS below)
 *   Person    gets a role (the Role on their Users record) plus their own changes on top:
 *               grants   pages / actions allowed for this person only
 *               denies   pages / actions taken away from this person only
 *
 * The server enforces the actions (managing users, roles and team changes); the screens use the pages.
 */
import { Router } from 'express';
import { pool } from './db.js';
import { ROLE_OF_STAFF } from './collections.js';

export const SYSTEM_ROLES = [
  ['superadmin', 'Super Admin'], ['manager', 'Manager'], ['teamlead', 'Team Lead'], ['crt', 'CRT'], ['dataentry', 'Data Entry'],
  ['qc', 'QC'], ['executive', 'Executive'], ['clientadmin', 'Client Admin'], ['clientuser', 'Client User'],
];
const SYS = Object.fromEntries(SYSTEM_ROLES);
const INTERNAL = SYSTEM_ROLES.map(r => r[0]).filter(r => !/^client/.test(r));

/* [key, label, what it allows, base roles that have it by default] */
export const ACTIONS = [
  ['users.manage', 'Manage users and teams', 'Add and edit staff, teams and client portal users; reset passwords.', ['superadmin', 'manager']],
  ['roles.manage', 'Manage roles and permissions', 'Create roles and change what each role and each person can open and do.', ['superadmin', 'manager']],
  ['teams.temp', 'Temporary team changes', 'Move a person to another team for set dates; their own team comes back automatically.', ['superadmin', 'manager', 'teamlead']],
];
const ACTION_KEYS = new Set(ACTIONS.map(a => a[0]));
const ALWAYS = { superadmin: ['users.manage', 'roles.manage'] };   // a Super Admin can never lock everyone out

const DDL = [
  `CREATE TABLE IF NOT EXISTS rbac_roles (
    id          VARCHAR(40)  NOT NULL COMMENT 'system role id, or r-<name> for a custom role',
    name        VARCHAR(80)  NOT NULL,
    base        VARCHAR(30)  NOT NULL COMMENT 'system role whose behaviour it follows',
    description VARCHAR(255) NULL,
    pages       LONGTEXT     NULL COMMENT 'JSON array of page ids; NULL = built-in menu rules of the base role',
    actions     LONGTEXT     NULL COMMENT 'JSON array of action keys; NULL = defaults of the base role',
    is_system   TINYINT(1)   NOT NULL DEFAULT 0,
    updated_by  INT UNSIGNED NULL,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id), UNIQUE KEY uq_rbac_roles_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS rbac_user_access (
    user_id     INT UNSIGNED NOT NULL COMMENT 'app_users.id',
    grants      LONGTEXT     NOT NULL COMMENT 'JSON array: pages / actions allowed for this person only',
    denies      LONGTEXT     NOT NULL COMMENT 'JSON array: pages / actions taken away from this person only',
    note        VARCHAR(255) NULL,
    updated_by  INT UNSIGNED NULL,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];
export async function ensureRbacTables(conn = pool) { for (const q of DDL) await conn.query(q); }

const arr = v => { if (v == null) return null; try { const a = typeof v === 'string' ? JSON.parse(v) : v; return Array.isArray(a) ? a.map(String) : null; } catch { return null; } };
const keyOk = k => typeof k === 'string' && /^[a-z0-9][a-z0-9.-]{0,59}$/.test(k);
const cleanKeys = (list, max = 400) => [...new Set((Array.isArray(list) ? list : []).filter(keyOk))].slice(0, max);

/* every role: the system ones (with any saved change) and the custom ones */
export async function allRoles(conn = pool) {
  const [rows] = await conn.query('SELECT id, name, base, description, pages, actions, is_system FROM rbac_roles');
  const saved = new Map(rows.map(r => [r.id, r]));
  const sys = SYSTEM_ROLES.map(([id, name]) => { const r = saved.get(id);
    return { id, name, base: id, description: r?.description || '', pages: arr(r?.pages), actions: arr(r?.actions), system: true, client: /^client/.test(id) }; });
  const custom = rows.filter(r => !SYS[r.id]).map(r => ({ id: r.id, name: r.name, base: SYS[r.base] ? r.base : 'executive', description: r.description || '', pages: arr(r.pages), actions: arr(r.actions), system: false, client: /^client/.test(r.base) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [...sys, ...custom];
}

/* Users record role label → role (system or custom) */
export async function roleOfLabel(label, conn = pool) {
  const sys = ROLE_OF_STAFF[label] || SYSTEM_ROLES.find(r => r[1] === label)?.[0];
  if (sys) return { id: sys, base: sys };
  const [[r]] = await conn.query('SELECT id, base FROM rbac_roles WHERE name = ?', [String(label || '')]);
  return r && SYS[r.base] ? { id: r.id, base: r.base } : null;
}

const defaultActions = base => ACTIONS.filter(a => a[3].includes(base)).map(a => a[0]);

/** what this signed-in person may open and do */
export async function accessFor(user, conn = pool) {
  let label = SYS[user.role_id] || user.role_id;
  if (user.staff_id) { const [[s]] = await conn.query('SELECT role FROM staff WHERE rec_key = ? AND deleted = 0', [user.staff_id]); if (s?.role) label = s.role; }
  const roles = await allRoles(conn);
  const ref = await roleOfLabel(label, conn);
  const role = roles.find(r => r.id === ref?.id && r.base === user.role_id) || roles.find(r => r.id === user.role_id) || { id: user.role_id, name: label, base: user.role_id, pages: null, actions: null };
  const [[a]] = await conn.query('SELECT grants, denies FROM rbac_user_access WHERE user_id = ?', [user.id]);
  const grants = arr(a?.grants) || [], denies = arr(a?.denies) || [];
  const acts = new Set(role.actions || defaultActions(role.base));
  grants.filter(k => ACTION_KEYS.has(k)).forEach(k => acts.add(k));
  denies.filter(k => ACTION_KEYS.has(k)).forEach(k => acts.delete(k));
  (ALWAYS[role.base] || []).forEach(k => acts.add(k));
  return {
    roleId: role.id, roleName: role.name, base: role.base, pages: role.pages, grants, denies, actions: [...acts],
    tz: process.env.APP_TZ || 'Asia/Kolkata',
    roles: roles.map(r => ({ id: r.id, name: r.name, base: r.base, client: r.client, system: r.system })),
    catalog: { actions: ACTIONS.map(([key, label, desc, roles]) => ({ key, label, desc, roles })) },
  };
}

export async function can(req, key) {
  if (!req.access) req.access = await accessFor(req.user);
  return req.access.actions.includes(key);
}
/** middleware: only people with this action */
export const needs = key => async (req, res, next) => {
  try { if (await can(req, key)) return next(); } catch (e) { return next(e); }
  const a = ACTIONS.find(x => x[0] === key);
  res.status(403).json({ error: `You don’t have permission to ${a ? a[1].toLowerCase() : key}. Ask an administrator to give it to you in User Management → Roles & Permissions.`, code: 'forbidden', permission: key });
};

/* ---------------------------------------------------------------- API */
export const rbacRouter = Router();

rbacRouter.get('/rbac/me', async (req, res) => { res.set('Cache-Control', 'no-store'); res.json(await accessFor(req.user)); });

rbacRouter.get('/rbac', needs('roles.manage'), async (req, res) => {
  const roles = await allRoles();
  const [users] = await pool.query(`SELECT u.id, u.email, u.name, u.role_id base, u.staff_id staffId, u.client_code client, u.active, s.role label, a.grants, a.denies, a.note
    FROM app_users u LEFT JOIN staff s ON s.rec_key = u.staff_id AND s.deleted = 0 LEFT JOIN rbac_user_access a ON a.user_id = u.id ORDER BY u.name`);
  res.set('Cache-Control', 'no-store');
  res.json({ roles, actions: ACTIONS.map(([key, label, desc, r]) => ({ key, label, desc, roles: r })),
    users: users.map(u => ({ id: u.id, email: u.email, name: u.name, base: u.base, staffId: u.staffId, client: u.client, active: !!u.active, role: u.label || SYS[u.base] || u.base, grants: arr(u.grants) || [], denies: arr(u.denies) || [], note: u.note || '' })) });
});

const roleBody = b => ({
  description: String(b?.description || '').trim().slice(0, 255),
  pages: b?.pages === null ? null : cleanKeys(b?.pages),
  actions: b?.actions === null ? null : cleanKeys(b?.actions).filter(k => ACTION_KEYS.has(k)),
});

rbacRouter.post('/rbac/roles', needs('roles.manage'), async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 80), base = String(req.body?.base || '');
  if (!name) return res.status(400).json({ error: 'Enter the role name.', field: 'name' });
  if (!SYS[base]) return res.status(400).json({ error: 'Choose the role it is based on.', field: 'base' });
  const roles = await allRoles();
  if (roles.some(r => r.name.toLowerCase() === name.toLowerCase())) return res.status(409).json({ error: 'A role with this name already exists.', field: 'name' });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'role';
  let id = `r-${slug}`, i = 2; while (roles.some(r => r.id === id)) id = `r-${slug}-${i++}`;
  const b = roleBody(req.body);
  await pool.query('INSERT INTO rbac_roles (id, name, base, description, pages, actions, is_system, updated_by) VALUES (?,?,?,?,?,?,0,?)',
    [id, name, base, b.description, b.pages && JSON.stringify(b.pages), b.actions && JSON.stringify(b.actions), req.user.id]);
  res.json({ ok: true, id, roles: await allRoles() });
});

rbacRouter.put('/rbac/roles/:id', needs('roles.manage'), async (req, res) => {
  const id = String(req.params.id), roles = await allRoles(), r = roles.find(x => x.id === id);
  if (!r) return res.status(404).json({ error: 'Role not found.' });
  const b = roleBody(req.body);
  if (r.base === 'superadmin' && b.pages && !b.pages.includes('users')) b.pages.push('users');   // keeps the way back in
  await pool.query(`INSERT INTO rbac_roles (id, name, base, description, pages, actions, is_system, updated_by) VALUES (?,?,?,?,?,?,?,?)
    ON DUPLICATE KEY UPDATE description = VALUES(description), pages = VALUES(pages), actions = VALUES(actions), updated_by = VALUES(updated_by)`,
    [id, r.name, r.base, b.description, b.pages && JSON.stringify(b.pages), b.actions && JSON.stringify(b.actions), r.system ? 1 : 0, req.user.id]);
  res.json({ ok: true, roles: await allRoles() });
});

rbacRouter.delete('/rbac/roles/:id', needs('roles.manage'), async (req, res) => {
  const id = String(req.params.id), roles = await allRoles(), r = roles.find(x => x.id === id);
  if (!r) return res.status(404).json({ error: 'Role not found.' });
  if (r.system) return res.status(400).json({ error: 'System roles can’t be deleted. Reset its access to the default instead.' });
  const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM staff WHERE deleted = 0 AND role = ?', [r.name]);
  if (n) return res.status(409).json({ error: `${n} ${n === 1 ? 'person has' : 'people have'} this role. Give them another role first.` });
  await pool.query('DELETE FROM rbac_roles WHERE id = ?', [id]);
  res.json({ ok: true, roles: await allRoles() });
});

/* one person: their role (Users record) and their own allowed / removed pages and actions */
rbacRouter.put('/rbac/users/:id', needs('roles.manage'), async (req, res) => {
  const uid = Number(req.params.id);
  const [[u]] = await pool.query('SELECT * FROM app_users WHERE id = ?', [uid]);
  if (!u) return res.status(404).json({ error: 'Account not found.' });
  const grants = cleanKeys(req.body?.grants), denies = cleanKeys(req.body?.denies).filter(k => !grants.includes(k));
  if (uid === req.user.id && denies.includes('roles.manage')) return res.status(400).json({ error: 'You can’t take away your own permission to manage roles. Ask another administrator.' });
  let label = null, base = u.role_id;
  if (req.body?.role != null && u.staff_id) {
    label = String(req.body.role);
    const ref = await roleOfLabel(label);
    if (!ref || /^client/.test(ref.base)) return res.status(400).json({ error: 'Choose a staff role.', field: 'role' });
    if (uid === req.user.id && ref.base !== u.role_id) return res.status(400).json({ error: 'You can’t change your own role. Ask another administrator.', field: 'role' });
    base = ref.base;
  }
  await pool.query(`INSERT INTO rbac_user_access (user_id, grants, denies, note, updated_by) VALUES (?,?,?,?,?)
    ON DUPLICATE KEY UPDATE grants = VALUES(grants), denies = VALUES(denies), note = VALUES(note), updated_by = VALUES(updated_by)`,
    [uid, JSON.stringify(grants), JSON.stringify(denies), String(req.body?.note || '').slice(0, 255), req.user.id]);
  if (label) {
    /* the role lives on the person's Users record: change it there too (key order of the record kept) */
    const [[s]] = await pool.query('SELECT doc FROM staff WHERE rec_key = ?', [u.staff_id]);
    if (s) { const d = JSON.parse(s.doc); if (d.role !== label) { d.role = label; await pool.query('UPDATE staff SET doc = ?, updated_by = ? WHERE rec_key = ?', [JSON.stringify(d), req.user.id, u.staff_id]); } }
    await pool.query('UPDATE app_users SET role_id = ? WHERE id = ?', [base, uid]);
  }
  res.json({ ok: true });
});

export const INTERNAL_ROLES = INTERNAL;
