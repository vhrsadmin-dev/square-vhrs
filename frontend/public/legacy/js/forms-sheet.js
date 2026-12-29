/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* =====================================================================
   Square · Master Setup → Forms · spreadsheet engine + sheet editor
   ---------------------------------------------------------------------
   Internal Sheets-style grid used by Spreadsheet Forms and by the
   Dynamic Table blocks of Hybrid Forms. No external service, no account.
   - FX    : formula tokenizer / parser / evaluator
   - ss*   : sheet model helpers (refs, insert/delete with ref rewrite)
   - SSX   : the one mounted editor instance (edit or run/preview mode)
   Loaded after the main app script; shares its globals ($, esc, ic, menu, toast…).
   ===================================================================== */

/* ---------- extra icons (Lucide, ISC licence) ---------- */
Object.assign(ICONS, {
  'grip-vertical': '<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>',
  'undo-2': '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
  'redo-2': '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"/>',
  bold: '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>',
  italic: '<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>',
  'align-left': '<path d="M15 12H3"/><path d="M17 18H3"/><path d="M21 6H3"/>',
  'align-center': '<path d="M17 12H7"/><path d="M19 18H5"/><path d="M21 6H3"/>',
  'align-right': '<path d="M21 12H9"/><path d="M21 18H7"/><path d="M21 6H3"/>',
  type: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" x2="15" y1="20" y2="20"/><line x1="12" x2="12" y1="4" y2="20"/>',
  table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
  'layout-template': '<rect width="18" height="7" x="3" y="3" rx="1"/><rect width="9" height="7" x="3" y="14" rx="1"/><rect width="5" height="7" x="16" y="14" rx="1"/>',
  'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  tablet: '<rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><line x1="12" x2="12.01" y1="18" y2="18"/>',
  minus: '<path d="M5 12h14"/>',
  snowflake: '<line x1="2" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/>',
  sigma: '<path d="M18 7V5a1 1 0 0 0-1-1H6.5a.5.5 0 0 0-.4.8l4.5 6a2 2 0 0 1 0 2.4l-4.5 6a.5.5 0 0 0 .4.8H17a1 1 0 0 0 1-1v-2"/>',
  'paint-bucket': '<path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z"/><path d="m5 2 5 5"/><path d="M2 13h15"/><path d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z"/>',
  'panel-left': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  'panel-right': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',
  heading: '<path d="M6 12h12"/><path d="M6 20V4"/><path d="M18 20V4"/>',
  pilcrow: '<path d="M13 4v16"/><path d="M17 4v16"/><path d="M19 4H9.5a4.5 4.5 0 0 0 0 9H13"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  signature: '<path d="m21 17-2.156-1.868A.5.5 0 0 0 18 15.5v.5a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1c0-2.545-3.991-3.97-8.5-4a1 1 0 0 0 0 5c4.153 0 4.745-11.295 5.708-13.5a2.5 2.5 0 1 1 3.31 3.284"/><path d="M3 21h18"/>',
  calculator: '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
  'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  'arrow-down': '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  'chevron-up': '<path d="m18 15-6-6-6 6"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  'clipboard-paste': '<path d="M15 2H9a1 1 0 0 0-1 1v2c0 .6.4 1 1 1h6c.6 0 1-.4 1-1V3c0-.6-.4-1-1-1Z"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2M16 4h2a2 2 0 0 1 2 2v2M11 14h10"/><path d="m17 10 4 4-4 4"/>',
  braces: '<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>',
  'file-json': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 12a1 1 0 0 0-1 1v1a1 1 0 0 1-1 1 1 1 0 0 1 1 1v1a1 1 0 0 0 1 1"/><path d="M14 18a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1 1 1 0 0 1-1-1v-1a1 1 0 0 0-1-1"/>',
  'rows-3': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M21 9H3"/><path d="M21 15H3"/>',
  'toggle-left': '<rect width="20" height="12" x="2" y="6" rx="6" ry="6"/><circle cx="8" cy="12" r="2"/>',
  'calendar-range': '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M3 10h18"/><path d="M8 2v4"/><path d="M17 14h-6"/><path d="M13 18H7"/><path d="M7 14h.01"/><path d="M17 18h.01"/>',
  'separator-horizontal': '<line x1="3" x2="21" y1="12" y2="12"/><polyline points="8 8 12 4 16 8"/><polyline points="16 16 12 20 8 16"/>',
  'move-vertical': '<path d="M12 2v20"/><path d="m8 18 4 4 4-4"/><path d="m8 6 4-4 4 4"/>',
  'columns-2': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/>',
  workflow: '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  power: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
});

/* ---------- formula engine ---------- */
const FX = (() => {
  const E = e => ({ err: e });
  const isErr = v => !!(v && typeof v === 'object' && !Array.isArray(v) && v.err);
  const EPOCH = Date.UTC(1899, 11, 30);
  const dSerial = s => Math.round((Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) - EPOCH) / 864e5);
  const serialD = n => new Date(EPOCH + Math.round(n) * 864e5);
  const isoOf = n => serialD(n).toISOString().slice(0, 10);
  const ISO = /^\d{4}-\d{2}-\d{2}$/;

  function tokenize(s) {
    const t = []; let i = 0;
    while (i < s.length) {
      const ch = s[i], rest = s.slice(i);
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '"') {
        let j = i + 1, out = '';
        for (; j < s.length; j++) { if (s[j] === '"') { if (s[j + 1] === '"') { out += '"'; j++; continue; } break; } out += s[j]; }
        if (j >= s.length) throw '#ERROR!';
        t.push({ k: 'str', v: out }); i = j + 1; continue;
      }
      let m = /^(?:'((?:[^']|'')+)'|([A-Za-z_][A-Za-z0-9_]*))!(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?/.exec(rest);
      if (m) { t.push({ k: 'ref', sh: (m[1] || m[2]).replace(/''/g, "'"), a: m[3], b: m[4] }); i += m[0].length; continue; }
      m = /^(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?(?![A-Za-z0-9_(])/.exec(rest);
      if (m) { t.push({ k: 'ref', sh: null, a: m[1], b: m[2] }); i += m[0].length; continue; }
      if (/[0-9.]/.test(ch)) { m = /^\d*\.?\d+(?:[eE][+-]?\d+)?/.exec(rest); if (!m) throw '#ERROR!'; t.push({ k: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue; }
      m = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(rest);
      if (m) { const w = m[0].toUpperCase(); i += m[0].length; t.push(w === 'TRUE' || w === 'FALSE' ? { k: 'bool', v: w === 'TRUE' } : { k: 'id', v: w }); continue; }
      const two = s.slice(i, i + 2);
      if (['<=', '>=', '<>'].includes(two)) { t.push({ k: 'op', v: two }); i += 2; continue; }
      if ('+-*/^&=<>(),%'.includes(ch)) { t.push({ k: 'op', v: ch }); i++; continue; }
      throw '#ERROR!';
    }
    return t;
  }
  function parse(tk) {
    let p = 0;
    const peek = () => tk[p], next = () => tk[p++], is = v => peek() && peek().k === 'op' && peek().v === v;
    const bin = (sub, ops) => () => { let l = sub(); while (peek() && peek().k === 'op' && ops.includes(peek().v)) { const o = next().v; l = { k: 'bin', o, l, r: sub() }; } return l; };
    const prim = () => {
      const t = next(); if (!t) throw '#ERROR!';
      if (t.k === 'num' || t.k === 'str' || t.k === 'bool') return t;
      if (t.k === 'ref') return t;
      if (t.k === 'id') {
        if (!is('(')) throw '#NAME?';
        next(); const args = [];
        if (!is(')')) { args.push(cmp()); while (is(',')) { next(); args.push(cmp()); } }
        if (!is(')')) throw '#ERROR!'; next();
        return { k: 'fn', n: t.v, args };
      }
      if (t.k === 'op' && t.v === '(') { const e = cmp(); if (!is(')')) throw '#ERROR!'; next(); return e; }
      throw '#ERROR!';
    };
    const post = () => { let e = prim(); while (is('%')) { next(); e = { k: 'bin', o: '/', l: e, r: { k: 'num', v: 100 } }; } return e; };
    const un = () => { if (is('-')) { next(); return { k: 'neg', e: un() }; } if (is('+')) { next(); return un(); } return post(); };
    const pow = bin(un, ['^']), mul = bin(pow, ['*', '/']), add = bin(mul, ['+', '-']), cat = bin(add, ['&']);
    const cmp = bin(cat, ['=', '<>', '<', '>', '<=', '>=']);
    const e = cmp(); if (p < tk.length) throw '#ERROR!'; return e;
  }
  const toNum = v => {
    if (isErr(v)) return v;
    if (v === '' || v == null) return 0;
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (Array.isArray(v)) return toNum(v[0]);
    const s = String(v).trim(); if (ISO.test(s)) return dSerial(s);
    const n = Number(s.replace(/,/g, '')); return s !== '' && !isNaN(n) ? n : E('#VALUE!');
  };
  const toStr = v => v === true ? 'TRUE' : v === false ? 'FALSE' : v == null ? '' : Array.isArray(v) ? toStr(v[0]) : String(v);
  const toBool = v => { if (typeof v === 'boolean') return v; if (typeof v === 'number') return v !== 0; const s = toStr(v).toUpperCase(); if (s === 'TRUE') return true; if (s === 'FALSE' || s === '') return false; const n = toNum(v); return isErr(n) ? n : n !== 0; };
  const flat = a => a.flatMap(x => Array.isArray(x) ? x : [x]);
  const numsIn = args => { const out = []; for (const a of args) { if (Array.isArray(a)) { for (const v of a) { if (isErr(v)) return v; const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v))) ? Number(v) : (typeof v === 'string' && ISO.test(v)) ? dSerial(v) : null; if (n != null) out.push(n); } } else { const n = toNum(a); if (isErr(n)) return n; out.push(n); } } return out; };
  const firstErr = a => flat(a).find(isErr);
  const cmpVals = (a, b, o) => {
    let x = a, y = b;
    const na = toNum(a), nb = toNum(b);
    if (!isErr(na) && !isErr(nb) && a !== '' && b !== '' && typeof a !== 'boolean' && typeof b !== 'boolean') { x = na; y = nb; }
    else { x = toStr(a).toLowerCase(); y = toStr(b).toLowerCase(); }
    return o === '=' ? x === y : o === '<>' ? x !== y : o === '<' ? x < y : o === '>' ? x > y : o === '<=' ? x <= y : x >= y;
  };
  const crit = (v, c) => {
    const s = toStr(c), m = /^(<=|>=|<>|<|>|=)?(.*)$/.exec(s), o = m[1] || '=', want = m[2];
    if (/[*?]/.test(want) && (o === '=' || o === '<>')) { const re = new RegExp('^' + want.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'); const hit = re.test(toStr(v)); return o === '=' ? hit : !hit; }
    if (want === '' && o === '=') return v === '' || v == null;
    return cmpVals(v, want, o);
  };
  const ymd = n => { const d = serialD(n); return [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()]; };
  const FN = {
    SUM: a => { const n = numsIn(a); return isErr(n) ? n : n.reduce((x, y) => x + y, 0); },
    AVERAGE: a => { const n = numsIn(a); return isErr(n) ? n : n.length ? n.reduce((x, y) => x + y, 0) / n.length : E('#DIV/0!'); },
    MIN: a => { const n = numsIn(a); return isErr(n) ? n : n.length ? Math.min(...n) : 0; },
    MAX: a => { const n = numsIn(a); return isErr(n) ? n : n.length ? Math.max(...n) : 0; },
    COUNT: a => { const n = numsIn(a); return isErr(n) ? 0 : n.length; },
    COUNTA: a => flat(a).filter(v => v !== '' && v != null).length,
    COUNTIF: a => a.length < 2 ? E('#N/A') : flat([a[0]]).filter(v => crit(v, a[1])).length,
    IF: a => { const c = toBool(a[0]); return isErr(c) ? c : c ? (a[1] ?? true) : (a[2] ?? false); },
    AND: a => { const e = firstErr(a); return e || flat(a).every(v => toBool(v) === true); },
    OR: a => { const e = firstErr(a); return e || flat(a).some(v => toBool(v) === true); },
    NOT: a => { const b = toBool(a[0]); return isErr(b) ? b : !b; },
    ROUND: a => { const x = toNum(a[0]), d = a.length > 1 ? toNum(a[1]) : 0; if (isErr(x)) return x; if (isErr(d)) return d; const f = Math.pow(10, d); return Math.round(x * f) / f; },
    ABS: a => { const x = toNum(a[0]); return isErr(x) ? x : Math.abs(x); },
    TODAY: () => dSerial(new Date().toISOString().slice(0, 10)),
    DAYS: a => { const e = toNum(a[0]), s = toNum(a[1]); return isErr(e) ? e : isErr(s) ? s : e - s; },
    DATEDIF: a => {
      const s = toNum(a[0]), e = toNum(a[1]), u = toStr(a[2] || 'D').toUpperCase(); if (isErr(s)) return s; if (isErr(e)) return e; if (!a[0] || !a[1]) return '';
      if (e < s) return E('#NUM!');
      const [y1, m1, d1] = ymd(s), [y2, m2, d2] = ymd(e);
      let months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
      return u === 'D' ? e - s : u === 'M' ? months : u === 'Y' ? Math.floor(months / 12) : u === 'YM' ? months % 12 : E('#NUM!');
    },
    YEAR: a => { const n = toNum(a[0]); return isErr(n) ? n : ymd(n)[0]; },
    MONTH: a => { const n = toNum(a[0]); return isErr(n) ? n : ymd(n)[1] + 1; },
    DAY: a => { const n = toNum(a[0]); return isErr(n) ? n : ymd(n)[2]; },
    EDATE: a => { const n = toNum(a[0]), k = toNum(a[1]); if (isErr(n)) return n; if (isErr(k)) return k; const d = serialD(n); d.setUTCMonth(d.getUTCMonth() + k); return dSerial(d.toISOString().slice(0, 10)); },
    CONCAT: a => flat(a).map(toStr).join(''),
    LEN: a => toStr(a[0]).length,
    UPPER: a => toStr(a[0]).toUpperCase(),
    ISBLANK: a => a[0] === '' || a[0] == null,
  };
  const HELP = [
    ['SUM', 'SUM(range)', 'Adds numbers'], ['COUNT', 'COUNT(range)', 'Counts numeric cells'], ['COUNTA', 'COUNTA(range)', 'Counts non-empty cells'],
    ['COUNTIF', 'COUNTIF(range, "Verified")', 'Counts cells matching a criterion (supports >, <, <>, *)'], ['AVERAGE', 'AVERAGE(range)', 'Mean of numbers'],
    ['IF', 'IF(test, then, else)', 'Conditional value'], ['AND', 'AND(a, b, …)', 'All conditions true'], ['OR', 'OR(a, b, …)', 'Any condition true'],
    ['MIN', 'MIN(range)', 'Smallest number'], ['MAX', 'MAX(range)', 'Largest number'], ['ROUND', 'ROUND(value, digits)', 'Round to digits'],
    ['DATEDIF', 'DATEDIF(start, end, "M")', 'Difference in D, M, Y or YM'], ['DAYS', 'DAYS(end, start)', 'Days between dates'], ['TODAY', 'TODAY()', 'Current date'],
    ['EDATE', 'EDATE(date, months)', 'Date shifted by months'], ['YEAR', 'YEAR(date)', 'Year of a date'],
  ];
  const cache = new Map();
  function compile(src) { if (cache.has(src)) return cache.get(src); let ast; try { ast = parse(tokenize(src)); } catch (e) { ast = { k: 'err', v: typeof e === 'string' ? e : '#ERROR!' }; } if (cache.size > 2000) cache.clear(); cache.set(src, ast); return ast; }
  function ev(n, ctx) {
    switch (n.k) {
      case 'num': case 'str': case 'bool': return n.v;
      case 'err': return E(n.v);
      case 'ref': return n.b ? ctx.range(n.sh, n.a, n.b) : ctx.ref(n.sh, n.a);
      case 'neg': { const x = toNum(ev(n.e, ctx)); return isErr(x) ? x : -x; }
      case 'fn': { const f = FN[n.n]; if (!f) return E('#NAME?'); const args = n.args.map(a => ev(a, ctx)); if (!['IF', 'COUNTA', 'COUNTIF', 'ISBLANK', 'COUNT'].includes(n.n)) { const e = firstErr(args); if (e) return e; } return f(args); }
      case 'bin': {
        const l = ev(n.l, ctx), r = ev(n.r, ctx);
        if (isErr(l)) return l; if (isErr(r)) return r;
        if (n.o === '&') return toStr(l) + toStr(r);
        if (['=', '<>', '<', '>', '<=', '>='].includes(n.o)) return cmpVals(Array.isArray(l) ? l[0] : l, Array.isArray(r) ? r[0] : r, n.o);
        const a = toNum(l), b = toNum(r); if (isErr(a)) return a; if (isErr(b)) return b;
        if (n.o === '+') return a + b; if (n.o === '-') return a - b; if (n.o === '*') return a * b;
        if (n.o === '/') return b === 0 ? E('#DIV/0!') : a / b; if (n.o === '^') return Math.pow(a, b);
      }
    }
    return E('#ERROR!');
  }
  const run = (src, ctx) => { const v = ev(compile(src), ctx); return Array.isArray(v) ? (v.length ? v[0] : '') : v; };
  return { run, isErr, toNum, toStr, toBool, isoOf, dSerial, HELP, names: Object.keys(FN) };
})();

/* ---------- sheet model helpers ---------- */
const ssCol = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const ssColN = s => [...s.toUpperCase()].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const ssA = (r, c) => ssCol(c) + (r + 1);
const ssP = a => { const m = /^\$?([A-Za-z]+)\$?(\d+)$/.exec(a); return m ? { r: +m[2] - 1, c: ssColN(m[1]) } : null; };
const ssUid = p => p + Math.random().toString(36).slice(2, 8);
const SS_TYPES = [
  ['label', 'Static Label'], ['text', 'Editable Text'], ['number', 'Number'], ['date', 'Date'], ['dropdown', 'Dropdown'], ['checkbox', 'Checkbox'],
  ['master', 'Master Data Field'], ['status', 'Verification Status'], ['calc', 'Calculated Value'], ['readonly', 'Read-only Value'], ['protected', 'Protected Formula'],
];
const SS_TONES = [['', 'None'], ['blue', 'Blue'], ['orange', 'Orange'], ['green', 'Green'], ['amber', 'Amber'], ['red', 'Red'], ['grey', 'Grey']];
const ssTypeL = t => (SS_TYPES.find(x => x[0] === t) || [, 'Editable Text'])[1];
function ssNew(name = 'Sheet1', nr = 20, nc = 8) { return { id: ssUid('sh'), name, nr, nc, cells: {}, colW: {}, rowH: {}, merges: [], fr: 0, fc: 0, hr: [], hc: [], cf: [], rep: null }; }
/* table builder for library templates: heads = [[label, width]], rows = [[spec…]] — spec string = label, object = cell; {R} in formulas = row number */
function ssTable(name, heads, rows, o = {}) {
  const sh = ssNew(name, Math.max(o.nr || 0, rows.length + 4), o.nc ? Math.max(o.nc, heads.length) : heads.length + 1);
  heads.forEach(([h, w], c) => { sh.cells[ssA(0, c)] = { v: h, t: 'label', b: true, bg: 'blue', prot: true }; if (w) sh.colW[c] = w; });
  rows.forEach((row, i) => row.forEach((spec, c) => {
    const r = i + 1; if (spec == null) return;
    const cell = typeof spec === 'string' ? { v: spec, t: 'label' } : { ...spec };
    if (typeof cell.v === 'string') cell.v = cell.v.replace(/\{R\}/g, r + 1);
    if (!cell.t) cell.t = cell.v && String(cell.v).startsWith('=') ? 'calc' : 'text';
    if (cell.t === 'calc' || cell.t === 'protected') cell.prot = true;
    sh.cells[ssA(r, c)] = cell;
  }));
  sh.fr = o.fr ?? 1; if (o.rep != null) sh.rep = o.rep; if (o.cf) sh.cf = o.cf; if (o.extra) o.extra(sh);
  return sh;
}
const ssRaw = cell => {
  if (!cell) return '';
  const v = cell.v ?? '';
  if (cell.t === 'checkbox') return v === true || String(v).toUpperCase() === 'TRUE';
  if (cell.t === 'number' && v !== '' && !isNaN(Number(v))) return Number(v);
  return v;
};
/* evaluate a whole workbook → getter (memoised, cycle-safe) */
function ssCalc(model, extra) {
  const out = new Map(), busy = new Set(), sheets = model.sheets;
  const idx = n => n == null ? -1 : sheets.findIndex(s => s.name.toLowerCase() === String(n).toLowerCase());
  const val = (si, r, c) => {
    const k = si + ':' + r + ':' + c; if (out.has(k)) return out.get(k);
    const sh = sheets[si], cell = sh && sh.cells[ssA(r, c)]; if (!cell) return '';
    let v;
    if (cell.t === 'master' && extra && extra.master) v = extra.master(cell.src);
    else if (typeof cell.v === 'string' && cell.v.startsWith('=')) {
      if (busy.has(k)) return { err: '#CIRC!' };
      busy.add(k); v = FX.run(cell.v.slice(1), ctx(si)); busy.delete(k);
    } else v = ssRaw(cell);
    out.set(k, v); return v;
  };
  const ctx = si => ({
    ref: (sh, a) => { const s = sh == null ? si : idx(sh); const p = ssP(a); if (s < 0 || !p) return { err: '#REF!' }; return val(s, p.r, p.c); },
    range: (sh, a, b) => { const s = sh == null ? si : idx(sh); const p = ssP(a), q = ssP(b); if (s < 0 || !p || !q) return [{ err: '#REF!' }]; const arr = []; for (let r = Math.min(p.r, q.r); r <= Math.max(p.r, q.r); r++) for (let c = Math.min(p.c, q.c); c <= Math.max(p.c, q.c); c++) arr.push(val(s, r, c)); return arr; },
  });
  return { get: val };
}
const ssFmt = (v, cell) => {
  if (FX.isErr(v)) return v.err;
  if (v === true) return 'TRUE'; if (v === false) return 'FALSE';
  if (typeof v === 'number') {
    const f = cell && cell.fmt;
    if (f === 'date') return FX.isoOf(v);
    if (f === 'pct') return (v * 100).toFixed(1).replace(/\.0$/, '') + '%';
    if (f === 'num') return v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return String(Math.round(v * 10000) / 10000);
  }
  return String(v ?? '');
};
/* rewrite references inside a formula (string literals are left alone) */
const SS_REF_RE = /(?<![A-Za-z0-9_$'])(?:('(?:[^']|'')+'|[A-Za-z_][A-Za-z0-9_]*)!)?(\$?)([A-Z]{1,3})(\$?)(\d+)(?::(\$?)([A-Z]{1,3})(\$?)(\d+))?(?![A-Za-z0-9_(])/g;
function ssMapRefs(f, fn) {
  if (typeof f !== 'string' || !f.startsWith('=')) return f;
  return '=' + f.slice(1).split(/("(?:[^"]|"")*")/).map((seg, i) => i % 2 ? seg : seg.replace(SS_REF_RE, (m, sh, d1, c1, d2, r1, d3, c2, d4, r2) => {
    const shName = sh ? sh.replace(/^'|'$/g, '').replace(/''/g, "'") : null;
    const a = { c: ssColN(c1), r: +r1 - 1, ac: !!d1, ar: !!d2 }, b = c2 ? { c: ssColN(c2), r: +r2 - 1, ac: !!d3, ar: !!d4 } : null;
    const res = fn(shName, a, b); if (res === null) return '#REF!';
    const w = p => (p.ac ? '$' : '') + ssCol(p.c) + (p.ar ? '$' : '') + (p.r + 1);
    return (sh ? sh + '!' : '') + w(res.a) + (res.b ? ':' + w(res.b) : '');
  })).join('');
}
const ssShiftF = (f, dr, dc) => ssMapRefs(f, (sh, a, b) => {
  const mv = p => ({ ...p, r: p.ar ? p.r : p.r + dr, c: p.ac ? p.c : p.c + dc });
  const na = mv(a), nb = b ? mv(b) : null;
  if (na.r < 0 || na.c < 0 || (nb && (nb.r < 0 || nb.c < 0))) return null;
  return { a: na, b: nb };
});
const ssQuote = n => /^[A-Za-z_][A-Za-z0-9_]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`;
/* insert (delta>0) or delete (delta<0) rows/cols on one sheet and rewrite every formula in the workbook */
function ssShiftAxis(model, si, axis, at, delta, grow) {
  const sh = model.sheets[si], k = axis;
  const adj = p => { // returns new index or null (deleted)
    if (delta > 0) return p >= at ? p + delta : p;
    const end = at - delta; // deleted [at, end)
    if (p >= end) return p + delta; if (p >= at) return null; return p;
  };
  model.sheets.forEach((s2, sj) => Object.values(s2.cells).forEach(cell => {
    if (typeof cell.v !== 'string' || !cell.v.startsWith('=')) return;
    cell.v = ssMapRefs(cell.v, (shn, a, b) => {
      const target = shn == null ? sj : model.sheets.findIndex(x => x.name.toLowerCase() === shn.toLowerCase());
      if (target !== si) return { a, b };
      if (!b) { const n = adj(a[k]); return n == null ? null : { a: { ...a, [k]: n }, b }; }
      let s = a[k], e = b[k]; if (s > e) [s, e] = [e, s];
      let ns, ne;
      if (delta > 0) { ns = s >= at ? s + delta : s; ne = e >= at ? e + delta : (grow && e === at - 1 ? e + delta : e); }
      else { const end = at - delta; ns = s >= end ? s + delta : s >= at ? at : s; ne = e >= end ? e + delta : e >= at ? at - 1 : e; if (ne < ns) return null; }
      return { a: { ...a, [k]: ns }, b: { ...b, [k]: ne } };
    });
  }));
  const cells = {};
  Object.entries(sh.cells).forEach(([a, cell]) => { const p = ssP(a); const n = adj(p[k]); if (n == null) return; p[k] = n; cells[ssA(p.r, p.c)] = cell; });
  sh.cells = cells;
  const remap = obj => { const o = {}; Object.entries(obj).forEach(([i, v]) => { const n = adj(+i); if (n != null) o[n] = v; }); return o; };
  const lst = arr => arr.map(adj).filter(x => x != null);
  if (k === 'r') { sh.nr = Math.max(1, sh.nr + delta); sh.rowH = remap(sh.rowH); sh.hr = lst(sh.hr); if (sh.rep != null) sh.rep = adj(sh.rep); if (sh.fr > at) sh.fr = Math.max(0, sh.fr + (delta > 0 ? delta : Math.max(delta, at - sh.fr))); }
  else { sh.nc = Math.max(1, sh.nc + delta); sh.colW = remap(sh.colW); sh.hc = lst(sh.hc); if (sh.fc > at) sh.fc = Math.max(0, sh.fc + (delta > 0 ? delta : Math.max(delta, at - sh.fc))); }
  const rg = s => { const [a, b] = s.split(':'); const p = ssP(a), q = ssP(b || a); const na = adj(p[k]), nb = adj(q[k]); if (na == null && nb == null) return null; p[k] = na ?? at; q[k] = nb ?? Math.max(at - 1, p[k]); return ssA(p.r, p.c) + ':' + ssA(q.r, q.c); };
  sh.merges = sh.merges.map(rg).filter(Boolean);
  sh.cf = sh.cf.map(x => ({ ...x, rg: rg(x.rg) })).filter(x => x.rg);
}
const ssMergeAt = (sh, r, c) => { for (const m of sh.merges) { const [a, b] = m.split(':').map(ssP); if (r >= a.r && r <= b.r && c >= a.c && c <= b.c) return { a, b, m }; } return null; };
const ssCfHit = (v, x) => {
  const s = FX.toStr(v);
  switch (x.op) {
    case 'eq': return s.toLowerCase() === String(x.val).toLowerCase();
    case 'ne': return s.toLowerCase() !== String(x.val).toLowerCase();
    case 'has': return s.toLowerCase().includes(String(x.val).toLowerCase());
    case 'gt': { const n = FX.toNum(v); return !FX.isErr(n) && s !== '' && n > Number(x.val); }
    case 'lt': { const n = FX.toNum(v); return !FX.isErr(n) && s !== '' && n < Number(x.val); }
    case 'empty': return s === '';
    case 'filled': return s !== '';
  }
  return false;
};
const SS_CF_OPS = [['eq', 'Text is exactly'], ['ne', 'Text is not'], ['has', 'Text contains'], ['gt', 'Greater than'], ['lt', 'Less than'], ['empty', 'Is empty'], ['filled', 'Is not empty']];

/* ---------- mounted editor ---------- */
const SSX = { m: null, cur: 0, a: { r: 0, c: 0 }, b: { r: 0, c: 0 }, edit: null, clip: null, root: null, undo: [], redo: [], on: null, mode: 'edit', side: 'cell', calc: null, drag: false, opts: {} };
const ssSh = () => SSX.m.sheets[SSX.cur];
const ssRect = () => ({ r1: Math.min(SSX.a.r, SSX.b.r), r2: Math.max(SSX.a.r, SSX.b.r), c1: Math.min(SSX.a.c, SSX.b.c), c2: Math.max(SSX.a.c, SSX.b.c) });
const ssSnap = () => JSON.stringify(SSX.m.sheets);
const ssMaster = k => (typeof ftSampleVal === 'function' ? ftSampleVal(k) : '') || '';
function ssMount(root, model, o = {}) {
  Object.assign(SSX, { m: model, cur: 0, a: { r: 1, c: 0 }, b: { r: 1, c: 0 }, edit: null, root, undo: [], redo: [], on: o.onChange || null, mode: o.mode || 'edit', side: o.mode === 'run' ? null : (o.side ?? 'cell'), opts: o });
  if (!model.sheets.length) model.sheets.push(ssNew());
  if (!root._ssBound) { ssBind(root); root._ssBound = true; }
  ssRender();
}
function ssDo(fn, o = {}) {
  const before = ssSnap();
  fn(ssSh());
  if (ssSnap() === before) { if (o.paint !== false) ssPaint(); return; }
  if (!SSX.opts.undo) { SSX.undo.push(before); if (SSX.undo.length > 100) SSX.undo.shift(); SSX.redo = []; }
  SSX.on && SSX.on(before);
  o.full ? ssRender() : o.paint !== false && ssPaint();
}
function ssRestore(json) { SSX.m.sheets.splice(0, SSX.m.sheets.length, ...JSON.parse(json)); SSX.cur = Math.min(SSX.cur, SSX.m.sheets.length - 1); SSX.on && SSX.on(); ssRender(); }
function ssUndo() { if (SSX.opts.undo) return SSX.opts.undo(); if (!SSX.undo.length) return toast('Nothing to undo', 'info'); SSX.redo.push(ssSnap()); ssRestore(SSX.undo.pop()); }
function ssRedo() { if (SSX.opts.redo) return SSX.opts.redo(); if (!SSX.redo.length) return toast('Nothing to redo', 'info'); SSX.undo.push(ssSnap()); ssRestore(SSX.redo.pop()); }

function ssRender() {
  const r = SSX.root; if (!r || !r.isConnected) return;
  const run = SSX.mode === 'run';
  r.innerHTML = `<div class="ss ${run ? 'run' : 'edit'}" tabindex="0" aria-label="Spreadsheet ${esc(ssSh().name)}">
    ${run ? '' : `<div class="ss-tb" role="toolbar" aria-label="Sheet formatting">${ssToolbar()}</div>`}
    <div class="ss-fx"><span class="ss-addr" id="ssAddr">A1</span><span class="ss-fxl">${ic('sigma', 'sm')}</span><input class="ss-fxin" id="ssFx" aria-label="Formula bar" ${run ? 'readonly' : ''} spellcheck="false"></div>
    <div class="ss-main"><div class="ss-wrap" id="ssWrap">${ssGrid()}</div>${!run && SSX.side ? `<aside class="ss-side" id="ssSide" aria-label="Cell properties">${ssSideHTML()}</aside>` : ''}</div>
    ${run && ssSh().rep != null ? `<div class="ss-rep"><button class="btn sm" data-act="ssRunRep">${ic('plus', 'sm')}Add row</button><span class="faint tiny">Row ${ssSh().rep + 1} repeats — formulas copy down</span></div>` : ''}
    <div class="ss-tabs" id="ssTabs">${ssTabsHTML()}</div>
  </div>`;
  ssSelPaint();
}
function ssPaint() {
  const w = $('#ssWrap', SSX.root); if (!w) return ssRender();
  const st = w.scrollTop, sl = w.scrollLeft; w.innerHTML = ssGrid(); w.scrollTop = st; w.scrollLeft = sl;
  const tb = $('.ss-tb', SSX.root); if (tb) tb.innerHTML = ssToolbar();
  const tabs = $('#ssTabs', SSX.root); if (tabs) tabs.innerHTML = ssTabsHTML();
  const side = $('#ssSide', SSX.root); if (side && !side.contains(document.activeElement)) side.innerHTML = ssSideHTML();
  ssSelPaint();
}
const tbb = (act, icon, title, on = false, data = '') => `<button class="ss-b ${on ? 'on' : ''}" data-act="${act}" ${data} title="${title}" aria-label="${title}" ${on ? 'aria-pressed="true"' : ''}>${ic(icon, 'sm')}</button>`;
function ssToolbar() {
  const sh = ssSh(), cell = sh.cells[ssA(SSX.a.r, SSX.a.c)] || {};
  return `${tbb('ssUndo', 'undo-2', 'Undo (Ctrl+Z)')}${tbb('ssRedo', 'redo-2', 'Redo (Ctrl+Y)')}<i class="ss-sep"></i>
  <select class="select sm ss-sel" data-change="ssFmtSel" aria-label="Number format" title="Number format">${[['', 'Auto'], ['num', '0.00'], ['pct', '%'], ['date', 'Date']].map(([v, l]) => `<option value="${v}" ${(cell.fmt || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
  ${tbb('ssStyle', 'bold', 'Bold (Ctrl+B)', cell.b, 'data-k="b"')}${tbb('ssStyle', 'italic', 'Italic (Ctrl+I)', cell.i, 'data-k="i"')}
  ${tbb('ssAlign', 'align-left', 'Align left', cell.al === 'l', 'data-v="l"')}${tbb('ssAlign', 'align-center', 'Align centre', cell.al === 'c', 'data-v="c"')}${tbb('ssAlign', 'align-right', 'Align right', cell.al === 'r', 'data-v="r"')}
  ${tbb('ssFillMenu', 'paint-bucket', 'Fill colour')}<i class="ss-sep"></i>
  <select class="select sm ss-sel ss-type" data-change="ssTypeSel" aria-label="Cell type" title="Cell type">${SS_TYPES.map(([v, l]) => `<option value="${v}" ${(cell.t || 'text') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
  ${tbb('ssMerge', 'merge', 'Merge / unmerge cells')}${tbb('ssFreezeMenu', 'snowflake', 'Freeze rows / columns', sh.fr || sh.fc)}
  ${tbb('ssFnMenu', 'sigma', 'Insert function')}<i class="ss-sep"></i>
  ${tbb('ssInsMenu', 'plus', 'Insert rows / columns')}${tbb('ssDelMenu', 'trash-2', 'Delete rows / columns')}
  ${tbb('ssProtect', 'lock', 'Protect / unprotect cells', cell.prot)}${tbb('ssRepeat', 'repeat-2', 'Mark row as dynamic repeating row', sh.rep === SSX.a.r)}
  <span class="grow"></span>
  ${tbb('ssSidePick', 'sliders-horizontal', 'Cell properties & validation', SSX.side === 'cell', 'data-v="cell"')}${tbb('ssSidePick', 'palette', 'Conditional formatting', SSX.side === 'cf', 'data-v="cf"')}`;
}
function ssTabsHTML() {
  const run = SSX.mode === 'run';
  return `${SSX.m.sheets.map((s, i) => `<button class="ss-tab ${i === SSX.cur ? 'on' : ''}" data-act="ssTab" data-i="${i}" ${run ? '' : `draggable="true" data-sstab="${i}"`} title="${run ? '' : 'Double-click to rename · right-click for options'}">${ic('table', 'sm')}<span>${esc(s.name)}</span></button>`).join('')}
  ${run ? '' : `<button class="ss-tab add" data-act="ssAddSheet" title="Add sheet" aria-label="Add sheet">${ic('plus', 'sm')}</button>`}`;
}
function ssGrid() {
  const sh = ssSh(), run = SSX.mode === 'run';
  const calc = SSX.calc = ssCalc(SSX.m, { master: ssMaster });
  const hr = new Set(sh.hr), hc = new Set(sh.hc);
  const cols = [...Array(sh.nc).keys()].filter(c => !hc.has(c)), rows = [...Array(sh.nr).keys()].filter(r => !hr.has(r));
  const cw = c => sh.colW[c] || 112, rh = r => sh.rowH[r] || 30, HW = 46, HH = 28;
  const lefts = {}; let x = HW; cols.forEach(c => { if (c < sh.fc) { lefts[c] = x; x += cw(c); } });
  const tops = {}; let y = HH; rows.forEach(r => { if (r < sh.fr) { tops[r] = y; y += rh(r); } });
  const skip = new Set(), span = {};
  sh.merges.forEach(m => { const [a, b] = m.split(':').map(ssP); for (let r = a.r; r <= b.r; r++) for (let c = a.c; c <= b.c; c++) if (r !== a.r || c !== a.c) skip.add(r + ':' + c); span[a.r + ':' + a.c] = [rows.filter(r => r >= a.r && r <= b.r).length, cols.filter(c => c >= a.c && c <= b.c).length]; });
  const hidNext = (arr, i, set) => set.has(i + 1) && i + 1 < arr;
  const head = `<thead><tr><th class="ss-corner" data-act="ssSelAll" title="Select all"></th>${cols.map(c => `<th class="ss-ch ${c < sh.fc ? 'fz' : ''} ${hidNext(sh.nc, c, hc) ? 'hid-after' : ''}" data-ch="${c}" style="${c < sh.fc ? `left:${lefts[c]}px;` : ''}">${ssCol(c)}${run ? '' : `<i class="ss-rz" data-rzc="${c}"></i>`}</th>`).join('')}</tr></thead>`;
  const body = rows.map(r => `<tr style="height:${rh(r)}px"><th class="ss-rh ${r < sh.fr ? 'fz' : ''} ${hidNext(sh.nr, r, hr) ? 'hid-after' : ''} ${sh.rep === r ? 'rep' : ''}" data-rh="${r}" style="${r < sh.fr ? `top:${tops[r]}px;` : ''}">${r + 1}${sh.rep === r ? `<span class="ss-repi" title="Dynamic repeating row">${ic('repeat-2', 'sm')}</span>` : ''}${run ? '' : `<i class="ss-rzr" data-rzr="${r}"></i>`}</th>${cols.map(c => {
    if (skip.has(r + ':' + c)) return '';
    const a = ssA(r, c), cell = sh.cells[a], v = calc.get(SSX.cur, r, c), sp = span[r + ':' + c];
    const fz = []; if (c < sh.fc) fz.push(`left:${lefts[c]}px`); if (r < sh.fr) fz.push(`top:${tops[r]}px`);
    const cf = cell || v !== '' ? sh.cf.find(x => { const [p, q] = x.rg.split(':').map(ssP); return q && r >= p.r && r <= q.r && c >= p.c && c <= q.c && ssCfHit(v, x); }) : null;
    const isF = cell && typeof cell.v === 'string' && cell.v.startsWith('=');
    const cls = ['ss-c', cell ? 't-' + (cell.t || 'text') : '', cell?.b ? 'b' : '', cell?.i ? 'i' : '', cell?.al ? 'al-' + cell.al : (typeof v === 'number' ? 'al-r' : ''), cell?.bg ? 'bg-' + cell.bg : '', cf ? 'cf-' + cf.tone : '', cell?.prot ? 'prot' : '', FX.isErr(v) ? 'err' : '', isF ? 'fx' : '', (r < sh.fr || c < sh.fc) ? 'fz' : '', r < sh.fr && c < sh.fc ? 'fz2' : ''].filter(Boolean).join(' ');
    return `<td class="${cls}" data-r="${r}" data-c="${c}" ${sp ? `rowspan="${sp[0]}" colspan="${sp[1]}"` : ''} ${fz.length ? `style="${fz.join(';')}"` : ''}>${run ? ssRunCell(cell, v, r, c) : ssEditCell(cell, v)}</td>`;
  }).join('')}</tr>`).join('');
  const width = HW + cols.reduce((s, c) => s + cw(c), 0);
  return `<table class="ss-grid" style="width:${width}px"><colgroup><col style="width:${HW}px">${cols.map(c => `<col data-col="${c}" style="width:${cw(c)}px">`).join('')}</colgroup>${head}<tbody>${body}</tbody></table>`;
}
const ssGlyph = t => ({ dropdown: 'chevron-down', checkbox: 'square-check-big', master: 'link-2', status: 'badge-check', date: 'calendar' }[t]);
function ssEditCell(cell, v) {
  if (!cell) return '';
  const t = cell.t || 'text', g = ssGlyph(t);
  let txt = ssFmt(v, cell);
  if (t === 'master') txt = cell.src ? (typeof ftSrcBy === 'function' && ftSrcBy(cell.src) ? ftSrcBy(cell.src).l : cell.src) : 'Master field';
  if (t === 'checkbox') return `<span class="ss-cb ${v === true ? 'on' : ''}">${v === true ? ic('check', 'sm') : ''}</span>`;
  const ph = !txt && ['text', 'number', 'date', 'dropdown', 'status'].includes(t) ? `<span class="ss-ph">${esc(ssTypeL(t))}</span>` : '';
  return `<span class="ss-v">${esc(txt)}${ph}</span>${g ? `<span class="ss-g">${ic(g, 'sm')}</span>` : ''}${cell.req ? '<span class="ss-req" title="Required">*</span>' : ''}`;
}
function ssRunCell(cell, v, r, c) {
  if (!cell) return '';
  const t = cell.t || 'text', locked = cell.prot || ['label', 'calc', 'readonly', 'protected', 'master'].includes(t) || (typeof cell.v === 'string' && cell.v.startsWith('='));
  const id = `ssr_${SSX.cur}_${r}_${c}`, inv = cell._bad ? 'bad' : '';
  if (locked) {
    if (t === 'master') return `<span class="ss-v ss-auto" title="Auto-fetched from ${esc(cell.src || 'master')}">${esc(ssFmt(v, cell)) || '<span class="ss-ph">Auto-fetch</span>'}</span>`;
    if (t === 'checkbox') return `<span class="ss-cb ${v === true ? 'on' : ''}">${v === true ? ic('check', 'sm') : ''}</span>`;
    return `<span class="ss-v">${esc(ssFmt(v, cell))}</span>`;
  }
  const val = cell.v ?? '';
  if (t === 'checkbox') return `<input type="checkbox" class="ss-in-cb" id="${id}" data-ssrun="${r}:${c}" ${v === true ? 'checked' : ''} aria-label="${ssA(r, c)}">`;
  if (t === 'dropdown' || t === 'status') { const opts = t === 'status' ? (typeof ftStatusNames === 'function' ? ftStatusNames() : []) : (cell.opts || []); return `<select class="ss-in ${inv}" id="${id}" data-ssrun="${r}:${c}" aria-label="${ssA(r, c)}"><option value=""></option>${opts.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`; }
  return `<input class="ss-in ${inv}" id="${id}" data-ssrun="${r}:${c}" type="${t === 'number' ? 'number' : t === 'date' ? 'date' : 'text'}" value="${esc(val)}" aria-label="${ssA(r, c)}" ${cell.min != null && cell.min !== '' ? `min="${cell.min}"` : ''} ${cell.max != null && cell.max !== '' ? `max="${cell.max}"` : ''}>`;
}
function ssSelPaint() {
  const root = SSX.root; if (!root) return;
  const { r1, r2, c1, c2 } = ssRect();
  $$('.ss-grid td.sel,.ss-grid td.anc', root).forEach(td => td.classList.remove('sel', 'anc'));
  $$('.ss-grid th.hl', root).forEach(th => th.classList.remove('hl'));
  $$('.ss-grid td[data-r]', root).forEach(td => { const r = +td.dataset.r, c = +td.dataset.c; if (r >= r1 && r <= r2 && c >= c1 && c <= c2) td.classList.add('sel'); if (r === SSX.a.r && c === SSX.a.c) td.classList.add('anc'); });
  $$('.ss-grid th[data-ch]', root).forEach(th => { const c = +th.dataset.ch; if (c >= c1 && c <= c2) th.classList.add('hl'); });
  $$('.ss-grid th[data-rh]', root).forEach(th => { const r = +th.dataset.rh; if (r >= r1 && r <= r2) th.classList.add('hl'); });
  const addr = $('#ssAddr', root); if (addr) addr.textContent = r1 === r2 && c1 === c2 ? ssA(r1, c1) : `${ssA(r1, c1)}:${ssA(r2, c2)}`;
  const fx = $('#ssFx', root); if (fx && document.activeElement !== fx) { const cell = ssSh().cells[ssA(SSX.a.r, SSX.a.c)]; fx.value = cell ? (cell.t === 'master' ? `{${cell.src || 'master'}}` : String(cell.v ?? '')) : ''; fx.readOnly = SSX.mode === 'run' || !!cell?.prot; }
  const tb = $('.ss-tb', root); if (tb && !tb.contains(document.activeElement)) tb.innerHTML = ssToolbar();
  const side = $('#ssSide', root); if (side && !side.contains(document.activeElement)) side.innerHTML = ssSideHTML();
}
function ssSel(r, c, extend) {
  const sh = ssSh(); r = Math.max(0, Math.min(sh.nr - 1, r)); c = Math.max(0, Math.min(sh.nc - 1, c));
  if (extend) SSX.b = { r, c }; else { SSX.a = { r, c }; SSX.b = { r, c }; const mg = ssMergeAt(sh, r, c); if (mg) { SSX.a = { r: mg.a.r, c: mg.a.c }; SSX.b = { r: mg.b.r, c: mg.b.c }; } }
  ssSelPaint();
  const td = $(`.ss-grid td[data-r="${extend ? SSX.b.r : SSX.a.r}"][data-c="${extend ? SSX.b.c : SSX.a.c}"]`, SSX.root); td && td.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function ssMove(dr, dc, extend) {
  const sh = ssSh(), base = extend ? SSX.b : SSX.a, hr = new Set(sh.hr), hc = new Set(sh.hc);
  let r = base.r, c = base.c;
  const mg = !extend && ssMergeAt(sh, r, c); if (mg) { if (dr > 0) r = mg.b.r; if (dc > 0) c = mg.b.c; }
  do { r += dr; } while (dr && hr.has(r) && r > 0 && r < sh.nr - 1);
  do { c += dc; } while (dc && hc.has(c) && c > 0 && c < sh.nc - 1);
  ssSel(r, c, extend);
}
function ssStartEdit(init) {
  if (SSX.mode === 'run') return;
  const sh = ssSh(), { r, c } = SSX.a, cell = sh.cells[ssA(r, c)];
  if (cell?.prot) { toast(`${ssA(r, c)} is protected — unprotect it to edit`, 'warn'); return; }
  if (cell?.t === 'master') { SSX.side = 'cell'; ssRender(); setTimeout(() => $('#ssSide select[data-ssp="src"]', SSX.root)?.focus(), 30); return; }
  if (cell?.t === 'checkbox') { ssSetCell(r, c, cell.v === true || String(cell.v).toUpperCase() === 'TRUE' ? false : true); return; }
  const td = $(`.ss-grid td[data-r="${r}"][data-c="${c}"]`, SSX.root); if (!td) return;
  SSX.edit = { r, c };
  td.classList.add('editing');
  td.innerHTML = `<input class="ss-ed" spellcheck="false" aria-label="Edit ${ssA(r, c)}" value="${esc(init != null ? init : cell ? String(cell.v ?? '') : '')}">`;
  const i = td.querySelector('input'); i.focus(); i.setSelectionRange(i.value.length, i.value.length);
  i.addEventListener('input', () => { const fx = $('#ssFx', SSX.root); if (fx) fx.value = i.value; });
  i.addEventListener('blur', () => { if (SSX.edit && SSX.edit.r === r && SSX.edit.c === c) { SSX.edit = null; ssSetCell(r, c, i.value); } });
}
function ssSetCell(r, c, val) {
  ssDo(sh => {
    const a = ssA(r, c); let cell = sh.cells[a];
    if (val === '' && cell && !cell.t && !cell.b && !cell.i && !cell.bg) { delete sh.cells[a]; return; }
    if (!cell) { if (val === '') return; cell = sh.cells[a] = { t: typeof val === 'string' && val.startsWith('=') ? 'calc' : 'text' }; }
    cell.v = val;
    if (typeof val === 'string' && val.startsWith('=') && ['text', 'label', 'number'].includes(cell.t)) cell.t = 'calc';
  });
}
function ssEachSel(fn) { const { r1, r2, c1, c2 } = ssRect(), sh = ssSh(); for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const a = ssA(r, c); fn(sh.cells[a] || (sh.cells[a] = { v: '', t: 'text' }), a, r, c); } }
function ssClean(sh) { Object.entries(sh.cells).forEach(([a, c]) => { if ((c.v === '' || c.v == null) && (c.t === 'text' || !c.t) && !c.b && !c.i && !c.bg && !c.al && !c.prot && !c.req && !c.fmt) delete sh.cells[a]; }); }
function ssCopy(cut) {
  const { r1, r2, c1, c2 } = ssRect(), sh = ssSh(), grid = [];
  for (let r = r1; r <= r2; r++) { const row = []; for (let c = c1; c <= c2; c++) { const x = sh.cells[ssA(r, c)]; row.push(x ? JSON.parse(JSON.stringify(x)) : null); } grid.push(row); }
  const tsv = grid.map((row, i) => row.map((x, j) => x ? ssFmt(SSX.calc.get(SSX.cur, r1 + i, c1 + j), x) : '').join('\t')).join('\n');
  SSX.clip = { grid, r0: r1, c0: c1, cut: !!cut, si: SSX.cur, tsv };
  try { navigator.clipboard && navigator.clipboard.writeText(tsv); } catch (e) { }
  toast(`${grid.length * grid[0].length} cell${grid.length * grid[0].length > 1 ? 's' : ''} ${cut ? 'cut' : 'copied'}`, 'info');
}
async function ssPaste() {
  if (SSX.mode === 'run') return;
  let sys = null;
  try { if (navigator.clipboard && navigator.clipboard.readText) sys = await navigator.clipboard.readText(); } catch (e) { }
  const clip = SSX.clip;
  const { r: r0, c: c0 } = SSX.a;
  if (clip && (sys == null || sys === clip.tsv)) {
    ssDo(sh => {
      const src = SSX.m.sheets[clip.si];
      if (clip.cut) clip.grid.forEach((row, i) => row.forEach((x, j) => { delete src.cells[ssA(clip.r0 + i, clip.c0 + j)]; }));
      clip.grid.forEach((row, i) => row.forEach((x, j) => {
        const a = ssA(r0 + i, c0 + j); if (r0 + i >= sh.nr || c0 + j >= sh.nc) return;
        if (sh.cells[a]?.prot) return;
        if (!x) { delete sh.cells[a]; return; }
        const n = JSON.parse(JSON.stringify(x)); if (!clip.cut && typeof n.v === 'string') n.v = ssShiftF(n.v, r0 - clip.r0, c0 - clip.c0); sh.cells[a] = n;
      }));
      if (clip.cut) SSX.clip = null;
    });
    SSX.b = { r: Math.min(ssSh().nr - 1, r0 + clip.grid.length - 1), c: Math.min(ssSh().nc - 1, c0 + clip.grid[0].length - 1) }; ssSelPaint();
    return;
  }
  if (sys) {
    const rows = sys.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(l => l.split('\t'));
    ssDo(sh => {
      const needR = r0 + rows.length, needC = c0 + Math.max(...rows.map(x => x.length));
      if (needR > sh.nr) sh.nr = needR; if (needC > sh.nc) sh.nc = needC;
      rows.forEach((row, i) => row.forEach((v, j) => { const a = ssA(r0 + i, c0 + j); if (sh.cells[a]?.prot) return; if (v === '') { if (sh.cells[a]) sh.cells[a].v = ''; return; } const x = sh.cells[a] || (sh.cells[a] = { t: v.startsWith('=') ? 'calc' : 'text' }); x.v = v; }));
      ssClean(sh);
    });
  }
}
function ssInsert(axis, where) {
  const { r1, r2, c1, c2 } = ssRect(), n = axis === 'r' ? r2 - r1 + 1 : c2 - c1 + 1;
  const at = axis === 'r' ? (where === 'before' ? r1 : r2 + 1) : (where === 'before' ? c1 : c2 + 1);
  ssDo(() => ssShiftAxis(SSX.m, SSX.cur, axis, at, n));
  toast(`${n} ${axis === 'r' ? 'row' : 'column'}${n > 1 ? 's' : ''} inserted`, 'info');
}
function ssDelete(axis) {
  const { r1, r2, c1, c2 } = ssRect(), sh = ssSh(), n = axis === 'r' ? r2 - r1 + 1 : c2 - c1 + 1;
  if ((axis === 'r' ? sh.nr : sh.nc) - n < 1) return toast('A sheet needs at least one row and column', 'warn');
  ssDo(() => ssShiftAxis(SSX.m, SSX.cur, axis, axis === 'r' ? r1 : c1, -n));
  SSX.b = { ...SSX.a }; ssSel(Math.min(SSX.a.r, ssSh().nr - 1), Math.min(SSX.a.c, ssSh().nc - 1));
  toast(`${n} ${axis === 'r' ? 'row' : 'column'}${n > 1 ? 's' : ''} deleted · formulas updated`, 'info');
}
function ssRenameSheet(i) {
  const btn = $(`.ss-tab[data-i="${i}"]`, SSX.root); if (!btn) return;
  const old = SSX.m.sheets[i].name;
  btn.outerHTML = `<input class="ss-tabin" id="ssTabIn" value="${esc(old)}" aria-label="Sheet name" maxlength="40">`;
  const inp = $('#ssTabIn', SSX.root); inp.focus(); inp.select();
  let done = false;
  const fin = ok => {
    if (done) return; done = true;
    const nv = inp.value.trim();
    if (!ok || !nv || nv === old) { $('#ssTabs', SSX.root).innerHTML = ssTabsHTML(); return; }
    if (SSX.m.sheets.some((s, j) => j !== i && s.name.toLowerCase() === nv.toLowerCase())) { toast(`A sheet called “${esc(nv)}” already exists`, 'warn'); $('#ssTabs', SSX.root).innerHTML = ssTabsHTML(); return; }
    ssDo(() => {
      SSX.m.sheets[i].name = nv;
      SSX.m.sheets.forEach(s => Object.values(s.cells).forEach(cell => { if (typeof cell.v === 'string' && cell.v.startsWith('=')) cell.v = ssMapRefs(cell.v, (sh, a, b) => ({ a, b, sh })).replace(new RegExp(`(^|[^A-Za-z0-9_])(${old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|'${old.replace(/'/g, "''").replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}')!`, 'g'), (m, p) => p + ssQuote(nv) + '!'); }));
    }, { full: true });
    toast(`Sheet renamed to “${esc(nv)}” · references updated`, 'info');
  };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); fin(true); } if (e.key === 'Escape') { e.preventDefault(); fin(false); } });
  inp.addEventListener('blur', () => fin(true));
}
function ssSideHTML() {
  const sh = ssSh(), { r1, r2, c1, c2 } = ssRect(), cell = sh.cells[ssA(SSX.a.r, SSX.a.c)] || { t: 'text' }, rng = `${ssA(r1, c1)}${r1 !== r2 || c1 !== c2 ? ':' + ssA(r2, c2) : ''}`;
  const close = `<button class="ibtn" data-act="ssSidePick" data-v="" aria-label="Close panel">${ic('x', 'sm')}</button>`;
  if (SSX.side === 'cf') {
    return `<div class="ss-sh"><b>Conditional formatting</b>${close}</div>
    <div class="ss-sb">${sh.cf.length ? sh.cf.map((x, i) => `<div class="ss-cfr"><span class="ss-sw bg-${x.tone}"></span><div class="grow"><b class="small mono">${esc(x.rg)}</b><div class="tiny faint">${esc((SS_CF_OPS.find(o => o[0] === x.op) || [, x.op])[1])} ${['empty', 'filled'].includes(x.op) ? '' : `“${esc(x.val)}”`}</div></div><button class="ibtn" data-act="ssCfDel" data-i="${i}" aria-label="Remove rule">${ic('trash-2', 'sm')}</button></div>`).join('') : '<p class="faint small">No rules on this sheet.</p>'}
    <hr class="divider">
    <div class="field"><label>Apply to range</label><input class="input sm mono" id="ssCfRg" value="${rng}"></div>
    <div class="field"><label>Format cells if…</label><select class="select sm" id="ssCfOp">${SS_CF_OPS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
    <div class="field"><label>Value</label><input class="input sm" id="ssCfVal" placeholder="e.g. Discrepancy"></div>
    <div class="field"><label>Highlight</label><select class="select sm" id="ssCfTone">${SS_TONES.slice(1).map(([v, l]) => `<option value="${v}" ${v === 'red' ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <button class="btn sm primary" data-act="ssCfAdd">${ic('plus', 'sm')}Add rule</button></div>`;
  }
  const t = cell.t || 'text', srcOpts = typeof FT_SRC !== 'undefined' ? FT_SRC : [];
  return `<div class="ss-sh"><b>Cell <span class="mono">${rng}</span></b>${close}</div>
  <div class="ss-sb">
    <div class="field"><label for="ssp-t">Cell type</label><select class="select sm" id="ssp-t" data-ssp="t">${SS_TYPES.map(([v, l]) => `<option value="${v}" ${t === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${t === 'dropdown' ? `<div class="field"><label for="ssp-o">Dropdown options</label><textarea class="textarea sm" id="ssp-o" rows="5" data-ssp="opts" placeholder="One option per line">${esc((cell.opts || []).join('\n'))}</textarea></div>` : ''}
    ${t === 'status' ? `<p class="tiny faint">Options come from the template's verification status set (Settings tab).</p>` : ''}
    ${t === 'master' ? `<div class="field"><label for="ssp-src">Master data source</label><select class="select sm" id="ssp-src" data-ssp="src"><option value="">Choose…</option>${srcOpts.map(s => `<option value="${s.k}" ${cell.src === s.k ? 'selected' : ''} ${s.restricted ? 'disabled' : ''}>${esc(s.m)} · ${esc(s.l)}${s.restricted ? ' (restricted)' : ''}</option>`).join('')}</select><span class="hint">Fills from Square masters when the form is used. Preview shows dummy data.</span></div>` : ''}
    ${t === 'number' ? `<div class="row tight"><div class="field grow"><label for="ssp-min">Min</label><input class="input sm" id="ssp-min" type="number" data-ssp="min" value="${esc(cell.min ?? '')}"></div><div class="field grow"><label for="ssp-max">Max</label><input class="input sm" id="ssp-max" type="number" data-ssp="max" value="${esc(cell.max ?? '')}"></div></div>` : ''}
    ${['calc', 'protected'].includes(t) ? `<p class="tiny faint">Type a formula starting with “=” in the cell or the formula bar, e.g. <span class="mono">=DATEDIF(C2,D2,"M")</span>.</p>` : ''}
    <label class="check"><input type="checkbox" data-ssp="req" ${cell.req ? 'checked' : ''}> Required in the form</label>
    <label class="check"><input type="checkbox" data-ssp="prot" ${cell.prot ? 'checked' : ''}> Protected (not editable by users)</label>
    <div class="field"><label for="ssp-note">Help note</label><input class="input sm" id="ssp-note" data-ssp="note" value="${esc(cell.note || '')}" placeholder="Shown to the person filling it"></div>
    <hr class="divider">
    <div class="tiny faint">Sheet</div>
    <div class="row tight"><div class="field grow"><label for="ssp-nr">Rows</label><input class="input sm" id="ssp-nr" type="number" min="1" max="500" data-ssh="nr" value="${sh.nr}"></div><div class="field grow"><label for="ssp-nc">Columns</label><input class="input sm" id="ssp-nc" type="number" min="1" max="60" data-ssh="nc" value="${sh.nc}"></div></div>
    <p class="tiny faint">Frozen: ${sh.fr} row${sh.fr === 1 ? '' : 's'}, ${sh.fc} column${sh.fc === 1 ? '' : 's'}${sh.rep != null ? ` · repeating row ${sh.rep + 1}` : ''}${sh.hr.length || sh.hc.length ? ` · ${sh.hr.length + sh.hc.length} hidden <a href="#" data-act="ssShowAll">show</a>` : ''}</p>
  </div>`;
}
/* run-mode helpers (preview) */
function ssRunValidate() {
  let bad = 0;
  SSX.m.sheets.forEach((sh, si) => Object.entries(sh.cells).forEach(([a, cell]) => {
    delete cell._bad;
    const locked = cell.prot || ['label', 'calc', 'readonly', 'protected', 'master'].includes(cell.t || 'text');
    if (locked) return;
    const v = cell.v ?? '';
    if (cell.req && (v === '' || v === false)) { cell._bad = 'Required'; bad++; return; }
    if (cell.t === 'number' && v !== '') { const n = Number(v); if (isNaN(n) || (cell.min !== '' && cell.min != null && n < +cell.min) || (cell.max !== '' && cell.max != null && n > +cell.max)) { cell._bad = 'Out of range'; bad++; } }
  }));
  ssPaint(); return bad;
}

/* ---------- actions ---------- */
Object.assign(ACT, {
  ssUndo: () => ssUndo(), ssRedo: () => ssRedo(),
  ssStyle: el => { const k = el.dataset.k; const on = !(ssSh().cells[ssA(SSX.a.r, SSX.a.c)] || {})[k]; ssDo(() => ssEachSel(x => { x[k] = on; })); },
  ssAlign: el => ssDo(() => ssEachSel(x => { x.al = x.al === el.dataset.v ? '' : el.dataset.v; })),
  ssFillMenu: el => menu(el, [{ h: 'Fill colour' }, ...SS_TONES.map(([v, l]) => ({ l: `<span class="ss-sw bg-${v || 'none'}"></span>${l}`, act: 'ssFill', data: `data-v="${v}"` }))]),
  ssFill: el => { ssDo(() => ssEachSel(x => { x.bg = el.dataset.v; })); $$('.menu').forEach(m => m.remove()); },
  ssMerge: () => {
    const { r1, r2, c1, c2 } = ssRect(), sh = ssSh(), mg = ssMergeAt(sh, r1, c1);
    if (mg && ((r1 === r2 && c1 === c2) || (mg.a.r === r1 && mg.a.c === c1 && mg.b.r === r2 && mg.b.c === c2))) { ssDo(s => { s.merges = s.merges.filter(m => m !== mg.m); }); return toast('Cells unmerged', 'info'); }
    if (r1 === r2 && c1 === c2) return toast('Select two or more cells to merge', 'info');
    ssDo(s => {
      s.merges = s.merges.filter(m => { const [a, b] = m.split(':').map(ssP); return b.r < r1 || a.r > r2 || b.c < c1 || a.c > c2; });
      for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (r !== r1 || c !== c1) delete s.cells[ssA(r, c)];
      s.merges.push(`${ssA(r1, c1)}:${ssA(r2, c2)}`);
    });
    toast('Cells merged · the top-left value is kept', 'info');
  },
  ssFreezeMenu: el => { const { r2, c2 } = ssRect(), sh = ssSh(); menu(el, [{ h: 'Freeze rows' }, ...[0, 1, 2].map(n => ({ l: n ? `${n} row${n > 1 ? 's' : ''}` : 'No rows', act: 'ssFreeze', data: `data-k="fr" data-v="${n}"`, on: sh.fr === n })), { l: `Up to row ${r2 + 1}`, act: 'ssFreeze', data: `data-k="fr" data-v="${r2 + 1}"`, on: sh.fr === r2 + 1 && r2 > 1 }, '-', { h: 'Freeze columns' }, ...[0, 1, 2].map(n => ({ l: n ? `${n} column${n > 1 ? 's' : ''}` : 'No columns', act: 'ssFreeze', data: `data-k="fc" data-v="${n}"`, on: sh.fc === n })), { l: `Up to column ${ssCol(c2)}`, act: 'ssFreeze', data: `data-k="fc" data-v="${c2 + 1}"`, on: sh.fc === c2 + 1 && c2 > 1 }]); },
  ssFreeze: el => { ssDo(s => { s[el.dataset.k] = +el.dataset.v; }); $$('.menu').forEach(m => m.remove()); },
  ssFnMenu: el => menu(el, [{ h: 'Insert function' }, ...FX.HELP.map(([n, sig, d]) => ({ l: `<span class="mono">${sig}</span><small class="faint" style="margin-left:auto;padding-left:10px">${d}</small>`, act: 'ssFn', data: `data-v="${n}"` })), '-', { l: 'Cross-sheet: <span class="mono">=SUM(\'Sheet 2\'!B2:B9)</span>', act: 'ssFn', data: 'data-v="XS"' }]),
  ssFn: el => {
    $$('.menu').forEach(m => m.remove());
    const { r1, r2, c1, c2 } = ssRect(), multi = r1 !== r2 || c1 !== c2, n = el.dataset.v;
    if (n === 'XS') { const other = SSX.m.sheets.find((s, i) => i !== SSX.cur); return ssStartEdit(`=SUM(${ssQuote(other ? other.name : 'Sheet2')}!B2:B10)`); }
    if (multi) { const tgt = r2 + 1 < ssSh().nr ? { r: r2 + 1, c: c1 } : { r: r1, c: c2 + 1 }; ssSel(tgt.r, tgt.c); return ssStartEdit(`=${n}(${ssA(r1, c1)}:${ssA(r2, c2)})`); }
    ssStartEdit(`=${n}(`);
  },
  ssInsMenu: el => menu(el, [{ l: 'Insert row above', ic: 'arrow-up', act: 'ssIns', data: 'data-a="r" data-w="before"' }, { l: 'Insert row below', ic: 'arrow-down', act: 'ssIns', data: 'data-a="r" data-w="after"' }, { l: 'Insert column left', ic: 'chevron-left', act: 'ssIns', data: 'data-a="c" data-w="before"' }, { l: 'Insert column right', ic: 'chevron-right', act: 'ssIns', data: 'data-a="c" data-w="after"' }]),
  ssIns: el => { $$('.menu').forEach(m => m.remove()); ssInsert(el.dataset.a, el.dataset.w); },
  ssDelMenu: el => menu(el, [{ l: 'Delete selected rows', ic: 'trash-2', act: 'ssDel', data: 'data-a="r"', danger: true }, { l: 'Delete selected columns', ic: 'trash-2', act: 'ssDel', data: 'data-a="c"', danger: true }, '-', { l: 'Clear values', ic: 'x', act: 'ssClearV' }, { l: 'Clear formatting', ic: 'x', act: 'ssClearF' }]),
  ssDel: el => { $$('.menu').forEach(m => m.remove()); ssDelete(el.dataset.a); },
  ssClearV: () => { $$('.menu').forEach(m => m.remove()); ssDo(sh => { ssEachSel(x => { if (!x.prot) x.v = ''; }); ssClean(sh); }); },
  ssClearF: () => { $$('.menu').forEach(m => m.remove()); ssDo(sh => { ssEachSel(x => { delete x.b; delete x.i; delete x.al; delete x.bg; delete x.fmt; }); ssClean(sh); }); },
  ssProtect: () => { const on = !(ssSh().cells[ssA(SSX.a.r, SSX.a.c)] || {}).prot; ssDo(() => ssEachSel(x => { x.prot = on; })); toast(on ? 'Cells protected — users cannot change them' : 'Cells unprotected', 'info'); },
  ssRepeat: () => { const r = SSX.a.r; ssDo(sh => { sh.rep = sh.rep === r ? null : r; }); toast(ssSh().rep === r ? `Row ${r + 1} repeats — users can add rows like it` : 'Repeating row removed', 'info'); },
  ssHide: el => { $$('.menu').forEach(m => m.remove()); const { r1, r2, c1, c2 } = ssRect(); ssDo(sh => { if (el.dataset.a === 'r') { for (let r = r1; r <= r2; r++) if (!sh.hr.includes(r)) sh.hr.push(r); } else { for (let c = c1; c <= c2; c++) if (!sh.hc.includes(c)) sh.hc.push(c); } }); },
  ssShowAll: () => { $$('.menu').forEach(m => m.remove()); ssDo(sh => { sh.hr = []; sh.hc = []; }); },
  ssCut: () => { $$('.menu').forEach(m => m.remove()); ssCopy(true); }, ssCopyA: () => { $$('.menu').forEach(m => m.remove()); ssCopy(false); }, ssPasteA: () => { $$('.menu').forEach(m => m.remove()); ssPaste(); },
  ssSidePick: el => { SSX.side = el.dataset.v || null; ssRender(); },
  ssSelAll: () => { SSX.a = { r: 0, c: 0 }; SSX.b = { r: ssSh().nr - 1, c: ssSh().nc - 1 }; ssSelPaint(); },
  ssCfAdd: () => { const rg = $('#ssCfRg', SSX.root).value.trim().toUpperCase(), op = $('#ssCfOp', SSX.root).value, val = $('#ssCfVal', SSX.root).value, tone = $('#ssCfTone', SSX.root).value; const [a, b] = rg.split(':'); if (!ssP(a) || (b && !ssP(b))) return toast('Enter a range like F2:F20', 'warn'); ssDo(sh => sh.cf.push({ rg: b ? rg : `${a}:${a}`, op, val, tone }), { full: true }); },
  ssCfDel: el => ssDo(sh => sh.cf.splice(+el.dataset.i, 1), { full: true }),
  ssTab: el => {
    if (SSX.edit) return; const i = +el.dataset.i, now = Date.now(), dbl = SSX._tabClick && SSX._tabClick.i === i && now - SSX._tabClick.t < 450;
    SSX._tabClick = { i, t: now };
    if (dbl && SSX.mode !== 'run') { SSX._tabClick = null; return ssRenameSheet(i); }
    if (i === SSX.cur) return;
    SSX.cur = i; SSX.a = { r: 0, c: 0 }; SSX.b = { r: 0, c: 0 }; ssRender();
  },
  ssAddSheet: () => { let n = SSX.m.sheets.length + 1; while (SSX.m.sheets.some(s => s.name === 'Sheet' + n)) n++; ssDo(() => { SSX.m.sheets.push(ssNew('Sheet' + n)); }, { paint: false }); SSX.cur = SSX.m.sheets.length - 1; ssRender(); },
  ssTabRename: el => { $$('.menu').forEach(m => m.remove()); ssRenameSheet(+el.dataset.i); },
  ssTabDup: el => { $$('.menu').forEach(m => m.remove()); const i = +el.dataset.i, src = SSX.m.sheets[i]; let name = `Copy of ${src.name}`; let k = 2; while (SSX.m.sheets.some(s => s.name === name)) name = `Copy of ${src.name} ${k++}`; ssDo(() => { const c = JSON.parse(JSON.stringify(src)); c.id = ssUid('sh'); c.name = name; SSX.m.sheets.splice(i + 1, 0, c); }, { paint: false }); SSX.cur = i + 1; ssRender(); },
  ssTabDel: el => { $$('.menu').forEach(m => m.remove()); const i = +el.dataset.i; if (SSX.m.sheets.length < 2) return toast('A spreadsheet needs at least one sheet', 'warn'); const name = SSX.m.sheets[i].name; ssDo(() => { SSX.m.sheets.splice(i, 1); }, { paint: false }); SSX.cur = Math.max(0, Math.min(SSX.cur, SSX.m.sheets.length - 1)); ssRender(); toast(`Sheet “${esc(name)}” deleted · undo with Ctrl+Z`, 'info'); },
  ssTabMove: el => { $$('.menu').forEach(m => m.remove()); const i = +el.dataset.i, j = i + +el.dataset.d; if (j < 0 || j >= SSX.m.sheets.length) return; ssDo(() => { const [s] = SSX.m.sheets.splice(i, 1); SSX.m.sheets.splice(j, 0, s); }, { paint: false }); SSX.cur = j; ssRender(); },
  ssTabHide: () => {},
  ssRunRep: () => {
    const sh = ssSh(); if (sh.rep == null) return;
    let last = sh.rep; while (sh.cells[ssA(last + 1, 0)]?._rep) last++;
    const at = last + 1;
    ssShiftAxis(SSX.m, SSX.cur, 'r', at, 1, true);
    for (let c = 0; c < sh.nc; c++) { const src = sh.cells[ssA(sh.rep, c)]; if (!src) continue; const n = JSON.parse(JSON.stringify(src)); n._rep = true; if (typeof n.v === 'string' && n.v.startsWith('=')) n.v = ssShiftF(n.v, at - sh.rep, 0); else if (!n.prot && !['label', 'master'].includes(n.t)) n.v = ''; sh.cells[ssA(at, c)] = n; }
    SSX.on && SSX.on(); ssPaint();
  },
});
function ssCtxMenu(td, e) {
  e.preventDefault();
  const r = +td.dataset.r, c = +td.dataset.c, { r1, r2, c1, c2 } = ssRect();
  if (r < r1 || r > r2 || c < c1 || c > c2) ssSel(r, c);
  const fake = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY, width: 0, height: 0 }) };
  menu(fake, [{ l: 'Cut', ic: 'scissors', act: 'ssCut' }, { l: 'Copy', ic: 'copy', act: 'ssCopyA' }, { l: 'Paste', ic: 'clipboard-paste', act: 'ssPasteA' }, '-',
    { l: 'Insert row above', ic: 'arrow-up', act: 'ssIns', data: 'data-a="r" data-w="before"' }, { l: 'Insert row below', ic: 'arrow-down', act: 'ssIns', data: 'data-a="r" data-w="after"' },
    { l: 'Insert column left', ic: 'chevron-left', act: 'ssIns', data: 'data-a="c" data-w="before"' }, { l: 'Insert column right', ic: 'chevron-right', act: 'ssIns', data: 'data-a="c" data-w="after"' }, '-',
    { l: 'Delete rows', ic: 'trash-2', act: 'ssDel', data: 'data-a="r"', danger: true }, { l: 'Delete columns', ic: 'trash-2', act: 'ssDel', data: 'data-a="c"', danger: true }, '-',
    { l: 'Merge / unmerge', ic: 'merge', act: 'ssMerge' }, { l: 'Hide rows', ic: 'eye-off', act: 'ssHide', data: 'data-a="r"' }, { l: 'Hide columns', ic: 'eye-off', act: 'ssHide', data: 'data-a="c"' }, { l: 'Show hidden rows & columns', ic: 'eye', act: 'ssShowAll' }, '-',
    { l: 'Protect / unprotect', ic: 'lock', act: 'ssProtect' }, { l: 'Cell properties & validation', ic: 'sliders-horizontal', act: 'ssSidePick', data: 'data-v="cell"' }, { l: 'Conditional formatting', ic: 'palette', act: 'ssSidePick', data: 'data-v="cf"' }, { l: 'Clear values', ic: 'x', act: 'ssClearV' }]);
}
function ssBind(root) {
  root.addEventListener('mousedown', e => {
    const rz = e.target.closest('.ss-rz,.ss-rzr');
    if (rz && SSX.mode !== 'run') {
      e.preventDefault();
      const isC = rz.classList.contains('ss-rz'), idx = +(isC ? rz.dataset.rzc : rz.dataset.rzr), sh = ssSh(), x0 = e.clientX, y0 = e.clientY, w0 = isC ? (sh.colW[idx] || 112) : (sh.rowH[idx] || 30);
      const col = isC ? $(`col[data-col="${idx}"]`, root) : null, tr = !isC ? rz.closest('tr') : null, tbl = $('.ss-grid', root), tw = tbl.offsetWidth;
      let nv = w0;
      const mv = ev => { nv = Math.max(isC ? 40 : 22, w0 + (isC ? ev.clientX - x0 : ev.clientY - y0)); if (col) { col.style.width = nv + 'px'; tbl.style.width = tw + nv - w0 + 'px'; } if (tr) tr.style.height = nv + 'px'; };
      const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); if (nv !== w0) ssDo(s => { (isC ? s.colW : s.rowH)[idx] = Math.round(nv); }); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
      return;
    }
    const td = e.target.closest('.ss-grid td[data-r]');
    if (td) {
      if (e.button === 2) return;
      if (SSX.mode === 'run' && e.target.closest('input,select')) { SSX.a = SSX.b = { r: +td.dataset.r, c: +td.dataset.c }; ssSelPaint(); return; }
      if (e.target.classList.contains('ss-ed')) return;
      e.preventDefault();
      ssSel(+td.dataset.r, +td.dataset.c, e.shiftKey);
      SSX.drag = true; $('.ss', root).focus({ preventScroll: true });
      const up = () => { SSX.drag = false; document.removeEventListener('mouseup', up); }; document.addEventListener('mouseup', up);
      return;
    }
    const ch = e.target.closest('th[data-ch]'), rh = e.target.closest('th[data-rh]'), sh = ssSh();
    if (ch) { e.preventDefault(); const c = +ch.dataset.ch; if (e.shiftKey) SSX.b = { r: sh.nr - 1, c }; else { SSX.a = { r: 0, c }; SSX.b = { r: sh.nr - 1, c }; } ssSelPaint(); $('.ss', root).focus({ preventScroll: true }); }
    if (rh) { e.preventDefault(); const r = +rh.dataset.rh; if (e.shiftKey) SSX.b = { r, c: sh.nc - 1 }; else { SSX.a = { r, c: 0 }; SSX.b = { r, c: sh.nc - 1 }; } ssSelPaint(); $('.ss', root).focus({ preventScroll: true }); }
  });
  root.addEventListener('mouseover', e => { if (!SSX.drag) return; const td = e.target.closest('.ss-grid td[data-r]'); if (td) { SSX.b = { r: +td.dataset.r, c: +td.dataset.c }; ssSelPaint(); } });
  root.addEventListener('dblclick', e => {
    if (SSX.mode === 'run') return;
    if (e.target.closest('.ss-tab,.ss-tabin')) return;
    const td = e.target.closest('.ss-grid td[data-r]'); if (td) { ssSel(+td.dataset.r, +td.dataset.c); ssStartEdit(); }
  });
  root.addEventListener('contextmenu', e => {
    if (SSX.mode === 'run') return;
    const tab = e.target.closest('.ss-tab[data-i]');
    if (tab) { e.preventDefault(); const i = tab.dataset.i; menu(tab, [{ l: 'Rename', ic: 'pencil', act: 'ssTabRename', data: `data-i="${i}"` }, { l: 'Duplicate', ic: 'copy', act: 'ssTabDup', data: `data-i="${i}"` }, { l: 'Move left', ic: 'chevron-left', act: 'ssTabMove', data: `data-i="${i}" data-d="-1"` }, { l: 'Move right', ic: 'chevron-right', act: 'ssTabMove', data: `data-i="${i}" data-d="1"` }, '-', { l: 'Delete sheet', ic: 'trash-2', act: 'ssTabDel', data: `data-i="${i}"`, danger: true }]); return; }
    const td = e.target.closest('.ss-grid td[data-r]'); if (td) ssCtxMenu(td, e);
  });
  root.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.target.classList.contains('ss-ed')) e.stopPropagation();
    const t = e.target;
    if (t.classList.contains('ss-ed')) {
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); const v = t.value, { r, c } = SSX.edit || SSX.a; SSX.edit = null; ssSetCell(r, c, v); e.key === 'Enter' ? ssMove(e.shiftKey ? -1 : 1, 0) : ssMove(0, e.shiftKey ? -1 : 1); $('.ss', root).focus({ preventScroll: true }); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); SSX.edit = null; ssPaint(); $('.ss', root).focus({ preventScroll: true }); }
      return;
    }
    if (t.id === 'ssFx') {
      if (e.key === 'Enter') { e.preventDefault(); ssSetCell(SSX.a.r, SSX.a.c, t.value); $('.ss', root).focus({ preventScroll: true }); }
      if (e.key === 'Escape') { e.preventDefault(); t.blur(); ssSelPaint(); }
      return;
    }
    if (/INPUT|SELECT|TEXTAREA/.test(t.tagName)) { if (SSX.mode === 'run' && t.dataset.ssrun && (e.key === 'Enter')) { t.blur(); } return; }
    if (!t.classList.contains('ss')) return;
    const ctrl = e.ctrlKey || e.metaKey, k = e.key, kl = k.toLowerCase();
    if (ctrl && kl === 'z') { e.preventDefault(); if (SSX.mode !== 'run') e.shiftKey ? ssRedo() : ssUndo(); return; }
    if (ctrl && kl === 'y') { e.preventDefault(); if (SSX.mode !== 'run') ssRedo(); return; }
    if (ctrl && kl === 'c') { e.preventDefault(); ssCopy(false); return; }
    if (ctrl && kl === 'x') { e.preventDefault(); if (SSX.mode !== 'run') ssCopy(true); return; }
    if (ctrl && kl === 'v') { e.preventDefault(); ssPaste(); return; }
    if (ctrl && kl === 'a') { e.preventDefault(); ACT.ssSelAll(); return; }
    if (ctrl && (kl === 'b' || kl === 'i') && SSX.mode !== 'run') { e.preventDefault(); ACT.ssStyle({ dataset: { k: kl } }); return; }
    const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
    if (mv) { e.preventDefault(); ssMove(mv[0], mv[1], e.shiftKey); return; }
    if (k === 'Tab') { e.preventDefault(); ssMove(0, e.shiftKey ? -1 : 1); return; }
    if (SSX.mode === 'run') { if (k === 'Enter') { const i = $(`.ss-grid td[data-r="${SSX.a.r}"][data-c="${SSX.a.c}"] input,.ss-grid td[data-r="${SSX.a.r}"][data-c="${SSX.a.c}"] select`, root); i && i.focus(); e.preventDefault(); } return; }
    if (k === 'Enter' || k === 'F2') { e.preventDefault(); ssStartEdit(); return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); ACT.ssClearV(); return; }
    if (k === 'Escape') { $$('.menu').forEach(m => m.remove()); return; }
    if (k.length === 1 && !ctrl && !e.altKey) { e.preventDefault(); ssStartEdit(k); }
  });
  root.addEventListener('focusin', e => { if (e.target.id === 'ssFx') { const cell = ssSh().cells[ssA(SSX.a.r, SSX.a.c)]; if (cell?.prot || cell?.t === 'master') e.target.readOnly = true; } });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.ssrun) {
      const [r, c] = t.dataset.ssrun.split(':').map(Number), sh = ssSh(), cell = sh.cells[ssA(r, c)]; if (!cell) return;
      cell.v = t.type === 'checkbox' ? t.checked : t.value; delete cell._bad;
      SSX.on && SSX.on(); const id = t.id; ssPaint(); const n = document.getElementById(id); if (n && t.type !== 'checkbox' && t.tagName !== 'SELECT') { /* keep flow natural: focus next */ }
      return;
    }
    if (t.dataset.ssp) {
      const k = t.dataset.ssp, v = t.type === 'checkbox' ? t.checked : t.value;
      ssDo(sh => ssEachSel(x => { if (k === 'opts') x.opts = String(v).split('\n').map(s => s.trim()).filter(Boolean); else if (k === 't') { x.t = v; if (['calc', 'protected'].includes(v)) x.prot = v === 'protected' ? true : x.prot; if (v === 'checkbox' && (x.v === '' || x.v == null)) x.v = false; if (v === 'dropdown' && !x.opts) x.opts = ['Option 1', 'Option 2']; } else x[k] = v; }), { paint: true });
      if (k === 't') { const side = $('#ssSide', SSX.root); if (side) side.innerHTML = ssSideHTML(); }
      return;
    }
    if (t.dataset.ssh) { const k = t.dataset.ssh, n = Math.max(1, Math.min(k === 'nr' ? 500 : 60, Math.round(+t.value || 1))); ssDo(sh => { sh[k] = n; }); }
  });
  /* sheet tab drag-reorder */
  let dragTab = null;
  root.addEventListener('dragstart', e => { const tab = e.target.closest('[data-sstab]'); if (!tab) return; dragTab = +tab.dataset.sstab; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'sheet'); } catch (x) { } e.stopPropagation(); });
  root.addEventListener('dragover', e => { if (dragTab == null) return; const tab = e.target.closest('[data-sstab]'); if (tab) { e.preventDefault(); e.stopPropagation(); } });
  root.addEventListener('drop', e => { if (dragTab == null) return; const tab = e.target.closest('[data-sstab]'); e.preventDefault(); e.stopPropagation(); const from = dragTab; dragTab = null; if (!tab) return; const to = +tab.dataset.sstab; if (to === from) return; ssDo(() => { const [s] = SSX.m.sheets.splice(from, 1); SSX.m.sheets.splice(to, 0, s); }, { paint: false }); SSX.cur = to; ssRender(); });
  root.addEventListener('dragend', () => { dragTab = null; });
}
ACT.ssFmtSel = el => ssDo(() => ssEachSel(x => { x.fmt = el.value; }));
ACT.ssTypeSel = el => { ssDo(() => ssEachSel(x => { x.t = el.value; if (el.value === 'protected') x.prot = true; if (el.value === 'checkbox' && (x.v === '' || x.v == null)) x.v = false; if (el.value === 'dropdown' && !x.opts) x.opts = ['Option 1', 'Option 2']; })); };
