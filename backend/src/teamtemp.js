/*
 * Temporary team changes (User Management → Teams, and Operations → Team Changes).
 *
 * Kept on the person's Users record:
 *   tmpTeam   { team, from: 'YYYY-MM-DD', to: 'YYYY-MM-DD', home, on, by, at, note }   — one at a time
 *   teamHist  [ { team, home, from, to, by, ended, how } ]                                — finished ones (newest first, last 20)
 * From the start date the person is in `team` (their own team is kept in `home`); after the end date `home` comes back.
 * Dates are whole days in APP_TZ (default Asia/Kolkata) and include both the start and the end day.
 * The screens apply the same rule when they open; this sweep makes it happen on time even when nobody has Square open.
 */
import { pool } from './db.js';

export const todayIn = (tz = process.env.APP_TZ || 'Asia/Kolkata') => {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  catch { return new Date().toISOString().slice(0, 10); }
};

/** apply the dates to one Users record; true when it changed */
export function applyTempTeam(u, today = todayIn()) {
  const m = u && u.tmpTeam;
  if (!m || typeof m !== 'object') return false;
  if (!m.to || today > m.to) {
    if (m.on) u.team = m.home || '';
    u.teamHist = [{ team: m.team, home: m.home ?? u.team, from: m.from, to: m.to, by: m.by, ended: today, how: m.on ? 'ended' : 'not started' }, ...(Array.isArray(u.teamHist) ? u.teamHist : [])].slice(0, 20);
    delete u.tmpTeam;
    return true;
  }
  if (!m.on && m.from && today >= m.from) { m.home = u.team || ''; u.team = m.team; m.on = true; return true; }
  return false;
}

/** fields a person with only "Temporary team changes" may change on someone's Users record */
export const TEMP_FIELDS = ['team', 'tmpTeam', 'teamHist'];

export async function sweepTempTeams() {
  const today = todayIn();
  const [rows] = await pool.query("SELECT rec_key, doc FROM staff WHERE deleted = 0 AND doc LIKE '%\"tmpTeam\"%'");
  let changed = 0;
  for (const r of rows) {
    let d; try { d = JSON.parse(r.doc); } catch { continue; }
    if (!applyTempTeam(d, today)) continue;
    const [x] = await pool.query('UPDATE staff SET doc = ? WHERE rec_key = ? AND doc = ?', [JSON.stringify(d), r.rec_key, r.doc]);   // skipped if someone saved it meanwhile
    changed += x.affectedRows;
  }
  if (changed) console.log(`[teams] ${changed} temporary team change(s) started or ended`);
  return changed;
}

export function startTempTeamTimer(minutes = 10) {
  const run = () => sweepTempTeams().catch(e => console.warn('[teams] sweep failed:', e.message));
  setTimeout(run, 5000);
  setInterval(run, minutes * 60e3).unref();
}
