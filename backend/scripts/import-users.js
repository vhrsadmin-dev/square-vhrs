#!/usr/bin/env node
/*
 * npm run users:import                      add the people of database/users.csv to Square (Users + sign-in accounts)
 * npm run users:import -- --dry-run         only show what would happen
 * npm run users:import -- path/to/file.csv  another list with the same columns
 *
 * Columns: Team, Employee Code, Employee Name, Mail ID, Mobile Number, Designation, Role
 * Safe to run again: a person is recognised by email or employee code and updated; their password is not touched.
 * New people get a one-time password, shown here once. They choose their own at the first sign-in.
 * The whole list is saved, or nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, tx } from '../src/db.js';
import { provisionStaffAccounts } from '../src/auth.js';
import { roleOfLabel } from '../src/rbac.js';
import { checkStaff } from '../src/staff.js';

const args = process.argv.slice(2), dry = args.includes('--dry-run'), here = path.dirname(fileURLToPath(import.meta.url));
const file = args.find(a => !a.startsWith('--')) || path.join(here, '../database/users.csv');
const COLS = ['Team', 'Employee Code', 'Employee Name', 'Mail ID', 'Mobile Number', 'Designation', 'Role'];

const csv = text => { const rows = [[]]; let cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { rows.at(-1).push(cell.trim()); cell = ''; } else if (ch === '\n') { rows.at(-1).push(cell.trim()); cell = ''; rows.push([]); } else if (ch !== '\r') cell += ch; }
  rows.at(-1).push(cell.trim()); return rows.filter(r => r.some(Boolean)); };

/* the list's Team + Role → the role in Square (User Management → Roles & Permissions) */
export const roleFor = (team, role) => {
  const t = team.toLowerCase(), lead = /^team lead/i.test(role);
  if (/^backup/i.test(role) || /^backup/.test(t)) return 'Backup Executive';
  if (!lead && !/^executive$/i.test(role)) return role;                       // Super Admin, Admin, Operations Head, CRT
  if (/data entry/.test(t)) return lead ? 'Data Entry Team Lead' : 'Data Entry';
  if (/\bqc\b|quality/.test(t)) return lead ? 'QC Team Lead' : 'QC';
  return lead ? 'Verification Team Lead' : 'Executive';                        // education, employment, address
};
/* the team name decides which checks a person sees, so the backup's short form is written out */
const teamFor = t => (/^backup/i.test(t) ? 'Backup - Data Entry, Address, Education & Employment' : t);
const skillFor = t => (/^backup/i.test(t) ? null : /address/i.test(t) ? 'Address / Field' : /education/i.test(t) ? 'Education' : /employment/i.test(t) ? 'Employment' : null);
const stop = m => { throw Object.assign(new Error(m), { plain: true }); };

try {
  const [head, ...rows] = csv(fs.readFileSync(file, 'utf8').replace(/^\ufeff/, ''));
  if (COLS.some((c, i) => head[i] !== c)) stop(`The columns must be: ${COLS.join(', ')}`);
  const people = rows.map(r => Object.fromEntries(COLS.map((c, i) => [c, r[i] || '']))), problems = [], notes = [], seen = new Map(), phones = new Map();
  for (const p of people) {
    p.email = p['Mail ID'].toLowerCase(); p.square = roleFor(p.Team, p.Role);
    if (!p['Employee Name']) problems.push('A row has no name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(p.email)) problems.push(`${p['Employee Name']}: “${p['Mail ID']}” is not an email address.`);
    if (seen.has(p.email)) problems.push(`${p.email} is in the list twice.`); seen.set(p.email, p);
    const r = await roleOfLabel(p.square); if (!r) problems.push(`${p['Employee Name']}: the role “${p.square}” does not exist. Start the server once after the update (it adds the new roles), or add it in Roles & Permissions.`); else if (r.client) problems.push(`${p['Employee Name']}: “${p.square}” is a client role.`);
    if (!p['Employee Code']) notes.push(`${p['Employee Name']} has no employee code.`);
    const m = p['Mobile Number']; if (m && phones.has(m)) notes.push(`${phones.get(m)} and ${p['Employee Name']} have the same mobile number, ${m}.`); phones.set(m, p['Employee Name']);
  }
  if (problems.length) stop(problems.join('\n  '));

  const made = await tx(async c => {
    const [staff] = await c.query('SELECT rec_key, pos, doc FROM staff WHERE deleted = 0 FOR UPDATE'), [all] = await c.query('SELECT rec_key, pos FROM staff'), have = staff.map(s => ({ k: s.rec_key, d: JSON.parse(s.doc) }));
    let n = Math.max(0, ...all.map(s => +String(s.rec_key).replace(/\D/g, '') || 0)), pos = Math.max(-1, ...all.map(s => +s.pos || 0));
    const out = [];
    for (const p of people) {
      const by = have.find(h => String(h.d.email || '').toLowerCase() === p.email), code = p['Employee Code'].toUpperCase(), same = code && have.find(h => String(h.d.emp_code || '').toUpperCase() === code);
      if (by && same && by !== same) stop(`Employee code ${code} belongs to ${same.d.name}, but ${p.email} to ${by.d.name}. Correct one of them in Square first.`);
      const cur = by || same, d = cur ? { ...cur.d } : { id: `U${String(++n).padStart(2, '0')}`, status: 'Active', last: 'Never', cap: 30, load: 0, mfa: false };
      Object.assign(d, { name: p['Employee Name'], email: p.email, role: p.square, emp_code: code, emp_mobile_number: p['Mobile Number'], emp_designation: p.Designation });
      if (d.tmpTeam && d.tmpTeam.on) d.tmpTeam = { ...d.tmpTeam, home: teamFor(p.Team) }; else d.team = teamFor(p.Team);
      const sk = skillFor(p.Team); if (sk) d.skill = sk;
      if (cur && d.email !== String(cur.d.email || '').toLowerCase()) await c.query('UPDATE app_users SET email = ? WHERE staff_id = ?', [d.email, d.id]);     // the sign-in address follows
      out.push({ k: d.id, d, isNew: !cur, pos: cur ? null : ++pos });
    }
    const bad = await checkStaff(c, out); if (bad) stop(bad);
    for (const r of out) {
      if (r.isNew) await c.query("INSERT INTO staff (rec_key, pos, doc, deleted) VALUES (?,?,?,0)", [r.k, r.pos, JSON.stringify(r.d)]);
      else await c.query('UPDATE staff SET doc = ? WHERE rec_key = ?', [JSON.stringify(r.d), r.k]);
    }
    const pw = await provisionStaffAccounts(c, out.map(r => r.d));
    console.table(out.map(r => ({ '': r.isNew ? 'new' : 'updated', Code: r.d.emp_code || '—', Name: r.d.name, Team: r.d.team, 'Role in Square': r.d.role })));
    if (dry) throw Object.assign(new Error('dry'), { dry: true });
    return { pw, n: out.filter(r => r.isNew).length, u: out.filter(r => !r.isNew).length };
  }).catch(e => { if (e.dry) return null; throw e; });

  notes.forEach(x => console.log(`! ${x}`));
  if (!made) console.log('\nDry run: nothing was saved.');
  else {
    console.log(`\n✓ ${made.n} added, ${made.u} updated`);
    if (made.pw.length) { console.log('\nOne-time passwords — shown only now. Give each person theirs; they choose a new one at the first sign-in.\n(Lost one? User Management → Users → Edit → Reset password.)'); console.table(made.pw.map(p => ({ Name: p.name, Email: p.email, 'One-time password': p.tempPassword }))); }
  }
} catch (e) {
  console.error(`\n✗ Nothing was saved.\n  ${e.plain ? e.message : `${e.code || ''} ${e.message}`}\n`); process.exitCode = 1;
} finally { await pool.end(); }
