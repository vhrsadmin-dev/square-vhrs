/*
 * Data Entry allocation, SLA and the two status tracks of a case (document collection · data entry).
 *
 *   A case arrives in one of two ways (wf_candidates.docs_available):
 *     1 · with documents      CRT → ready for a data entry batch → data entry                       (no document collection)
 *     2 · without documents   CRT → Team Lead → document collection → Team Lead → batch → data entry
 *
 *   Status tracks, kept apart from the stage so each can be reported on its own:
 *     doc_status   Not started · To allocate · In progress · Completed · Not required
 *     de_status    Not started · Ready for batch · Allocated · In progress · Completed
 */
import { pool } from './db.js';

const sql = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

export const CHANNELS = ['Email', 'Client Portal', 'BGV Portal'];
export const cleanChannel = (v, or = null) => (CHANNELS.includes(v) ? v : or);

/* ---------- status tracks ---------- */
export function tracks(stage, w = {}) {
  if (stage === 'stop') return {};                       // stopped: both tracks stay as they were
  const collected = !!(w.collected_by || w.collected_at);
  const doc = { crt: 'Not started', tl: 'To allocate', docs: 'In progress' }[stage];
  const after = !['crt', 'tl', 'docs'].includes(stage);
  return {
    doc_status: stage === 'docs' ? 'In progress' : after ? (w.docs_available && !collected ? 'Not required' : 'Completed') : w.docs_available ? 'Not required' : doc,
    de_status: stage === 'collected' ? 'Ready for batch' : stage === 'entry' ? (w.stage === 'entry' && w.de_status === 'In progress' ? 'In progress' : 'Allocated') : after ? 'Completed' : 'Not started',
  };
}
/** the first saved work on a case in data entry: Allocated → In progress */
export const entryStarted = (c, id) => c.query("UPDATE wf_candidates SET de_status = 'In progress' WHERE cand_id = ? AND stage = 'entry' AND de_status = 'Allocated'", [id]);

/* ---------- SLA (hours; User Management permission “Add and edit clients” changes it) ---------- */
export const SLA_DEFAULT = { docs: 72, entry: 24 };
export async function getSla(c = pool) {
  const out = { ...SLA_DEFAULT }, [rows] = await c.query("SELECT k, v FROM wf_settings WHERE k IN ('sla.docs', 'sla.entry')").catch(e => { if (e.code === 'ER_NO_SUCH_TABLE') return [[]]; throw e; });   // no table yet: an older step of the database update is running
  rows.forEach(r => { const n = +r.v; if (n > 0) out[r.k.slice(4)] = n; });
  return out;
}
/** due dates to write when a case moves to `to`. A reassignment inside the same step keeps the date; a new start gives a new one */
export async function dueDates(c, from, to) {
  if (from === to) return {};
  if (to === 'docs') return { doc_due_at: sql(Date.now() + (await getSla(c)).docs * 3600e3) };
  if (to === 'entry') return { de_due_at: sql(Date.now() + (await getSla(c)).entry * 3600e3) };
  return ['crt', 'tl'].includes(to) ? { doc_due_at: null, de_due_at: null } : {};
}

/* ---------- who gets the next case ---------- */
export const loadTotal = l => Object.values(l || {}).reduce((t, n) => t + n, 0);
/** automatic allocation: active people of the Data Entry team, not the Team Lead, not on leave, not a backup (those can be picked by hand) */
export function autoPool(staff) {
  const P = staff.filter(u => u.acts.has('workflow.collect') && (!u.acts.has('workflow.assign') || u.deputy) && !u.away && !/^back[\s-]?up/i.test(u.team));
  const own = P.filter(u => /\bdata\s*entry\b/i.test(u.team));
  return own.length ? own : P;
}
/** each case goes to the person with the least open work at that moment. items: [{ id, now }] (now = who has it) → [person per item]
    A case that is being reassigned never goes back to the person who has it. */
export function balance(items, people, loads) {
  const open = new Map(people.map(p => [p.id, loadTotal(loads.get(p.id))]));
  return items.map(x => {
    const who = people.length > 1 ? people.filter(p => p.id !== x.now) : people;
    const to = who.reduce((a, p) => (open.get(p.id) < open.get(a.id) ? p : a));
    if (to.id !== x.now) { open.set(to.id, open.get(to.id) + 1); if (open.has(x.now)) open.set(x.now, open.get(x.now) - 1); }
    return to;
  });
}
