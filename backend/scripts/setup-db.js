#!/usr/bin/env node
/*
 * npm run db:setup              create the database + tables, load the starting data, create sign-in accounts
 * npm run db:setup -- --reset   wipe all data first and start again from the starting data
 *
 * Reads the DB_* settings from .env. The MySQL user needs CREATE rights on the database.
 */
import mysql from 'mysql2/promise';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../src/config.js';
import { hashPassword } from '../src/auth.js';
import { KEYED, ROLE_OF_STAFF, staffActive } from '../src/collections.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const reset = process.argv.includes('--reset');
const { database, ...server } = config.db;
if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('DB_NAME may only contain letters, digits and _');

const conn = await mysql.createConnection({ ...server, multipleStatements: true, charset: 'utf8mb4' });
await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
await conn.query(`USE \`${database}\``);
await conn.query(fs.readFileSync(path.join(here, '../database/schema.sql'), 'utf8'));
console.log(`✓ tables ready in ${database}`);

if (reset) {
  for (const t of [...Object.values(KEYED).map(x => x.table), 'collection_docs', 'kv_store', 'app_users', 'documents', 'escalation_events', 'escalations', 'escalation_matrix', 'mail_log', 'zoho_accounts', 'zoho_mail_edits', 'zoho_mail_attachments', 'zoho_mail_addrs', 'zoho_oauth_clients', 'zoho_mail_messages', 'zoho_mail_folders', 'zoho_mail_sync_runs', 'zoho_mail_configs', 'upload_link_files', 'upload_links']) await conn.query(`DELETE FROM \`${t}\``).catch(() => {});
  console.log('✓ previous data removed (--reset)');
}

const [[{ n }]] = await conn.query('SELECT COUNT(*) n FROM candidates');
const seedFile = path.join(here, '../database/seed.sql');
if (!n && fs.existsSync(seedFile)) {
  await conn.query(fs.readFileSync(seedFile, 'utf8'));
  const [[{ c }]] = await conn.query('SELECT COUNT(*) c FROM candidates');
  console.log(`✓ starting data loaded (${c} candidates)`);
} else if (n) console.log(`• data already present (${n} candidates) — left as is`);
else console.log('• no seed.sql — the starting data will be imported the first time a Super Admin signs in');

/* sign-in accounts: one per staff record, plus the two client portal demo accounts */
const [staff] = await conn.query('SELECT doc FROM staff WHERE deleted = 0 ORDER BY pos');
const people = staff.map(r => JSON.parse(r.doc)).filter(s => ROLE_OF_STAFF[s.role] && s.email)
  .map(s => ({ email: s.email.toLowerCase(), name: s.name, role: ROLE_OF_STAFF[s.role], staff: s.id, client: null, active: staffActive(s.status) }));
if (!people.length) people.push({ email: 'arun.p@voltechhr.in', name: 'Arun Prakash', role: 'superadmin', staff: 'U01', client: null, active: true });
people.push(
  { email: 'rahul.menon@zentrix.example', name: 'Rahul Menon', role: 'clientadmin', staff: null, client: 'ZTX', active: true },
  { email: 'sneha.iyer@zentrix.example', name: 'Sneha Iyer', role: 'clientuser', staff: null, client: 'ZTX', active: true },
);
const hash = await hashPassword(config.seedPassword);
let made = 0;
for (const p of people) {
  const [r] = await conn.query('INSERT IGNORE INTO app_users (email, name, role_id, staff_id, client_code, password_hash, must_change_pw, active) VALUES (?,?,?,?,?,?,1,?)',
    [p.email, p.name, p.role, p.staff, p.client, hash, p.active ? 1 : 0]);
  made += r.affectedRows;
}
console.log(`✓ ${made} sign-in account(s) created${made ? ` — starting password "${config.seedPassword}" (each person is asked to change it at first sign-in)` : ''}`);
const [acc] = await conn.query('SELECT email, role_id, IF(active, "active", "disabled") state FROM app_users ORDER BY id');
console.table(acc);
await conn.end();
