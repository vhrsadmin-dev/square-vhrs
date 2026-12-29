/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Temporary team changes — Operations → Team Changes, and User Management → Users → Teams.
   Move a person to another team from a start date to an end date (both days included). Their own team is kept
   and comes back automatically after the end date. Kept on the person's Users record:
     tmpTeam   { team, from, to, home, on, by, at, note }   — one at a time
     teamHist  [ { team, home, from, to, by, ended, how } ]  — finished ones, newest first (last 20)
   The server (src/teamtemp.js) starts and ends them on time even when nobody has Square open; the screens apply
   the same rule as they open. Needs the "Temporary team changes" permission (Roles & Permissions). */

const TT_TZ = () => (window.SQ_BRIDGE && SQ_BRIDGE.access && SQ_BRIDGE.access.tz) || 'Asia/Kolkata';
const ttToday = () => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: TT_TZ(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } };
const ttD = d => d ? new Date(`${d}T00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const ttNext = d => { const x = new Date(`${d}T00:00`); x.setDate(x.getDate() + 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const ttMe = () => (window.SQ_BRIDGE && SQ_BRIDGE.user.name) || 'You';
const ttCan = () => typeof rbacAct === 'function' ? rbacAct('teams.temp') : ['superadmin', 'manager', 'teamlead'].includes(S.role);
/* every team a person can be moved to: the staff teams and the verification teams */
const ttTeams = () => [...new Set([...(typeof umTeams === 'function' ? umTeams().map(t => t.name) : []), ...USERS.map(u => u.tmpTeam && u.tmpTeam.on ? u.tmpTeam.home : u.team), ...CHECK_TEAMS.map(t => t.name)].filter(Boolean))].sort((a, b) => a.localeCompare(b));
const ttHome = u => (u.tmpTeam && u.tmpTeam.on ? u.tmpTeam.home : u.team) || '';

/** the same rule as the server: start on the first day, give the own team back after the last day */
function ttApply(u, today = ttToday()) {
  const m = u && u.tmpTeam; if (!m) return false;
  if (!m.to || today > m.to) {
    if (m.on) u.team = m.home || '';
    u.teamHist = [{ team: m.team, home: m.home ?? u.team, from: m.from, to: m.to, by: m.by, ended: today, how: m.on ? 'ended' : 'not started' }, ...(u.teamHist || [])].slice(0, 20);
    delete u.tmpTeam; return true;
  }
  if (!m.on && m.from && today >= m.from) { m.home = u.team || ''; u.team = m.team; m.on = true; return true; }
  return false;
}
const ttSweep = () => { let n = 0; USERS.forEach(u => { if (ttApply(u)) n++; }); if (n) { if (['team-changes', 'users'].includes(S.route)) rerender(); window.SQ_BRIDGE && SQ_BRIDGE.saveNow(); } return n; };
setTimeout(ttSweep, 3000); setInterval(ttSweep, 5 * 60e3);

const ttAudit = (act, obj) => AUDIT.unshift({ t: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ''), user: ttMe(), role: 'Team Changes', act, obj, ip: '—' });

/* Team column (Users list): the team today, and the temporary change */
function ttCell(u) {
  const m = u.tmpTeam;
  if (!m) return esc(u.team || '—');
  return m.on
    ? `${esc(u.team)} ${tchip(`Temporary · until ${ttD(m.to)}`, 'warn')}<div class="faint tiny">Own team: ${esc(m.home || '—')}</div>`
    : `${esc(u.team || '—')}<div class="faint tiny">→ ${esc(m.team)} from ${ttD(m.from)}</div>`;
}

/* the list of changes (current and scheduled) and the finished ones */
function ttSection(full = false) {
  const today = ttToday(), can = ttCan();
  const cur = USERS.filter(u => u.tmpTeam).sort((a, b) => (b.tmpTeam.on - a.tmpTeam.on) || a.tmpTeam.from.localeCompare(b.tmpTeam.from));
  const hist = USERS.flatMap(u => (u.teamHist || []).map(h => ({ ...h, name: u.name }))).sort((a, b) => String(b.ended).localeCompare(String(a.ended))).slice(0, 30);
  const st = m => m.on ? (m.to === today ? tchip('Ends today', 'warn') : tchip('Active', 'ok')) : tchip(`Starts ${ttD(m.from)}`, 'info');
  const rows = cur.map(u => { const m = u.tmpTeam;
    return `<tr><td data-l="Person">${person(u.name, esc(u.role || ''))}</td><td data-l="Own team">${esc(m.on ? m.home : u.team || '—')}</td><td data-l="Temporary team"><b>${esc(m.team)}</b></td>
      <td data-l="Dates" class="small">${ttD(m.from)} – ${ttD(m.to)}<div class="faint tiny">own team back on ${ttD(ttNext(m.to))}</div></td><td data-l="Status">${st(m)}</td>
      <td data-l="" class="small faint">${esc(m.note || '')}<div class="tiny">by ${esc(m.by || '—')}</div></td>
      <td>${can ? `<span class="row tight nowr">${btn('Edit', { c: 'xs', ic: 'pencil', act: 'ttEdit', data: `data-id="${u.id}"` })}${btn(m.on ? 'End now' : 'Cancel', { c: 'xs', act: 'ttEnd', data: `data-id="${u.id}"` })}</span>` : ''}</td></tr>`; }).join('');
  const add = can ? btn('Temporary team change', { c: full ? 'primary' : 'sm', ic: 'shuffle', act: 'ttEdit' }) : '';
  return `<div class="${full ? '' : 'card-b'} tt-sec"><div class="row between u-mb-3" style="flex-wrap:wrap;gap:8px"><div><h3>Temporary team changes</h3><p class="faint small">Move a person to another team for set dates. Their own team comes back automatically the day after the end date.</p></div>${full ? '' : add}</div>
    ${cur.length ? `<div class="tbl-wrap card u-no-shadow"><table class="t stack-sm"><thead><tr><th>Person</th><th>Own team</th><th>Temporary team</th><th>Dates</th><th>Status</th><th>Reason</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<div class="card u-no-shadow">${empty('No temporary team changes', can ? 'Use “Temporary team change” to move someone for a few days or weeks.' : 'Changes made by team leads and managers show here.', 'shuffle')}</div>`}
    ${hist.length ? `<details class="u-mt-3"><summary class="small"><b>Finished changes</b> · ${hist.length}</summary><div class="tbl-wrap card u-no-shadow u-mt-6px"><table class="t stack-sm"><thead><tr><th>Person</th><th>Temporary team</th><th>Own team</th><th>Dates</th><th>Ended</th></tr></thead><tbody>
      ${hist.map(h => `<tr><td data-l="Person">${esc(h.name)}</td><td data-l="Temporary team">${esc(h.team)}</td><td data-l="Own team">${esc(h.home || '—')}</td><td data-l="Dates" class="small">${ttD(h.from)} – ${ttD(h.to)}</td><td data-l="Ended" class="small">${ttD(h.ended)} · ${esc(h.how || '')}</td></tr>`).join('')}</tbody></table></div></details>` : ''}</div>`;
}

/* Operations → Team Changes */
NAV.find(g => g.g === 'Operations')?.items.push(['team-changes', 'Team Changes', 'shuffle', [...R_TL]]);
TITLES['team-changes'] = ['Team Changes', 'Operations'];
NAV_DESC['team-changes'] = 'Move a person to another team for set dates. Their own team comes back automatically.';
VIEWS['team-changes'] = () => `${head('Team Changes', NAV_DESC['team-changes'], ttCan() ? btn('Temporary team change', { c: 'primary fx-cta', ic: 'shuffle', act: 'ttEdit' }) : '')}<div class="card"><div class="card-b">${ttSection(true)}</div></div>`;

/* new or edit */
ACT.ttEdit = el => {
  if (!ttCan()) { toast('You don’t have permission to change teams', 'warn'); return; }
  const u = el && el.dataset && el.dataset.id ? USERS.find(x => x.id === el.dataset.id) : null, m = u && u.tmpTeam;
  const today = ttToday(), people = USERS.filter(x => !/Disabled|Inactive/.test(x.status || '') && (!x.tmpTeam || x === u));
  modal(m ? `Change · ${esc(u.name)}` : 'Temporary team change', `<div class="form-grid">
     ${field('Person', u ? inp({ v: `${u.name} · own team ${ttHome(u) || '—'}`, ro: true }) : sel([['', 'Choose a person'], ...people.map(x => [x.id, `${x.name} · ${x.team || 'no team'}`])], { id: 'ttWho', attr: 'data-change="ttWhoPick"' }), { req: true })}
     ${field('Temporary team', sel([['', 'Choose a team'], ...ttTeams().map(t => [t, t])], { id: 'ttTeam', v: m ? m.team : '' }), { req: true })}
     ${field('From', `<input class="input" type="date" id="ttFrom" value="${esc(m ? m.from : today)}" ${m && m.on ? `max="${today}"` : ''}>`, { req: true, hint: 'The first day in the temporary team.' })}
     ${field('To', `<input class="input" type="date" id="ttTo" min="${today}" value="${esc(m ? m.to : '')}">`, { req: true, hint: 'The last day. Their own team comes back the day after.' })}
    </div>${field('Reason', inp({ id: 'ttNote', v: m ? m.note : '', ph: 'e.g. covering for leave in Verification B' }), { full: true })}
    <p class="small faint u-mt-3" id="ttHint"></p><p class="small" id="ttErr" role="alert" style="color:var(--bad)"></p>`,
    { sub: 'Their own team is kept and comes back automatically.', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn(m ? 'Save change' : 'Move temporarily', { c: 'primary', act: 'ttSave', data: u ? `data-id="${u.id}"` : '' })}` });
};
ACT.ttWhoPick = () => { const u = USERS.find(x => x.id === $('#ttWho').value); $('#ttHint').textContent = u ? `Own team: ${ttHome(u) || 'none'}.` : ''; };
ACT.ttSave = el => {
  const err = $('#ttErr'), today = ttToday();
  const u = USERS.find(x => x.id === (el.dataset.id || ($('#ttWho') || {}).value));
  const team = $('#ttTeam').value, from = $('#ttFrom').value, to = $('#ttTo').value, note = $('#ttNote').value.trim();
  const bad = (t, f) => { err.textContent = t; if (f) $(f).focus(); };
  if (!u) return bad('Choose the person.', '#ttWho');
  if (!team) return bad('Choose the temporary team.', '#ttTeam');
  if (team === ttHome(u)) return bad(`${u.name} is already in ${team}. Choose another team.`, '#ttTeam');
  if (!from || !to) return bad('Enter both dates.', from ? '#ttTo' : '#ttFrom');
  if (to < from) return bad('The end date is before the start date.', '#ttTo');
  if (to < today) return bad('The end date has already passed.', '#ttTo');
  if (u.tmpTeam && !el.dataset.id) return bad(`${u.name} already has a temporary team change. Edit that one.`);
  const was = u.tmpTeam ? { ...u.tmpTeam } : null;
  if (was && was.on) u.team = was.home || '';                       // start again from the own team
  u.tmpTeam = { team, from, to, home: u.team || '', on: false, by: was ? was.by : ttMe(), at: was ? was.at : new Date().toISOString(), note, ...(was ? { edited: ttMe() } : {}) };
  ttApply(u, today);
  ttAudit(was ? 'team.temp.update' : 'team.temp.create', `${u.name} · ${u.tmpTeam.home || '—'} → ${team} · ${from} to ${to}`);
  closeAll(); rerender();
  toast(`${esc(u.name)} ${u.tmpTeam.on ? 'is now' : 'moves'} in ${esc(team)}${u.tmpTeam.on ? '' : ` from ${ttD(from)}`} until ${ttD(to)} · ${esc(u.tmpTeam.home || 'no team')} again from ${ttD(ttNext(to))}`);
  SQ_BRIDGE.saveNow();
};
ACT.ttEnd = el => {
  const u = USERS.find(x => x.id === el.dataset.id), m = u && u.tmpTeam; if (!m) return;
  cstConfirm(m.on ? 'End the temporary team change now?' : 'Cancel this temporary team change?', m.on ? `<b>${esc(u.name)}</b> goes back to <b>${esc(m.home || 'no team')}</b> today.` : `<b>${esc(u.name)}</b> will not move to ${esc(m.team)}.`, m.on ? 'End now' : 'Cancel change', () => {
    if (m.on) u.team = m.home || '';
    u.teamHist = [{ team: m.team, home: m.home ?? u.team, from: m.from, to: m.to, by: m.by, ended: ttToday(), how: m.on ? `ended early by ${ttMe()}` : `cancelled by ${ttMe()}` }, ...(u.teamHist || [])].slice(0, 20);
    delete u.tmpTeam;
    ttAudit('team.temp.end', `${u.name} · ${m.team} → ${m.home || '—'}`);
    closeAll(); rerender(); toast(m.on ? `${esc(u.name)} is back in ${esc(u.team || 'no team')}` : 'Change cancelled'); SQ_BRIDGE.saveNow();
  });
};
