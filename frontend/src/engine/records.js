/*
 * Record collections (candidates, batches, staff, clients …) ⇄ MySQL.
 *
 * The ported screens change their data lists in place (CANDS, BATCHES …). This module
 *   - hydrates those lists from MySQL at start-up, keeping object identity so every
 *     reference the screens already hold stays valid;
 *   - finds what changed since the last save by comparing a serialised snapshot of each
 *     record, and produces the upserts / deletions to send to the server.
 *
 * Serialisation keeps what JSON alone would lose:
 *   Date → {$d: iso}     reference to a record of another list → {$ref: list, k: key}
 *   Set  → {$set: [...]} Map → {$map: [[k, v] …]}
 */

const reg = { keyed: {}, docs: {} };      // name → { arr, key } | name → value
const snap = { keyed: {}, docs: {} };     // name → Map(key → { s, p }) | name → string

export function attach({ keyed = {}, docs = {} }) {
  for (const [name, [arr, key]] of Object.entries(keyed)) reg.keyed[name] = { arr, key };
  for (const [name, val] of Object.entries(docs)) reg.docs[name] = val;
}

const isNode = v => typeof Node !== 'undefined' && v instanceof Node;

function idMap() {
  const m = new Map();
  for (const [c, { arr, key }] of Object.entries(reg.keyed)) arr.forEach(o => { if (o && typeof o === 'object' && o[key] != null) m.set(o, { c, k: String(o[key]) }); });
  return m;
}

function encode(v, root, ids, seen) {
  if (v === null) return null;
  const t = typeof v;
  if (t === 'function' || t === 'undefined' || t === 'symbol') return undefined;
  if (t === 'number') return Number.isFinite(v) ? v : null;
  if (t === 'bigint') return Number(v);
  if (t !== 'object') return v;
  if (v instanceof Date) return { $d: Number.isNaN(+v) ? null : v.toISOString() };
  if (v !== root && ids.has(v)) { const r = ids.get(v); return { $ref: r.c, k: r.k }; }
  if (isNode(v) || v === window) return undefined;
  if (seen.has(v)) return null;           // cycle
  seen.add(v);
  let out;
  if (Array.isArray(v)) out = v.map(x => { const e = encode(x, root, ids, seen); return e === undefined ? null : e; });
  else if (v instanceof Set) out = { $set: [...v].map(x => encode(x, root, ids, seen) ?? null) };
  else if (v instanceof Map) out = { $map: [...v].map(([a, b]) => [encode(a, root, ids, seen) ?? null, encode(b, root, ids, seen) ?? null]) };
  else {
    out = {};
    for (const k of Object.keys(v)) { const e = encode(v[k], root, ids, seen); if (e !== undefined) out[k] = e; }
  }
  seen.delete(v);
  return out;
}

function decode(v, resolve) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(x => decode(x, resolve));
  const ks = Object.keys(v);
  if (ks.length === 1 && ks[0] === '$d') return v.$d === null ? new Date(NaN) : new Date(v.$d);
  if (ks.length === 1 && ks[0] === '$set') return new Set(v.$set.map(x => decode(x, resolve)));
  if (ks.length === 1 && ks[0] === '$map') return new Map(v.$map.map(([a, b]) => [decode(a, resolve), decode(b, resolve)]));
  if (ks.length === 2 && '$ref' in v && 'k' in v) return resolve(v.$ref, v.k) ?? null;
  const o = {};
  for (const k of ks) o[k] = decode(v[k], resolve);
  return o;
}

const replaceContents = (target, src) => {
  for (const k of Object.keys(target)) delete target[k];
  Object.assign(target, src);
};

/** overlay the saved records on the lists the screens built at load time */
export function hydrate({ records = {}, docs = {} }) {
  const targets = {};
  /* pass 1 · find or create the object for every saved record (so references can point to it) */
  for (const [c, rows] of Object.entries(records)) {
    const r = reg.keyed[c];
    if (!r || !rows.length) continue;
    const byKey = new Map(r.arr.map(o => [String(o?.[r.key]), o]));
    const t = targets[c] = { map: new Map(), gone: new Set(), pos: new Map() };
    for (const row of rows) {
      if (row.del) { t.gone.add(row.k); continue; }
      let o = byKey.get(row.k);
      if (!o) { o = {}; r.arr.push(o); byKey.set(row.k, o); }
      t.map.set(row.k, o); t.pos.set(row.k, row.p);
    }
  }
  const resolve = (c, k) => targets[c]?.map.get(k) ?? reg.keyed[c]?.arr.find(o => String(o?.[reg.keyed[c].key]) === k);
  /* pass 2 · fill them in, drop deleted ones, restore the saved order */
  for (const [c, rows] of Object.entries(records)) {
    const r = reg.keyed[c], t = targets[c];
    if (!r || !t) continue;
    for (const row of rows) if (!row.del) replaceContents(t.map.get(row.k), decode(row.d, resolve));
    const kept = r.arr.filter(o => !t.gone.has(String(o?.[r.key])));
    const order = kept.map((o, i) => ({ o, p: t.pos.has(String(o[r.key])) ? t.pos.get(String(o[r.key])) : i - 0.5 }));
    order.sort((a, b) => a.p - b.p);
    r.arr.splice(0, r.arr.length, ...order.map(x => x.o));
  }
  for (const [c, d] of Object.entries(docs)) {
    const target = reg.docs[c];
    if (target === undefined || d === null || d === undefined) continue;
    const val = decode(d, resolve);
    if (Array.isArray(target) && Array.isArray(val)) target.splice(0, target.length, ...val);
    else if (target && typeof target === 'object' && !Array.isArray(target) && val && typeof val === 'object') replaceContents(target, val);
  }
}

/* shared by several people at once: send only what this browser changed (the server merges it) */
const MAPS = new Set(['FORM_DATA', 'CLIENT_CHECKS']), LOGS = new Set(['AUDIT', 'NOTIFS']);
function docChange(c, d, was) {
  if (MAPS.has(c) && d && typeof d === 'object' && !Array.isArray(d)) {
    const old = was ? JSON.parse(was) || {} : {}, set = {};
    for (const [k, v] of Object.entries(d)) if (JSON.stringify(v) !== JSON.stringify(old[k])) set[k] = v;
    return { c, patch: { set, del: Object.keys(old).filter(k => !(k in d)) } };
  }
  if (LOGS.has(c) && Array.isArray(d)) {
    const old = was ? JSON.parse(was) || [] : [], n = d.length - old.length;
    if (n >= 0 && JSON.stringify(d.slice(n)) === JSON.stringify(old)) return { c, top: d.slice(0, n) };
  }
  return { c, d };
}

/** newer copies from the server (another person's change): [{ k, p, d }]. A record with unsaved changes here is left alone. */
export function merge(c, rows) {
  const r = reg.keyed[c]; if (!r) return 0;
  const ids = idMap(), S = snap.keyed[c] || (snap.keyed[c] = new Map()); let n = 0;
  const resolve = (cc, k) => reg.keyed[cc]?.arr.find(o => String(o?.[reg.keyed[cc].key]) === k);
  for (const row of rows) {
    let o = r.arr.find(x => String(x?.[r.key]) === row.k); const was = S.get(row.k);
    if (o && was && JSON.stringify(encode(o, o, ids, new WeakSet())) !== was.s) continue;
    if (!o) { o = {}; r.arr.push(o); }
    replaceContents(o, decode(row.d, resolve)); ids.set(o, { c, k: row.k });
    S.set(row.k, { s: JSON.stringify(encode(o, o, ids, new WeakSet())), p: r.arr.indexOf(o) }); n++;
  }
  return n;
}
/** newer entries of a shared map (check forms): only keys without unsaved changes here */
export function mergeMap(c, entries) {
  const target = reg.docs[c]; if (!target) return;
  const old = snap.docs[c] ? JSON.parse(snap.docs[c]) || {} : {};
  for (const [k, v] of Object.entries(entries)) { if (JSON.stringify(target[k]) !== JSON.stringify(old[k])) continue; target[k] = v; old[k] = v; }
  const cur = Object.fromEntries(Object.keys(target).filter(k => k in old).map(k => [k, old[k]])); snap.docs[c] = JSON.stringify({ ...old, ...cur });
}

/** what changed since the last confirmed save */
export function diff() {
  const ids = idMap();
  const records = [], docs = [], next = { keyed: {}, docs: {} };
  for (const [c, { arr, key }] of Object.entries(reg.keyed)) {
    const prev = snap.keyed[c] || new Map(), cur = new Map();
    arr.forEach((o, p) => {
      if (!o || typeof o !== 'object' || o[key] == null || o[key] === '') return;
      const k = String(o[key]);
      const d = encode(o, o, ids, new WeakSet()), s = JSON.stringify(d);
      cur.set(k, { s, p });
      const was = prev.get(k);
      if (!was || was.s !== s) records.push({ c, k, p, d });
      else if (was.p !== p) records.push({ c, k, p });          // moved in the list only: never send an old copy of the record
    });
    for (const k of prev.keys()) if (!cur.has(k)) records.push({ c, k, del: 1 });
    next.keyed[c] = cur;
  }
  for (const [c, val] of Object.entries(reg.docs)) {
    const d = encode(val, val, ids, new WeakSet()), s = JSON.stringify(d);
    next.docs[c] = s;
    if (snap.docs[c] !== s) docs.push(docChange(c, d, snap.docs[c]));
  }
  return { records, docs, commit: () => { Object.assign(snap.keyed, next.keyed); Object.assign(snap.docs, next.docs); } };
}

/** take the current state as saved (after hydrating from the server) */
export const baseline = () => diff().commit();
