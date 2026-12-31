/* The final report (PDF) and the zip for several reports. */
import zlib from 'node:zlib';

/* loaded when the first report is made: a missing package must not keep the whole server from starting */
const pdfkit = async () => { try { return (await import('pdfkit')).default; } catch (e) { throw Object.assign(new Error('The PDF package is not installed on the server. In the backend folder run “npm install”, then start Square again.'), { status: 503 }); } };

const NAVY = '#12285a', INK = '#1b2333', SOFT = '#5b6577', LINE = '#d8deea', OK = '#157347', BAD = '#b42318', AMB = '#a15c07', TINT = '#f3f6fc';
/* the built-in PDF fonts know Western European characters only */
const t = v => String(v ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/₹/g, 'Rs. ').replace(/→/g, '->').replace(/\r/g, '').replace(/[^\n\x20-\x7e\xa0-\xff–—•…]/g, '?').trim();
const day = s => { if (!s) return '-'; const d = new Date(/Z$|T/.test(s) ? s : `${String(s).replace(' ', 'T')}Z`); return Number.isNaN(+d) ? '-' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: process.env.APP_TZ || 'Asia/Kolkata' }); };

/** data: { no, version, client, cand: { id, name, … }, result, received, completed, days, qcBy, qcNote, checks: [{ label, team, result, days, closed, values: [[label, value]], source, remarks, files: [name] }] } → Buffer */
export async function reportPdf(data) {
  const PDFDocument = await pdfkit();
  return new Promise((done, stop) => {
    const doc = new PDFDocument({ size: 'A4', margins: { top: 56, bottom: 62, left: 48, right: 48 }, bufferPages: true, info: { Title: t(`Verification report ${data.no}`), Author: 'Voltech HR Services Pvt. Ltd.' } }), out = [];
    doc.on('data', b => out.push(b)); doc.on('end', () => done(Buffer.concat(out))); doc.on('error', stop);
    const L = 48, W = doc.page.width - 96, bottom = () => doc.page.height - 66, room = h => { if (doc.y + h > bottom()) doc.addPage(); };
    const tone = r => (r === 'Negative' ? BAD : r === 'Amber' ? AMB : OK);
    const kv = (rows, cols = 2) => { const w = W / cols; for (let i = 0; i < rows.length; i += cols) { const part = rows.slice(i, i + cols), hs = part.map(([, v]) => doc.font('Helvetica').fontSize(9.5).heightOfString(t(v) || '-', { width: w - 14 })), h = Math.max(...hs) + 19; room(h); const y = doc.y; part.forEach(([l, v], n) => { doc.font('Helvetica').fontSize(8).fillColor(SOFT).text(t(l), L + n * w, y, { width: w - 14 }); doc.fontSize(9.5).fillColor(INK).text(t(v) || '-', L + n * w, y + 10.5, { width: w - 14 }); }); doc.x = L; doc.y = y + h; } };
    const title = x => { room(46); doc.moveDown(.4); doc.font('Helvetica-Bold').fontSize(12).fillColor(NAVY).text(t(x), L, doc.y, { width: W }); doc.moveDown(.35); };

    doc.rect(0, 0, doc.page.width, 92).fill(NAVY);
    doc.font('Helvetica-Bold').fontSize(17).fillColor('#fff').text(data.interim ? 'Interim verification report' : 'Background verification report', L, 28, { width: W * .62 });
    doc.font('Helvetica').fontSize(9.5).fillColor('#c9d5f2').text('Voltech HR Services Pvt. Ltd.', L, 52);
    doc.fontSize(9).fillColor('#fff').text(t(data.no), L + W * .62, 31, { width: W * .38, align: 'right' }).fillColor('#c9d5f2').text(`Issued ${day(new Date().toISOString())}`, L + W * .62, 45, { width: W * .38, align: 'right' });
    doc.y = 112;
    { const y = doc.y; doc.roundedRect(L, y, W, 44, 5).fill({ Negative: '#fdeeec', Amber: '#fdf3e1' }[data.result] || '#eaf6ef'); doc.font('Helvetica-Bold').fontSize(13).fillColor(tone(data.result)).text(`${data.interim ? 'Result so far' : 'Overall result'}: ${t(data.result)}`, L + 14, y + 9); const neg = data.checks.filter(k => k.result === 'Negative').length, amb = data.checks.filter(k => k.result === 'Amber').length; doc.font('Helvetica').fontSize(9).fillColor(INK).text(`${neg || amb ? `${[neg && `${neg} negative`, amb && `${amb} amber`].filter(Boolean).join(' and ')} of ${data.checks.length} checks. See the details below.` : `All ${data.checks.length} ${data.interim ? 'completed ' : ''}checks positive.`}${data.interim ? ` ${data.interim.length} check${data.interim.length === 1 ? '' : 's'} still open.` : ''}`, L + 14, y + 26); doc.y = y + 56; }
    title('Candidate'); const c = data.cand;
    kv([['Name', c.name], ['Candidate ID', c.id], ['Client', data.client], ['Employee code', c.emp], ['Date of birth', c.dob], ['Gender', c.gender], ['Father’s name', c.father], ['Contact number', c.mobile], ['Email', c.email], ['Address', c.address], ['Case received', day(data.received)], [data.interim ? 'Interim report of' : 'Case completed', `${day(data.completed)} (${data.days} day${data.days === 1 ? '' : 's'})`]]);

    title('Summary of checks');
    const cw = [W * .42, W * .2, W * .2, W * .18], row = (cells, o = {}) => { room(21); const y = doc.y; if (o.head) doc.rect(L, y, W, 19).fill(TINT); let x = L; cells.forEach((v, i) => { doc.font(o.head || i === 1 ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(i === 1 && !o.head ? tone(v) : INK).text(t(v), x + 7, y + 5.5, { width: cw[i] - 10, height: 11, ellipsis: true }); x += cw[i]; }); doc.moveTo(L, y + 19).lineTo(L + W, y + 19).lineWidth(.5).strokeColor(LINE).stroke(); doc.x = L; doc.y = y + 19; };
    row(['Check', 'Result', 'Completed on', 'Days'], { head: 1 }); data.checks.forEach(k => row([k.label, k.result, day(k.closed), String(k.days || '-')]));

    if (data.interim && data.interim.length) { doc.moveDown(.5); doc.font('Helvetica').fontSize(9.5).fillColor(INK).text(t(`Still open: ${data.interim.join(', ')}`), L, doc.y, { width: W }); }
    doc.moveDown(.8); title('Details');
    data.checks.forEach((k, i) => {
      room(90); const y = doc.y; doc.rect(L, y, W, 22).fill(TINT); doc.font('Helvetica-Bold').fontSize(10.5).fillColor(NAVY).text(`${i + 1}. ${t(k.label)}`, L + 8, y + 6.5, { width: W * .7, height: 13, ellipsis: true }); doc.fillColor(tone(k.result)).text(t(k.result), L + W * .7, y + 6.5, { width: W * .3 - 8, align: 'right' }); doc.x = L; doc.y = y + 30;
      if (k.values.length) kv(k.values);
      kv([['Confirmed by', k.source || 'Checked by the verification team'], ['Documents checked', k.files.join(', ')]]);
      kv([['Findings', k.remarks || (k.result === 'Negative' ? '-' : 'Details confirmed.')]], 1); doc.moveDown(.5);
    });
    if (data.qcNote) { title('Remarks'); doc.font('Helvetica').fontSize(9.5).fillColor(INK).text(t(data.qcNote), { width: W }); }
    room(60); doc.moveDown(1); doc.font('Helvetica').fontSize(8).fillColor(SOFT).text('This report is based on the information given by the candidate, the client and the sources named above, at the time of verification. It is confidential and only for the client named above.', L, doc.y, { width: W });

    const p = doc.bufferedPageRange();
    for (let i = 0; i < p.count; i++) { doc.switchToPage(i); doc.page.margins.bottom = 0; const y = doc.page.height - 40; doc.moveTo(L, y - 8).lineTo(L + W, y - 8).lineWidth(.5).strokeColor(LINE).stroke(); doc.font('Helvetica').fontSize(8).fillColor(SOFT).text(`${t(data.no)}   ${t(c.name)}`, L, y, { width: W * .7, height: 10, ellipsis: true, lineBreak: false }); doc.text(`Page ${i + 1} of ${p.count}`, L + W * .7, y, { width: W * .3, align: 'right', lineBreak: false }); }
    doc.end();
  });
}

/* PDFs are compressed already, so they are stored as they are */
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { if (zlib.crc32) return zlib.crc32(b); let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
/** files: [{ name, data }] → Buffer */
export function zip(files) {
  const body = [], dir = [], seen = new Map(), d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(); let at = 0;
  for (const f of files) {
    const n = seen.get(f.name) || 0; seen.set(f.name, n + 1);
    const name = Buffer.from(n ? f.name.replace(/(\.\w+)?$/, `-${n + 1}$1`) : f.name, 'utf8'), h = Buffer.alloc(26); h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(0, 4); h.writeUInt16LE(time, 6); h.writeUInt16LE(date, 8); h.writeUInt32LE(crc(f.data), 10); h.writeUInt32LE(f.data.length, 14); h.writeUInt32LE(f.data.length, 18); h.writeUInt16LE(name.length, 22);
    body.push(Buffer.from('504b0304', 'hex'), h, name, f.data);
    const e = Buffer.alloc(16); e.writeUInt32LE(at, 12);                 // comment, disk, attributes = 0; then where the file starts
    dir.push(Buffer.from('504b01021400', 'hex'), h.subarray(0, 26), Buffer.alloc(2), Buffer.alloc(2), Buffer.alloc(2), Buffer.alloc(4), e.subarray(12), name);
    at += 30 + name.length + f.data.length;
  }
  const D = Buffer.concat(dir), end = Buffer.alloc(22); end.write('504b0506', 0, 'hex'); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(D.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...body, D, end]);
}
