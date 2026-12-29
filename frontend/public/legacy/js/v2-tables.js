/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Table customization — one system for every list in the app (December 2026)

   Every list gets the same toolbar:
     · Search box (filters the rows)          · Column filters — a filter box under each column header (TH filters)
     · Columns  — show / hide columns          · Presets  — save the current view (columns + filters) under a name,
                                                apply, update, rename or delete it; reuse it on the same list later
   The current view of each list is remembered (per user, in this browser) and comes back next time.

   Two kinds of tables get it:
     1. tables built with table()  (index.html: Candidate List, Batches table view, Client Master, Users …) — the toolbar,
        column filters and presets are part of table(); filtering runs on all rows, before paging.
     2. any other list table (<table class="t"> in the page: Batch List, Batch Allocation, Document Collection …) —
        the same toolbar is added above it and works on the rows shown.
   Not touched: tables inside forms (editable cells), the permission matrix and heatmaps, and tables marked data-tc="off". */

const TC_VER = 1;
/* icons used by the table tools and the mail additions (Lucide) */
Object.assign(ICONS, {
  'list-filter': '<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  'maximize-2': '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
  'minimize-2': '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/>',
  'folder-input': '<path d="M2 9V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-1"/><path d="M2 13h10"/><path d="m9 16 3-3-3-3"/>',
  'eraser': '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
  'folder-plus': '<path d="M12 10v6"/><path d="M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
});
const tcUser = () => { try { return (window.SQ_BRIDGE && SQ_BRIDGE.user && (SQ_BRIDGE.user.id || SQ_BRIDGE.user.email)) || (ROLES.find(r => r.id === S.role) || {}).person || 'me'; } catch (_) { return 'me'; } };
const tcStoreKey = () => `sq.tables.v${TC_VER}.${tcUser()}`;
let TCS = null;
const tcLoad = () => { if (TCS && TCS._u === tcUser()) return TCS; try { TCS = JSON.parse(SQ_STORE.getItem(tcStoreKey()) || 'null'); } catch (_) { TCS = null; } if (!TCS || typeof TCS !== 'object') TCS = { views: {}, presets: {} }; TCS.views = TCS.views || {}; TCS.presets = TCS.presets || {}; TCS._u = tcUser(); return TCS; };
let tcSaveT = 0;
const tcPersist = () => { clearTimeout(tcSaveT); tcSaveT = setTimeout(() => { try { const { _u, ...d } = tcLoad(); SQ_STORE.setItem(tcStoreKey(), JSON.stringify(d)); } catch (_) { } }, 250); };
const tcStrip = h => String(h == null ? '' : h).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const tcHash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const tcHasF = st => !!(st && (st.q || Object.values(st.thf || {}).some(Boolean) || Object.values(st.f || {}).some(Boolean) || (st.hid || []).length));
const tcBtn = (act, data, icn, label, on, badge) => `<button type="button" class="btn sm tc-b ${on ? 'on' : ''}" data-act="${act}" ${data} aria-pressed="${!!on}">${ic(icn, 'sm')}<span class="desk-only">${label}</span>${badge ? `<span class="tc-badge">${badge}</span>` : ''}</button>`;

/* ======================================================== 1 · table() tables ======================================================== */
/* saved view → the shape table() keeps in TBL[id] */
function tcRestore(id) {
  const v = tcLoad().views['tbl:' + id]; if (!v) return undefined;
  return { q: v.q || '', f: v.f || {}, sort: v.sort ?? null, dir: v.dir || 1, hid: new Set(v.hid || []), thf: v.thf || {}, thOpen: !!v.thOpen, ps: v.ps || 0, preset: v.preset || '' };
}
function tcSave(id) {
  const t = TBL[id]; if (!t || !t.cols) return;
  tcLoad().views['tbl:' + id] = { q: t.q || '', f: t.f || {}, sort: t.sort ?? null, dir: t.dir || 1, hid: [...(t.hid || [])], thf: t.thf || {}, thOpen: !!t.thOpen, ps: t.ps || 10, preset: t.preset || '' };
  tcPersist();
}
const tcColText = (c, r) => { try { return String(c.csv ? c.csv(r) : c.r ? tcStrip(c.r(r)) : r[c.k] ?? ''); } catch (_) { return String(r[c.k] ?? ''); } };
function tcThfFilter(t, rows) {
  const on = Object.entries(t.thf || {}).filter(([, v]) => String(v || '').trim()); if (!on.length) return rows;
  const cols = on.map(([k, v]) => [t.cols.find(c => c.k === k), String(v).trim().toLowerCase()]).filter(x => x[0]);
  return rows.filter(r => cols.every(([c, v]) => tcColText(c, r).toLowerCase().includes(v)));
}
/* the filter row under the headers */
function tcThRow(id, cols) {
  const t = TBL[id];
  return `<tr class="tc-thf">${t.bulk ? '<th class="cb"></th>' : ''}${cols.map(c => {
    if (!c.l || c.sort === false && !c.csv && !c.r) return '<th></th>';
    const vals = [...new Set(t.rows.map(r => tcColText(c, r)).filter(Boolean))]; const dl = vals.length <= 40 ? `tcdl-${id}-${c.k}` : '';
    return `<th><input class="input sm tc-in" data-tthf="${id}" data-k="${esc(c.k)}" value="${esc((t.thf || {})[c.k] || '')}" placeholder="Filter…" aria-label="Filter ${esc(tcStrip(c.l))}" ${dl ? `list="${dl}"` : ''} autocomplete="off">${dl ? `<datalist id="${dl}">${vals.sort().map(x => `<option value="${esc(x.slice(0, 80))}">`).join('')}</datalist>` : ''}</th>`;
  }).join('')}</tr>`;
}
/* toolbar buttons (replace table()'s old Columns button) */
function tcButtons(id) {
  const t = TBL[id] || {}, n = Object.values(t.thf || {}).filter(v => String(v || '').trim()).length, hid = (t.hid || new Set()).size;
  return `<span class="tc-tools">${tcBtn('tcThToggle', `data-t="${id}"`, 'list-filter', 'Column filters', t.thOpen, n || '')}${tcBtn('tcCols', `data-t="${id}"`, 'columns-3', 'Columns', hid, hid ? `−${hid}` : '')}${tcBtn('tcPresets', `data-t="${id}"`, 'bookmark', t.preset ? esc(t.preset) : 'Presets', !!t.preset)}</span>`;
}
let tcThfT = 0;
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset || !el.dataset.tthf) return;
  const id = el.dataset.tthf, t = TBL[id]; if (!t) return;
  t.thf = { ...(t.thf || {}), [el.dataset.k]: el.value }; t.page = 1;
  clearTimeout(tcThfT);
  tcThfT = setTimeout(() => {
    const k = el.dataset.k, pos = el.selectionStart;
    tRefresh(id);
    const again = $(`[data-tthf="${id}"][data-k="${CSS.escape(k)}"]`); if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (_) { } }
    const bar = $(`#tbl-${id} .tc-tools`); if (bar) bar.outerHTML = tcButtons(id);
  }, 220);
});
ACT.tcThToggle = el => {
  const id = el.dataset.t, t = TBL[id]; if (t) { t.thOpen = !t.thOpen; if (!t.thOpen) t.thf = {}; t.page = 1; tRefresh(id); const bar = $(`#tbl-${id} .tc-tools`); if (bar) bar.outerHTML = tcButtons(id); if (t.thOpen) $(`[data-tthf="${id}"]`)?.focus(); return; }
  const key = el.dataset.key; if (key) tcDomToggleTh(key);
};
ACT.tcCols = el => {
  const id = el.dataset.t;
  if (id) { const t = TBL[id]; menu(el, [{ h: 'Show columns' }, ...t.cols.filter(c => c.l).map(c => ({ l: tcStrip(c.l) || c.k, act: 'tcColT', data: `data-t="${id}" data-k="${esc(c.k)}"`, on: !t.hid.has(c.k) })), { l: 'Show all columns', act: 'tcColAll', data: `data-t="${id}"`, ic: 'eye' }]); return; }
  const key = el.dataset.key, st = tcDomState(key), heads = tcDomHeads(key);
  menu(el, [{ h: 'Show columns' }, ...heads.filter(Boolean).map(h => ({ l: h, act: 'tcColT', data: `data-key="${esc(key)}" data-h="${esc(h)}"`, on: !(st.hid || []).includes(h) })), { l: 'Show all columns', act: 'tcColAll', data: `data-key="${esc(key)}"`, ic: 'eye' }]);
};
ACT.tcColT = el => {
  const id = el.dataset.t;
  if (id) { const t = TBL[id], k = el.dataset.k; if (!t.hid.has(k) && t.cols.filter(c => c.l && !t.hid.has(c.k)).length <= 1) { toast('Keep at least one column', 'warn'); return; } t.hid.has(k) ? t.hid.delete(k) : t.hid.add(k); tRefresh(id); const bar = $(`#tbl-${id} .tc-tools`); if (bar) bar.outerHTML = tcButtons(id); $$('.menu').forEach(m => m.remove()); return; }
  const key = el.dataset.key, st = tcDomState(key), h = el.dataset.h, hid = new Set(st.hid || []);
  if (!hid.has(h) && tcDomHeads(key).filter(x => x && !hid.has(x)).length <= 1) { toast('Keep at least one column', 'warn'); return; }
  hid.has(h) ? hid.delete(h) : hid.add(h); st.hid = [...hid]; tcDomSave(key, st); tcScanNow(); $$('.menu').forEach(m => m.remove());
};
ACT.tcColAll = el => {
  const id = el.dataset.t;
  if (id) { TBL[id].hid = new Set(); tRefresh(id); const bar = $(`#tbl-${id} .tc-tools`); if (bar) bar.outerHTML = tcButtons(id); }
  else { const st = tcDomState(el.dataset.key); st.hid = []; tcDomSave(el.dataset.key, st); tcScanNow(); }
  $$('.menu').forEach(m => m.remove());
};

/* ======================================================== presets (both kinds) ======================================================== */
/* a preset = { name, hid, thf, q, f?, ps?, sort?, dir?, at } — saved per list */
const tcPKey = el => el.dataset.nc ? 'nc:grid' : el.dataset.t ? 'tbl:' + el.dataset.t : el.dataset.key;
function tcCurrent(pk) {
  if (pk === 'nc:grid') return { order: [...NCG.order], hid: [...NCG.hid], w: { ...NCG.w }, dens: NCG.dens, ps: NCG.ps, sort: NCG.sort, dir: NCG.dir, thf: { ...(S.ncThf || {}) }, af: { ...(S.ncAF || {}) }, q: S.clQ || '' };
  if (pk.startsWith('tbl:')) { const t = TBL[pk.slice(4)]; return { hid: [...t.hid], thf: { ...(t.thf || {}) }, q: t.q || '', f: { ...(t.f || {}) }, ps: t.ps, sort: t.sort, dir: t.dir }; }
  const st = tcDomState(pk); return { hid: [...(st.hid || [])], thf: { ...(st.thf || {}) }, q: st.q || '' };
}
function tcApply(pk, p) {
  if (pk === 'nc:grid') {
    const keys = NC_COLS.map(c => c.k);
    NCG = { ...NCG, order: [...(p.order || []).filter(k => keys.includes(k)), ...keys.filter(k => !(p.order || []).includes(k))], hid: (p.hid || []).filter(k => keys.includes(k)), w: p.w || {}, dens: p.dens || NCG.dens, ps: p.ps || NCG.ps, sort: p.sort || NCG.sort, dir: p.dir || NCG.dir, preset: p.name || '' };
    S.ncThf = { ...(p.thf || {}) }; NCG.thOpen = Object.values(S.ncThf).some(Boolean) || NCG.thOpen; S.ncAF = { ...(p.af || {}) }; S.clQ = p.q || '';
    ncGSave(); ncGridPage(1); rerender(); return;
  }
  if (pk.startsWith('tbl:')) {
    const id = pk.slice(4), t = TBL[id];
    t.hid = new Set((p.hid || []).filter(k => t.cols.some(c => c.k === k))); t.thf = { ...(p.thf || {}) }; t.thOpen = Object.values(t.thf).some(Boolean) || t.thOpen; t.q = p.q || ''; t.f = { ...(p.f || {}) };
    if (p.ps) t.ps = p.ps; if (p.sort !== undefined) { t.sort = p.sort; t.dir = p.dir || 1; } t.page = 1; t.preset = p.name || '';
    tcSave(id); rerender(); return;
  }
  const st = tcDomState(pk); st.hid = [...(p.hid || [])]; st.thf = { ...(p.thf || {}) }; st.q = p.q || ''; st.thOpen = Object.values(st.thf).some(Boolean) || st.thOpen; st.preset = p.name || '';
  tcDomSave(pk, st); $$(`.tc-bar[data-tckey="${CSS.escape(pk)}"]`).forEach(b => b.remove()); tcScanNow();
}
const tcSummary = p => { if (p.order) { const n = Object.values(p.thf || {}).filter(Boolean).length + Object.values(p.af || {}).filter(Boolean).length + (p.q ? 1 : 0); return `${(p.hid || []).length} hidden column${(p.hid || []).length === 1 ? '' : 's'}${n ? ` · ${n} filter${n === 1 ? '' : 's'}` : ''} · ${p.dens || ''} · ${p.ps || ''} per page`; } const n = Object.values(p.thf || {}).filter(Boolean).length + Object.values(p.f || {}).filter(Boolean).length + (p.q ? 1 : 0); return `${(p.hid || []).length ? `${p.hid.length} hidden column${p.hid.length === 1 ? '' : 's'}` : 'All columns'}${n ? ` · ${n} filter${n === 1 ? '' : 's'}` : ''}`; };
const tcGetP = pk => pk === 'nc:grid' ? NCG.preset || '' : pk.startsWith('tbl:') ? (TBL[pk.slice(4)] || {}).preset || '' : tcDomState(pk).preset || '';
const tcSetP = (pk, name) => { if (pk === 'nc:grid') { NCG.preset = name; ncGSave(); } else if (pk.startsWith('tbl:')) { const t = TBL[pk.slice(4)]; if (t) { t.preset = name; tcSave(pk.slice(4)); } } else { const st = tcDomState(pk); st.preset = name; tcDomSave(pk, st); } };
const tcReopen = pk => ACT.tcPresets({ dataset: pk === 'nc:grid' ? { nc: '1' } : pk.startsWith('tbl:') ? { t: pk.slice(4) } : { key: pk } });
const tcAfter = pk => { if (pk === 'nc:grid' || pk.startsWith('tbl:')) rerender(); else { $$(`.tc-bar[data-tckey="${CSS.escape(pk)}"]`).forEach(b => b.remove()); tcScanNow(); } };
ACT.tcPresets = el => {
  const pk = tcPKey(el), list = tcLoad().presets[pk] || [], cur = tcGetP(pk);
  modal('Table presets', `
    <p class="faint small u-mb-10px">A preset saves which columns are shown and the filters. Apply it whenever you open this list.</p>
    ${list.length ? `<div class="tc-plist">${list.map((p, i) => `<div class="tc-p ${p.name === cur ? 'on' : ''}"><div class="grow"><b>${esc(p.name)}</b>${p.name === cur ? ` ${tchip('In use', 'ok')}` : ''}<small class="faint" style="display:block">${esc(tcSummary(p))}</small></div>
      <div class="row tight">${btn('Apply', { c: 'xs primary', act: 'tcPApply', data: `data-pk="${esc(pk)}" data-i="${i}"` })}${btn('Update', { c: 'xs', ic: 'refresh-cw', act: 'tcPUpdate', data: `data-pk="${esc(pk)}" data-i="${i}" title="Save the current view into this preset"` })}${btn('Rename', { c: 'xs ghost', act: 'tcPRename', data: `data-pk="${esc(pk)}" data-i="${i}"` })}<button class="btn xs ghost icon" data-act="tcPDel" data-pk="${esc(pk)}" data-i="${i}" title="Delete preset" aria-label="Delete ${esc(p.name)}">${ic('trash-2', 'sm')}</button></div></div>`).join('')}</div>`
      : `<div class="callout u-mb-3">${ic('bookmark')}<div>No presets yet for this list.</div></div>`}
    <div class="fieldset u-mt-14px"><legend>Save the current view as a new preset</legend>
      <div class="row tight" style="align-items:flex-end;gap:8px"><div class="grow">${field('Preset name', `<input class="input" id="tcPName" maxlength="40" placeholder="e.g. My open batches">`)}</div>${btn('Save preset', { c: 'primary', ic: 'plus', act: 'tcPNew', data: `data-pk="${esc(pk)}"` })}</div>
      <p class="faint tiny u-mt-3">Current view: ${esc(tcSummary(tcCurrent(pk)))}</p></div>`,
    { sub: 'Columns and filters for this list', foot: `<button class="btn ghost" data-act="tcReset" data-pk="${esc(pk)}">${ic('rotate-ccw', 'sm')}Reset to default view</button><button class="btn" data-act="closeAll">Close</button>` });
};
ACT.tcPReopen = el => tcReopen(el.dataset.pk);
const tcPList = pk => (tcLoad().presets[pk] = tcLoad().presets[pk] || []);
ACT.tcPNew = el => {
  const pk = el.dataset.pk, inp_ = $('#tcPName'), name = (inp_.value || '').trim();
  const fl = inp_.closest('.field'), err = m => { fl.classList.add('bad'); fl.querySelector('.err')?.remove(); fl.insertAdjacentHTML('beforeend', `<span class="err">${esc(m)}</span>`); inp_.focus(); };
  if (!name) return err('Give the preset a name');
  if (tcPList(pk).some(p => p.name.toLowerCase() === name.toLowerCase())) return err('A preset with this name already exists — use Update on it instead');
  if (tcPList(pk).length >= 20) return err('Up to 20 presets per list — delete one first');
  tcPList(pk).push({ name, ...tcCurrent(pk), at: Date.now() }); tcPersist(); tcSetP(pk, name);
  closeAll(true); toast(`Preset “${esc(name)}” saved`); tcAfter(pk);
};
ACT.tcPApply = el => { const p = tcPList(el.dataset.pk)[+el.dataset.i]; if (!p) return; closeAll(true); tcApply(el.dataset.pk, p); toast(`Preset “${esc(p.name)}” applied`); };
ACT.tcPUpdate = el => { const L = tcPList(el.dataset.pk), i = +el.dataset.i; if (!L[i]) return; L[i] = { ...L[i], ...tcCurrent(el.dataset.pk), at: Date.now() }; tcPersist(); toast(`Preset “${esc(L[i].name)}” updated with the current view`); tcReopen(el.dataset.pk); };
ACT.tcPRename = el => {
  const pk = el.dataset.pk, L = tcPList(pk), i = +el.dataset.i, p = L[i]; if (!p) return;
  const row = el.closest('.tc-p'); row.innerHTML = `<div class="grow"><input class="input sm" id="tcRn" value="${esc(p.name)}" maxlength="40" aria-label="New name"></div><div class="row tight">${btn('Save', { c: 'xs primary', act: 'tcPRenameOk', data: `data-pk="${esc(pk)}" data-i="${i}"` })}${btn('Cancel', { c: 'xs ghost', act: 'tcPReopen', data: `data-pk="${esc(pk)}"` })}</div>`;
  $('#tcRn').focus(); $('#tcRn').select();
};
ACT.tcPRenameOk = el => {
  const pk = el.dataset.pk, L = tcPList(pk), i = +el.dataset.i, name = ($('#tcRn').value || '').trim();
  if (!name) { toast('Give the preset a name', 'warn'); return; }
  if (L.some((p, j) => j !== i && p.name.toLowerCase() === name.toLowerCase())) { toast('A preset with this name already exists', 'warn'); return; }
  const old = L[i].name; L[i].name = name; tcPersist(); if (tcGetP(pk) === old) tcSetP(pk, name);
  tcReopen(pk);
};
ACT.tcPDel = el => {
  const pk = el.dataset.pk, L = tcPList(pk), i = +el.dataset.i, p = L[i]; if (!p) return;
  const row = el.closest('.tc-p');
  row.innerHTML = `<div class="grow small">Delete <b>${esc(p.name)}</b>? This can’t be undone.</div><div class="row tight">${btn('Delete', { c: 'xs danger', act: 'tcPDelOk', data: `data-pk="${esc(pk)}" data-i="${i}"` })}${btn('Keep', { c: 'xs ghost', act: 'tcPReopen', data: `data-pk="${esc(pk)}"` })}</div>`;
};
ACT.tcPDelOk = el => {
  const pk = el.dataset.pk, L = tcPList(pk), i = +el.dataset.i, p = L.splice(i, 1)[0]; tcPersist();
  if (tcGetP(pk) === p.name) tcSetP(pk, '');
  toast(`Preset “${esc(p.name)}” deleted`); if (pk.startsWith('tbl:') || pk === 'nc:grid') rerender(); tcReopen(pk);
};
ACT.tcReset = el => {
  const pk = el.dataset.pk; closeAll(true);
  if (pk === 'nc:grid') { NCG = { ...NCG_DEF(), thOpen: false, preset: '' }; S.ncThf = {}; S.ncAF = {}; S.clQ = ''; ncGSave(); ncGridPage(1); rerender(); }
  else if (pk.startsWith('tbl:')) { const id = pk.slice(4), t = TBL[id]; t.hid = new Set(); t.thf = {}; t.thOpen = false; t.q = ''; t.f = {}; t.preset = ''; t.page = 1; tcSave(id); rerender(); }
  else { tcDomSave(pk, {}); $$(`.tc-bar[data-tckey="${CSS.escape(pk)}"]`).forEach(b => b.remove()); tcScanNow(); }
  toast('Back to the default view');
};

/* ======================================================== 2 · other list tables (DOM) ======================================================== */
const TC_DOM = { heads: {} };
const tcDomState = key => { const v = tcLoad().views[key]; return v ? { ...v } : {}; };
const tcDomSave = (key, st) => { tcLoad().views[key] = st; tcPersist(); };
const tcDomHeads = key => TC_DOM.heads[key] || [];
const tcHeadCells = tb => { const r = tb.tHead && tb.tHead.rows[0]; return r ? [...r.cells] : []; };
const tcEligible = tb => {
  if (tb.closest('.tblcard,[data-tc="off"],.modal,.drawer') || !tb.classList.contains('t') || tb.matches('.matrix,.heat')) return false;
  const hc = tcHeadCells(tb); if (hc.length < 3 || !tb.tBodies[0]) return false;
  if (tb.tBodies[0].querySelector('input:not([type=checkbox]):not([type=file]),select,textarea')) return false;   // editable grid
  return true;
};
const tcDataRows = (tb, n) => [...tb.tBodies[0].rows].filter(r => !r.classList.contains('tc-none') && r.cells.length === n && ![...r.cells].some(c => c.colSpan > 1));
function tcDomKey(tb) {
  if (tb.dataset.tckey) return tb.dataset.tckey;
  const heads = tcHeadCells(tb).map(c => tcStrip(c.textContent).replace(/[▲▼↕]/g, '').trim());
  const key = `dom:${S.route}:${tcHash(heads.join('|'))}`;
  TC_DOM.heads[key] = heads; tb.dataset.tckey = key; return key;
}
function tcDomBar(key, st, shown, total) {
  const n = Object.values(st.thf || {}).filter(v => String(v || '').trim()).length, hid = (st.hid || []).length;
  return `<div class="tc-bar" data-tckey="${esc(key)}"><div class="input-ic tc-q">${ic('search', 'sm')}<input class="input sm" data-tcq="${esc(key)}" value="${esc(st.q || '')}" placeholder="Search this list…" aria-label="Search this list"></div>
    <span class="tc-tools">${tcBtn('tcThToggle', `data-key="${esc(key)}"`, 'list-filter', 'Column filters', st.thOpen, n || '')}${tcBtn('tcCols', `data-key="${esc(key)}"`, 'columns-3', 'Columns', hid, hid ? `−${hid}` : '')}${tcBtn('tcPresets', `data-key="${esc(key)}"`, 'bookmark', st.preset ? esc(st.preset) : 'Presets', !!st.preset)}</span>
    <span class="tc-count faint small">${shown === total ? `${total} ${total === 1 ? 'row' : 'rows'}` : `${shown} of ${total} rows`}</span></div>`;
}
function tcDomApply(tb) {
  const key = tcDomKey(tb), st = tcDomState(key), heads = tcDomHeads(key), n = heads.length;
  const hidIdx = new Set((st.hid || []).map(h => heads.indexOf(h)).filter(i => i >= 0));
  /* filter row */
  let fr = tb.tHead.querySelector('tr.tc-thf');
  if (st.thOpen && !fr) {
    tb.tHead.insertAdjacentHTML('beforeend', `<tr class="tc-thf">${heads.map((h, i) => h ? `<th><input class="input sm tc-in" data-tcth="${esc(key)}" data-i="${i}" value="${esc((st.thf || {})[h] || '')}" placeholder="Filter…" aria-label="Filter ${esc(h)}" autocomplete="off"></th>` : '<th></th>').join('')}</tr>`);
    fr = tb.tHead.querySelector('tr.tc-thf');
  } else if (!st.thOpen && fr) { fr.remove(); fr = null; }
  /* columns */
  [...tb.tHead.rows].forEach(r => { if (r.cells.length === n) [...r.cells].forEach((c, i) => { const want = hidIdx.has(i) ? 'none' : ''; if (c.style.display !== want) c.style.display = want; }); });
  const rows = tcDataRows(tb, n);
  rows.forEach(r => [...r.cells].forEach((c, i) => { const want = hidIdx.has(i) ? 'none' : ''; if (c.style.display !== want) c.style.display = want; }));
  /* rows */
  const q = String(st.q || '').trim().toLowerCase(), thf = Object.entries(st.thf || {}).map(([h, v]) => [heads.indexOf(h), String(v || '').trim().toLowerCase()]).filter(([i, v]) => i >= 0 && v);
  let shown = 0;
  rows.forEach(r => {
    const txt = i => (r.cells[i].innerText || r.cells[i].textContent || '').toLowerCase();
    const ok = (!q || [...r.cells].some((c, i) => !hidIdx.has(i) && txt(i).includes(q))) && thf.every(([i, v]) => txt(i).includes(v));
    const want = ok ? '' : 'none'; if (r.style.display !== want) r.style.display = want; if (ok) shown++;
  });
  let none = tb.tBodies[0].querySelector('tr.tc-none');
  if (rows.length && !shown && !none) tb.tBodies[0].insertAdjacentHTML('beforeend', `<tr class="tc-none"><td colspan="${n}" class="faint small" style="padding:18px 14px">No rows match these filters. <button type="button" class="btn xs" data-act="tcClear" data-key="${esc(key)}">Clear filters</button></td></tr>`);
  else if ((shown || !rows.length) && none) none.remove();
  /* toolbar */
  const host = tb.closest('.tbl-wrap') || tb;
  let bar = host.previousElementSibling && host.previousElementSibling.classList.contains('tc-bar') ? host.previousElementSibling : null;
  if (!bar) { host.insertAdjacentHTML('beforebegin', tcDomBar(key, st, shown, rows.length)); }
  else { const cnt = bar.querySelector('.tc-count'), t = shown === rows.length ? `${rows.length} ${rows.length === 1 ? 'row' : 'rows'}` : `${shown} of ${rows.length} rows`; if (cnt && cnt.textContent !== t) cnt.textContent = t; }
}
function tcDomToggleTh(key) { const st = tcDomState(key); st.thOpen = !st.thOpen; if (!st.thOpen) st.thf = {}; tcDomSave(key, st); $$(`.tc-bar[data-tckey="${CSS.escape(key)}"]`).forEach(b => b.remove()); tcScanNow(); if (st.thOpen) $(`[data-tcth="${CSS.escape(key)}"]`)?.focus(); }
ACT.tcClear = el => { const key = el.dataset.key, st = tcDomState(key); st.q = ''; st.thf = {}; tcDomSave(key, st); $$(`.tc-bar[data-tckey="${CSS.escape(key)}"]`).forEach(b => b.remove()); $$(`[data-tcth="${CSS.escape(key)}"]`).forEach(x => { x.value = ''; }); tcScanNow(); };
document.addEventListener('input', e => {
  const el = e.target, key = el.dataset && (el.dataset.tcq || el.dataset.tcth); if (!key) return;
  const st = tcDomState(key);
  if (el.dataset.tcq) st.q = el.value; else { const h = tcDomHeads(key)[+el.dataset.i]; st.thf = { ...(st.thf || {}), [h]: el.value }; }
  tcDomSave(key, st);
  $$('table[data-tckey]').filter(t => t.dataset.tckey === key).forEach(tcDomApply);
  const b = $(`.tc-bar[data-tckey="${CSS.escape(key)}"] .tc-tools`), n = Object.values(st.thf || {}).filter(v => String(v || '').trim()).length;
  if (b) { const f = b.querySelector('[data-act="tcThToggle"] .tc-badge'); if (f) f.textContent = n || ''; else if (n) b.querySelector('[data-act="tcThToggle"]').insertAdjacentHTML('beforeend', `<span class="tc-badge">${n}</span>`); }
});
function tcScanNow() { const m = document.getElementById('main'); if (!m) return; m.querySelectorAll('table.t').forEach(tb => { if (tcEligible(tb)) { try { tcDomApply(tb); } catch (e) { console.warn('table tools', e); } } }); }
{
  let raf = 0;
  const start = () => { const m = document.getElementById('main'); if (!m) { setTimeout(start, 200); return; } new MutationObserver(() => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; tcScanNow(); }); }).observe(m, { childList: true, subtree: true }); tcScanNow(); };
  start();
}

/* ======================================================== 3 · Candidate List grid (newcase.js) ======================================================== */
/* it keeps its own column drawer (order, width, density); column filters and presets work the same as everywhere else */
S.ncThf = S.ncThf || {};
function tcNcButtons() { const n = Object.values(S.ncThf || {}).filter(v => String(v || '').trim()).length; return tcBtn('tcNcTh', '', 'list-filter', 'Column filters', NCG.thOpen, n || ''); }
function tcNcPresetBtn() { return tcBtn('tcPresets', 'data-nc="1"', 'bookmark', NCG.preset ? esc(NCG.preset) : 'Presets', !!NCG.preset); }
function tcNcThRow(cols) {
  return `<tr class="tc-thf"><th class="cb"></th>${cols.map(c => `<th><input class="input sm tc-in" data-tcnc="${c.k}" value="${esc(S.ncThf[c.k] || '')}" placeholder="Filter…" aria-label="Filter ${esc(c.l)}" autocomplete="off"></th>`).join('')}<th></th></tr>`;
}
ACT.tcNcTh = () => { NCG.thOpen = !NCG.thOpen; if (!NCG.thOpen) S.ncThf = {}; ncGSave(); ncGridPage(1); const g = $('#ncGrid'); if (g) g.innerHTML = ncGridHTML(); if (NCG.thOpen) $('[data-tcnc]')?.focus(); };
{
  const base = ncGRows;
  ncGRows = function () {
    const rows = base(), on = Object.entries(S.ncThf || {}).filter(([, v]) => String(v || '').trim()); if (!on.length) return rows;
    const f = on.map(([k, v]) => [NC_COLS.find(c => c.k === k), String(v).trim().toLowerCase()]).filter(x => x[0]);
    return rows.filter(r => f.every(([c, v]) => String(c.x ? c.x(r) : tcStrip(c.r(r))).toLowerCase().includes(v)));
  };
}
let tcNcT = 0;
document.addEventListener('input', e => {
  const el = e.target, k = el.dataset && el.dataset.tcnc; if (!k) return;
  S.ncThf = { ...S.ncThf, [k]: el.value }; clearTimeout(tcNcT);
  tcNcT = setTimeout(() => { const pos = el.selectionStart; ncGridPage(1); ncGB(); const a = $(`[data-tcnc="${CSS.escape(k)}"]`); if (a) { a.focus(); try { a.setSelectionRange(pos, pos); } catch (_) { } } const b = $('[data-act="tcNcTh"]'); if (b) b.outerHTML = tcNcButtons(); }, 220);
});
