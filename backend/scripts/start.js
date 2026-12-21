#!/usr/bin/env node
/*
 * Starts the Square API so that it trusts the certificates installed on this computer
 * (needed when an office firewall or antivirus inspects secure connections — see src/trust.js).
 *
 *   node scripts/start.js            (npm start)
 *   node scripts/start.js --watch    (npm run dev)
 *
 * New Node versions do this inside the server (src/trust.js). Older ones get the certificates through
 * NODE_EXTRA_CA_CERTS, which Node reads only at start-up — so the server runs as a child process.
 */
import 'dotenv/config';
import tls from 'node:tls';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { systemPems } from '../src/tlscheck.js';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const env = { ...process.env };
const inProcess = typeof tls.setDefaultCACertificates === 'function';

if (!inProcess && env.MAIL_TRUST_SYSTEM !== 'false') {
  let { pems, source } = systemPems();
  pems = [...pems];
  for (const f of [env.MAIL_CA_FILE, env.NODE_EXTRA_CA_CERTS].filter(Boolean)) {
    try { pems.push(fs.readFileSync(f, 'utf8')); source = source || 'file'; } catch (e) { console.warn(`Can’t read ${f}:`, e.message); }
  }
  if (pems.length) {
    const file = path.join(root, '.trusted-certificates.pem');
    fs.writeFileSync(file, [...new Set(pems.map(p => p.trim()))].join('\n') + '\n');
    env.NODE_EXTRA_CA_CERTS = file;
    env.SQUARE_CA_SOURCE = source; env.SQUARE_CA_COUNT = String(pems.length);
  }
}

/* run the server, and start it again if it ever stops unexpectedly (not when you stop it with Ctrl+C) */
const args = [...(process.argv.includes('--watch') ? ['--watch'] : []), path.join(root, 'src', 'index.js')];
let child = null, stopping = false, quickFails = 0, startedAt = 0;
function run() {
  startedAt = Date.now();
  child = spawn(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
  child.on('exit', (code, sig) => {
    if (stopping) return process.exit(code ?? 0);
    if (code === 0) return process.exit(0);
    quickFails = Date.now() - startedAt < 15000 ? quickFails + 1 : 0;
    if (quickFails >= 5) { console.error('Square stopped 5 times in a row right after starting — see the messages above (often: port already in use, or MySQL not running).'); return process.exit(code || 1); }
    console.error(`Square stopped unexpectedly (${sig || `code ${code}`}) — starting it again in 2 seconds. Details: backend/logs/server-errors.log`);
    setTimeout(run, 2000);
  });
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(sig, () => { stopping = true; if (child) child.kill(sig === 'SIGBREAK' ? 'SIGTERM' : sig); });
run();
