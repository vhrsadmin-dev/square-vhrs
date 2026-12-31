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
     POST   /api/public/upload/:token/files          { key, name, data }   one PDF or image (≤ 10 MB) or a ZIP (≤ 40 MB).
                                                     key "doc:unsorted": everything together, Data Entry sorts it
     DELETE /api/public/upload/:token/files/:id      remove a file this link uploaded (until submitted)
     POST   /api/public/upload/:token/submit         "I have uploaded everything"

   Files go to the documents table under the candidate (cand_id) and the document (check_key "doc:<document>"), the same
   place Document Collection reads — so they show up there at once, mapped to the candidate and through it to the batch.
   Only a SHA-256 of the token is stored. Links expire (1–30 days, default 7) and can be revoked. */
import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { filesChanged, event, fail } from '../workflow.js';
import { UNSORTED, unpack, store } from '../docfiles.js';
import { docState } from '../docrules.js';
import { seal, open } from '../zoho.js';
import { isInvite } from '../invites.js';
import { INVITE_PAGE } from '../invitepage.js';

export const uploadLinksRouter = Router();      // behind requireAuth
export const uploadPublicRouter = Router();     // no sign-in

const MAX_FILES = 100;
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
  const [[w]] = await pool.query('SELECT docs_done_at FROM wf_candidates WHERE cand_id = ?', [l.cand_id]);
  return { id: l.id, status: linkStatus(l, docs.length, w && w.docs_done_at ? docs.length : docs.filter(d => have.get(d.key)).length), createdAt: utc(l.created_at), expiresAt: utc(l.expires_at), sentTo: l.sent_to, sentAt: utc(l.sent_at),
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
export async function linkOf(req, res) {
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
/* what this candidate is asked for now: the case's own list (documents can be added or set to “not needed” after the link was sent) */
export async function wanted(l) {
  const [rows] = await pool.query("SELECT doc_key, doc_name, checks, status, rule, grp FROM wf_documents WHERE cand_id = ? AND status <> 'Not needed' ORDER BY rule = 'opt', rule = 'any', doc_name", [l.cand_id]);
  if (!rows.length) return { docs: parseDocs(l.docs).map(d => ({ ...d, rule: 'must' })), state: null };
  return { docs: rows.map(d => ({ key: d.doc_key, doc: d.doc_name, checks: String(d.checks || '').split(', ').filter(Boolean), rule: d.rule, asked: d.status === 'Requested' })), state: docState(rows) };
}
/* until the case is with the verification teams; later only when a document is still open */
export async function closed(l) {
  const [[w]] = await pool.query('SELECT stage FROM wf_candidates WHERE cand_id = ?', [l.cand_id]); if (!w || ['crt', 'tl', 'docs', 'collected', 'entry'].includes(w.stage)) return false;
  if (w.stage !== 'verify') return true; const [[n]] = await pool.query("SELECT COUNT(*) n FROM wf_documents WHERE cand_id = ? AND (status = 'Requested' OR (rule = 'must' AND status = 'Pending'))", [l.cand_id]); return !+n.n;
}
uploadPublicRouter.get('/public/upload/:token', async (req, res) => {
  const l = await linkOf(req, res); if (!l) return;
  if (!l.opened_at) await pool.query('UPDATE upload_links SET opened_at = UTC_TIMESTAMP() WHERE id = ?', [l.id]);
  const { docs, state } = await wanted(l), keys = [...docs.map(d => d.key), UNSORTED];
  const [files] = await pool.query(`SELECT d.id, d.check_key k, d.file_name name, d.size_bytes size, d.uploaded_at at, (f.link_id IS NOT NULL) mine
    FROM documents d LEFT JOIN upload_link_files f ON f.doc_id = d.id AND f.link_id = ? WHERE d.cand_id = ? AND d.check_key IN (?) ORDER BY d.id`, [l.id, l.cand_id, keys]), show = k => files.filter(f => f.k === k).map(f => ({ id: f.id, name: f.name, size: f.size, at: utc(f.at), mine: !!f.mine }));
  res.set('Cache-Control', 'no-store');
  res.json({
    name: String(l.cand_name || '').split(' ')[0] || 'there', client: l.client_name || '', expiresAt: utc(l.expires_at), submittedAt: utc(l.submitted_at),
    missing: state ? state.miss : [], together: show(UNSORTED), docs: docs.map(d => ({ key: d.key, doc: d.doc, checks: d.checks, rule: d.rule, asked: !!d.asked, files: show(d.key) })),
  });
});
uploadPublicRouter.post('/public/upload/:token/files', async (req, res) => {
  const l = await linkOf(req, res); if (!l) return;
  if (await closed(l)) return res.status(410).json({ error: 'Your documents are complete and being verified. Contact Voltech if something must be changed.' });
  if (limited(`link:${l.id}`, 60, 10 * 60e3)) return res.status(429).json({ error: 'Too many uploads in a short time — wait a few minutes.' });
  const { key, name, data } = req.body || {};
  if (key !== UNSORTED && !(await wanted(l)).docs.some(d => d.key === key)) return res.status(400).json({ error: 'Choose which document this file is.' });
  try {
    const { files, skipped } = unpack(name, Buffer.from(String(data || '').replace(/^data:[^,]*,/, ''), 'base64'));
    const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM upload_link_files WHERE link_id = ?', [l.id]);
    if (n + files.length > MAX_FILES) fail(400, 'This link has reached its upload limit. Contact Voltech.');
    const ids = await store(pool, l.cand_id, key, files, null);
    await pool.query('INSERT INTO upload_link_files (link_id, doc_id) VALUES ?', [ids.map(id => [l.id, id])]);
    await pool.query('UPDATE upload_links SET upload_count = upload_count + ?, last_upload_at = UTC_TIMESTAMP(), submitted_at = NULL WHERE id = ?', [files.length, l.id]);
    await filesChanged(l.cand_id, key, null, 'Document uploaded', files.length > 1 ? `${files.length} files from ${String(name || 'a ZIP file').slice(0, 120)}` : files[0].name);
    res.json({ files: ids.length, skipped });
  } catch (e) { if (!e.status) throw e; res.status(e.status).json({ error: e.message }); }
});
uploadPublicRouter.delete('/public/upload/:token/files/:id', async (req, res) => {
  const l = await linkOf(req, res); if (!l) return;
  const [[f]] = await pool.query('SELECT doc_id FROM upload_link_files WHERE link_id = ? AND doc_id = ?', [l.id, +req.params.id]);
  if (!f) return res.status(404).json({ error: 'You can only remove files you uploaded with this link.' });
  if (await closed(l)) return res.status(410).json({ error: 'Your documents are being verified. Contact Voltech if something must be changed.' });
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
  if (w) await event(pool, { cand: l.cand_id, action: 'Documents submitted by the candidate', note: w.name, target: ['docs', 'entry'].includes(w.stage) ? w.assigned_to : null, act: '-', by: 'Candidate (upload link)' });
  res.json({ ok: true });
});

/* ---------------------------------------------------------------- the page */
export const uploadPage = async (req, res) => {
  const inv = TOKEN_RE.test(req.params.token || '') && await isInvite(sha(req.params.token));
  res.set('Cache-Control', 'no-store');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.type('html').send(inv ? INVITE_PAGE : PAGE);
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
.btn.p{background:#c2410c;border-color:#c2410c;color:#fff}h2{font-size:17px;margin:0 0 6px}.big{border:2px solid #0f1f4b}.big p{margin:0 0 12px;color:#475569}.need{list-style:none;margin:0;padding:0}.need li{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid #e2e8f0}.need li:first-child{border-top:0}.need span{color:#64748b;font-size:13px;text-align:right}.need .got span{color:#166534;font-weight:700}.need i,.doc i{color:#c2410c;font-style:normal}summary{cursor:pointer;font-weight:600}.doc{border-top:1px solid #e2e8f0;padding:12px 0;margin-top:12px}.doc+.doc{margin-top:0}.btn:disabled{opacity:.55;cursor:not-allowed}.btn:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
.files{margin-top:10px;display:flex;flex-direction:column;gap:6px}.f{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:7px 10px;font-size:13.5px}
.f span{overflow-wrap:anywhere}.x{border:0;background:none;color:#b91c1c;cursor:pointer;font:inherit;font-size:13px;font-weight:600;padding:4px}
.msg{padding:12px 14px;border-radius:12px;margin-bottom:14px;font-size:14px}.msg.bad{background:#fee2e2;color:#991b1b}.msg.ok{background:#dcfce7;color:#14532d}.msg.info{background:#e0f2fe;color:#075985}
.ft{color:#64748b;font-size:12.5px;margin-top:18px;text-align:center}.prog{font-size:12.5px;color:#475569;margin-top:6px}
input[type=file]{position:absolute;width:1px;height:1px;opacity:0}
</style></head><body><main class="w" id="app" aria-live="polite"><div class="card">Loading…</div></main>
<script>
(function(){
  var token = location.pathname.split('/').filter(Boolean).pop(), api = '/api/public/upload/' + encodeURIComponent(token), S = null, busy = {}, openOne = false;
  var $ = function(s){ return document.querySelector(s); };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function size(n){ return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function call(path, opt){ opt = opt || {}; return fetch(api + (path || ''), { method: opt.method || 'GET', headers: opt.body ? { 'Content-Type': 'application/json' } : {}, body: opt.body ? JSON.stringify(opt.body) : undefined })
    .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.'); return j; }); }); }
  var note = '';
  function paint(){
    if (!S) return;
    var exp = new Date(S.expiresAt), T = S.together, all = T.concat.apply(T, S.docs.map(function(d){ return d.files; })), mine = all.some(function(f){ return f.mine; }), asked = S.docs.filter(function(d){ return d.asked && !d.files.length; });
    var fileRow = function(f){ return '<div class="f"><span>' + esc(f.name) + ' · ' + size(f.size) + '</span>' + (f.mine && !S.submittedAt ? '<button class="x" data-del="' + f.id + '" aria-label="Remove ' + esc(f.name) + '">Remove</button>' : '') + '</div>'; };
    var pick = function(key, label, main){ return '<label class="btn' + (main ? ' p' : '') + '"' + (busy[key] ? ' aria-disabled="true"' : '') + '>' + (busy[key] ? 'Uploading…' : label) + '<input type="file" accept="application/pdf,image/*,.zip,application/zip" data-key="' + esc(key) + '" multiple ' + (busy[key] ? 'disabled' : '') + '></label>' + (busy[key] ? '<div class="prog">' + esc(busy[key]) + '</div>' : ''); };
    var one = S.docs.filter(function(d){ return d.rule === 'any'; }).length > 1;
    $('#app').innerHTML = '<header class="hd"><small>Background verification</small><h1>Hi ' + esc(S.name) + ', please upload your documents</h1><p>' + (S.client ? 'For your verification with ' + esc(S.client) + '. ' : '') + 'This link works until ' + exp.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + '.</p></header>'
      + (note ? note : '')
      + (asked.length ? '<div class="msg info"><b>We still need:</b> ' + esc(asked.map(function(d){ return d.doc; }).join(', ')) + '</div>' : '')
      + '<section class="card"><h2>What we need</h2><ul class="need">' + S.docs.map(function(d){ return '<li class="' + (d.files.length ? 'got' : '') + '"><b>' + esc(d.doc) + (d.rule === 'must' ? ' <i title="Mandatory">★</i>' : '') + '</b><span>' + (d.files.length ? 'Received' : d.rule === 'must' ? 'Mandatory' : d.rule === 'any' && one ? 'One of these is enough' : 'If you have it') + '</span></li>'; }).join('') + '</ul></section>'
      + '<section class="card big"><h2>Send everything together</h2><p>Several photos, one PDF or a ZIP file. You don’t have to name or separate the documents; we sort them.</p>' + pick('doc:unsorted', T.length ? 'Add more files' : 'Choose files', !S.submittedAt || !T.length) + '<div class="files">' + T.map(fileRow).join('') + '</div></section>'
      + '<details class="card"' + (openOne ? ' open' : '') + ' id="one"><summary>Or upload each document separately</summary>' + S.docs.map(function(d){ return '<div class="doc"><div class="row"><b>' + esc(d.doc) + (d.rule === 'must' ? ' <i>★</i>' : '') + '</b><div>' + pick(d.key, d.files.length ? 'Add another file' : 'Upload') + '</div></div><div class="files">' + d.files.map(fileRow).join('') + '</div></div>'; }).join('') + '</details>'
      + '<div class="card"><div class="row"><span>' + (S.submittedAt ? 'You have submitted your documents. You can still add files.' : mine ? 'Finished for now? Press Submit so Voltech knows. You can come back with this link to add more.' : 'Choose your files first, then press Submit.') + '</span><button class="btn p" id="submit" ' + (!mine || S.submittedAt ? 'disabled' : '') + '>' + (S.submittedAt ? 'Submitted' : 'Submit') + '</button></div></div>'
      + '<p class="ft">PDF or a clear photo up to 10 MB each, ZIP up to 40 MB. Your files go only to Voltech HR Services for your background verification. Don’t share this link.</p>';
  }
  function fail(e){ $('#app').innerHTML = '<div class="msg bad" role="alert">' + esc(e.message) + '</div>'; }
  function load(){ return call('').then(function(j){ S = j; paint(); }); }
  function readFile(f){ return new Promise(function(ok, no){ var r = new FileReader(); r.onload = function(){ ok(r.result); }; r.onerror = function(){ no(new Error('Could not read ' + f.name)); }; r.readAsDataURL(f); }); }
  document.addEventListener('change', function(e){
    var el = e.target; if (!el.dataset || !el.dataset.key) return;
    openOne = !!($('#one') && $('#one').open); var key = el.dataset.key, files = Array.prototype.slice.call(el.files || []); el.value = '';
    var okF = files.filter(function(f){ var zip = /\\.zip$/i.test(f.name); if (f.size > (zip ? 41943040 : 10485760)) { note = '<div class="msg bad" role="alert">' + esc(f.name) + ' is larger than ' + (zip ? 40 : 10) + ' MB.</div>'; return false; } if (!zip && f.type && !/^(image\\/|application\\/pdf)/.test(f.type)) { note = '<div class="msg bad" role="alert">' + esc(f.name) + ' isn’t a PDF, a photo or a ZIP file.</div>'; return false; } return true; });
    if (!okF.length) { paint(); return; }
    var i = 0;
    (function next(){
      if (i >= okF.length) { busy[key] = ''; note = '<div class="msg ok" role="status">Uploaded. Thank you!</div>'; return load(); }
      var f = okF[i++]; busy[key] = 'Uploading ' + f.name + ' (' + i + ' of ' + okF.length + ')…'; paint();
      readFile(f).then(function(data){ return call('/files', { method: 'POST', body: { key: key, name: f.name, data: data } }); })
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
