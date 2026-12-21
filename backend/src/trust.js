/* Trust the certificates installed on this computer (Windows certificate store, macOS keychain, Linux system store)
   for every outgoing secure connection: Zoho IMAP / SMTP, the Zoho API and the SMTP mailer.

   Why: many office networks and antivirus programs (Fortinet, Sophos, Kaspersky, Quick Heal, Zscaler …) inspect
   secure connections and re-sign them with their own certificate. Windows and browsers trust that certificate;
   Node.js only trusts its own built-in list, so the connection to Zoho is refused with
   "self-signed certificate in certificate chain".

   Node 22.19+ / 24.5+: done here, in-process. Older Node: scripts/start.js (npm start) collects the same
   certificates and starts the server with NODE_EXTRA_CA_CERTS. MAIL_CA_FILE=<file.pem> adds a certificate by hand. */
import tls from 'node:tls';
import fs from 'node:fs';

export const trust = { source: process.env.SQUARE_CA_SOURCE || 'node', count: +process.env.SQUARE_CA_COUNT || 0 };

if (!process.env.SQUARE_CA_SOURCE && typeof tls.setDefaultCACertificates === 'function' && process.env.MAIL_TRUST_SYSTEM !== 'false') {
  try {
    const extra = [];
    try { extra.push(...tls.getCACertificates('system')); } catch { /* not supported here */ }
    if (process.env.MAIL_CA_FILE) extra.push(fs.readFileSync(process.env.MAIL_CA_FILE, 'utf8'));
    if (extra.length) {
      tls.setDefaultCACertificates([...new Set([...tls.getCACertificates('default'), ...extra])]);
      trust.source = 'system'; trust.count = extra.length;
    }
  } catch (e) { console.warn('[trust] could not add this computer’s certificates:', e.message); }
}
