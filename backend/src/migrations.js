/*
 * Database migrations — run by `npm run db:setup` and every time the API starts.
 *
 *   1. database/schema.sql   creates the tables that don't exist yet (never changes existing ones)
 *   2. MIGRATIONS below      each runs once, in order; finished ones are listed in the table schema_migrations
 *
 * New tables are not joined to the older ones on text columns: an older install may have been created with another
 * collation (MySQL 8 default utf8mb4_0900_ai_ci), and MySQL refuses such joins ("Illegal mix of collations").
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { config } from './config.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const T = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
const j = v => { try { return JSON.parse(v); } catch { return null; } };

/* the workflow's pages and permissions, by screen profile — given to roles that existed before the workflow */
export const WF_PAGES = {
  superadmin: ['wf-crt', 'wf-lead', 'wf-mine', 'wf-ops', 'wf-track'], manager: ['wf-crt', 'wf-lead', 'wf-mine', 'wf-ops', 'wf-track'], teamlead: ['wf-lead', 'wf-mine', 'wf-track'],
  crt: ['wf-crt', 'wf-track'], dataentry: ['wf-mine'], executive: ['wf-ops'], qc: [], clientadmin: [], clientuser: [],
};
export const WF_ACTIONS = {
  superadmin: ['clients.manage', 'workflow.mail', 'workflow.assign', 'workflow.collect', 'workflow.verify'], manager: ['clients.manage', 'workflow.mail', 'workflow.assign', 'workflow.collect', 'workflow.verify'],
  teamlead: ['workflow.assign', 'workflow.collect'], crt: ['workflow.mail'], dataentry: ['workflow.collect'], executive: ['workflow.verify'], qc: [], clientadmin: [], clientuser: [],
};
const OLD_ACTIONS = { superadmin: ['users.manage', 'roles.manage', 'teams.temp'], manager: ['users.manage', 'roles.manage', 'teams.temp'], teamlead: ['teams.temp'] };

export const MIGRATIONS = [
  ['2026-12-22-01-roles-in-database', async c => {
    await c.query(`CREATE TABLE IF NOT EXISTS rbac_roles (
      id VARCHAR(40) NOT NULL, name VARCHAR(80) NOT NULL, base VARCHAR(30) NOT NULL COMMENT 'screen profile: whose screens the role uses',
      description VARCHAR(255) NULL, pages LONGTEXT NULL COMMENT 'JSON array of page ids', actions LONGTEXT NULL COMMENT 'JSON array of permission keys',
      is_system TINYINT(1) NOT NULL DEFAULT 0, updated_by INT UNSIGNED NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id), UNIQUE KEY uq_rbac_roles_name (name)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS rbac_user_access (
      user_id INT UNSIGNED NOT NULL COMMENT 'app_users.id', grants LONGTEXT NOT NULL, denies LONGTEXT NOT NULL, note VARCHAR(255) NULL,
      updated_by INT UNSIGNED NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (user_id)) ${T}`);
    const [cols] = await c.query("SHOW COLUMNS FROM rbac_roles LIKE 'sort'");
    if (!cols.length) await c.query('ALTER TABLE rbac_roles ADD COLUMN sort INT NOT NULL DEFAULT 100');
    /* starting roles: written to the table once. From here on the table is the only source — edit, rename, add or delete them in the app */
    const seed = j(fs.readFileSync(path.join(here, '../database/roles.seed.json'), 'utf8'));
    const [rows] = await c.query('SELECT id, name, base, pages, actions FROM rbac_roles');
    const have = new Map(rows.map(r => [r.id, r])), names = new Set(rows.map(r => r.name.toLowerCase()));
    const byBase = Object.fromEntries(seed.filter(r => r.id === r.base).map(r => [r.base, r]));
    for (const [i, s] of seed.entries()) {
      if (have.has(s.id) || names.has(s.name.toLowerCase())) continue;
      await c.query('INSERT INTO rbac_roles (id, name, base, description, pages, actions, is_system, sort) VALUES (?,?,?,?,?,?,0,?)', [s.id, s.name, s.base, s.description, JSON.stringify(s.pages), JSON.stringify(s.actions), (i + 1) * 10]);
      names.add(s.name.toLowerCase());
    }
    /* roles saved before: NULL meant "whatever the code says" → write the real list; add the new workflow pages and permissions */
    const add = (list, more) => JSON.stringify([...new Set([...list, ...more])]);
    for (const r of rows) {
      const d = byBase[r.base] || { pages: [], actions: [] }, p = j(r.pages), a = j(r.actions), idx = seed.findIndex(s => s.id === r.id);
      await c.query('UPDATE rbac_roles SET pages = ?, actions = ?, is_system = 0, sort = ? WHERE id = ?', [
        Array.isArray(p) ? add(p, WF_PAGES[r.base] || []) : JSON.stringify(d.pages), Array.isArray(a) ? add(a, WF_ACTIONS[r.base] || []) : add(OLD_ACTIONS[r.base] || [], WF_ACTIONS[r.base] || []), idx >= 0 ? (idx + 1) * 10 : 200, r.id]);
    }
    /* roles that were only added to the old permission matrix, and roles people have that exist nowhere */
    const [[pr]] = await c.query("SELECT doc FROM collection_docs WHERE name = 'PERM_ROLES'");
    const [staff] = await c.query('SELECT doc FROM staff WHERE deleted = 0');
    for (const n of new Set([...(pr && j(pr.doc) || []), ...staff.map(s => (j(s.doc) || {}).role)].filter(x => typeof x === 'string' && x.trim()))) {
      if (names.has(n.toLowerCase())) continue; names.add(n.toLowerCase());
      const d = byBase.executive, id = `r-${n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'role'}`;
      await c.query("INSERT IGNORE INTO rbac_roles (id, name, base, description, pages, actions, sort) VALUES (?,?, 'executive', 'Moved from the old permission matrix — check its access', ?, ?, 300)", [id, n.slice(0, 80), JSON.stringify(d.pages), JSON.stringify(d.actions)]);
    }
  }],

  ['2026-12-22-02-client-master', async c => {
    await c.query(`CREATE TABLE IF NOT EXISTS client_master (
      id VARCHAR(20) NOT NULL COMMENT 'CUS-0001', code VARCHAR(10) NOT NULL COMMENT 'short code; clients.rec_key', name VARCHAR(255) NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'Active',
      spoc_name VARCHAR(255) NULL, spoc_email VARCHAR(320) NULL, spoc_phone VARCHAR(40) NULL, billing VARCHAR(20) NULL, doc LONGTEXT NOT NULL COMMENT 'the whole client record (contacts, packages, rates, history …)',
      rev INT UNSIGNED NOT NULL DEFAULT 1, created_by INT UNSIGNED NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_by INT UNSIGNED NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id), UNIQUE KEY uq_cm_code (code)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS client_files (
      file_key VARCHAR(40) NOT NULL, client_id VARCHAR(20) NOT NULL, file_name VARCHAR(255) NOT NULL, mime_type VARCHAR(120) NULL, size_bytes INT UNSIGNED NOT NULL DEFAULT 0, content LONGBLOB NOT NULL,
      uploaded_by INT UNSIGNED NULL, uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (file_key), KEY ix_cf_client (client_id)) ${T}`);
    /* clients saved so far lived in one settings value (kv_store "sq.customers.v1") — or only in the clients table */
    const { clientRow, mirrorDoc } = await import('./routes/clients.js');
    const [[kv]] = await c.query("SELECT v FROM kv_store WHERE scope = 'global' AND k = 'sq.customers.v1'");
    const [cl] = await c.query('SELECT rec_key, pos, doc FROM clients WHERE deleted = 0');
    const known = new Map(cl.map(r => [r.rec_key, j(r.doc) || {}])), codes = new Set(); let n = 0;
    for (const m of (kv && (j(kv.v) || {}).list) || []) {
      if (!m || !m.code || codes.has(m.code)) continue; codes.add(m.code);
      n = Math.max(n, +String(m.id).replace(/\D/g, '') || 0);
      await c.query('INSERT IGNORE INTO client_master (id, code, name, status, spoc_name, spoc_email, spoc_phone, billing, doc) VALUES (?,?,?,?,?,?,?,?,?)', clientRow({ ...m, rev: 1 }));
      await c.query('INSERT INTO clients (rec_key, pos, doc, deleted) VALUES (?,0,?,0) ON DUPLICATE KEY UPDATE doc = VALUES(doc), deleted = 0', [m.code, JSON.stringify(mirrorDoc(m, known.get(m.code)))]);
    }
    for (const [code, d] of known) {
      if (codes.has(code)) continue;
      const at = new Date().toISOString(), m = { id: `CUS-${String(++n).padStart(4, '0')}`, name: d.name || code, code: code.slice(0, 10), address: '', status: d.status === 'Active' ? 'Active' : 'Inactive', report: '', agreement: null, billing: 'check', pkgOn: false, rates: [], packages: [], cases: [], ispoc: '',
        contacts: [{ id: 'ct_1', name: d.spoc || '', designation: '', phone: '', email: d.email || '', primary: true }], created: at, modified: at, by: 'Migration', log: [{ id: 'lg_1', at, by: 'Migration', act: 'Client created', detail: 'Copied from the clients table' }], rev: 1 };
      await c.query('INSERT IGNORE INTO client_master (id, code, name, status, spoc_name, spoc_email, spoc_phone, billing, doc) VALUES (?,?,?,?,?,?,?,?,?)', clientRow(m));
    }
    const [[f]] = await c.query("SELECT v FROM kv_store WHERE scope = 'global' AND k = 'sq.customers.files.v1'");
    const [ms] = await c.query('SELECT id, doc FROM client_master');
    const files = (f && j(f.v)) || {};
    for (const r of ms) { const a = (j(r.doc) || {}).agreement; if (!a || !files[a.key]) continue;
      const buf = Buffer.from(String(files[a.key]).replace(/^data:[^,]*,/, ''), 'base64');
      await c.query('INSERT IGNORE INTO client_files (file_key, client_id, file_name, mime_type, size_bytes, content) VALUES (?,?,?,?,?,?)', [a.key, r.id, String(a.name || 'agreement').slice(0, 255), a.type || null, buf.length, buf]); }
  }],

  ['2026-12-22-03-candidate-workflow', async c => {
    await c.query(`CREATE TABLE IF NOT EXISTS wf_handovers (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, message_hash CHAR(64) NULL COMMENT 'one handover per email (SHA-256 of its Message-ID)', message_id VARCHAR(500) NULL, mail_pk INT UNSIGNED NULL COMMENT 'zoho_mail_messages.id of the sender',
      client_code VARCHAR(60) NULL, client_name VARCHAR(255) NULL, from_addr VARCHAR(320) NULL, from_name VARCHAR(255) NULL, to_addrs MEDIUMTEXT NULL, cc_addrs MEDIUMTEXT NULL,
      subject VARCHAR(1000) NULL, body_html LONGTEXT NULL, body_text LONGTEXT NULL, received_at DATETIME NULL, note TEXT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'Sent' COMMENT 'Sent · Returned · Closed', status_note TEXT NULL,
      sent_by INT UNSIGNED NOT NULL, sent_name VARCHAR(190) NOT NULL, sent_to INT UNSIGNED NULL COMMENT 'team lead; NULL = any', sent_to_name VARCHAR(190) NULL, sent_at DATETIME NOT NULL,
      PRIMARY KEY (id), UNIQUE KEY uq_wh_msg (message_hash), KEY ix_wh_status (status)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS wf_handover_files (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, handover_id INT UNSIGNED NOT NULL, file_name VARCHAR(255) NOT NULL, mime_type VARCHAR(150) NULL, size_bytes INT UNSIGNED NULL, content LONGBLOB NULL, error VARCHAR(255) NULL,
      PRIMARY KEY (id), KEY ix_whf (handover_id), CONSTRAINT fk_whf_handover FOREIGN KEY (handover_id) REFERENCES wf_handovers (id) ON DELETE CASCADE) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS wf_candidates (
      cand_id VARCHAR(60) NOT NULL COMMENT 'candidates.rec_key', name VARCHAR(255) NOT NULL, client_code VARCHAR(60) NOT NULL, client_name VARCHAR(255) NULL, mobile VARCHAR(20) NULL, email VARCHAR(190) NULL, emp_code VARCHAR(60) NULL,
      batch_id VARCHAR(60) NULL, handover_id INT UNSIGNED NULL, source VARCHAR(40) NOT NULL DEFAULT 'CRT', docs_available TINYINT(1) NOT NULL DEFAULT 0,
      stage VARCHAR(12) NOT NULL COMMENT 'crt · tl · docs · entry · ops · verified', return_reason TEXT NULL, returned_by VARCHAR(190) NULL,
      created_by INT UNSIGNED NOT NULL, created_name VARCHAR(190) NOT NULL, created_at DATETIME NOT NULL, shared_by INT UNSIGNED NULL, shared_name VARCHAR(190) NULL, shared_at DATETIME NULL,
      assigned_to INT UNSIGNED NULL, assigned_name VARCHAR(190) NULL, assigned_by INT UNSIGNED NULL, assigned_by_name VARCHAR(190) NULL, assigned_at DATETIME NULL,
      contact_count INT NOT NULL DEFAULT 0, last_contact_at DATETIME NULL, last_contact VARCHAR(255) NULL, docs_done_at DATETIME NULL,
      completed_by INT UNSIGNED NULL, completed_name VARCHAR(190) NULL, completed_at DATETIME NULL, verified_by INT UNSIGNED NULL, verified_name VARCHAR(190) NULL, verified_at DATETIME NULL, verify_remarks TEXT NULL,
      updated_by INT UNSIGNED NULL, updated_name VARCHAR(190) NULL, updated_at DATETIME NOT NULL,
      PRIMARY KEY (cand_id), KEY ix_wc_stage (stage, assigned_to), KEY ix_wc_handover (handover_id), CONSTRAINT fk_wc_handover FOREIGN KEY (handover_id) REFERENCES wf_handovers (id)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS wf_documents (
      cand_id VARCHAR(60) NOT NULL, doc_key VARCHAR(60) NOT NULL COMMENT 'documents.check_key', doc_name VARCHAR(120) NOT NULL, checks VARCHAR(500) NULL, status VARCHAR(20) NOT NULL DEFAULT 'Pending' COMMENT 'Pending · Requested · Received · Not needed',
      remark VARCHAR(500) NULL, updated_by INT UNSIGNED NULL, updated_name VARCHAR(190) NULL, updated_at DATETIME NOT NULL,
      PRIMARY KEY (cand_id, doc_key), CONSTRAINT fk_wd_cand FOREIGN KEY (cand_id) REFERENCES wf_candidates (cand_id) ON DELETE CASCADE) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS wf_events (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, cand_id VARCHAR(60) NULL, handover_id INT UNSIGNED NULL, action VARCHAR(80) NOT NULL, from_stage VARCHAR(12) NULL, to_stage VARCHAR(12) NULL, note TEXT NULL,
      target_user INT UNSIGNED NULL COMMENT 'person to tell', by_user INT UNSIGNED NULL, by_name VARCHAR(190) NOT NULL, at DATETIME NOT NULL,
      PRIMARY KEY (id), KEY ix_we_cand (cand_id), KEY ix_we_handover (handover_id), KEY ix_we_target (target_user, id)) ${T}`);
  }],

  ['2026-12-22-04-sample-vendors', async c => {
    /* two sample vendors were added to every install by the browser; remove them unless work was given to them */
    for (const [id, name] of [['V-26', 'OnboardPro Field Services'], ['V-27', 'DocuTrail Collection Partners']]) {
      const [[v]] = await c.query('SELECT doc FROM vendors WHERE rec_key = ? AND deleted = 0', [id]); if (!v || (j(v.doc) || {}).name !== name) continue;
      const [[a]] = await c.query('SELECT COUNT(*) n FROM vendor_assignments WHERE deleted = 0 AND doc LIKE ?', [`%"vendorId":"${id}"%`]);
      if (!+a.n) await c.query("UPDATE vendors SET deleted = 1, doc = '{}' WHERE rec_key = ?", [id]);
    }
  }],
];

/** the first Super Admin and the permission tables need these; `conn` allows several statements */
export async function migrate(conn, log = () => {}) {
  await conn.query(fs.readFileSync(path.join(here, '../database/schema.sql'), 'utf8'));
  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (id VARCHAR(80) NOT NULL, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (id)) ${T}`);
  const [[lock]] = await conn.query("SELECT GET_LOCK('square_migrations', 60) ok");
  if (!lock.ok) throw new Error('Another Square process is updating the database.');
  try {
    const [done] = await conn.query('SELECT id FROM schema_migrations');
    const have = new Set(done.map(r => r.id));
    for (const [id, up] of MIGRATIONS) {
      if (have.has(id)) continue;
      await up(conn);
      await conn.query('INSERT INTO schema_migrations (id) VALUES (?)', [id]);
      log(`✓ migration ${id}`);
    }
  } finally { await conn.query("SELECT RELEASE_LOCK('square_migrations')").catch(() => {}); }
}

/* at API start: apply what is missing; while MySQL is not reachable, try again every 10 seconds */
export let dbReady = false;
export async function migrateAtStart(onReady = () => {}) {
  for (;;) {
    let conn;
    try {
      conn = await mysql.createConnection({ ...config.db, multipleStatements: true, charset: 'utf8mb4', dateStrings: true, timezone: 'Z' });
      await migrate(conn, m => console.log(`[db] ${m}`));
      const [[p]] = await conn.query('SELECT @@max_allowed_packet p');
      if (+p.p < 16 * 1048576) console.warn(`[db] MySQL accepts at most ${(p.p / 1048576).toFixed(0)} MB per file (max_allowed_packet). Documents up to 10 MB need max_allowed_packet=64M in my.ini / my.cnf.`);
      dbReady = true; onReady();
      return;
    } catch (e) { console.warn('[db] database not ready:', e.message, '— trying again in 10 seconds'); }
    finally { if (conn) await conn.end().catch(() => {}); }
    await new Promise(r => setTimeout(r, 10000));
  }
}
