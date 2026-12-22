#!/usr/bin/env node
/*
 * Ports the original Square HTML project (frontend/legacy-source/) into the React app.
 *
 *   npm run port   (or: node tools/port-legacy.mjs [path/to/legacy-source])
 *
 * What it does
 *   1. Copies css/ and Asset/ to public/ (same relative paths, so every url() keeps working).
 *   2. Extracts the big inline <script> of index.html into public/legacy/js/core.js.
 *   3. Copies the module scripts (forms, customers, invite, newcase, notify …) next to it.
 *   4. Applies the integration patches below — every patch must match exactly, or the port stops,
 *      so a change in the prototype can never be ported silently half-patched.
 *   5. Writes public/legacy/manifest.json with the load order.
 *
 * Patches
 *   - browser storage → MySQL:  every `localStorage` reference becomes `SQ_STORE`, a drop-in
 *     store that is preloaded from MySQL and writes back through the API (src/engine/store.js).
 *   - the signed-in account decides the role (S.role) instead of the hard-coded Super Admin.
 *   - "Sign out" signs out of the server session; a "Change password" item is added.
 *   - the old demo login page (#login) hands over to the React login page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.resolve(process.argv[2] || path.join(ROOT, 'legacy-source'));
const PUB = path.join(ROOT, 'public');
const OUT_JS = path.join(PUB, 'legacy', 'js');

const die = m => { console.error(`port-legacy: ${m}`); process.exit(1); };
if (!fs.existsSync(path.join(SRC, 'index.html'))) die(`no index.html in ${SRC}`);

const rm = p => fs.rmSync(p, { recursive: true, force: true });
const copyDir = (a, b) => fs.cpSync(a, b, { recursive: true });

/* ---------- 1 · static files ---------- */
fs.mkdirSync(PUB, { recursive: true });
rm(path.join(PUB, 'css')); rm(path.join(PUB, 'Asset')); rm(path.join(PUB, 'legacy'));
copyDir(path.join(SRC, 'css'), path.join(PUB, 'css'));
copyDir(path.join(SRC, 'Asset'), path.join(PUB, 'Asset'));
/* Apache: page addresses (/dashboard …) → index.html. Copied so the built site (dist/) carries it. */
{ const ht = path.join(ROOT, 'deploy', '.htaccess'); if (fs.existsSync(ht)) fs.copyFileSync(ht, path.join(PUB, '.htaccess')); }
fs.mkdirSync(OUT_JS, { recursive: true });

/* ---------- 2 · scripts, in the order index.html loads them ---------- */
const html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
const order = [];          // { file, code }
const tagRe = /<script(?:\s+src="([^"]+)")?\s*>([\s\S]*?)<\/script>/g;
let m, inlineN = 0;
while ((m = tagRe.exec(html))) {
  const [, src, body] = m;
  if (src) {
    const rel = src.split('?')[0];
    if (/vendor\/chart/.test(rel)) continue;                 // Chart.js comes from npm (src/engine/boot.js)
    order.push({ file: path.basename(rel), code: fs.readFileSync(path.join(SRC, rel), 'utf8') });
  } else {
    inlineN++;
    if (/window\.sqReady\s*=/.test(body)) continue;           // the loader lives in frontend/index.html
    if (/^\s*applyTheme\(\);\s*render\(\);\s*sqReady\(\);\s*$/.test(body)) continue;   // first paint is started by React after the data is loaded
    if (body.length < 10000) die(`unexpected inline script #${inlineN} (${body.length} chars)`);
    order.push({ file: 'core.js', code: body });
  }
}
if (!order.some(x => x.file === 'core.js')) die('core inline script not found');

/* ---------- 3 · patches ---------- */
const once = (code, file, find, repl, label) => {
  const n = code.split(find).length - 1;
  if (n !== 1) die(`${file}: patch "${label}" matched ${n} times (expected 1)`);
  return code.replace(find, () => repl);
};
let total = 0;
for (const x of order) {
  /* browser storage → MySQL-backed store (sessionStorage stays: it holds tab-only personal data by design) */
  const n = (x.code.match(/\blocalStorage\b/g) || []).length;
  x.code = x.code.replace(/\blocalStorage\b/g, 'SQ_STORE');
  total += n;

  if (x.file === 'core.js') {
    x.code = once(x.code, x.file,
      "const S = { role: 'superadmin', route: 'dashboard', cand: null, tab: {} };",
      "const S = { role: (window.SQ_BRIDGE && SQ_BRIDGE.user && SQ_BRIDGE.user.role) || 'superadmin', route: 'dashboard', cand: null, tab: {} };",
      'role from signed-in account');
    x.code = once(x.code, x.file,
      "if (r === 'login') { document.getElementById('root')",
      "if (r === 'login') { if (window.SQ_BRIDGE) { SQ_BRIDGE.signOut(); return; } document.getElementById('root')",
      'login route → React login');
    x.code = once(x.code, x.file,
      `{ l: 'Sign out', ic: 'log-out', act: 'go', data: 'data-r="login"', danger: true }`,
      `{ l: 'Change password', ic: 'key-round', act: 'sqChangePw' }, '-', { l: 'Sign out', ic: 'log-out', act: 'sqSignOut', danger: true }`,
      'user menu: change password + server sign-out');
  }
  fs.writeFileSync(path.join(OUT_JS, x.file), `/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */\n${x.code}`);
}

/* ---------- 4 · bridge (registers data collections, React views, auth actions) ---------- */
fs.copyFileSync(path.join(ROOT, 'tools', 'bridge.js'), path.join(OUT_JS, 'zz-bridge.js'));
const files = [...order.map(x => x.file), 'zz-bridge.js'];
const stamp = Date.now().toString(36);
fs.writeFileSync(path.join(PUB, 'legacy', 'manifest.json'), JSON.stringify({ version: stamp, files }, null, 2));
console.log(`port-legacy: ${files.length} scripts → public/legacy/js · ${total} storage calls moved to MySQL`);
