#!/usr/bin/env node
/*
 * Checks that this computer can reach Zoho Mail securely, and explains what is wrong when it can't.
 *
 *   npm run mail-check                  (India data centre: zoho.in)
 *   npm run mail-check -- com           (another data centre: com, eu, com.au, jp …)
 *
 * Run it the same way Square runs (from the Square folder), so it sees the same certificates.
 */
import 'dotenv/config';
import tls from 'node:tls';
import { trust } from '../src/trust.js';
import fs from 'node:fs';
import { certInfo, certMessage, systemPems } from '../src/tlscheck.js';

const dc = (process.argv[2] || process.env.ZOHO_DC || 'in').replace(/^\./, '');
const hosts = [
  [`imappro.zoho.${dc}`, 993, 'IMAP — organisation accounts'], [`imap.zoho.${dc}`, 993, 'IMAP — free accounts'],
  [`smtppro.zoho.${dc}`, 465, 'SMTP — organisation accounts'], [`smtp.zoho.${dc}`, 465, 'SMTP — free accounts'],
  [`accounts.zoho.${dc}`, 443, 'Zoho sign-in (OAuth)'], [`mail.zoho.${dc}`, 443, 'Zoho Mail API'],
];
/* the same certificates the server trusts (older Node: added here, as scripts/start.js does for the server) */
const extra = typeof tls.setDefaultCACertificates === 'function' ? null : [...systemPems().pems, ...[process.env.MAIL_CA_FILE].filter(Boolean).map(f => fs.readFileSync(f, 'utf8'))];
if (extra && extra.length) { trust.count = extra.length; trust.source = 'this computer'; }
const verified = (host, port) => new Promise(res => {
  const s = tls.connect({ host, port, servername: host, timeout: 10000, ...(extra && extra.length ? { ca: [...tls.rootCertificates, ...extra] } : {}) }, () => { res(null); s.end(); });
  s.on('error', e => res(e)); s.on('timeout', () => { s.destroy(); res(new Error('timeout')); });
});

console.log(`Node ${process.version} · ${process.platform} · ${trust.count ? `trusting ${trust.count} extra certificates from this computer (${trust.source})` : process.env.NODE_EXTRA_CA_CERTS ? `extra certificates: ${process.env.NODE_EXTRA_CA_CERTS}` : 'Node’s built-in certificates only'}\n`);
let bad = 0;
for (const [h, p, what] of hosts) {
  const e = await verified(h, p);
  if (!e) { console.log(`✓ ${what.padEnd(30)} ${h}:${p}`); continue; }
  bad++;
  const i = await certInfo(h, p);
  console.log(`✗ ${what.padEnd(30)} ${h}:${p}\n    ${i.connectFailed ? `can’t connect (${i.error}) — firewall or no internet?` : `${e.code || e.message}\n    certificate: ${i.subject} · signed by ${i.issuer}\n    ${certMessage(i) || ''}`}`);
}
console.log(bad ? `\n${bad} check(s) failed.` : '\nAll good — Square can reach Zoho Mail.');
if (bad && !trust.count && typeof tls.setDefaultCACertificates !== 'function') console.log('Tip: start Square with "npm start" (not "node src/index.js") so it trusts the certificates installed in Windows.');
