/* Candidate lists from Excel (.xlsx and the older .xls), Word (.docx, the first table) and CSV → rows of cells. sqReadList(file) → [[cell, …], …]
   Nothing is sent anywhere: the file is read in the browser. A password-protected file and the older Word .doc can't be read. */
const sqReadList = (() => {
  const no = m => { throw new Error(m); };
  /* one file out of a ZIP container (.docx) */
  const inZip = async (buf, want) => {
    const D = new DataView(buf); let e = D.byteLength - 22; while (e >= 0 && D.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) no('the file is damaged'); let p = D.getUint32(e + 16, true);
    for (let i = D.getUint16(e + 10, true); i-- && D.getUint32(p, true) === 0x02014b50;) { const how = D.getUint16(p + 10, true), size = D.getUint32(p + 20, true), nl = D.getUint16(p + 28, true), at = D.getUint32(p + 42, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl)); p += 46 + nl + D.getUint16(p + 30, true) + D.getUint16(p + 32, true);
      if (name === want) { const from = at + 30 + D.getUint16(at + 26, true) + D.getUint16(at + 28, true), raw = new Uint8Array(buf, from, size); return how ? new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(raw); } }
    return no('the file has no text');
  };
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const docx = async buf => { const X = new DOMParser().parseFromString(await inZip(buf, 'word/document.xml'), 'application/xml'), T = [...X.getElementsByTagNameNS(W, 'tbl')], kids = (el, n) => [...el.childNodes].filter(c => c.localName === n), say = el => [...el.getElementsByTagNameNS(W, 't')].map(t => t.textContent).join('').trim();
    if (!T.length) no('it has no table. Put the candidates in a table, one row per candidate'); return T.flatMap(t => kids(t, 'tr').map(r => kids(r, 'tc').map(c => kids(c, 'p').map(say).filter(Boolean).join(' ')))); };
  const html = t => [...new DOMParser().parseFromString(t, 'text/html').querySelectorAll('tr')].map(r => [...r.children].map(c => c.textContent.trim()));

  /* Excel 97–2003: an OLE container with the stream “Workbook” of BIFF8 records */
  const stream = buf => {
    const D = new DataView(buf), B = new Uint8Array(buf), S = 1 << D.getUint16(30, true), at = n => (n + 1) * S, END = 0xfffffffa, fatS = []; for (let i = 0; i < 109; i++) { const s = D.getUint32(76 + i * 4, true); if (s < END) fatS.push(s); }
    for (let s = D.getUint32(68, true), g = 0; s < END && g++ < 1000;) { for (let i = 0; i < S / 4 - 1; i++) { const x = D.getUint32(at(s) + i * 4, true); if (x < END) fatS.push(x); } s = D.getUint32(at(s) + S - 4, true); }
    const next = s => D.getUint32(at(fatS[Math.floor(s / (S / 4))]) + (s % (S / 4)) * 4, true), chain = s => { const L = []; while (s < END && L.length < 200000) { L.push(s); s = next(s); } return L; };
    const read = s => { const L = chain(s), o = new Uint8Array(L.length * S); L.forEach((x, i) => o.set(B.subarray(at(x), at(x) + S), i * S)); return o; };
    const dir = read(D.getUint32(48, true)), V = new DataView(dir.buffer), E = []; for (let p = 0; p + 128 <= dir.length; p += 128) { const n = V.getUint16(p + 64, true); if (n > 2) E.push({ name: new TextDecoder('utf-16le').decode(dir.subarray(p, p + n - 2)), type: dir[p + 66], start: V.getUint32(p + 116, true), size: V.getUint32(p + 120, true) }); }
    if (E.some(e => e.name === 'EncryptedPackage')) no('it has a password. Save it without a password'); const w = E.find(e => /^(Workbook|Book)$/i.test(e.name)); if (!w) no('it is not an Excel file');
    if (w.size >= D.getUint32(56, true)) return read(w.start).slice(0, w.size);
    const root = E.find(e => e.type === 5), mini = read(root.start), mf = new DataView(read(D.getUint32(60, true)).buffer), o = new Uint8Array(w.size); let s = w.start, p = 0; while (s < END && p < w.size) { o.set(mini.subarray(s * 64, s * 64 + Math.min(64, w.size - p)), p); p += 64; s = mf.getUint32(s * 4, true); } return o;
  };
  const xls = buf => {
    const B = stream(buf), D = new DataView(B.buffer, B.byteOffset, B.byteLength), one = new TextDecoder('windows-1252'), two = new TextDecoder('utf-16le'), recs = p0 => { const L = []; for (let p = p0; p + 4 <= B.length;) { const t = D.getUint16(p, true), n = D.getUint16(p + 2, true); L.push([t, p + 4, n]); p += 4 + n; if (t === 0x0a) break; } return L; };
    const G = recs(0); if (D.getUint16(G[0][1], true) < 0x0600) no('it is from a very old Excel. Save it as .xlsx'); if (G.some(r => r[0] === 0x2f)) no('it has a password. Save it without a password');
    /* the shared texts run over several records; a text that is cut starts the next record with its own “wide” flag */
    const SST = [], at = G.findIndex(r => r[0] === 0xfc);
    if (at >= 0) { const seg = [G[at]]; for (let i = at + 1; G[i] && G[i][0] === 0x3c; i++) seg.push(G[i]); let k = 0, p = seg[0][1] + 8; const end = () => seg[k][1] + seg[k][2], step = () => { while (p >= end() && k < seg.length - 1) { k++; p = seg[k][1]; } }, skip = n => { while (n > 0) { step(); const m = Math.min(n, end() - p); if (m <= 0) return; p += m; n -= m; } };
      for (let n = D.getUint32(seg[0][1] + 4, true); n-- > 0;) { step(); if (p + 3 > end()) break; let left = D.getUint16(p, true), f = B[p + 2], s = ''; p += 3; const runs = f & 8 ? D.getUint16(p, true) : 0; if (f & 8) p += 2; const ext = f & 4 ? D.getUint32(p, true) : 0; if (f & 4) p += 4;
        while (left > 0) { if (p >= end()) { if (k >= seg.length - 1) break; k++; p = seg[k][1]; f = B[p++]; } const w = f & 1 ? 2 : 1, m = Math.min(left, Math.floor((end() - p) / w)); if (m <= 0) break; s += (w === 2 ? two : one).decode(B.subarray(p, p + m * w)); p += m * w; left -= m; } SST.push(s); skip(runs * 4 + ext); } }
    const sh = G.filter(r => r[0] === 0x85 && !B[r[1] + 5])[0]; if (!sh) no('it has no sheet'); const R = [], put = (p, v, c = D.getUint16(p + 2, true)) => { (R[D.getUint16(p, true)] ||= [])[c] = v; }, rk = p => { const x = D.getInt32(p, true); let v; if (x & 2) v = x >> 2; else { const b = new DataView(new ArrayBuffer(8)); b.setInt32(4, x & ~3, true); v = b.getFloat64(0, true); } return x & 1 ? v / 100 : v; }, text = p => { const n = D.getUint16(p, true), w = B[p + 2] & 1; return (w ? two : one).decode(B.subarray(p + 3, p + 3 + n * (w ? 2 : 1))); };
    let wait = 0, deep = 0; const L = []; for (let p = D.getUint32(sh[1], true), first = true; p + 4 <= B.length; first = false) { const t = D.getUint16(p, true), n = D.getUint16(p + 2, true); if (t === 0x809 && !first) deep++; if (t === 0x0a) { if (!deep) break; deep--; } else if (!deep) L.push([t, p + 4, n]); p += 4 + n; }
    for (const [t, p, n] of L) { if (t === 0xfd) put(p, SST[D.getUint32(p + 6, true)] ?? ''); else if (t === 0x203) put(p, D.getFloat64(p + 6, true)); else if (t === 0x27e) put(p, rk(p + 6)); else if (t === 0x204) put(p, text(p + 6)); else if (t === 0xbd) for (let i = 0; i < (n - 6) / 6; i++) put(p, rk(p + 6 + i * 6), D.getUint16(p + 2, true) + i);
      else if (t === 0x06) { if (D.getUint16(p + 12, true) !== 0xffff) put(p, D.getFloat64(p + 6, true)); else if (!B[p + 6]) wait = p; } else if (t === 0x207 && wait) { put(wait, text(p)); wait = 0; } }
    return Array.from(R, r => Array.from(r || [], c => c ?? ''));
  };
  return async f => {
    const ext = (/\.(\w+)$/.exec(f.name) || [])[1]?.toLowerCase(); if (ext === 'csv') return xiCsv((await f.text()).replace(/^\ufeff/, ''));
    if (ext === 'doc') no('the older Word format can’t be read. Open it in Word and save it as .docx');
    const b = new Uint8Array(await f.slice(0, 4).arrayBuffer()), sig = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    if (ext === 'docx') return docx(await f.arrayBuffer()); if (sig === '504b0304') return SQ_BRIDGE.readXlsx(f); if (sig === 'd0cf11e0') return xls(await f.arrayBuffer()); if (ext === 'xls') { const t = await f.text(); if (/<table/i.test(t)) return html(t); }
    return no('it is not an Excel or Word file');
  };
})();
