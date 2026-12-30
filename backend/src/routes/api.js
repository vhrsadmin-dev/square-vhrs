/* Read-only REST endpoints over the MySQL tables — for reports, MIS exports and other Voltech systems.
   Client portal accounts only ever see their own organisation. */
import { Router } from 'express';
import { pool } from '../db.js';
import { clientRecord, ownCases } from '../clientaccess.js';

export const apiRouter = Router();

const isClient = u => /^client/.test(u.role_id);
/* a Client User sees only the cases this person added, and no batches */
const limit = (u, w, a, col = 'rec_key') => { if (u.role_id === 'clientuser') { w.push(`${col} IN (SELECT cand_id FROM wf_candidates WHERE created_by = ? AND client_code = ?)`); a.push(u.id, u.client_code); } };
const page = q => {
  const size = Math.min(500, Math.max(1, Number(q.limit) || 100));
  return { size, offset: Math.max(0, (Number(q.page) || 1) - 1) * size };
};

/* GET /api/candidates?client=ZTX&status=In%20Progress&stage=Verification&batch=…&q=name&page=1&limit=100 */
apiRouter.get('/candidates', async (req, res) => {
  const w = ['deleted = 0'], a = [];
  const client = isClient(req.user) ? req.user.client_code : req.query.client;
  if (client) { w.push('client_code = ?'); a.push(client); }
  limit(req.user, w, a);
  for (const [p, col] of [['status', 'status'], ['stage', 'stage'], ['batch', 'batch_id']]) if (req.query[p]) { w.push(`${col} = ?`); a.push(req.query[p]); }
  if (req.query.q) { w.push('(name LIKE ? OR rec_key LIKE ? OR email LIKE ?)'); a.push(...Array(3).fill(`%${req.query.q}%`)); }
  const { size, offset } = page(req.query);
  const [[{ n }]] = await pool.query(`SELECT COUNT(*) n FROM candidates WHERE ${w.join(' AND ')}`, a);
  const [rows] = await pool.query(`SELECT rec_key id, name, client_code client, status, stage, batch_id batchId, package, email, mobile, updated_at updatedAt FROM candidates WHERE ${w.join(' AND ')} ORDER BY pos, rec_key LIMIT ? OFFSET ?`, [...a, size, offset]);
  res.json({ total: n, rows });
});

apiRouter.get('/candidates/:id', async (req, res) => {
  const [[r]] = await pool.query('SELECT doc, client_code FROM candidates WHERE rec_key = ? AND deleted = 0', [req.params.id]);
  if (!r || (isClient(req.user) && r.client_code !== req.user.client_code)) return res.status(404).json({ error: 'Candidate not found' });
  if (req.user.role_id === 'clientuser' && !(await ownCases(req.user, pool)).has(req.params.id)) return res.status(404).json({ error: 'Candidate not found' });
  res.json(isClient(req.user) ? clientRecord(JSON.parse(r.doc)) : JSON.parse(r.doc));
});

apiRouter.get('/batches', async (req, res) => {
  const w = ['deleted = 0'], a = [];
  const client = isClient(req.user) ? req.user.client_code : req.query.client;
  if (client) { w.push('client_code = ?'); a.push(client); }
  if (req.user.role_id === 'clientuser') return res.json({ total: 0, rows: [] });
  if (req.query.status) { w.push('status = ?'); a.push(req.query.status); }
  const [rows] = await pool.query(`SELECT rec_key id, client_code client, status, crt, updated_at updatedAt FROM batches WHERE ${w.join(' AND ')} ORDER BY pos`, a);
  res.json({ total: rows.length, rows });
});

apiRouter.get('/clients', async (req, res) => {
  const w = ['deleted = 0'], a = [];
  if (isClient(req.user)) { w.push('rec_key = ?'); a.push(req.user.client_code); }
  const [rows] = await pool.query(`SELECT rec_key code, name, status, gstin FROM clients WHERE ${w.join(' AND ')} ORDER BY pos`, a);
  res.json({ total: rows.length, rows });
});

/* GET /api/summary — candidate counts by client, stage and status */
apiRouter.get('/summary', async (req, res) => {
  const L = isClient(req.user) ? ['deleted = 0', 'client_code = ?'] : ['deleted = 0'], a = isClient(req.user) ? [req.user.client_code] : [];
  limit(req.user, L, a); const w = L.join(' AND ');
  const q = col => pool.query(`SELECT ${col} k, COUNT(*) n FROM candidates WHERE ${w} GROUP BY ${col} ORDER BY n DESC`, a).then(([r]) => r);
  const [byClient, byStage, byStatus] = await Promise.all([q('client_code'), q('stage'), q('status')]);
  res.json({ byClient, byStage, byStatus });
});
