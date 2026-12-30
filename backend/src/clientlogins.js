/* Sign-in accounts of clients: created with the client (Client Master → Client login) or later on the client's page.
     username   what the client types to sign in, lower case. An email address may be used as username; the email of the account works as well
     role       clientadmin: all cases of the organisation · clientuser: only the cases this person added */
import { hashPassword, pwOk } from './auth.js';
import { pool } from './db.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, NAME = /^[a-z0-9][a-z0-9._-]{2,59}$/;
const no = (error, field, status = 400) => { throw Object.assign(new Error(error), { status, field }); };
export const cleanUsername = v => { const u = String(v || '').trim().toLowerCase(); if (!u) no('Enter a username.', 'username'); if (u.includes('@') ? !EMAIL.test(u) || u.length > 190 : !NAME.test(u)) no('Use 3 to 60 letters, digits, dots, hyphens or underscores, or a complete email address.', 'username'); return u; };
export const checkPassword = p => { if (!pwOk(p)) no('Use at least 8 characters with a letter and a number.', 'password'); if (Buffer.byteLength(p) > 72) no('Use at most 72 characters.', 'password'); return p; };
export const cleanRole = r => { if (!['clientadmin', 'clientuser'].includes(r)) no('Choose the role.', 'role'); return r; };
export async function freeUsername(c, username, id = 0) { const [[d]] = await c.query('SELECT id FROM app_users WHERE (username = ? OR email = ?) AND id <> ? LIMIT 1', [username, username, id]); if (d) no(`The username “${username}” is already taken.`, 'username', 409); }

/** b: { name, username, password, role, change } · client: { code, name, email } → the new account */
export async function createLogin(c, b, client) {
  const username = cleanUsername(b.username), password = checkPassword(b.password), role = cleanRole(b.role), name = String(b.name || '').trim().slice(0, 190) || client.name;
  await freeUsername(c, username);
  /* every account needs its own email: the username if it is one, else the contact's email when no other account has it */
  let email = username.includes('@') ? username : String(b.email || client.email || '').trim().toLowerCase();
  if (!username.includes('@')) { const [[used]] = EMAIL.test(email) ? await c.query('SELECT id FROM app_users WHERE email = ? OR username = ? LIMIT 1', [email, email]) : [[1]]; if (used) email = `${username}@client.invalid`; }
  const [r] = await c.query('INSERT INTO app_users (email, username, name, role_id, client_code, password_hash, must_change_pw, active) VALUES (?,?,?,?,?,?,?,1)', [email, username, name, role, client.code, await hashPassword(password), b.change ? 1 : 0]);
  return { id: r.insertId, name, username, role };
}
export const listLogins = async client => { const [r] = await pool.query(`SELECT id, username, email, name, role_id role, client_code client, active, must_change_pw mustChange, locked_until locked, last_login_at lastLogin, created_at created FROM app_users WHERE role_id IN ('clientadmin','clientuser')${client ? ' AND client_code = ?' : ''} ORDER BY client_code, name`, client ? [client] : []); return r.map(x => ({ ...x, username: x.username || x.email, email: x.email.endsWith('.invalid') ? '' : x.email, active: !!x.active, mustChange: !!x.mustChange, locked: !!x.locked && new Date(`${String(x.locked).replace(' ', 'T')}Z`) > new Date() })); };
