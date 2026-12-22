/* Load everything the app needs at start-up, and save what changed. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { KEYED, DOCS, kvScope } from '../collections.js';
import { provisionStaffAccounts, publicUser, tempPassword, hashPassword } from '../auth.js';
import { accessFor, can } from '../rbac.js';
import { TEMP_FIELDS } from '../teamtemp.js';

export const dataRouter = Router();

/* who may change what: everything else is open to every signed-in user, as in the original app */
const WRITE_RULES = { USERS: ['superadmin', 'manager'], PERMS: ['superadmin', 'manager'], PERM_ROLES: ['superadmin', 'manager'], PERM_PENDING: ['superadmin', 'manager'], ACCESS_REVIEW: ['superadmin', 'manager'], TEAMS: ['superadmin', 'manager'], INTEGRATIONS: ['superadmin', 'manager'] };
/* lists that need a permission (Roles & Permissions) instead of a fixed role */
const WRITE_ACTIONS = { USERS: 'users.manage', TEAMS: 'users.manage', PERMS: 'roles.manage', PERM_ROLES: 'roles.manage', PERM_PENDING: 'roles.manage', ACCESS_REVIEW: 'roles.manage' };
const mayWriteBy = (role, acts, col) => (WRITE_ACTIONS[col] ? acts.has(WRITE_ACTIONS[col]) : !WRITE_RULES[col] || WRITE_RULES[col].includes(role));
/* "Temporary team changes" only: an existing Users record whose other fields stay exactly as saved */
const onlyTempFields = (was, now) => { if (!was || !now) return false; const a = { ...was }, b = { ...now }; TEMP_FIELDS.forEach(k => { delete a[k]; delete b[k]; }); return JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort()); };

dataRouter.get('/bootstrap', async (req, res) => {
  const uid = req.user.id;
  const [kvRows] = await pool.query("SELECT scope, k, v FROM kv_store WHERE scope = 'global' OR scope = ?", [`u:${uid}`]);
  const kv = {};
  kvRows.filter(r => r.scope === 'global').forEach(r => { kv[r.k] = r.v; });
  kvRows.filter(r => r.scope !== 'global').forEach(r => { kv[r.k] = r.v; });

  const records = {};
  let seeded = false;
  for (const [name, { table }] of Object.entries(KEYED)) {
    const [rows] = await pool.query(`SELECT rec_key, pos, doc, deleted FROM \`${table}\` ORDER BY pos, rec_key`);
    if (rows.length) seeded = true;
    records[name] = rows.map(r => (r.deleted ? { k: r.rec_key, del: 1 } : { k: r.rec_key, p: r.pos, d: JSON.parse(r.doc) }));
  }
  const [docRows] = await pool.query('SELECT name, doc FROM collection_docs');
  const docs = Object.fromEntries(docRows.filter(r => DOCS.includes(r.name)).map(r => [r.name, JSON.parse(r.doc)]));

  res.set('Cache-Control', 'no-store');
  res.json({ user: publicUser(req.user), seeded, kv, records, docs, access: await accessFor(req.user) });
});

const str = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

dataRouter.post('/sync', async (req, res) => {
  const { kv = {}, records = [], docs = [] } = req.body || {};
  const role = req.user.role_id, uid = req.user.id;
  const skipped = [];

  /* validate before touching the database */
  const sets = Object.entries(kv.set || {}), dels = Array.isArray(kv.del) ? kv.del : [];
  for (const [k, v] of sets) if (!str(k, 120) || typeof v !== 'string') return res.status(400).json({ error: `Bad setting ${String(k).slice(0, 40)}` });
  for (const k of dels) if (!str(k, 120)) return res.status(400).json({ error: 'Bad setting key' });
  if (!Array.isArray(records) || !Array.isArray(docs)) return res.status(400).json({ error: 'Bad payload' });
  for (const r of records) if (!KEYED[r?.c] || !str(String(r.k ?? ''), 60)) return res.status(400).json({ error: `Bad record ${r?.c}/${r?.k}` });
  for (const d of docs) if (!DOCS.includes(d?.c)) return res.status(400).json({ error: `Bad list ${d?.c}` });

  const acts = new Set((req.access || (req.access = await accessFor(req.user))).actions);
  const mayWrite = (r, col) => mayWriteBy(r, acts, col);
  /* Users records changed by someone who may only make temporary team changes */
  const tempOnly = new Set();
  if (!acts.has('users.manage') && acts.has('teams.temp')) {
    const keys = records.filter(r => r.c === 'USERS' && !r.del).map(r => String(r.k));
    const [cur] = keys.length ? await pool.query('SELECT rec_key, doc FROM staff WHERE deleted = 0 AND rec_key IN (?)', [keys]) : [[]];
    const saved = new Map(cur.map(x => [x.rec_key, JSON.parse(x.doc)]));
    records.forEach(r => { if (r.c === 'USERS' && !r.del && onlyTempFields(saved.get(String(r.k)), r.d)) tempOnly.add(String(r.k)); });
  }

  const provisioned = await tx(async conn => {
    for (const [k, v] of sets) {
      await conn.query('INSERT INTO kv_store (scope, k, v, updated_by) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE v = VALUES(v), updated_by = VALUES(updated_by)', [kvScope(k, uid), k, v, uid]);
    }
    for (const k of dels) await conn.query('DELETE FROM kv_store WHERE scope = ? AND k = ?', [kvScope(k, uid), k]);

    const staffChanged = [];
    for (const r of records) {
      if (!mayWrite(role, r.c) && !(r.c === 'USERS' && tempOnly.has(String(r.k)))) { skipped.push(`${r.c}/${r.k}`); continue; }
      const t = KEYED[r.c].table, k = String(r.k);
      if (r.del) {
        await conn.query(`INSERT INTO \`${t}\` (rec_key, pos, doc, deleted, updated_by) VALUES (?, 0, '{}', 1, ?) ON DUPLICATE KEY UPDATE deleted = 1, doc = '{}', updated_by = VALUES(updated_by)`, [k, uid]);
      } else {
        await conn.query(`INSERT INTO \`${t}\` (rec_key, pos, doc, deleted, updated_by) VALUES (?,?,?,0,?) ON DUPLICATE KEY UPDATE pos = VALUES(pos), doc = VALUES(doc), deleted = 0, updated_by = VALUES(updated_by)`,
          [k, Number.isFinite(r.p) ? r.p : 0, JSON.stringify(r.d ?? {}), uid]);
        if (r.c === 'USERS' && !tempOnly.has(String(r.k))) staffChanged.push(r.d);
      }
    }
    for (const d of docs) {
      if (!mayWrite(role, d.c)) { skipped.push(d.c); continue; }
      await conn.query('INSERT INTO collection_docs (name, doc, updated_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE doc = VALUES(doc), updated_by = VALUES(updated_by)', [d.c, JSON.stringify(d.d ?? null), uid]);
    }
    return staffChanged.length ? provisionStaffAccounts(conn, staffChanged) : [];
  });

  res.json({ ok: true, provisioned, skipped });
});

/* Users page → Edit → Reset password: a new temporary password the person must change at next sign-in */
dataRouter.post('/accounts/reset-password', async (req, res) => {
  if (!(await can(req, 'users.manage'))) return res.status(403).json({ error: 'You don’t have permission to reset passwords.', code: 'forbidden', permission: 'users.manage' });
  const staffId = String(req.body?.staffId || '');
  const [[acc]] = await pool.query('SELECT id, email, name FROM app_users WHERE staff_id = ?', [staffId]);
  if (!acc) return res.status(404).json({ error: 'This person has no sign-in account yet. Save their record first.' });
  const pw = tempPassword();
  await pool.query('UPDATE app_users SET password_hash = ?, must_change_pw = 1, failed_logins = 0, locked_until = NULL WHERE id = ?', [await hashPassword(pw), acc.id]);
  res.json({ name: acc.name, email: acc.email, tempPassword: pw });
});
