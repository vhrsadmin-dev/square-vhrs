/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* =====================================================================
   Square · Master Setup → Forms · full-screen template editor + preview
   Builders: Standard / Hybrid (form canvas), Spreadsheet (SSX), Checklist,
   Document. Tabs: Design · Logic · Mapping · Clients & assignment ·
   Versions · Settings. Preview never creates submissions or records.
   ===================================================================== */

const FB = { open: false, t: null, W: null, tab: 'design', dirty: false, undo: [], redo: [], sel: null, left: true, right: true, libQ: '', drag: null, lastKey: null, lastAt: 0, docFocus: null, docRange: null };
const FB_TABS = [['design', 'Design', 'layout-template'], ['logic', 'Logic', 'workflow'], ['mapping', 'Mapping', 'link-2'], ['clients', 'Clients & assignment', 'building-2'], ['versions', 'Versions', 'history'], ['settings', 'Settings', 'settings']];
const FT_OPS = [['eq', 'is'], ['ne', 'is not'], ['has', 'contains'], ['empty', 'is empty'], ['filled', 'is not empty'], ['gt', 'is greater than'], ['lt', 'is less than'], ['checked', 'is checked']];
const FT_ACTS = [['show', 'Show field'], ['hide', 'Hide field'], ['require', 'Make field required'], ['optional', 'Make field optional'], ['readonly', 'Make field read-only'], ['editable', 'Make field editable'], ['showSection', 'Show section'], ['hideSection', 'Hide section'], ['requireAttach', 'Require attachment'], ['setValue', 'Set calculated value']];
const FB_SEC_ACTS = new Set(['showSection', 'hideSection']);
const fbFmt = () => FB.t.fmt;
const fbBody = () => FB.W.data.body;
const fbIsForm = () => ['standard', 'hybrid'].includes(fbFmt());
const fbAllFields = () => fbIsForm() ? fbBody().sections.flatMap(s => s.fields.map(f => ({ f, s }))) : [];
const fbFind = id => { if (fbIsForm()) { for (const s of fbBody().sections) { const i = s.fields.findIndex(f => f.id === id); if (i >= 0) return { f: s.fields[i], s, i }; } } return null; };
const fbSecOf = id => fbBody().sections.find(s => s.id === id);
const fbItemFind = id => { for (const s of fbBody().sections) { const i = s.items.findIndex(x => x.id === id); if (i >= 0) return { it: s.items[i], s, i }; } return null; };
const fbBlockFind = id => { const i = fbBody().blocks.findIndex(b => b.id === id); return i >= 0 ? { b: fbBody().blocks[i], i } : null; };

/* ---------- open / close / history ---------- */
function fbOpen(id, tab = 'design') {
  const t = ftBy(id); if (!t) { try { sessionStorage.removeItem('sq.ft.open'); } catch (e) { } return toast('That template no longer exists', 'warn'); }
  Object.assign(FB, { open: true, t, tab, dirty: false, undo: [], redo: [], sel: null, libQ: '', drag: null, lastKey: null, docFocus: null });
  FB.W = { meta: { name: t.name, vt: t.vt, services: [...(t.services || [])], purpose: t.purpose, scope: t.scope, clients: [...t.clients], desc: t.desc || '' }, data: ftClone(t.data), assign: ftClone(t.assign) };
  FB.left = FB.right = innerWidth > 1180;
  try { sessionStorage.setItem('sq.ft.open', id); } catch (e) { }
  let root = $('#fbRoot');
  if (!root) { root = document.createElement('div'); root.id = 'fbRoot'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); document.body.appendChild(root); fbBind(root); }
  root.setAttribute('aria-label', `Template editor · ${t.name}`); root.hidden = false; root.className = 'fb'; document.documentElement.classList.add('fb-on');
  fbRender();
  setTimeout(() => { const n = $('#fbName'); n && n.focus({ preventScroll: true }); }, 40);
}
function fbClose(force, then) {
  if (FB.dirty && !force) {
    modal('Leave without saving?', `<p class="muted">You have unsaved changes to <b>${esc(FB.W.meta.name)}</b>.</p>`, { size: 'sm', foot: `<button class="btn" data-act="closeAll">Keep editing</button><button class="btn danger" data-act="fbDiscard">Discard changes</button><button class="btn primary" data-act="fbSaveClose">Save draft</button>` });
    FB._then = then; return;
  }
  FB.open = false; FB.dirty = false; const root = $('#fbRoot'); if (root) { root.hidden = true; root.innerHTML = ''; }
  document.documentElement.classList.remove('fb-on'); try { sessionStorage.removeItem('sq.ft.open'); } catch (e) { }
  SSX.root = null; ftRerenderList(); then && then();
}
function fbMut(fn, key) {
  const snap = JSON.stringify(FB.W), now = Date.now();
  fn();
  if (JSON.stringify(FB.W) === snap) return false;
  if (!(key && key === FB.lastKey && now - FB.lastAt < 1000)) { FB.undo.push(snap); if (FB.undo.length > 120) FB.undo.shift(); }
  FB.lastKey = key || null; FB.lastAt = now; FB.redo = []; FB.dirty = true; fbSync(); return true;
}
function fbExtChange(beforeSheets) { if (beforeSheets == null) return; const w = JSON.parse(JSON.stringify(FB.W)); w.data.body.sheets = JSON.parse(beforeSheets); FB.undo.push(JSON.stringify(w)); if (FB.undo.length > 120) FB.undo.shift(); FB.redo = []; FB.lastKey = null; FB.dirty = true; fbSync(); }
function fbUndo() { if (!FB.undo.length) return toast('Nothing to undo', 'info'); FB.redo.push(JSON.stringify(FB.W)); FB.W = JSON.parse(FB.undo.pop()); FB.dirty = true; FB.lastKey = null; fbRender(); }
function fbRedo() { if (!FB.redo.length) return toast('Nothing to redo', 'info'); FB.undo.push(JSON.stringify(FB.W)); FB.W = JSON.parse(FB.redo.pop()); FB.dirty = true; FB.lastKey = null; fbRender(); }
function fbSync() {
  const st = $('#fbState'); if (st) st.innerHTML = FB.dirty ? `<span class="fb-dirty">${ic('circle-dot', 'sm')}Unsaved</span>` : `<span class="fb-saved">${ic('check', 'sm')}Saved</span>`;
  const u = $('#fbUndo'), r = $('#fbRedo'); if (u) u.disabled = !FB.undo.length; if (r) r.disabled = !FB.redo.length;
}
function fbUniqKey(f, ignore) {
  const keys = new Set(fbAllFields().filter(x => x.f !== ignore && x.f.id !== f.id).map(x => x.f.key));
  let k = ftSlug(f.key || f.label), base = k, n = 2; while (keys.has(k)) k = `${base}_${n++}`; f.key = k;
}

/* ---------- save / activate ---------- */
function fbSave(o = {}) {
  const t = FB.t, W = FB.W, m = W.meta;
  if (!m.name.trim()) { toast('Give the template a name before saving', 'warn'); FB.tab = 'settings'; fbRender(); return false; }
  if (m.scope === 'Client' && !m.clients.length) { toast('A client-specific template needs at least one client', 'warn'); FB.tab = 'clients'; fbRender(); return false; }
  if (fbIsForm()) { const keys = fbAllFields().filter(x => !FT_LAYOUT.has(x.f.type)).map(x => x.f.key), dup = [...new Set(keys.filter((k, i) => keys.indexOf(k) !== i))]; if (dup.length) { toast(`Field keys must be unique: ${esc(dup.join(', '))}`, 'warn'); return false; } }
  const latest = ftLatest(t), at = ftNow(), by = ftWho();
  let note = 'Draft saved', newV = null;
  if (latest.state === 'Draft') { latest.data = ftClone(W.data); latest.at = at; latest.by = by; }
  else if (latest.state === 'Active' && !(latest.cases > 0)) { latest.data = ftClone(W.data); latest.at = at; latest.by = by; note = `Updated v${latest.v} (not yet used by any case)`; }
  else { newV = ftBump(latest.v); t.versions.push({ v: newV, state: 'Draft', at, by, note: `Changes after v${latest.v}`, cases: 0, data: ftClone(W.data) }); t.version = newV; note = `Draft v${newV} created — v${latest.v} stays ${latest.state.toLowerCase()} for existing cases`; }
  Object.assign(t, { name: m.name.trim(), vt: m.vt, services: [...m.services], purpose: m.purpose, scope: m.scope, clients: m.scope === 'Client' ? [...m.clients] : [], desc: m.desc, assign: ftClone(W.assign), data: ftClone(W.data), modified: at, by });
  ftLog(t, newV ? 'Version created' : 'Draft saved', note);
  if (!ftSave()) return false;
  FB.dirty = false; fbSync();
  if (!o.quiet) toast(newV ? `Saved as draft <b>v${newV}</b> · v${latest.v} keeps serving its ${latest.cases} case${latest.cases === 1 ? '' : 's'}` : `${esc(t.name)} saved`);
  if (!o.noRender) fbRender();
  return true;
}
Object.assign(ACT, {
  fbClose: () => fbClose(),
  fbDiscard: () => { closeAll(true); const then = FB._then; FB._then = null; fbClose(true, then); },
  fbSaveClose: () => { closeAll(true); const then = FB._then; FB._then = null; if (fbSave({ noRender: true })) fbClose(true, then); },
  fbSave: () => fbSave(),
  fbActivate: () => { if (FB.dirty && !fbSave({ quiet: true, noRender: true })) return; ftActivateT(FB.t, () => fbRender()); fbRender(); },
  fbDeactivate: () => ftDeactivateT(FB.t, () => fbRender()),
  fbUndo: () => fbIsSheetDesign() ? ssUndo() : fbUndo(),
  fbRedo: () => fbIsSheetDesign() ? ssRedo() : fbRedo(),
  fbTab: el => { FB.tab = el.dataset.v; FB.sel = FB.tab === 'design' ? FB.sel : FB.sel; fbRender(); },
  fbPanel: el => { FB[el.dataset.v] = !FB[el.dataset.v]; const g = $('.fb-3'); if (g) { g.classList.toggle('no-l', !FB.left); g.classList.toggle('no-r', !FB.right); } $$('[data-act="fbPanel"]').forEach(b => b.setAttribute('aria-pressed', FB[b.dataset.v])); },
  fbPreview: () => pvOpen({ name: FB.W.meta.name, fmt: fbFmt(), data: ftClone(FB.W.data), code: FB.t.code, v: ftLatest(FB.t).v, clients: FB.W.meta.clients, note: FB.dirty ? 'Includes unsaved changes' : '' }),
  fbRestoreVer: el => { const v = FB.t.versions.find(x => x.v === el.dataset.v); if (!v) return; fbMut(() => { FB.W.data = ftClone(v.data); }); FB.tab = 'design'; FB.sel = null; fbRender(); toast(`v${v.v} content loaded into the editor — <b>Save draft</b> to keep it as a new version`, 'info'); },
});
const fbIsSheetDesign = () => FB.open && fbFmt() === 'sheet' && FB.tab === 'design';

/* ---------- shell ---------- */
function fbRender() {
  const root = $('#fbRoot'); if (!root || !FB.open) return;
  const t = FB.t, W = FB.W, f = FT_FMT[t.fmt], latest = ftLatest(t), live = ftLive(t);
  const banner = latest.state !== 'Draft' && latest.cases > 0 ? `<div class="fb-banner">${ic('info', 'sm')}<span>v${latest.v} is <b>${latest.state.toLowerCase()}</b> and used by <b>${latest.cases}</b> case${latest.cases === 1 ? '' : 's'}. Saving creates draft <b>v${ftBump(latest.v)}</b>; those cases keep v${latest.v}.</span></div>`
    : t.status === 'Active' && latest.state === 'Draft' && live ? `<div class="fb-banner">${ic('git-branch-plus', 'sm')}<span>Editing draft <b>v${latest.v}</b>. v${live.v} stays active until you activate this draft.</span></div>` : '';
  root.innerHTML = `<header class="fb-top">
    <button class="btn sm ghost icon" data-act="fbClose" title="Back to Form Templates" aria-label="Back to Form Templates">${ic('arrow-left', 'sm')}</button>
    <span class="fb-ic f-${t.fmt}" aria-hidden="true">${ic(f.ic, 'sm')}</span>
    <div class="fb-title"><input class="fb-name" id="fbName" value="${esc(W.meta.name)}" aria-label="Template name" maxlength="120" spellcheck="false"><div class="fb-sub"><span>${f.short}</span><i aria-hidden="true">·</i><span>v${latest.v}</span>${tchip(latest.state === 'Draft' ? 'Draft' : t.status, FT_STATE_TONE[latest.state === 'Draft' ? 'Draft' : t.status])}<span id="fbState"></span></div></div>
    <nav class="fb-tabs" role="tablist" aria-label="Editor sections">${FB_TABS.map(([k, l, i]) => `<button role="tab" aria-selected="${FB.tab === k}" class="${FB.tab === k ? 'on' : ''}" data-act="fbTab" data-v="${k}">${ic(i, 'sm')}<span>${l}</span></button>`).join('')}</nav>
    <div class="fb-acts">
      <button class="btn sm ghost icon" id="fbUndo" data-act="fbUndo" title="Undo (Ctrl+Z)" aria-label="Undo">${ic('undo-2', 'sm')}</button><button class="btn sm ghost icon" id="fbRedo" data-act="fbRedo" title="Redo (Ctrl+Y)" aria-label="Redo">${ic('redo-2', 'sm')}</button>
      ${btn('<span class="desk-only">Preview</span>', { c: 'sm', ic: 'eye', act: 'fbPreview', title: 'Preview with sample data' })}
      ${btn('Save draft', { c: 'sm', ic: 'save', act: 'fbSave' })}
      ${latest.state === 'Draft' || t.status !== 'Active' ? btn('Activate', { c: 'sm primary', ic: 'power', act: 'fbActivate' }) : btn('Deactivate', { c: 'sm', ic: 'circle-pause', act: 'fbDeactivate' })}
    </div>
  </header>${banner}
  <div class="fb-body tab-${FB.tab}" id="fbBody">${fbTabBody()}</div>`;
  fbSync();
  if (FB.tab === 'design' && t.fmt === 'sheet') fbMountSheet();
}
function fbTabBody() {
  switch (FB.tab) {
    case 'logic': return fbLogicHTML();
    case 'mapping': return fbMappingHTML();
    case 'clients': return fbClientsHTML();
    case 'versions': return fbVersionsTab();
    case 'settings': return fbSettingsHTML();
  }
  const fmt = fbFmt();
  const left = fmt === 'checklist' ? fbChkLib() : fmt === 'document' ? fbDocLib() : fmt === 'sheet' ? fbSheetLib() : fbLibHTML();
  const center = fmt === 'checklist' ? fbChkCanvas() : fmt === 'document' ? fbDocCanvas() : fmt === 'sheet' ? '<div id="fbSS" class="fb-ss"></div>' : fbCanvasHTML();
  const right = fmt === 'sheet' ? '' : `<aside class="fb-r" id="fbProps" aria-label="Properties">${fbPropsHTML()}</aside>`;
  return `<div class="fb-3 ${FB.left ? '' : 'no-l'} ${FB.right || fmt === 'sheet' ? '' : 'no-r'} ${fmt === 'sheet' ? 'sheet' : ''}">
    <aside class="fb-l" id="fbLib" aria-label="${fmt === 'sheet' ? 'Cell types and functions' : 'Library'}">${left}</aside>
    <main class="fb-c"><div class="fb-cbar"><button class="btn xs ghost" data-act="fbPanel" data-v="left" aria-pressed="${FB.left}">${ic('panel-left', 'sm')}<span>${fmt === 'sheet' ? 'Guide' : 'Library'}</span></button><span class="grow faint tiny fb-hint">${fmt === 'sheet' ? 'Double-click or type to edit · right-click for row, column and cell options · Ctrl+C / Ctrl+V' : fmt === 'document' ? 'Click text to edit · insert placeholders from the left panel' : 'Drag from the library or click to add · drag the handle to reorder'}</span>${fmt === 'sheet' ? '' : `<button class="btn xs ghost" data-act="fbPanel" data-v="right" aria-pressed="${FB.right}"><span>Properties</span>${ic('panel-right', 'sm')}</button>`}</div><div class="fb-scroll" id="fbCanvas">${center}</div></main>
    ${right}</div>`;
}
const fbRepaint = () => { const c = $('#fbCanvas'); if (!c) return; const st = c.scrollTop; c.innerHTML = fbFmt() === 'checklist' ? fbChkCanvas() : fbFmt() === 'document' ? fbDocCanvas() : fbCanvasHTML(); c.scrollTop = st; };
const fbRepaintProps = () => { const p = $('#fbProps'); if (p) { const st = p.scrollTop; p.innerHTML = fbPropsHTML(); p.scrollTop = st; } };
function fbSelect(sel) { FB.sel = sel; $$('#fbCanvas .sel').forEach(x => x.classList.remove('sel')); const el = sel && $(`#fbCanvas [data-di="${sel.id}"]`); if (el) el.classList.add('sel'); fbRepaintProps(); if (!FB.right && innerWidth > 760) { FB.right = true; $('.fb-3')?.classList.remove('no-r'); } }

/* ================= standard / hybrid ================= */
function fbLibHTML() {
  const q = FB.libQ.toLowerCase(), hyb = fbFmt() === 'hybrid';
  const groups = FT_FG.map(([g, l]) => [g, l, Object.entries(FT_FIELDS).filter(([k, d]) => d[2] === g && (!q || d[0].toLowerCase().includes(q)))]).filter(g => g[2].length);
  return `<div class="fb-lh"><div class="input-ic">${ic('search', 'sm')}<input class="input sm" id="fbLibQ" placeholder="Search fields" value="${esc(FB.libQ)}" aria-label="Search field library"></div></div>
  <div class="fb-lb">${hyb && !q ? `<div class="fb-tip">${ic('layers', 'sm')}<span>Hybrid forms mix fields with <b>Dynamic Tables</b> (spreadsheet blocks with formulas) and <b>Repeating Sections</b>.</span></div>` : ''}
  ${groups.map(([g, l, items]) => `<div class="fb-lg"><div class="fb-lgt">${l}</div><div class="fb-lgi">${items.map(([k, d]) => `<button class="fb-li" draggable="true" data-lib="${k}" data-cat="field" data-act="fbAdd" data-v="${k}" title="Add ${esc(d[0])}">${ic(d[1], 'sm')}<span>${esc(d[0])}</span></button>`).join('')}</div></div>`).join('') || '<p class="faint small" style="padding:12px">No fields match.</p>'}</div>`;
}
function fbBadges(f) {
  const b = [];
  if (f.map) { const s = ftSrcBy(f.map); b.push(`<span class="fb-bd map" title="${esc(f.beh || '')} from ${esc(s ? s.m : f.map)} (${esc(f.layer || '')})">${ic('link-2', 'sm')}${esc(s ? s.m.replace(' Master', '') : 'Mapped')}</span>`); }
  const rc = (FB.W.data.rules || []).filter(r => r.acts.some(a => a.t === f.id)).length; if (rc) b.push(`<span class="fb-bd logic" title="${rc} logic rule${rc > 1 ? 's' : ''} affect this field">${ic('workflow', 'sm')}${rc}</span>`);
  if (f.hidden) b.push(`<span class="fb-bd" title="Hidden by default">${ic('eye-off', 'sm')}</span>`);
  if (f.ro && !FT_LAYOUT.has(f.type)) b.push(`<span class="fb-bd" title="Read-only">${ic('lock', 'sm')}</span>`);
  if (['Confidential', 'Restricted'].includes(f.sens)) b.push(`<span class="fb-bd sens" title="${f.sens}${f.mask ? ' · masked' : ''}">${ic('shield-alert', 'sm')}${f.sens[0]}</span>`);
  if (f.roles && f.roles.length) b.push(`<span class="fb-bd" title="Visible to: ${esc(f.roles.map(r => (ROLES.find(x => x.id === r) || {}).name).join(', '))}">${ic('users', 'sm')}${f.roles.length}</span>`);
  if (f.report === false && !FT_LAYOUT.has(f.type)) b.push(`<span class="fb-bd" title="Not shown in reports">${ic('file-warning', 'sm')}</span>`);
  return b.join('');
}
function fbPrev(f) {
  const o = f.opts || [], ph = esc(f.ph || '');
  const mapped = f.map && (f.beh || '').startsWith('Auto-fetch') ? `<span class="fp-auto">${ic('link-2', 'sm')}${esc(ftSampleVal(f.map) || 'Auto-fetch')}</span>` : '';
  switch (f.type) {
    case 'heading': return `<div class="fp-h">${esc(f.label)}</div>`;
    case 'para': return `<p class="fp-p">${esc(f.text || f.label)}</p>`;
    case 'divider': return '<hr class="fp-hr">';
    case 'spacer': return `<div class="fp-sp" style="height:${f.h || 24}px"><span>Spacer · ${f.h || 24}px</span></div>`;
    case 'pagebreak': return `<div class="fp-pb"><span>Page break</span></div>`;
    case 'textarea': case 'vremarks': case 'address': return `<div class="fp-in tall">${mapped || ph || (f.type === 'address' ? 'Line 1 · Line 2 · City · PIN' : 'Long answer')}</div>`;
    case 'dropdown': case 'vtype': case 'vstatus': case 'disc': case 'vmethod': return `<div class="fp-in sel">${mapped || ph || esc(o[0] || 'Choose…')}${ic('chevron-down', 'sm')}</div>`;
    case 'radio': case 'mchoice': return `<div class="fp-opts">${o.slice(0, 4).map(x => `<span><i class="fp-rd"></i>${esc(x)}</span>`).join('')}${o.length > 4 ? `<span class="faint">+${o.length - 4} more</span>` : ''}</div>`;
    case 'checkbox': case 'multiselect': return `<div class="fp-opts">${o.slice(0, 4).map(x => `<span><i class="fp-cb"></i>${esc(x)}</span>`).join('')}${o.length > 4 ? `<span class="faint">+${o.length - 4} more</span>` : ''}</div>`;
    case 'yna': return `<div class="fp-seg">${o.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
    case 'statusind': return `<div class="fp-opts">${o.map((x, i) => `<span><i class="fp-dot t${i}"></i>${esc(x)}</span>`).join('')}</div>`;
    case 'rating': return `<div class="fp-stars">${[...Array(+f.max || 5)].map(() => ic('star', 'sm')).join('')}</div>`;
    case 'upload': case 'image': case 'attach': case 'evidence': return `<div class="fp-drop">${ic(f.type === 'image' ? 'image' : f.type === 'evidence' ? 'camera' : 'upload', 'sm')}<span>${f.type === 'attach' ? 'Add files' : 'Upload'} · ${esc((f.files || '').toUpperCase().replace(/,/g, ', '))} · max ${f.maxMB || 5} MB</span></div>`;
    case 'signature': return `<div class="fp-sign">${ic('signature', 'sm')}<span>Sign here</span></div>`;
    case 'consent': return `<label class="fp-cons"><i class="fp-cb"></i><span>${esc(f.label)}</span></label>`;
    case 'amount': return `<div class="fp-in amt"><span class="fp-cur">${esc(amtSym(f.cur))}</span><span class="fp-amt">${mapped || ph || amtFmt('0', f.dec ?? 2, f.cur)}</span></div>`;
    case 'date': case 'vdate': return `<div class="fp-in">${mapped || ph || 'DD / MM / YYYY'}${ic('calendar', 'sm')}</div>`;
    case 'daterange': return `<div class="fp-2"><div class="fp-in">From${ic('calendar', 'sm')}</div><div class="fp-in">To${ic('calendar', 'sm')}</div></div>`;
    case 'location': return `<div class="fp-in">${ic('map-pin', 'sm')}Capture GPS location</div>`;
    case 'calc': return `<div class="fp-in calc">${ic('calculator', 'sm')}<span class="mono">${esc(f.expr ? '= ' + f.expr : 'No formula yet')}</span></div>`;
    case 'table': { const sh = f.sheet?.sheets?.[0]; if (!sh) return ''; const hdr = [...Array(Math.min(sh.nc, 6)).keys()].filter(c => sh.cells[ssA(0, c)] || sh.cells[ssA(1, c)]).map(c => sh.cells[ssA(0, c)]?.v || ssCol(c)); return `<div class="fp-tbl"><table><tr>${hdr.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${[1, 2].map(r => `<tr>${hdr.map((_, c) => { const cl = sh.cells[ssA(r, c)]; return `<td>${cl ? esc(cl.t === 'label' ? cl.v : cl.t === 'master' ? 'Auto-fetch' : cl.t === 'calc' || cl.t === 'protected' ? 'ƒ' : ssTypeL(cl.t)) : ''}</td>`; }).join('')}</tr>`).join('')}</table><span class="fp-tblm">${sh.nr} rows${sh.rep != null ? ' · repeating' : ''}${f.sheet.sheets.length > 1 ? ` · ${f.sheet.sheets.length} sheets` : ''}</span></div>`; }
    default: return `<div class="fp-in">${mapped || ph || esc(FT_FIELDS[f.type]?.[0] || 'Answer')}</div>`;
  }
}
function fbFieldHTML(f, s, i, n) {
  const on = FB.sel?.k === 'field' && FB.sel.id === f.id, lay = FT_LAYOUT.has(f.type), d = FT_FIELDS[f.type] || ['Field'];
  return `<div class="fb-f w-${f.w || 'full'} ${on ? 'sel' : ''} ${lay ? 'lay' : ''} ${f.hidden ? 'hid' : ''}" data-di="${f.id}" data-dk="field" data-act="fbSel" data-id="${f.id}" tabindex="0" role="button" aria-label="${esc(f.label)} · ${esc(d[0])}">
    <span class="fb-grip" draggable="true" data-drag="field" data-id="${f.id}" title="Drag to move">${ic('grip-vertical', 'sm')}</span>
    ${lay || f.type === 'consent' ? '' : `<div class="fb-fl"><span>${esc(f.label)}</span>${f.req ? '<span class="req" aria-label="required">*</span>' : ''}</div>`}
    ${fbPrev(f)}${f.help && !lay ? `<div class="fb-help">${esc(f.help)}</div>` : ''}
    <div class="fb-bds">${fbBadges(f)}</div>
    <div class="fb-fa" role="group" aria-label="Field actions">
      <button class="fb-ab" data-act="fbW" data-id="${f.id}" title="Width: ${f.w || 'full'} (click to change)" aria-label="Change width">${ic(f.w === 'third' ? 'columns-3' : f.w === 'half' ? 'columns-2' : 'rows-3', 'sm')}</button>
      <button class="fb-ab" data-act="fbMv" data-id="${f.id}" data-d="-1" title="Move up" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>${ic('arrow-up', 'sm')}</button>
      <button class="fb-ab" data-act="fbMv" data-id="${f.id}" data-d="1" title="Move down" aria-label="Move down" ${i === n - 1 ? 'disabled' : ''}>${ic('arrow-down', 'sm')}</button>
      <button class="fb-ab" data-act="fbDupF" data-id="${f.id}" title="Duplicate" aria-label="Duplicate">${ic('copy', 'sm')}</button>
      <button class="fb-ab bad" data-act="fbDelF" data-id="${f.id}" title="Delete" aria-label="Delete">${ic('trash-2', 'sm')}</button>
    </div></div>`;
}
function fbCanvasHTML() {
  const b = fbBody(), W = FB.W;
  return `<div class="fb-paper" data-dl="sec:all">
    <div class="fb-fhead"><h2>${esc(W.meta.name || 'Untitled template')}</h2>${W.meta.desc ? `<p>${esc(W.meta.desc)}</p>` : ''}<div class="fb-fmeta"><span>${esc(W.meta.vt)}</span><span>${esc(W.meta.purpose)}</span><span>${W.meta.scope === 'Global' ? 'Global' : 'Client: ' + esc(W.meta.clients.join(', '))}</span></div></div>
    ${b.sections.map((s, si) => { const rc = (W.data.rules || []).filter(r => r.acts.some(a => a.t === s.id)).length; return `<section class="fb-sec ${FB.sel?.k === 'sec' && FB.sel.id === s.id ? 'sel' : ''} ${s.repeat ? 'rep' : ''}" data-di="${s.id}" data-dk="sec">
      <div class="fb-sec-h" data-act="fbSelSec" data-id="${s.id}" role="button" tabindex="0" aria-label="Section ${esc(s.title)}">
        <span class="fb-grip" draggable="true" data-drag="sec" data-id="${s.id}" title="Drag to reorder section">${ic('grip-vertical', 'sm')}</span>
        <span class="fb-secn">${si + 1}</span>
        <div class="grow"><b>${esc(s.title || 'Untitled section')}</b>${s.repeat ? ` <span class="chip info nodot">${ic('repeat-2', 'sm')}Repeats · up to ${s.maxRep}</span>` : ''}${rc ? ` <span class="fb-bd logic" title="Controlled by ${rc} rule${rc > 1 ? 's' : ''}">${ic('workflow', 'sm')}${rc}</span>` : ''}${s.desc ? `<div class="tiny faint">${esc(s.desc)}</div>` : ''}</div>
        <div class="fb-fa sec"><button class="fb-ab" data-act="fbMvSec" data-id="${s.id}" data-d="-1" title="Move section up" aria-label="Move section up" ${si === 0 ? 'disabled' : ''}>${ic('arrow-up', 'sm')}</button><button class="fb-ab" data-act="fbMvSec" data-id="${s.id}" data-d="1" title="Move section down" aria-label="Move section down" ${si === b.sections.length - 1 ? 'disabled' : ''}>${ic('arrow-down', 'sm')}</button><button class="fb-ab" data-act="fbDupSec" data-id="${s.id}" title="Duplicate section" aria-label="Duplicate section">${ic('copy', 'sm')}</button><button class="fb-ab bad" data-act="fbDelSec" data-id="${s.id}" title="Delete section" aria-label="Delete section">${ic('trash-2', 'sm')}</button></div>
      </div>
      <div class="fb-fields" data-dl="field:${s.id}">${s.fields.map((f, i) => fbFieldHTML(f, s, i, s.fields.length)).join('') || `<div class="fb-drop-empty">${ic('plus', 'sm')}Drag fields here, or click a field in the library</div>`}</div>
    </section>`; }).join('')}
    <div class="fb-addrow"><button class="btn sm" data-act="fbAdd" data-v="section">${ic('plus', 'sm')}Add section</button><button class="btn sm ghost" data-act="fbAdd" data-v="repeat">${ic('repeat-2', 'sm')}Add repeating section</button></div>
  </div>`;
}
function fbAddField(type, at) {
  const b = fbBody(); let selId = null;
  fbMut(() => {
    if (type === 'section' || type === 'repeat') {
      const cur = FB.sel ? (FB.sel.k === 'sec' ? FB.sel.id : fbFind(FB.sel.id)?.s.id) : null, idx = cur ? b.sections.findIndex(s => s.id === cur) + 1 : b.sections.length;
      const s = ftSec(type === 'repeat' ? 'Repeating section' : `Section ${b.sections.length + 1}`, [], { repeat: type === 'repeat' });
      b.sections.splice(at?.idx ?? idx, 0, s); selId = { k: 'sec', id: s.id }; return;
    }
    if (!b.sections.length) b.sections.push(ftSec('Section 1', []));
    let sec, pos;
    if (at) { sec = fbSecOf(at.sec); pos = at.idx; }
    else if (FB.sel?.k === 'field') { const hit = fbFind(FB.sel.id); sec = hit ? hit.s : b.sections[b.sections.length - 1]; pos = hit ? hit.i + 1 : sec.fields.length; }
    else if (FB.sel?.k === 'sec') { sec = fbSecOf(FB.sel.id); pos = sec.fields.length; }
    else { sec = b.sections[b.sections.length - 1]; pos = sec.fields.length; }
    const nf = type === 'col2' ? [fx('text', 'Left column', { w: 'half' }), fx('text', 'Right column', { w: 'half' })]
      : type === 'col3' ? [fx('text', 'Column 1', { w: 'third' }), fx('text', 'Column 2', { w: 'third' }), fx('text', 'Column 3', { w: 'third' })]
        : type === 'cond' ? [fx('text', 'Conditional field', { cond: true, help: 'Shown only when its visibility rule matches' })]
          : [fx(type)];
    if (fbFmt() === 'standard' && type === 'table') nf[0].help = 'Dynamic tables are usually built in Hybrid forms — works here too.';
    nf.forEach(f => fbUniqKey(f));
    sec.fields.splice(pos, 0, ...nf); selId = { k: 'field', id: nf[0].id };
  });
  FB.sel = selId; fbRepaint(); fbRepaintProps();
  const el = selId && $(`#fbCanvas [data-di="${selId.id}"]`); if (el) { el.scrollIntoView({ block: 'nearest', behavior: motionOn() ? 'smooth' : 'auto' }); el.classList.add('fb-new'); }
}
Object.assign(ACT, {
  fbAdd: el => { const f = fbFmt(); if (f === 'checklist') return fbChkAdd(el.dataset.v); if (f === 'document') return fbDocAdd(el.dataset.v); fbAddField(el.dataset.v); },
  fbSel: el => fbSelect({ k: fbFmt() === 'checklist' ? 'item' : fbFmt() === 'document' ? 'block' : 'field', id: el.dataset.id }),
  fbSelSec: el => fbSelect({ k: 'sec', id: el.dataset.id }),
  fbW: el => { const h = fbFind(el.dataset.id); if (!h) return; fbMut(() => { h.f.w = { full: 'half', half: 'third', third: 'full' }[h.f.w || 'full']; }); fbRepaint(); if (FB.sel?.id === h.f.id) fbRepaintProps(); },
  fbMv: el => { const h = fbFind(el.dataset.id); if (!h) return; const j = h.i + +el.dataset.d; if (j < 0 || j >= h.s.fields.length) return; fbMut(() => { const [x] = h.s.fields.splice(h.i, 1); h.s.fields.splice(j, 0, x); }); fbRepaint(); $(`#fbCanvas [data-di="${h.f.id}"] [data-act="fbMv"][data-d="${el.dataset.d}"]`)?.focus(); },
  fbDupF: el => { const h = fbFind(el.dataset.id); if (!h) return; let c; fbMut(() => { c = ftClone(h.f); c.id = ftUid('f'); c.label = h.f.label + ' (copy)'; c.key = ''; fbUniqKey(c); h.s.fields.splice(h.i + 1, 0, c); }); FB.sel = { k: 'field', id: c.id }; fbRepaint(); fbRepaintProps(); },
  fbDelF: el => { const h = fbFind(el.dataset.id); if (!h) return; const used = (FB.W.data.rules || []).filter(r => r.conds.some(c => c.f === h.f.id) || r.acts.some(a => a.t === h.f.id)); fbMut(() => { h.s.fields.splice(h.i, 1); FB.W.data.rules = (FB.W.data.rules || []).filter(r => r.id !== 'vis_' + h.f.id).map(r => used.includes(r) ? { ...r, on: false } : r); }); if (FB.sel?.id === h.f.id) FB.sel = null; fbRepaint(); fbRepaintProps(); toast(`“${esc(h.f.label)}” deleted${used.length ? ` · ${used.length} rule${used.length > 1 ? 's' : ''} that used it turned off` : ''} · Ctrl+Z to undo`, 'info'); },
  fbMvSec: el => { const b = fbBody(), i = b.sections.findIndex(s => s.id === el.dataset.id), j = i + +el.dataset.d; if (i < 0 || j < 0 || j >= b.sections.length) return; fbMut(() => { const [x] = b.sections.splice(i, 1); b.sections.splice(j, 0, x); }); fbRepaint(); },
  fbDupSec: el => { const b = fbBody(), i = b.sections.findIndex(s => s.id === el.dataset.id); if (i < 0) return; fbMut(() => { const c = ftClone(b.sections[i]); c.id = ftUid(fbFmt() === 'checklist' ? 'c' : 's'); c.title += ' (copy)'; (c.fields || c.items).forEach(f => { f.id = ftUid(fbFmt() === 'checklist' ? 'i' : 'f'); if (c.fields) { f.key = ''; fbUniqKey(f); } }); b.sections.splice(i + 1, 0, c); }); fbRepaint(); },
  fbDelSec: el => {
    const b = fbBody(), i = b.sections.findIndex(s => s.id === el.dataset.id); if (i < 0) return; const s = b.sections[i], n = (s.fields || s.items).length;
    if (b.sections.length === 1 && !n) return toast('A template needs at least one section', 'info');
    fbMut(() => { b.sections.splice(i, 1); if (!b.sections.length) b.sections.push(fbFmt() === 'checklist' ? ftCSec('Checklist', []) : ftSec('Section 1', [])); });
    if (FB.sel && (FB.sel.id === s.id || (s.fields || s.items).some(f => f.id === FB.sel.id))) FB.sel = null;
    fbRepaint(); fbRepaintProps(); toast(`Section “${esc(s.title)}” deleted${n ? ` with ${n} item${n > 1 ? 's' : ''}` : ''} · Ctrl+Z to undo`, 'info');
  },
});

/* ---------- properties panel ---------- */
const pf = (l, inner, o = {}) => `<div class="field ${o.cls || ''}"><label ${o.for ? `for="${o.for}"` : ''}>${l}${o.req ? ' <span class="req">*</span>' : ''}</label>${inner}${o.hint ? `<span class="hint">${o.hint}</span>` : ''}</div>`;
const pin = (k, v, o = {}) => `<input class="input sm ${o.c || ''}" id="fp-${k}" data-fp="${k}" value="${esc(v ?? '')}" ${o.t ? `type="${o.t}"` : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${o.attr || ''}>`;
const psw = (k, l, on, o = {}) => `<label class="switch sm"><input type="checkbox" data-${o.ns || 'fp'}="${k}" ${on ? 'checked' : ''}><i></i><span>${l}</span></label>`;
const pgrp = (t, body, open = true) => `<details class="fb-pg" ${open ? 'open' : ''}><summary>${t}</summary><div class="fb-pgb">${body}</div></details>`;
function fbSrcSelect(cur, attr) {
  const groups = [...new Set(FT_SRC.map(s => s.m))];
  return `<select class="select sm" ${attr}><option value="">Not mapped</option>${groups.map(g => `<optgroup label="${esc(g)}">${FT_SRC.filter(s => s.m === g).map(s => `<option value="${s.k}" ${cur === s.k ? 'selected' : ''} ${s.restricted ? 'disabled' : ''}>${esc(s.l)}${s.restricted ? ' — restricted' : ''}</option>`).join('')}</optgroup>`).join('')}</select>`;
}
function fbPropsHTML() {
  const fmt = fbFmt();
  if (fmt === 'checklist') return fbChkProps();
  if (fmt === 'document') return fbDocProps();
  const sel = FB.sel;
  if (!sel) return `<div class="fb-pe">${ic('sliders-horizontal', 'lg')}<b>Select a field or section</b><p>Its label, validation, logic, master-data mapping and access rules appear here.</p><div class="fb-kbd"><span><kbd>Ctrl</kbd>+<kbd>Z</kbd> Undo</span><span><kbd>Ctrl</kbd>+<kbd>Y</kbd> Redo</span><span><kbd>Del</kbd> Delete selected</span></div></div>`;
  if (sel.k === 'sec') {
    const s = fbSecOf(sel.id); if (!s) return '';
    return `<div class="fb-ph"><span class="fb-phi">${ic('rows-3', 'sm')}</span><div><b>Section</b><small>${s.fields.length} field${s.fields.length === 1 ? '' : 's'}</small></div></div>
    ${pgrp('General', `${pf('Section title', `<input class="input sm" data-sp="title" value="${esc(s.title)}">`)}${pf('Description', `<textarea class="textarea sm" rows="2" data-sp="desc">${esc(s.desc || '')}</textarea>`)}`)}
    ${pgrp('Repeating section', `${psw('repeat', 'Users can add more of this section', s.repeat, { ns: 'sp' })}${s.repeat ? pf('Maximum repetitions', `<input class="input sm" type="number" min="1" max="20" data-sp="maxRep" value="${s.maxRep || 5}">`, { hint: 'e.g. one block per previous employer' }) : ''}`)}
    ${pgrp('Visibility', fbVisRuleHTML(s.id, true))}`;
  }
  const h = fbFind(sel.id); if (!h) return '';
  const f = h.f, d = FT_FIELDS[f.type] || ['Field', 'circle'], lay = FT_LAYOUT.has(f.type);
  const head = `<div class="fb-ph"><span class="fb-phi">${ic(d[1], 'sm')}</span><div><b>${esc(d[0])}</b><small>in “${esc(h.s.title)}”</small></div></div>`;
  if (lay) {
    return head + pgrp('Content', f.type === 'heading' ? pf('Heading text', pin('label', f.label)) : f.type === 'para' ? pf('Text', `<textarea class="textarea sm" rows="5" data-fp="text">${esc(f.text || f.label)}</textarea>`) : f.type === 'spacer' ? pf('Height (px)', pin('h', f.h || 24, { t: 'number', attr: 'min="8" max="160"' })) : `<p class="faint small">${f.type === 'pagebreak' ? 'Starts a new page in multi-page forms and in print.' : 'A visual separator.'}</p>`) + pgrp('Visibility', fbVisRuleHTML(f.id));
  }
  const choice = FT_CHOICE.has(f.type) && !['vstatus', 'vtype'].includes(f.type), file = FT_FILE.has(f.type);
  const fieldKeys = fbAllFields().filter(x => x.f.id !== f.id && !FT_LAYOUT.has(x.f.type)).map(x => x.f.key);
  return `${head}
  ${pgrp('General', `${pf('Field label', pin('label', f.label), { req: true, for: 'fp-label' })}
    ${pf('Unique field key', pin('key', f.key, { c: 'mono', attr: 'spellcheck="false"' }), { hint: 'Used in formulas, mappings and exports', for: 'fp-key' })}
    ${['consent', 'signature', 'rating', 'yna', 'radio', 'checkbox', 'mchoice', 'table', 'location'].includes(f.type) || file ? '' : pf('Placeholder', pin('ph', f.ph), { for: 'fp-ph' })}
    ${pf('Help text', pin('help', f.help), { for: 'fp-help' })}
    ${['table', 'signature', 'location', 'calc'].includes(f.type) || file ? '' : pf('Default value', pin('def', f.def), { for: 'fp-def' })}
    ${pf('Width', `<div class="seg sm">${[['full', 'Full'], ['half', '1/2'], ['third', '1/3']].map(([v, l]) => `<button class="${(f.w || 'full') === v ? 'on' : ''}" data-act="fbSetW" data-v="${v}">${l}</button>`).join('')}</div>`)}`)}
  ${pgrp('Behaviour', `${psw('req', 'Required', f.req)}${psw('ro', 'Read-only', f.ro)}${psw('hidden', 'Hidden by default', f.hidden)}${psw('report', 'Include in reports', f.report !== false)}`)}
  ${choice ? pgrp('Options', pf('One option per line', `<textarea class="textarea sm" rows="5" data-fp="opts" id="fp-opts">${esc((f.opts || []).join('\n'))}</textarea>`, { for: 'fp-opts' })) : ''}
  ${f.type === 'vstatus' ? pgrp('Options', `<p class="small faint">Uses the template’s verification status set from the Status Master. Change labels and colours in <a href="#" data-act="fbTab" data-v="settings">Settings</a>.</p><div class="ft-chips">${FB.W.data.statusOpts.filter(s => s.on).map(s => tchip(s.label || s.s, s.tone)).join('')}</div>`) : ''}
  ${f.type === 'amount' ? pgrp('Amount', `<div class="row tight">${pf('Currency', `<select class="select sm" data-fp="cur">${Object.entries(AMT_CUR).map(([k, [s]]) => `<option value="${k}" ${(f.cur || 'INR') === k ? 'selected' : ''}>${esc(s)} ${k}</option>`).join('')}</select>`, { cls: 'grow' })}${pf('Decimals', `<select class="select sm" data-fp="dec"><option value="2" ${+(f.dec ?? 2) === 2 ? 'selected' : ''}>2 (paise)</option><option value="0" ${+(f.dec ?? 2) === 0 ? 'selected' : ''}>None</option></select>`, { cls: 'grow' })}</div>${psw('words', 'Show amount in words (₹ only)', f.words)}<p class="tiny faint u-mt-6px">Shown with digit grouping as the user types (12,60,000.00); stored as a plain number, so it works in formulas and rules.</p>`) : ''}
  ${f.type === 'rating' ? pgrp('Scale', pf('Maximum stars', pin('max', f.max || 5, { t: 'number', attr: 'min="3" max="10"' }))) : ''}
  ${f.type === 'calc' ? pgrp('Formula', `${pf('Expression', `<textarea class="textarea sm mono" rows="3" data-fp="expr" id="fp-expr" spellcheck="false" placeholder='e.g. DATEDIF({start_date},{end_date},"M")'>${esc(f.expr || '')}</textarea>`, { hint: 'Reference other fields as {field_key}. Functions: SUM, IF, AND, OR, ROUND, DATEDIF, DAYS, TODAY…', for: 'fp-expr' })}<div class="ft-chips sm">${fieldKeys.slice(0, 24).map(k => `<button class="tag mono" data-act="fbInsKey" data-v="${esc(k)}">{${esc(k)}}</button>`).join('')}</div><div class="fb-test" id="fbCalcTest">${fbCalcTest(f)}</div>`) : ''}
  ${f.type === 'table' ? pgrp('Dynamic table', `<p class="small">${f.sheet.sheets.length} sheet${f.sheet.sheets.length > 1 ? 's' : ''} · ${f.sheet.sheets[0].nr} rows × ${f.sheet.sheets[0].nc} columns${f.sheet.sheets[0].rep != null ? ` · row ${f.sheet.sheets[0].rep + 1} repeats` : ''}</p>${btn('Edit table', { c: 'sm primary', ic: 'table', act: 'fbEditTable', data: `data-id="${f.id}"` })}<p class="tiny faint u-mt-6px">Spreadsheet editor with formulas, dropdowns, master-data cells and protected cells.</p>`) : ''}
  ${!['table', 'consent', 'signature', 'location', 'calc', 'rating'].includes(f.type) && !file ? pgrp('Validation', `${pf('Rule', `<select class="select sm" data-fp="val">${FT_VAL.map(([v, l]) => `<option value="${v}" ${(f.val || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}${f.val === 'regex' ? pf('Pattern', pin('regex', f.regex, { c: 'mono', ph: '^[A-Z]{3}[0-9]{4}$' })) : ''}${['text', 'textarea', 'docref', 'vremarks', 'address', 'vsource', 'agency'].includes(f.type) ? pf('Maximum characters', pin('maxLen', f.maxLen, { t: 'number', attr: 'min="1"' })) : ''}${['number', 'amount'].includes(f.type) ? `<div class="row tight">${pf('Minimum', pin('min', f.min, { t: 'number' }), { cls: 'grow' })}${pf('Maximum', pin('max', f.max, { t: 'number' }), { cls: 'grow' })}</div>` : ''}${pf('Error message', pin('err', f.err, { ph: 'Shown when the value is invalid' }))}`, false) : ''}
  ${file ? pgrp('Attachments', `${pf('Allowed file types', pin('files', f.files, { ph: 'pdf,jpg,png' }), { hint: 'Comma-separated extensions — checked again on the server' })}${pf('Maximum file size (MB)', pin('maxMB', f.maxMB || 5, { t: 'number', attr: 'min="1" max="50"' }))}${f.type === 'attach' ? pf('Maximum files', pin('maxFiles', f.maxFiles || 5, { t: 'number', attr: 'min="1" max="20"' })) : ''}`) : ''}
  ${pgrp('Conditional visibility', fbVisRuleHTML(f.id), !!f.cond || (FB.W.data.rules || []).some(r => r.id === 'vis_' + f.id))}
  ${['signature', 'consent', 'location', 'rating', 'calc', 'table'].includes(f.type) || file ? '' : pgrp('Master data mapping', `${pf('Data source', fbSrcSelect(f.map, 'data-fp="map"'), { hint: 'Only approved sources are listed; restricted identifiers cannot be mapped' })}${f.map ? `${pf('Behaviour', `<select class="select sm" data-fp="beh">${FT_BEH.map(b => `<option ${f.beh === b ? 'selected' : ''}>${b}</option>`).join('')}</select>`)}${pf('Stored as', `<select class="select sm" data-fp="layer"><option value="Declared" ${f.layer === 'Declared' ? 'selected' : ''}>Candidate-declared value</option><option value="Verified" ${f.layer !== 'Declared' ? 'selected' : ''}>Verified value</option></select>`, { hint: 'Verified findings never overwrite what the candidate declared' })}<div class="fb-test">${ic('link-2', 'sm')}<span>Preview value: <b>${esc(ftSampleVal(f.map) || '—')}</b> <span class="faint">(dummy)</span></span></div>` : ''}`, !!f.map)}
  ${pgrp('Access & privacy', `${pf('Applicable user roles', `<div class="ft-chips sm">${ROLES.filter(r => !['clientadmin', 'clientuser'].includes(r.id)).map(r => `<label class="ft-chk"><input type="checkbox" data-fprole="${r.id}" ${(f.roles || []).includes(r.id) ? 'checked' : ''}> ${esc(r.name.replace(' (Verification)', ''))}</label>`).join('')}</div>`, { hint: 'None ticked = every role that can open the form' })}${pf('Sensitive data classification', `<select class="select sm" data-fp="sens">${FT_SENS.map(s => `<option ${f.sens === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`)}${psw('mask', 'Mask the value for roles without unmask permission', f.mask)}`, ['Confidential', 'Restricted'].includes(f.sens) || (f.roles || []).length > 0)}`;
}
function fbCalcTest(f) {
  const v = pvCalc(f.expr || '', k => { const x = fbAllFields().find(y => y.f.key === k)?.f; return x ? (x.map ? ftSampleVal(x.map) : x.type === 'number' ? 3 : x.type === 'date' || x.type === 'vdate' ? '2024-01-15' : x.def || '') : ''; });
  return f.expr ? `${ic('calculator', 'sm')}<span>Test with sample values: <b class="mono">${esc(v)}</b></span>` : `<span class="faint small">Type an expression to test it.</span>`;
}
function fbVisRuleHTML(tid, isSec) {
  const rid = 'vis_' + tid, r = (FB.W.data.rules || []).find(x => x.id === rid), c = r ? r.conds[0] : { f: '', op: 'eq', v: '' };
  const fields = (fbFmt() === 'checklist' ? ftFieldsOf(FB.W.data, 'checklist') : fbAllFields().filter(x => !FT_LAYOUT.has(x.f.type) && x.f.id !== tid && !(isSec && x.s.id === tid)).map(x => x.f));
  const src = fields.find(x => x.id === c.f), opts = src ? (src.opts || (src.type === 'consent' || src.type === 'checkbox' ? null : null)) : null;
  const others = (FB.W.data.rules || []).filter(x => x.id !== rid && x.acts.some(a => a.t === tid)).length;
  return `<p class="tiny faint">${isSec ? 'Show this section only when…' : 'Show this field only when…'}</p>
  <select class="select sm" data-vis="${tid}" data-vk="f" aria-label="When field"><option value="">Always show</option>${fields.map(x => `<option value="${x.id}" ${c.f === x.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select>
  ${c.f ? `<div class="row tight u-mt-6px"><select class="select sm" data-vis="${tid}" data-vk="op" aria-label="Operator">${FT_OPS.map(([v, l]) => `<option value="${v}" ${c.op === v ? 'selected' : ''}>${l}</option>`).join('')}</select>${['empty', 'filled', 'checked'].includes(c.op) ? '' : opts && opts.length ? `<select class="select sm" data-vis="${tid}" data-vk="v" aria-label="Value">${opts.map(o => `<option ${c.v === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : `<input class="input sm" data-vis="${tid}" data-vk="v" value="${esc(c.v || '')}" aria-label="Value" placeholder="Value">`}</div>` : ''}
  ${others ? `<p class="tiny u-mt-6px">${ic('workflow', 'sm')} ${others} more rule${others > 1 ? 's' : ''} affect this — <a href="#" data-act="fbTab" data-v="logic">open Logic</a></p>` : `<p class="tiny faint u-mt-6px">Need AND / OR conditions? Use the <a href="#" data-act="fbTab" data-v="logic">Logic</a> tab.</p>`}`;
}
function fbSetVis(tid, k, v) {
  const rid = 'vis_' + tid, isSec = fbIsForm() ? !!fbSecOf(tid) : false;
  fbMut(() => {
    const rules = FB.W.data.rules = FB.W.data.rules || [];
    let r = rules.find(x => x.id === rid);
    if (k === 'f' && !v) { FB.W.data.rules = rules.filter(x => x.id !== rid); return; }
    if (!r) { r = { id: rid, name: '', on: true, match: 'all', conds: [{ f: '', op: 'eq', v: '' }], acts: [{ do: isSec ? 'showSection' : 'show', t: tid }] }; rules.push(r); }
    r.conds[0][k] = v;
    if (k === 'f') { const src = ftFieldsOf(FB.W.data, fbFmt()).find(x => x.id === v); r.conds[0].v = src && src.opts && src.opts.length ? src.opts[0] : ''; r.conds[0].op = src && src.type === 'consent' ? 'checked' : 'eq'; }
    const src = ftFieldsOf(FB.W.data, fbFmt()).find(x => x.id === r.conds[0].f), tgt = isSec ? fbSecOf(tid)?.title : (fbFind(tid)?.f.label || fbItemFind?.(tid)?.it?.label);
    r.name = `Show “${tgt || 'item'}” when ${src ? src.label : '…'} ${(FT_OPS.find(o => o[0] === r.conds[0].op) || [, ''])[1]} ${['empty', 'filled', 'checked'].includes(r.conds[0].op) ? '' : r.conds[0].v}`.trim();
  }, 'vis:' + tid + ':' + k);
}
ACT.fbSetW = el => { const h = fbFind(FB.sel?.id); if (!h) return; fbMut(() => { h.f.w = el.dataset.v; }); fbRepaint(); fbRepaintProps(); };
ACT.fbInsKey = el => { const ta = $('#fp-expr'); if (!ta) return; const s = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, s) + `{${el.dataset.v}}` + ta.value.slice(ta.selectionEnd ?? s); ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus(); };
ACT.fbEditTable = el => {
  const h = fbFind(el.dataset.id); if (!h) return;
  const model = ftClone(h.f.sheet);
  modal(`Dynamic table · ${esc(h.f.label)}`, `<div id="fbTblSS" class="fb-tblss"></div>`, { size: 'xl ft-ssm', sub: 'Changes apply to the template when you click Apply table', foot: `<span class="faint small grow">Cells marked as Master Data fill automatically; Calculated cells use formulas.</span><button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="fbTblApply" data-id="${h.f.id}">Apply table</button>` });
  FB._tbl = model;
  setTimeout(() => ssMount($('#fbTblSS'), model, { side: 'cell' }), 20);
};
ACT.fbTblApply = el => { const h = fbFind(el.dataset.id); if (!h || !FB._tbl) return closeAll(); const m = FB._tbl; FB._tbl = null; closeAll(); fbMut(() => { h.f.sheet = m; }); SSX.root = null; fbRepaint(); fbRepaintProps(); toast('Table updated'); };

/* ================= spreadsheet format ================= */
function fbSheetLib() {
  return `<div class="fb-lb">
  <div class="fb-lg"><div class="fb-lgt">Cell types</div><div class="fb-lgi">${SS_TYPES.map(([v, l]) => `<button class="fb-li" data-act="fbCellType" data-v="${v}" title="Apply to selected cells">${ic({ label: 'type', text: 'pencil', number: 'hash', date: 'calendar', dropdown: 'chevron-down', checkbox: 'square-check-big', master: 'link-2', status: 'badge-check', calc: 'sigma', readonly: 'eye', protected: 'lock' }[v], 'sm')}<span>${l}</span></button>`).join('')}</div></div>
  <div class="fb-lg"><div class="fb-lgt">Functions</div><div class="fb-lgi">${FX.HELP.map(([n, sig, d]) => `<button class="fb-li" data-act="ssFn" data-v="${n}" title="${esc(d)}"><span class="mono tiny">${esc(sig)}</span></button>`).join('')}</div></div>
  <div class="fb-lg"><div class="fb-lgt">Shortcuts</div><ul class="fb-keys"><li><kbd>Enter</kbd> / <kbd>F2</kbd> edit cell</li><li><kbd>Shift</kbd>+arrows select</li><li><kbd>Ctrl</kbd>+<kbd>C</kbd> <kbd>X</kbd> <kbd>V</kbd> clipboard</li><li><kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Y</kbd> undo / redo</li><li><kbd>Del</kbd> clear values</li><li>Drag a column edge to resize</li><li>Double-click a sheet tab to rename</li></ul></div>
  <div class="fb-tip">${ic('info', 'sm')}<span>Sample values stay in this template preview — they never create candidate records.</span></div></div>`;
}
function fbMountSheet() { const el = $('#fbSS'); if (!el) return; ssMount(el, fbBody(), { onChange: before => fbExtChange(before), undo: () => fbUndo(), redo: () => fbRedo(), side: 'cell' }); }
ACT.fbCellType = el => { if (!SSX.root) return; ACT.ssTypeSel({ value: el.dataset.v }); };

/* ================= checklist ================= */
function fbChkLib() {
  return `<div class="fb-lb">
  <div class="fb-lg"><div class="fb-lgt">Elements</div><div class="fb-lgi">
    <button class="fb-li" draggable="true" data-lib="item" data-cat="citem" data-act="fbAdd" data-v="item">${ic('square-check-big', 'sm')}<span>Checklist item</span></button>
    <button class="fb-li" data-act="fbAdd" data-v="section">${ic('rows-3', 'sm')}<span>Section</span></button></div></div>
  <div class="fb-lg"><div class="fb-lgt">Item with response set</div><div class="fb-lgi">${FT_RESP_L.map(([v, l]) => `<button class="fb-li" draggable="true" data-lib="item:${v}" data-cat="citem" data-act="fbAdd" data-v="item:${v}">${ic('list-checks', 'sm')}<span>${l}</span></button>`).join('')}</div></div>
  <div class="fb-lg"><div class="fb-lgt">Sample packs</div><div class="fb-lgi">${[['edu', 'Education document checklist'], ['qc', 'Quality control checklist']].map(([v, l]) => `<button class="fb-li" data-act="fbAdd" data-v="pack:${v}">${ic('layers', 'sm')}<span>${l}</span></button>`).join('')}</div></div>
  <div class="fb-tip">${ic('info', 'sm')}<span>This is configuration only — checklists are completed inside the verification and QC modules.</span></div></div>`;
}
function fbChkCanvas() {
  const b = fbBody();
  return `<div class="fb-paper chk" data-dl="csec:all"><div class="fb-fhead"><h2>${esc(FB.W.meta.name)}</h2>${FB.W.meta.desc ? `<p>${esc(FB.W.meta.desc)}</p>` : ''}</div>
  ${b.sections.map((s, si) => `<section class="fb-sec ${FB.sel?.k === 'sec' && FB.sel.id === s.id ? 'sel' : ''}" data-di="${s.id}" data-dk="csec">
    <div class="fb-sec-h" data-act="fbSelSec" data-id="${s.id}" role="button" tabindex="0"><span class="fb-grip" draggable="true" data-drag="csec" data-id="${s.id}" title="Drag to reorder">${ic('grip-vertical', 'sm')}</span><span class="fb-secn">${si + 1}</span><div class="grow"><b>${esc(s.title)}</b> <span class="tiny faint">${s.items.length} item${s.items.length === 1 ? '' : 's'} · ${s.items.filter(i => i.req).length} mandatory</span></div>
    <div class="fb-fa sec"><button class="fb-ab" data-act="fbMvSec" data-id="${s.id}" data-d="-1" aria-label="Move section up" ${si === 0 ? 'disabled' : ''}>${ic('arrow-up', 'sm')}</button><button class="fb-ab" data-act="fbMvSec" data-id="${s.id}" data-d="1" aria-label="Move section down" ${si === b.sections.length - 1 ? 'disabled' : ''}>${ic('arrow-down', 'sm')}</button><button class="fb-ab" data-act="fbDupSec" data-id="${s.id}" aria-label="Duplicate section">${ic('copy', 'sm')}</button><button class="fb-ab bad" data-act="fbDelSec" data-id="${s.id}" aria-label="Delete section">${ic('trash-2', 'sm')}</button></div></div>
    <div class="fb-items" data-dl="citem:${s.id}">${s.items.map((it, i) => { const on = FB.sel?.k === 'item' && FB.sel.id === it.id, cond = it.cond && it.cond.item; return `<div class="fb-ci ${on ? 'sel' : ''}" data-di="${it.id}" data-dk="citem" data-act="fbSel" data-id="${it.id}" tabindex="0" role="button" aria-label="${esc(it.label)}">
      <span class="fb-grip" draggable="true" data-drag="citem" data-id="${it.id}">${ic('grip-vertical', 'sm')}</span><span class="fb-cin">${i + 1}</span>
      <div class="grow"><div class="fb-cil">${esc(it.label)}${it.req ? '<span class="req">*</span>' : ''}</div>${it.desc ? `<div class="tiny faint">${esc(it.desc)}</div>` : ''}<div class="fb-cio">${ftRespOpts(it).map(o => `<span class="${ftNegOf(it).includes(o) ? 'neg' : ''}">${esc(o)}</span>`).join('')}</div></div>
      <div class="fb-bds">${it.remarks !== 'never' ? `<span class="fb-bd" title="Remarks ${it.remarks === 'always' ? 'always required' : 'required on a negative answer'}">${ic('message-circle', 'sm')}${it.remarks === 'always' ? 'A' : '−'}</span>` : ''}${it.evidence !== 'never' ? `<span class="fb-bd" title="Evidence ${it.evidence === 'always' ? 'always required' : it.evidence === 'neg' ? 'on a negative answer' : 'on a positive answer'}">${ic('paperclip', 'sm')}</span>` : ''}${cond ? `<span class="fb-bd logic" title="Conditional item">${ic('split', 'sm')}</span>` : ''}</div>
      <div class="fb-fa"><button class="fb-ab" data-act="fbCMv" data-id="${it.id}" data-d="-1" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>${ic('arrow-up', 'sm')}</button><button class="fb-ab" data-act="fbCMv" data-id="${it.id}" data-d="1" aria-label="Move down" ${i === s.items.length - 1 ? 'disabled' : ''}>${ic('arrow-down', 'sm')}</button><button class="fb-ab" data-act="fbCDup" data-id="${it.id}" aria-label="Duplicate">${ic('copy', 'sm')}</button><button class="fb-ab bad" data-act="fbCDel" data-id="${it.id}" aria-label="Delete">${ic('trash-2', 'sm')}</button></div></div>`; }).join('') || `<div class="fb-drop-empty">${ic('plus', 'sm')}Drag a checklist item here</div>`}</div>
    <button class="fb-additem" data-act="fbCAddIn" data-id="${s.id}">${ic('plus', 'sm')}Add item</button>
  </section>`).join('')}
  <div class="fb-addrow"><button class="btn sm" data-act="fbAdd" data-v="section">${ic('plus', 'sm')}Add section</button></div></div>`;
}
function fbChkAdd(v, at) {
  const b = fbBody(); let sel;
  fbMut(() => {
    if (v === 'section') { const s = ftCSec(`Section ${b.sections.length + 1}`, []); b.sections.splice(at?.idx ?? b.sections.length, 0, s); sel = { k: 'sec', id: s.id }; return; }
    if (v.startsWith('pack:')) { const p = v.slice(5); const s = (FT_CHK_PACKS[p] || FT_CHK_PACKS.qc)(); s.id = ftUid('c'); s.items.forEach(i => i.id = ftUid('i')); b.sections.push(s); sel = { k: 'sec', id: s.id }; return; }
    const resp = v.includes(':') ? v.split(':')[1] : 'yna';
    const it = ftItem(resp === 'custom' ? 'Custom item' : 'New checklist item', { resp, opts: resp === 'custom' ? ['Option A', 'Option B'] : [] });
    let sec, pos;
    if (at) { sec = b.sections.find(s => s.id === at.sec); pos = at.idx; }
    else if (FB.sel?.k === 'item') { const h = fbItemFind(FB.sel.id); sec = h.s; pos = h.i + 1; }
    else if (FB.sel?.k === 'sec') { sec = b.sections.find(s => s.id === FB.sel.id); pos = sec.items.length; }
    else { sec = b.sections[b.sections.length - 1]; pos = sec.items.length; }
    sec.items.splice(pos, 0, it); sel = { k: 'item', id: it.id };
  });
  FB.sel = sel; fbRepaint(); fbRepaintProps(); const el = sel && $(`#fbCanvas [data-di="${sel.id}"]`); el && el.scrollIntoView({ block: 'nearest' });
}
Object.assign(ACT, {
  fbCAddIn: el => { FB.sel = { k: 'sec', id: el.dataset.id }; fbChkAdd('item'); },
  fbCMv: el => { const h = fbItemFind(el.dataset.id), j = h.i + +el.dataset.d; if (j < 0 || j >= h.s.items.length) return; fbMut(() => { const [x] = h.s.items.splice(h.i, 1); h.s.items.splice(j, 0, x); }); fbRepaint(); },
  fbCDup: el => { const h = fbItemFind(el.dataset.id); let c; fbMut(() => { c = ftClone(h.it); c.id = ftUid('i'); c.label += ' (copy)'; h.s.items.splice(h.i + 1, 0, c); }); FB.sel = { k: 'item', id: c.id }; fbRepaint(); fbRepaintProps(); },
  fbCDel: el => { const h = fbItemFind(el.dataset.id); fbMut(() => { h.s.items.splice(h.i, 1); fbBody().sections.forEach(s => s.items.forEach(i => { if (i.cond && i.cond.item === h.it.id) i.cond = null; })); }); if (FB.sel?.id === h.it.id) FB.sel = null; fbRepaint(); fbRepaintProps(); toast(`“${esc(h.it.label)}” deleted · Ctrl+Z to undo`, 'info'); },
});
function fbChkProps() {
  const sel = FB.sel;
  if (!sel) return `<div class="fb-pe">${ic('list-checks', 'lg')}<b>Select an item or section</b><p>Set the response options, mandatory remarks, evidence requirements and conditions.</p></div>`;
  if (sel.k === 'sec') { const s = fbBody().sections.find(x => x.id === sel.id); if (!s) return ''; return `<div class="fb-ph"><span class="fb-phi">${ic('rows-3', 'sm')}</span><div><b>Checklist section</b><small>${s.items.length} items</small></div></div>${pgrp('General', pf('Section title', `<input class="input sm" data-sp="title" value="${esc(s.title)}">`))}`; }
  const h = fbItemFind(sel.id); if (!h) return ''; const it = h.it, opts = ftRespOpts(it);
  const others = fbBody().sections.flatMap(s => s.items).filter(x => x.id !== it.id);
  const ci = it.cond ? others.find(x => x.id === it.cond.item) : null;
  return `<div class="fb-ph"><span class="fb-phi">${ic('square-check-big', 'sm')}</span><div><b>Checklist item</b><small>in “${esc(h.s.title)}”</small></div></div>
  ${pgrp('General', `${pf('Item', `<input class="input sm" data-ip="label" value="${esc(it.label)}">`, { req: true })}${pf('Description', `<textarea class="textarea sm" rows="2" data-ip="desc">${esc(it.desc || '')}</textarea>`)}${psw('req', 'Mandatory item', it.req, { ns: 'ip' })}`)}
  ${pgrp('Responses', `${pf('Response options', `<select class="select sm" data-ip="resp">${FT_RESP_L.map(([v, l]) => `<option value="${v}" ${it.resp === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}${it.resp === 'custom' ? pf('Custom options (one per line)', `<textarea class="textarea sm" rows="4" data-ip="opts">${esc((it.opts || []).join('\n'))}</textarea>`) : ''}${pf('Counts as a negative answer', `<div class="ft-chips sm">${opts.map(o => `<label class="ft-chk"><input type="checkbox" data-ipneg="${esc(o)}" ${ftNegOf(it).includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`)}`)}
  ${pgrp('Remarks & evidence', `${pf('Remarks', `<select class="select sm" data-ip="remarks">${[['never', 'Optional'], ['neg', 'Required on a negative answer'], ['always', 'Always required']].map(([v, l]) => `<option value="${v}" ${it.remarks === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}${pf('Evidence attachment', `<select class="select sm" data-ip="evidence">${[['never', 'Not needed'], ['pos', 'Required on a positive answer'], ['neg', 'Required on a negative answer'], ['always', 'Always required']].map(([v, l]) => `<option value="${v}" ${it.evidence === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}`)}
  ${pgrp('Conditional item', `<p class="tiny faint">Show this item only when another item has a given answer.</p><select class="select sm" data-ipc="item" aria-label="Depends on item"><option value="">Always show</option>${others.map(x => `<option value="${x.id}" ${it.cond?.item === x.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select>${ci ? `<select class="select sm u-mt-6px" data-ipc="eq" aria-label="Answer">${ftRespOpts(ci).map(o => `<option ${it.cond.eq === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : ''}`, !!it.cond)}`;
}

/* ================= document ================= */
const FB_DOC_EL = [['heading', 'Heading', 'heading'], ['para', 'Paragraph', 'pilcrow'], ['field', 'Dynamic field', 'braces'], ['image', 'Image', 'image'], ['table', 'Table', 'table'], ['divider', 'Divider', 'minus'], ['sign', 'Signature block', 'signature'], ['summary', 'Verification summary', 'list-checks'], ['status', 'Verification status', 'badge-check'], ['evidence', 'Evidence section', 'camera'], ['pagebreak', 'Page break', 'separator-horizontal'],
  ['rtitle', 'Report title and status', 'badge-check'], ['details', 'Details table', 'table'], ['checks', 'Check results', 'list-checks'], ['legend', 'Status key', 'info']];
/* report statuses: same five, with the same meanings, as the printed BVS report */
const FB_THUMB = r => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="transform:rotate(${r}deg)"><path d="M2 10h4v12H4a2 2 0 0 1-2-2z"/><path d="M7.5 10.2 12 2a3.1 3.1 0 0 1 3 3.9L14 10h5.8a2 2 0 0 1 2 2.6l-2.4 8a2 2 0 0 1-1.9 1.4h-10z"/></svg>`;
const FB_GLYPH = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/>${d}</svg>`;
const FB_RES = [
  ['Positive', 'pos', FB_THUMB(0), 'Provided data completely matches the verifier’s record.'],
  ['Negative', 'neg', FB_THUMB(180), 'Provided data does not match the verifier’s record.'],
  ['Neutral', 'neu', FB_THUMB(90), 'Provided data partially matches the verifier’s record.'],
  ['Dilemma', 'dil', FB_GLYPH('<path d="M9.2 9a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.5-2.8 4"/><path d="M12 17.2v.1"/>'), 'Provided data is ambiguous, so the record cannot be verified.'],
  ['Interim', 'int', FB_GLYPH('<path d="M12 6.5V12l3.5 2"/>'), 'Interim report with the details verified as on date.'],
];
const fbRes = pg => FB_RES.find(r => r[0] === pg.sample) || FB_RES[0];
const fbLines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
function fbDocLib() {
  return `<div class="fb-lb"><div class="fb-lg"><div class="fb-lgt">Document elements</div><div class="fb-lgi">${FB_DOC_EL.map(([v, l, i]) => `<button class="fb-li" draggable="true" data-lib="${v}" data-cat="block" data-act="fbAdd" data-v="${v}">${ic(i, 'sm')}<span>${l}</span></button>`).join('')}</div></div>
  <div class="fb-lg"><div class="fb-lgt">Dynamic placeholders</div><p class="tiny faint" style="margin:0 4px 6px">Click to insert at the cursor. Values come from the case when the reporting module generates the document.</p><div class="fb-lgi">${FT_PH.map(([k, l]) => `<button class="fb-li ph" data-act="fbInsPh" data-v="${k}" title="${esc(l)}"><span class="mono tiny">{{${k}}}</span></button>`).join('')}</div></div></div>`;
}
/* check rows of the report: the case's results (D) or sample rows */
const fbRows = (b, pg, D) => D ? D.checks.map(x => ({ ...x, s: FB_RES.find(r => r[0] === x.s) || FB_RES[4], all: x.all.map(s => FB_RES.find(r => r[0] === s) || FB_RES[4]) }))
  : fbLines(b.rows || FT_REPORT_ROWS).map(l => { const [n, d] = l.split('|').map(x => x.trim()), s = /^education/i.test(n) ? fbRes(pg) : FB_RES[0]; return { n, d: d || '', q: 1, s, all: [s], m: s === FB_RES[0] ? 'NA' : 'Sample remark' }; });
/* D = real case data { ph: {placeholder: value}, result, checks } — without it the page shows sample values */
function fbDocPage(body, mode, D) { // mode: 'edit' | 'view'
  const pg = body.page, land = pg.orient === 'Landscape', w = land ? pg.h : pg.w, h = land ? pg.w : pg.h, view = mode === 'view';
  const sub = t => D ? esc(t).replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => esc(D.ph[k] ?? '')) : view ? pvPh(t) : esc(t);
  const res = D ? FB_RES.find(r => r[0] === D.result) : fbRes(pg), tone = r => ({ pos: 'ok', neg: 'bad', int: '' })[r[1]] ?? 'warn';
  const pages = [[]]; body.blocks.forEach(b => { if (b.type === 'pagebreak') { if (!view) pages[pages.length - 1].push(b); pages.push([]); } else pages[pages.length - 1].push(b); });
  const list = view ? pages : [body.blocks];
  const blk = b => {
    const on = !view && FB.sel?.k === 'block' && FB.sel.id === b.id, ce = !view ? `contenteditable="true" spellcheck="true" data-ce="${b.id}"` : '';
    let inner;
    switch (b.type) {
      case 'heading': inner = `<div class="dc-h l${b.level || 1}" ${ce}>${sub(b.text || '')}</div>`; break;
      case 'para': inner = `<p class="dc-p" ${ce}>${sub(b.text || '')}</p>`; break;
      case 'field': inner = `<div class="dc-f"><span>${esc(b.label || 'Field')}</span><b>${view ? sub(`{{${b.ph}}}`) : `<span class="dc-phc">{{${esc(b.ph)}}}</span>`}</b></div>`; break;
      case 'image': inner = `<div class="dc-img ${b.src || 'company'}">${b.src === 'client' ? `${ic('building-2')}<span>Client logo</span>` : b.src === 'placeholder' ? `${ic('image')}<span>Image</span>` : '<img src="/Asset/images/square-logo-web.svg" alt="Company logo">'}</div>`; break;
      case 'table': inner = `<table class="dc-t">${(b.rows || []).map((r, ri) => `<tr>${r.map((c, ci) => ri === 0 ? `<th ${view ? '' : `contenteditable="true" data-cec="${b.id}:${ri}:${ci}"`}>${sub(c)}</th>` : `<td ${view ? '' : `contenteditable="true" data-cec="${b.id}:${ri}:${ci}"`}>${sub(c)}</td>`).join('')}</tr>`).join('')}</table>`; break;
      case 'divider': inner = '<hr class="dc-hr">'; break;
      case 'sign': inner = `<div class="dc-sign">${(b.labels || ['Signature']).map(l => `<div><span class="dc-sl"></span><small>${esc(l)}</small></div>`).join('')}</div>`; break;
      case 'summary': inner = `<table class="dc-t dc-sum"><tr><th>Verification</th><th>Status</th><th>Remarks</th></tr>${D ? fbRows(b, pg, D).map(x => `<tr><td>${esc(x.n)}</td><td><span class="dc-st ${tone(x.s)}">${x.s[0]}</span></td><td>${esc(x.m)}</td></tr>`).join('') : (b.types || ['Address', 'Employment', 'Education', 'Court records', 'Identity']).map((t, i) => `<tr><td>${esc(t)}</td><td>${view ? `<span class="dc-st ${['ok', 'ok', 'warn', 'ok', 'ok'][i % 5]}">${['Verified', 'Clear', 'Minor Discrepancy', 'Verified', 'Clear'][i % 5]}</span>` : '<span class="dc-phc">{{verification_status}}</span>'}</td><td>${view ? 'Sample remark' : '<span class="dc-phc">{{verification_remarks}}</span>'}</td></tr>`).join('')}</table>`; break;
      case 'status': inner = `<div class="dc-status"><span>Overall verification status</span><b class="dc-st ${D ? tone(res) : 'ok'}">${D ? res[0] : view ? FT_PH_SAMPLE.verification_status : '{{verification_status}}'}</b></div>`; break;
      case 'evidence': inner = `<div class="dc-ev">${[...Array(+b.n || 2)].map((_, i) => `<figure><div>${ic('image')}</div><figcaption>Evidence ${i + 1}${view && !D ? ' · sample' : ''}</figcaption></figure>`).join('')}</div>`; break;
      case 'pagebreak': inner = '<div class="dc-pb"><span>Page break</span></div>'; break;
      case 'rtitle': inner = `<div class="rp-title ${res[1]}"><div class="rp-who"><div class="rp-h" ${ce}>${sub(b.text || 'Report title')}</div><b>${sub('{{candidate_name}}')}</b><span>${sub('{{candidate_id}}')}</span></div><div class="rp-res">${res[2]}<div><small>Overall status</small><b>${res[0]}</b></div></div></div>`; break;
      case 'details': inner = `<dl class="rp-dl">${fbLines(b.items || 'Label: {{candidate_name}}').map(l => { const w = l[0] === '*', t = l.replace(/^\*\s*/, ''), i = t.indexOf(':'), v = i < 0 ? '' : sub(t.slice(i + 1).trim()); return D && !v ? '' : `<div class="${w ? 'w' : ''}"><dt>${sub(i < 0 ? t : t.slice(0, i))}</dt><dd>${v}</dd></div>`; }).join('')}</dl>`; break;   // a case without a value leaves the field out
      case 'checks': { const L = fbRows(b, pg, D), A = L.flatMap(x => x.all), n = r => A.filter(x => x === r).length;
        inner = `<div class="rp-sum"><div class="rp-strip" aria-hidden="true">${A.map(x => `<i class="${x[1]}"></i>`).join('')}</div><p>${FB_RES.filter(n).map(r => `<b class="${r[1]}">${n(r)} ${r[0]}</b>`).join('')}</p></div>
        <table class="rp-t"><thead><tr><th>Check</th><th>What was confirmed</th><th class="n">Qty</th><th>Status</th><th>Remarks</th></tr></thead><tbody>${L.map(x => `<tr><td>${esc(x.n)}</td><td>${esc(x.d)}</td><td class="n">${x.q}</td><td><b class="rp-s ${x.s[1]}">${x.s[2]}${x.s[0]}</b></td><td>${esc(x.m)}</td></tr>`).join('')}</tbody></table>`; break; }
      case 'legend': inner = `<div class="rp-key">${FB_RES.map(r => `<div class="${r[1]}"><b>${r[2]}${r[0]}</b><p>${r[3]}</p></div>`).join('')}</div>`; break;
      default: inner = '';
    }
    if (view) return `<div class="dc-b">${inner}</div>`;
    const i = body.blocks.indexOf(b);
    return `<div class="dc-b ed ${on ? 'sel' : ''}" data-di="${b.id}" data-dk="block" data-act="fbSel" data-id="${b.id}"><span class="fb-grip" draggable="true" data-drag="block" data-id="${b.id}" title="Drag to move">${ic('grip-vertical', 'sm')}</span>${inner}<div class="fb-fa"><button class="fb-ab" data-act="fbBMv" data-id="${b.id}" data-d="-1" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>${ic('arrow-up', 'sm')}</button><button class="fb-ab" data-act="fbBMv" data-id="${b.id}" data-d="1" aria-label="Move down" ${i === body.blocks.length - 1 ? 'disabled' : ''}>${ic('arrow-down', 'sm')}</button><button class="fb-ab" data-act="fbBDup" data-id="${b.id}" aria-label="Duplicate">${ic('copy', 'sm')}</button><button class="fb-ab bad" data-act="fbBDel" data-id="${b.id}" aria-label="Delete">${ic('trash-2', 'sm')}</button></div></div>`;
  };
  const clientName = D ? D.ph.client_name : view ? FT_PH_SAMPLE.client_name : 'Client';
  return list.map((blocks, pi) => `<div class="dc-page ${land ? 'land' : ''} ${pg.theme === 'report' ? 'rp' : ''}" style="--pw:${w}mm;--ph:${h}mm;--pm:${pg.margin}mm">
    ${pg.watermark ? `<div class="dc-wm" aria-hidden="true">${esc(pg.watermark)}</div>` : ''}
    <header class="dc-head">${!pg.logo ? '' : pg.theme === 'report' ? '<img src="/Asset/images/square-logo-on-dark.svg" alt="Square by VHRS" class="dc-logo">' : '<img src="/Asset/images/square-logo-web.svg" alt="" class="dc-logo">'}<span class="grow">${sub(pg.header || '')}</span>${pg.clientLogo ? `<span class="dc-clogo">${ic('building-2', 'sm')}${esc(clientName)}</span>` : ''}</header>
    ${pg.conf && pi === 0 ? `<div class="dc-conf">${esc(pg.conf)}</div>` : ''}
    <div class="dc-body" ${view ? '' : 'data-dl="block:doc"'}>${blocks.map(blk).join('') || (view ? '' : `<div class="fb-drop-empty">${ic('plus', 'sm')}Drag elements here</div>`)}</div>
    <footer class="dc-foot"><span class="grow">${sub(pg.footer || '')}</span>${pg.pageNo ? `<span>Page ${pi + 1} of ${list.length}</span>` : ''}</footer></div>`).join('');
}
const fbDocCanvas = () => `<div class="dc-wrap">${fbDocPage(fbBody(), 'edit')}</div>`;
function fbDocAdd(type, at) {
  const b = fbBody(); let nb;
  fbMut(() => {
    nb = ftBlk(type, type === 'heading' ? { level: 2, text: 'Heading' } : type === 'para' ? { text: 'Paragraph text. Insert placeholders like {{candidate_name}}.' } : type === 'field' ? { label: 'Candidate', ph: 'candidate_name' } : type === 'table' ? { rows: [['Column 1', 'Column 2'], ['', ''], ['', '']] } : type === 'sign' ? { labels: ['Signature', 'Date'] } : type === 'evidence' ? { n: 2 } : type === 'image' ? { src: 'company' } : {});
    const sel = FB.sel?.k === 'block' ? b.blocks.findIndex(x => x.id === FB.sel.id) : -1;
    b.blocks.splice(at ? at.idx : sel >= 0 ? sel + 1 : b.blocks.length, 0, nb);
  });
  FB.sel = { k: 'block', id: nb.id }; fbRepaint(); fbRepaintProps(); $(`#fbCanvas [data-di="${nb.id}"]`)?.scrollIntoView({ block: 'nearest' });
}
Object.assign(ACT, {
  fbBMv: el => { const h = fbBlockFind(el.dataset.id), b = fbBody(), j = h.i + +el.dataset.d; if (j < 0 || j >= b.blocks.length) return; fbMut(() => { const [x] = b.blocks.splice(h.i, 1); b.blocks.splice(j, 0, x); }); fbRepaint(); },
  fbBDup: el => { const h = fbBlockFind(el.dataset.id); let c; fbMut(() => { c = ftClone(h.b); c.id = ftUid('b'); fbBody().blocks.splice(h.i + 1, 0, c); }); FB.sel = { k: 'block', id: c.id }; fbRepaint(); fbRepaintProps(); },
  fbBDel: el => { const h = fbBlockFind(el.dataset.id); fbMut(() => { fbBody().blocks.splice(h.i, 1); }); if (FB.sel?.id === h.b.id) FB.sel = null; fbRepaint(); fbRepaintProps(); toast('Element deleted · Ctrl+Z to undo', 'info'); },
  fbInsPh: el => {
    const tok = `{{${el.dataset.v}}}`, tgt = FB.docFocus;
    if (tgt && tgt.isConnected) {
      tgt.focus(); const s = getSelection(); if (FB.docRange && tgt.contains(FB.docRange.startContainer)) { s.removeAllRanges(); s.addRange(FB.docRange); } else { const r = document.createRange(); r.selectNodeContents(tgt); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
      document.execCommand('insertText', false, tok); return;
    }
    fbMut(() => { const nb = ftBlk('field', { label: (FT_PH.find(p => p[0] === el.dataset.v) || [, el.dataset.v])[1], ph: el.dataset.v }); const b = fbBody(); const i = FB.sel?.k === 'block' ? b.blocks.findIndex(x => x.id === FB.sel.id) : -1; b.blocks.splice(i >= 0 ? i + 1 : b.blocks.length, 0, nb); FB.sel = { k: 'block', id: nb.id }; });
    fbRepaint(); fbRepaintProps(); toast(`Added a dynamic field for ${esc(tok)} — click into text first to insert inline`, 'info');
  },
  fbTblRow: el => { const h = fbBlockFind(FB.sel.id); fbMut(() => { const r = h.b.rows; if (+el.dataset.d > 0) r.push(r[0].map(() => '')); else if (r.length > 1) r.pop(); }); fbRepaint(); fbRepaintProps(); },
  fbTblCol: el => { const h = fbBlockFind(FB.sel.id); fbMut(() => { const r = h.b.rows; if (+el.dataset.d > 0) r.forEach((row, i) => row.push(i ? '' : `Column ${row.length + 1}`)); else if (r[0].length > 1) r.forEach(row => row.pop()); }); fbRepaint(); fbRepaintProps(); },
});
function fbDocProps() {
  const pg = fbBody().page, sel = FB.sel, h = sel?.k === 'block' ? fbBlockFind(sel.id) : null, b = h?.b;
  const pgin = (k, v, o = {}) => `<input class="input sm" data-pg="${k}" value="${esc(v ?? '')}" ${o.t ? `type="${o.t}"` : ''} ${o.attr || ''} aria-label="${o.l || k}">`;
  const sampleP = pf('Show sample as', `<select class="select sm" data-pg="sample">${FB_RES.map(r => `<option ${fbRes(pg)[0] === r[0] ? 'selected' : ''}>${r[0]}</option>`).join('')}</select>`, { hint: 'For checking the design only' });
  const blockP = b ? pgrp(`${(FB_DOC_EL.find(x => x[0] === b.type) || [, 'Element'])[1]}`, ({
    heading: () => `${pf('Level', `<select class="select sm" data-bp="level">${[1, 2, 3].map(l => `<option value="${l}" ${+b.level === l ? 'selected' : ''}>Heading ${l}</option>`).join('')}</select>`)}<p class="tiny faint">Edit the text directly on the page.</p>`,
    para: () => '<p class="tiny faint">Edit the text directly on the page. Placeholders are filled with case data when the report is generated.</p>',
    field: () => `${pf('Label', `<input class="input sm" data-bp="label" value="${esc(b.label || '')}">`)}${pf('Placeholder', `<select class="select sm" data-bp="ph">${FT_PH.map(([k, l]) => `<option value="${k}" ${b.ph === k ? 'selected' : ''}>{{${k}}} · ${esc(l)}</option>`).join('')}</select>`)}`,
    image: () => pf('Source', `<select class="select sm" data-bp="src">${[['company', 'Company logo'], ['client', 'Client logo'], ['placeholder', 'Image placeholder']].map(([v, l]) => `<option value="${v}" ${b.src === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`),
    table: () => `<p class="tiny faint">${b.rows.length} rows × ${b.rows[0].length} columns · edit cells on the page</p><div class="row tight">${btn('Row', { c: 'xs', ic: 'plus', act: 'fbTblRow', data: 'data-d="1"' })}${btn('Row', { c: 'xs', ic: 'minus', act: 'fbTblRow', data: 'data-d="-1"' })}${btn('Column', { c: 'xs', ic: 'plus', act: 'fbTblCol', data: 'data-d="1"' })}${btn('Column', { c: 'xs', ic: 'minus', act: 'fbTblCol', data: 'data-d="-1"' })}</div>`,
    sign: () => pf('Signature lines (comma-separated)', `<input class="input sm" data-bp="labels" value="${esc((b.labels || []).join(', '))}">`),
    summary: () => pf('Verification rows (comma-separated)', `<input class="input sm" data-bp="types" value="${esc((b.types || ['Address', 'Employment', 'Education', 'Court records', 'Identity']).join(', '))}">`, { hint: 'Rows are filled from the case when the report is generated' }),
    rtitle: () => `<p class="tiny faint">Edit the title directly on the page. The status comes from the case.</p>${sampleP}`,
    checks: () => `${pf('Rows (one per line: Check | What was confirmed)', `<textarea class="textarea sm" rows="12" data-bp="rows">${esc(b.rows || FT_REPORT_ROWS)}</textarea>`, { hint: 'The reporting module fills status and remarks from the case' })}${sampleP}`,
    details: () => pf('Rows (one per line: Label: value)', `<textarea class="textarea sm" rows="10" data-bp="items">${esc(b.items || '')}</textarea>`, { hint: 'Start a line with * to use the full width' }),
    evidence: () => pf('Evidence slots', `<input class="input sm" type="number" min="1" max="8" data-bp="n" value="${b.n || 2}">`),
  })[b.type]?.() || '<p class="tiny faint">No settings for this element.</p>') : `<div class="fb-pe sm">${ic('info', 'sm')}<p>Select an element on the page to edit its settings.</p></div>`;
  return `${blockP}
  ${pgrp('Page', `<div class="row tight">${pf('Size', `<select class="select sm" data-pg="size">${['A4', 'A5', 'Letter', 'Custom'].map(s => `<option ${pg.size === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`, { cls: 'grow' })}${pf('Orientation', `<select class="select sm" data-pg="orient">${['Portrait', 'Landscape'].map(s => `<option ${pg.orient === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`, { cls: 'grow' })}</div>
    ${pg.size === 'Custom' ? `<div class="row tight">${pf('Width (mm)', pgin('w', pg.w, { t: 'number', attr: 'min="80" max="500"' }), { cls: 'grow' })}${pf('Height (mm)', pgin('h', pg.h, { t: 'number', attr: 'min="80" max="700"' }), { cls: 'grow' })}</div>` : ''}
    ${pf('Margins (mm)', pgin('margin', pg.margin, { t: 'number', attr: 'min="5" max="40"' }))}`, !b)}
  ${pgrp('Branding & header', `${psw('logo', 'Company logo', pg.logo, { ns: 'pg' })}${psw('clientLogo', 'Client logo', pg.clientLogo, { ns: 'pg' })}${pf('Header text', pgin('header', pg.header))}${pf('Footer text', pgin('footer', pg.footer))}${psw('pageNo', 'Page numbers', pg.pageNo, { ns: 'pg' })}`, false)}
  ${pgrp('Confidentiality', `${pf('Confidentiality statement', `<textarea class="textarea sm" rows="3" data-pg="conf">${esc(pg.conf || '')}</textarea>`)}${pf('Watermark', pgin('watermark', pg.watermark), { hint: 'e.g. CONFIDENTIAL · leave empty for none' })}`, false)}`;
}

/* ================= logic tab ================= */
function fbLogicHTML() {
  const fmt = fbFmt();
  if (fmt === 'checklist') { const items = fbBody().sections.flatMap(s => s.items), cond = items.filter(i => i.cond && i.cond.item); return `<div class="fb-page"><div class="fb-pagec"><h2 class="fb-h2">Checklist conditions</h2><p class="faint small u-mb-3">Checklist logic is set on each item: show an item only when another item has a given answer, and require remarks or evidence for negative or positive answers. Select an item in Design to change it.</p><div class="card u-overflow-hidden">${cond.length ? `<div class="list">${cond.map(i => { const src = items.find(x => x.id === i.cond.item); return `<div class="li"><span class="li-ic">${ic('split', 'sm')}</span><div class="meta"><b>${esc(i.label)}</b><small>Shown when “${esc(src ? src.label : 'deleted item')}” is ${esc(i.cond.eq)}</small></div>${btn('Edit', { c: 'xs', act: 'fbChkGo', data: `data-id="${i.id}"` })}</div>`; }).join('')}</div>` : `<div class="card-b">${empty('No conditional items', 'Open an item in Design and use “Conditional item” to show it only for certain answers.', 'split')}</div>`}</div><div class="fb-examples u-mt-3"><b class="small">Evidence & remarks rules</b><div><span class="tiny faint">${items.filter(i => i.remarks !== 'never').length} items need remarks · ${items.filter(i => i.evidence !== 'never').length} need evidence · ${items.filter(i => i.req).length} of ${items.length} mandatory</span></div></div></div></div>`; }
  if (fmt === 'sheet' || fmt === 'document') return `<div class="fb-page"><div class="fb-pagec">${empty(fmt === 'sheet' ? 'Logic lives in the sheet' : 'Documents don’t use rules', fmt === 'sheet' ? 'Use IF, AND and OR formulas, data validation and conditional formatting on the spreadsheet itself.' : 'Document templates are filled by the reporting module. Use placeholders for dynamic values.', 'workflow', btn('Back to design', { act: 'fbTab', data: 'data-v="design"' }))}</div></div>`;
  const rules = FB.W.data.rules || [], fields = ftFieldsOf(FB.W.data, fmt), secs = fmt === 'checklist' ? [] : fbBody().sections;
  const fsel = (v, attr, list = fields) => `<select class="select sm" ${attr}><option value="">Choose a field…</option>${list.map(f => `<option value="${f.id}" ${v === f.id ? 'selected' : ''}>${esc(f.label)}${f.secTitle ? ` · ${esc(f.secTitle)}` : ''}</option>`).join('')}</select>`;
  const valIn = (c, ri, ci) => { if (['empty', 'filled', 'checked'].includes(c.op)) return ''; const src = fields.find(f => f.id === c.f); const opts = src && src.opts && src.opts.length ? (src.type === 'vstatus' ? FB.W.data.statusOpts.filter(s => s.on).map(s => s.label || s.s) : src.opts) : src && src.type === 'vstatus' ? FB.W.data.statusOpts.filter(s => s.on).map(s => s.label || s.s) : null; if (opts && c.v && !opts.includes(c.v)) opts.unshift(c.v); return opts && !['has', 'gt', 'lt'].includes(c.op) ? `<select class="select sm" data-rk="cv" data-r="${ri}" data-c="${ci}" aria-label="Value">${opts.map(o => `<option ${c.v === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : `<input class="input sm" data-rk="cv" data-r="${ri}" data-c="${ci}" value="${esc(c.v || '')}" placeholder="Value" aria-label="Value">`; };
  const actTargets = a => FB_SEC_ACTS.has(a.do) ? `<select class="select sm" data-rk="at" data-r="${a._r}" data-a="${a._a}" aria-label="Section"><option value="">Choose a section…</option>${secs.map(s => `<option value="${s.id}" ${a.t === s.id ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}</select>` : fsel(a.t, `data-rk="at" data-r="${a._r}" data-a="${a._a}" aria-label="Target field"`, a.do === 'requireAttach' ? fields.filter(f => FT_FILE.has(f.type)) : a.do === 'setValue' ? fields.filter(f => f.type === 'calc' || f.type === 'text' || f.type === 'number') : fields);
  const acts = fmt === 'checklist' ? FT_ACTS.filter(a => ['show', 'hide', 'require', 'optional', 'requireAttach'].includes(a[0])) : FT_ACTS;
  return `<div class="fb-page"><div class="fb-pagec">
    <div class="row between u-mb-3"><div><h2 class="fb-h2">Conditional logic</h2><p class="faint small">No-code rules control visibility, required status, read-only status, sections, attachments and calculated values. Test them in Preview.</p></div><div class="row tight">${btn('Test in preview', { c: 'sm', ic: 'eye', act: 'fbPreview' })}${btn('Add rule', { c: 'sm primary', ic: 'plus', act: 'fbRuleAdd' })}</div></div>
    ${rules.length ? rules.map((r, ri) => `<article class="fb-rule ${r.on ? '' : 'off'}">
      <div class="fb-rule-h"><span class="fb-rule-n">${ri + 1}</span><input class="input sm grow" data-rk="name" data-r="${ri}" value="${esc(r.name || '')}" placeholder="Rule name" aria-label="Rule name"><label class="switch sm"><input type="checkbox" data-rk="on" data-r="${ri}" ${r.on ? 'checked' : ''}><i></i><span>${r.on ? 'On' : 'Off'}</span></label><button class="btn xs ghost icon" data-act="fbRuleDup" data-r="${ri}" title="Duplicate rule" aria-label="Duplicate rule">${ic('copy', 'sm')}</button><button class="btn xs ghost icon" data-act="fbRuleDel" data-r="${ri}" title="Delete rule" aria-label="Delete rule">${ic('trash-2', 'sm')}</button></div>
      <div class="fb-rule-b"><div class="fb-rule-l">When <select class="select sm inline" data-rk="match" data-r="${ri}" aria-label="Match"><option value="all" ${r.match === 'all' ? 'selected' : ''}>all (AND)</option><option value="any" ${r.match === 'any' ? 'selected' : ''}>any (OR)</option></select> of these are true</div>
        ${r.conds.map((c, ci) => `<div class="fb-cond">${ci ? `<span class="fb-join">${r.match === 'all' ? 'AND' : 'OR'}</span>` : '<span class="fb-join">IF</span>'}${fsel(c.f, `data-rk="cf" data-r="${ri}" data-c="${ci}" aria-label="Field"`)}<select class="select sm" data-rk="cop" data-r="${ri}" data-c="${ci}" aria-label="Operator">${FT_OPS.map(([v, l]) => `<option value="${v}" ${c.op === v ? 'selected' : ''}>${l}</option>`).join('')}</select>${valIn(c, ri, ci)}<button class="btn xs ghost icon" data-act="fbCondDel" data-r="${ri}" data-c="${ci}" aria-label="Remove condition" ${r.conds.length < 2 ? 'disabled' : ''}>${ic('x', 'sm')}</button></div>`).join('')}
        <button class="btn xs ghost" data-act="fbCondAdd" data-r="${ri}">${ic('plus', 'sm')}Condition</button>
        <div class="fb-rule-l u-mt-3">Then</div>
        ${r.acts.map((a, ai) => `<div class="fb-cond"><span class="fb-join then">DO</span><select class="select sm" data-rk="ado" data-r="${ri}" data-a="${ai}" aria-label="Action">${acts.map(([v, l]) => `<option value="${v}" ${a.do === v ? 'selected' : ''}>${l}</option>`).join('')}</select>${actTargets({ ...a, _r: ri, _a: ai })}${a.do === 'setValue' ? `<input class="input sm" data-rk="av" data-r="${ri}" data-a="${ai}" value="${esc(a.v || '')}" placeholder="Value or formula" aria-label="Value">` : ''}<button class="btn xs ghost icon" data-act="fbActDel" data-r="${ri}" data-a="${ai}" aria-label="Remove action" ${r.acts.length < 2 ? 'disabled' : ''}>${ic('x', 'sm')}</button></div>`).join('')}
        <button class="btn xs ghost" data-act="fbActAdd" data-r="${ri}">${ic('plus', 'sm')}Action</button>
        ${fbRuleIssues(r, fields, secs)}
      </div></article>`).join('') : `<div class="card">${empty('No rules yet', 'Example: if Verification Status is Major Discrepancy, show and require Discrepancy Details.', 'workflow', btn('Add rule', { c: 'primary', ic: 'plus', act: 'fbRuleAdd' }))}</div>`}
    <div class="fb-examples"><b class="small">Common rules</b>${[['Discrepancy → details', 'If Verification Status contains “Discrepancy”, show and require Discrepancy Details'], ['Physical visit → evidence', 'If Verification Method is Physical visit, show the visit evidence section'], ['Document missing → remarks', 'If Document Available is No, require Reason and Remarks'], ['Unable to verify → attempts', 'If status is Unable to Verify, require Attempt Details']].map(([t, d]) => `<div><b class="tiny">${t}</b><span class="tiny faint">${d}</span></div>`).join('')}</div>
  </div></div>`;
}
function fbRuleIssues(r, fields, secs) {
  const ids = new Set([...fields.map(f => f.id), ...secs.map(s => s.id)]), bad = [];
  r.conds.forEach(c => { if (!c.f) bad.push('Choose the field to test'); else if (!ids.has(c.f)) bad.push('A condition points at a deleted field'); });
  r.acts.forEach(a => { if (!a.t) bad.push('Choose what the action changes'); else if (!ids.has(a.t)) bad.push('An action points at a deleted field'); });
  return bad.length ? `<div class="fb-rule-warn">${ic('triangle-alert', 'sm')}${esc([...new Set(bad)].join(' · '))}</div>` : '';
}
const fbRuleMut = (fn, key) => { fbMut(fn, key); };
Object.assign(ACT, {
  fbRuleAdd: () => { fbMut(() => { (FB.W.data.rules = FB.W.data.rules || []).push(ftRule(`Rule ${(FB.W.data.rules || []).length + 1}`, [{ f: '', op: 'eq', v: '' }], [{ do: 'show', t: '' }])); }); fbRender(); setTimeout(() => { const r = $$('.fb-rule'); r[r.length - 1]?.scrollIntoView({ block: 'nearest' }); }, 20); },
  fbRuleDel: el => { const r = FB.W.data.rules[+el.dataset.r]; fbMut(() => FB.W.data.rules.splice(+el.dataset.r, 1)); fbRender(); toast(`Rule “${esc(r.name || 'Untitled')}” deleted · Ctrl+Z to undo`, 'info'); },
  fbRuleDup: el => { fbMut(() => { const c = ftClone(FB.W.data.rules[+el.dataset.r]); c.id = ftUid('r'); c.name = (c.name || 'Rule') + ' (copy)'; FB.W.data.rules.splice(+el.dataset.r + 1, 0, c); }); fbRender(); },
  fbCondAdd: el => { fbMut(() => FB.W.data.rules[+el.dataset.r].conds.push({ f: '', op: 'eq', v: '' })); fbRender(); },
  fbCondDel: el => { fbMut(() => FB.W.data.rules[+el.dataset.r].conds.splice(+el.dataset.c, 1)); fbRender(); },
  fbActAdd: el => { fbMut(() => FB.W.data.rules[+el.dataset.r].acts.push({ do: 'show', t: '' })); fbRender(); },
  fbActDel: el => { fbMut(() => FB.W.data.rules[+el.dataset.r].acts.splice(+el.dataset.a, 1)); fbRender(); },
});

/* ================= mapping tab ================= */
function fbMappingHTML() {
  const fmt = fbFmt();
  let rows = [];
  if (fbIsForm()) rows = fbAllFields().filter(x => !FT_LAYOUT.has(x.f.type) && !['signature', 'consent', 'location', 'calc', 'rating', 'table'].includes(x.f.type) && !FT_FILE.has(x.f.type)).map(x => ({ kind: 'field', id: x.f.id, label: x.f.label, key: x.f.key, sec: x.s.title, map: x.f.map, beh: x.f.beh, layer: x.f.layer }));
  const cells = fmt === 'sheet' ? fbBody().sheets.flatMap(sh => Object.entries(sh.cells).filter(([, c]) => c.t === 'master').map(([a, c]) => ({ sh, a, c }))) : fbIsForm() ? fbAllFields().filter(x => x.f.type === 'table').flatMap(x => x.f.sheet.sheets.flatMap(sh => Object.entries(sh.cells).filter(([, c]) => c.t === 'master').map(([a, c]) => ({ sh, a, c, tbl: x.f })))) : [];
  const mapped = rows.filter(r => r.map).length + cells.filter(c => c.c.src).length;
  return `<div class="fb-page"><div class="fb-pagec wide">
    <div class="row between u-mb-3"><div><h2 class="fb-h2">Master data mapping</h2><p class="faint small">Link fields to existing Square masters. Auto-fetched values fill in when the form is used in a case; previews use dummy data.</p></div><span class="chip accent nodot">${mapped} mapped</span></div>
    <div class="callout u-mb-3">${ic('shield-check')}<div><b>Declared and verified values are stored separately.</b> Fields marked <i>Candidate-declared</i> show what the candidate submitted; verification findings are saved to the verified layer and never overwrite it. Restricted identifiers (PAN, Aadhaar) can’t be mapped into reusable templates.</div></div>
    ${fmt === 'checklist' || fmt === 'document' ? `<div class="card">${empty(fmt === 'document' ? 'Documents use placeholders' : 'Checklists have no data fields', fmt === 'document' ? 'Placeholders such as {{candidate_name}} are resolved by the reporting module from Candidate, Client and Case masters.' : 'Checklist answers are recorded during verification and QC — there is nothing to map.', 'link-2')}</div>` : ''}
    ${rows.length ? `<div class="card u-overflow-hidden"><div class="tbl-wrap"><table class="t stack-sm fb-map"><thead><tr><th>Template field</th><th>Key</th><th>Data source</th><th>Behaviour</th><th>Stored as</th><th>Preview value</th></tr></thead><tbody>${rows.map(r => `<tr><td data-l="Field"><b class="small">${esc(r.label)}</b><div class="tiny faint">${esc(r.sec)}</div></td><td data-l="Key" class="mono tiny">${esc(r.key)}</td><td data-l="Source">${fbSrcSelect(r.map, `data-mp="map" data-id="${r.id}" aria-label="Data source for ${esc(r.label)}"`)}</td><td data-l="Behaviour">${r.map ? `<select class="select sm" data-mp="beh" data-id="${r.id}" aria-label="Behaviour">${FT_BEH.map(b => `<option ${r.beh === b ? 'selected' : ''}>${b}</option>`).join('')}</select>` : '<span class="faint small">Manual entry</span>'}</td><td data-l="Stored as">${r.map ? `<select class="select sm" data-mp="layer" data-id="${r.id}" aria-label="Stored as"><option value="Declared" ${r.layer === 'Declared' ? 'selected' : ''}>Candidate-declared</option><option value="Verified" ${r.layer !== 'Declared' ? 'selected' : ''}>Verified</option></select>` : '<span class="faint small">Verified</span>'}</td><td data-l="Preview" class="small">${r.map ? esc(ftSampleVal(r.map)) || '—' : '<span class="faint">—</span>'}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
    ${cells.length ? `<h3 class="fb-h3 u-mt-4">Master-data cells in ${fmt === 'sheet' ? 'sheets' : 'dynamic tables'}</h3><div class="card u-overflow-hidden"><div class="tbl-wrap"><table class="t stack-sm"><thead><tr><th>${fmt === 'sheet' ? 'Sheet' : 'Table'}</th><th>Cell</th><th>Data source</th><th>Preview value</th></tr></thead><tbody>${cells.map(x => `<tr><td data-l="Where" class="small">${esc(x.tbl ? x.tbl.label + ' · ' + x.sh.name : x.sh.name)}</td><td data-l="Cell" class="mono small">${x.a}</td><td data-l="Source" class="small">${x.c.src ? esc((ftSrcBy(x.c.src) || {}).m + ' · ' + (ftSrcBy(x.c.src) || {}).l) : '<span class="faint">Not set — edit the cell</span>'}</td><td data-l="Preview" class="small">${esc(ftSampleVal(x.c.src))}</td></tr>`).join('')}</tbody></table></div></div><p class="tiny faint u-mt-6px">Change cell sources in the spreadsheet editor (cell properties).</p>` : ''}
    <h3 class="fb-h3 u-mt-4">Approved sources</h3><div class="fb-srcs">${[...new Set(FT_SRC.map(s => s.m))].map(m => `<div><b class="small">${esc(m)}</b><span class="tiny faint">${FT_SRC.filter(s => s.m === m).map(s => s.restricted ? `<s title="Restricted">${esc(s.l)}</s>` : esc(s.l)).join(' · ')}</span></div>`).join('')}</div>
  </div></div>`;
}

/* ================= clients & assignment tab ================= */
function fbClientsHTML() {
  const W = FB.W, m = W.meta, t = FB.t, kids = ftStore().list.filter(x => x.parent === t.id), parent = t.parent ? ftBy(t.parent) : null;
  let diff = '';
  if (parent && fbIsForm() && ['standard', 'hybrid'].includes(parent.fmt)) {
    const pk = new Set(ftFieldsOf(parent.data, parent.fmt).map(f => f.key)), own = ftFieldsOf(W.data, t.fmt), ok = new Set(own.map(f => f.key));
    const add = own.filter(f => !pk.has(f.key)), rem = ftFieldsOf(parent.data, parent.fmt).filter(f => !ok.has(f.key));
    const reqDiff = own.filter(f => { const p = ftFieldsOf(parent.data, parent.fmt).find(x => x.key === f.key); return p && !!p.req !== !!f.req; });
    diff = `<div class="card"><div class="card-h"><div><h3>Differences from ${esc(parent.code)}</h3><p>Customised from the global template “${esc(parent.name)}”. The original is not affected by changes here.</p></div></div><div class="card-b"><div class="fb-diff">${add.length ? `<div><b class="small" style="color:var(--ok)">+ ${add.length} added</b>${add.map(f => `<span class="tag">${esc(f.label)}</span>`).join('')}</div>` : ''}${rem.length ? `<div><b class="small" style="color:var(--bad)">− ${rem.length} removed</b>${rem.map(f => `<span class="tag">${esc(f.label)}</span>`).join('')}</div>` : ''}${reqDiff.length ? `<div><b class="small">${reqDiff.length} with different mandatory setting</b>${reqDiff.map(f => `<span class="tag">${esc(f.label)} · ${f.req ? 'required' : 'optional'}</span>`).join('')}</div>` : ''}${!add.length && !rem.length && !reqDiff.length ? '<span class="faint small">Same fields as the global template.</span>' : ''}</div></div></div>`;
  }
  const svcName = c => (catBy(c) || { name: c }).name, cl = c => c === '*' ? 'All clients (global default)' : (clientBy(c)?.name || c);
  return `<div class="fb-page"><div class="fb-pagec wide">
    <div class="grid g2 u-mb-gap">
      <div class="card"><div class="card-h"><div><h3>Template scope</h3><p>Global templates are reusable across clients. Client-specific templates can add fields, questions and branding.</p></div></div><div class="card-b">
        <div class="seg" role="group" aria-label="Scope">${[['Global', 'Global'], ['Client', 'Client-specific']].map(([v, l]) => `<button class="${m.scope === v ? 'on' : ''}" data-act="fbScope" data-v="${v}" aria-pressed="${m.scope === v}">${l}</button>`).join('')}</div>
        <div class="field u-mt-3"><label>Applicable clients ${m.scope === 'Client' ? '<span class="req">*</span>' : ''}</label><div class="ft-chips">${CLIENTS.filter(c => c.status !== 'Prospect').map(c => `<label class="ft-chk ${m.scope === 'Global' ? 'dim' : ''}"><input type="checkbox" data-mc="${c.code}" ${m.clients.includes(c.code) ? 'checked' : ''} ${m.scope === 'Global' ? 'disabled' : ''}> <b class="mono tiny">${c.code}</b> ${esc(c.name)}</label>`).join('')}</div>${m.scope === 'Global' ? '<span class="hint">A global template applies to every client unless a client-specific template is assigned.</span>' : ''}</div>
      </div></div>
      <div class="card"><div class="card-h"><div><h3>Client-specific versions</h3><p>${m.scope === 'Global' ? 'Copies of this template customised for one client.' : parent ? `This template is customised from <b>${esc(parent.code)}</b>.` : 'This template is client-specific.'}</p></div>${m.scope === 'Global' ? btn('Customise for a client', { c: 'sm primary', ic: 'git-branch-plus', act: 'fbCustomise' }) : ''}</div><div class="card-b">
        ${kids.length ? `<div class="list u-bleed">${kids.map(k => `<div class="li"><span class="li-ic">${ic('building-2', 'sm')}</span><div class="meta"><b>${esc(k.name)}</b><small>${esc(k.code)} · ${esc(k.clients.join(', '))} · v${k.version} · ${k.status}</small></div>${btn('Open', { c: 'xs', act: 'fbOpenOther', data: `data-id="${k.id}"` })}</div>`).join('')}</div>` : parent ? `${btn(`Open ${parent.code}`, { c: 'sm', act: 'fbOpenOther', data: `data-id="${parent.id}"` })}` : '<p class="faint small">None yet.</p>'}
      </div></div>
    </div>
    ${diff}
    <div class="card u-mt-gap"><div class="card-h"><div><h3>Template assignment</h3><p>Decide which clients, services and packages use this template. One active default per client + service + package + purpose.</p></div>${btn('Add assignment', { c: 'sm primary', ic: 'plus', act: 'fbAsg' })}</div>
      ${W.assign.length ? `<div class="tbl-wrap"><table class="t stack-sm"><thead><tr><th>Client</th><th>Verification service</th><th>Package</th><th>Purpose</th><th>User role</th><th>Version</th><th>Default</th><th>Mandatory</th><th class="num">Order</th><th>Active</th><th></th></tr></thead><tbody>${W.assign.slice().sort((a, b) => a.order - b.order).map(a => `<tr class="${a.active ? '' : 'off'}"><td data-l="Client" class="small">${esc(cl(a.client))}</td><td data-l="Service" class="small"><span class="mono tiny">${esc(a.service)}</span> ${esc(svcName(a.service))}</td><td data-l="Package" class="small">${esc(a.pkg || 'Any')}</td><td data-l="Purpose" class="small">${esc(a.purpose)}</td><td data-l="Role" class="small">${a.role ? esc((ROLES.find(r => r.id === a.role) || {}).name || a.role) : 'Any'}</td><td data-l="Version" class="small mono">${a.ver === 'live' ? 'Active version' : 'v' + esc(a.ver)}</td><td data-l="Default">${a.def ? tchip('Default', 'accent') : '<span class="faint small">—</span>'}</td><td data-l="Mandatory" class="small">${a.mand ? 'Mandatory' : 'Optional'}</td><td data-l="Order" class="num">${a.order}</td><td data-l="Active">${a.active ? tchip('Active', 'ok') : tchip('Inactive')}</td><td class="num"><button class="btn xs ghost" data-act="fbAsg" data-id="${a.id}">Edit</button><button class="btn xs ghost icon" data-act="fbAsgDel" data-id="${a.id}" aria-label="Remove assignment">${ic('trash-2', 'sm')}</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="card-b">${empty('Not assigned yet', 'Add an assignment so the system knows when to use this template. Without one, a global default for the service is used.', 'list-checks')}</div>`}
    </div>
    <div class="card u-mt-gap"><div class="card-h"><div><h3>Test template resolution</h3><p>Which template would a new case use? Client-specific default first, then the global default. Uses saved assignments of active templates.</p></div></div><div class="card-b"><div class="ft-rs">${sel([['*', 'Any client (global)'], ...CLIENTS.map(c => [c.code, `${c.code} · ${c.name}`])], { id: 'rsClient', c: 'sm', v: m.clients[0] || 'MRB' })}${sel(CATALOG.map(k => [k.code, `${k.code} · ${k.name}`]), { id: 'rsSvc', c: 'sm', v: m.services[0] || 'EMP' })}${sel([['', 'Any package'], ...Object.keys(PACKAGES).map(p => [p, p])], { id: 'rsPkg', c: 'sm' })}${sel(FT_PURPOSE, { id: 'rsPur', c: 'sm', v: m.purpose })}${btn('Resolve', { c: 'sm', ic: 'search', act: 'fbResolve' })}</div><div id="rsOut" class="u-mt-3" role="status"></div></div></div>
  </div></div>`;
}
function fbAsgForm(a) {
  const W = FB.W, vers = FB.t.versions.map(v => v.v);
  return `<div class="form-grid">
    ${field('Client', sel([['*', 'All clients (global default)'], ...(W.meta.scope === 'Client' ? CLIENTS.filter(c => W.meta.clients.includes(c.code)) : CLIENTS.filter(c => c.status !== 'Prospect')).map(c => [c.code, `${c.code} · ${c.name}`])], { id: 'asClient', v: a.client }), { req: true })}
    ${field('Verification service', sel(CATALOG.map(k => [k.code, `${k.code} · ${k.name}`]), { id: 'asSvc', v: a.service }), { req: true, hint: 'From the Verification Master' })}
    ${field('Verification package', sel([['', 'Any package'], ...Object.keys(PACKAGES).map(p => [p, p])], { id: 'asPkg', v: a.pkg }))}
    ${field('Form purpose', sel(FT_PURPOSE, { id: 'asPur', v: a.purpose }))}
    ${field('Applicable user role', sel([['', 'Any role'], ...ROLES.filter(r => !['clientadmin', 'clientuser'].includes(r.id)).map(r => [r.id, r.name])], { id: 'asRole', v: a.role }))}
    ${field('Template version', sel([['live', 'Active version (follows activations)'], ...vers.map(v => [v, `Pin to v${v}`])], { id: 'asVer', v: a.ver }), { hint: 'Pinned versions do not change when a new version is activated' })}
    ${field('Display order', `<input class="input" type="number" min="1" max="99" id="asOrd" value="${a.order || 1}">`)}
    <div class="field"><label>Options</label><div class="col u-gap-2">${sw('Default template for this combination', a.def, 'asDef')}${sw('Mandatory', a.mand, 'asMand')}${sw('Active', a.active, 'asAct')}</div></div>
  </div><div id="asErr" role="alert"></div>`;
}
Object.assign(ACT, {
  fbScope: el => { fbMut(() => { FB.W.meta.scope = el.dataset.v; if (el.dataset.v === 'Global') FB.W.meta.clients = []; }); fbRender(); },
  fbOpenOther: el => { const go2 = () => fbOpen(el.dataset.id); if (FB.dirty) fbClose(false, go2); else { fbClose(true); go2(); } },
  fbCustomise: () => {
    if (FB.dirty) return toast('Save your changes first so the copy includes them', 'warn');
    modal('Customise for a client', `<p class="muted small u-mb-3">Creates a client-specific copy of <b>${esc(FB.t.name)}</b> (v${FB.t.version}). You can add mandatory fields, questions, statuses and branding without touching the global template.</p>${field('Client', sel(CLIENTS.filter(c => c.status !== 'Prospect').map(c => [c.code, `${c.code} · ${c.name}`]), { id: 'cuClient' }), { req: true })}`, { size: 'sm', ok: 'Create client copy', onOk: () => {
      const code = $('#cuClient').value, c = clientBy(code), src = FB.t;
      const t = ftMake({ name: `${c.name.split(' ')[0]} – ${src.name}`, fmt: src.fmt, vt: src.vt, services: src.services, purpose: src.purpose, scope: 'Client', clients: [code], desc: `Client-specific copy of ${src.code} for ${c.name}.`, parent: src.id }, ftClone(src.data), { note: `Customised from ${src.code} v${src.version}` });
      ftLog(t, 'Customised for client', `${code} from ${src.code}`); ftSave(); toast(`${esc(t.code)} created for ${esc(c.name)}`); fbClose(true); fbOpen(t.id, 'clients');
    } });
  },
  fbAsg: el => {
    const W = FB.W, a = el.dataset.id ? W.assign.find(x => x.id === el.dataset.id) : { id: null, client: W.meta.scope === 'Client' ? W.meta.clients[0] || '*' : '*', service: W.meta.services[0] || ftVT(W.meta.vt).codes[0] || 'EMP', pkg: '', purpose: W.meta.purpose, role: '', ver: 'live', def: true, mand: true, order: W.assign.length + 1, active: true };
    modal(a.id ? 'Edit assignment' : 'Add assignment', fbAsgForm(a), { size: 'lg', sub: `${esc(FB.t.code)} · ${esc(W.meta.name)}`, foot: `<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="fbAsgSave" data-id="${a.id || ''}">${a.id ? 'Save assignment' : 'Add assignment'}</button>` });
  },
  fbAsgSave: el => {
    const W = FB.W, id = el.dataset.id || null;
    const a = { id: id || ftUid('as'), client: $('#asClient').value, service: $('#asSvc').value, pkg: $('#asPkg').value, purpose: $('#asPur').value, role: $('#asRole').value, ver: $('#asVer').value, order: Math.max(1, +$('#asOrd').value || 1), def: $('#asDef').checked, mand: $('#asMand').checked, active: $('#asAct').checked };
    if (W.meta.scope === 'Client' && a.client === '*') { $('#asErr').innerHTML = `<div class="callout bad u-mt-3">${ic('circle-x')}<div>A client-specific template can’t be the global default. Pick one of its clients.</div></div>`; return; }
    const inThis = W.assign.filter(x => x.id !== a.id && a.def && a.active && x.def && x.active && x.client === a.client && x.service === a.service && (x.pkg || '') === (a.pkg || '') && x.purpose === a.purpose);
    const others = ftAssignConflicts(FB.t, a, a.id).filter(c => c.t.id !== FB.t.id);
    if (inThis.length || others.length) {
      const o = others[0];
      $('#asErr').innerHTML = `<div class="callout bad u-mt-3">${ic('circle-x')}<div><b>Conflicting default.</b> ${o ? `${esc(o.t.code)} · ${esc(o.t.name)} is already the default` : 'This template already has a default'} for ${esc(a.client === '*' ? 'all clients' : a.client)} + ${esc(a.service)}${a.pkg ? ' + ' + esc(a.pkg) : ''} (${esc(a.purpose)}). Turn off “Default” here, or remove the other default first.</div></div>`;
      return;
    }
    closeAll(); fbMut(() => { const i = W.assign.findIndex(x => x.id === a.id); if (i >= 0) W.assign[i] = a; else W.assign.push(a); }); fbRender(); toast(`Assignment ${id ? 'updated' : 'added'} · Save draft to keep it`, 'info');
  },
  fbAsgDel: el => { fbMut(() => { FB.W.assign = FB.W.assign.filter(x => x.id !== el.dataset.id); }); fbRender(); toast('Assignment removed · Ctrl+Z to undo', 'info'); },
  fbResolve: () => {
    const r = ftResolve($('#rsClient').value, $('#rsSvc').value, $('#rsPur').value, $('#rsPkg').value), out = $('#rsOut');
    out.innerHTML = r ? `<div class="fb-test ok">${ic('circle-check', 'sm')}<span><b>${esc(r.t.code)} · ${esc(r.t.name)}</b> ${r.a.ver === 'live' ? `v${(ftLive(r.t) || ftLatest(r.t)).v}` : `pinned v${esc(r.a.ver)}`} — via ${r.via}${r.a.pkg ? ` (${esc(r.a.pkg)} package)` : ''}</span></div>` : `<div class="fb-test bad">${ic('circle-x', 'sm')}<span>No active template is assigned for this combination and there is no global default. New cases would have no form.</span></div>`;
    if (FB.dirty) out.insertAdjacentHTML('beforeend', '<p class="tiny faint u-mt-6px">Unsaved assignment changes are not included — save the draft to test them.</p>');
  },
});

/* ================= versions + settings tabs ================= */
function fbVersionsTab() {
  const t = FB.t, log = ftStore().audit.filter(a => a.tpl === t.id).slice(0, 40);
  return `<div class="fb-page"><div class="fb-pagec wide"><div class="grid g-main">
    <div class="card"><div class="card-h"><div><h3>Versions</h3><p>Editing a version already used by cases creates a new version. Cases keep the version they were assigned.</p></div></div><div class="card-b">${ftVersionsHTML(t, true)}</div></div>
    <div class="card"><div class="card-h"><div><h3>Activity</h3><p>Template audit log</p></div></div><div class="card-b">${log.length ? `<ol class="ft-log">${log.map(a => `<li><b class="small">${esc(a.act)}</b><span class="small">${esc(a.detail)}</span><span class="tiny faint">${ftDate(a.at)} · ${esc(a.by)}</span></li>`).join('')}</ol>` : '<p class="faint small">No activity yet.</p>'}</div></div>
  </div></div></div>`;
}
function fbSettingsHTML() {
  const W = FB.W, m = W.meta, t = FB.t, d = W.data;
  return `<div class="fb-page"><div class="fb-pagec wide"><div class="grid g2">
    <div class="card"><div class="card-h"><div><h3>Template details</h3></div></div><div class="card-b"><div class="form-grid">
      ${field('Template code', `<input class="input mono" value="${t.code}" readonly aria-label="Template code">`, { hint: 'Auto-generated' })}
      ${field('Template format', `<input class="input" value="${FT_FMT[t.fmt].l}" readonly aria-label="Template format">`)}
      <div class="full">${field('Template name', `<input class="input" data-mm="name" value="${esc(m.name)}" aria-label="Template name">`, { req: true })}</div>
      ${field('Verification type', ftVTSelect(m.vt, { attr: 'data-mm="vt"' }), { req: true })}
      ${field('Form purpose', `<select class="select" data-mm="purpose">${FT_PURPOSE.map(p => `<option ${m.purpose === p ? 'selected' : ''}>${p}</option>`).join('')}</select>`)}
      <div class="full" id="fbSvc">${ftVT(m.vt).codes.length ? `<label class="lbl-t">Verification services</label><div class="ft-chips">${ftVT(m.vt).codes.map(c => `<label class="ft-chk"><input type="checkbox" data-msv="${c}" ${m.services.includes(c) ? 'checked' : ''}> <span class="mono tiny">${c}</span> ${esc(catBy(c).name)}</label>`).join('')}</div>` : `<p class="faint small">${esc(m.vt)} is a template-only type (not in the Verification Master).</p>`}</div>
      <div class="full">${field('Description', `<textarea class="textarea" data-mm="desc" rows="2">${esc(m.desc)}</textarea>`)}</div>
      ${field('Version', `<input class="input" value="V${ftLatest(t).v}" readonly aria-label="Version">`)}${field('Status', `<input class="input" value="${ftLatest(t).state === 'Draft' ? 'Draft' : t.status}" readonly aria-label="Status">`)}
    </div></div></div>
    <div class="col u-gap-gap">
    ${['standard', 'hybrid', 'sheet'].includes(t.fmt) ? `<div class="card"><div class="card-h"><div><h3>Verification status options</h3><p>From the Status Master. Choose which appear in this template, rename them for a client and set colours. Statuses are never assigned automatically.</p></div></div><div class="tbl-wrap"><table class="t"><thead><tr><th>Use</th><th>Label in this template</th><th>Colour</th><th>Status Master link</th></tr></thead><tbody>${d.statusOpts.map((s, i) => `<tr><td><input type="checkbox" data-so="on" data-i="${i}" ${s.on ? 'checked' : ''} aria-label="Use ${esc(s.s)}"></td><td><input class="input sm" data-so="label" data-i="${i}" value="${esc(s.label || s.s)}" aria-label="Label for ${esc(s.s)}"></td><td><span class="row tight"><span class="chip ${s.tone}" aria-hidden="true">●</span><select class="select sm" data-so="tone" data-i="${i}" aria-label="Colour">${FT_TONES.map(([v, l]) => `<option value="${v}" ${s.tone === v ? 'selected' : ''}>${l}</option>`).join('')}</select></span></td><td class="small faint">${esc(s.link || '—')}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
    <div class="card"><div class="card-h"><div><h3>Privacy & security</h3></div></div><div class="card-b"><div class="col u-gap-2">
      ${psw('consent', 'Require candidate consent before this form is used', d.settings.consent, { ns: 'st' })}
      ${psw('maskSensitive', 'Mask Confidential and Restricted fields by default', d.settings.maskSensitive, { ns: 'st' })}
      ${psw('clientBranding', 'Use client branding (logo, colours) where available', d.settings.clientBranding, { ns: 'st' })}
      ${pf('Data retention', `<select class="select sm" data-st="retention">${['Follow client retention policy', '2 years after closure', '3 years after closure', '5 years after closure', '7 years after closure'].map(r => `<option ${d.settings.retention === r ? 'selected' : ''}>${r}</option>`).join('')}</select>`)}
      <p class="tiny faint">Templates hold structure only. Don’t put real candidate data, government ID numbers, financial details or evidence into a reusable template — previews use dummy values. Field-level role visibility, masking and client isolation are enforced server-side when the form is used.</p>
    </div></div></div></div>
  </div></div></div>`;
}

/* ================= drag & drop + input binding ================= */
function fbBind(root) {
  const clearInd = () => { $$('.drop-before,.drop-end,.dragging', root).forEach(x => x.classList.remove('drop-before', 'drop-end', 'dragging')); };
  const kindOf = d => d.k === 'new' ? d.cat : d.k === 'sec' ? 'sec' : d.k;
  const container = (t, kind) => { let el = t.closest('[data-dl]'); while (el && el.dataset.dl.split(':')[0] !== kind) el = el.parentElement && el.parentElement.closest('[data-dl]'); return el; };
  const items = (cont, kind) => [...cont.children].filter(c => c.dataset && c.dataset.dk === ({ field: 'field', sec: 'sec', citem: 'citem', csec: 'csec', block: 'block' })[kind]);
  const indexAt = (cont, kind, x, y) => { const list = items(cont, kind); for (let i = 0; i < list.length; i++) { const r = list[i].getBoundingClientRect(); if (y < r.top) return i; if (y <= r.bottom && x < r.left + r.width / 2 && kind === 'field') return i; if (y <= r.top + r.height / 2 && kind !== 'field') return i; } return list.length; };
  root.addEventListener('dragstart', e => {
    if (e.target.closest('.ss')) return;
    const g = e.target.closest('[data-drag]'), lib = e.target.closest('[data-lib]');
    if (g) { FB.drag = { k: g.dataset.drag, id: g.dataset.id }; const card = g.closest('[data-di]'); if (card) { card.classList.add('dragging'); try { e.dataTransfer.setDragImage(card, 16, 16); } catch (x) { } } }
    else if (lib) FB.drag = { k: 'new', type: lib.dataset.lib, cat: lib.dataset.cat };
    else return;
    e.dataTransfer.effectAllowed = 'copyMove'; try { e.dataTransfer.setData('text/plain', 'square-template'); } catch (x) { }
  });
  root.addEventListener('dragover', e => {
    const d = FB.drag; if (!d) return;
    let kind = kindOf(d); if (d.k === 'new' && d.cat === 'field' && (d.type === 'section' || d.type === 'repeat')) kind = 'sec';
    const cont = container(e.target, kind); if (!cont) return;
    e.preventDefault(); e.dataTransfer.dropEffect = d.k === 'new' ? 'copy' : 'move';
    $$('.drop-before,.drop-end', root).forEach(x => x.classList.remove('drop-before', 'drop-end'));
    const i = indexAt(cont, kind, e.clientX, e.clientY), list = items(cont, kind);
    if (i < list.length) list[i].classList.add('drop-before'); else cont.classList.add('drop-end');
  });
  root.addEventListener('drop', e => {
    const d = FB.drag; if (!d) return;
    let kind = kindOf(d); if (d.k === 'new' && d.cat === 'field' && (d.type === 'section' || d.type === 'repeat')) kind = 'sec';
    const cont = container(e.target, kind); if (!cont) return;
    e.preventDefault(); const idx = indexAt(cont, kind, e.clientX, e.clientY), cid = cont.dataset.dl.split(':')[1];
    clearInd(); FB.drag = null; fbDrop(d, kind, cid, idx);
  });
  root.addEventListener('dragend', () => { clearInd(); FB.drag = null; });
  root.addEventListener('input', e => fbOnInput(e.target, e));
  root.addEventListener('change', e => fbOnChange(e.target, e));
  root.addEventListener('focusout', e => {
    const t = e.target;
    if (t.dataset && t.dataset.fp === 'key') { const h = fbFind(FB.sel?.id); if (h) { const before = h.f.key; fbMut(() => { h.f.key = ftSlug(t.value); fbUniqKey(h.f, h.f); }); if (h.f.key !== t.value) { t.value = h.f.key; if (before !== h.f.key) toast(`Key set to <span class="mono">${esc(h.f.key)}</span>`, 'info'); } } }
    if (t.dataset && (t.dataset.ce || t.dataset.cec)) { FB.docFocus = t; }
  });
  document.addEventListener('selectionchange', () => { if (!FB.open) return; const s = getSelection(); if (!s.rangeCount) return; const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement); const ce = n && n.closest && n.closest('#fbRoot [data-ce],#fbRoot [data-cec]'); if (ce) { FB.docFocus = ce; FB.docRange = s.getRangeAt(0).cloneRange(); } });
  root.addEventListener('keydown', e => {
    if (e.target.closest('.ss')) return; // sheet handles its own keys
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;
    if (e.key !== 'Escape') e.stopPropagation();
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 's') { e.preventDefault(); fbSave(); return; }
    if (!typing && ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? fbRedo() : fbUndo(); return; }
    if (!typing && ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); fbRedo(); return; }
    if (!typing && (e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); return; }
    if (!typing && (e.key === 'Delete' || e.key === 'Backspace') && FB.sel && FB.tab === 'design') {
      e.preventDefault(); const k = FB.sel.k, id = FB.sel.id;
      const act = k === 'field' ? 'fbDelF' : k === 'item' ? 'fbCDel' : k === 'block' ? 'fbBDel' : k === 'sec' ? 'fbDelSec' : null; if (act) ACT[act]({ dataset: { id } });
    }
  });
}
function fbDrop(d, kind, cid, idx) {
  const fmt = fbFmt(), b = fbBody();
  if (d.k === 'new') {
    if (kind === 'sec') return fmt === 'checklist' ? fbChkAdd('section', { idx }) : fbAddField(d.type, { idx });
    if (kind === 'field') return fbAddField(d.type, { sec: cid, idx });
    if (kind === 'citem') return fbChkAdd(d.type === 'item' ? 'item' : d.type, { sec: cid, idx });
    if (kind === 'block') return fbDocAdd(d.type, { idx });
    return;
  }
  const moveIn = (arr, from, to) => { const [x] = arr.splice(from, 1); arr.splice(from < to ? to - 1 : to, 0, x); };
  fbMut(() => {
    if (kind === 'sec' || kind === 'csec') { const i = b.sections.findIndex(s => s.id === d.id); if (i >= 0) moveIn(b.sections, i, idx); }
    else if (kind === 'block') { const i = b.blocks.findIndex(x => x.id === d.id); if (i >= 0) moveIn(b.blocks, i, idx); }
    else if (kind === 'field') { const h = fbFind(d.id), to = fbSecOf(cid); if (!h || !to) return; if (h.s === to) moveIn(to.fields, h.i, idx); else { h.s.fields.splice(h.i, 1); to.fields.splice(idx, 0, h.f); } }
    else if (kind === 'citem') { const h = fbItemFind(d.id), to = b.sections.find(s => s.id === cid); if (!h || !to) return; if (h.s === to) moveIn(to.items, h.i, idx); else { h.s.items.splice(h.i, 1); to.items.splice(idx, 0, h.it); } }
  });
  fbRepaint();
  const el = $(`#fbCanvas [data-di="${d.id}"]`); if (el) el.classList.add('fb-new');
}
function fbOnInput(t, e) {
  if (t.id === 'fbName') { fbMut(() => { FB.W.meta.name = t.value; }, 'name'); const h = $('.fb-fhead h2'); if (h) h.textContent = t.value || 'Untitled template'; return; }
  if (t.id === 'fbLibQ') { FB.libQ = t.value; const lb = $('#fbLib'); if (lb) { lb.innerHTML = fbLibHTML(); const q = $('#fbLibQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); } return; }
  const ds = t.dataset || {};
  if (ds.fp && !['checkbox'].includes(t.type) && t.tagName !== 'SELECT') {
    const h = fbFind(FB.sel?.id); if (!h) return; const k = ds.fp;
    fbMut(() => { if (k === 'opts') h.f.opts = t.value.split('\n').map(s => s.trim()).filter(Boolean); else if (['maxLen', 'min', 'max', 'maxMB', 'maxFiles', 'h'].includes(k)) h.f[k] = t.value === '' ? '' : +t.value; else if (k === 'key') h.f.key = t.value; else h.f[k] = t.value; }, `fp:${h.f.id}:${k}`);
    if (k === 'expr') { const ct = $('#fbCalcTest'); if (ct) ct.innerHTML = fbCalcTest(h.f); }
    fbRefreshField(h.f.id); return;
  }
  if (ds.sp && t.type !== 'checkbox') { const s = fbBody().sections.find(x => x.id === FB.sel?.id); if (!s) return; fbMut(() => { s[ds.sp] = ds.sp === 'maxRep' ? Math.max(1, +t.value || 1) : t.value; }, `sp:${s.id}:${ds.sp}`); fbRepaintKeep(); return; }
  if (ds.ip && t.type !== 'checkbox' && t.tagName !== 'SELECT') { const h = fbItemFind(FB.sel?.id); if (!h) return; fbMut(() => { h.it[ds.ip] = ds.ip === 'opts' ? t.value.split('\n').map(s => s.trim()).filter(Boolean) : t.value; }, `ip:${h.it.id}:${ds.ip}`); fbRepaintKeep(); return; }
  if (ds.ce) { const h = fbBlockFind(ds.ce); if (!h) return; fbMut(() => { h.b.text = t.innerText.replace(/\n+$/, ''); }, `ce:${ds.ce}`); return; }
  if (ds.cec) { const [id, r, c] = ds.cec.split(':'); const h = fbBlockFind(id); if (!h) return; fbMut(() => { h.b.rows[+r][+c] = t.innerText.trim(); }, `cec:${ds.cec}`); return; }
  if (ds.bp && t.tagName !== 'SELECT') { const h = fbBlockFind(FB.sel?.id); if (!h) return; fbMut(() => { h.b[ds.bp] = ['labels', 'types'].includes(ds.bp) ? t.value.split(',').map(s => s.trim()).filter(Boolean) : ds.bp === 'n' ? Math.max(1, Math.min(8, +t.value || 1)) : t.value; }, `bp:${h.b.id}:${ds.bp}`); fbRepaintKeep(); return; }
  if (ds.pg && t.type !== 'checkbox' && t.tagName !== 'SELECT') { fbMut(() => { const pg = fbBody().page; pg[ds.pg] = ['margin', 'w', 'h'].includes(ds.pg) ? Math.max(1, +t.value || 1) : t.value; }, `pg:${ds.pg}`); fbRepaintKeep(); return; }
  if (ds.vis && t.tagName === 'INPUT') { fbSetVis(ds.vis, ds.vk, t.value); return; }
  if (ds.rk && t.tagName === 'INPUT' && t.type !== 'checkbox') { const r = FB.W.data.rules[+ds.r]; fbMut(() => { if (ds.rk === 'name') r.name = t.value; if (ds.rk === 'cv') r.conds[+ds.c].v = t.value; if (ds.rk === 'av') r.acts[+ds.a].v = t.value; }, `rk:${r.id}:${ds.rk}:${ds.c || ds.a || ''}`); return; }
  if (ds.mm && t.tagName !== 'SELECT') { fbMut(() => { FB.W.meta[ds.mm] = t.value; }, 'mm:' + ds.mm); if (ds.mm === 'name') { const n = $('#fbName'); if (n) n.value = t.value; } return; }
  if (ds.so && t.type !== 'checkbox' && t.tagName !== 'SELECT') { fbMut(() => { FB.W.data.statusOpts[+ds.i][ds.so] = t.value; }, `so:${ds.i}:${ds.so}`); return; }
}
function fbOnChange(t) {
  const ds = t.dataset || {};
  if (ds.fp && (t.type === 'checkbox' || t.tagName === 'SELECT')) {
    const h = fbFind(FB.sel?.id); if (!h) return; const k = ds.fp, v = t.type === 'checkbox' ? t.checked : t.value;
    fbMut(() => { if (k === 'report') h.f.report = v; else h.f[k] = v; if (k === 'map') { const s = ftSrcBy(v); if (!v) { delete h.f.beh; delete h.f.layer; } else { h.f.beh = s.b; h.f.layer = s.layer || 'Verified'; if (s.sens) h.f.sens = s.sens; } h.f.ro = (h.f.beh || '') === 'Auto-fetch'; } if (k === 'beh') h.f.ro = v === 'Auto-fetch'; });
    fbRefreshField(h.f.id); if (['map', 'val', 'beh', 'sens'].includes(k)) fbRepaintProps(); return;
  }
  if (ds.fprole) { const h = fbFind(FB.sel?.id); if (!h) return; fbMut(() => { const s = new Set(h.f.roles || []); t.checked ? s.add(ds.fprole) : s.delete(ds.fprole); h.f.roles = [...s]; }); fbRefreshField(h.f.id); return; }
  if (ds.sp && t.type === 'checkbox') { const s = fbBody().sections.find(x => x.id === FB.sel?.id); fbMut(() => { s[ds.sp] = t.checked; }); fbRepaint(); fbRepaintProps(); return; }
  if (ds.ip && (t.type === 'checkbox' || t.tagName === 'SELECT')) { const h = fbItemFind(FB.sel?.id); if (!h) return; fbMut(() => { h.it[ds.ip] = t.type === 'checkbox' ? t.checked : t.value; if (ds.ip === 'resp') { h.it.neg = null; if (t.value === 'custom' && !(h.it.opts || []).length) h.it.opts = ['Option A', 'Option B']; } }); fbRepaint(); fbRepaintProps(); return; }
  if (ds.ipneg != null) { const h = fbItemFind(FB.sel?.id); fbMut(() => { const s = new Set(ftNegOf(h.it)); t.checked ? s.add(ds.ipneg) : s.delete(ds.ipneg); h.it.neg = [...s]; }); fbRepaint(); return; }
  if (ds.ipc) { const h = fbItemFind(FB.sel?.id); fbMut(() => { if (ds.ipc === 'item') { if (!t.value) h.it.cond = null; else { const o = fbItemFind(t.value).it; h.it.cond = { item: t.value, eq: ftRespOpts(o)[0] }; } } else h.it.cond.eq = t.value; }); fbRepaint(); fbRepaintProps(); return; }
  if (ds.bp && t.tagName === 'SELECT') { const h = fbBlockFind(FB.sel?.id); fbMut(() => { h.b[ds.bp] = ds.bp === 'level' ? +t.value : t.value; }); fbRepaint(); return; }
  if (ds.pg && (t.type === 'checkbox' || t.tagName === 'SELECT')) { fbMut(() => { const pg = fbBody().page; pg[ds.pg] = t.type === 'checkbox' ? t.checked : t.value; if (ds.pg === 'size' && t.value !== 'Custom') Object.assign(pg, { A4: { w: 210, h: 297 }, A5: { w: 148, h: 210 }, Letter: { w: 216, h: 279 } }[t.value]); }); fbRepaint(); fbRepaintProps(); return; }
  if (ds.vis && t.tagName === 'SELECT') { fbSetVis(ds.vis, ds.vk, t.value); fbRepaintProps(); fbRepaint(); return; }
  if (ds.rk && (t.tagName === 'SELECT' || t.type === 'checkbox')) {
    const r = FB.W.data.rules[+ds.r];
    fbMut(() => { if (ds.rk === 'on') r.on = t.checked; if (ds.rk === 'match') r.match = t.value; if (ds.rk === 'cf') { r.conds[+ds.c].f = t.value; const src = ftFieldsOf(FB.W.data, fbFmt()).find(f => f.id === t.value); r.conds[+ds.c].v = src && src.opts && src.opts.length ? src.opts[0] : ''; } if (ds.rk === 'cop') r.conds[+ds.c].op = t.value; if (ds.rk === 'cv') r.conds[+ds.c].v = t.value; if (ds.rk === 'ado') { const was = FB_SEC_ACTS.has(r.acts[+ds.a].do); r.acts[+ds.a].do = t.value; if (was !== FB_SEC_ACTS.has(t.value)) r.acts[+ds.a].t = ''; } if (ds.rk === 'at') r.acts[+ds.a].t = t.value; });
    fbRender(); return;
  }
  if (ds.mp) { const h = fbFind(ds.id); if (!h) return; fbMut(() => { if (ds.mp === 'map') { const s = ftSrcBy(t.value); h.f.map = t.value || undefined; if (s) { h.f.beh = s.b; h.f.layer = s.layer || 'Verified'; } else { delete h.f.beh; delete h.f.layer; } } else h.f[ds.mp] = t.value; h.f.ro = (h.f.beh || '') === 'Auto-fetch'; }); fbRender(); return; }
  if (ds.mc) { fbMut(() => { const s = new Set(FB.W.meta.clients); t.checked ? s.add(ds.mc) : s.delete(ds.mc); FB.W.meta.clients = [...s]; }); return; }
  if (ds.mm && t.tagName === 'SELECT') { fbMut(() => { FB.W.meta[ds.mm] = t.value; if (ds.mm === 'vt') FB.W.meta.services = ftVT(t.value).codes.slice(); }); if (ds.mm === 'vt') fbRender(); return; }
  if (ds.msv) { fbMut(() => { const s = new Set(FB.W.meta.services); t.checked ? s.add(ds.msv) : s.delete(ds.msv); FB.W.meta.services = [...s]; }); return; }
  if (ds.so && (t.type === 'checkbox' || t.tagName === 'SELECT')) { fbMut(() => { FB.W.data.statusOpts[+ds.i][ds.so] = t.type === 'checkbox' ? t.checked : t.value; }); fbRender(); return; }
  if (ds.st) { fbMut(() => { FB.W.data.settings[ds.st] = t.type === 'checkbox' ? t.checked : t.value; }); return; }
}
function fbRefreshField(id) {
  const el = $(`#fbCanvas [data-di="${id}"]`), h = fbFind(id); if (!el || !h) return;
  const tmp = document.createElement('div'); tmp.innerHTML = fbFieldHTML(h.f, h.s, h.i, h.s.fields.length); const n = tmp.firstElementChild; el.replaceWith(n);
}
function fbRepaintKeep() { const a = document.activeElement, id = a && a.dataset ? Object.entries(a.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${v}"]`).join('') : ''; fbRepaint(); if (id && a && !a.isConnected) { const n = $('#fbRoot ' + id); n && n.focus(); } }

/* ---------- guards: route change, refresh, reopen after refresh ---------- */
window.addEventListener('sq:route', () => {
  if (!FB.open || pathRoute() === 'forms') return;
  const target = pathRoute();
  if (FB.dirty) { setAddress('/forms'); render(); fbClose(false, () => go(target)); }
  else fbClose(true);
});
window.addEventListener('beforeunload', e => { if (FB.open && FB.dirty) { e.preventDefault(); e.returnValue = ''; } });
const _ftView = VIEWS.forms;
VIEWS.forms = () => { const h = _ftView(); if (!FB.open) { let id = null; try { id = sessionStorage.getItem('sq.ft.open'); } catch (e) { } if (id && ftBy(id)) AFTER.push(() => fbOpen(id)); } return h; };

/* ================= preview & testing ================= */
const PV = { cfg: null, vals: {}, rep: {}, dev: 'desktop', errs: {}, files: {}, role: 'superadmin', fired: [], chk: {}, tested: false };
function pvOpen(cfg) {
  Object.assign(PV, { cfg, vals: {}, rep: {}, dev: 'desktop', errs: {}, files: {}, role: S.role === 'clientadmin' || S.role === 'clientuser' ? 'superadmin' : S.role, fired: [], chk: {}, tested: false });
  pvAutofill();
  modal(`Preview · ${esc(cfg.name)}`, `<div id="pvRoot" class="pv"></div>`, { size: 'xl ft-pvm', foot: false, sub: `${esc(cfg.code)} · v${esc(cfg.v)} · sample data only — nothing is saved or submitted${cfg.note ? ' · ' + esc(cfg.note) : ''}` });
  pvRender();
}
function pvAutofill() {
  const cfg = PV.cfg; if (!['standard', 'hybrid'].includes(cfg.fmt)) return;
  cfg.data.body.sections.forEach(s => s.fields.forEach(f => { if (f.map && (f.beh || '').startsWith('Auto-fetch')) PV.vals[f.id] = ftSampleVal(f.map); else if (f.def) PV.vals[f.id] = f.def; }));
}
const pvPh = t => esc(t).replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => FT_PH_SAMPLE[k] != null ? `<mark class="dc-phv" title="{{${k}}}">${esc(FT_PH_SAMPLE[k])}</mark>` : `<mark class="dc-phv bad" title="Unknown placeholder">${m}</mark>`);
function pvCalc(expr, get) {
  if (!expr) return '';
  const src = expr.replace(/\{([a-z0-9_]+)\}/g, (m, k) => { const v = get(k); if (v === '' || v == null) return '""'; if (typeof v === 'number' || (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v))) return String(v); return `"${String(v).replace(/"/g, '""')}"`; });
  const v = FX.run(src, { ref: () => ({ err: '#REF!' }), range: () => [] });
  return FX.isErr(v) ? v.err : typeof v === 'number' ? String(Math.round(v * 100) / 100) : FX.toStr(v);
}
function pvEval() {
  const d = PV.cfg.data, fields = d.body.sections.flatMap(s => s.fields.map(f => ({ f, s }))), st = {}, sec = {};
  fields.forEach(({ f }) => { st[f.id] = { vis: !f.hidden, req: !!f.req, ro: !!f.ro, attach: false }; });
  d.body.sections.forEach(s => { sec[s.id] = true; });
  const rules = (d.rules || []).filter(r => r.on && r.conds.every(c => c.f) && r.acts.every(a => a.t));
  rules.forEach(r => r.acts.forEach(a => { if (a.do === 'show' && st[a.t]) st[a.t].vis = false; if (a.do === 'showSection' && a.t in sec) sec[a.t] = false; }));
  const val = id => PV.vals[id];
  const test = c => {
    const v = val(c.f), sv = Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v), w = String(c.v ?? '');
    switch (c.op) {
      case 'eq': return Array.isArray(v) ? v.includes(w) : sv.toLowerCase() === w.toLowerCase();
      case 'ne': return Array.isArray(v) ? !v.includes(w) : sv.toLowerCase() !== w.toLowerCase();
      case 'has': return sv.toLowerCase().includes(w.toLowerCase());
      case 'empty': return sv === '' || v === false;
      case 'filled': return sv !== '' && v !== false;
      case 'gt': return sv !== '' && +sv > +w; case 'lt': return sv !== '' && +sv < +w;
      case 'checked': return v === true || (Array.isArray(v) && v.length > 0);
    }
    return false;
  };
  PV.fired = [];
  const calcOverride = {};
  rules.forEach(r => {
    const hit = r.match === 'any' ? r.conds.some(test) : r.conds.every(test);
    if (!hit) return; PV.fired.push(r.id);
    r.acts.forEach(a => { const s = st[a.t];
      switch (a.do) { case 'show': s && (s.vis = true); break; case 'hide': s && (s.vis = false); break; case 'require': s && (s.req = true); break; case 'optional': s && (s.req = false); break; case 'readonly': s && (s.ro = true); break; case 'editable': s && (s.ro = false); break; case 'showSection': sec[a.t] = true; break; case 'hideSection': sec[a.t] = false; break; case 'requireAttach': s && (s.req = true, s.attach = true); break; case 'setValue': calcOverride[a.t] = a.v; break; }
    });
  });
  // role visibility
  fields.forEach(({ f }) => { if (f.roles && f.roles.length && !f.roles.includes(PV.role)) st[f.id].role = true; });
  // calculated fields
  const byKey = k => { const x = fields.find(y => y.f.key === k); return x ? val(x.f.id) : ''; };
  fields.forEach(({ f }) => { if (f.type === 'calc') PV.vals[f.id] = calcOverride[f.id] != null ? (String(calcOverride[f.id]).startsWith('=') ? pvCalc(String(calcOverride[f.id]).slice(1), byKey) : calcOverride[f.id]) : pvCalc(f.expr, byKey); else if (calcOverride[f.id] != null) PV.vals[f.id] = calcOverride[f.id]; });
  return { st, sec, rules };
}
function pvOpts(f) {
  if (f.type === 'vstatus' || f.map === 'status.list') return PV.cfg.data.statusOpts.filter(s => s.on).map(s => s.label || s.s);
  if (f.map === 'geo.country') return Object.keys(FT_GEO);
  if (f.map === 'geo.state') { const c = pvMappedVal('geo.country'); return c && FT_GEO[c] ? Object.keys(FT_GEO[c]) : []; }
  if (f.map === 'geo.city') { const c = pvMappedVal('geo.country'), s = pvMappedVal('geo.state'); return c && s && FT_GEO[c] && FT_GEO[c][s] ? FT_GEO[c][s] : []; }
  if (f.map === 'doc.type') return FT_DOCS;
  if (f.map === 'vm.type' || f.type === 'vtype') return FT_VT.filter(x => x.master).map(x => x.t);
  return f.opts || [];
}
const pvMappedVal = k => { for (const s of PV.cfg.data.body.sections) for (const f of s.fields) if (f.map === k) return PV.vals[f.id]; return ''; };
const pvMasked = f => f.mask && PV.cfg.data.settings.maskSensitive !== false && !['superadmin', 'manager'].includes(PV.role);
function pvField(f, st, rid) {
  const id = 'pv_' + f.id + (rid != null ? '_' + rid : ''), vk = f.id + (rid != null ? '#' + rid : ''), v = PV.vals[vk] ?? (rid != null ? '' : PV.vals[f.id]) ?? '', ro = st.ro, err = PV.errs[vk];
  const lbl = `<label class="pv-l" for="${id}">${esc(f.label)}${st.req ? '<span class="req">*</span>' : ''}${['Confidential', 'Restricted'].includes(f.sens) ? `<span class="pv-sens" title="${f.sens}">${ic('lock', 'sm')}</span>` : ''}</label>`;
  const help = f.help ? `<span class="pv-h">${esc(f.help)}</span>` : '', e = err ? `<span class="pv-e" role="alert">${ic('circle-x', 'sm')}${esc(err)}</span>` : '';
  const attrs = `id="${id}" data-pv="${vk}" ${ro ? 'readonly' : ''} ${err ? 'aria-invalid="true"' : ''}`;
  const auto = f.map && (f.beh || '').startsWith('Auto-fetch') ? `<span class="pv-auto">${ic('link-2', 'sm')}${esc((ftSrcBy(f.map) || {}).m || '')}</span>` : '';
  let ctl;
  switch (f.type) {
    case 'heading': return `<h3 class="pv-hd w-${f.w || 'full'}">${esc(f.label)}</h3>`;
    case 'para': return `<p class="pv-p w-${f.w || 'full'}">${esc(f.text || f.label)}</p>`;
    case 'divider': return '<hr class="pv-hr w-full">';
    case 'spacer': return `<div class="w-full" style="height:${f.h || 24}px"></div>`;
    case 'pagebreak': return `<div class="pv-pb w-full"><span>Page break</span></div>`;
    case 'textarea': case 'vremarks': case 'address': ctl = `<textarea class="textarea" ${attrs} rows="${f.type === 'address' ? 3 : 3}" ${f.maxLen ? `maxlength="${f.maxLen}"` : ''} placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>`; break;
    case 'number': ctl = `<input class="input" type="number" ${attrs} value="${esc(v)}" ${f.min !== '' && f.min != null ? `min="${f.min}"` : ''} ${f.max !== '' && f.max != null ? `max="${f.max}"` : ''} placeholder="${esc(f.ph || '')}">`; break;
    case 'amount': ctl = amtInp({ v, dec: f.dec ?? 2, cur: f.cur, ph: f.ph, words: f.words, attrs }); break;
    case 'email': ctl = `<input class="input" type="email" ${attrs} value="${esc(v)}" placeholder="${esc(f.ph || 'name@example.com')}">`; break;
    case 'phone': ctl = `<input class="input" type="tel" ${attrs} value="${esc(v)}" placeholder="${esc(f.ph || '98765 43210')}">`; break;
    case 'url': ctl = `<input class="input" type="url" ${attrs} value="${esc(v)}" placeholder="${esc(f.ph || 'https://')}">`; break;
    case 'date': case 'vdate': ctl = `<input class="input" type="date" ${attrs} value="${esc(v)}">`; break;
    case 'daterange': { const [a, b] = String(v || '|').split('|'); ctl = `<div class="pv-2"><input class="input" type="date" id="${id}" data-pv="${vk}" data-part="0" value="${esc(a)}" aria-label="${esc(f.label)} from" ${ro ? 'readonly' : ''}><input class="input" type="date" data-pv="${vk}" data-part="1" value="${esc(b)}" aria-label="${esc(f.label)} to" ${ro ? 'readonly' : ''}></div>`; break; }
    case 'dropdown': case 'vtype': case 'vstatus': case 'disc': case 'vmethod': { const opts = pvOpts(f); ctl = `<select class="select" ${attrs} ${ro ? 'disabled' : ''}><option value="">${f.map && f.map.startsWith('geo.') && !opts.length ? 'Choose the parent field first' : 'Choose…'}</option>${opts.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`; if (f.type === 'vstatus' && v) { const so = PV.cfg.data.statusOpts.find(s => (s.label || s.s) === v); ctl += so ? `<span class="chip ${so.tone} pv-stc">${esc(v)}</span>` : ''; } break; }
    case 'radio': case 'mchoice': case 'yna': ctl = `<div class="pv-opts ${f.type === 'yna' ? 'seg' : ''}" role="radiogroup" aria-label="${esc(f.label)}">${pvOpts(f).map((o, i) => `<label class="pv-o"><input type="radio" name="${id}" data-pv="${vk}" value="${esc(o)}" ${v === o ? 'checked' : ''} ${ro ? 'disabled' : ''} ${i === 0 ? `id="${id}"` : ''}><span>${esc(o)}</span></label>`).join('')}</div>`; break;
    case 'checkbox': case 'multiselect': { const arr = Array.isArray(v) ? v : []; ctl = `<div class="pv-opts" role="group" aria-label="${esc(f.label)}">${pvOpts(f).map((o, i) => `<label class="pv-o"><input type="checkbox" data-pv="${vk}" data-multi="1" value="${esc(o)}" ${arr.includes(o) ? 'checked' : ''} ${ro ? 'disabled' : ''} ${i === 0 ? `id="${id}"` : ''}><span>${esc(o)}</span></label>`).join('')}</div>`; break; }
    case 'consent': return `<div class="pv-f w-full ${err ? 'bad' : ''}"><label class="pv-cons"><input type="checkbox" id="${id}" data-pv="${vk}" ${v === true ? 'checked' : ''}><span>${esc(f.label)}${st.req ? '<span class="req">*</span>' : ''}</span></label>${help}${e}</div>`;
    case 'rating': ctl = `<div class="pv-stars" role="radiogroup" aria-label="${esc(f.label)}">${[...Array(+f.max || 5)].map((_, i) => `<label title="${i + 1}"><input type="radio" name="${id}" data-pv="${vk}" value="${i + 1}" ${+v === i + 1 ? 'checked' : ''} ${i === 0 ? `id="${id}"` : ''}><span class="${+v > i ? 'on' : ''}">${ic('star', 'sm')}</span></label>`).join('')}</div>`; break;
    case 'upload': case 'image': case 'attach': case 'evidence': { const fl = PV.files[vk] || []; ctl = `<label class="pv-drop ${st.attach ? 'must' : ''}">${ic(f.type === 'image' ? 'image' : 'upload', 'sm')}<span>${fl.length ? esc(fl.map(x => x.name).join(', ')) : `Choose ${f.type === 'attach' ? 'files' : 'a file'}`} · ${esc((f.files || 'any').toUpperCase())} · ≤ ${f.maxMB || 5} MB</span><input type="file" id="${id}" data-pvfile="${vk}" ${f.type === 'attach' ? 'multiple' : ''} accept="${esc((f.files || '').split(',').filter(Boolean).map(x => '.' + x.trim()).join(','))}" hidden></label>`; break; }
    case 'signature': ctl = `<button type="button" class="pv-sign ${v ? 'on' : ''}" id="${id}" data-act="pvSign" data-k="${vk}">${v ? `${ic('check', 'sm')}Signed · ${esc(v)}` : `${ic('signature', 'sm')}Tap to sign (sample)`}</button>`; break;
    case 'location': ctl = `<button type="button" class="btn sm" id="${id}" data-act="pvLoc" data-k="${vk}">${ic('map-pin', 'sm')}${v ? esc(v) : 'Capture location (sample)'}</button>`; break;
    case 'calc': ctl = `<div class="pv-calc" id="${id}" aria-live="polite">${ic('calculator', 'sm')}<b class="mono">${esc(v === '' ? '—' : v)}</b><span class="tiny faint mono">${esc(f.expr || '')}</span></div>`; break;
    case 'statusind': { const tones = ['ok', 'warn', 'bad', 'info', 'pause']; ctl = `<div class="pv-opts" role="radiogroup">${(f.opts || []).map((o, i) => `<label class="pv-o"><input type="radio" name="${id}" data-pv="${vk}" value="${esc(o)}" ${v === o ? 'checked' : ''} ${i === 0 ? `id="${id}"` : ''}><span class="chip ${tones[i % 5]}">${esc(o)}</span></label>`).join('')}</div>`; break; }
    case 'table': return `<div class="pv-f w-full"><div class="pv-l">${esc(f.label)}</div>${help}<div class="pv-tbl" data-pvtbl="${f.id}"></div></div>`;
    default: ctl = `<input class="input" type="text" ${attrs} ${pvMasked(f) ? 'readonly title="Masked for this role"' : ''} value="${esc(pvMasked(f) && v ? '••••' + String(v).slice(-2) : v)}" ${f.maxLen ? `maxlength="${f.maxLen}"` : ''} placeholder="${esc(f.ph || '')}">`;
  }
  return `<div class="pv-f w-${f.w || 'full'} ${err ? 'bad' : ''}">${lbl}${auto}${ctl}${help}${e}</div>`;
}
function pvRender() {
  const root = $('#pvRoot'); if (!root) return;
  const cfg = PV.cfg, fmt = cfg.fmt;
  const devs = ['standard', 'hybrid', 'checklist'].includes(fmt) ? `<div class="seg" role="group" aria-label="Device">${[['desktop', 'monitor', 'Desktop'], ['tablet', 'tablet', 'Tablet'], ['mobile', 'smartphone', 'Mobile']].map(([v, i, l]) => `<button class="${PV.dev === v ? 'on' : ''}" data-act="pvDev" data-v="${v}" aria-pressed="${PV.dev === v}">${ic(i, 'sm')}<span class="desk-only">${l}</span></button>`).join('')}</div>` : `<span class="chip nodot">${ic(fmt === 'sheet' ? 'file-spreadsheet' : 'scroll-text', 'sm')}${fmt === 'sheet' ? 'Spreadsheet preview' : 'Document preview'}</span>`;
  const roleSel = ['standard', 'hybrid'].includes(fmt) ? `<label class="row tight small"><span class="faint">View as</span><select class="select sm" data-pvrole aria-label="View as role">${ROLES.filter(r => !['clientadmin', 'clientuser'].includes(r.id)).map(r => `<option value="${r.id}" ${PV.role === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>` : '';
  root.innerHTML = `<div class="pv-bar">${devs}${roleSel}<span class="grow"></span>
    ${fmt !== 'document' ? btn('Fill sample data', { c: 'sm', ic: 'sparkles', act: 'pvFill' }) : ''}${fmt !== 'document' ? btn('Reset', { c: 'sm', ic: 'rotate-ccw', act: 'pvReset' }) : ''}${fmt !== 'document' ? btn('Validate', { c: 'sm', ic: 'circle-check', act: 'pvValidate' }) : ''}${btn('Print preview', { c: 'sm', ic: 'printer', act: 'pvPrint' })}</div>
  <div class="pv-main"><div class="pv-stage" id="pvStage">${pvStageHTML()}</div><aside class="pv-con" id="pvCon" aria-label="Test console">${pvConsoleHTML()}</aside></div>`;
  pvMountTables();
}
function pvStageHTML() {
  const cfg = PV.cfg, fmt = cfg.fmt;
  if (fmt === 'document') return `<div class="dc-wrap view">${fbDocPage(cfg.data.body, 'view')}</div>`;
  if (fmt === 'sheet') return `<div class="pv-ss" id="pvSS"></div>`;
  if (fmt === 'checklist') return `<div class="pv-dev dev-${PV.dev}"><div class="pv-form">${pvChecklistHTML()}</div></div>`;
  const { st, sec } = pvEval();
  return `<div class="pv-dev dev-${PV.dev}"><form class="pv-form" novalidate onsubmit="return false"><div class="pv-fh"><h2>${esc(cfg.name)}</h2><p class="small faint">Sample candidate: <b>${esc(FT_SAMPLE['cand.name'])}</b> · ${esc(FT_SAMPLE['cand.id'])}</p></div>
    ${cfg.data.body.sections.map(s => { if (!sec[s.id]) return ''; const n = s.repeat ? (PV.rep[s.id] || 1) : 1; return [...Array(n)].map((_, ri) => `<fieldset class="pv-sec ${s.repeat ? 'rep' : ''}"><legend>${esc(s.title)}${s.repeat ? ` <span class="tiny faint">#${ri + 1}</span>` : ''}</legend>${s.desc && ri === 0 ? `<p class="small faint">${esc(s.desc)}</p>` : ''}<div class="pv-grid">${s.fields.map(f => st[f.id].vis && !st[f.id].role ? pvField(f, st[f.id], s.repeat ? ri : null) : '').join('')}</div>${s.repeat && ri === n - 1 ? `<div class="row tight">${n < (s.maxRep || 5) ? `<button type="button" class="btn sm" data-act="pvRep" data-s="${s.id}" data-d="1">${ic('plus', 'sm')}Add another</button>` : `<span class="tiny faint">Maximum ${s.maxRep} reached</span>`}${n > 1 ? `<button type="button" class="btn sm ghost" data-act="pvRep" data-s="${s.id}" data-d="-1">Remove last</button>` : ''}</div>` : ''}</fieldset>`).join(''); }).join('')}
    <div class="pv-submit"><button type="button" class="btn primary" data-act="pvValidate">${ic('circle-check', 'sm')}Test submit</button><span class="tiny faint">Runs validation only — nothing is submitted.</span></div></form></div>`;
}
function pvChecklistHTML() {
  const b = PV.cfg.data.body, all = b.sections.flatMap(s => s.items);
  return `<div class="pv-fh"><h2>${esc(PV.cfg.name)}</h2><p class="small faint">Sample case ${esc(FT_SAMPLE['case.ref'])}</p></div>${b.sections.map(s => `<fieldset class="pv-sec"><legend>${esc(s.title)}</legend>${s.items.map((it, i) => {
    if (it.cond && it.cond.item && PV.chk[it.cond.item]?.v !== it.cond.eq) return '';
    const a = PV.chk[it.id] || {}, neg = ftNegOf(it).includes(a.v), pos = a.v && !neg;
    const needR = it.remarks === 'always' || (it.remarks === 'neg' && neg), needE = it.evidence === 'always' || (it.evidence === 'neg' && neg) || (it.evidence === 'pos' && pos), err = PV.errs[it.id];
    return `<div class="pv-ci ${err ? 'bad' : ''}"><div class="pv-cil"><span class="pv-cin">${i + 1}</span><div class="grow"><b>${esc(it.label)}${it.req ? '<span class="req">*</span>' : ''}</b>${it.desc ? `<div class="tiny faint">${esc(it.desc)}</div>` : ''}</div></div>
      <div class="pv-opts seg" role="radiogroup" aria-label="${esc(it.label)}">${ftRespOpts(it).map(o => `<label class="pv-o ${ftNegOf(it).includes(o) ? 'neg' : ''}"><input type="radio" name="pvc_${it.id}" data-pvc="${it.id}" value="${esc(o)}" ${a.v === o ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>
      ${needR || a.r ? `<textarea class="textarea sm" data-pvcr="${it.id}" rows="2" placeholder="Remarks${needR ? ' (required)' : ''}" aria-label="Remarks for ${esc(it.label)}">${esc(a.r || '')}</textarea>` : ''}
      ${needE ? `<label class="pv-drop sm must">${ic('paperclip', 'sm')}<span>${a.e ? esc(a.e) : 'Attach evidence (required)'}</span><input type="file" data-pvce="${it.id}" hidden></label>` : ''}
      ${err ? `<span class="pv-e" role="alert">${ic('circle-x', 'sm')}${esc(err)}</span>` : ''}</div>`;
  }).join('')}</fieldset>`).join('')}<div class="pv-submit"><button type="button" class="btn primary" data-act="pvValidate">${ic('circle-check', 'sm')}Test completion</button><span class="tiny faint">Configuration preview — checklists are completed in the verification and QC modules.</span></div>`;
}
function pvConsoleHTML() {
  const cfg = PV.cfg, fmt = cfg.fmt, d = cfg.data;
  const errN = Object.keys(PV.errs).length;
  const val = PV.tested ? (errN ? `<div class="fb-test bad">${ic('circle-x', 'sm')}<span><b>${errN} issue${errN > 1 ? 's' : ''}</b> found</span></div>` : `<div class="fb-test ok">${ic('circle-check', 'sm')}<span>All validation rules pass</span></div>`) : '<p class="tiny faint">Click <b>Validate</b> to test required fields, formats, lengths, ranges and file rules.</p>';
  if (fmt === 'document') return `<h4>Placeholders</h4><ul class="pv-list">${FT_PH.map(([k, l]) => `<li><span class="mono tiny">{{${k}}}</span><b class="small">${esc(FT_PH_SAMPLE[k])}</b></li>`).join('')}</ul><p class="tiny faint">Sample values only. The reporting module fills real values when it generates the document from this template.</p>`;
  if (fmt === 'sheet') return `<h4>Validation</h4>${val}<h4>Formulas</h4><p class="tiny faint">Enter values in editable cells — calculated and protected cells update instantly. Formulas are evaluated by Square’s internal engine (no external account).</p><h4>Mapped cells</h4><ul class="pv-list">${d.body.sheets.flatMap(sh => Object.entries(sh.cells).filter(([, c]) => c.t === 'master').map(([a, c]) => `<li><span class="mono tiny">${esc(sh.name)}!${a}</span><b class="small">${esc(ftSampleVal(c.src))}</b></li>`)).join('') || '<li class="faint tiny">None</li>'}</ul>`;
  if (fmt === 'checklist') return `<h4>Validation</h4>${val}<h4>Answered</h4><p class="small">${Object.values(PV.chk).filter(x => x.v).length} of ${d.body.sections.flatMap(s => s.items).length} items</p>`;
  const rules = (d.rules || []).filter(r => r.on);
  const mapped = d.body.sections.flatMap(s => s.fields).filter(f => f.map);
  return `<h4>Logic rules <span class="tiny faint">${PV.fired.length} of ${rules.length} active</span></h4><ul class="pv-list">${rules.map(r => `<li class="${PV.fired.includes(r.id) ? 'on' : ''}"><span class="pv-dot"></span><span class="small">${esc(r.name || 'Untitled rule')}</span></li>`).join('') || '<li class="faint tiny">No rules</li>'}</ul>
  <h4>Validation</h4>${val}
  <h4>Master data mapping <span class="tiny faint">${mapped.length}</span></h4><ul class="pv-list">${mapped.map(f => `<li><span class="small">${esc(f.label)}</span><span class="tiny faint">${esc((ftSrcBy(f.map) || {}).m || '')} · ${esc(f.beh || '')} · ${f.layer === 'Declared' ? 'declared' : 'verified'}</span></li>`).join('') || '<li class="faint tiny">None</li>'}</ul>
  <p class="tiny faint">${ic('shield-check', 'sm')} Dummy data only. Nothing here creates a submission, candidate or case record.</p>`;
}
function pvMountTables() {
  const cfg = PV.cfg;
  if (cfg.fmt === 'sheet') { PV.sheet = PV.sheet && PV.sheet._for === cfg ? PV.sheet : Object.assign(ftClone(cfg.data.body), { _for: cfg }); const el = $('#pvSS'); if (el) ssMount(el, PV.sheet, { mode: 'run', onChange: () => { const c = $('#pvCon'); if (c) c.innerHTML = pvConsoleHTML(); } }); return; }
  const host = $('[data-pvtbl]'); // only one live grid at a time — mount the first, others show a static view
  $$('[data-pvtbl]').forEach((el, i) => {
    const f = cfg.data.body.sections.flatMap(s => s.fields).find(x => x.id === el.dataset.pvtbl); if (!f) return;
    PV.tbls = PV.tbls || {}; const m = PV.tbls[f.id] || (PV.tbls[f.id] = ftClone(f.sheet));
    if (el === host) { ssMount(el, m, { mode: 'run' }); }
    else el.innerHTML = `<button type="button" class="btn sm" data-act="pvTblFocus" data-id="${f.id}">${ic('table', 'sm')}Open “${esc(f.label)}” table</button>`;
  });
}
function pvValidateForm() {
  const cfg = PV.cfg, { st, sec } = pvEval(); PV.errs = {};
  const re = { email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, url: /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i, alnum: /^[A-Za-z0-9 ]*$/, numeric: /^\d*$/ };
  cfg.data.body.sections.forEach(s => { if (!sec[s.id]) return; const n = s.repeat ? (PV.rep[s.id] || 1) : 1; for (let ri = 0; ri < n; ri++) s.fields.forEach(f => {
    const S2 = st[f.id]; if (!S2.vis || S2.role || FT_LAYOUT.has(f.type) || f.type === 'calc' || f.type === 'table') return;
    const vk = f.id + (s.repeat ? '#' + ri : ''), v = PV.vals[vk] ?? (s.repeat ? '' : PV.vals[f.id]), sv = Array.isArray(v) ? v.join('') : v == null ? '' : String(v), files = PV.files[vk] || [];
    const set = m => { PV.errs[vk] = f.err || m; };
    if (FT_FILE.has(f.type)) { if (S2.req && !files.length) return set(S2.attach ? 'Attachment required by a rule' : 'Attach a file'); const types = (f.files || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean); for (const fl of files) { const ext = (fl.name.split('.').pop() || '').toLowerCase(); if (types.length && !types.includes(ext)) return set(`${fl.name}: only ${types.join(', ').toUpperCase()} allowed`); if (fl.size > (f.maxMB || 5) * 1048576) return set(`${fl.name} is larger than ${f.maxMB || 5} MB`); } if (f.type === 'attach' && files.length > (f.maxFiles || 5)) return set(`Up to ${f.maxFiles || 5} files`); return; }
    if (S2.req && (sv === '' || v === false || sv === '|')) return set(f.type === 'consent' ? 'Consent is required' : 'This field is required');
    if (sv === '') return;
    const rule = f.val || ({ email: 'email', url: 'url' })[f.type];
    if (f.type === 'phone' || rule === 'phone') { const dg = sv.replace(/\D/g, ''); if (dg.length < 10 || dg.length > 12) return set('Enter a 10-digit phone number'); }
    if (rule === 'email' && !re.email.test(sv)) return set('Enter a valid email address');
    if (rule === 'url' && !re.url.test(sv)) return set('Enter a web address starting with http:// or https://');
    if (rule === 'alnum' && !re.alnum.test(sv)) return set('Use letters and numbers only');
    if (rule === 'numeric' && !re.numeric.test(sv)) return set('Use digits only');
    if (rule === 'nofuture' && sv > new Date().toISOString().slice(0, 10)) return set('The date can’t be in the future');
    if (rule === 'regex' && f.regex) { try { if (!new RegExp(f.regex).test(sv)) return set('The value doesn’t match the required format'); } catch (e) { return set('The validation pattern is invalid — fix it in the editor'); } }
    if (f.maxLen && sv.length > +f.maxLen) return set(`Use ${f.maxLen} characters or fewer`);
    if (f.type === 'number') { const n = +sv; if (isNaN(n)) return set('Enter a number'); if (f.min !== '' && f.min != null && n < +f.min) return set(`Minimum is ${f.min}`); if (f.max !== '' && f.max != null && n > +f.max) return set(`Maximum is ${f.max}`); }
    if (f.type === 'amount') { const n = +sv, m = x => amtSym(f.cur) + amtFmt(x, f.dec ?? 2, f.cur); if (isNaN(n)) return set('Enter an amount'); if (f.min !== '' && f.min != null && n < +f.min) return set(`Minimum is ${m(f.min)}`); if (f.max !== '' && f.max != null && n > +f.max) return set(`Maximum is ${m(f.max)}`); }
    if (f.type === 'daterange') { const [a, b] = sv.split('|'); if (S2.req && (!a || !b)) return set('Enter both dates'); if (a && b && a > b) return set('The end date is before the start date'); }
  }); });
  PV.tested = true;
}
function pvValidateChecklist() {
  PV.errs = {}; PV.cfg.data.body.sections.forEach(s => s.items.forEach(it => {
    if (it.cond && it.cond.item && PV.chk[it.cond.item]?.v !== it.cond.eq) return;
    const a = PV.chk[it.id] || {}, neg = ftNegOf(it).includes(a.v), pos = a.v && !neg;
    if (it.req && !a.v) PV.errs[it.id] = 'Answer this mandatory item';
    else if ((it.remarks === 'always' || (it.remarks === 'neg' && neg)) && !(a.r || '').trim()) PV.errs[it.id] = 'Remarks are required for this answer';
    else if ((it.evidence === 'always' || (it.evidence === 'neg' && neg) || (it.evidence === 'pos' && pos)) && !a.e) PV.errs[it.id] = 'Evidence is required for this answer';
  })); PV.tested = true;
}
const pvRefresh = (focusId) => { const st = $('#pvStage'); if (!st) return; const sc = st.scrollTop; const a = document.activeElement, aid = a && a.id, sel = a && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null; if (PV.cfg.fmt !== 'sheet') { st.innerHTML = pvStageHTML(); pvMountTables(); } st.scrollTop = sc; const c = $('#pvCon'); if (c) c.innerHTML = pvConsoleHTML(); const n = (focusId || aid) && document.getElementById(focusId || aid); if (n) { n.focus({ preventScroll: true }); if (sel && typeof n.setSelectionRange === 'function') try { n.setSelectionRange(sel[0], sel[1]); } catch (e) { } } };
Object.assign(ACT, {
  pvDev: el => { PV.dev = el.dataset.v; pvRender(); },
  pvReset: () => { const cfg = PV.cfg; Object.assign(PV, { vals: {}, rep: {}, errs: {}, files: {}, chk: {}, tested: false, tbls: {}, sheet: null }); pvAutofill(); pvRender(); toast('Preview data reset', 'info'); },
  pvValidate: () => {
    const fmt = PV.cfg.fmt;
    if (fmt === 'document') return toast('Documents have no input fields to validate — check the placeholders in the console', 'info');
    if (fmt === 'sheet') { const n = ssRunValidate(); PV.errs = n ? { x: 1 } : {}; PV.tested = true; const c = $('#pvCon'); if (c) c.innerHTML = pvConsoleHTML().replace(/<b>1 issue<\/b>/, `<b>${n} cell${n > 1 ? 's' : ''}</b> need attention`); toast(n ? `${n} cell${n > 1 ? 's need' : ' needs'} attention` : 'All cells pass validation', n ? 'warn' : 'ok'); return; }
    fmt === 'checklist' ? pvValidateChecklist() : pvValidateForm(); pvRefresh();
    const n = Object.keys(PV.errs).length; toast(n ? `${n} field${n > 1 ? 's need' : ' needs'} attention` : 'Validation passed — in a real case this would be ready to submit', n ? 'warn' : 'ok');
    if (n) { const first = $('#pvStage .bad'); first && first.scrollIntoView({ block: 'center', behavior: motionOn() ? 'smooth' : 'auto' }); }
  },
  pvFill: () => {
    const cfg = PV.cfg;
    if (cfg.fmt === 'document') return;
    if (cfg.fmt === 'checklist') { cfg.data.body.sections.forEach(s => s.items.forEach(it => { const o = ftRespOpts(it); PV.chk[it.id] = { v: o[0], r: '', e: it.evidence === 'always' || it.evidence === 'pos' ? 'sample-evidence.jpg' : '' }; })); pvRender(); return toast('Sample answers filled', 'info'); }
    if (cfg.fmt === 'sheet') { PV.sheet = Object.assign(ftClone(cfg.data.body), { _for: cfg }); PV.sheet.sheets.forEach(sh => Object.values(sh.cells).forEach(c => { if (c.prot || ['label', 'calc', 'protected', 'readonly', 'master'].includes(c.t || 'text')) return; if (c.t === 'date') c.v = ['2019-07-01', '2022-02-14', '2022-03-01', '2025-10-31'][Math.floor(Math.random() * 4)]; else if (c.t === 'number') c.v = String(c.min ? +c.min + 1 : 2); else if (c.t === 'dropdown' && c.opts) c.v = c.opts[1] || c.opts[0]; else if (c.t === 'status') c.v = 'Verified'; else if (c.t === 'checkbox') c.v = true; else if (!c.v) c.v = 'Sample'; })); pvRender(); return toast('Sample values filled', 'info'); }
    const sample = { text: 'Sample text', textarea: 'Sample answer for preview.', number: '3', amount: '1260000', email: 'sample@example.com', phone: '9000000000', date: '2023-04-01', vdate: '2026-11-28', url: 'https://example.com', address: '12, Sample Street, Chennai 600001', vremarks: 'Confirmed with the HR department (sample).', vsource: 'HR department', agency: 'Demo Agency', docref: 'XXXX1234' };
    cfg.data.body.sections.forEach(s => s.fields.forEach(f => {
      if (PV.vals[f.id] && f.map) return;
      if (sample[f.type] != null) PV.vals[f.id] = f.type === 'date' && /end|relieving|to/i.test(f.label) ? '2024-03-31' : sample[f.type];
      else if (['dropdown', 'vtype', 'vstatus', 'disc', 'vmethod', 'radio', 'mchoice', 'yna', 'statusind'].includes(f.type)) { const o = pvOpts(f); PV.vals[f.id] = o[0] || ''; }
      else if (['checkbox', 'multiselect'].includes(f.type)) PV.vals[f.id] = (f.opts || []).slice(0, 1);
      else if (f.type === 'consent') PV.vals[f.id] = true;
      else if (f.type === 'daterange') PV.vals[f.id] = '2021-06-01|2024-03-31';
      else if (f.type === 'rating') PV.vals[f.id] = '4';
      else if (f.type === 'signature') PV.vals[f.id] = 'Sample Signer';
      else if (f.type === 'location') PV.vals[f.id] = '13.0827° N, 80.2707° E (sample)';
      else if (FT_FILE.has(f.type)) PV.files[f.id] = [{ name: `sample.${(f.files || 'pdf').split(',')[0].trim()}`, size: 120000 }];
    }));
    PV.errs = {}; PV.tested = false; pvRender(); toast('Sample data filled — every value is dummy data', 'info');
  },
  pvRep: el => { const n = (PV.rep[el.dataset.s] || 1) + +el.dataset.d; PV.rep[el.dataset.s] = Math.max(1, n); pvRefresh(); },
  pvSign: el => { PV.vals[el.dataset.k] = PV.vals[el.dataset.k] ? '' : 'Sample Signer'; pvRefresh(el.id); },
  pvLoc: el => { PV.vals[el.dataset.k] = '13.0827° N, 80.2707° E (sample)'; pvRefresh(el.id); },
  pvTblFocus: el => { PV.tblFirst = el.dataset.id; const all = $$('[data-pvtbl]'); all.forEach(x => { if (x.dataset.pvtbl === el.dataset.id) { const f = PV.cfg.data.body.sections.flatMap(s => s.fields).find(y => y.id === x.dataset.pvtbl); ssMount(x, PV.tbls[f.id], { mode: 'run' }); } else { const f = PV.cfg.data.body.sections.flatMap(s => s.fields).find(y => y.id === x.dataset.pvtbl); x.innerHTML = `<button type="button" class="btn sm" data-act="pvTblFocus" data-id="${f.id}">${ic('table', 'sm')}Open “${esc(f.label)}” table</button>`; } }); },
  pvPrint: () => {
    const cfg = PV.cfg; let html;
    if (cfg.fmt === 'document') html = fbDocPage(cfg.data.body, 'view');
    else { const st = $('#pvStage'); html = `<div class="ft-print-form"><h1>${esc(cfg.name)}</h1><p>${esc(cfg.code)} · v${esc(cfg.v)} · Preview with sample data</p>${st ? st.innerHTML : ''}</div>`; }
    ftPrintHTML(html);
  },
});
function ftPrintHTML(html) {
    let p = $('#ftPrint'); if (!p) { p = document.createElement('div'); p.id = 'ftPrint'; document.body.appendChild(p); }
    p.innerHTML = html; document.documentElement.classList.add('ft-printing');
    const done = () => { document.documentElement.classList.remove('ft-printing'); p.innerHTML = ''; removeEventListener('afterprint', done); };
    addEventListener('afterprint', done); setTimeout(() => { window.print(); setTimeout(done, 800); }, 30);
}
document.addEventListener('input', e => {
  const t = e.target; if (!t.closest || !t.closest('#pvRoot')) return;
  if (t.dataset.pv && ['text', 'email', 'tel', 'url', 'number', 'textarea'].includes(t.type || t.tagName.toLowerCase())) { PV.vals[t.dataset.pv] = t.dataset.amt != null ? amtRaw(t.value) : t.value; delete PV.errs[t.dataset.pv]; pvSoft(); }
  if (t.dataset.pvcr) { (PV.chk[t.dataset.pvcr] = PV.chk[t.dataset.pvcr] || {}).r = t.value; }
});
document.addEventListener('change', e => {
  const t = e.target; if (!t.closest || !t.closest('#pvRoot')) return;
  if (t.dataset.pvrole != null) { PV.role = t.value; pvRefresh(); return; }
  if (t.dataset.pv) {
    const k = t.dataset.pv;
    if (t.dataset.multi) { const s = new Set(PV.vals[k] || []); t.checked ? s.add(t.value) : s.delete(t.value); PV.vals[k] = [...s]; }
    else if (t.dataset.part != null) { const p = String(PV.vals[k] || '|').split('|'); p[+t.dataset.part] = t.value; PV.vals[k] = p.join('|'); }
    else if (t.type === 'checkbox') PV.vals[k] = t.checked;
    else PV.vals[k] = t.dataset.amt != null ? amtRaw(t.value) : t.value;
    delete PV.errs[k];
    const f = PV.cfg.data.body.sections?.flatMap(s => s.fields).find(x => x.id === k.split('#')[0]);
    if (f && f.map === 'geo.country') PV.cfg.data.body.sections.forEach(s => s.fields.forEach(x => { if (x.map === 'geo.state' || x.map === 'geo.city') PV.vals[x.id] = ''; }));
    if (f && f.map === 'geo.state') PV.cfg.data.body.sections.forEach(s => s.fields.forEach(x => { if (x.map === 'geo.city') PV.vals[x.id] = ''; }));
    pvRefresh(t.id); return;
  }
  if (t.dataset.pvfile) { const fl = [...t.files].map(f => ({ name: f.name, size: f.size })); PV.files[t.dataset.pvfile] = fl; delete PV.errs[t.dataset.pvfile]; pvRefresh(); return; }
  if (t.dataset.pvc) { (PV.chk[t.dataset.pvc] = PV.chk[t.dataset.pvc] || {}).v = t.value; delete PV.errs[t.dataset.pvc]; pvRefresh(); return; }
  if (t.dataset.pvce) { (PV.chk[t.dataset.pvce] = PV.chk[t.dataset.pvce] || {}).e = t.files[0]?.name || ''; delete PV.errs[t.dataset.pvce]; pvRefresh(); return; }
});
/* text typing: recompute rules + calculated fields without rebuilding the input being typed in */
let pvSoftT = 0;
function pvSoft() { clearTimeout(pvSoftT); pvSoftT = setTimeout(() => { const before = JSON.stringify(PV.fired); const { st } = pvEval(); const calcs = PV.cfg.data.body.sections.flatMap(s => s.fields).filter(f => f.type === 'calc'); calcs.forEach(f => { const el = document.getElementById('pv_' + f.id); if (el) el.querySelector('b').textContent = PV.vals[f.id] === '' ? '—' : PV.vals[f.id]; }); if (JSON.stringify(PV.fired) !== before) pvRefresh(); else { const c = $('#pvCon'); if (c) c.innerHTML = pvConsoleHTML(); } }, 250); }

ACT.fbChkGo = el => { FB.tab = 'design'; FB.sel = { k: 'item', id: el.dataset.id }; fbRender(); $(`#fbCanvas [data-di="${el.dataset.id}"]`)?.scrollIntoView({ block: 'center' }); };
/* hand the single sheet editor back to the template after a preview / table dialog closes */
{ const _closeAll = closeAll; closeAll = function (instant) { const r = _closeAll.apply(this, arguments); if (FB.open && fbIsSheetDesign() && SSX.root !== $('#fbSS')) setTimeout(() => { if (fbIsSheetDesign() && !$('#pvRoot') && SSX.root !== $('#fbSS')) fbMountSheet(); }, instant === true ? 0 : 280); return r; }; }
/* keep the app's single-key shortcuts (N, T, G…) from firing behind the editor */
window.addEventListener('keydown', e => {
  if (!FB.open || e.key === 'Escape' || e.ctrlKey || e.metaKey) return;
  const t = e.target; if (t && t.closest && (t.closest('#fbRoot') || t.closest('.modal,.drawer,.menu,.cmdk'))) return;
  if (/INPUT|TEXTAREA|SELECT/.test(t && t.tagName)) return;
  e.stopPropagation();
}, true);
