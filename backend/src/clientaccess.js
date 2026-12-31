/*
 * What a client's own sign-in (client portal: roles clientadmin / clientuser) may reach.
 * Only its own organisation's cases, and only the addresses the portal needs. Everything else is for Voltech staff.
 */
export const isClient = u => /^client/.test(u?.role_id || '');

const OPEN = [/^GET \/(bootstrap|rbac\/me|candidates|candidates\/[^/]+|batches|clients|summary|portal\/cases|portal\/zips|portal\/(summary|updates|queries|reports|invoices|users|activity|limits)|portal\/cases\/[^/]+|portal\/reports\/\d+\/file|portal\/invoices\/\d+\/(invoice|annexure))$/, /^PUT \/portal\/zips\/\d+\/parts\/\d+$/, /^POST \/(sync|portal\/cases|portal\/cases\/bulk|portal\/cases\/[^/]+\/files|portal\/zips|portal\/zips\/\d+\/finish|portal\/cases\/[^/]+\/(stop|reinitiate)|portal\/queries\/\d+\/answer|portal\/invites|portal\/invites\/[^/]+\/resend|portal\/notices\/read)$/];
/** middleware, after requireAuth: a client account reaches nothing outside this list */
export const clientGate = (req, res, next) => (!isClient(req.user) || OPEN.some(r => r.test(`${req.method} ${req.path.replace(/\/$/, '')}`)) ? next() : res.status(403).json({ error: 'This is for Voltech staff.', code: 'forbidden' }));

/* notes for our own team on a candidate record */
const INTERNAL = ['dupNote', 'by', 'de', 'exec', 'remarks', 'docCol', 'self'];
export const clientRecord = d => { const x = { ...d }; INTERNAL.forEach(k => delete x[k]); return x; };

/** Client Admin: null (all cases of the organisation) · Client User: Set of the cases this person added */
export async function ownCases(u, db) { if (u.role_id !== 'clientuser') return null; const [r] = await db.query('SELECT cand_id FROM wf_candidates WHERE created_by = ? AND client_code = ?', [u.id, u.client_code]); return new Set(r.map(x => x.cand_id)); }

/** cut the start-up data down to one client, in place; mine: ownCases() */
export function clientView(code, { kv, records, docs }, mine = null) {
  const own = { CANDS: d => d.client === code && (!mine || mine.has(d.id)), BATCHES: d => d.client === code && !mine, CLIENTS: d => d.code === code };
  for (const [name, rows] of Object.entries(records)) records[name] = own[name] ? rows.filter(r => r.d && own[name](r.d)).map(r => (name === 'CANDS' ? { ...r, d: clientRecord(r.d) } : r)) : [];
  for (const k of Object.keys(docs)) if (!['CLIENT_CHECKS', 'HOLIDAYS'].includes(k)) delete docs[k];
  if (docs.CLIENT_CHECKS) docs.CLIENT_CHECKS = { [code]: docs.CLIENT_CHECKS[code] || [] };
  for (const k of Object.keys(kv)) if (!KV.has(k)) delete kv[k];
}
const KV = new Set(['square-ui', 'sq.catalog.v1', 'sq.navopen', 'sq.cmdRecent']);
