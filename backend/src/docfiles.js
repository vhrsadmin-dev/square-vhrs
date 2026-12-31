/* Files of a case: what a file really is, ZIP files opened into their documents, and files that nobody has sorted yet.
     doc:<document>   a file of one required document (wf_documents)
     doc:unsorted     sent by the candidate or the client in one go; Data Entry sorts it afterwards */
import zlib from 'node:zlib';
import { fail } from './workflow.js';

export const UNSORTED = 'doc:unsorted';
export const FILE_MAX = 10 * 1048576, ZIP_MAX = 40 * 1048576;
const ZIP_FILES = 60, ZIP_TOTAL = 150 * 1048576;
const TYPE = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', bmp: 'image/bmp', tif: 'image/tiff',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', doc: 'application/msword', xls: 'application/vnd.ms-excel' };
/** kind → type, for documents we keep (PDF, photo, Word, Excel); '' = not one of them */
export const typeOf = (buf, name) => TYPE[kindOf(buf, name)] || '';

/** the real kind of a file from its first bytes, whatever its name says: pdf · jpg · png · webp · bmp · tif · docx · xlsx · doc · xls · zip · ''
    Word and Excel files are ZIP (docx, xlsx) or OLE (doc, xls) inside; there the name tells which one */
export function kindOf(buf, name = '') {
  const sig = buf.subarray(0, 12).toString('hex'), ext = (/\.(docx?|xlsx?)$/i.exec(name) || [])[1]?.toLowerCase();
  if (/^504b0304/.test(sig) && /x$/.test(ext || '') && buf.subarray(0, 4096).includes('[Content_Types].xml')) return ext;
  if (/^d0cf11e0a1b11ae1/.test(sig)) return ext === 'doc' || ext === 'xls' ? ext : '';
  return /^25504446/.test(sig) ? 'pdf' : /^ffd8ff/.test(sig) ? 'jpg' : /^89504e47/.test(sig) ? 'png' : /^52494646.{8}57454250/.test(sig) ? 'webp' : /^424d/.test(sig) ? 'bmp' : /^(49492a00|4d4d002a)/.test(sig) ? 'tif' : /^504b0304/.test(sig) ? 'zip' : '';
}
const clean = n => String(n || '').replace(/[\\/\r\n\0]/g, '_').slice(-200);

/** the PDFs and images inside a ZIP → { files: [{ name, type, buf }], skipped: [name] } */
export function openZip(buf) {
  const files = [], skipped = [], bad = () => fail(400, 'This ZIP file can’t be opened. Create it again, or upload the documents one by one.');
  let end = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) bad();
  let at = buf.readUInt32LE(end + 16), total = 0, real = 0; const n = buf.readUInt16LE(end + 10);
  for (let i = 0; i < n; i++) {
    if (at + 46 > buf.length || buf.readUInt32LE(at) !== 0x02014b50) bad();
    const flag = buf.readUInt16LE(at + 8), how = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20), full = buf.readUInt32LE(at + 24), nl = buf.readUInt16LE(at + 28), xl = buf.readUInt16LE(at + 30), cl = buf.readUInt16LE(at + 32), head = buf.readUInt32LE(at + 42);
    const path = buf.subarray(at + 46, at + 46 + nl).toString('utf8'), name = path.split(/[\\/]/).pop(); at += 46 + nl + xl + cl;
    if (!name || /(^|\/)(__MACOSX\/|\.)/.test(path)) continue;
    if (flag & 1) fail(400, 'This ZIP file has a password. Send it without a password.');
    if (full > FILE_MAX || ![0, 8].includes(how)) { skipped.push(name); continue; }
    if (files.length >= ZIP_FILES) fail(400, `A ZIP file can have up to ${ZIP_FILES} documents.`);
    if ((total += full) > ZIP_TOTAL) fail(413, 'The documents in this ZIP file are too large together.');
    if (head + 30 > buf.length || buf.readUInt32LE(head) !== 0x04034b50) bad();
    const from = head + 30 + buf.readUInt16LE(head + 26) + buf.readUInt16LE(head + 28), raw = buf.subarray(from, from + size);
    let out; try { out = how ? zlib.inflateRawSync(raw, { maxOutputLength: FILE_MAX }) : Buffer.from(raw); } catch { skipped.push(name); continue; }
    if ((real += out.length) > ZIP_TOTAL) fail(413, 'The documents in this ZIP file are too large together.');
    const k = kindOf(out, name); if (!TYPE[k]) { skipped.push(name); continue; }
    files.push({ name: clean(name), type: TYPE[k], buf: out });
  }
  if (!files.length) fail(400, 'There is no PDF, photo, Word or Excel file in this ZIP file.');
  return { files, skipped };
}
/** one upload → the files to store. A ZIP becomes its documents */
export function unpack(name, buf) {
  if (!buf.length) fail(400, 'The file is empty.');
  const k = kindOf(buf, name);
  if (k === 'zip') { if (buf.length > ZIP_MAX) fail(413, 'A ZIP file can be up to 40 MB.'); return openZip(buf); }
  if (!TYPE[k]) fail(400, 'Upload a PDF, a photo (JPG, PNG, WEBP, TIFF), a Word or Excel file, or a ZIP file.');
  if (buf.length > FILE_MAX) fail(413, 'Files can be up to 10 MB.');
  return { files: [{ name: clean(name) || `document.${k}`, type: TYPE[k], buf }], skipped: [] };
}
/** store files under a document → their ids */
export async function store(c, cand, key, files, uid) {
  const ids = [];
  for (const f of files) { const [r] = await c.query('INSERT INTO documents (cand_id, check_key, file_name, mime_type, size_bytes, content, uploaded_by) VALUES (?,?,?,?,?,?,?)', [cand, key, f.name.slice(0, 255), f.type, f.buf.length, f.buf, uid || null]); ids.push(r.insertId); }
  return ids;
}
