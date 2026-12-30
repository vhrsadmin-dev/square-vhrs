/*
 * Client Master — the clients, stored one row per client.
 *
 *   client_master   the full record (contacts, internal SPOC, report format, billing, packages, rates, history); id CUS-0001, unique short code
 *   clients         the short record the other screens use (batches, candidates, checks, reports); written in the same transaction
 *   client_files    signed agreements
 *
 * Until December 2026 the browser kept every client in one settings value (kv_store "sq.customers.v1"). The clients table was never
 * filled, so a new client was missing everywhere else, and whoever saved last replaced everyone's list.
 */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { needs } from '../rbac.js';
import { createLogin } from '../clientlogins.js';

export const clientsRouter = Router();
const j = v => { try { return JSON.parse(v); } catch { return null; } };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, FILE_MAX = 10 * 1024 * 1024;
const FILE_OK = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
const COLORS = ['#1240e0', '#0b8793', '#b26a00', '#d12a3c', '#7a5af5', '#0f8a4f', '#1d6fd6'];
const spocOf = m => (m.contacts || []).find(x => x.primary) || (m.contacts || [])[0] || { name: m.contact, email: m.email, phone: m.phone };

/** client_master values in column order */
export const clientRow = m => { const s = spocOf(m); return [m.id, m.code, String(m.name).slice(0, 255), m.status || 'Active', String(s.name || '').slice(0, 255), String(s.email || '').slice(0, 320), String(s.phone || '').slice(0, 40), m.billing || null, JSON.stringify(m)]; };
/** the short record for the clients table; keeps what was already there (industry, GSTIN, TAT …) */
export const mirrorDoc = (m, was) => { const s = spocOf(m); return {
  industry: '—', state: '', gstin: '', pan: '', tat: 10, terms: 'Net 30', cycle: 'Monthly', dpa: false, msa: '—', retention: '3 years', template: '—', pkg: [], active: 0, color: COLORS[[...m.code].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length],
  ...(was || {}), code: m.code, name: m.name, status: m.status === 'Active' ? 'Active' : 'Inactive', spoc: s.name || '', email: s.email || '',
  domains: [...new Set((m.contacts || []).map(x => String(x.email || '').split('@')[1]).filter(Boolean).map(x => x.toLowerCase()))] }; };

/** what the screens load at start-up, in the shape they have always used */
export async function clientStore() {
  const [rows] = await pool.query('SELECT id, rev, doc FROM client_master ORDER BY created_at DESC, id DESC');
  const list = rows.map(r => ({ ...j(r.doc), rev: r.rev })).filter(m => m.id);
  const num = s => +String(s).replace(/\D/g, '') || 0;
  return { v: 1, seq: Math.max(0, ...list.map(m => num(m.id))), cseq: Math.max(2600, ...list.flatMap(m => (m.cases || []).map(k => num(k.id)))), list };
}

function check(m) {
  if (!m || typeof m !== 'object') return ['The client details are missing.', 'name'];
  if (String(m.name || '').trim().length < 2) return ['Enter the client name.', 'name'];
  if (!/^[A-Z0-9]{2,10}$/.test(m.code || '')) return ['The short code needs 2–10 capital letters or digits.', 'code'];
  if (!Array.isArray(m.contacts) || !m.contacts.length) return ['Add at least one contact.', 'contacts'];
  const bad = m.contacts.find(x => x.email && !EMAIL.test(String(x.email).trim()));
  if (bad) return [`“${bad.email}” is not a valid email address.`, 'contacts'];
  return null;
}

clientsRouter.get('/client-master', async (req, res) => {
  if (/^client/.test(req.user.role_id)) return res.status(403).json({ error: 'Client Master is for Voltech staff.' });
  res.set('Cache-Control', 'no-store'); res.json(await clientStore());
});

/* PUT /api/client-master/new        create (the server gives the id)
   PUT /api/client-master/CUS-0001   change; body.rev must be the version that was opened
   body.login (optional): { name, username, password, role, change } → a sign-in account for this client */
clientsRouter.put('/client-master/:id', needs('clients.manage'), async (req, res) => {
  const m = req.body?.client, bad = check(m), isNew = req.params.id === 'new';
  if (bad) return res.status(400).json({ error: bad[0], field: bad[1] });
  try {
    const out = await tx(async c => {
      const fail = (status, error, field) => { throw Object.assign(new Error(error), { status, field }); };
      const [[dup]] = await c.query('SELECT id, name FROM client_master WHERE code = ? AND id <> ? FOR UPDATE', [m.code, isNew ? '' : req.params.id]);
      if (dup) fail(409, `“${m.code}” is already used by ${dup.name}.`, 'code');
      let id = req.params.id, rev = 1, oldCode = m.code;
      if (isNew) {
        const [ids] = await c.query('SELECT id FROM client_master FOR UPDATE');
        id = `CUS-${String(Math.max(0, ...ids.map(r => +r.id.replace(/\D/g, '') || 0)) + 1).padStart(4, '0')}`;
      } else {
        const [[cur]] = await c.query('SELECT rev, code FROM client_master WHERE id = ? FOR UPDATE', [id]);
        if (!cur) fail(404, 'This client no longer exists.');
        if (req.body.client.rev != null && +req.body.client.rev !== cur.rev) fail(409, 'Someone else changed this client meanwhile. Reload the page, then make your change again.', 'rev');
        rev = cur.rev + 1; oldCode = cur.code;
        if (oldCode !== m.code) {
          const like = `%"client":"${oldCode}"%`;
          const [[u]] = await c.query('SELECT (SELECT COUNT(*) FROM candidates WHERE deleted = 0 AND doc LIKE ?) + (SELECT COUNT(*) FROM batches WHERE deleted = 0 AND doc LIKE ?) n', [like, like]);
          if (+u.n) fail(409, `The short code can’t be changed any more: ${u.n} batches or candidates use “${oldCode}”.`, 'code');
        }
      }
      const doc = { ...m, id, rev, name: String(m.name).trim() };
      const v = clientRow(doc);
      if (isNew) await c.query('INSERT INTO client_master (id, code, name, status, spoc_name, spoc_email, spoc_phone, billing, doc, created_by, updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [...v, req.user.id, req.user.id]);
      else await c.query('UPDATE client_master SET code = ?, name = ?, status = ?, spoc_name = ?, spoc_email = ?, spoc_phone = ?, billing = ?, doc = ?, rev = ?, updated_by = ? WHERE id = ?', [...v.slice(1), rev, req.user.id, id]);
      const [[was]] = await c.query('SELECT pos, doc FROM clients WHERE rec_key = ? FOR UPDATE', [oldCode]);
      const short = mirrorDoc(doc, was && j(was.doc)), [[mx]] = await c.query('SELECT COALESCE(MAX(pos), -1) p FROM clients'), pos = was ? was.pos : mx.p + 1;
      await c.query('INSERT INTO clients (rec_key, pos, doc, deleted, updated_by) VALUES (?,?,?,0,?) ON DUPLICATE KEY UPDATE doc = VALUES(doc), deleted = 0, updated_by = VALUES(updated_by)', [doc.code, pos, JSON.stringify(short), req.user.id]);
      if (oldCode !== doc.code) { await c.query("UPDATE clients SET deleted = 1, doc = '{}' WHERE rec_key = ?", [oldCode]); await c.query('UPDATE app_users SET client_code = ? WHERE client_code = ?', [doc.code, oldCode]); }
      /* the client's sign-in account, in the same transaction: a username that is taken leaves nothing half saved. The password is never part of the client record */
      let login = null; if (req.body.login) try { login = await createLogin(c, req.body.login, { code: doc.code, name: doc.name, email: spocOf(doc).email }); } catch (e) { if (e.field) e.field = `login_${e.field}`; throw e; }
      if (!doc.agreement) await c.query('DELETE FROM client_files WHERE client_id = ?', [id]);
      return { client: doc, record: { k: doc.code, p: pos, d: short }, oldCode, login };
    });
    res.json({ ok: true, ...out });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: `“${m.code}” is already used by another client.`, field: 'code' });
    if (e.status) return res.status(e.status).json({ error: e.message, field: e.field });
    throw e;
  }
});

/* the signed agreement: { key, name, data } */
clientsRouter.put('/client-master/:id/agreement', needs('clients.manage'), async (req, res) => {
  const { key, name, data } = req.body || {}, ext = String(name || '').split('.').pop().toLowerCase(), type = FILE_OK[ext];
  if (!/^[\w-]{3,40}$/.test(key || '') || !data) return res.status(400).json({ error: 'Choose the agreement file.' });
  if (!type) return res.status(400).json({ error: 'Upload a PDF, DOC, DOCX, PNG or JPG file.' });
  const buf = Buffer.from(String(data).replace(/^data:[^,]*,/, ''), 'base64');
  if (!buf.length) return res.status(400).json({ error: 'The file is empty.' });
  if (buf.length > FILE_MAX) return res.status(413).json({ error: 'The agreement can be up to 10 MB.' });
  const [[m]] = await pool.query('SELECT id FROM client_master WHERE id = ?', [req.params.id]);
  if (!m) return res.status(404).json({ error: 'This client no longer exists.' });
  await pool.query('INSERT INTO client_files (file_key, client_id, file_name, mime_type, size_bytes, content, uploaded_by) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE file_name = VALUES(file_name)', [key, m.id, String(name).slice(0, 255), type, buf.length, buf, req.user.id]);
  await pool.query('DELETE FROM client_files WHERE client_id = ? AND file_key <> ?', [m.id, key]);
  res.json({ ok: true });
});
clientsRouter.get('/client-master/agreement/:key', async (req, res) => {
  if (/^client/.test(req.user.role_id)) return res.status(403).json({ error: 'Not available.' });
  const [[f]] = await pool.query('SELECT file_name, mime_type, content FROM client_files WHERE file_key = ?', [req.params.key]);
  if (!f) return res.status(404).json({ error: 'The agreement file is not stored. Upload it again.' });
  res.set({ 'Content-Type': f.mime_type || 'application/octet-stream', 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(f.file_name)}`, 'Cache-Control': 'private, no-store' });
  res.send(f.content);
});
