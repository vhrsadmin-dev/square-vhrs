/* Load everything the app needs at start-up, and save what changed. */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { KEYED, DOCS, kvScope, PERSONAL_KEYS } from '../collections.js';
import { provisionStaffAccounts, publicUser, tempPassword, hashPassword } from '../auth.js';
import { accessFor, allRoles, can } from '../rbac.js';
import { clientStore } from './clients.js';
import { event } from '../workflow.js';
import { entryStarted } from '../allocation.js';
import { isClient, clientView, ownCases } from '../clientaccess.js';
import { TEMP_FIELDS } from '../teamtemp.js';
import { checkStaff } from '../staff.js';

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

  kv['sq.customers.v1'] = JSON.stringify(await clientStore());   // Client Master: table client_master, in the shape the screens use
  delete kv['sq.customers.files.v1'];

  const records = {};
  let seeded = false;
  for (const [name, { table }] of Object.entries(KEYED)) {
    const [rows] = await pool.query(`SELECT rec_key, pos, doc, deleted FROM \`${table}\` ORDER BY pos, rec_key`);
    if (rows.length) seeded = true;
    records[name] = rows.map(r => (r.deleted ? { k: r.rec_key, del: 1 } : { k: r.rec_key, p: r.pos, d: JSON.parse(r.doc) }));
  }
  /* client portal accounts don't get the staff's employee details */
  if (/^client/.test(req.user.role_id)) for (const r of records.USERS) if (r.d) for (const k of ['emp_code', 'emp_mobile_number', 'emp_designation']) delete r.d[k];
  const [docRows] = await pool.query('SELECT name, doc FROM collection_docs');
  const docs = Object.fromEntries(docRows.filter(r => DOCS.includes(r.name)).map(r => [r.name, JSON.parse(r.doc)]));

  if (isClient(req.user)) clientView(req.user.client_code, { kv, records, docs }, await ownCases(req.user, pool));     // a client's portal account: only its own cases
  res.set('Cache-Control', 'no-store');
  res.json({ user: publicUser(req.user), seeded, kv, records, docs, access: await accessFor(req.user) });
});

/* saved through their own API, not here: an older browser tab must not write its copy back */
const OWN_API = new Set(['sq.customers.v1', 'sq.customers.files.v1']);
/* one shared object with many people's entries (key → value): only the changed keys are sent and merged here,
   so two people filling check forms at the same time never overwrite each other */
const MAPS = new Set(['FORM_DATA', 'CLIENT_CHECKS']);
/* logs: only new entries are sent and put on top of what is stored */
const LOGS = { AUDIT: 5000, NOTIFS: 500 };

/* a candidate in the workflow (src/workflow.js): the stage, its status and the documents are the server's. A browser with an
   older copy of the record (other rev) can't write old details back either. */
const WF_KEYS = ['de', 'exec', 'result', 'done', 'wfStage', 'rev', 'docCol', 'docPct', 'self'], WF_OPEN = ['status', 'group', 'checks', 'total', 'deChecks'];
const WF_DETAILS = ['name', 'first', 'last', 'mobile', 'email', 'dob', 'dobIso', 'age', 'gender', 'father', 'empCode', 'ref', 'city', 'address', 'remarks', 'deStatus'];
function keepWorkflow(now, was) {
  const old = (+now.rev || 0) !== (+was.rev || 0), out = { ...now }, keep = [...WF_KEYS, ...WF_OPEN, ...(old ? WF_DETAILS : [])];
  keep.forEach(k => { if (was[k] === undefined) delete out[k]; else out[k] = was[k]; });
  return out;
}

const str = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

dataRouter.post('/sync', async (req, res) => {
  if (isClient(req.user)) { const p = req.body?.kv || {}, own = k => PERSONAL_KEYS.has(k); req.body = { kv: { set: Object.fromEntries(Object.entries(p.set || {}).filter(([k]) => own(k))), del: (Array.isArray(p.del) ? p.del : []).filter(own) } }; }   // display settings only
  const { kv = {}, records = [], docs = [] } = req.body || {};
  const role = req.user.role_id, uid = req.user.id;
  const skipped = [];

  /* validate before touching the database */
  const sets = Object.entries(kv.set || {}).filter(([k]) => !OWN_API.has(k)), dels = (Array.isArray(kv.del) ? kv.del : []).filter(k => !OWN_API.has(k));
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

  /* nobody can hand out a role that may do more than they may themselves */
  if (acts.has('users.manage') && !acts.has('roles.manage') && records.some(r => r.c === 'USERS')) {
    const roles = await allRoles(), up = records.filter(r => r.c === 'USERS' && !r.del), keys = up.map(r => String(r.k));
    const [cur] = keys.length ? await pool.query('SELECT rec_key, doc FROM staff WHERE rec_key IN (?)', [keys]) : [[]], was = new Map(cur.map(x => [x.rec_key, JSON.parse(x.doc).role]));
    for (const r of up) { const role = roles.find(x => x.name.toLowerCase() === String(r.d?.role).toLowerCase());
      if (r.d && was.get(String(r.k)) !== r.d.role && role && role.actions.some(a => !acts.has(a))) return res.status(403).json({ error: `You can’t give the role “${role.name}”: it may do more than your own role.` }); }
  }

  /* employee details: tidy, valid, and one employee code per person */
  const people = records.filter(r => r.c === 'USERS' && !r.del && r.d && acts.has('users.manage'));
  if (people.length) { const bad = await checkStaff(pool, people); if (bad) return res.status(409).json({ error: bad }); }

  const provisioned = await tx(async conn => {
    for (const [k, v] of sets) {
      await conn.query('INSERT INTO kv_store (scope, k, v, updated_by) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE v = VALUES(v), updated_by = VALUES(updated_by)', [kvScope(k, uid), k, v, uid]);
    }
    for (const k of dels) await conn.query('DELETE FROM kv_store WHERE scope = ? AND k = ?', [kvScope(k, uid), k]);

    const staffChanged = [];
    for (const r of records) {
      if (r.c === 'CLIENTS') continue;                                  // Client Master has its own API (routes/clients.js)
      if (r.d === undefined && !r.del) {                                // only its place in the list changed
        if (Number.isFinite(r.p)) await conn.query(`UPDATE \`${KEYED[r.c].table}\` SET pos = ? WHERE rec_key = ?`, [r.p, String(r.k)]);
        continue;
      }
      if (!mayWrite(role, r.c) && !(r.c === 'USERS' && tempOnly.has(String(r.k)))) { skipped.push(`${r.c}/${r.k}`); continue; }
      const t = KEYED[r.c].table, k = String(r.k);
      if (r.c === 'CANDS') {
        const [[w]] = await conn.query('SELECT stage FROM wf_candidates WHERE cand_id = ?', [k]);
        if (w && r.del) { skipped.push(`CANDS/${k}`); continue; }
        if (w) { const [[cur]] = await conn.query('SELECT doc FROM candidates WHERE rec_key = ? FOR UPDATE', [k]); if (cur) r.d = keepWorkflow(r.d, JSON.parse(cur.doc)); }
      }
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
      if (d.patch && MAPS.has(d.c)) {
        await conn.query("INSERT IGNORE INTO collection_docs (name, doc) VALUES (?, '{}')", [d.c]);
        const [[cur]] = await conn.query('SELECT doc FROM collection_docs WHERE name = ? FOR UPDATE', [d.c]), all = JSON.parse(cur.doc) || {};
        for (const [k, v] of Object.entries(d.patch.set || {})) {
          if (d.c === 'FORM_DATA') {
            /* check forms of a candidate in the workflow: by the person it is with, until it is handed over */
            const id = k.slice(0, k.indexOf(':')), [[w]] = await conn.query('SELECT stage, assigned_to FROM wf_candidates WHERE cand_id = ?', [id]);
            if (w && !((['docs', 'entry'].includes(w.stage) && w.assigned_to === uid) || (['tl', 'docs', 'collected', 'entry'].includes(w.stage) && acts.has('workflow.assign')) || (w.stage === 'verify' && acts.has('checks.assign')))) { skipped.push(`FORM_DATA/${k}`); continue; }
            if (w && w.stage === 'entry') await entryStarted(conn, id);
            if (w) await event(conn, { cand: id, action: all[k] ? 'Check form updated' : 'Check form saved', note: k.slice(id.length + 1).replace(/_/g, ' '), user: req.user });
          }
          all[k] = v;
        }
        for (const k of Array.isArray(d.patch.del) ? d.patch.del : []) delete all[k];
        await conn.query('UPDATE collection_docs SET doc = ?, updated_by = ? WHERE name = ?', [JSON.stringify(all), uid, d.c]);
        continue;
      }
      if (Array.isArray(d.top) && LOGS[d.c]) {
        await conn.query("INSERT IGNORE INTO collection_docs (name, doc) VALUES (?, '[]')", [d.c]);
        const [[cur]] = await conn.query('SELECT doc FROM collection_docs WHERE name = ? FOR UPDATE', [d.c]), old = JSON.parse(cur.doc);
        await conn.query('UPDATE collection_docs SET doc = ?, updated_by = ? WHERE name = ?', [JSON.stringify([...d.top, ...(Array.isArray(old) ? old : [])].slice(0, LOGS[d.c])), uid, d.c]);
        continue;
      }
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
