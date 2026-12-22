/*
 * Starts the ported Square screens inside the React app:
 *   1. GET /api/bootstrap — the signed-in user, settings and every saved record
 *   2. window.SQ_STORE / window.SQ_BRIDGE for the ported code (see tools/bridge.js)
 *   3. load the ported scripts in their original order (classic scripts: they share one global scope)
 *   4. overlay the saved records, take the save baseline, paint the first page, start auto-saving
 * Runs once per page load; signing out reloads the page.
 */
import Chart from 'chart.js/auto';
import { api } from '../api.js';
import { attach, hydrate, baseline, merge, mergeMap } from './records.js';
import { store, preload, start, flush } from './sync.js';
import { REACT_VIEWS, mountViews } from '../views/index.jsx';
import { API_URL } from '../api.js';
import DOMPurify from 'dompurify';

let booted = null;

const loadScript = src => new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = src; s.async = false;
  s.onload = resolve;
  s.onerror = () => reject(new Error(`Could not load ${src}`));
  document.body.appendChild(s);
});

/** ui: { signOut, changePassword, provisioned(list), sessionEnded, navigate(path, opts) } supplied by AppHost */
export function bootEngine(ui) {
  if (booted) return booted;
  booted = (async () => {
    const boot = await api('/bootstrap');
    preload(boot.kv);
    window.SQ_STORE = store;
    window.Chart = Chart;

    const scriptErrors = [];
    const onErr = e => { if (e.filename && e.filename.includes('/legacy/js/')) scriptErrors.push(`${e.filename.split('/').pop()}: ${e.message}`); };
    window.addEventListener('error', onErr);

    window.SQ_BRIDGE = {
      user: boot.user,
      navigate: (path, opts) => ui.navigate(path, opts),
      access: boot.access || null,                          // roles & permissions of the signed-in person (v2-rbac.js)
      reloadAccess: async () => { window.SQ_BRIDGE.access = await api('/rbac/me'); return window.SQ_BRIDGE.access; },   // React Router: the screens change the address through it
      attach,
      reactViews: Object.keys(REACT_VIEWS),
      mountViews: () => mountViews(window.SQ_BRIDGE.legacy),
      signOut: async () => { await flush().catch(() => {}); ui.signOut(); },
      changePassword: () => ui.changePassword(),
      resetPassword: async staffId => { const r = await api('/accounts/reset-password', { method: 'POST', body: { staffId } }); ui.tempPasswords([r], 'Password reset'); return r; },
      saveNow: () => flush(),
      merge, mergeMap,                                  // newer records from the server into the lists (workflow, Client Master)
      showTempPasswords: (list, title) => ui.tempPasswords(list, title),
      api: (path, opts) => api(path, opts),            // for ported screens that call the server directly
      apiUrl: path => `${API_URL}/api${path}`,
      sanitize: html => DOMPurify.sanitize(String(html || ''), { USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'form', 'input', 'button'], FORBID_ATTR: ['style'] }),
      /* email bodies: shown only inside a sandboxed frame (no scripts). Keeps the email's own layout (style)
         but drops forms, remote style resources and anything that could run code. */
      sanitizeMail: html => DOMPurify.sanitize(String(html || ''), { USE_PROFILES: { html: true }, ADD_TAGS: ['style'], FORCE_BODY: true, FORBID_TAGS: ['form', 'input', 'button', 'textarea', 'select', 'link', 'meta', 'base', 'iframe', 'object', 'embed'] })
        .replace(/url\(\s*(['"]?)(?!data:)[^)]*\1\s*\)/gi, 'none').replace(/@import[^;]+;/gi, '').replace(/position\s*:\s*fixed/gi, 'position:static'),
      ocr: (file, progress) => import('./ocr.js').then(m => m.recognize(file, progress)),
      /* Excel (.xlsx) → rows of the first sheet: [[cell, …], …]. Loaded only when used. */
      readXlsx: file => import('read-excel-file/browser').then(m => m.readSheet(file)),
    };

    const manifest = await fetch('/legacy/manifest.json', { cache: 'no-cache' }).then(r => r.json());
    for (const f of manifest.files) await loadScript(`/legacy/js/${f}?v=${manifest.version}`);
    window.removeEventListener('error', onErr);
    if (typeof window.render !== 'function') throw new Error(`The Square screens did not load. ${scriptErrors.join(' · ')}`);
    if (scriptErrors.length) console.error('[square] script errors during start-up:', scriptErrors);

    hydrate(boot);
    if (boot.seeded) baseline();          // empty database: leave the baseline empty so the first save imports everything

    window.applyTheme();
    window.render();
    window.sqReady?.();
    start({ onProvisioned: ui.provisioned, onSessionEnded: ui.sessionEnded });
    if (!boot.seeded) flush();
    return boot;
  })();
  return booted;
}
