/* Client login → “Upload New Cases”: a single case, and very large ZIP files.
     portal-add   Tabs: New cases (js/v2-client.js: number of cases, list and documents) · Single case · Large ZIP files (→ CRT Intake → ZIP files)
   The other pages of the client login are in js/v2-client.js. Staff see a preview of the page “Upload New Cases”; everything else opens only for client accounts. */
{
  const live = () => isClient() && !!(window.SQ_BRIDGE && SQ_BRIDGE.user && /^client/.test(SQ_BRIDGE.user.role)), staff = () => !live() && wfLive(), code = () => SQ_BRIDGE.user.clientCode || (staff() ? (baClients().find(c => (CLIENT_CHECKS[c.code] || []).length) || baClients()[0] || {}).code : ''), org = () => (clientBy(code()) || {}).name || '';
  const PT = { rows: null, err: '', f: {}, docs: true, files: new Map(), all: [], z: [], rules: {}, errs: {}, msg: '', busy: '' };
  const TONE = { Received: 'info', 'Collecting documents': 'warn', 'Data entry': 'accent', 'In verification': 'accent', 'On hold': 'pause', Completed: 'ok' };
  const FIELDS = [['first', 'First name', 1], ['last', 'Last name'], ['contact', 'Mobile number', 1, 'tel'], ['email', 'Email ID', 1, 'email'], ['emp', 'Employee code'], ['dob', 'Date of birth', 0, 'date']];
  const load = async () => { if (staff()) { PT.rows = []; PT.zips = []; if (S.route === 'portal-add') setTimeout(rerender); return; } try { const r = await SQ_BRIDGE.api(`/portal/cases?keys=${wfReq(wfChecks(code())).map(d => d.key).join(',')}`); PT.rows = r.rows; PT.rules = r.rules || {}; PT.err = ''; } catch (e) { PT.rows = []; PT.err = e.message; } if (/^portal/.test(S.route)) rerender(); };
  ACT.ptReload = () => { PT.rows = null; rerender(); };
  /* what is inside a ZIP, read in the browser so that the client sees it before sending. The server decides again */
  const peek = async f => {
    const at0 = Math.max(0, f.size - 65557), T = new DataView(await f.slice(at0).arrayBuffer()); let e = T.byteLength - 22; while (e >= 0 && T.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return null;
    const n = T.getUint16(e + 10, true), size = T.getUint32(e + 12, true), from = T.getUint32(e + 16, true), D = new DataView(await f.slice(from, from + size).arrayBuffer()), out = []; let p = 0;
    for (let i = 0; i < n && p + 46 <= D.byteLength && D.getUint32(p, true) === 0x02014b50; i++) { const lock = D.getUint16(p + 8, true) & 1, full = D.getUint32(p + 24, true), nl = D.getUint16(p + 28, true), path = new TextDecoder().decode(new Uint8Array(D.buffer, p + 46, nl)), name = path.split(/[\\/]/).pop(); p += 46 + nl + D.getUint16(p + 30, true) + D.getUint16(p + 32, true);
      if (name && !/(^|\/)(__MACOSX\/|\.)/.test(path)) out.push({ name, dir: path.split(/[\\/]/).slice(0, -1).join('/'), size: full, no: lock ? 'has a password' : !/\.(pdf|png|jpe?g|webp|bmp|tiff?|docx?|xlsx?)$/i.test(name) ? 'not a document or photo' : full > 10485760 ? 'larger than 10 MB' : '' }); }
    return out;
  };
  const mark = k => (PT.rules[k] === 'must' ? ' <span class="de-star" title="Mandatory" aria-label="mandatory">★</span>' : ''), hint = k => ({ must: 'Mandatory', any: 'Any one of these is enough', opt: 'If available' }[PT.rules[k]] || '');
  const docsCard = req => {
    const one = PT.files.size > 0, row = (x, act) => `<li><span class="grow">${esc(x.name)}<small>${x.no ? `Left out: ${x.no}` : zmSize(x.size)}</small></span>${act || ''}</li>`;
    return card('Documents', `<div class="pt-zip"><div class="grow"><b>Upload a ZIP file with the documents</b><small>PDF, photo, Word or Excel, ZIP up to 40 MB. You can also choose several files. No sorting or renaming needed.</small></div><label class="btn primary sm">${ic('upload', 'sm')}${PT.all.length ? 'Add more' : 'Choose ZIP or files'}<input type="file" class="sr-only" multiple accept=".zip,.pdf,.doc,.docx,.xls,.xlsx,image/*" data-change="ptAll"></label></div>
      ${PT.all.map((a, i) => { const rm = `<button class="btn xs ghost" data-act="ptAllDel" data-i="${i}" aria-label="Remove ${esc(a.f.name)}">Remove</button>`, ok = a.in ? a.in.filter(x => !x.no).length : 0; return a.in ? `<details class="pt-in" open><summary><b>${esc(a.f.name)}</b> ${tchip(wfPl(ok, 'document'), ok ? 'ok' : 'bad')}${rm}</summary><ul>${a.in.map(x => row(x)).join('')}</ul></details>` : `<ul class="pt-in">${row(a.f, rm)}</ul>`; }).join('')}
      ${req.length ? `<h3 class="pt-h">Documents we need</h3><ul class="pt-need">${req.map(d => `<li><b>${esc(d.key === 'doc:relieving-letter' ? 'Relieving / experience letter' : d.doc)}${mark(d.key)}</b><small>${esc([hint(d.key), d.checks.join(', ')].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>
      <details class="wa-more" ${one || PT.sep ? 'open' : ''} id="ptSep"><summary>Or upload each document separately</summary><div class="pt-docs">${req.map(d => { const F = PT.files.get(d.key) || []; return `<div><div class="grow"><b>${esc(d.doc)}</b><small>${F.length ? F.map(f => esc(f.name)).join(', ') : 'PDF, photo, Word or Excel, up to 10 MB'}</small></div>${F.length ? `${tchip(`${F.length} chosen`, 'ok')}<button class="btn xs ghost" data-act="ptClear" data-key="${esc(d.key)}">Remove</button>` : ''}<label class="btn sm">${ic('upload', 'sm')}${F.length ? 'Add' : 'Choose file'}<input type="file" class="sr-only" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" data-change="ptFile" data-key="${esc(d.key)}"></label></div>`; }).join('')}</div></details>` : ''}`, { sub: '★ is mandatory' });
  };
  const single = () => {
    const ck = wfChecks(code()), req = wfReq(ck);
    return `${card('Do you have the documents?', `<div class="pt-way" role="radiogroup" aria-label="Documents"><label><input type="radio" name="ptWay" data-change="ptWay" value="1" ${PT.docs ? 'checked' : ''}><span><b>Yes, I will upload them now</b><small>Our team starts the data entry directly.</small></span></label><label><input type="radio" name="ptWay" data-change="ptWay" value="0" ${PT.docs ? '' : 'checked'}><span><b>No, only the candidate’s details</b><small>Our team contacts the candidate and collects the documents.</small></span></label></div>`)}
     <div class="u-mt-gap">${card('Candidate', `<div class="form-grid" id="ptF">${FIELDS.map(([k, l, r, t]) => baErr(field(l, `<input class="input" id="pt_${k}" data-pt="${k}" type="${t || 'text'}" value="${esc(PT.f[k] || '')}" autocomplete="off" ${k === 'dob' ? `max="${baIso(new Date())}"` : ''}>`, { req: !!r }), PT.errs[k])).join('')}</div>${ck.length ? `<p class="small faint u-mt-14px">Checks: ${ck.map(k => esc(k.label.replace(/ check$/, ''))).join(', ')}</p>` : ''}`)}</div>
     ${PT.docs ? `<div class="u-mt-gap">${docsCard(req)}</div>` : ''}
     <div class="wcl-foot"><p class="small" role="alert" id="ptMsg">${esc(PT.msg)}</p>${btn(PT.busy || 'Upload this case', { c: 'primary', ic: 'send', act: 'ptSend', dis: !!PT.busy || !ck.length })}</div>`;
  };
  const preview = () => { if (!staff()) return false; toast('This is a preview. Only client accounts can send.', 'warn'); return true; };
  /* ---------- ZIP: the documents of many candidates, for CRT ---------- */
  const zips = () => { const Z = PT.z, ck = wfChecks(code()); if (!PT.zips) { if (staff()) PT.zips = []; else SQ_BRIDGE.api('/portal/zips').then(r => { PT.zips = r.rows; }).catch(() => { PT.zips = []; }).finally(() => { if (S.route === 'portal-add') rerender(); }); }
    const L = PT.zips || [], n = Z.reduce((t, z) => t + z.in.filter(x => !x.no).length, 0), size = Z.reduce((t, z) => t + z.f.size, 0);
    const one = (z, i) => { const G = [...new Set(z.in.map(x => x.dir))], ok = z.in.filter(x => !x.no).length, no = z.in.length - ok;
      return `<details class="pt-in" ${Z.length === 1 ? 'open' : ''}><summary><b>${esc(z.f.name)}</b> ${tchip(wfPl(ok, 'document'), 'ok')}<small>${zmSize(z.f.size)}${no ? ` · ${wfPl(no, 'other file')}` : ''}</small>${z.err ? tchip('Not sent', 'bad') : ''}${PT.busy ? '' : `<button class="btn xs ghost" data-act="ptZdel" data-i="${i}" aria-label="Remove ${esc(z.f.name)}">Remove</button>`}</summary>${z.err ? `<p class="small" style="color:var(--bad)">${esc(z.err)}</p>` : ''}
        ${G.slice(0, 100).map(d => { const F = z.in.filter(x => x.dir === d); return `<details class="pt-in"><summary><b>${esc(d || 'Files without a folder')}</b> ${tchip(wfPl(F.filter(x => !x.no).length, 'document'), F.some(x => !x.no) ? 'ok' : 'warn')}</summary><ul>${F.slice(0, 200).map(x => `<li><span class="grow">${esc(x.name)}<small>${x.no ? esc(x.no) : zmSize(x.size)}</small></span></li>`).join('')}</ul></details>`; }).join('')}</details>`; };
    return `${PT.msg && !PT.busy ? `<div class="callout u-mb-gap" role="status">${ic('circle-alert')}<div>${esc(PT.msg)}</div></div>` : ''}${card('Large ZIP files', `<div class="pt-zip" id="ptZdrop"><div class="grow"><b>${Z.length ? `${wfPl(Z.length, 'ZIP file')} chosen` : 'Upload one or more ZIP files with the candidates’ documents'}</b><small>${Z.length ? `${wfPl(n, 'document')} · ${zmSize(size)}` : 'Choose several ZIP files together, or drop them here. One ZIP per candidate, or one folder per candidate inside a ZIP, named with the candidate’s name or employee code. PDF, photo, Word or Excel, up to 20 ZIP files of 300 MB each.'}</small></div><label class="btn ${Z.length ? '' : 'primary'} sm">${ic('upload', 'sm')}${Z.length ? 'Add more ZIP files' : 'Choose ZIP files'}<input type="file" class="sr-only" multiple accept=".zip,application/zip" data-change="ptZip" ${PT.busy ? 'disabled' : ''}></label></div>
      ${Z.length ? `<div class="pt-tree">${Z.map(one).join('')}</div>` : ''}
      <div class="u-mt-14px">${field('Message to the CRT team', `<textarea class="input" id="ptZn" maxlength="1000" rows="2" placeholder="Optional">${esc(PT.zn || '')}</textarea>`)}</div>`)}
      <div class="wcl-foot">${PT.busy ? `<p class="small grow" role="status" style="color:var(--ink-3)" id="ptZp">${esc(PT.busy)}</p>` : ''}${btn(Z.length > 1 ? `Send ${Z.length} ZIP files to Voltech` : 'Send to Voltech', { c: 'primary', ic: 'send', act: 'ptZgo', dis: !Z.length || !!PT.busy })}</div>
      <h2 class="pt-h2">ZIP files sent</h2>${!PT.zips ? card('', '<p class="faint small">Loading…</p>') : L.length ? table('ptZips', { key: 'id', rows: L, sort: 'at', dir: -1, cols: [{ k: 'name', l: 'File', r: z => `<b>${esc(z.name)}</b><div class="faint tiny">${zmSize(z.size)}${z.note ? ` · ${esc(z.note)}` : ''}</div>` }, { k: 'docs', l: 'Documents', cls: 'num' }, { k: 'status', l: 'Status', r: z => tchip(z.status, z.status === 'Completed' ? 'ok' : 'info') }, { k: 'at', l: 'Sent', r: z => `<span class="small nowrap">${wfWhen(z.at)}</span><div class="faint tiny">${esc(z.by || '')}</div>` }] }) : card('', empty('No ZIP files yet', 'ZIP files you send are listed here.', 'archive'))}`; };
  const takeZips = async files => { const bad = []; if (PT.busy) return;
    for (const f of files) {
      if (!/\.zip$/i.test(f.name)) { bad.push(`${f.name}: not a ZIP file`); continue; } if (f.size > 300 * 1048576) { bad.push(`${f.name}: larger than 300 MB, split it`); continue; }
      if (PT.z.some(z => z.f.name === f.name && z.f.size === f.size)) { bad.push(`${f.name}: chosen already`); continue; } if (PT.z.length >= 20) { bad.push(`${f.name}: 20 ZIP files at a time`); continue; }
      const L = await peek(f).catch(() => null); if (!L) bad.push(`${f.name}: can’t be opened, create the ZIP file again`); else if (L.some(x => x.no === 'has a password')) bad.push(`${f.name}: has a password`); else if (!L.some(x => !x.no)) bad.push(`${f.name}: no document inside`); else PT.z.push({ f, in: L }); }
    PT.msg = ''; rerender(); if (bad.length) modal(bad.length === 1 ? 'One file was not added' : `${bad.length} files were not added`, `<ul>${bad.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`, { size: 'sm', foot: '<button class="btn primary" data-act="closeAll">Close</button>' }); };
  ACT.ptZip = el => { const fs = [...el.files]; el.value = ''; return takeZips(fs); };
  ACT.ptZdel = el => { PT.z.splice(+el.dataset.i, 1); rerender(); };
  const drop = e => e.target.closest && e.target.closest('#ptZdrop'); document.addEventListener('dragover', e => { if (drop(e)) e.preventDefault(); }); document.addEventListener('drop', e => { if (drop(e)) { e.preventDefault(); takeZips([...e.dataTransfer.files]); } });
  /* one after the other. A file that fails stays in the list, the others are sent */
  ACT.ptZgo = async () => { if (preview()) return; const Q = [...PT.z]; PT.busy = 'Starting…'; PT.msg = ''; rerender(); const say = t => { PT.busy = t; const p = $('#ptZp'); if (p) p.textContent = t; };
    const { docs, sent } = await sendZips(Q, PT.zn || '', say); PT.z = PT.z.filter(z => !sent.includes(z)); PT.busy = ''; PT.zips = null; const n = sent.length, left = PT.z.length; if (left) PT.msg = `${n ? `${wfPl(n, 'ZIP file')} sent. ` : ''}${wfPl(left, 'ZIP file')} could not be sent. Press Send to try again.`; else PT.zn = ''; rerender(); if (n) toast(`${wfPl(n, 'ZIP file')} sent to the CRT team: ${wfPl(docs, 'document')}`); };
  addEventListener('beforeunload', e => { if (PT.busy) e.preventDefault(); });
  document.addEventListener('input', e => { if (e.target.id === 'ptZn') PT.zn = e.target.value; });
  /* files of a case: PDF, image, Word or Excel up to 10 MB, or a ZIP file up to 40 MB */
  const OFFICE = /\.(docx?|xlsx?)$/i, okFile = (f, zipToo = true) => { const zip = /\.zip$/i.test(f.name), bad = !f.size ? 'is empty' : f.size > (zip ? 40 : 10) * 1048576 ? `is larger than ${zip ? 40 : 10} MB` : (zip && zipToo) || OFFICE.test(f.name) || /\.(pdf|png|jpe?g|webp|bmp|tiff?)$/i.test(f.name) ? '' : 'is not a PDF, photo, Word, Excel or ZIP file'; if (bad) toast(`${esc(f.name)} ${bad}`, 'warn'); return !bad; };
  document.addEventListener('input', e => { const x = e.target.closest && e.target.closest('[data-pt]'); if (x) { PT.f[x.dataset.pt] = x.value; delete PT.errs[x.dataset.pt]; } });
  ACT.ptWay = el => { PT.docs = el.value === '1'; PT.msg = ''; rerender(); };
  ACT.ptFile = el => { const fs = [...el.files].filter(x => okFile(x, false)), k = el.dataset.key; if (fs.length) { PT.files.set(k, [...(PT.files.get(k) || []), ...fs]); PT.msg = ''; rerender(); } };
  ACT.ptAll = async el => { const fs = [...el.files].filter(x => okFile(x)); for (const f of fs) { let inn = null; if (/\.zip$/i.test(f.name)) { inn = await peek(f).catch(() => null); if (!inn) { toast(`${esc(f.name)} can’t be opened. Create the ZIP file again.`, 'warn'); continue; } if (inn.some(x => x.no === 'has a password')) { toast(`${esc(f.name)} has a password. Send it without a password.`, 'warn'); continue; } if (!inn.some(x => !x.no)) { toast(`There is no document in ${esc(f.name)}`, 'warn'); continue; } } PT.all.push({ f, in: inn }); } PT.msg = ''; rerender(); };
  ACT.ptAllDel = el => { PT.all.splice(+el.dataset.i, 1); rerender(); };
  document.addEventListener('toggle', e => { if (e.target.id === 'ptSep') PT.sep = e.target.open; }, true);
  ACT.ptClear = el => { PT.files.delete(el.dataset.key); rerender(); };
  ACT.ptSend = async () => {
    if (preview()) return;
    const ck = wfChecks(code()), req = wfReq(ck), F = PT.docs ? [...PT.all.map(a => ({ key: 'doc:unsorted', f: a.f })), ...[...PT.files].flatMap(([key, L]) => L.map(f => ({ key, f })))] : [], none = PT.all.length ? [] : req.filter(d => PT.rules[d.key] === 'must' && !(PT.files.get(d.key) || []).length);
    if (PT.docs && !F.length) { PT.msg = 'Choose the ZIP file or the documents, or select “No, only the candidate’s details”.'; rerender(); return; }
    const go1 = async () => {
      PT.busy = 'Sharing…'; PT.msg = ''; rerender(); let id;
      try { const r = await SQ_BRIDGE.api('/portal/cases', { method: 'POST', body: { documents: PT.docs, fields: PT.f, checks: ck, req } }); id = r.record.k; SQ_BRIDGE.merge('CANDS', [r.record]); }
      catch (e) { PT.busy = ''; PT.errs = (e.body && e.body.fields) || {}; PT.msg = e.message; rerender(); return; }
      const bad = [], out = [];
      for (const [i, x] of F.entries()) { PT.busy = `Uploading ${i + 1} of ${F.length}…`; rerender(); try { const r = await SQ_BRIDGE.api(`/portal/cases/${id}/files`, { method: 'POST', body: { key: x.key, name: x.f.name, data: await deFileData(x.f) } }); out.push(...(r.skipped || [])); } catch (e) { bad.push(`${x.f.name}: ${e.message}`); } }
      const name = [PT.f.first, PT.f.last].filter(Boolean).join(' '); Object.assign(PT, { rows: null, f: {}, files: new Map(), all: [], sep: false, errs: {}, msg: '', busy: '' }); rerender(); scrollTo(0, 0);
      if (bad.length) modal('Some files were not uploaded', `<p>The case of ${esc(name)} was shared, but these files were not. Send them to your Voltech coordinator by email.</p><ul class="u-mt-6px">${bad.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`, { size: 'sm', foot: '<button class="btn primary" data-act="closeAll">Close</button>' }); else toast(`${esc(name)} was shared with Voltech. Case ID ${esc(id)}${out.length ? `. Left out, not a document: ${esc(out.join(', '))}` : ''}`);
    };
    if (PT.docs && none.length) cstConfirm('Some documents are missing', `Not chosen: ${none.map(d => esc(d.doc)).join(', ')}. You can share the case as it is; our team checks what is needed.`, 'Share the case', go1, { icon: 'file-warning', danger: false }); else go1();
  };
  /* sends ZIP files in parts, one after the other. A file that fails gets z.err, the others are sent. match: the server puts the documents into the cases by folder name */
  const sendZips = async (Q, note, say, match) => { const R = { docs: 0, sent: [], put: 0 };
    for (const [k, z] of Q.entries()) { const { f } = z, of = Q.length > 1 ? ` (${k + 1} of ${Q.length})` : ''; z.err = '';
      try {
        const { id, part } = await SQ_BRIDGE.api('/portal/zips', { method: 'POST', body: { name: f.name, size: f.size, note } }), n = Math.ceil(f.size / part);
        for (let i = 0; i < n; i++) { say(`Uploading ${f.name}${of}: ${Math.round(i / n * 100)} %. Keep this page open.`); const data = await deFileData(f.slice(i * part, (i + 1) * part)); for (let t = 0; ; t++) try { await SQ_BRIDGE.api(`/portal/zips/${id}/parts/${i}`, { method: 'PUT', body: { data } }); break; } catch (e) { if (t >= 2) throw e; await new Promise(ok => setTimeout(ok, 1500 * (t + 1))); } }
        say(`Checking ${f.name}${of}…`); const r = await SQ_BRIDGE.api(`/portal/zips/${id}/finish`, { method: 'POST', body: { match: !!match } }); R.docs += r.docs; R.put += r.put || 0; R.sent.push(z);
      } catch (e) { z.err = e.message; } }
    return R; };
  window.sqPortal = { PT, live, staff, code, org, load, peek, okFile, preview, sendZips, single, zips };
}
