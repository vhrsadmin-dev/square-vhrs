/* Explains a refused secure connection in plain words: who signed the certificate the server presented and why
   Node.js did not accept it (office firewall / antivirus inspection, wrong server name, wrong clock …). */
import tls from 'node:tls';
import { createRequire } from 'node:module';

/** root certificates installed on this computer (PEM): Node's own reader when it has one, else the Windows store */
export function systemPems() {
  try { const l = tls.getCACertificates('system'); if (l.length) return { pems: l, source: 'system' }; } catch { /* Node < 22.15 */ }
  if (process.platform === 'win32') {
    try {
      const ca = createRequire(import.meta.url)('win-ca/api'), pems = [];
      ca({ store: ['root', 'ca'], format: ca.der2.pem, ondata: c => pems.push(c) });
      return { pems, source: 'windows' };
    } catch (e) { console.warn('Could not read the Windows certificate store:', e.message); }
  }
  return { pems: [], source: '' };
}

export const isCertError = e => /certificate|self[- ]signed|CERT_|UNABLE_TO_|unable to verify|altname|Hostname\/IP/i.test(`${e?.code || ''} ${e?.message || ''} ${e?.reason || ''}`);

/** connect without verifying, only to read the certificate the server presents */
export function certInfo(host, port = 443, timeout = 10000) {
  return new Promise(resolve => {
    const s = tls.connect({ host, port: +port, servername: host, rejectUnauthorized: false, timeout }, () => {
      const leaf = s.getPeerCertificate(true);
      const chain = []; const seen = new Set();
      for (let c = leaf; c && c.subject && !seen.has(c.fingerprint256); c = c.issuerCertificate) { seen.add(c.fingerprint256); chain.push(c); }
      const top = chain[chain.length - 1] || {};
      const nameErr = leaf && leaf.subject ? tls.checkServerIdentity(host, leaf) : null;
      resolve({
        host, port: +port, authorized: s.authorized && !nameErr, error: s.authorizationError ? String(s.authorizationError.code || s.authorizationError) : nameErr ? 'ERR_TLS_CERT_ALTNAME_INVALID' : null,
        subject: leaf?.subject?.CN || '', issuer: [top.issuer?.O, top.issuer?.CN].filter(Boolean).join(' — ') || [leaf?.issuer?.O, leaf?.issuer?.CN].filter(Boolean).join(' — '),
        validFrom: leaf?.valid_from, validTo: leaf?.valid_to,
      });
      s.end();
    });
    s.on('error', e => resolve({ host, port: +port, connectFailed: true, error: e.code || e.message }));
    s.on('timeout', () => { s.destroy(); resolve({ host, port: +port, connectFailed: true, error: 'timeout' }); });
  });
}

/** a sentence the person can act on */
export function certMessage(i) {
  if (!i || i.connectFailed) return null;
  const who = `${i.host}:${i.port}`;
  if (['SELF_SIGNED_CERT_IN_CHAIN', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'UNABLE_TO_GET_ISSUER_CERT', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'DEPTH_ZERO_SELF_SIGNED_CERT'].includes(i.error))
    return `Your office network or antivirus is inspecting secure connections: ${who} answered with a certificate signed by “${i.issuer || 'an unknown issuer'}”, which the Square server does not trust. `
      + 'Fix: stop Square and start it again with “npm start” — it now trusts the certificates installed in Windows. If the message stays, ask IT to exclude imappro.zoho.in, smtppro.zoho.in and *.zoho.in from SSL inspection, '
      + `or export the “${i.issuer || 'inspection'}” root certificate as a .pem file and add MAIL_CA_FILE=<path to the file> to backend\\.env.`;
  if (i.error === 'ERR_TLS_CERT_ALTNAME_INVALID') return `${who} presented a certificate for “${i.subject}”, not for ${i.host}. Check the server name, account type and data centre in Settings.`;
  if (i.error === 'CERT_HAS_EXPIRED' || i.error === 'CERT_NOT_YET_VALID') return `The certificate of ${who} looks ${i.error === 'CERT_HAS_EXPIRED' ? 'expired' : 'not valid yet'} (valid ${i.validFrom} – ${i.validTo}). Check this computer’s date and time.`;
  if (i.error) return `The certificate of ${who} was not accepted (${i.error}; issued by “${i.issuer}”).`;
  return null;
}

/** after a refused connection: the reason in plain words, or null when it was not a certificate problem */
export async function explainCert(e, host, port) {
  if (!isCertError(e) || !host) return null;
  return certMessage(await certInfo(host, port)) || `The security certificate of ${host} was not accepted (${e.code || e.message}).`;
}
