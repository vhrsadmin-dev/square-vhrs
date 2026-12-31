import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import compression from 'compression';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { config } from './config.js';
import { trust } from './trust.js';
import { fileURLToPath } from 'node:url';

/* One failed background task (a dropped Zoho connection, a closed browser stream …) must never stop the server:
   log it to backend/logs/server-errors.log and keep serving. */
const LOG_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'logs');
const logCrash = (kind, e) => {
  const line = `${new Date().toISOString()} ${kind}: ${e && e.stack ? e.stack : String(e)}\n`;
  console.error(`[server] ${kind}:`, e && e.message ? e.message : e);
  try { fs.mkdirSync(LOG_DIR, { recursive: true }); fs.appendFileSync(path.join(LOG_DIR, 'server-errors.log'), line); } catch { /* read-only folder */ }
};
process.on('unhandledRejection', e => logCrash('unhandled rejection', e));
process.on('uncaughtException', e => { logCrash('uncaught exception', e); if (e && e.code === 'EADDRINUSE') process.exit(1); });   // trust this computer's certificates (office firewall / antivirus inspection)
import { pool } from './db.js';
import { authRouter, requireAuth } from './auth.js';
import { dataRouter } from './routes/data.js';
import { apiRouter } from './routes/api.js';
import { documentsRouter } from './routes/documents.js';
import { mailRouter } from './routes/mail.js';
import { accountsRouter } from './routes/accounts.js';
import { escalationsRouter, startEscalationTimer } from './routes/escalations.js';
import { zohoRouter, zohoPublicRouter } from './routes/zoho.js';
import { mailboxRouter } from './routes/mailbox.js';
import { uploadLinksRouter, uploadPublicRouter, uploadPage, ensureUploadTables } from './routes/uploadlinks.js';
import { startMailSync } from './mailsync.js';
import { rbacRouter } from './rbac.js';
import { clientsRouter } from './routes/clients.js';
import { workflowRouter } from './routes/workflow.js';
import { casesRouter } from './routes/cases.js';
import { portalRouter } from './routes/portal.js';
import { clientPortalRouter } from './routes/clientportal.js';
import { clientDeskRouter } from './routes/clientdesk.js';
import { invitePublicRouter } from './invites.js';
import { activity } from './activity.js';
import { clientGate } from './clientaccess.js';
import { startFollowUps } from './followups.js';
import { deskRouter } from './routes/desk.js';
import { clientZipsRouter } from './routes/clientzips.js';
import { migrateAtStart, dbReady, dbProblem } from './migrations.js';
import { startTempTeamTimer } from './teamtemp.js';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      // the ported screens use inline styles and a few inline event handlers; tighten as modules move to JSX
      'script-src': ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'"],   // wasm: in-browser OCR
      'worker-src': ["'self'", 'blob:'],
      'script-src-attr': ["'unsafe-inline'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'frame-src': ["'self'", 'blob:', 'data:'],
      'object-src': ["'self'", 'blob:', 'data:'],
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression({ filter: (req, res) => !String(res.getHeader('Content-Type') || '').startsWith('text/event-stream') && compression.filter(req, res) }));   // live mail notices stream unbuffered
/* frontend on another address (FRONTEND_ORIGIN): allow it, with the session cookie */
if (config.frontendOrigins.length) app.use('/api', cors({ origin: config.frontendOrigins, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: config.bodyLimit }));

/* reject cross-site writes (the session cookie is SameSite=Lax; this closes the remaining gap) */
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const origin = req.get('origin');
  if (origin && new URL(origin).host !== req.get('host') && !config.frontendOrigins.includes(origin)) return res.status(403).json({ error: 'Cross-site request blocked' });
  next();
});

app.get('/api/health', async (req, res) => {
  try { await pool.query('SELECT 1'); res.status(dbReady ? 200 : 503).json({ ok: dbReady, db: 'up', ...(dbReady ? {} : { update: dbProblem ? dbProblem.text : 'running' }) }); } catch (e) { res.status(503).json({ ok: false, db: 'down' }); }
});
/* tables are being created or changed (first start after an update), or MySQL is not reachable yet */
app.use('/api', (req, res, next) => (dbReady ? next() : res.status(503).json({ error: dbProblem ? dbProblem.text : 'Square is preparing its database. Try again in a few seconds.', code: 'db_down' })));
app.use('/api', activity);                             // activity log: every change, sign-in and download
app.use('/api/auth', authRouter);
app.use('/api', zohoPublicRouter);
app.use('/api', uploadPublicRouter);                 // candidate upload links (no sign-in; the link's token is the key)
app.use('/api', invitePublicRouter);                 // candidate invites: the candidate fills in the details
app.get('/u/:token', uploadPage);
app.use('/api', requireAuth, clientGate);              // client portal accounts: only their own cases (src/clientaccess.js)
app.use('/api', requireAuth, dataRouter);
app.use('/api', requireAuth, apiRouter);
app.use('/api', requireAuth, documentsRouter);
app.use('/api', requireAuth, mailRouter);
app.use('/api', requireAuth, accountsRouter);
app.use('/api', requireAuth, rbacRouter);              // roles and permissions (User Management → Roles & Permissions)
app.use('/api', requireAuth, clientsRouter);           // Client Master
app.use('/api', requireAuth, workflowRouter);          // CRT → Team Lead → Document collection → Data entry
app.use('/api', requireAuth, deskRouter);              // client email checkpoint, my work (dashboard), deputy, mandatory documents
app.use('/api', requireAuth, clientZipsRouter);        // ZIP files from clients, for CRT
app.use('/api', requireAuth, portalRouter);            // cases shared by a client in the portal
app.use('/api', requireAuth, clientPortalRouter);      // client login: summary, insufficiencies, reports, invoices …
app.use('/api', requireAuth, clientDeskRouter);        // our side of it: requests, invoices, activity log
app.use('/api', requireAuth, casesRouter);             // verification teams → insufficiency → QC → reports
app.use('/api', requireAuth, escalationsRouter);
app.use('/api', requireAuth, zohoRouter);
app.use('/api', requireAuth, mailboxRouter);
app.use('/api', requireAuth, uploadLinksRouter);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

/* optional: serve the built frontend from this server as well (FRONTEND_DIST=../frontend/dist) */
const dist = config.frontendDist ? path.resolve(config.frontendDist) : '';
if (dist && fs.existsSync(path.join(dist, 'index.html'))) {
  app.use(express.static(dist, { index: false, maxAge: '1h', setHeaders: (res, p) => { if (p.endsWith('index.html') || p.endsWith('manifest.json')) res.setHeader('Cache-Control', 'no-cache'); } }));
  /* page addresses (/dashboard, /users, /settings, /mailview?mail=…) → index.html; React Router shows the page.
     A missing file (a name with an extension, e.g. /legacy/js/x.js) gets a real 404, not the page. */
  app.get('/{*splat}', (req, res) => {
    if (/\.[a-z0-9]{1,8}$/i.test(req.path)) return res.status(404).type('text').send(`Not found: ${req.path}`);
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(dist, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That upload is too large to save.' });
  if (err.code === 'ER_NET_PACKET_TOO_LARGE') return res.status(413).json({ error: 'MySQL refused this file or record because it is too large for its settings. Ask your administrator to set max_allowed_packet=64M in MySQL’s my.ini / my.cnf and restart MySQL.', code: 'packet' });
  /* MySQL stopped or unreachable (XAMPP not started, wrong password in .env …): say so instead of a vague error */
  if (/ECONNREFUSED|PROTOCOL_CONNECTION_LOST|ER_ACCESS_DENIED_ERROR|ER_BAD_DB_ERROR|ETIMEDOUT|ECONNRESET/.test(`${err.code || ''} ${err.message || ''}`))
    return res.status(503).json({ error: 'Square can’t reach its MySQL database. Start MySQL (XAMPP Control Panel → MySQL → Start), then try again.', code: 'db_down' });
  res.status(500).json({ error: 'Something went wrong on the server. Your last change may not be saved — try again.' });
});

migrateAtStart(() => {
  ensureUploadTables().catch(e => console.warn('Upload link tables not ready yet:', e.message));
  startEscalationTimer();
  startTempTeamTimer();
  startMailSync();
  if (process.env.FOLLOW_UPS !== 'off') startFollowUps();
}, e => logCrash('database update', e));
app.listen(config.port, () => console.log(`Square API listening on port ${config.port}${process.env.APP_URL ? ` · ${process.env.APP_URL}` : ''}${trust.count ? ` · trusting ${trust.count} certificates from this computer` : ''}${dist && fs.existsSync(dist) ? ` · serving frontend from ${dist}` : ''}${config.frontendOrigins.length ? ` · frontend at ${config.frontendOrigins.join(', ')}` : ''}`));
