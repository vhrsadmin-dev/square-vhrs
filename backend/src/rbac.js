/*
 * Role-based access control (RBAC)
 *
 *   Role      every role is a row of the table rbac_roles — there are no roles in the code. Each has
 *               base     the screen profile: whose screens the app shows (dashboard, data scope); PROFILES below
 *               pages    the pages it opens
 *               actions  what it may do (ACTIONS below)
 *             The starting roles are written once by a migration (database/roles.seed.json). After that they are ordinary rows:
 *             rename, change, add or delete them in User Management → Roles & Permissions.
 *   Person    gets a role by its name (the Role on their Users record) plus their own changes on top (rbac_user_access):
 *               grants   pages / actions allowed for this person only
 *               denies   pages / actions taken away from this person only
 *
 * The server enforces the actions; the screens use the pages.
 */
import { Router } from 'express';
import { pool, tx } from './db.js';

/* the screen layouts the app has. Not roles: a role points to one of them (rbac_roles.base). */
export const PROFILES = [
  ['superadmin', 'Administration'], ['manager', 'Management'], ['teamlead', 'Team lead'], ['crt', 'Client relationship (CRT)'], ['dataentry', 'Data entry'],
  ['qc', 'Quality check'], ['executive', 'Verification / Operations'], ['clientadmin', 'Client portal — whole organisation'], ['clientuser', 'Client portal — own submissions'],
];
const PROFILE_IDS = new Set(PROFILES.map(p => p[0]));

/* what the server checks: [key, label, what it allows, group] */
export const ACTIONS = [
  ['workflow.mail', 'Send emails and candidates to the Team Lead', 'CRT: review client emails, enter candidates, share them with Data Entry.', 'Candidate workflow'],
  ['workflow.assign', 'Assign candidates to Data Entry', 'Team Lead: receive from CRT, assign and reassign, return to CRT, mark a document as not needed.', 'Candidate workflow'],
  ['mails.oversee', 'Client email checkpoint', 'Operations Head, Admin: is alerted when a client email was not acted on, and sees the emails of every CRT mailbox that are open.', 'Candidate workflow'],
  ['workflow.collect', 'Collect documents and complete data entry', 'Data Entry: contact candidates, send upload links, collect documents, fill the details, submit the case.', 'Candidate workflow'],
  ['checks.assign', 'Assign checks to the verification team', 'Verification Team Lead: receive the checks of the team, assign them, handle insufficiencies and suggestions.', 'Verification'],
  ['workflow.verify', 'Verify checks', 'Verification team: contact employers and institutions, send verification emails, record the result.', 'Verification'],
  ['qc.review', 'Quality control', 'QC: review completed cases, clear them for the report or return a check.', 'Verification'],
  ['reports.deliver', 'Handle customer queries and reports', 'CRT: email insufficiencies and suggestions to customers, clear them, download and send final reports.', 'Verification'],
  ['invoices.manage', 'Invoices and payments', 'CRT, Accounts, Admin: add client invoices with annexure, record payments.', 'Administration'],
  ['clients.manage', 'Add and edit clients', 'Create clients, contacts, agreements, packages and rates in Client Master.', 'Administration'],
  ['users.manage', 'Manage users', 'Add and edit staff, reset passwords.', 'Administration'],
  ['roles.manage', 'Manage roles and permissions', 'Create roles and change what each role and each person can open and do.', 'Administration'],
  ['teams.temp', 'Temporary team changes', 'Move a person to another team for set dates; their own team comes back automatically.', 'Administration'],
];
const ACTION_KEYS = new Set(ACTIONS.map(a => a[0]));
/* the verification teams a person works in, from the name of their team; [] = the name says nothing, so all of them */
export const TEAMS = { address: 'Address', employment: 'Employment', education: 'Education', checks: 'Criminal / ID' };
/* no team in the name = all of them; a Data Entry, CRT or QC team has none ('-') */
export const verifyTeams = team => { const t = String(team || '').toLowerCase(); const L = [/address|field visit/.test(t) && 'address', /employ/.test(t) && 'employment', /educat/.test(t) && 'education', /criminal|court|police|identity|\bid\b|\bchecks?\b/.test(t) && 'checks'].filter(Boolean); return L.length || !/data ?entry|document|\bcrt\b|client relation|\bqc\b|quality/.test(t) ? L : ['-']; };
const actionList = () => ACTIONS.map(([key, label, desc, group]) => ({ key, label, desc, group }));

const parse = v => { try { return typeof v === 'string' ? JSON.parse(v) : v; } catch { return null; } };
const arr = v => { const a = v == null ? null : parse(v); return Array.isArray(a) ? a.map(String) : []; };
const keyOk = k => typeof k === 'string' && /^[a-z0-9][a-z0-9.-]{0,59}$/.test(k);
const cleanKeys = (list, max = 400) => [...new Set((Array.isArray(list) ? list : []).filter(keyOk))].slice(0, max);
const cleanActs = list => cleanKeys(list).filter(k => ACTION_KEYS.has(k));

export async function allRoles(conn = pool) {
  const [rows] = await conn.query('SELECT id, name, base, description, pages, actions FROM rbac_roles ORDER BY sort, name');
  return rows.map(r => ({ id: r.id, name: r.name, base: PROFILE_IDS.has(r.base) ? r.base : 'executive', description: r.description || '', pages: arr(r.pages), actions: arr(r.actions).filter(k => ACTION_KEYS.has(k)), client: /^client/.test(r.base) }));
}
const byName = (roles, label) => roles.find(r => r.name.toLowerCase() === String(label || '').trim().toLowerCase());

/* Users record role label → role */
export async function roleOfLabel(label, conn = pool) { return byName(await allRoles(conn), label) || null; }

const resolve = (user, label, own, roles) => {
  const role = byName(roles, label) || roles.find(r => r.base === user.role_id) || { id: '', name: label || user.role_id, base: user.role_id, pages: [], actions: [] };
  const grants = arr(own?.grants), denies = arr(own?.denies), acts = new Set(role.actions);
  grants.filter(k => ACTION_KEYS.has(k)).forEach(k => acts.add(k));
  denies.forEach(k => acts.delete(k));
  return { role, grants, denies, acts };
};

/* the page Team Candidates (id "wf-lead", kept from when it was the Team Lead Desk so saved permissions stay valid) */
export const DESK = 'wf-lead';
/** the Team Lead's deputies: people who may allocate cases as well, so work goes on when the Team Lead is absent (Team Candidates → Settings → Deputy) */
export async function deputies(conn = pool) {
  const [[r]] = await conn.query("SELECT v FROM wf_settings WHERE k = 'deputy.de'").catch(e => { if (e.code === 'ER_NO_SUCH_TABLE') return [[]]; throw e; });
  return String((r && r.v) || '').split(',').map(Number).filter(Boolean);
}

/** the Team Lead chosen for each verification team (Operations → a team → Team Leads): { address: [user id], … }. Empty = whoever leads it by role and team name */
export async function teamLeads(conn = pool) {
  const [rows] = await conn.query("SELECT s.k, u.id FROM wf_settings s JOIN app_users u ON u.active = 1 AND FIND_IN_SET(u.id, s.v) WHERE s.k LIKE 'lead.%'").catch(e => { if (e.code === 'ER_NO_SUCH_TABLE') return [[]]; throw e; });
  return Object.fromEntries(Object.keys(TEAMS).map(t => [t, rows.filter(r => r.k === `lead.${t}`).map(r => r.id)]));
}
/** which teams a person leads. Changes acts (“Assign checks” follows from being Team Lead) → { vteams: teams the work of this person covers, pteams: team pages in the menu, leads } */
function leadScope(id, acts, v, L) {
  const T = Object.keys(TEAMS), set = T.filter(t => L[t].length), named = set.filter(t => L[t].includes(id)), was = acts.has('checks.assign'), same = leads => ({ vteams: v, pteams: v, leads });
  if (acts.has('roles.manage') || acts.has('mails.oversee')) return same([]);                                    // Admin, Operations Head: all teams
  if (!set.length || (!named.length && acts.has('workflow.assign') && !v.length)) return same(was ? v.filter(t => TEAMS[t]) : []);
  const own = was ? (v.length ? v : T).filter(t => TEAMS[t] && !L[t].length) : [], leads = T.filter(t => own.includes(t) || named.includes(t));
  if (!leads.length) { acts.delete('checks.assign'); return same([]); }
  acts.add('checks.assign'); return { vteams: leads, pteams: [...new Set([...v.filter(t => TEAMS[t]), ...leads])], leads };
}

/** what this signed-in person may open and do */
export async function accessFor(user, conn = pool) {
  let label = '', team = '';
  if (user.staff_id) { const [[s]] = await conn.query('SELECT doc FROM staff WHERE rec_key = ? AND deleted = 0', [user.staff_id]), d = s && parse(s.doc) || {}; label = d.role || ''; team = d.team || ''; }
  const roles = await allRoles(conn);
  const [[a]] = await conn.query('SELECT grants, denies FROM rbac_user_access WHERE user_id = ?', [user.id]);
  const { role, grants, denies, acts } = resolve(user, label, a, roles);
  const deputy = !role.client && acts.has('workflow.collect') && !acts.has('workflow.assign') && (await deputies(conn)).includes(user.id); if (deputy) acts.add('workflow.assign');
  const scope = role.client ? { vteams: [], pteams: [], leads: [] } : leadScope(user.id, acts, verifyTeams(team), await teamLeads(conn));
  const lead = scope.leads.flatMap(t => [`vf-${t}`, 'insufficiency', 'suggestion']);                            // the pages a Team Lead needs, whatever the role has
  const desk = !denies.includes(DESK) && (role.pages.includes(DESK) || grants.includes(DESK) || deputy);
  return {
    deputy, ...scope,                         // verification teams (empty = all)
    desk,                                     // may open Team Candidates; assigning still needs workflow.assign
    roleId: role.id, roleName: role.name, base: role.base, pages: [...new Set([...role.pages, ...(desk ? [DESK] : []), ...lead])], grants, denies, actions: [...acts],
    tz: process.env.APP_TZ || 'Asia/Kolkata',
    roles: roles.map(r => ({ id: r.id, name: r.name, base: r.base, client: r.client, pages: acts.has('roles.manage') ? r.pages : undefined })),
    profiles: PROFILES.map(([id, name]) => ({ id, name })), catalog: { actions: actionList() },
  };
}

/** every active staff account with what it may do — [{ id, name, email, staffId, team, role, acts:Set }] */
export async function staffAccess(conn = pool) {
  const roles = await allRoles(conn);
  const [users] = await conn.query("SELECT id, name, email, role_id, staff_id FROM app_users WHERE active = 1 AND role_id NOT IN ('clientadmin','clientuser') ORDER BY name");
  const [staff] = await conn.query('SELECT rec_key, doc FROM staff WHERE deleted = 0'), [own] = await conn.query('SELECT user_id, grants, denies FROM rbac_user_access');
  const S = new Map(staff.map(s => [s.rec_key, parse(s.doc) || {}])), O = new Map(own.map(o => [o.user_id, o])), D = await deputies(conn), L = await teamLeads(conn);
  return users.map(u => { const s = S.get(u.staff_id) || {}, r = resolve(u, s.role, O.get(u.id), roles), deputy = D.includes(u.id) && r.acts.has('workflow.collect') && !r.acts.has('workflow.assign'); if (deputy) r.acts.add('workflow.assign'); const { leads } = leadScope(u.id, r.acts, verifyTeams(s.team), L); return { deputy, leads, id: u.id, name: u.name, email: u.email, staffId: u.staff_id, team: s.team || '', role: r.role.name, away: /leave/i.test(s.status || ''), acts: r.acts }; });
}

export async function can(req, key) {
  if (!req.access) req.access = await accessFor(req.user);
  return req.access.actions.includes(key);
}
const denied = keys => { const a = ACTIONS.filter(x => keys.includes(x[0])).map(x => `“${x[1]}”`); return { error: `Your role doesn’t have the permission ${a.join(' or ')}. An administrator can give it in User Management → Roles & Permissions.`, code: 'forbidden', permission: keys[0] }; };
/** middleware: only people with (one of) these permissions */
export const needs = (...keys) => async (req, res, next) => {
  try { for (const k of keys) if (await can(req, k)) return next(); } catch (e) { return next(e); }
  res.status(403).json(denied(keys));
};

/** the same, and also everybody who may open Team Candidates (reading only) */
export const needsOrDesk = (...keys) => {
  const strict = needs(...keys);
  return async (req, res, next) => { try { if (!req.access) req.access = await accessFor(req.user); if (req.access.desk) return next(); } catch (e) { return next(e); } return strict(req, res, next); };
};

/* somebody must always be able to open Roles & Permissions and Users: refuse a change that locks everyone out */
async function keepAdmin(conn) {
  if ((await staffAccess(conn)).some(u => u.acts.has('roles.manage') && u.acts.has('users.manage'))) return;
  throw Object.assign(new Error('Nobody would be left who can manage users and roles. Give another active person both permissions first.'), { status: 409 });
}
const send = (res, e, next) => (e.code === 'ER_DUP_ENTRY' ? res.status(409).json({ error: 'A role with this name already exists.', field: 'name' }) : e.status ? res.status(e.status).json({ error: e.message, field: e.field }) : next(e));

/* ---------------------------------------------------------------- API */
export const rbacRouter = Router();

rbacRouter.get('/rbac/me', async (req, res) => { res.set('Cache-Control', 'no-store'); res.json(await accessFor(req.user)); });

rbacRouter.get('/rbac', needs('roles.manage'), async (req, res) => {
  const roles = await allRoles();
  /* put together here, not with a SQL join: the tables may have different collations on an older install */
  const [users] = await pool.query('SELECT id, email, name, role_id, staff_id, client_code, active FROM app_users ORDER BY name');
  const [staff] = await pool.query('SELECT rec_key, doc FROM staff WHERE deleted = 0'), [own] = await pool.query('SELECT user_id, grants, denies, note FROM rbac_user_access');
  const S = new Map(staff.map(s => [s.rec_key, parse(s.doc) || {}])), O = new Map(own.map(o => [o.user_id, o]));
  res.set('Cache-Control', 'no-store');
  res.json({ roles, profiles: PROFILES.map(([id, name]) => ({ id, name })), actions: actionList(),
    users: users.map(u => { const o = O.get(u.id) || {}, label = (S.get(u.staff_id) || {}).role; return { id: u.id, email: u.email, name: u.name, base: u.role_id, staffId: u.staff_id, client: u.client_code, active: !!u.active,
      role: (byName(roles, label) || roles.find(r => r.base === u.role_id) || {}).name || label || '', grants: arr(o.grants), denies: arr(o.denies), note: o.note || '' }; }) });
});

const body = b => ({ name: String(b?.name || '').trim().replace(/\s+/g, ' ').slice(0, 80), base: String(b?.base || ''), description: String(b?.description || '').trim().slice(0, 255), pages: cleanKeys(b?.pages), actions: cleanActs(b?.actions) });
const okBody = b => { if (!b.name) throw Object.assign(new Error('Enter the role name.'), { status: 400, field: 'name' }); if (!PROFILE_IDS.has(b.base)) throw Object.assign(new Error('Choose whose screens the role uses.'), { status: 400, field: 'base' }); };

rbacRouter.post('/rbac/roles', needs('roles.manage'), async (req, res, next) => {
  try {
    const b = body(req.body); okBody(b);
    const roles = await allRoles();
    if (byName(roles, b.name)) return res.status(409).json({ error: 'A role with this name already exists.', field: 'name' });
    const slug = b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'role';
    let id = `r-${slug}`, i = 2; while (roles.some(r => r.id === id)) id = `r-${slug}-${i++}`;
    await pool.query('INSERT INTO rbac_roles (id, name, base, description, pages, actions, sort, updated_by) VALUES (?,?,?,?,?,?,200,?)', [id, b.name, b.base, b.description, JSON.stringify(b.pages), JSON.stringify(b.actions), req.user.id]);
    res.json({ ok: true, id, roles: await allRoles() });
  } catch (e) { send(res, e, next); }
});

rbacRouter.put('/rbac/roles/:id', needs('roles.manage'), async (req, res, next) => {
  try {
    await tx(async c => {
      const [[r]] = await c.query('SELECT id, name, base, description FROM rbac_roles WHERE id = ? FOR UPDATE', [req.params.id]);
      if (!r) throw Object.assign(new Error('This role no longer exists.'), { status: 404 });
      const b = body({ name: r.name, base: r.base, description: r.description, ...req.body }); okBody(b);
      if (/^client/.test(r.base) !== /^client/.test(b.base)) throw Object.assign(new Error('A staff role can’t become a client portal role, or the other way round. Add a new role instead.'), { status: 400, field: 'base' });
      await c.query('UPDATE rbac_roles SET name = ?, base = ?, description = ?, pages = ?, actions = ?, updated_by = ? WHERE id = ?', [b.name, b.base, b.description, JSON.stringify(b.pages), JSON.stringify(b.actions), req.user.id, r.id]);
      /* the people who have it follow a new name or screen profile */
      if (r.name !== b.name || r.base !== b.base) {
        const [staff] = await c.query('SELECT rec_key, doc FROM staff WHERE deleted = 0 FOR UPDATE');
        for (const s of staff) { const d = parse(s.doc); if (!d || String(d.role).toLowerCase() !== r.name.toLowerCase()) continue;
          d.role = b.name; await c.query('UPDATE staff SET doc = ? WHERE rec_key = ?', [JSON.stringify(d), s.rec_key]); await c.query('UPDATE app_users SET role_id = ? WHERE staff_id = ?', [b.base, s.rec_key]); }
      }
      await keepAdmin(c);
    });
    res.json({ ok: true, roles: await allRoles() });
  } catch (e) { send(res, e, next); }
});

/* Permission matrix: several roles at once, all or nothing — { changes: [{ id, pages, actions }] } */
rbacRouter.put('/rbac/matrix', needs('roles.manage'), async (req, res, next) => {
  const L = Array.isArray(req.body?.changes) ? req.body.changes.slice(0, 200) : [];
  if (!L.length) return res.status(400).json({ error: 'Nothing to save.' });
  try {
    await tx(async c => {
      for (const x of L) {
        const [r] = await c.query('UPDATE rbac_roles SET pages = ?, actions = ?, updated_by = ? WHERE id = ?', [JSON.stringify(cleanKeys(x.pages)), JSON.stringify(cleanActs(x.actions)), req.user.id, String(x.id)]);
        if (!r.affectedRows) throw Object.assign(new Error('One of the roles no longer exists. Reload the page.'), { status: 404 });
      }
      await keepAdmin(c);
    });
    res.json({ ok: true, roles: await allRoles() });
  } catch (e) { send(res, e, next); }
});

rbacRouter.delete('/rbac/roles/:id', needs('roles.manage'), async (req, res, next) => {
  try {
    await tx(async c => {
      const roles = await allRoles(c), r = roles.find(x => x.id === req.params.id);
      if (!r) throw Object.assign(new Error('This role no longer exists.'), { status: 404 });
      const [staff] = await c.query('SELECT doc FROM staff WHERE deleted = 0');
      let n = staff.filter(s => String((parse(s.doc) || {}).role).toLowerCase() === r.name.toLowerCase()).length;
      if (r.client && roles.filter(x => x.base === r.base).length === 1) { const [[k]] = await c.query('SELECT COUNT(*) n FROM app_users WHERE role_id = ?', [r.base]); n += +k.n; }
      if (n) throw Object.assign(new Error(`${n} ${n === 1 ? 'person has' : 'people have'} this role. Give them another role first.`), { status: 409 });
      await c.query('DELETE FROM rbac_roles WHERE id = ?', [r.id]);
      await keepAdmin(c);
    });
    res.json({ ok: true, roles: await allRoles() });
  } catch (e) { send(res, e, next); }
});

/* one person: their role (Users record) and their own allowed / removed pages and actions */
rbacRouter.put('/rbac/users/:id', needs('roles.manage'), async (req, res, next) => {
  const uid = Number(req.params.id);
  try {
    await tx(async c => {
      const fail = (status, m, field) => { throw Object.assign(new Error(m), { status, field }); };
      const [[u]] = await c.query('SELECT * FROM app_users WHERE id = ?', [uid]);
      if (!u) fail(404, 'Account not found.');
      const grants = cleanKeys(req.body?.grants), denies = cleanKeys(req.body?.denies).filter(k => !grants.includes(k));
      if (uid === req.user.id && denies.includes('roles.manage')) fail(400, 'You can’t take away your own permission to manage roles. Ask another administrator.');
      if (req.body?.role != null && u.staff_id) {
        const role = await roleOfLabel(req.body.role, c);
        if (!role || role.client) fail(400, 'Choose a staff role.', 'role');
        const [[s]] = await c.query('SELECT doc FROM staff WHERE rec_key = ? FOR UPDATE', [u.staff_id]), d = s && parse(s.doc);
        if (d && d.role !== role.name) {
          if (uid === req.user.id) fail(400, 'You can’t change your own role. Ask another administrator.', 'role');
          d.role = role.name; await c.query('UPDATE staff SET doc = ?, updated_by = ? WHERE rec_key = ?', [JSON.stringify(d), req.user.id, u.staff_id]);
        }
        await c.query('UPDATE app_users SET role_id = ? WHERE id = ?', [role.base, uid]);
      }
      await c.query(`INSERT INTO rbac_user_access (user_id, grants, denies, note, updated_by) VALUES (?,?,?,?,?)
        ON DUPLICATE KEY UPDATE grants = VALUES(grants), denies = VALUES(denies), note = VALUES(note), updated_by = VALUES(updated_by)`, [uid, JSON.stringify(grants), JSON.stringify(denies), String(req.body?.note || '').slice(0, 255), req.user.id]);
      await keepAdmin(c);
    });
    res.json({ ok: true });
  } catch (e) { send(res, e, next); }
});
