#!/usr/bin/env node
/*
 * Runs first on "npm start": an update can need a package that is not installed yet. Without it the server would stop
 * right after starting. Missing packages are installed here; if that is not possible, it says what to do.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dependencies = {} } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const missing = () => Object.keys(dependencies).filter(n => !fs.existsSync(path.join(root, 'node_modules', n, 'package.json')));
const OPTIONAL = { pdfkit: 'Everything works except creating the final PDF reports.' };

let m = missing();
if (m.length) {
  console.log(`• Installing what this version of Square needs: ${m.join(', ')} (needs the internet, once) …`);
  spawnSync('npm install --no-audit --no-fund', { cwd: root, stdio: 'inherit', shell: true });
  m = missing();
  if (!m.length) console.log('✓ installed');
}
if (m.length) {
  const must = m.filter(n => !OPTIONAL[n]);
  console.error(`\n✗ Not installed: ${m.join(', ')}. Open a terminal in the backend folder and run:  npm install`);
  for (const n of m) if (OPTIONAL[n]) console.error(`  ${n}: ${OPTIONAL[n]}`);
  if (must.length) { console.error('  Square can’t start without them.\n'); process.exit(1); }
}
