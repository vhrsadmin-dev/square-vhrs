/*
 * Database migrations — run by `npm run db:setup` and every time the API starts.
 *
 *   1. database/schema.sql   creates the tables that don't exist yet (never changes existing ones)
 *   2. MIGRATIONS below      each runs once, in order; finished ones are listed in the table schema_migrations
 *
 * New tables are not joined to the older ones on text columns: an older install may have been created with another
 * collation (MySQL 8 default utf8mb4_0900_ai_ci), and MySQL refuses such joins ("Illegal mix of collations").
 */
import { move, refreshDocs } from './workflow.js';
import { routeChecks } from './casework.js';
import { tracks, SLA_DEFAULT } from './allocation.js';
import { stdRule, groupOf } from './docrules.js';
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
  crt: ['wf-crt', 'wf-track'], dataentry: ['wf-lead', 'wf-mine'], executive: ['wf-ops'], qc: [], clientadmin: [], clientuser: [],
};
export const WF_ACTIONS = {
  superadmin: ['clients.manage', 'workflow.mail', 'workflow.assign', 'workflow.collect', 'workflow.verify'], manager: ['clients.manage', 'workflow.mail', 'workflow.assign', 'workflow.collect', 'workflow.verify'],
  teamlead: ['workflow.assign', 'workflow.collect'], crt: ['workflow.mail'], dataentry: ['workflow.collect'], executive: ['workflow.verify'], qc: [], clientadmin: [], clientuser: [],
};
const warn = m => console.warn(`[db] ! ${m}`);
const fatal = e => !!(e && (e.fatal || /denied/i.test(e.message)));   // connection lost or not allowed: stop, not just this record
/** foreign keys need the REFERENCES right; without it the table is made without them (the API checks the links itself) */
const createTable = async (c, sql) => {
  try { await c.query(sql); } catch (e) { if (!/REFERENCES/i.test(e.message) || e.errno !== 1142) throw e; await c.query(sql.replace(/, CONSTRAINT \w+ FOREIGN KEY \(\w+\) REFERENCES \w+ \(\w+\)( ON DELETE CASCADE)?/g, '')); }
};
const OLD_ACTIONS = { superadmin: ['users.manage', 'roles.manage', 'teams.temp'], manager: ['users.manage', 'roles.manage', 'teams.temp'], teamlead: ['teams.temp'] };

/* columns of the two intake methods. Older steps below already move cases with today's code (src/workflow.js), so these come first there too */
const intakeColumns = async c => {
  const [have] = await c.query('SHOW COLUMNS FROM wf_candidates'), names = new Set(have.map(r => r.Field));
  for (const [n, d] of [['channel', "VARCHAR(20) NULL COMMENT 'Email · Client Portal · BGV Portal'"], ['doc_status', "VARCHAR(20) NULL COMMENT 'Not started · To allocate · In progress · Completed · Not required'"], ['de_status', "VARCHAR(20) NULL COMMENT 'Not started · Ready for batch · Allocated · In progress · Completed'"], ['doc_due_at', "DATETIME NULL COMMENT 'SLA of document collection'"], ['de_due_at', "DATETIME NULL COMMENT 'SLA of data entry'"]])
    if (!names.has(n)) await c.query(`ALTER TABLE wf_candidates ADD COLUMN ${n} ${d}`);
};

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
      await c.query('INSERT IGNORE INTO rbac_roles (id, name, base, description, pages, actions, is_system, sort) VALUES (?,?,?,?,?,?,0,?)', [s.id, s.name, s.base, s.description, JSON.stringify(s.pages), JSON.stringify(s.actions), (i + 1) * 10]);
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
      id VARCHAR(20) NOT NULL COMMENT 'CUS-0001', code VARCHAR(60) NOT NULL COMMENT 'short code; clients.rec_key', name VARCHAR(255) NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'Active',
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
    const saved = kv && (j(kv.v) || {}).list, list = (Array.isArray(saved) ? saved : []).filter(m => m && typeof m === 'object' && m.code), ids = new Set();
    const [[pk]] = await c.query('SELECT @@max_allowed_packet p'), fits = size => size < +pk.p - 65536;
    n = Math.max(0, ...list.map(m => +String(m.id ?? '').replace(/\D/g, '') || 0));
    for (const old of list) {
      /* old records can hold anything the browser once saved: bring them into shape; one bad record never stops the update */
      const m = { ...old, code: String(old.code).trim().slice(0, 60), name: String(old.name || old.code), contacts: (Array.isArray(old.contacts) ? old.contacts : []).filter(x => x && typeof x === 'object'), rev: 1 };
      if (codes.has(m.code)) { warn(`client ${m.code} was saved twice; the first one is used`); continue; }
      if (typeof m.id !== 'string' || !m.id || m.id.length > 20 || ids.has(m.id)) m.id = `CUS-${String(++n).padStart(4, '0')}`;
      codes.add(m.code); ids.add(m.id);
      try {
        const row = clientRow(m); if (!fits(Buffer.byteLength(row[8]) + 2000)) throw new Error('larger than max_allowed_packet');
        await c.execute('INSERT IGNORE INTO client_master (id, code, name, status, spoc_name, spoc_email, spoc_phone, billing, doc) VALUES (?,?,?,?,?,?,?,?,?)', row);
        await c.execute('INSERT INTO clients (rec_key, pos, doc, deleted) VALUES (?,0,?,0) ON DUPLICATE KEY UPDATE doc = VALUES(doc), deleted = 0', [m.code, JSON.stringify(mirrorDoc(m, known.get(m.code)))]);
      } catch (e) { if (fatal(e)) throw e; warn(`client ${m.code} was not copied to Client Master: ${e.message}`); }
    }
    for (const [code, d] of known) {
      if (codes.has(code)) continue;
      const at = new Date().toISOString(), m = { id: `CUS-${String(++n).padStart(4, '0')}`, name: d.name || code, code, address: '', status: d.status === 'Active' ? 'Active' : 'Inactive', report: '', agreement: null, billing: 'check', pkgOn: false, rates: [], packages: [], cases: [], ispoc: '',
        contacts: [{ id: 'ct_1', name: d.spoc || '', designation: '', phone: '', email: d.email || '', primary: true }], created: at, modified: at, by: 'Migration', log: [{ id: 'lg_1', at, by: 'Migration', act: 'Client created', detail: 'Copied from the clients table' }], rev: 1 };
      await c.query('INSERT IGNORE INTO client_master (id, code, name, status, spoc_name, spoc_email, spoc_phone, billing, doc) VALUES (?,?,?,?,?,?,?,?,?)', clientRow(m));
    }
    const [[f]] = await c.query("SELECT v FROM kv_store WHERE scope = 'global' AND k = 'sq.customers.files.v1'");
    const [ms] = await c.query('SELECT id, doc FROM client_master');
    const files = (f && j(f.v)) || {};
    for (const r of ms) { const a = (j(r.doc) || {}).agreement; if (!a || !files[a.key]) continue;
      const buf = Buffer.from(String(files[a.key]).replace(/^data:[^,]*,/, ''), 'base64');
      if (!fits(buf.length)) { warn(`agreement of ${r.id} was not copied: larger than max_allowed_packet`); continue; }
      /* execute, not query: the file travels as it is instead of twice its size */
      try { await c.execute('INSERT IGNORE INTO client_files (file_key, client_id, file_name, mime_type, size_bytes, content) VALUES (?,?,?,?,?,?)', [String(a.key).slice(0, 40), r.id, String(a.name || 'agreement').slice(0, 255), a.type ? String(a.type).slice(0, 120) : null, buf.length, buf]); }
      catch (e) { if (fatal(e)) throw e; warn(`agreement of ${r.id} was not copied: ${e.message}`); } }
  }],

  ['2026-12-22-03-candidate-workflow', async c => {
    await c.query(`CREATE TABLE IF NOT EXISTS wf_handovers (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, message_hash CHAR(64) NULL COMMENT 'one handover per email (SHA-256 of its Message-ID)', message_id VARCHAR(500) NULL, mail_pk INT UNSIGNED NULL COMMENT 'zoho_mail_messages.id of the sender',
      client_code VARCHAR(60) NULL, client_name VARCHAR(255) NULL, from_addr VARCHAR(320) NULL, from_name VARCHAR(255) NULL, to_addrs MEDIUMTEXT NULL, cc_addrs MEDIUMTEXT NULL,
      subject VARCHAR(1000) NULL, body_html LONGTEXT NULL, body_text LONGTEXT NULL, received_at DATETIME NULL, note TEXT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'Sent' COMMENT 'Sent · Returned · Closed', status_note TEXT NULL,
      sent_by INT UNSIGNED NOT NULL, sent_name VARCHAR(190) NOT NULL, sent_to INT UNSIGNED NULL COMMENT 'team lead; NULL = any', sent_to_name VARCHAR(190) NULL, sent_at DATETIME NOT NULL,
      PRIMARY KEY (id), UNIQUE KEY uq_wh_msg (message_hash), KEY ix_wh_status (status)) ${T}`);
    await createTable(c, `CREATE TABLE IF NOT EXISTS wf_handover_files (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, handover_id INT UNSIGNED NOT NULL, file_name VARCHAR(255) NOT NULL, mime_type VARCHAR(150) NULL, size_bytes INT UNSIGNED NULL, content LONGBLOB NULL, error VARCHAR(255) NULL,
      PRIMARY KEY (id), KEY ix_whf (handover_id), CONSTRAINT fk_whf_handover FOREIGN KEY (handover_id) REFERENCES wf_handovers (id) ON DELETE CASCADE) ${T}`);
    await createTable(c, `CREATE TABLE IF NOT EXISTS wf_candidates (
      cand_id VARCHAR(60) NOT NULL COMMENT 'candidates.rec_key', name VARCHAR(255) NOT NULL, client_code VARCHAR(60) NOT NULL, client_name VARCHAR(255) NULL, mobile VARCHAR(20) NULL, email VARCHAR(190) NULL, emp_code VARCHAR(60) NULL,
      batch_id VARCHAR(60) NULL, handover_id INT UNSIGNED NULL, source VARCHAR(40) NOT NULL DEFAULT 'CRT', docs_available TINYINT(1) NOT NULL DEFAULT 0,
      stage VARCHAR(12) NOT NULL COMMENT 'crt · tl · docs · entry · ops · verified', return_reason TEXT NULL, returned_by VARCHAR(190) NULL,
      created_by INT UNSIGNED NOT NULL, created_name VARCHAR(190) NOT NULL, created_at DATETIME NOT NULL, shared_by INT UNSIGNED NULL, shared_name VARCHAR(190) NULL, shared_at DATETIME NULL,
      assigned_to INT UNSIGNED NULL, assigned_name VARCHAR(190) NULL, assigned_by INT UNSIGNED NULL, assigned_by_name VARCHAR(190) NULL, assigned_at DATETIME NULL,
      contact_count INT NOT NULL DEFAULT 0, last_contact_at DATETIME NULL, last_contact VARCHAR(255) NULL, docs_done_at DATETIME NULL,
      completed_by INT UNSIGNED NULL, completed_name VARCHAR(190) NULL, completed_at DATETIME NULL, verified_by INT UNSIGNED NULL, verified_name VARCHAR(190) NULL, verified_at DATETIME NULL, verify_remarks TEXT NULL,
      updated_by INT UNSIGNED NULL, updated_name VARCHAR(190) NULL, updated_at DATETIME NOT NULL,
      PRIMARY KEY (cand_id), KEY ix_wc_stage (stage, assigned_to), KEY ix_wc_handover (handover_id), CONSTRAINT fk_wc_handover FOREIGN KEY (handover_id) REFERENCES wf_handovers (id)) ${T}`);
    await createTable(c, `CREATE TABLE IF NOT EXISTS wf_documents (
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

  ['2026-12-23-01-team-candidates-for-the-team', async c => {
    /* Team Lead Desk became Team Candidates: Data Entry roles open it too (once — it can be taken away in Roles & Permissions) */
    const [rows] = await c.query("SELECT id, pages FROM rbac_roles WHERE base = 'dataentry'");
    for (const r of rows) { const p = j(r.pages); if (Array.isArray(p) && !p.includes('wf-lead')) await c.query('UPDATE rbac_roles SET pages = ? WHERE id = ?', [JSON.stringify([...p, 'wf-lead']), r.id]); }
  }],

  ['2026-12-23-02-employee-details', async c => {
    /* emp_* columns of staff, read from the record by MySQL (src/staff.js) */
    const x = p => `JSON_UNQUOTE(JSON_EXTRACT(doc, '$.${p}'))`;
    const cols = [['emp_team', 'VARCHAR(80)', `LEFT(IF(${x('tmpTeam.on')} = 'true', ${x('tmpTeam.home')}, ${x('team')}), 80)`], ['emp_code', 'VARCHAR(40)', `LEFT(${x('emp_code')}, 40)`],
      ['emp_mobile_number', 'VARCHAR(20)', `LEFT(${x('emp_mobile_number')}, 20)`], ['emp_designation', 'VARCHAR(80)', `LEFT(${x('emp_designation')}, 80)`]];
    const [have] = await c.query('SHOW COLUMNS FROM staff'), names = new Set(have.map(r => r.Field));
    for (const [n, type, expr] of cols) if (!names.has(n)) await c.query(`ALTER TABLE staff ADD COLUMN ${n} ${type} GENERATED ALWAYS AS (${expr}) STORED`);
    const [ix] = await c.query("SHOW INDEX FROM staff WHERE Key_name = 'ix_staff_emp_code'");
    if (!ix.length) await c.query('ALTER TABLE staff ADD KEY ix_staff_emp_code (emp_code)');
  }],

  ['2026-12-26-01-verification-tables', async c => {
    const add = async (table, cols) => { const [have] = await c.query(`SHOW COLUMNS FROM ${table}`), names = new Set(have.map(r => r.Field)); for (const [n, d] of cols) if (!names.has(n)) await c.query(`ALTER TABLE ${table} ADD COLUMN ${n} ${d}`); };
    const who = p => [[`${p}_by`, 'INT UNSIGNED NULL'], [`${p}_name`, 'VARCHAR(190) NULL'], [`${p}_at`, 'DATETIME NULL']];
    await c.query(`CREATE TABLE IF NOT EXISTS wf_tasks (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, kind VARCHAR(10) NOT NULL COMMENT 'collect: list from CRT · entry: data entry batch of the Team Lead', name VARCHAR(160) NOT NULL, client_code VARCHAR(60) NOT NULL, client_name VARCHAR(255) NULL,
      note TEXT NULL, file_name VARCHAR(255) NULL, created_by INT UNSIGNED NOT NULL, created_name VARCHAR(190) NOT NULL, created_at DATETIME NOT NULL, PRIMARY KEY (id), KEY ix_wt_client (client_code)) ${T}`);
    await add('wf_candidates', [['task_id', "INT UNSIGNED NULL COMMENT 'wf_tasks: list from CRT'"], ['entry_task_id', "INT UNSIGNED NULL COMMENT 'wf_tasks: data entry batch'"], ['email_ok_at', 'DATETIME NULL'], ['remind', 'TINYINT(1) NOT NULL DEFAULT 1'], ...who('collected'),
      ['on_hold', "TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'insufficiency raised before verification'"], ['hold_at', 'DATETIME NULL'], ['paused_sec', 'INT UNSIGNED NOT NULL DEFAULT 0'],
      ['qc_to', 'INT UNSIGNED NULL'], ['qc_to_name', 'VARCHAR(190) NULL'], ...who('qc'), ['qc_note', 'TEXT NULL'], ['result', 'VARCHAR(20) NULL'], ['days', 'INT NULL']]);
    await add('wf_events', [['check_id', 'VARCHAR(60) NULL'], ['target_act', "VARCHAR(40) NULL COMMENT 'tell everybody with this permission'"], ['target_team', 'VARCHAR(20) NULL']]);
    await createTable(c, `CREATE TABLE IF NOT EXISTS wf_checks (
      id VARCHAR(60) NOT NULL COMMENT 'id of the check on the candidate record', cand_id VARCHAR(60) NOT NULL, code VARCHAR(20) NOT NULL, form VARCHAR(40) NOT NULL, cat VARCHAR(60) NULL, label VARCHAR(120) NOT NULL, team VARCHAR(20) NOT NULL,
      stage VARCHAR(12) NOT NULL DEFAULT 'new' COMMENT 'new · progress · waiting · confirmed · insuff · done', result VARCHAR(20) NULL COMMENT 'Positive · Negative', remarks TEXT NULL,
      received_at DATETIME NOT NULL, due_at DATETIME NULL, assigned_to INT UNSIGNED NULL, assigned_name VARCHAR(190) NULL, assigned_by_name VARCHAR(190) NULL, assigned_at DATETIME NULL,
      source_name VARCHAR(190) NULL, source_role VARCHAR(190) NULL, source_email VARCHAR(500) NULL, source_phone VARCHAR(40) NULL, contacts INT NOT NULL DEFAULT 0, last_contact VARCHAR(255) NULL, last_contact_at DATETIME NULL,
      mail_at DATETIME NULL, mail_by INT UNSIGNED NULL, follow_on TINYINT(1) NOT NULL DEFAULT 0, follow_days INT NOT NULL DEFAULT 2, follow_n INT NOT NULL DEFAULT 0, next_follow_at DATETIME NULL, follow_error VARCHAR(500) NULL,
      confirmed_at DATETIME NULL, confirmed_how VARCHAR(255) NULL, paused_at DATETIME NULL, paused_sec INT UNSIGNED NOT NULL DEFAULT 0, back_note TEXT NULL COMMENT 'why QC returned it', closed_by INT UNSIGNED NULL, closed_name VARCHAR(190) NULL, closed_at DATETIME NULL, days INT NULL, updated_at DATETIME NOT NULL,
      PRIMARY KEY (id), KEY ix_wk_cand (cand_id), KEY ix_wk_stage (stage, team), KEY ix_wk_user (assigned_to, stage), KEY ix_wk_follow (next_follow_at), CONSTRAINT fk_wk_cand FOREIGN KEY (cand_id) REFERENCES wf_candidates (cand_id) ON DELETE CASCADE) ${T}`);
    await createTable(c, `CREATE TABLE IF NOT EXISTS wf_check_mails (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, check_id VARCHAR(60) NOT NULL, dir VARCHAR(3) NOT NULL COMMENT 'out · in', kind VARCHAR(12) NOT NULL DEFAULT 'request' COMMENT 'request · followup · reply', addr VARCHAR(500) NULL, subject VARCHAR(500) NULL, body MEDIUMTEXT NULL, files VARCHAR(1000) NULL,
      message_id VARCHAR(500) NULL, mail_pk INT UNSIGNED NULL COMMENT 'zoho_mail_messages.id of a reply', by_user INT UNSIGNED NULL, by_name VARCHAR(190) NULL, at DATETIME NOT NULL,
      PRIMARY KEY (id), UNIQUE KEY uq_wm_reply (check_id, mail_pk), KEY ix_wm_check (check_id), CONSTRAINT fk_wm_check FOREIGN KEY (check_id) REFERENCES wf_checks (id) ON DELETE CASCADE) ${T}`);
    await createTable(c, `CREATE TABLE IF NOT EXISTS wf_queries (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, cand_id VARCHAR(60) NOT NULL, check_id VARCHAR(60) NULL, kind VARCHAR(14) NOT NULL COMMENT 'Insufficiency · Suggestion', team VARCHAR(20) NULL, body TEXT NOT NULL,
      status VARCHAR(10) NOT NULL DEFAULT 'lead' COMMENT 'lead · crt · client · review · cleared · closed', raised_by INT UNSIGNED NOT NULL, raised_name VARCHAR(190) NOT NULL, raised_at DATETIME NOT NULL,
      lead_note TEXT NULL, forwarded_by INT UNSIGNED NULL, forwarded_name VARCHAR(190) NULL, forwarded_at DATETIME NULL, crt_id INT UNSIGNED NULL, crt_name VARCHAR(190) NULL, mailed_to VARCHAR(500) NULL, mailed_at DATETIME NULL,
      answer TEXT NULL, answered_by INT UNSIGNED NULL, answered_name VARCHAR(190) NULL, answered_at DATETIME NULL, closed_name VARCHAR(190) NULL, closed_at DATETIME NULL,
      PRIMARY KEY (id), KEY ix_wq_status (status), KEY ix_wq_cand (cand_id), CONSTRAINT fk_wq_cand FOREIGN KEY (cand_id) REFERENCES wf_candidates (cand_id) ON DELETE CASCADE) ${T}`);
    await createTable(c, `CREATE TABLE IF NOT EXISTS wf_reports (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, cand_id VARCHAR(60) NOT NULL, client_code VARCHAR(60) NOT NULL, version INT NOT NULL DEFAULT 1, file_name VARCHAR(255) NOT NULL, content LONGBLOB NOT NULL, size_bytes INT UNSIGNED NOT NULL,
      crt_id INT UNSIGNED NULL, crt_name VARCHAR(190) NULL, created_name VARCHAR(190) NOT NULL, created_at DATETIME NOT NULL, sent_to VARCHAR(500) NULL, sent_at DATETIME NULL, sent_name VARCHAR(190) NULL, send_error VARCHAR(500) NULL,
      PRIMARY KEY (id), KEY ix_wr_cand (cand_id), KEY ix_wr_day (created_at), CONSTRAINT fk_wr_cand FOREIGN KEY (cand_id) REFERENCES wf_candidates (cand_id) ON DELETE CASCADE) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS wf_client_settings (client_code VARCHAR(60) NOT NULL, auto_report TINYINT(1) NOT NULL DEFAULT 0, report_to VARCHAR(500) NULL, updated_name VARCHAR(190) NULL, updated_at DATETIME NOT NULL, PRIMARY KEY (client_code)) ${T}`);
  }],

  ['2026-12-26-02-verification-permissions', async c => {
    const [rows] = await c.query('SELECT id, name, base, pages, actions FROM rbac_roles');
    for (const r of rows) {
      const p = j(r.pages) || [], a = j(r.actions) || [], admin = ['superadmin', 'manager'].includes(r.base), lead = r.base === 'teamlead' && !/data\s*entry/i.test(r.name);
      const acts = [...(admin || lead ? ['checks.assign', 'workflow.verify'] : []), ...(admin || r.base === 'qc' ? ['qc.review'] : []), ...(admin || r.base === 'crt' ? ['reports.deliver'] : [])], pages = r.base === 'crt' ? ['insufficiency', 'suggestion', 'reports'] : [];
      if (acts.length || pages.length) await c.query('UPDATE rbac_roles SET actions = ?, pages = ? WHERE id = ?', [JSON.stringify([...new Set([...a, ...acts])]), JSON.stringify([...new Set([...p, ...pages])]), r.id]);
    }
  }],

  ['2026-12-26-03-open-cases', async c => {
    /* the Operations step is gone: cases that were waiting there, or were accepted there, go to the verification teams */
    await intakeColumns(c);
    const [rows] = await c.query("SELECT * FROM wf_candidates WHERE stage IN ('ops', 'verified')"), user = { id: null, name: 'Update of 26 December' };
    for (const w of rows) {
      const [[r]] = await c.query('SELECT doc FROM candidates WHERE rec_key = ? AND deleted = 0', [w.cand_id]), d = r && j(r.doc);
      if (!d) continue;
      if ((d.checks || []).length) await routeChecks(c, w, user);
      else await move(c, w, 'entry', { user, action: 'Returned to data entry: the candidate has no checks', act: '-' });
    }
  }],

  ['2026-12-29-01-two-intake-methods', async c => {
    /* cases with documents skip document collection; document collection and data entry each have a status and a due date (src/allocation.js) */
    await intakeColumns(c);
    await c.query(`CREATE TABLE IF NOT EXISTS wf_settings (k VARCHAR(40) NOT NULL, v VARCHAR(255) NOT NULL, updated_name VARCHAR(190) NULL, updated_at DATETIME NOT NULL, PRIMARY KEY (k)) ${T}`);
    for (const [k, v] of Object.entries(SLA_DEFAULT)) await c.query('INSERT IGNORE INTO wf_settings (k, v, updated_at) VALUES (?,?,UTC_TIMESTAMP())', [`sla.${k}`, String(v)]);
    const [rows] = await c.query('SELECT cand_id, stage, docs_available, collected_by, collected_at, source FROM wf_candidates');
    for (const w of rows) { const t = tracks(w.stage, w); await c.query("UPDATE wf_candidates SET doc_status = ?, de_status = ?, channel = COALESCE(channel, IF(handover_id IS NULL, NULL, 'Email')) WHERE cand_id = ?", [t.doc_status, t.de_status, w.cand_id]); }
    /* cases CRT sent with documents, and that still wait to be allocated: they need no document collection either */
    const [wait] = await c.query("SELECT * FROM wf_candidates WHERE stage = 'tl' AND docs_available = 1");
    for (const w of wait) { const [[r]] = await c.query('SELECT 1 x FROM candidates WHERE rec_key = ? AND deleted = 0', [w.cand_id]); if (r) await move(c, w, 'collected', { user: { id: null, name: 'Update of 29 December' }, action: 'Received with documents · ready for batch', note: w.name, act: '-' }); }
  }],

  ['2026-12-29-02-bgv-team-roles', async c => {
    /* the roles of the BGV team's user list. Copied from the roles they are closest to, as those are set today */
    const [rows] = await c.query('SELECT id, name, base, pages, actions FROM rbac_roles ORDER BY sort'), names = new Set(rows.map(r => r.name.toLowerCase()));
    const seed = j(fs.readFileSync(path.join(here, '../database/roles.seed.json'), 'utf8')), from = id => { const r = rows.find(x => x.id === id) || seed.find(x => x.id === id), L = v => (Array.isArray(v) ? v : j(v) || []); return { pages: L(r.pages), actions: L(r.actions) }; };
    const man = from('manager'), lead = from('teamlead'), de = from('dataentry'), ex = from('executive'), not = (L, ...x) => L.filter(k => !x.includes(k));
    const add = [
      ['admin', 'Admin', 'manager', 'Business unit head: everything in the unit, including users and roles.', man.pages, man.actions, 12],
      ['operations-head', 'Operations Head', 'manager', 'Runs CRT, Data Entry, verification and QC. Users and roles are managed by an Admin.', not(man.pages, 'users', 'settings'), not(man.actions, 'users.manage', 'roles.manage'), 14],
      ['verification-lead', 'Verification Team Lead', 'teamlead', 'Leads a verification team (education, employment, address): assigns its checks.', not(lead.pages, 'wf-lead', 'wf-mine', 'batches', 'batch-allocation', 'candidate-creation', 'collection'), [...new Set([...not(lead.actions, 'workflow.assign', 'workflow.collect'), 'checks.assign', 'workflow.verify'])], 45],
      ['backup-executive', 'Backup Executive', 'dataentry', 'Backup for Data Entry, Address, Education and Employment.', [...new Set([...de.pages, ...ex.pages])], [...new Set([...de.actions, ...ex.actions])], 65],
    ];
    for (const [id, name, base, desc, pages, actions, sort] of add) if (!names.has(name.toLowerCase())) await c.query('INSERT IGNORE INTO rbac_roles (id, name, base, description, pages, actions, sort) VALUES (?,?,?,?,?,?,?)', [id, name, base, desc, JSON.stringify(pages), JSON.stringify(actions), sort]);
  }],

  ['2026-12-30-01-mandatory-documents', async c => {
    /* every document is mandatory, "any one of its kind" or optional (src/docrules.js). Cases that are running get the same rules */
    const [have] = await c.query('SHOW COLUMNS FROM wf_documents'), names = new Set(have.map(r => r.Field));
    for (const [n, d] of [['rule', "VARCHAR(5) NOT NULL DEFAULT 'opt' COMMENT 'must · any · opt'"], ['grp', "VARCHAR(20) NOT NULL DEFAULT 'other' COMMENT 'documents that replace each other when the rule is any'"], ['own', "TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = set for this case by hand'"]]) if (!names.has(n)) await c.query(`ALTER TABLE wf_documents ADD COLUMN \`${n}\` ${d}`);
    await c.query(`CREATE TABLE IF NOT EXISTS wf_doc_rules (client_code VARCHAR(60) NOT NULL DEFAULT '' COMMENT 'empty = every client', doc_key VARCHAR(60) NOT NULL, rule VARCHAR(5) NOT NULL, updated_name VARCHAR(190) NULL, updated_at DATETIME NOT NULL, PRIMARY KEY (client_code, doc_key)) ${T}`);
    const [keys] = await c.query('SELECT DISTINCT doc_key k FROM wf_documents');
    for (const { k } of keys) await c.query('UPDATE wf_documents SET rule = ?, grp = ? WHERE doc_key = ?', [stdRule(k), groupOf(k), k]);
    await c.query("UPDATE wf_documents SET doc_name = 'Relieving / experience letter' WHERE doc_key = 'doc:relieving-letter' AND doc_name = 'Relieving letter'");
    /* cases that only waited for a document that is optional now can go on */
    const [open] = await c.query("SELECT w.* FROM wf_candidates w WHERE w.stage IN ('docs', 'collected', 'entry')");
    for (const w of open) { const [[r]] = await c.query('SELECT 1 x FROM candidates WHERE rec_key = ? AND deleted = 0', [w.cand_id]); if (r) await refreshDocs(c, w, { id: null, name: 'Update of 30 December' }); }
  }],

  ['2026-12-30-02-client-email-checkpoint', async c => {
    /* every email of a client needs an action (src/mailwatch.js) */
    await c.query(`CREATE TABLE IF NOT EXISTS wf_mail_watch (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, message_hash CHAR(64) NOT NULL COMMENT 'one row per email, also when it is in several mailboxes', message_id VARCHAR(500) NULL, mail_pk INT UNSIGNED NOT NULL, user_id INT UNSIGNED NOT NULL COMMENT 'whose mailbox', user_name VARCHAR(190) NULL, thread_key VARCHAR(190) NULL,
      client_code VARCHAR(60) NULL, client_name VARCHAR(255) NULL, from_addr VARCHAR(320) NULL, from_name VARCHAR(255) NULL, subject VARCHAR(1000) NULL, snippet VARCHAR(500) NULL, files INT NOT NULL DEFAULT 0, received_at DATETIME NOT NULL,
      kind VARCHAR(20) NOT NULL COMMENT 'New case · Insufficiency reply · Reply · Other', status VARCHAR(8) NOT NULL DEFAULT 'open' COMMENT 'open · done · none', action VARCHAR(80) NULL, note VARCHAR(500) NULL, acted_by INT UNSIGNED NULL, acted_name VARCHAR(190) NULL, acted_at DATETIME NULL,
      handover_id INT UNSIGNED NULL, cases_sent INT NULL COMMENT 'cases in the email', cases_held INT NOT NULL DEFAULT 0 COMMENT 'stopped by the client or not to be started', held_note VARCHAR(500) NULL, alerted_at DATETIME NULL, escalated_at DATETIME NULL,
      PRIMARY KEY (id), UNIQUE KEY uq_mw_hash (message_hash), KEY ix_mw_status (status, received_at), KEY ix_mw_hand (handover_id), KEY ix_mw_client (client_code, received_at)) ${T}`);
    const [[m]] = await c.query('SELECT COALESCE(MAX(id), 0) id FROM zoho_mail_messages');        // from now on: old emails would only raise false alarms
    for (const [k, v] of [['mail.last', m.id], ['mail.alert', 30], ['mail.escalate', 120]]) await c.query('INSERT IGNORE INTO wf_settings (k, v, updated_at) VALUES (?,?,UTC_TIMESTAMP())', [k, String(v)]);
  }],

  ['2026-12-30-03-menus-by-job', async c => {
    /* Only the Team Lead (and a deputy) allocates: Team Candidates leaves the menu of everybody else. Executives open their work from the dashboard and My Candidates.
       Pages are only taken away here; an administrator can give them back in Roles & Permissions. */
    const [rows] = await c.query('SELECT id, name, base, pages, actions FROM rbac_roles');
    const KEEP = { dataentry: ['dashboard', 'inbox', 'wf-mine', 'checkforms'], 'de-lead': ['dashboard', 'inbox', 'wf-lead', 'wf-mine', 'wf-track', 'candidates', 'insufficiency', 'suggestion', 'team-changes', 'mis', 'checkforms'] };
    for (const r of rows) {
      let p = j(r.pages) || []; const a = j(r.actions) || [], n0 = JSON.stringify([p, a]);
      if (KEEP[r.id]) p = p.filter(k => KEEP[r.id].includes(k)); if (!a.includes('workflow.assign')) p = p.filter(k => k !== 'wf-lead');
      if (r.base === 'teamlead') { if (!a.includes('qc.review')) p = p.filter(k => !['qc-allocation', 'qc-verification'].includes(k)); if (!a.includes('qc.review') && !a.includes('reports.deliver')) p = p.filter(k => k !== 'reports'); }     // pages that only showed “not allowed”
      if (['superadmin', 'manager'].includes(r.base) && !a.includes('mails.oversee')) a.push('mails.oversee');
      if ((a.includes('workflow.mail') || a.includes('mails.oversee')) && !p.includes('mail-check')) p.push('mail-check');
      if (JSON.stringify([p, a]) !== n0) await c.query('UPDATE rbac_roles SET pages = ?, actions = ? WHERE id = ?', [JSON.stringify(p), JSON.stringify(a), r.id]);
    }
  }],

  ['2026-12-30-04-client-zip-files', async c => {
    /* ZIP files with the documents of many candidates, from the client portal to CRT (src/clientzips.js) */
    await c.query(`CREATE TABLE IF NOT EXISTS wf_client_zips (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, client_code VARCHAR(60) NOT NULL, client_name VARCHAR(255) NOT NULL, file_name VARCHAR(255) NOT NULL, size_bytes INT UNSIGNED NOT NULL, note VARCHAR(1000) NULL,
      status VARCHAR(10) NOT NULL DEFAULT 'uploading' COMMENT 'uploading · new · done', docs INT NOT NULL DEFAULT 0 COMMENT 'PDFs and images inside', files MEDIUMTEXT NULL COMMENT 'JSON: what is inside', used MEDIUMTEXT NULL COMMENT 'JSON: file number → candidate',
      created_by INT UNSIGNED NOT NULL, created_name VARCHAR(190) NULL, created_at DATETIME NOT NULL, done_by INT UNSIGNED NULL, done_name VARCHAR(190) NULL, done_at DATETIME NULL, PRIMARY KEY (id), KEY ix_cz (status, client_code)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS wf_client_zip_parts (zip_id INT UNSIGNED NOT NULL, part SMALLINT UNSIGNED NOT NULL, content MEDIUMBLOB NOT NULL, PRIMARY KEY (zip_id, part)) ${T}`);
  }],

  ['2026-12-30-05-usernames', async c => {
    /* sign in with a username (client accounts from Client Master) or with the email, as before */
    const [h] = await c.query("SHOW COLUMNS FROM app_users LIKE 'username'");
    if (!h.length) await c.query("ALTER TABLE app_users ADD COLUMN username VARCHAR(190) NULL COMMENT 'client accounts: sign-in name, lower case' AFTER email, ADD UNIQUE KEY uq_app_users_username (username)");
  }],

  ['2026-12-30-06-zip-to-team-lead', async c => {
    /* CRT gives a client's ZIP file to the Data Entry Team Lead: status new → assigned → done */
    const [h] = await c.query('SHOW COLUMNS FROM wf_client_zips'), names = new Set(h.map(r => r.Field));
    for (const [n, d] of [['lead_id', "INT UNSIGNED NULL COMMENT 'Data Entry Team Lead'"], ['lead_name', 'VARCHAR(190) NULL'], ['assigned_by', 'INT UNSIGNED NULL'], ['assigned_name', 'VARCHAR(190) NULL'], ['assigned_at', 'DATETIME NULL'], ['lead_note', 'VARCHAR(1000) NULL']]) if (!names.has(n)) await c.query(`ALTER TABLE wf_client_zips ADD COLUMN ${n} ${d}`);
  }],

  ['2026-12-30-07-zip-to-data-entry', async c => {
    /* a client's ZIP file can also be given to one person of the Data Entry team, by CRT or by the Team Lead */
    const [h] = await c.query('SHOW COLUMNS FROM wf_client_zips'), names = new Set(h.map(r => r.Field));
    for (const [n, d] of [['worker_id', "INT UNSIGNED NULL COMMENT 'Data Entry member who puts the documents into cases'"], ['worker_name', 'VARCHAR(190) NULL'], ['worker_by', 'INT UNSIGNED NULL'], ['worker_by_name', 'VARCHAR(190) NULL'], ['worker_at', 'DATETIME NULL'], ['worker_note', 'VARCHAR(1000) NULL']]) if (!names.has(n)) await c.query(`ALTER TABLE wf_client_zips ADD COLUMN ${n} ${d}`);
  }],

  ['2026-12-31-01-client-self-service', async c => {
    /* client self-service: case summary, re-initiation, stop check, interim report, invitations, answers to insufficiencies, invoices, notices, activity log */
    const add = async (t, cols) => { const [h] = await c.query(`SHOW COLUMNS FROM ${t}`), have = new Set(h.map(r => r.Field)); for (const [n, d] of cols) if (!have.has(n)) await c.query(`ALTER TABLE ${t} ADD COLUMN ${n} ${d}`); };
    await add('wf_candidates', [['stop_from', "VARCHAR(12) NULL COMMENT 'stage before the case was stopped'"], ['stop_ask', 'DATETIME NULL COMMENT \'the client asked to stop the case\''], ['stop_reason', 'VARCHAR(1000) NULL'], ['stop_by', 'VARCHAR(190) NULL'], ['stop_at', 'DATETIME NULL'], ['interim_at', "DATETIME NULL COMMENT 'last interim report'"], ['reinit_at', "DATETIME NULL COMMENT 'last re-initiation: the days count from here'"]]);
    await add('wf_reports', [['kind', "VARCHAR(8) NOT NULL DEFAULT 'final' COMMENT 'final · interim'"], ['result', 'VARCHAR(20) NULL']]);
    await c.query("UPDATE wf_reports r JOIN wf_candidates w ON w.cand_id = r.cand_id SET r.result = w.result WHERE r.result IS NULL AND r.kind = 'final'");
    await add('wf_queries', [['need_docs', "VARCHAR(500) NULL COMMENT 'documents the client should send'"], ['portal_at', "DATETIME NULL COMMENT 'shown in the client login'"], ['client_text', 'TEXT NULL'], ['client_id', 'INT UNSIGNED NULL'], ['client_name', 'VARCHAR(190) NULL'], ['client_at', 'DATETIME NULL'], ['reject_note', "TEXT NULL COMMENT 'why CRT sent the answer back to the client'"]]);
    await c.query("UPDATE wf_queries SET portal_at = mailed_at WHERE portal_at IS NULL AND mailed_at IS NOT NULL AND status = 'client'");
    await add('wf_client_settings', [['month_limit', "INT UNSIGNED NULL COMMENT 'cases per month in the client login; empty = no limit'"], ['portal_mail', 'TINYINT(1) NOT NULL DEFAULT 1']]);
    await c.query(`CREATE TABLE IF NOT EXISTS wf_reinits (id INT UNSIGNED NOT NULL AUTO_INCREMENT, cand_id VARCHAR(60) NOT NULL, client_code VARCHAR(60) NOT NULL, reason VARCHAR(1000) NOT NULL, status VARCHAR(10) NOT NULL DEFAULT 'pending' COMMENT 'pending · progress · done · declined',
      asked_by INT UNSIGNED NULL, asked_name VARCHAR(190) NULL, asked_at DATETIME NOT NULL, started_name VARCHAR(190) NULL, started_at DATETIME NULL, checks VARCHAR(2000) NULL, done_at DATETIME NULL, result VARCHAR(20) NULL, note VARCHAR(1000) NULL, PRIMARY KEY (id), KEY ix_ri_cand (cand_id), KEY ix_ri_client (client_code, status)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS cand_invites (cand_id VARCHAR(60) NOT NULL, link_id INT UNSIGNED NULL, client_code VARCHAR(60) NOT NULL, by_user INT UNSIGNED NULL, by_name VARCHAR(190) NULL, created_at DATETIME NOT NULL,
      mail_state VARCHAR(8) NOT NULL DEFAULT 'wait' COMMENT 'wait · sent · failed', mail_error VARCHAR(500) NULL, sent_at DATETIME NULL, sent_n INT NOT NULL DEFAULT 0, data MEDIUMTEXT NULL COMMENT 'what the candidate typed', saved_at DATETIME NULL, submitted_at DATETIME NULL, PRIMARY KEY (cand_id), KEY ix_ci_client (client_code), KEY ix_ci_mail (mail_state)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS portal_notices (id INT UNSIGNED NOT NULL AUTO_INCREMENT, client_code VARCHAR(60) NOT NULL, cand_id VARCHAR(60) NULL, user_id INT UNSIGNED NULL, title VARCHAR(160) NOT NULL, body TEXT NULL, page VARCHAR(40) NOT NULL, admin_only TINYINT(1) NOT NULL DEFAULT 0,
      mail_state VARCHAR(8) NOT NULL DEFAULT 'none' COMMENT 'none · wait · sent · failed', mail_try INT NOT NULL DEFAULT 0, mail_next DATETIME NULL, mail_error VARCHAR(500) NULL, at DATETIME NOT NULL, PRIMARY KEY (id), KEY ix_pn_client (client_code, id), KEY ix_pn_mail (mail_state)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS portal_seen (user_id INT UNSIGNED NOT NULL, last_id INT UNSIGNED NOT NULL DEFAULT 0, PRIMARY KEY (user_id)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS client_invoices (id INT UNSIGNED NOT NULL AUTO_INCREMENT, no VARCHAR(60) NOT NULL, client_code VARCHAR(60) NOT NULL, client_name VARCHAR(255) NULL, year SMALLINT UNSIGNED NOT NULL, month TINYINT UNSIGNED NOT NULL, date DATE NOT NULL,
      amount DECIMAL(14,2) NOT NULL, gst DECIMAL(14,2) NOT NULL DEFAULT 0, total DECIMAL(14,2) NOT NULL, status VARCHAR(8) NOT NULL DEFAULT 'Pending' COMMENT 'Pending · Paid', received DECIMAL(14,2) NOT NULL DEFAULT 0, received_on DATE NULL, reference VARCHAR(190) NULL, pay_name VARCHAR(190) NULL, pay_at DATETIME NULL,
      note VARCHAR(1000) NULL, created_name VARCHAR(190) NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, PRIMARY KEY (id), UNIQUE KEY uq_inv_no (no), KEY ix_inv_client (client_code, year, month)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS client_invoice_files (invoice_id INT UNSIGNED NOT NULL, kind VARCHAR(8) NOT NULL COMMENT 'invoice · annexure', name VARCHAR(255) NOT NULL, type VARCHAR(120) NOT NULL, content MEDIUMBLOB NOT NULL, PRIMARY KEY (invoice_id, kind)) ${T}`);
    await c.query(`CREATE TABLE IF NOT EXISTS activity_log (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, at DATETIME NOT NULL, user_id INT UNSIGNED NULL, user_name VARCHAR(190) NOT NULL, role_id VARCHAR(40) NULL, client_code VARCHAR(60) NULL, action VARCHAR(190) NOT NULL, detail VARCHAR(500) NULL, ip VARCHAR(45) NULL, PRIMARY KEY (id), KEY ix_al_user (user_id, id), KEY ix_al_client (client_code, id), KEY ix_al_at (at)) ${T}`);
    /* permissions: invoices for CRT, management and a new role Accounts; the activity log for whoever manages users or oversees the unit */
    const [rows] = await c.query('SELECT id, name, base, pages, actions FROM rbac_roles');
    for (const r of rows) { const p = j(r.pages) || [], a = j(r.actions) || [], n0 = JSON.stringify([p, a]);
      if (['superadmin', 'manager', 'crt'].includes(r.base)) { if (!a.includes('invoices.manage')) a.push('invoices.manage'); if (!p.includes('invoices')) p.push('invoices'); }
      if ((a.includes('users.manage') || a.includes('mails.oversee')) && !p.includes('activity-log')) p.push('activity-log');
      if (JSON.stringify([p, a]) !== n0) await c.query('UPDATE rbac_roles SET pages = ?, actions = ? WHERE id = ?', [JSON.stringify(p), JSON.stringify(a), r.id]); }
    if (!rows.some(r => /^accounts/i.test(r.name))) await c.query('INSERT IGNORE INTO rbac_roles (id, name, base, description, pages, actions, sort) VALUES (?,?,?,?,?,?,?)', ['accounts', 'Accounts', 'crt', 'Client invoices and payments.', JSON.stringify(['dashboard', 'inbox', 'invoices']), JSON.stringify(['invoices.manage']), 75]);
  }],
];

/** the first Super Admin and the permission tables need these; `conn` allows several statements */
export async function migrate(conn, log = () => {}) {
  /* only the tables that are missing: a MySQL user without the CREATE right can then still use a complete database */
  const [have0] = await conn.query('SHOW TABLES'), tables = new Set(have0.map(r => String(Object.values(r)[0]).toLowerCase()));
  for (const m of fs.readFileSync(path.join(here, '../database/schema.sql'), 'utf8').matchAll(/CREATE TABLE IF NOT EXISTS `?(\w+)`?[\s\S]*?;[ \t]*(?=\r?\n|$)/g)) if (!tables.has(m[1].toLowerCase())) await conn.query(m[0]);
  if (!tables.has('schema_migrations')) await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (id VARCHAR(80) NOT NULL, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (id)) ${T}`);
  const [[lock]] = await conn.query("SELECT GET_LOCK('square_migrations', 60) ok");
  if (!lock.ok) throw new Error('Another Square process is updating the database.');
  try {
    const [done] = await conn.query('SELECT id FROM schema_migrations');
    const have = new Set(done.map(r => r.id));
    for (const [id, up] of MIGRATIONS) {
      if (have.has(id)) continue;
      try { await up(conn); } catch (e) { e.migration = id; throw e; }
      await conn.query('INSERT INTO schema_migrations (id) VALUES (?)', [id]);
      log(`✓ migration ${id}`);
    }
  } finally { await conn.query("SELECT RELEASE_LOCK('square_migrations')").catch(() => {}); }
}

/* at API start: apply what is missing; while MySQL is not reachable, try again every 10 seconds */
export let dbReady = false;
export let dbProblem = null;          // { code, text }: why Square can't start; shown on the sign-in page
function explain(e) {
  const m = String(e && e.message || e), code = (e && e.code) || 'ERROR', at = e && e.migration ? ` (step ${e.migration})` : '';
  if (/ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EHOSTUNREACH|ECONNRESET|PROTOCOL_CONNECTION_LOST/.test(code)) return 'Square can’t reach MySQL. Start MySQL, and check DB_HOST and DB_PORT in backend/.env.';
  if (code === 'ER_ACCESS_DENIED_ERROR' || code === 'ER_ACCESS_DENIED_NO_PASSWORD_ERROR') return 'MySQL refused the user name or password. Check DB_USER and DB_PASSWORD in backend/.env.';
  if (code === 'ER_BAD_DB_ERROR') return 'The database in DB_NAME (backend/.env) does not exist.';
  if (code === 'ER_DBACCESS_DENIED_ERROR') return 'The MySQL user may not use this database. Check DB_USER and DB_NAME in backend/.env.';
  const right = /^(\w+(?:, \w+)*) command denied/.exec(m);
  if (right) return `MySQL is running, but Square’s MySQL user may not ${right[1]} tables, which this update needs once. As MySQL administrator run: GRANT ALL PRIVILEGES ON ${config.db.database}.* TO the user in DB_USER. Square then continues by itself.`;
  if (code === 'ENOENT') return `A file of this update is missing on the server: backend/database/${path.basename(e.path || '')}. Copy the whole backend folder of the update.`;
  if (/Another Square process/.test(m)) return 'Another Square process is updating the database. Stop the second one.';
  return `MySQL is running, but the database update stopped${at}: ${code}. The full error is in backend/logs/server-errors.log.`;
}
export async function migrateAtStart(onReady = () => {}, onProblem = () => {}) {
  for (;;) {
    let conn;
    try {
      conn = await mysql.createConnection({ ...config.db, multipleStatements: true, charset: 'utf8mb4', dateStrings: true, timezone: 'Z' });
      await migrate(conn, m => console.log(`[db] ${m}`));
      const [[p]] = await conn.query('SELECT @@max_allowed_packet p');
      if (+p.p < 16 * 1048576) console.warn(`[db] MySQL accepts at most ${(p.p / 1048576).toFixed(0)} MB per file (max_allowed_packet). Documents up to 10 MB need max_allowed_packet=64M in my.ini / my.cnf.`);
      dbReady = true; dbProblem = null; onReady();
      return;
    } catch (e) {
      const text = explain(e), first = !dbProblem || dbProblem.text !== text;
      dbProblem = { code: e.code || 'ERROR', text };
      console.warn('[db] database not ready:', e.message, '— trying again in 10 seconds');
      if (first) { console.warn('[db]', text); onProblem(e); }
    }
    finally { if (conn) await conn.end().catch(() => {}); }
    await new Promise(r => setTimeout(r, 10000));
  }
}
