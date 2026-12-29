/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* =====================================================================
   Square · Dropdown — replaces the browser's option list on every
   <select> in every module (present and future markup).
   The <select> stays the real control: value, required checks, and the
   "input" / "change" events behave exactly as before, so no module code
   changes. Adds: rounded list in the app's style, check mark on the
   current option, search when the list is long, option groups, keyboard
   support, and a bottom sheet on phones.
   Left native: multi-selects, list boxes, the spreadsheet grid's in-cell
   dropdowns (.ss-in) and anything marked data-native.
   ===================================================================== */
(() => {
  const SL = { el: null, pop: null, act: -1, items: [], q: '' };
  const SEARCH_FROM = 8;   // show a search box when a list has more options than this
  const usable = el => el && el.tagName === 'SELECT' && !el.multiple && !(el.size > 1) && !el.disabled && !el.classList.contains('ss-in') && !el.hasAttribute('data-native');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CHECK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  const LENS = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>';

  /* flatten options + optgroups */
  function read(el) {
    const out = [];
    [...el.children].forEach(n => {
      if (n.tagName === 'OPTGROUP') { out.push({ group: n.label }); [...n.children].forEach(o => out.push({ o, g: n.label })); }
      else if (n.tagName === 'OPTION') out.push({ o: n });
    });
    return out;
  }
  function html() {
    const el = SL.el, rows = read(el), q = SL.q.trim().toLowerCase(), long = rows.filter(r => r.o).length > SEARCH_FROM;
    SL.items = [];
    let body = '', pendingGroup = null;
    rows.forEach(r => {
      if (r.group) { pendingGroup = r.group; return; }
      const o = r.o, t = o.textContent.trim();
      if (o.hidden) return;
      if (q && !t.toLowerCase().includes(q) && !(r.g || '').toLowerCase().includes(q)) return;
      if (pendingGroup && r.g === pendingGroup) { body += `<li class="sl-g" role="presentation">${esc(pendingGroup)}</li>`; pendingGroup = null; }
      const i = SL.items.length, ph = o.value === '' && !q, on = o.selected && o.value === el.value && !ph;   // an empty "Select…" placeholder is never shown as chosen
      SL.items.push(o);
      body += `<li role="option" id="sl-o${i}" class="sl-o ${on ? 'on' : ''} ${ph ? 'ph' : ''} ${o.disabled ? 'dis' : ''} ${i === SL.act ? 'act' : ''}" data-i="${i}" aria-selected="${on}" ${o.disabled ? 'aria-disabled="true"' : ''}><span>${esc(t || '—')}</span>${on ? CHECK : ''}</li>`;
    });
    if (!SL.items.length) body = `<li class="sl-none">No options match “${esc(SL.q)}”</li>`;
    return `${long ? `<div class="sl-s">${LENS}<input type="text" class="sl-q" placeholder="Search…" value="${esc(SL.q)}" aria-label="Search options" autocomplete="off"></div>` : ''}<ul class="sl-l" role="listbox" ${el.id ? `aria-labelledby="${el.id}"` : ''}>${body}</ul>`;
  }
  function paint(keepFocus) {
    const p = SL.pop; if (!p) return;
    const q = p.querySelector('.sl-q'), caret = q ? q.selectionStart : null;
    p.innerHTML = html(); place();
    const nq = p.querySelector('.sl-q');
    if (nq && keepFocus) { nq.focus({ preventScroll: true }); nq.setSelectionRange(caret, caret); }
    const a = p.querySelector('.sl-o.act') || p.querySelector('.sl-o.on');
    if (a) a.scrollIntoView({ block: 'nearest' });
  }
  function place() {
    const p = SL.pop, r = SL.el.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    if (vw <= 560) { p.classList.add('sheet'); p.style.cssText = ''; return; }
    p.classList.remove('sheet');
    p.style.minWidth = `${Math.max(r.width, 180)}px`;
    p.style.maxWidth = `${Math.max(r.width, Math.min(420, vw - 16))}px`;
    const w = p.offsetWidth, h = p.offsetHeight, below = vh - r.bottom >= h + 12 || vh - r.bottom >= r.top;
    p.style.left = `${Math.max(8, Math.min(r.left, vw - w - 8))}px`;
    p.style.top = `${Math.max(8, Math.min(below ? r.bottom + 4 : r.top - h - 4, vh - h - 8))}px`;
    p.style.transformOrigin = below ? 'top' : 'bottom';
  }
  function open(el) {
    if (SL.el === el && SL.pop) return;
    close(false);
    SL.el = el; SL.q = '';
    const p = SL.pop = document.createElement('div');
    p.className = 'sl-pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Choose an option');
    document.body.appendChild(p);
    if (innerWidth <= 560) { const s = document.createElement('div'); s.className = 'sl-scrim'; s.addEventListener('mousedown', () => close(true)); document.body.appendChild(s); }
    el.setAttribute('aria-expanded', 'true');
    SL.act = -1; p.innerHTML = html(); SL.act = Math.max(0, SL.items.findIndex(o => o.selected)); paint(false);
    const q = p.querySelector('.sl-q'); (q || p.querySelector('.sl-l')).focus({ preventScroll: true });
    if (!q) p.querySelector('.sl-l').tabIndex = -1, p.querySelector('.sl-l').focus({ preventScroll: true });
    requestAnimationFrame(() => p.classList.add('in'));
  }
  function close(refocus) {
    if (!SL.pop) return;
    SL.pop.remove(); document.querySelector('.sl-scrim')?.remove();
    const el = SL.el; SL.pop = null; SL.el = null;
    if (el) { el.setAttribute('aria-expanded', 'false'); if (refocus) el.focus({ preventScroll: true }); }
  }
  function choose(i) {
    const o = SL.items[i], el = SL.el; if (!o || o.disabled || !el) return;
    const changed = el.value !== o.value || el.selectedIndex !== o.index;
    el.selectedIndex = o.index;
    close(true);
    if (changed) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  function move(d) {
    if (!SL.items.length) return;
    let i = SL.act;
    for (let k = 0; k < SL.items.length; k++) { i = (i + d + SL.items.length) % SL.items.length; if (!SL.items[i].disabled) break; }
    SL.act = i; paint(true);
  }
  /* open on press (stops the browser's list), Enter / Space / Alt+↓ / F4 */
  document.addEventListener('mousedown', e => {
    const el = e.target.closest ? e.target.closest('select') : null;
    if (usable(el)) { e.preventDefault(); el.focus({ preventScroll: true }); SL.el === el && SL.pop ? close(false) : open(el); return; }
    if (SL.pop && !SL.pop.contains(e.target)) close(false);
  }, true);
  document.addEventListener('keydown', e => {
    const t = e.target;
    if (usable(t) && !SL.pop && ((e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) || e.key === 'F4' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(t); return; }
    if (!SL.pop || !SL.pop.contains(t)) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Home' && !t.classList.contains('sl-q')) { e.preventDefault(); SL.act = -1; move(1); }
    else if (e.key === 'End' && !t.classList.contains('sl-q')) { e.preventDefault(); SL.act = 0; move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(SL.act >= 0 ? SL.act : 0); }
    else if (e.key === 'Tab') { close(false); }
    else if (!t.classList.contains('sl-q') && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {   // type-ahead on short lists
      const k = e.key.toLowerCase(), start = SL.act + 1, n = SL.items.length;
      for (let j = 0; j < n; j++) { const i = (start + j) % n; if (SL.items[i].textContent.trim().toLowerCase().startsWith(k) && !SL.items[i].disabled) { SL.act = i; paint(false); SL.pop.querySelector('.sl-l')?.focus({ preventScroll: true }); break; } }
    }
  }, true);
  document.addEventListener('input', e => { if (SL.pop && e.target.classList && e.target.classList.contains('sl-q')) { SL.q = e.target.value; SL.act = 0; paint(true); if (SL.items[0] && SL.items[0].disabled) move(1); } });
  document.addEventListener('click', e => { const li = e.target.closest && e.target.closest('.sl-pop .sl-o'); if (li && !li.classList.contains('dis')) choose(+li.dataset.i); });
  document.addEventListener('mousemove', e => { const li = e.target.closest && e.target.closest('.sl-pop .sl-o'); if (li && +li.dataset.i !== SL.act) { SL.pop.querySelectorAll('.sl-o.act').forEach(x => x.classList.remove('act')); li.classList.add('act'); SL.act = +li.dataset.i; } });
  addEventListener('resize', () => SL.pop && place());
  addEventListener('scroll', e => { if (!SL.pop || SL.pop.contains(e.target)) return; if (!document.body.contains(SL.el)) close(false); else place(); }, true);
  new MutationObserver(() => { if (SL.pop && SL.el && !document.body.contains(SL.el)) close(false); }).observe(document.body, { childList: true, subtree: true });
  window.slOpen = open; window.slClose = close;
})();
