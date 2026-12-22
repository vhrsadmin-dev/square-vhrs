/* Small fetch wrapper for the Square API. Throws ApiError with the server's message. */
export class ApiError extends Error {
  constructor(message, status, body) { super(message); this.status = status; this.body = body; }
}

/* empty = same address as this app (or the dev proxy); otherwise the backend's own address */
/* …with or without a trailing /api: every call adds /api itself, so "https://host/api/" must not become /api/api */
export const API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '').replace(/\/api$/, '');

const wait = ms => new Promise(r => setTimeout(r, ms));
export async function api(path, { method = 'GET', body, keepalive = false, signal } = {}) {
  let res;
  /* a dropped connection (server restarting, Wi-Fi blip): reads are tried again quietly before giving up.
     Writes are not repeated, so nothing is ever sent or saved twice. */
  const tries = method === 'GET' ? [0, 1200, 3000] : [0];
  for (let i = 0; i < tries.length; i++) {
    if (tries[i]) await wait(tries[i]);
    try {
      res = await fetch(`${API_URL}/api${path}`, {
        method, credentials: API_URL ? 'include' : 'same-origin', keepalive, signal,
        headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      break;
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      if (i === tries.length - 1) throw new ApiError(method === 'GET' ? 'Can’t reach the Square server. Check your connection.' : 'Can’t reach the Square server — nothing was sent. Check your connection and try again.', 0);
    }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    /* no message from Square itself: the request never reached it (the dev server's proxy or a gateway answered) */
    if (!data.error && res.status >= 500) throw new ApiError('The Square server isn’t running or can’t be reached. Start it from the Square folder with “npm start” (keep that window open) and make sure MySQL is running in XAMPP, then try again.', res.status, data);
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data);
  }
  return data;
}
