import 'dotenv/config';
import crypto from 'node:crypto';

const env = process.env;
const prod = env.NODE_ENV === 'production';

if (prod && (!env.JWT_SECRET || env.JWT_SECRET.length < 32)) {
  console.error('JWT_SECRET must be set to at least 32 characters in production (see .env.example).');
  process.exit(1);
}

export const config = {
  prod,
  port: Number(env.PORT || 4000),
  db: {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || 'Te@mEr9!',
    database: env.DB_NAME || 'square_bgv',
    // MySQL 8 password auth: use TLS for a remote server (DB_SSL=true); on the same machine the key exchange is safe
    ...(env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: env.DB_SSL_VERIFY !== 'false' } } : {}),
    allowPublicKeyRetrieval: env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL ? env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true' : ['127.0.0.1', 'localhost', '::1'].includes(env.DB_HOST || '127.0.0.1'),
  },
  jwtSecret: env.JWT_SECRET || crypto.randomBytes(32).toString('hex'),   // dev: new secret per run → sign in again after a restart
  sessionHours: Number(env.SESSION_HOURS || 12),
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : prod,
  bodyLimit: env.BODY_LIMIT || '60mb',
  seedPassword: env.SEED_PASSWORD || 'Square@2026',
  // where the frontend runs, when it is on another address than this API (comma-separated)
  frontendOrigins: (env.FRONTEND_ORIGIN || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean),
  // 'lax' when frontend and API share a site; 'none' (needs HTTPS) for different sites
  cookieSameSite: (env.COOKIE_SAMESITE || 'lax').toLowerCase(),
  // optional: serve the built frontend from this server too (path to frontend/dist)
  frontendDist: env.FRONTEND_DIST || '',
};
