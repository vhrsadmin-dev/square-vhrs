/* Data Entry documents: upload, list, download, save OCR result, delete. Files are stored in MySQL (documents table). */
import { Router } from 'express';
import { pool } from '../db.js';
import { accessFor } from '../rbac.js';
import { fileGuard, filesChanged } from '../workflow.js';
import { UNSORTED, unpack, store } from '../docfiles.js';

export const documentsRouter = Router();
const MAX = 10 * 1024 * 1024;
const OK_TYPES = /^(image\/(png|jpe?g|webp|bmp|tiff?)|application\/pdf)$/;
const meta = 'id, cand_id candId, check_key checkKey, file_name name, mime_type type, size_bytes size, ocr_conf ocrConf, ocr_fields ocrFields, uploaded_at uploadedAt, (ocr_text IS NOT NULL) ocrDone';

documentsRouter.get('/documents', async (req, res) => {
  const { cand, check } = req.query;
  if (!cand) return res.status(400).json({ error: 'cand is required' });
  const [rows] = await pool.query(`SELECT ${meta} FROM documents WHERE cand_id = ? ${check ? 'AND check_key = ?' : ''} ORDER BY id DESC`, check ? [cand, check] : [cand]);
  /* files the candidate uploaded through an upload link */
  let byLink = new Set();
  if (rows.length) try { const [l] = await pool.query('SELECT doc_id FROM upload_link_files WHERE doc_id IN (?)', [rows.map(r => r.id)]); byLink = new Set(l.map(x => x.doc_id)); } catch { /* table not created yet */ }
  res.json({ rows: rows.map(r => ({ ...r, ocrDone: !!r.ocrDone, byCandidate: byLink.has(r.id), ocrFields: typeof r.ocrFields === 'string' ? JSON.parse(r.ocrFields) : r.ocrFields })) });
});

/* how many files each candidate has per document (Document Collection progress for a whole batch) */
documentsRouter.get('/documents-summary', async (req, res) => {
  const cands = String(req.query.cands || '').split(',').map(s => s.trim().slice(0, 40)).filter(Boolean).slice(0, 500);
  if (!cands.length) return res.json({ rows: [] });
  const [rows] = await pool.query("SELECT cand_id candId, check_key checkKey, COUNT(*) n FROM documents WHERE cand_id IN (?) AND check_key LIKE 'doc:%' GROUP BY cand_id, check_key", [cands]);
  res.json({ rows: rows.map(r => ({ ...r, n: +r.n })) });
});

/* candidates in the workflow: only the person they are with may add or remove files (src/workflow.js) */
const guard = async (req, cand) => fileGuard(String(cand), req.user, new Set((req.access || (req.access = await accessFor(req.user))).actions));

documentsRouter.post('/documents', async (req, res) => {
  const { cand, check, name, type, data } = req.body || {};
  if (!cand || !check || !name || !data) return res.status(400).json({ error: 'Choose a file to upload.' });
  /* everything of a case together: PDFs, photos or a ZIP, sorted afterwards */
  if (check === UNSORTED) {
    const no = await guard(req, cand); if (no) return res.status(403).json({ error: no });
    try {
      const { files, skipped } = unpack(name, Buffer.from(String(data).replace(/^data:[^,]*,/, ''), 'base64')), ids = await store(pool, String(cand).slice(0, 40), UNSORTED, files, req.user.id);
      await filesChanged(String(cand).slice(0, 40), UNSORTED, req.user, 'Document uploaded', files.length > 1 ? `${files.length} files from ${String(name).slice(0, 120)}` : files[0].name);
      return res.json({ files: ids.length, skipped });
    } catch (e) { if (!e.status) throw e; return res.status(e.status).json({ error: e.message }); }
  }
  if (!OK_TYPES.test(type || '')) return res.status(400).json({ error: 'Upload an image (JPG, PNG, WEBP, TIFF) or a PDF.' });
  if (/^CHK-/.test(check)) return res.status(400).json({ error: 'Add evidence on the check itself.' });
  if (/^(doc:|applicant$)/.test(check)) { const no = await guard(req, cand); if (no) return res.status(403).json({ error: no }); }
  const buf = Buffer.from(String(data).replace(/^data:[^,]*,/, ''), 'base64');
  if (!buf.length) return res.status(400).json({ error: 'The file is empty.' });
  if (buf.length > MAX) return res.status(413).json({ error: 'Files can be up to 10 MB.' });
  const [r] = await pool.query('INSERT INTO documents (cand_id, check_key, file_name, mime_type, size_bytes, content, uploaded_by) VALUES (?,?,?,?,?,?,?)',
    [String(cand).slice(0, 40), String(check).slice(0, 60), String(name).slice(0, 255), type, buf.length, buf, req.user.id]);
  const [[row]] = await pool.query(`SELECT ${meta} FROM documents WHERE id = ?`, [r.insertId]);
  await filesChanged(String(cand).slice(0, 40), String(check), req.user, 'Document uploaded', String(name).slice(0, 255));
  res.json({ doc: { ...row, ocrDone: false } });
});

documentsRouter.get('/documents/:id/file', async (req, res) => {
  const [[d]] = await pool.query('SELECT file_name, mime_type, content FROM documents WHERE id = ?', [req.params.id]);
  if (!d) return res.status(404).json({ error: 'Document not found' });
  res.set('Content-Type', d.mime_type);
  res.set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(d.file_name)}`);
  res.set('Cache-Control', 'private, max-age=300');
  res.send(d.content);
});

documentsRouter.put('/documents/:id/ocr', async (req, res) => {
  const { text, conf, fields } = req.body || {};
  await pool.query('UPDATE documents SET ocr_text = ?, ocr_conf = ?, ocr_fields = ? WHERE id = ?',
    [String(text || '').slice(0, 1_000_000), Number.isFinite(+conf) ? +conf : null, fields ? JSON.stringify(fields) : null, req.params.id]);
  res.json({ ok: true });
});

documentsRouter.get('/documents/:id/ocr', async (req, res) => {
  const [[d]] = await pool.query('SELECT ocr_text text, ocr_conf conf FROM documents WHERE id = ?', [req.params.id]);
  if (!d) return res.status(404).json({ error: 'Document not found' });
  res.json(d);
});

documentsRouter.delete('/documents/:id', async (req, res) => {
  const [[d]] = await pool.query('SELECT cand_id, check_key, file_name FROM documents WHERE id = ?', [req.params.id]);
  if (!d) return res.json({ ok: true });
  if (/^CHK-/.test(d.check_key)) return res.status(403).json({ error: 'Evidence is removed on the check itself.' });
  if (/^(doc:|applicant$)/.test(d.check_key)) { const no = await guard(req, d.cand_id); if (no) return res.status(403).json({ error: no }); }
  await pool.query('DELETE FROM documents WHERE id = ?', [req.params.id]);
  await filesChanged(d.cand_id, d.check_key, req.user, 'Document removed', d.file_name);
  res.json({ ok: true });
});

documentsRouter.put('/documents/:id/ocr/fields', async (req, res) => {
  await pool.query('UPDATE documents SET ocr_fields = ? WHERE id = ?', [JSON.stringify(req.body?.fields || {}), req.params.id]);
  res.json({ ok: true });
});
