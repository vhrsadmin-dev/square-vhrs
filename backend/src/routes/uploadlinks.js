/* Candidate document upload links (Document Collection → "Upload link").

   Staff (signed in):
     POST   /api/upload-links            { cand, batch, client, name, docs: [{ key, doc, checks }], days }  → { link, url }
                                         a new link replaces the candidate's earlier active link
     GET    /api/upload-links?cand=ID    links of a candidate, newest first, with their status
     POST   /api/upload-links/:id/sent   { to }  record that the link was emailed
     DELETE /api/upload-links/:id        revoke (the link stops working)
   Candidate (no sign-in, the link's token is the key):
     GET    /u/:token                                the upload page (plain HTML, works on a phone)
     GET    /api/public/upload/:token                what to upload and what is already uploaded
     POST   /api/public/upload/:token/files          { key, name, type, data }   one file (PDF or image, ≤ 10 MB)
     DELETE /api/public/upload/:token/files/:id      remove a file this link uploaded (until submitted)
     POST   /api/public/upload/:token/submit         "I have uploaded everything"

   Files go to the documents table under the candidate (cand_id) and the document (check_key "doc:<document>"), the same
   place Document Collection reads — so they show up there at once, mapped to the candidate and through it to the batch.
   Only a SHA-256 of the token is stored. Links expire (1–30 days, default 7) and can be revoked. */
import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { filesChanged, event } from '../workflow.js';
import { seal, open } from '../zoho.js';

export const uploadLinksRouter = Router();      // behind requireAuth
export const uploadPublicRouter = Router();     // no sign-in

const MAX = 10 * 1024 * 1024, MAX_FILES = 100;
const OK_TYPES = /^(image\/(png|jpe?g|webp|bmp|tiff?)|application\/pdf)$/;
const KEY_RE = /^doc:[a-z0-9-]{1,55}$/;
const sha = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const TOKEN_RE = /^[A-Za-z0-9_-]{40,64}$/;

/* tables are created on first use as well, so an existing install needs no manual step */
let ready = null;
export function ensureUploadTables() {
  if (!ready) ready = (async () => {
    await pool.query(`CREATE TABLE IF NOT EXISTS upload_links (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT, token_hash CHAR(64) NOT NULL, cand_id VARCHAR(40) NOT NULL, cand_name VARCHAR(255) NOT NULL DEFAULT '',
      client_code VARCHAR(40) NULL, client_name VARCHAR(255) NULL, batch_id VARCHAR(40) NULL, docs JSON NOT NULL,
      created_by INT UNSIGNED NULL, created_by_name VARCHAR(255) NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at DATETIME NOT NULL,
      revoked_at DATETIME NULL, sent_to VARCHAR(320) NULL, sent_at DATETIME NULL, opened_at DATETIME NULL, last_upload_at DATETIME NULL,
      upload_count INT UNSIGNED NOT NULL DEFAULT 0, submitted_at DATETIME NULL,
      PRIMARY KEY (id), UNIQUE KEY uq_ul_token (token_hash), KEY ix_ul_cand (cand_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    await pool.query(`CREATE TABLE IF NOT EXISTS upload_link_files (
      link_id INT UNSIGNED NOT NULL, doc_id INT UNSIGNED NOT NULL, PRIMARY KEY (link_id, doc_id), KEY ix_ulf_doc (doc_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    /* the address, encrypted, so the same link can be sent again by a person or by the daily reminder */
    const [have] = await pool.query('SHOW COLUMNS FROM upload_links'), names = new Set(have.map(r => r.Field));
    for (const [n, d] of [['url_enc', 'TEXT NULL'], ['reminders', 'INT UNSIGNED NOT NULL DEFAULT 0'], ['reminded_at', 'DATETIME NULL'], ['remind_error', 'VARCHAR(500) NULL']]) if (!names.has(n)) await pool.query(`ALTER TABLE upload_links ADD COLUMN ${n} ${d}`);
  })().catch(e => { ready = null; throw e; });
  return ready;
}
const utc = v => (v ? new Date(String(v).replace(' ', 'T') + (String(v).endsWith('Z') ? '' : 'Z')) : null);
function linkStatus(l, needed, got) {
  if (l.revoked_at) return 'Revoked';
  if (utc(l.expires_at) < new Date()) return 'Expired';
  if (l.submitted_at) return 'Submitted';
  if (needed && got >= needed) return 'All uploaded';
  if (l.upload_count) return 'Partly uploaded';
  if (l.opened_at) return 'Opened';
  if (l.sent_at) return 'Sent';
  return 'Created';
}
const parseDocs = d => { try { return Array.isArray(d) ? d : JSON.parse(d || '[]'); } catch { return []; } };
const baseUrl = req => (process.env.PUBLIC_URL || process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

async function uploadedKeys(candId, keys) {
  if (!keys.length) return new Map();
  const [rows] = await pool.query('SELECT check_key k, COUNT(*) n FROM documents WHERE cand_id = ? AND check_key IN (?) GROUP BY check_key', [candId, keys]);
  return new Map(rows.map(r => [r.k, +r.n]));
}
export const linkUrl = l => { try { return l && l.url_enc ? open(l.url_enc) : ''; } catch { return ''; } };
export async function latestLink(cand) { await ensureUploadTables(); const [[l]] = await pool.query('SELECT * FROM upload_links WHERE cand_id = ? ORDER BY id DESC LIMIT 1', [cand]); return l || null; }
export async function publicLinkView(l) {
  const docs = parseDocs(l.docs), have = await uploadedKeys(l.cand_id, docs.map(d => d.key));
  return { id: l.id, status: linkStatus(l, docs.length, docs.filter(d => have.get(d.key)).length), createdAt: utc(l.created_at), expiresAt: utc(l.expires_at), sentTo: l.sent_to, sentAt: utc(l.sent_at),
    openedAt: utc(l.opened_at), lastUploadAt: utc(l.last_upload_at), uploads: l.upload_count, submittedAt: utc(l.submitted_at), revokedAt: utc(l.revoked_at),
    needed: docs.length, done: docs.filter(d => have.get(d.key)).length, batch: l.batch_id, by: l.created_by_name, reminders: l.reminders || 0, remindedAt: utc(l.reminded_at), remindError: l.remind_error || '', canResend: !!l.url_enc };
}

/* ---------------------------------------------------------------- staff */
uploadLinksRouter.use('/upload-links', async (req, res, next) => {
  if (/^client/.test(req.user.role_id)) return res.status(403).json({ error: 'Upload links are created by Voltech staff.' });
  try { await ensureUploadTables(); next(); } catch (e) { next(e); }
});
uploadLinksRouter.post('/upload-links', async (req, res) => {
  const b = req.body || {};
  const cand = String(b.cand || '').trim().slice(0, 40);
  if (!cand) return res.status(400).json({ error: 'Choose the candidate.' });
  const docs = (Array.isArray(b.docs) ? b.docs : []).map(d => ({ key: String(d.key || ''), doc: String(d.doc || '').slice(0, 120), checks: (Array.isArray(d.checks) ? d.checks : []).map(x => String(x).slice(0, 80)).slice(0, 10) }))
    .filter(d => KEY_RE.test(d.key) && d.doc);
  if (!docs.length) return res.status(400).json({ error: 'This candidate has no documents to collect.' });
  if (docs.length > 40) return res.status(400).json({ error: 'Too many documents for one link.' });
  res.json(await createLink(req, { ...b, cand, docs }));
});
/** a new link for a candidate; it replaces the active one → { link, url } */
export async function createLink(req, b) {
  await ensureUploadTables();
  const { cand, docs } = b, days = Math.min(30, Math.max(1, parseInt(b.days, 10) || 7));
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query('UPDATE upload_links SET revoked_at = UTC_TIMESTAMP() WHERE cand_id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()', [cand]);
  const [r] = await pool.query(`INSERT INTO upload_links (token_hash, cand_id, cand_name, client_code, client_name, batch_id, docs, created_by, created_by_name, url_enc, created_at, expires_at)
    VALUES (?,?,?,?,?,?,?,?,?,?, UTC_TIMESTAMP(), UTC_TIMESTAMP() + INTERVAL ? DAY)`,
    [sha(token), cand, String(b.name || '').slice(0, 255), String(b.client || '').slice(0, 40) || null, String(b.clientName || '').slice(0, 255) || null, String(b.batch || '').slice(0, 40) || null,
      JSON.stringify(docs), req.user.id, req.user.name || null, seal(`${baseUrl(req)}/u/${token}`), days]);
  const [[l]] = await pool.query('SELECT * FROM upload_links WHERE id = ?', [r.insertId]);
  return { link: await publicLinkView(l), url: `${baseUrl(req)}/u/${token}`, id: l.id };
}
uploadLinksRouter.get('/upload-links', async (req, res) => {
  const cand = String(req.query.cand || '').trim();
  /* ?cands=A,B,C → the latest link of each (Document Collection list) */
  if (!cand && req.query.cands) {
    const ids = String(req.query.cands).split(',').map(s => s.trim().slice(0, 40)).filter(Boolean).slice(0, 500);
    if (!ids.length) return res.json({ rows: [] });
    const [rows] = await pool.query('SELECT l.* FROM upload_links l JOIN (SELECT cand_id, MAX(id) id FROM upload_links WHERE cand_id IN (?) GROUP BY cand_id) x ON x.id = l.id', [ids]);
    return res.json({ rows: await Promise.all(rows.map(async l => ({ cand: l.cand_id, ...(await publicLinkView(l)) }))) });
  }
  if (!cand) return res.status(400).json({ error: 'cand is required' });
  const [rows] = await pool.query('SELECT * FROM upload_links WHERE cand_id = ? ORDER BY id DESC LIMIT 20', [cand]);
  res.json({ rows: await Promise.all(rows.map(publicLinkView)) });
});
uploadLinksRouter.post('/upload-links/:id/sent', async (req, res) => {
  const to = String(req.body?.to || '').slice(0, 320);
  await pool.query('UPDATE upload_links SET sent_to = ?, sent_at = UTC_TIMESTAMP() WHERE id = ?', [to || null, +req.params.id]);
  res.json({ ok: true });
});
uploadLinksRouter.delete('/upload-links/:id', async (req, res) => {
  await pool.query('UPDATE upload_links SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP()) WHERE id = ?', [+req.params.id]);
  res.json({ ok: true });
});

/* ---------------------------------------------------------------- candidate (public) */
/* small in-memory limiter: per link and per address */
const hits = new Map();
function limited(key, max, ms) {
  const now = Date.now(), h = (hits.get(key) || []).filter(t => now - t < ms); h.push(now); hits.set(key, h);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(t => now - t < ms)) hits.delete(k);
  return h.length > max;
}
async function linkOf(req, res) {
  const t = String(req.params.token || '');
  if (!TOKEN_RE.test(t)) { res.status(404).json({ error: 'This link is not valid.' }); return null; }
  if (limited(`ip:${req.ip}`, 300, 10 * 60e3)) { res.status(429).json({ error: 'Too many requests — wait a few minutes and try again.' }); return null; }
  await ensureUploadTables();
  const [[l]] = await pool.query('SELECT * FROM upload_links WHERE token_hash = ?', [sha(t)]);
  if (!l) { res.status(404).json({ error: 'This link is not valid. Ask Voltech for a new one.' }); return null; }
  if (l.revoked_at) { res.status(410).json({ error: 'This link was replaced or cancelled. Use the latest link Voltech sent you.', code: 'revoked' }); return null; }
  if (utc(l.expires_at) < new Date()) { res.status(410).json({ error: 'This link has expired. Ask Voltech for a new one.', code: 'expired' }); return null; }
  return l;
}
uploadPublicRouter.get('/public/upload/:token', async (req, res) => {
  const l = await linkOf(req, res); if (!l) return;
  if (!l.opened_at) await pool.query('UPDATE upload_links SET opened_at = UTC_TIMESTAMP() WHERE id = ?', [l.id]);
  const docs = parseDocs(l.docs);
  const [files] = docs.length ? await pool.query(`SELECT d.id, d.check_key k, d.file_name name, d.size_bytes size, d.uploaded_at at, (f.link_id IS NOT NULL) mine
    FROM documents d LEFT JOIN upload_link_files f ON f.doc_id = d.id AND f.link_id = ? WHERE d.cand_id = ? AND d.check_key IN (?) ORDER BY d.id`, [l.id, l.cand_id, docs.map(d => d.key)]) : [[]];
  res.set('Cache-Control', 'no-store');
  res.json({
    name: String(l.cand_name || '').split(' ')[0] || 'there', client: l.client_name || '', expiresAt: utc(l.expires_at), submittedAt: utc(l.submitted_at),
    docs: docs.map(d => ({ key: d.key, doc: d.doc, checks: d.checks, files: files.filter(f => f.k === d.key).map(f => ({ id: f.id, name: f.name, size: f.size, at: utc(f.at), mine: !!f.mine })) })),
  });
});
uploadPublicRouter.post('/public/upload/:token/files', async (req, res) => {
  const l = await linkOf(req, res); if (!l) return;
  const [[wf]] = await pool.query('SELECT stage FROM wf_candidates WHERE cand_id = ?', [l.cand_id]);
  if (wf && !['crt', 'tl', 'docs'].includes(wf.stage)) return res.status(410).json({ error: 'Your documents are complete and being verified. Contact Voltech if something must be changed.' });
  if (limited(`link:${l.id}`, 60, 10 * 60e3)) return res.status(429).json({ error: 'Too many uploads in a short time — wait a few minutes.' });
  const { key, name, type, data } = req.body || {};
  const doc = parseDocs(l.docs).find(d => d.key === key);
  if (!doc) return res.status(400).json({ error: 'Choose which document this file is.' });
  if (!OK_TYPES.test(type || '')) return res.status(400).json({ error: 'Upload a PDF or a photo (JPG, PNG, WEBP).' });
  const buf = Buffer.from(String(data || '').replace(/^data:[^,]*,/, ''), 'base64');
  if (!buf.length) return res.status(400).json({ error: 'The file is empty.' });
  if (buf.length > MAX) return res.status(413).json({ error: 'Files can be up to 10 MB.' });
  /* the file must really be a PDF or an image (magic bytes), whatever its name says */
  const sig = buf.subarray(0, 12).toString('hex');
  const real = /^25504446/.test(sig) ? 'pdf' : /^ffd8ff/.test(sig) ? 'jpg' : /^89504e47/.test(sig) ? 'png' : /^52494646.{8}57454250/.test(sig) ? 'webp' : /^424d/.test(sig) ? 'bmp' : /^(49492a00|4d4d002a)/.test(sig) ? 'tif' : '';
  if (!real) return res.status(400).json({ error: 'This file isn’t a readable PDF or image.' });
  const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM upload_link_files WHERE link_id = ?', [l.id]);
  if (n >= MAX_FILES) return res.status(400).json({ error: 'This link has reached its upload limit. Contact Voltech.' });
  const safe = String(name || `document.${real}`).replace(/[\\/\r\n\0]/g, '_').slice(0, 200);
  const [r] = await pool.query('INSERT INTO documents (cand_id, check_key, file_name, mime_type, size_bytes, content, uploaded_by) VALUES (?,?,?,?,?,?,NULL)', [l.cand_id, key, safe, type, buf.length, buf]);
  await filesChanged(l.cand_id, key, null, 'Document uploaded', safe);
  await pool.query('INSERT INTO upload_link_files (link_id, doc_id) VALUES (?,?)', [l.id, r.insertId]);
  await pool.query('UPDATE upload_links SET upload_count = upload_count + 1, last_upload_at = UTC_TIMESTAMP(), submitted_at = NULL WHERE id = ?', [l.id]);
  res.json({ file: { id: r.insertId, name: safe, size: buf.length, at: new Date(), mine: true } });
});
uploadPublicRouter.delete('/public/upload/:token/files/:id', async (req, res) => {
  const l = await linkOf(req, res); if (!l) return;
  const [[f]] = await pool.query('SELECT doc_id FROM upload_link_files WHERE link_id = ? AND doc_id = ?', [l.id, +req.params.id]);
  if (!f) return res.status(404).json({ error: 'You can only remove files you uploaded with this link.' });
  const [[gone]] = await pool.query('SELECT check_key, file_name FROM documents WHERE id = ?', [f.doc_id]);
  await pool.query('DELETE FROM documents WHERE id = ? AND cand_id = ?', [f.doc_id, l.cand_id]);
  if (gone) await filesChanged(l.cand_id, gone.check_key, null, 'Document removed', gone.file_name);
  await pool.query('DELETE FROM upload_link_files WHERE link_id = ? AND doc_id = ?', [l.id, f.doc_id]);
  await pool.query('UPDATE upload_links SET upload_count = GREATEST(upload_count - 1, 0) WHERE id = ?', [l.id]);
  res.json({ ok: true });
});
uploadPublicRouter.post('/public/upload/:token/submit', async (req, res) => {
  const l = await linkOf(req, res); if (!l) return;
  const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM upload_link_files WHERE link_id = ?', [l.id]);
  if (!n) return res.status(400).json({ error: 'Upload at least one document first.' });
  await pool.query('UPDATE upload_links SET submitted_at = UTC_TIMESTAMP() WHERE id = ?', [l.id]);
  const [[w]] = await pool.query('SELECT * FROM wf_candidates WHERE cand_id = ?', [l.cand_id]);
  if (w) await event(pool, { cand: l.cand_id, action: 'Documents submitted by the candidate', note: w.name, target: w.stage === 'docs' ? w.assigned_to : null, act: '-', by: 'Candidate (upload link)' });
  res.json({ ok: true });
});

/* ---------------------------------------------------------------- the page */
export const uploadPage = (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.type('html').send(PAGE);
};
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Upload your documents · Voltech BGV</title>
<style>
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f4f6fb;color:#0f172a}
.w{max-width:720px;margin:0 auto;padding:20px 16px 60px}.hd{background:#0f1f4b;color:#fff;border-radius:16px;padding:22px 22px 20px;margin-bottom:18px}
.hd small{color:#f59e0b;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:11px}.hd h1{margin:6px 0 4px;font-size:22px}.hd p{margin:0;color:#cbd5e1;font-size:14px}
.bar{height:8px;background:#e2e8f0;border-radius:99px;overflow:hidden;margin:6px 0 2px}.bar i{display:block;height:100%;background:#16a34a;width:0;transition:width .3s}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:16px;margin-bottom:12px}.row{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap}
.doc b{font-size:15px}.doc .for{color:#64748b;font-size:12.5px;margin-top:2px}.st{font-size:12px;font-weight:700;padding:3px 10px;border-radius:99px;white-space:nowrap}
.st.ok{background:#dcfce7;color:#166534}.st.wait{background:#fef3c7;color:#92400e}
.btn{display:inline-flex;align-items:center;gap:6px;border:1px solid #cbd5e1;background:#fff;border-radius:10px;padding:9px 14px;font:inherit;font-weight:600;cursor:pointer;color:#0f172a}
.btn.p{background:#f97316;border-color:#f97316;color:#fff}.btn:disabled{opacity:.55;cursor:not-allowed}.btn:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
.files{margin-top:10px;display:flex;flex-direction:column;gap:6px}.f{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:7px 10px;font-size:13.5px}
.f span{overflow-wrap:anywhere}.x{border:0;background:none;color:#b91c1c;cursor:pointer;font:inherit;font-size:13px;font-weight:600;padding:4px}
.msg{padding:12px 14px;border-radius:12px;margin-bottom:14px;font-size:14px}.msg.bad{background:#fee2e2;color:#991b1b}.msg.ok{background:#dcfce7;color:#14532d}.msg.info{background:#e0f2fe;color:#075985}
.ft{color:#64748b;font-size:12.5px;margin-top:18px;text-align:center}.prog{font-size:12.5px;color:#475569;margin-top:6px}
input[type=file]{position:absolute;width:1px;height:1px;opacity:0}
</style></head><body><main class="w" id="app" aria-live="polite"><div class="card">Loading…</div></main>
<script>
(function(){
  var token = location.pathname.split('/').filter(Boolean).pop(), api = '/api/public/upload/' + encodeURIComponent(token), S = null, busy = {};
  var $ = function(s){ return document.querySelector(s); };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function size(n){ return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function call(path, opt){ opt = opt || {}; return fetch(api + (path || ''), { method: opt.method || 'GET', headers: opt.body ? { 'Content-Type': 'application/json' } : {}, body: opt.body ? JSON.stringify(opt.body) : undefined })
    .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.'); return j; }); }); }
  var note = '';
  function paint(){
    if (!S) return;
    var done = S.docs.filter(function(d){ return d.files.length; }).length, all = S.docs.length, exp = new Date(S.expiresAt);
    $('#app').innerHTML = '<header class="hd"><small>Background verification</small><h1>Hi ' + esc(S.name) + ', please upload your documents</h1><p>' + (S.client ? 'For your verification with ' + esc(S.client) + '. ' : '') + 'PDF or a clear photo, up to 10 MB each. This link works until ' + exp.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + '.</p></header>'
      + (note ? note : '')
      + '<div class="card"><div class="row"><b>' + done + ' of ' + all + ' documents uploaded</b>' + (S.submittedAt ? '<span class="st ok">Submitted</span>' : '') + '</div><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + all + '" aria-valuenow="' + done + '"><i style="width:' + (all ? Math.round(done / all * 100) : 0) + '%"></i></div></div>'
      + S.docs.map(function(d, i){
          return '<section class="card doc"><div class="row"><div><b>' + (i + 1) + '. ' + esc(d.doc) + '</b>' + (d.checks && d.checks.length ? '<div class="for">For: ' + esc(d.checks.join(', ')) + '</div>' : '') + '</div>'
            + '<span class="st ' + (d.files.length ? 'ok">Uploaded' : 'wait">Needed') + '</span></div>'
            + '<div class="files">' + d.files.map(function(f){ return '<div class="f"><span>' + esc(f.name) + ' · ' + size(f.size) + '</span>' + (f.mine && !S.submittedAt ? '<button class="x" data-del="' + f.id + '" aria-label="Remove ' + esc(f.name) + '">Remove</button>' : '') + '</div>'; }).join('') + '</div>'
            + '<div style="margin-top:10px"><label class="btn' + (d.files.length ? '' : ' p') + '"' + (busy[d.key] ? ' aria-disabled="true"' : '') + '>' + (busy[d.key] ? 'Uploading…' : d.files.length ? 'Add another file' : 'Upload') + '<input type="file" accept="application/pdf,image/*" capture="environment" data-key="' + esc(d.key) + '" multiple ' + (busy[d.key] ? 'disabled' : '') + '></label>'
            + (busy[d.key] ? '<div class="prog">' + esc(busy[d.key]) + '</div>' : '') + '</div></section>';
        }).join('')
      + '<div class="card"><div class="row"><span>' + (done < all ? 'Upload what you have now — you can come back with this link for the rest.' : 'Everything is uploaded. Press Submit so Voltech knows you are done.') + '</span><button class="btn p" id="submit" ' + (!S.docs.some(function(d){ return d.files.some(function(f){ return f.mine; }); }) ? 'disabled' : '') + '>' + (S.submittedAt ? 'Submitted · send again' : 'Submit') + '</button></div></div>'
      + '<p class="ft">Your files go only to Voltech HR Services for your background verification. Don’t share this link.</p>';
  }
  function fail(e){ $('#app').innerHTML = '<div class="msg bad" role="alert">' + esc(e.message) + '</div>'; }
  function load(){ return call('').then(function(j){ S = j; paint(); }); }
  function readFile(f){ return new Promise(function(ok, no){ var r = new FileReader(); r.onload = function(){ ok(r.result); }; r.onerror = function(){ no(new Error('Could not read ' + f.name)); }; r.readAsDataURL(f); }); }
  document.addEventListener('change', function(e){
    var el = e.target; if (!el.dataset || !el.dataset.key) return;
    var key = el.dataset.key, files = Array.prototype.slice.call(el.files || []); el.value = '';
    var okF = files.filter(function(f){ if (f.size > 10485760) { note = '<div class="msg bad" role="alert">' + esc(f.name) + ' is larger than 10 MB.</div>'; return false; } if (!/^(image\\/|application\\/pdf)/.test(f.type)) { note = '<div class="msg bad" role="alert">' + esc(f.name) + ' isn’t a PDF or a photo.</div>'; return false; } return true; });
    if (!okF.length) { paint(); return; }
    var i = 0;
    (function next(){
      if (i >= okF.length) { busy[key] = ''; note = '<div class="msg ok" role="status">Uploaded. Thank you!</div>'; return load(); }
      var f = okF[i++]; busy[key] = 'Uploading ' + f.name + ' (' + i + ' of ' + okF.length + ')…'; paint();
      readFile(f).then(function(data){ return call('/files', { method: 'POST', body: { key: key, name: f.name, type: f.type, data: data } }); })
        .then(next, function(err){ busy[key] = ''; note = '<div class="msg bad" role="alert">' + esc(f.name) + ': ' + esc(err.message) + '</div>'; load(); });
    })();
  });
  document.addEventListener('click', function(e){
    var d = e.target.closest && e.target.closest('[data-del]');
    if (d) { if (!confirm('Remove this file?')) return; call('/files/' + d.dataset.del, { method: 'DELETE' }).then(function(){ note = ''; return load(); }, function(err){ note = '<div class="msg bad">' + esc(err.message) + '</div>'; paint(); }); return; }
    if (e.target.id === 'submit') { e.target.disabled = true; call('/submit', { method: 'POST' }).then(function(){ note = '<div class="msg ok" role="status">Thank you — Voltech has been told your documents are uploaded.</div>'; return load(); }, function(err){ note = '<div class="msg bad">' + esc(err.message) + '</div>'; paint(); }); }
  });
  load().catch(fail);
})();
</script></body></html>`;
