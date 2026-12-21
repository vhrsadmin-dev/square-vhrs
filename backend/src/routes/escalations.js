/*
 * Client escalation matrix.
 *   Each client has levels in reporting order: L1 → L2 → L3 …, each with the people to email (Voltech or client side)
 *   and how long an escalation may stay unresolved at that level before it moves up.
 *   Raising an escalation emails level 1 (plus the always-copied list). A timer moves still-open escalations up the
 *   chain when their time at a level runs out and emails that level, copying the levels already informed.
 *   Optional per client: raise an escalation automatically when a case breaches its TAT.
 */
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { sendMail } from '../mailer.js';

export const escalationsRouter = Router();
const CAN_EDIT = ['superadmin', 'manager', 'teamlead', 'crt'];
const SEV = ['Low', 'Medium', 'High', 'Critical'];
const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());
const parse = v => (typeof v === 'string' ? JSON.parse(v) : v);
const appUrl = () => (process.env.APP_URL || '').replace(/\/$/, '');

async function clientName(code) {
  const [[c]] = await pool.query('SELECT name FROM clients WHERE rec_key = ?', [code]);
  return c ? c.name : code;
}
async function matrixOf(code) {
  const [[m]] = await pool.query('SELECT client_code client, levels, cc, updated_at updatedAt FROM escalation_matrix WHERE client_code = ?', [code]);
  return m ? { ...m, levels: parse(m.levels) } : null;
}
const levelEmails = (m, lv) => (m.levels.find(l => +l.level === lv)?.contacts || []).map(c => c.email).filter(okEmail);
const levelHours = (m, lv) => +(m.levels.find(l => +l.level === lv)?.hours) || 0;
const maxLevel = m => Math.max(0, ...m.levels.map(l => +l.level));
const event = (conn, id, level, action, note, by) => conn.query('INSERT INTO escalation_events (escalation_id, level, action, note, by_user) VALUES (?,?,?,?,?)', [id, level, action, note || null, by || null]);

async function notify(e, m, lv, kind, by) {
  const name = await clientName(e.client_code), people = m.levels.find(l => +l.level === lv)?.contacts || [];
  const prev = []; for (let i = 1; i < lv; i++) prev.push(...levelEmails(m, i));
  const cc = [...new Set([...prev, ...String(m.cc || '').split(/[,;]/).map(s => s.trim()).filter(okEmail)])];
  const subj = kind === 'resolved' ? `[Resolved] ${name} · ${e.subject}` : `[Escalation L${lv} · ${e.severity}] ${name} · ${e.subject}`;
  const lines = [
    kind === 'resolved' ? `The escalation below has been resolved.` : kind === 'moved' ? `This escalation was not resolved in time at the previous level and has moved to you (level ${lv}).` : `A new escalation has been raised for ${name}.`,
    '', `Client:    ${name}`, `Category:  ${e.category}`, `Severity:  ${e.severity}`, e.cand_id ? `Candidate: ${e.cand_name || e.cand_id}` : null, `Raised:    ${e.raised_at} UTC`,
    '', 'Details:', e.details, e.resolution ? `\nResolution:\n${e.resolution}` : null,
    '', 'Escalation path:', ...m.levels.map(l => `  L${l.level}: ${(l.contacts || []).map(c => `${c.name} (${c.role}${c.side === 'Client' ? ', client' : ''})`).join(', ')}${l.hours ? ` — ${l.hours} h` : ''}`),
    appUrl() ? `\nOpen in Square: ${appUrl()}/#customers` : null, '', '— Square · BGV Verification, Voltech HR Services',
  ].filter(x => x !== null).join('\n');
  const to = kind === 'resolved' ? [...new Set([...levelEmails(m, lv), ...prev])] : levelEmails(m, lv);
  return sendMail({ to, cc: kind === 'resolved' ? m.cc : cc.join(', '), subject: subj, text: lines, context: `escalation:${e.id}`, by }).then(r => ({ ...r, to: to.join(', '), who: people.map(p => p.name).join(', ') }));
}
const logMail = (conn, e, lv, r, by) => event(conn, e.id, lv, r.status === 'sent' ? 'Email sent' : 'Email not sent', r.status === 'sent' ? `To ${r.to}` : `${r.error || r.status}${r.to ? ` · to ${r.to}` : ''}`, by);

/* ---------- matrix ---------- */
escalationsRouter.get('/escalation-matrix', async (req, res) => {
  const [rows] = await pool.query('SELECT client_code client, levels, cc, auto_tat autoTat, updated_at updatedAt FROM escalation_matrix');
  res.json({ rows: rows.map(r => ({ ...r, autoTat: !!r.autoTat, levels: parse(r.levels) })) });
});
escalationsRouter.put('/escalation-matrix/:client', async (req, res) => {
  if (!CAN_EDIT.includes(req.user.role_id)) return res.status(403).json({ error: 'Your role cannot change escalation matrices.' });
  const levels = Array.isArray(req.body?.levels) ? req.body.levels : [];
  if (!levels.length) return res.status(400).json({ error: 'Add at least one level.' });
  const clean = levels.map((l, i) => ({
    level: i + 1, hours: Math.max(0, Math.min(720, +l.hours || 0)),
    contacts: (l.contacts || []).map(c => ({ side: c.side === 'Client' ? 'Client' : 'Voltech', role: String(c.role || '').trim().slice(0, 80), name: String(c.name || '').trim().slice(0, 120), email: String(c.email || '').trim().toLowerCase().slice(0, 190) })).filter(c => c.name || c.email),
  }));
  for (const l of clean) {
    if (!l.contacts.length) return res.status(400).json({ error: `Level ${l.level} needs at least one person.` });
    const bad = l.contacts.find(c => !okEmail(c.email)); if (bad) return res.status(400).json({ error: `Level ${l.level}: ${bad.name || 'a person'} needs a valid email.` });
    if (l.level < clean.length && !l.hours) return res.status(400).json({ error: `Level ${l.level}: say after how many hours it moves to level ${l.level + 1}.` });
  }
  const cc = String(req.body?.cc || '').split(/[,;]/).map(s => s.trim()).filter(Boolean);
  const badCc = cc.find(e => !okEmail(e)); if (badCc) return res.status(400).json({ error: `“${badCc}” is not a valid email.` });
  await pool.query('INSERT INTO escalation_matrix (client_code, levels, cc, auto_tat, updated_by) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE levels = VALUES(levels), cc = VALUES(cc), auto_tat = VALUES(auto_tat), updated_by = VALUES(updated_by)',
    [req.params.client, JSON.stringify(clean), cc.join(', ') || null, req.body?.autoTat ? 1 : 0, req.user.id]);
  res.json({ ok: true });
});
escalationsRouter.delete('/escalation-matrix/:client', async (req, res) => {
  if (!CAN_EDIT.includes(req.user.role_id)) return res.status(403).json({ error: 'Your role cannot change escalation matrices.' });
  await pool.query('DELETE FROM escalation_matrix WHERE client_code = ?', [req.params.client]);
  res.json({ ok: true });
});

/* ---------- escalations ---------- */
escalationsRouter.get('/escalations', async (req, res) => {
  const w = [], a = [];
  if (req.query.client) { w.push('e.client_code = ?'); a.push(req.query.client); }
  if (req.query.status) { w.push('e.status = ?'); a.push(req.query.status); }
  const [rows] = await pool.query(`SELECT e.*, u.name raised_by_name FROM escalations e LEFT JOIN app_users u ON u.id = e.raised_by ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY e.status = 'Open' DESC, e.id DESC LIMIT 500`, a);
  const ids = rows.map(r => r.id);
  const [ev] = ids.length ? await pool.query(`SELECT x.*, u.name by_name FROM escalation_events x LEFT JOIN app_users u ON u.id = x.by_user WHERE escalation_id IN (?) ORDER BY x.id DESC`, [ids]) : [[]];
  res.json({ rows: rows.map(r => ({ ...r, events: ev.filter(x => x.escalation_id === r.id) })) });
});

async function raise({ client, cand, candName, category, severity, subject, details, by }) {
  const m = await matrixOf(client);
  if (!m) throw Object.assign(new Error('This client has no escalation matrix yet. Set one up first.'), { status: 400 });
  const id = await tx(async conn => {
    const [r] = await conn.query('INSERT INTO escalations (client_code, cand_id, category, severity, subject, details, level, next_at, raised_by) VALUES (?,?,?,?,?,?,1, IF(? > 0 AND ? > 1, UTC_TIMESTAMP() + INTERVAL ? HOUR, NULL), ?)',
      [client, cand || null, category, severity, subject, details, levelHours(m, 1), maxLevel(m), levelHours(m, 1), by || null]);
    await event(conn, r.insertId, 1, 'Raised', `${severity} · ${category}`, by);
    return r.insertId;
  });
  const [[e]] = await pool.query('SELECT * FROM escalations WHERE id = ?', [id]);
  e.cand_name = candName;
  const mail = await notify(e, m, 1, 'new', by);
  await logMail(pool, e, 1, mail, by);
  return { id, mail };
}
escalationsRouter.post('/escalations', async (req, res) => {
  const b = req.body || {};
  const subject = String(b.subject || '').trim(), details = String(b.details || '').trim();
  if (!b.client) return res.status(400).json({ error: 'Choose the client.', field: 'client' });
  if (!subject) return res.status(400).json({ error: 'Write a short subject.', field: 'subject' });
  if (!details) return res.status(400).json({ error: 'Describe the issue.', field: 'details' });
  try {
    const r = await raise({ client: b.client, cand: b.cand, candName: b.candName, category: String(b.category || 'Other').slice(0, 60), severity: SEV.includes(b.severity) ? b.severity : 'Medium', subject: subject.slice(0, 255), details, by: req.user.id });
    res.json(r);
  } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
});

async function moveUp(e, by, note) {
  const m = await matrixOf(e.client_code); if (!m) return { error: 'The client’s escalation matrix was removed.' };
  const top = maxLevel(m);
  if (e.level >= top) { await pool.query('UPDATE escalations SET next_at = NULL WHERE id = ?', [e.id]); await event(pool, e.id, e.level, 'Top level reached', 'No higher level in the matrix', by); return { top: true }; }
  const lv = e.level + 1, h = levelHours(m, lv);
  await pool.query('UPDATE escalations SET level = ?, next_at = IF(? > 0 AND ? < ?, UTC_TIMESTAMP() + INTERVAL ? HOUR, NULL) WHERE id = ?', [lv, h, lv, top, h, e.id]);
  await event(pool, e.id, lv, by ? 'Escalated manually' : 'Escalated automatically', note || (by ? '' : `Not resolved within ${levelHours(m, e.level)} h at level ${e.level}`), by);
  const mail = await notify({ ...e, level: lv }, m, lv, 'moved', by);
  await logMail(pool, e, lv, mail, by);
  return { level: lv, mail };
}
escalationsRouter.post('/escalations/:id/escalate', async (req, res) => {
  const [[e]] = await pool.query("SELECT * FROM escalations WHERE id = ? AND status = 'Open'", [req.params.id]);
  if (!e) return res.status(404).json({ error: 'Open escalation not found' });
  res.json(await moveUp(e, req.user.id, String(req.body?.note || '')));
});
escalationsRouter.post('/escalations/:id/resolve', async (req, res) => {
  const resolution = String(req.body?.resolution || '').trim();
  if (!resolution) return res.status(400).json({ error: 'Say how it was resolved.' });
  const [[e]] = await pool.query("SELECT * FROM escalations WHERE id = ? AND status = 'Open'", [req.params.id]);
  if (!e) return res.status(404).json({ error: 'Open escalation not found' });
  await pool.query("UPDATE escalations SET status = 'Resolved', resolution = ?, resolved_at = UTC_TIMESTAMP(), next_at = NULL WHERE id = ?", [resolution, e.id]);
  await event(pool, e.id, e.level, 'Resolved', resolution, req.user.id);
  const m = await matrixOf(e.client_code);
  if (m) { const mail = await notify({ ...e, resolution }, m, e.level, 'resolved', req.user.id); await logMail(pool, e, e.level, mail, req.user.id); }
  res.json({ ok: true });
});
escalationsRouter.post('/escalations/:id/cancel', async (req, res) => {
  const [[e]] = await pool.query("SELECT * FROM escalations WHERE id = ? AND status = 'Open'", [req.params.id]);
  if (!e) return res.status(404).json({ error: 'Open escalation not found' });
  await pool.query("UPDATE escalations SET status = 'Cancelled', next_at = NULL WHERE id = ?", [e.id]);
  await event(pool, e.id, e.level, 'Cancelled', String(req.body?.reason || ''), req.user.id);
  res.json({ ok: true });
});

/* ---------- timer: move overdue escalations up; optional automatic TAT-breach escalations ---------- */
let running = false;
export async function escalationTick() {
  if (running) return; running = true;
  try {
    const [due] = await pool.query("SELECT * FROM escalations WHERE status = 'Open' AND next_at IS NOT NULL AND next_at <= UTC_TIMESTAMP() LIMIT 50");
    for (const e of due) await moveUp(e, null).catch(err => console.error('[escalation] move up failed', e.id, err.message));
    /* clients that asked for automatic escalation when a case breaches its TAT */
    const [autos] = await pool.query('SELECT client_code client FROM escalation_matrix WHERE auto_tat = 1');
    for (const a of autos) {
      const [cands] = await pool.query("SELECT rec_key id, name, doc FROM candidates WHERE deleted = 0 AND client_code = ? AND stage = 'Verification'", [a.client]);
      for (const c of cands) {
        const d = JSON.parse(c.doc), late = (d.checks || []).filter(k => +k.pct >= 100 && !/Verified|Negative|Unable|Closed/.test(k.status || ''));
        if (!late.length) continue;
        const [[had]] = await pool.query("SELECT id FROM escalations WHERE cand_id = ? AND category = 'TAT breach' LIMIT 1", [c.id]);
        if (had) continue;
        await raise({ client: a.client, cand: c.id, candName: c.name, category: 'TAT breach', severity: 'High', subject: `TAT breached · ${c.name}`,
          details: `${late.length} ${late.length === 1 ? 'check has' : 'checks have'} passed the agreed TAT:\n${late.map(k => `• ${k.label} — ${k.status} (${k.pct}% of TAT used)`).join('\n')}`, by: null })
          .catch(err => console.error('[escalation] auto raise failed', c.id, err.message));
      }
    }
  } catch (e) { console.error('[escalation] tick failed', e.message); } finally { running = false; }
}
export function startEscalationTimer() {
  setTimeout(escalationTick, 15e3);
  setInterval(escalationTick, Number(process.env.ESCALATION_CHECK_SECONDS || 60) * 1e3);
}
