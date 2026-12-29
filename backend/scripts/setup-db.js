#!/usr/bin/env node
/*
 * npm run db:setup              create the database and tables; create the first Super Admin if there is no account yet
 * npm run db:setup -- --reset   wipe all data first (every record and account), then the same
 *
 * No sample data is loaded: Square starts empty. The first Super Admin comes from backend/.env:
 *   ADMIN_EMAIL     required the first time (no account exists yet)
 *   ADMIN_NAME      optional (default "Administrator")
 *   ADMIN_PASSWORD  optional; without it a one-time password is generated and printed here once.
 *                   Either way the person must choose a new password at the first sign-in.
 *
 * Reads the DB_* settings from .env. The MySQL user needs CREATE rights on the database.
 */
import mysql from 'mysql2/promise';
import { config } from '../src/config.js';
import { hashPassword, tempPassword } from '../src/auth.js';
import { KEYED } from '../src/collections.js';
import { migrate } from '../src/migrations.js';

const reset = process.argv.includes('--reset');
const { database, ...server } = config.db;
if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('DB_NAME may only contain letters, digits and _');

/* npm start (--start): the server is started even when the database is not ready. It tries again every 10 seconds and the
   sign-in page then says what is wrong, instead of "the server isn't running". */
const later = e => {
  if (!process.argv.includes('--start')) throw e;
  console.error(`\n✗ The database is not ready: ${e.message || e.code}\n  Start MySQL (XAMPP → MySQL → Start) and check DB_HOST, DB_PORT, DB_USER and DB_PASSWORD in backend/.env.\n  Square starts now and connects as soon as MySQL answers. First installation: run npm start again after that.\n`);
  process.exit(0);
};
const conn = await mysql.createConnection({ ...server, multipleStatements: true, charset: 'utf8mb4' }).catch(later);
await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
await conn.query(`USE \`${database}\``);
await migrate(conn, m => console.log(m)).catch(later);
console.log(`✓ tables ready in ${database}`);

if (reset) {
  for (const t of [...Object.values(KEYED).map(x => x.table), 'collection_docs', 'kv_store', 'app_users', 'rbac_user_access', 'rbac_roles', 'schema_migrations', 'wf_settings', 'wf_events', 'wf_documents', 'wf_candidates', 'wf_handover_files', 'wf_handovers', 'client_files', 'client_master', 'documents', 'escalation_events', 'escalations', 'escalation_matrix', 'mail_log', 'zoho_accounts', 'zoho_mail_edits', 'zoho_mail_attachments', 'zoho_mail_addrs', 'zoho_oauth_clients', 'zoho_mail_messages', 'zoho_mail_folders', 'zoho_mail_sync_runs', 'zoho_mail_configs', 'upload_link_files', 'upload_links']) await conn.query(`DELETE FROM \`${t}\``).catch(() => {});
  await migrate(conn);          // the starting roles again
  console.log('✓ all data removed (--reset)');
}

/* the first Super Admin — only when nobody can sign in yet */
const [[{ n }]] = await conn.query("SELECT COUNT(*) n FROM app_users WHERE role_id NOT IN ('clientadmin','clientuser')");
if (n) {
  console.log(`• ${n} staff account(s) already exist — none created`);
} else {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    console.error('\n✗ No account exists yet. Add the first Super Admin to backend/.env and run this again:\n    ADMIN_EMAIL=you@yourcompany.com\n    ADMIN_NAME=Your Name            (optional)\n    ADMIN_PASSWORD=…                (optional — otherwise a one-time password is printed)\n');
    await conn.end();
    process.exit(1);
  }
  const name = String(process.env.ADMIN_NAME || 'Administrator').trim() || 'Administrator';
  const given = process.env.ADMIN_PASSWORD || '', pw = given || tempPassword();
  /* a staff record too, so the person appears in User Management → Users */
  const [[{ m }]] = await conn.query("SELECT COALESCE(MAX(CAST(SUBSTRING(rec_key, 2) AS UNSIGNED)), 0) m FROM staff WHERE rec_key REGEXP '^U[0-9]+$'");
  const id = `U${String(m + 1).padStart(2, '0')}`;
  const [[role]] = await conn.query("SELECT name FROM rbac_roles WHERE base = 'superadmin' ORDER BY sort LIMIT 1");
  const doc = { id, name, role: role.name, team: 'Admin', email, status: 'Active', last: 'Never', cap: 0, load: 0, mfa: false };
  await conn.query("INSERT INTO staff (rec_key, pos, doc, deleted) VALUES (?, 0, ?, 0) ON DUPLICATE KEY UPDATE doc = VALUES(doc), deleted = 0", [id, JSON.stringify(doc)]);
  await conn.query('INSERT INTO app_users (email, name, role_id, staff_id, password_hash, must_change_pw, active) VALUES (?,?,?,?,?,1,1) ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), staff_id = VALUES(staff_id), active = 1',
    [email, name, 'superadmin', id, await hashPassword(pw)]);
  console.log(`✓ first Super Admin created: ${email}`);
  console.log(given ? '  password: the ADMIN_PASSWORD in backend/.env (you will be asked to change it at the first sign-in — then remove it from .env)'
    : `  one-time password: ${pw}\n  (shown only now; you will be asked to choose your own at the first sign-in)`);
}

const [acc] = await conn.query('SELECT email, role_id, IF(active, "active", "disabled") state FROM app_users ORDER BY id');
console.table(acc);
await conn.end();
