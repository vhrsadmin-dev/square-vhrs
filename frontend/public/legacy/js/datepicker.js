/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* =====================================================================
   Square · Date picker — replaces the browser calendar on every
   <input type="date"> in every module (present and future markup).
   The field stays a real date input: its value is still YYYY-MM-DD,
   typing still works, min / max are respected, and picking a day fires
   the normal "input" and "change" events, so existing logic is unaffected.
   Day / month / year views (year view makes dates of birth quick),
   Today + Clear, range shading for From–To pairs, full keyboard support,
   and a bottom sheet on phones.
   ===================================================================== */
(() => {
  const DP = { el: null, pop: null, view: 'days', y: 0, m: 0, focus: null };
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const MONTHS = [...Array(12)].map((_, i) => new Date(2000, i, 1).toLocaleDateString('en-GB', { month: 'long' }));
  const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const SVG = {
    l: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    r: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
    d: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  };
  const usable = el => el && el.tagName === 'INPUT' && el.type === 'date' && !el.readOnly && !el.disabled;
  const lim = () => ({ min: parse(DP.el.min), max: parse(DP.el.max) });
  const out = (d, L) => (L.min && d < L.min) || (L.max && d > L.max);
  /* the other end of a From–To pair (ids ending __from / __to, or data-dp-pair) */
  const pair = () => { const id = DP.el.id || ''; const o = DP.el.dataset.dpPair ? document.getElementById(DP.el.dataset.dpPair) : /__to$/.test(id) ? document.getElementById(id.replace(/__to$/, '__from')) : /__from$/.test(id) ? document.getElementById(id.replace(/__from$/, '__to')) : null; return o ? { d: parse(o.value), isFrom: /__to$/.test(id) } : null; };

  function html() {
    const sel = parse(DP.el.value), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), L = lim(), tIso = iso(today);   // midnight, so 'today' never counts as past max
    const head = (title, act) => `<div class="dp-h"><button type="button" class="dp-title" data-dp="${act}" aria-label="Change view">${title}${SVG.d}</button><div class="dp-nav"><button type="button" data-dp="prev" aria-label="Previous">${SVG.l}</button><button type="button" data-dp="next" aria-label="Next">${SVG.r}</button></div></div>`;
    if (DP.view === 'years') {
      const s = Math.floor(DP.y / 12) * 12;
      return head(`${s} – ${s + 11}`, 'days') + `<div class="dp-grid dp-g3">${[...Array(12)].map((_, i) => { const y = s + i, dis = (L.min && y < L.min.getFullYear()) || (L.max && y > L.max.getFullYear());
        return `<button type="button" class="dp-cell ${sel && sel.getFullYear() === y ? 'on' : ''} ${y === today.getFullYear() ? 'now' : ''}" data-dp="y" data-v="${y}" ${dis ? 'disabled' : ''}>${y}</button>`; }).join('')}</div>`;
    }
    if (DP.view === 'months') {
      return head(`${DP.y}`, 'years') + `<div class="dp-grid dp-g3">${MONTHS.map((n, i) => { const a = new Date(DP.y, i, 1), b = new Date(DP.y, i + 1, 0), dis = (L.min && b < L.min) || (L.max && a > L.max);
        return `<button type="button" class="dp-cell ${sel && sel.getFullYear() === DP.y && sel.getMonth() === i ? 'on' : ''} ${today.getFullYear() === DP.y && today.getMonth() === i ? 'now' : ''}" data-dp="m" data-v="${i}" ${dis ? 'disabled' : ''}>${n.slice(0, 3)}</button>`; }).join('')}</div>`;
    }
    const first = new Date(DP.y, DP.m, 1), start = new Date(DP.y, DP.m, 1 - first.getDay()), P = pair();
    const lo = P && P.d ? (P.isFrom ? P.d : sel) : null, hi = P && P.d ? (P.isFrom ? sel : P.d) : null;
    const cells = [...Array(42)].map((_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), v = iso(d), dis = out(d, L) || (P && P.d && (P.isFrom ? d < P.d : d > P.d));
      const inR = lo && hi && d > lo && d < hi, edge = P && P.d && iso(P.d) === v;
      return `<button type="button" class="dp-day ${d.getMonth() !== DP.m ? 'o' : ''} ${sel && iso(sel) === v ? 'on' : ''} ${v === tIso ? 'now' : ''} ${inR ? 'in' : ''} ${edge ? 'edge' : ''}" data-dp="d" data-v="${v}" tabindex="${v === DP.focus ? 0 : -1}" ${dis ? 'disabled' : ''} aria-label="${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}" ${sel && iso(sel) === v ? 'aria-selected="true"' : ''}>${d.getDate()}</button>`;
    }).join('');
    const canToday = !out(today, L);
    return head(`${MONTHS[DP.m]} ${DP.y}`, 'months') + `<div class="dp-wk">${DAYS.map(x => `<span>${x}</span>`).join('')}</div><div class="dp-grid dp-g7" role="grid">${cells}</div>
      <div class="dp-f"><button type="button" class="dp-link" data-dp="clear">Clear</button>${sel ? `<span class="dp-sel">${sel.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>` : ''}<button type="button" class="dp-link b" data-dp="today" ${canToday ? '' : 'disabled'}>Today</button></div>`;
  }
  function paint(focus = true) {
    if (!DP.pop) return;
    DP.pop.innerHTML = html(); place();
    if (!focus) return;
    const f = DP.pop.querySelector('.dp-day[tabindex="0"]:not([disabled])') || DP.pop.querySelector('.dp-cell.on:not([disabled])') || DP.pop.querySelector('.dp-day.on, .dp-day.now:not(.o), .dp-day:not(.o):not([disabled]), .dp-cell:not([disabled])');
    f && f.focus({ preventScroll: true });
  }
  function place() {
    const p = DP.pop, r = DP.el.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    if (vw <= 560) { p.classList.add('sheet'); p.style.cssText = ''; return; }
    p.classList.remove('sheet');
    const w = p.offsetWidth, h = p.offsetHeight, spaceBelow = vh - r.bottom, spaceAbove = r.top;
    const below = spaceBelow >= h + 12 || spaceBelow >= spaceAbove;   // the side that fits, else the roomier side
    const top = below ? r.bottom + 6 : r.top - h - 6;
    p.style.left = `${Math.max(8, Math.min(r.left, vw - w - 8))}px`;
    p.style.top = `${Math.max(8, Math.min(top, vh - h - 8))}px`;      // never past the screen edge
    p.style.transformOrigin = below ? 'top left' : 'bottom left';
  }
  function open(el) {
    if (DP.el === el && DP.pop) return;
    close(false);
    const n = new Date(), v = parse(el.value), P = (DP.el = el, pair()), base = v || (P && P.d) || new Date(n.getFullYear(), n.getMonth(), n.getDate()), L = lim();
    const b = L.max && base > L.max ? L.max : L.min && base < L.min ? L.min : base;
    Object.assign(DP, { view: 'days', y: b.getFullYear(), m: b.getMonth(), focus: iso(b) });
    const p = DP.pop = document.createElement('div');
    p.className = 'dp-pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Choose a date');
    document.body.appendChild(p);
    if (innerWidth <= 560) { const s = document.createElement('div'); s.className = 'dp-scrim'; s.addEventListener('mousedown', () => close(true)); document.body.appendChild(s); }
    el.setAttribute('aria-expanded', 'true');
    paint(); requestAnimationFrame(() => p.classList.add('in'));
  }
  function close(refocus) {
    if (!DP.pop) return;
    DP.pop.remove(); document.querySelector('.dp-scrim')?.remove();
    const el = DP.el; DP.pop = null; DP.el = null;
    if (el) { el.setAttribute('aria-expanded', 'false'); if (refocus) el.focus({ preventScroll: true }); }
  }
  function pick(v) {
    const el = DP.el; if (!el) return;
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    close(true);
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));   // let field checks run straight away
  }
  function shift(n) {
    if (DP.view === 'days') { const d = new Date(DP.y, DP.m + n, 1); DP.y = d.getFullYear(); DP.m = d.getMonth(); const f = parse(DP.focus); DP.focus = iso(new Date(DP.y, DP.m, Math.min(f ? f.getDate() : 1, new Date(DP.y, DP.m + 1, 0).getDate()))); }
    else DP.y += DP.view === 'years' ? n * 12 : n;
    paint();
  }
  /* open: click / tap on the field, Alt+↓, F4, Enter or Space */
  document.addEventListener('click', e => {
    const el = e.target;
    if (usable(el)) { e.preventDefault(); open(el); return; }
    if (DP.pop && !DP.pop.contains(el) && el !== DP.el) close(false);
  }, true);
  document.addEventListener('keydown', e => {
    const el = e.target;
    if (usable(el) && !DP.pop && ((e.altKey && e.key === 'ArrowDown') || e.key === 'F4' || ((e.key === 'Enter' || e.key === ' ') && !e.ctrlKey))) { e.preventDefault(); open(el); return; }
    if (!DP.pop) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
    if (e.key === 'Tab' && DP.pop.contains(el)) return;
    if (!DP.pop.contains(el)) { if (e.key === 'Tab') close(false); return; }
    if (DP.view === 'days' && el.classList.contains('dp-day')) {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], d = parse(el.dataset.v);
      if (step) { e.preventDefault(); const n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + step); DP.focus = iso(n); if (n.getMonth() !== DP.m || n.getFullYear() !== DP.y) { DP.y = n.getFullYear(); DP.m = n.getMonth(); } paint(); }
      else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); shift(e.key === 'PageUp' ? (e.shiftKey ? -12 : -1) : (e.shiftKey ? 12 : 1)); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); DP.focus = iso(e.key === 'Home' ? new Date(DP.y, DP.m, 1) : new Date(DP.y, DP.m + 1, 0)); paint(); }
    }
  }, true);
  document.addEventListener('mousedown', e => { if (usable(e.target) && e.target === DP.el) e.preventDefault(); }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.dp-pop [data-dp]'); if (!b || b.disabled) return;
    e.preventDefault(); const a = b.dataset.dp, v = b.dataset.v;
    if (a === 'prev') shift(-1); else if (a === 'next') shift(1);
    else if (a === 'months' || a === 'years' || a === 'days') { DP.view = a; paint(); }
    else if (a === 'y') { DP.y = +v; DP.view = 'months'; paint(); }
    else if (a === 'm') { DP.m = +v; DP.view = 'days'; const f = parse(DP.focus); DP.focus = iso(new Date(DP.y, DP.m, Math.min(f ? f.getDate() : 1, new Date(DP.y, DP.m + 1, 0).getDate()))); paint(); }
    else if (a === 'd') pick(v);
    else if (a === 'today') pick(iso(new Date()));
    else if (a === 'clear') pick('');
  });
  addEventListener('resize', () => DP.pop && place());
  addEventListener('scroll', e => { if (!DP.pop) return; if (DP.pop.contains(e.target)) return; if (!document.body.contains(DP.el)) close(false); else place(); }, true);
  /* the page re-renders often: drop the picker if its field disappeared */
  new MutationObserver(() => { if (DP.pop && DP.el && !document.body.contains(DP.el)) close(false); }).observe(document.body, { childList: true, subtree: true });
  window.dpOpen = open; window.dpClose = close;
})();
