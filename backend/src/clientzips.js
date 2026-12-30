/* ZIP files that a client sends with the documents of many candidates (Client Portal → Add candidates → ZIP upload).
   The ZIP comes in parts of 4 MB and stays in parts, so neither nginx nor MySQL's max_allowed_packet limits its size, and one file of it
   is read without loading the rest. CRT assigns it in CRT Intake → ZIP files to the Data Entry Team Lead, who puts the documents into cases
   (Team Candidates → ZIP files). */
import zlib from 'node:zlib';
import { pool } from './db.js';
import { fail } from './workflow.js';
import { kindOf, FILE_MAX } from './docfiles.js';

export const PART = 4 * 1048576, BULK_MAX = 300 * 1048576;
const MAX_FILES = 5000, TYPE = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', bmp: 'image/bmp', tif: 'image/tiff' };
const OK = /\.(pdf|png|jpe?g|webp|bmp|tiff?)$/i;

/** bytes [from, to) of a stored ZIP */
async function range(id, from, to) {
  const a = Math.floor(from / PART), b = Math.floor((to - 1) / PART), [P] = await pool.query('SELECT part, content FROM wf_client_zip_parts WHERE zip_id = ? AND part BETWEEN ? AND ? ORDER BY part', [id, a, b]);
  if (P.length !== b - a + 1) fail(409, 'The ZIP file did not arrive completely. Upload it again.');
  return Buffer.concat(P.map(p => p.content)).subarray(from - a * PART, to - a * PART);
}
/** the list of files in a ZIP: [{ path, name, dir, size, no, at, how, len }]; no: why it can't be used as a document */
export async function listZip(id, size) {
  const bad = () => fail(400, 'This ZIP file can’t be opened. Create it again and upload the new one.');
  if (size < 22) bad();
  const t0 = Math.max(0, size - 65557), tail = await range(id, t0, size); let e = tail.length - 22; while (e >= 0 && tail.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) bad();
  const n = tail.readUInt16LE(e + 10), len = tail.readUInt32LE(e + 12), from = tail.readUInt32LE(e + 16); if (from === 0xffffffff || from + len > size || !len) { if (!n) fail(400, 'The ZIP file is empty.'); bad(); }
  if (n > MAX_FILES) fail(400, `A ZIP file can have up to ${MAX_FILES} files.`);
  const D = await range(id, from, from + len), out = []; let p = 0;
  for (let i = 0; i < n; i++) {
    if (p + 46 > D.length || D.readUInt32LE(p) !== 0x02014b50) bad();
    const flag = D.readUInt16LE(p + 8), how = D.readUInt16LE(p + 10), pack = D.readUInt32LE(p + 20), full = D.readUInt32LE(p + 24), nl = D.readUInt16LE(p + 28), at = D.readUInt32LE(p + 42), path = D.subarray(p + 46, p + 46 + nl).toString('utf8').replace(/\\/g, '/').replace(/[\0\r\n]/g, ''); p += 46 + nl + D.readUInt16LE(p + 30) + D.readUInt16LE(p + 32);
    const name = path.split('/').pop(); if (!name || /(^|\/)(__MACOSX\/|\.)/.test(path)) continue;
    if (flag & 1) fail(400, 'This ZIP file has a password. Send it without a password.');
    out.push({ path: path.slice(0, 500), name: name.slice(-200), dir: path.split('/').slice(0, -1).join('/').slice(0, 400), size: full, len: pack, at, how, no: ![0, 8].includes(how) ? 'can’t be read' : full > FILE_MAX ? 'larger than 10 MB' : !OK.test(name) ? 'not a PDF or image' : '' });
  }
  if (!out.length) fail(400, 'The ZIP file is empty.');
  return out;
}
/** one file out of a stored ZIP → { name, type, buf }; type '' = not a PDF or image */
export async function zipFile(id, f) {
  if (f.size > 40 * 1048576 || ![0, 8].includes(f.how)) fail(413, `${f.name} can’t be opened here. Download the ZIP file.`);
  const h = await range(id, f.at, f.at + 30); if (h.readUInt32LE(0) !== 0x04034b50) fail(400, `${f.name} is damaged.`);
  const s = f.at + 30 + h.readUInt16LE(26) + h.readUInt16LE(28); let buf = f.len ? await range(id, s, s + f.len) : Buffer.alloc(0);
  if (f.how === 8) try { buf = zlib.inflateRawSync(buf, { maxOutputLength: 40 * 1048576 }); } catch { fail(400, `${f.name} is damaged.`); }
  return { name: f.name, type: TYPE[kindOf(buf)] || '', buf };
}
