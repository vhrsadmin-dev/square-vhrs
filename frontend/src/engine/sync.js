/*
 * Saving to MySQL.
 *
 * SQ_STORE replaces the browser storage the HTML version used (same getItem / setItem / removeItem API).
 * It is preloaded from the server at start-up, so reads stay synchronous, and every write is queued.
 * Record lists are compared with their last saved snapshot (records.js). Both go to POST /api/sync
 * shortly after each interaction, on a timer, and when the tab is hidden or closed.
 */
import { api } from '../api.js';
import { diff } from './records.js';

const LOCAL_CACHE = new Set(['square-ui']);     // also kept in this browser so the loading screen can match the theme
const DEBOUNCE = 500, POLL = 4000, BACKOFF = [2000, 5000, 10000, 30000];

const data = new Map();
const kvSet = new Map(), kvDel = new Set();
const listeners = new Set();
let status = { state: 'saved', at: null, error: null };
let timer = 0, inflight = null, again = false, fails = 0, started = false, scheduled = false;
let hooks = { onProvisioned: () => {}, onSessionEnded: () => {} };

const emit = s => { status = { ...status, ...s }; listeners.forEach(f => f(status)); };
export const onStatus = f => { listeners.add(f); f(status); return () => listeners.delete(f); };

export const store = {
  getItem: k => (data.has(String(k)) ? data.get(String(k)) : null),
  setItem(k, v) {
    k = String(k); v = String(v);
    if (data.get(k) === v) return;
    data.set(k, v); kvSet.set(k, v); kvDel.delete(k);
    if (LOCAL_CACHE.has(k)) try { localStorage.setItem(k, v); } catch { /* cache only */ }
    schedule();
  },
  removeItem(k) {
    k = String(k);
    if (!data.has(k)) return;
    data.delete(k); kvSet.delete(k); kvDel.add(k);
    schedule();
  },
  key: i => [...data.keys()][i] ?? null,
  get length() { return data.size; },
  clear() { [...data.keys()].forEach(k => store.removeItem(k)); },
};

export function preload(kv) {
  data.clear();
  for (const [k, v] of Object.entries(kv || {})) data.set(k, v);
}

export function schedule(ms = DEBOUNCE) {
  if (!started) return;
  clearTimeout(timer); scheduled = true;
  timer = setTimeout(() => flush(), ms);
}

export async function flush({ keepalive = false } = {}) {
  if (inflight) { again = true; return inflight; }
  scheduled = false; clearTimeout(timer);
  let changes;
  try { changes = diff(); } catch (e) { console.error('[sync] could not read changes', e); return; }
  const set = Object.fromEntries(kvSet), del = [...kvDel];
  if (!changes.records.length && !changes.docs.length && !del.length && !Object.keys(set).length) return;
  kvSet.clear(); kvDel.clear();
  emit({ state: 'saving', error: null });
  const body = { kv: { set, del }, records: changes.records, docs: changes.docs };
  inflight = (async () => {
    try {
      const res = await api('/sync', { method: 'POST', body, keepalive: keepalive && JSON.stringify(body).length < 60000 });
      changes.commit();
      fails = 0;
      emit({ state: 'saved', at: new Date(), error: null });
      if (res.provisioned?.length) hooks.onProvisioned(res.provisioned);
      const lost = (res.skipped || []).filter(x => /^(FORM_DATA|CANDS)\//.test(x));
      if (lost.length) window.toast?.('Not saved: this candidate is not with you any more. Reload the page to see the current state.', 'bad');
      if (res.skipped?.length) console.warn('[sync] not saved — your role cannot change:', res.skipped.join(', '));
    } catch (e) {
      /* put the settings back unless they were changed again meanwhile; records are re-compared next time */
      for (const [k, v] of Object.entries(set)) if (!kvSet.has(k) && !kvDel.has(k)) kvSet.set(k, v);
      for (const k of del) if (!kvSet.has(k)) kvDel.add(k);
      if (e.status === 401) { emit({ state: 'error', error: 'Your session has ended. Sign in again to keep saving.' }); hooks.onSessionEnded(); return; }
      const wait = BACKOFF[Math.min(fails++, BACKOFF.length - 1)];
      emit({ state: 'error', error: e.status ? e.message : 'Offline — changes are kept and will be saved when the connection is back.' });
      schedule(wait);
    } finally {
      inflight = null;
      if (again) { again = false; schedule(50); }
    }
  })();
  return inflight;
}

export const hasPending = () => scheduled || kvSet.size > 0 || kvDel.size > 0 || status.state === 'saving' || status.state === 'error';

/** start watching for changes after the first paint */
export function start(h) {
  hooks = { ...hooks, ...h };
  started = true;
  const later = () => setTimeout(() => schedule(), 0);   // after the screen's own handlers have run
  ['click', 'change', 'input', 'keyup', 'drop', 'submit', 'pointerup'].forEach(ev => document.addEventListener(ev, later, true));
  window.addEventListener('sq:route', later);
  setInterval(() => { if (!inflight && document.visibilityState === 'visible') flush(); }, POLL);
  const urgent = () => flush({ keepalive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') urgent(); });
  window.addEventListener('pagehide', urgent);
  window.addEventListener('beforeunload', e => { if (!hasPending()) return; urgent(); if (status.state === 'error') { e.preventDefault(); e.returnValue = ''; } });
}
