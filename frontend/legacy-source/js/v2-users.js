/* Master Setup → User Management: the Users and Roles & Permissions sections, each with its own tabs.
   The Add button in the page heading follows the selected tab.
   User Management:      Internal users · Client users · Teams
   Roles & Permissions:  Roles · Permission matrix · Pending changes · Access review */

/* teams (persisted list); starts from the teams people are already in */
const TEAMS = [];
const PERM_PENDING = [];               // proposed permission changes waiting for a second person (maker-checker)
const ACCESS_REVIEW = {};              // { [quarter]: { [userId]: 'Keep' | 'Change role' | 'Remove access' }, done: {...} }
const ROLE_DESC = {
  'Super Admin': 'Everything, including security settings and permission approvals.', Manager: 'Runs operations and clients; approves reports and permission changes.',
  'Team Lead': 'Leads a verification team: allocation, escalations, reviews.', CRT: 'Client relationship team: clients, candidates, insufficiencies.',
  'Data Entry': 'Collects documents and fills check forms.', QC: 'Reviews completed checks before reports go out.', Executive: 'Verifies checks assigned to them.',
  'Client Admin': 'Client portal: the whole organisation’s candidates and reports.', 'Client User': 'Client portal: only the candidates they submitted.',
};
const AR_Q = (() => { const d = new Date(), q = Math.floor(d.getMonth() / 3) + 1; return `Q${q} ${d.getFullYear()}`; })();
const umIsMgr = () => (typeof rbacAct === 'function' ? rbacAct('users.manage') : ['superadmin', 'manager'].includes((window.SQ_BRIDGE && SQ_BRIDGE.user.role) || S.role));   // Roles & Permissions → Manage users and teams

const UM_PEOPLE = ['users', 'clientusers', 'teams'], UM_ACCESS = ['roles', 'useraccess', 'matrix', 'pending', 'review'];
NAV_AT.users = ['users', 'users', [...UM_PEOPLE, ...UM_ACCESS]];
delete NAV_AT.roles;

const UM_ADD = {
  users: ['Invite user', 'user-plus', 'inviteUser'], clientusers: ['Add client user', 'user-plus', 'cuNew'], teams: ['Add team', 'plus', 'teamEdit'],
  roles: ['Add role', 'plus', 'roleNew'], useraccess: ['Refresh', 'refresh-cw', 'rbRefresh'], matrix: ['Propose change', 'pencil', 'permChange'], pending: ['Propose change', 'pencil', 'permChange'], review: ['Complete review', 'badge-check', 'arComplete'],
};
const umTeams = () => { if (!TEAMS.length) [...new Set(USERS.map(u => u.team).filter(Boolean))].forEach(n => TEAMS.push({ name: n, lead: (USERS.find(u => u.team === n && /Lead|Manager|Super/.test(u.role)) || {}).name || '', desc: '' })); return TEAMS; };

/* Users and Roles & Permissions sections of the one User Management page (v2-usermgmt.js puts the page together).
   side: 'people' (Internal users · Client users · Teams) or 'access' (Roles · Permission matrix · Pending changes · Access review) */
const umUsersPart = side => {
  const roleSide = side === 'access', set = roleSide ? UM_ACCESS : UM_PEOPLE;
  const t = set.includes(S.tab.users) ? S.tab.users : set[0];
  S.tab.users = t;
  const [al, ai, aa] = UM_ADD[t];
  const add = (roleSide ? (typeof rbacAct === 'function' ? rbacAct('roles.manage') : umIsMgr()) : umIsMgr()) ? btn(al, { c: t === 'useraccess' ? '' : 'primary', ic: ai, act: aa, dis: t === 'review' && !arAllDecided() }) : '';
  const items = roleSide
    ? [['roles', 'Roles', PERM_ROLES.length], ['useraccess', 'Access by user'], ['matrix', 'Permission matrix'], ['pending', 'Pending changes', PERM_PENDING.filter(p => p.st === 'Pending').length || null], ['review', 'Access review']]
    : [['users', 'Internal users', USERS.length], ['clientusers', 'Client users', CU.rows ? CU.rows.length : null], ['teams', 'Teams', umTeams().length]];
  const body = { users: umInternal, clientusers: umClientUsers, teams: umTeamsView, roles: umRoles, useraccess: () => (typeof umUserAccess === 'function' ? umUserAccess() : ''), matrix: umMatrix, pending: umPending, review: umReview }[t]();
  return { add, html: `<div class="card u-overflow-hidden">${tabsHTML(items, t, 'users', 'pad')}${body}</div>` };
};

/* ---------- Internal users (existing table) ---------- */
const umInternal = () => `<div style="padding:0">${table('usersT', { key: 'id', rows: USERS, open: 'editUser', filters: [{ k: 'role', l: 'Role', opts: [...new Set(USERS.map(u => u.role))] }, { k: 'team', l: 'Team', opts: umTeams().map(t => t.name) }, { k: 'status', l: 'Status', opts: [...new Set(USERS.map(u => u.status))] }],
  cols: [{ k: 'name', l: 'User', r: u => person(u.name, u.email) }, { k: 'role', l: 'Role', r: u => tchip(u.role, 'accent') }, { k: 'team', l: 'Team', r: u => (typeof ttCell === 'function' ? ttCell(u) : esc(u.team || '')) }, { k: 'skill', l: 'Skill', r: u => `<span class="small">${u.skill || '—'}</span>` },
    { k: 'cap', l: 'Capacity', r: u => u.cap ? `${u.load}/${u.cap}` : '—', cls: 'num' }, { k: 'mfa', l: 'MFA', r: u => u.mfa ? tchip('On', 'ok') : tchip('Off', 'bad') },
    { k: 'status', l: 'Status', r: u => tchip(u.status, u.status === 'Active' ? 'ok' : u.status === 'On Leave' ? 'pause' : '') }, { k: 'last', l: 'Last sign-in', r: u => `<span class="small faint">${esc(u.last || '—')}</span>` },
    { k: 'act', l: '', sort: false, r: u => `<span class="row tight nowr">${umIsMgr() ? btn('Edit', { c: 'xs', ic: 'pencil', act: 'editUser', data: `data-id="${u.id}"` }) : ''}${typeof rbacAct === 'function' && rbacAct('roles.manage') ? btn('Access', { c: 'xs', ic: 'key-round', act: 'rbUserFor', data: `data-id="${u.id}"` }) : ''}</span>` }] })}</div>`;

/* ---------- Client users: client portal accounts (server) ---------- */
const CU = { rows: null, err: '' };
const cuLoad = async () => { try { CU.rows = (await SQ_BRIDGE.api('/accounts/client-users')).rows; CU.err = ''; } catch (e) { CU.err = e.message; CU.rows = []; } if (S.route === 'users' && S.tab.users === 'clientusers') rerender(); };
const umClientUsers = () => {
  if (!CU.rows) { cuLoad(); return `<div class="card-b faint small">Loading client users…</div>`; }
  if (CU.err) return `<div class="card-b"><div class="callout bad">${ic('circle-x')}<div>${esc(CU.err)}</div></div></div>`;
  const rows = CU.rows.map(u => ({ ...u, clientName: (clientBy(u.client) || {}).name || u.client, roleL: u.role === 'clientadmin' ? 'Client Admin' : 'Client User', st: u.active ? 'Active' : 'Disabled' }));
  return `<div style="padding:0">${table('cuT', { key: 'id', rows, filters: [{ k: 'clientName', l: 'Client', opts: [...new Set(rows.map(r => r.clientName))].sort() }, { k: 'roleL', l: 'Role', opts: ['Client Admin', 'Client User'] }, { k: 'st', l: 'Status', opts: ['Active', 'Disabled'] }],
    cols: [{ k: 'name', l: 'User', r: u => person(u.name, u.email) }, { k: 'clientName', l: 'Client' }, { k: 'roleL', l: 'Role', r: u => tchip(u.roleL, 'accent') },
      { k: 'lastLogin', l: 'Last sign-in', r: u => `<span class="small faint">${u.lastLogin ? fmtDs(new Date(String(u.lastLogin).replace(' ', 'T') + 'Z')) : 'Never'}</span>` },
      { k: 'st', l: 'Status', r: u => tchip(u.st, u.active ? 'ok' : '') },
      { k: 'act', l: '', sort: false, r: u => btn('Edit', { c: 'xs', ic: 'pencil', act: 'cuEdit', data: `data-id="${u.id}"` }) }] })}</div>`;
};
ACT.cuNew = () => modal('Add client user', `<div class="form-grid">${field('Full name', inp({ id: 'cuName' }), { req: true })}${field('Email', inp({ id: 'cuEmail', t: 'email' }), { req: true })}${field('Client', sel(CLIENTS.filter(c => c.status !== 'Prospect').map(c => [c.code, c.name]), { id: 'cuClient' }), { req: true })}${field('Role', sel([['clientadmin', 'Client Admin — whole organisation'], ['clientuser', 'Client User — own submissions']], { id: 'cuRole' }))}</div><p class="small" id="cuErr" role="alert" style="color:var(--bad);margin-top:8px"></p>`,
  { sub: 'They sign in to the client portal with a temporary password.', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Add user', { c: 'primary', act: 'cuSave' })}` });
ACT.cuSave = async el => {
  const body = { name: $('#cuName').value, email: $('#cuEmail').value, client: $('#cuClient').value, role: $('#cuRole').value };
  el.disabled = true;
  try { const r = await SQ_BRIDGE.api('/accounts/client-users', { method: 'POST', body }); closeAll(); CU.rows = null; rerender(); SQ_BRIDGE.showTempPasswords([r], 'Client portal account created'); }
  catch (e) { el.disabled = false; $('#cuErr').textContent = e.message; if (e.body && e.body.field) $(`#cu${e.body.field[0].toUpperCase()}${e.body.field.slice(1)}`)?.focus(); }
};
ACT.cuEdit = el => { const u = CU.rows.find(x => String(x.id) === el.dataset.id); if (!u) return;
  modal(`Edit · ${esc(u.name)}`, `<div class="form-grid">${field('Name', inp({ id: 'cueName', v: u.name }))}${field('Role', sel([['clientadmin', 'Client Admin'], ['clientuser', 'Client User']], { id: 'cueRole', v: u.role }))}${field('Status', sel([['1', 'Active'], ['0', 'Disabled']], { id: 'cueAct', v: u.active ? '1' : '0' }))}${field('Client', inp({ v: (clientBy(u.client) || {}).name || u.client, ro: true }))}</div><div class="callout u-mt-3">${ic('info')}<div>Disabled users cannot sign in.</div></div>`,
    { sub: esc(u.email), foot: `<button class="btn ghost" data-act="cuReset" data-id="${u.id}" style="margin-right:auto">${ic('key-round', 'sm')}Reset password</button><button class="btn" data-act="closeAll">Cancel</button>${btn('Save changes', { c: 'primary', act: 'cuEditSave', data: `data-id="${u.id}"` })}` }); };
ACT.cuEditSave = async el => { try { await SQ_BRIDGE.api(`/accounts/client-users/${el.dataset.id}`, { method: 'PATCH', body: { name: $('#cueName').value, role: $('#cueRole').value, active: $('#cueAct').value === '1' } }); closeAll(); CU.rows = null; rerender(); toast('Client user updated'); } catch (e) { toast(esc(e.message), 'bad'); } };
ACT.cuReset = async el => { closeAll(); try { const r = await SQ_BRIDGE.api(`/accounts/client-users/${el.dataset.id}/reset-password`, { method: 'POST' }); SQ_BRIDGE.showTempPasswords([r], 'Password reset'); } catch (e) { toast(esc(e.message), 'bad'); } };

/* ---------- Teams ---------- */
const umTeamsView = () => {
  const rows = umTeams().map(t => { const m = USERS.filter(u => u.team === t.name); return { ...t, n: m.length, active: m.filter(u => u.status === 'Active').length, cap: m.reduce((a, u) => a + (+u.cap || 0), 0), load: m.reduce((a, u) => a + (+u.load || 0), 0), members: m.map(u => u.name).join(', ') }; });
  return `<div style="padding:0">${table('teamsT', { key: 'name', rows, open: 'teamEdit', cols: [
    { k: 'name', l: 'Team', r: t => `<b>${esc(t.name)}</b>${t.desc ? `<div class="faint tiny">${esc(t.desc)}</div>` : ''}` }, { k: 'lead', l: 'Lead', r: t => t.lead ? person(t.lead) : '<span class="faint small">—</span>' },
    { k: 'n', l: 'Members', cls: 'num', r: t => `${t.n}${t.n !== t.active ? `<span class="faint tiny"> · ${t.active} active</span>` : ''}` },
    { k: 'load', l: 'Workload', r: t => t.cap ? `<div style="min-width:110px">${bar(Math.round(t.load / t.cap * 100), t.load / t.cap > .9 ? 'bad' : t.load / t.cap > .75 ? 'warn' : 'ok')}<span class="tiny faint">${t.load} / ${t.cap} cases</span></div>` : '<span class="faint small">—</span>', sv: t => t.cap ? t.load / t.cap : 0 },
    { k: 'members', l: 'People', r: t => `<span class="small">${esc(t.members || '—')}</span>` },
    { k: 'act', l: '', sort: false, r: t => umIsMgr() ? btn('Edit', { c: 'xs', ic: 'pencil', act: 'teamEdit', data: `data-id="${esc(t.name)}"` }) : '' }] })}</div>${typeof ttSection === 'function' ? ttSection() : ''}`;
};
ACT.teamEdit = el => { const t = el && el.dataset && el.dataset.id ? umTeams().find(x => x.name === el.dataset.id) : null;
  modal(t ? `Edit team · ${esc(t.name)}` : 'Add team', `<div class="form-grid">${field('Team name', inp({ id: 'tmName', v: t ? t.name : '' }), { req: true })}${field('Team lead', sel([['', '—'], ...USERS.filter(u => u.status !== 'Disabled').map(u => [u.name, `${u.name} · ${u.role}`])], { id: 'tmLead', v: t ? t.lead : '' }))}</div>${field('What the team does', inp({ id: 'tmDesc', v: t ? t.desc : '' }), { full: true })}<div class="u-mt-3">${field('Members', `<div class="grid g3" style="gap:6px;max-height:220px;overflow:auto">${USERS.map(u => `<label class="small row tight"><input type="checkbox" class="tm-m" value="${u.id}" ${t && u.team === t.name ? 'checked' : ''}>${esc(u.name)} <span class="faint tiny">${esc(u.team || '')}</span></label>`).join('')}</div>`, { full: true, hint: 'Ticking someone moves them to this team.' })}</div><p class="small" id="tmErr" role="alert" style="color:var(--bad)"></p>`,
    { foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn(t ? 'Save team' : 'Add team', { c: 'primary', act: 'teamSave', data: t ? `data-id="${esc(t.name)}"` : '' })}` }); };
ACT.teamSave = el => {
  const name = $('#tmName').value.trim(), was = el.dataset.id; if (!name) { $('#tmErr').textContent = 'Enter the team name.'; return; }
  if (name !== was && umTeams().some(x => x.name.toLowerCase() === name.toLowerCase())) { $('#tmErr').textContent = 'A team with this name already exists.'; return; }
  let t = was && umTeams().find(x => x.name === was); if (!t) { t = {}; TEAMS.push(t); }
  const picked = new Set($$('.tm-m:checked').map(x => x.value));
  USERS.forEach(u => { if (picked.has(u.id)) u.team = name; else if (was && u.team === was) u.team = ''; });
  Object.assign(t, { name, lead: $('#tmLead').value, desc: $('#tmDesc').value.trim() });
  closeAll(); rerender(); toast(`${esc(name)} saved`); SQ_BRIDGE.saveNow();
};

/* ---------- Roles ---------- */
const umRoles = () => {
  const count = r => USERS.filter(u => u.role === r || (r === 'QC' && u.role === 'QC Team Lead')).length;
  return `<div class="card-b"><div class="grid g3">${PERM_ROLES.map((r, i) => { const custom = i >= 9, client = /^Client/.test(r);
    const grants = PERMS.filter(p => p[i + 1] && p[i + 1] !== 'No').length;
    return `<div class="check-card"><div class="ct"><span class="li-ic ${client ? 'teal' : 'accent'}">${ic(client ? 'building-2' : custom ? 'user-cog' : 'key-round')}</span><div class="grow"><b>${esc(r)}</b><div class="faint tiny">${esc((ROLE_DESC[r] || (PERM_PENDING.find(x => x.newRole === r) || {}).desc || 'Custom role'))}</div></div></div>
      <div class="row between u-mt-6px"><span class="small">${client ? 'Client portal' : `${count(r)} ${count(r) === 1 ? 'person' : 'people'}`} · ${grants} of ${PERMS.length} areas</span>${tchip(custom ? 'Custom' : 'System', custom ? 'info' : '')}</div>
      <div class="row end u-mt-6px" style="gap:6px">${btn('View permissions', { c: 'xs', act: 'roleView', data: `data-i="${i}"` })}${typeof rbacAct === 'function' && rbacAct('roles.manage') ? btn('Edit access', { c: 'xs', ic: 'key-round', act: 'rbRoleEdit', data: `data-name="${esc(r)}"` }) : ''}</div></div>`; }).join('')}</div></div>`;
};
ACT.roleView = el => { S.tab.users = 'matrix'; S.permRole = +el.dataset.i; rerender(); };
ACT.roleNew = () => modal('Add role', `<div class="form-grid">${field('Role name', inp({ id: 'rlName', ph: 'e.g. Senior Executive' }), { req: true })}${field('Start from', sel(PERM_ROLES.map((r, i) => [i, r]), { id: 'rlBase', v: '6' }), { hint: 'Copies that role’s permissions; adjust them in the matrix.' })}</div>${field('What this role is for', inp({ id: 'rlDesc' }), { full: true })}<p class="small" id="rlErr" role="alert" style="color:var(--bad)"></p>`,
  { foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Add role', { c: 'primary', act: 'roleSave' })}` });
ACT.roleSave = () => {
  const name = $('#rlName').value.trim(), base = +$('#rlBase').value, err = $('#rlErr');
  if (!name) { err.textContent = 'Enter the role name.'; return; }
  if (PERM_ROLES.some(r => r.toLowerCase() === name.toLowerCase())) { err.textContent = 'This role already exists.'; return; }
  PERM_ROLES.push(name); PERMS.forEach(row => row.push(row[base + 1]));
  ROLE_DESC[name] = $('#rlDesc').value.trim() || `Based on ${PERM_ROLES[base]}`;
  PERM_PENDING.unshift({ id: `PC-${Date.now().toString(36)}`, newRole: name, desc: ROLE_DESC[name], st: 'Info', by: vaMe(), at: new Date().toISOString(), note: `Role added, based on ${PERM_ROLES[base]}` });
  AUDIT.unshift({ t: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ''), user: vaMe(), role: 'Roles & Permissions', act: 'role.create', obj: `${name} (from ${PERM_ROLES[base]})`, ip: '—', sens: true });
  closeAll(); S.tab.users = 'roles'; rerender(); toast(`${esc(name)} added · adjust its permissions in the matrix`); SQ_BRIDGE.saveNow();
};

/* ---------- Permission matrix + maker-checker changes ---------- */
const umMatrix = () => { const hi = S.permRole;
  return `<div class="tbl-wrap"><table class="t matrix"><thead><tr><th>Area</th>${PERM_ROLES.map((r, i) => `<th style="${i === hi ? 'background:var(--accent-soft)' : ''}">${esc(r)}</th>`).join('')}</tr></thead><tbody>${PERMS.map((row, ri) => `<tr><td><b class="small">${esc(row[0])}</b></td>${row.slice(1).map((v, ci) => { const pend = PERM_PENDING.find(p => p.st === 'Pending' && p.row === ri && p.col === ci);
    return `<td class="small" style="white-space:normal;min-width:96px;${ci === hi ? 'background:var(--accent-soft)' : ''}">${v === 'No' ? '<span class="faint">—</span>' : v === 'Yes' || v === 'CRUD' || v === 'Full' || v === 'All' ? `<span style="color:var(--ok);font-weight:600">${esc(v)}</span>` : esc(v)}${pend ? `<div>${tchip(`→ ${pend.to}`, 'warn')}</div>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`; };
ACT.permChange = () => modal('Propose permission change', `<div class="form-grid">${field('Role', sel(PERM_ROLES.map((r, i) => [i, r]), { id: 'pcRole', v: S.permRole != null ? String(S.permRole) : '0', attr: 'data-change="pcPick"' }))}${field('Area', sel(PERMS.map((p, i) => [i, p[0]]), { id: 'pcArea', attr: 'data-change="pcPick"' }))}${field('Current', inp({ id: 'pcCur', v: PERMS[0][1 + (S.permRole || 0)], ro: true }))}${field('Change to', inp({ id: 'pcTo', ph: 'e.g. View, Own team, CRUD, No' }), { req: true })}<div class="full">${field('Why', ta({ id: 'pcWhy' }), { req: true })}</div></div><div class="callout warn u-mt-3">${ic('key-round')}<div>Another Super Admin or Manager must approve it before it applies.</div></div><p class="small" id="pcErr" role="alert" style="color:var(--bad)"></p>`,
  { foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Submit for approval', { c: 'primary', act: 'pcSave' })}` });
ACT.pcPick = () => { $('#pcCur').value = PERMS[+$('#pcArea').value][1 + +$('#pcRole').value]; };
ACT.pcSave = () => {
  const row = +$('#pcArea').value, col = +$('#pcRole').value, to = $('#pcTo').value.trim(), why = $('#pcWhy').value.trim(), err = $('#pcErr');
  if (!to) { err.textContent = 'Enter the new value.'; return; } if (to === PERMS[row][col + 1]) { err.textContent = 'That is already the current value.'; return; } if (!why) { err.textContent = 'Say why the change is needed.'; return; }
  if (PERM_PENDING.some(p => p.st === 'Pending' && p.row === row && p.col === col)) { err.textContent = 'A change for this cell is already waiting for approval.'; return; }
  PERM_PENDING.unshift({ id: `PC-${Date.now().toString(36)}`, row, col, area: PERMS[row][0], role: PERM_ROLES[col], from: PERMS[row][col + 1], to, why, by: vaMe(), at: new Date().toISOString(), st: 'Pending' });
  closeAll(); S.tab.users = 'pending'; rerender(); toast('Submitted · waiting for a second approver'); SQ_BRIDGE.saveNow();
};
const umPending = () => { const L = PERM_PENDING.filter(p => p.row != null);
  return L.length ? `<div class="card-b"><div class="col">${L.map(p => `<div class="check-card"><div class="row between" style="flex-wrap:wrap;gap:8px"><div><b>${esc(p.role)} · ${esc(p.area)}</b><div class="small u-mt-6px">${esc(p.from)} → <b>${esc(p.to)}</b></div><div class="faint small u-mt-6px">“${esc(p.why)}” — ${esc(p.by)} · ${fmtDs(new Date(p.at))}${p.dec ? ` · ${esc(p.st)} by ${esc(p.dec)}` : ''}</div></div>
    ${p.st === 'Pending' ? `<div class="row tight">${p.by === vaMe() ? '<span class="faint small">You proposed this — another approver must decide</span>' : `${btn('Reject', { c: 'sm', act: 'pcDecide', data: `data-id="${p.id}" data-v="Rejected"` })}${btn('Approve', { c: 'sm primary', act: 'pcDecide', data: `data-id="${p.id}" data-v="Approved"` })}`}</div>` : tchip(p.st, p.st === 'Approved' ? 'ok' : 'bad')}</div></div>`).join('')}</div></div>`
    : `<div class="card-b">${empty('No permission changes', 'Proposed changes wait here for a second person to approve.', 'key-round')}</div>`; };
ACT.pcDecide = el => { const p = PERM_PENDING.find(x => x.id === el.dataset.id); if (!p || p.by === vaMe()) return;
  p.st = el.dataset.v; p.dec = vaMe(); p.decAt = new Date().toISOString();
  if (p.st === 'Approved') PERMS[p.row][p.col + 1] = p.to;
  AUDIT.unshift({ t: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ''), user: vaMe(), role: 'Roles & Permissions', act: `permission.${p.st.toLowerCase()}`, obj: `${p.role} · ${p.area}: ${p.from} → ${p.to}`, ip: '—', sens: true });
  rerender(); toast(`Change ${p.st.toLowerCase()}`); SQ_BRIDGE.saveNow(); };

/* ---------- Access review (this quarter) ---------- */
const arCur = () => (ACCESS_REVIEW[AR_Q] = ACCESS_REVIEW[AR_Q] || {});
const arAllDecided = () => USERS.every(u => arCur()[u.id]) && !arCur()._done;
const umReview = () => { const R = arCur(), n = USERS.filter(u => R[u.id]).length;
  return `<div class="card-b"><div class="row between u-mb-3" style="flex-wrap:wrap;gap:10px"><div><h3>${AR_Q} access review</h3><p class="faint small">${R._done ? `Completed by ${esc(R._done.by)} on ${fmtDs(new Date(R._done.at))}` : `${n} of ${USERS.length} people reviewed`}</p></div><div style="width:220px">${bar(Math.round(n / USERS.length * 100), R._done ? 'ok' : '')}</div></div>
  <div class="tbl-wrap card u-no-shadow"><table class="t stack-sm"><thead><tr><th>Person</th><th>Role</th><th>Last sign-in</th><th>Flags</th><th>Decision</th></tr></thead><tbody>${USERS.map(u => { const flags = [!u.mfa && 'MFA off', /Disabled|Inactive/.test(u.status) && 'Disabled', /day|week|month/.test(u.last || '') && /[3-9]\d|1\d\d/.test(u.last) && 'Idle'].filter(Boolean);
    return `<tr><td data-l="Person">${person(u.name, u.team)}</td><td data-l="Role">${esc(u.role)}</td><td data-l="Last sign-in" class="small faint">${esc(u.last || '—')}</td><td data-l="Flags">${flags.map(f => tchip(f, 'warn')).join(' ') || '<span class="faint small">—</span>'}</td>
      <td data-l="Decision">${R._done ? tchip(R[u.id] || '—', R[u.id] === 'Keep' ? 'ok' : 'warn') : seg(['Keep', 'Change role', 'Remove access'], R[u.id] || '', `ar_${u.id}`)}</td></tr>`; }).join('')}</tbody></table></div></div>`; };
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-seg^="ar_"] button'); if (!b) return; const id = b.closest('[data-seg]').dataset.seg.slice(3); arCur()[id] = b.dataset.v; setTimeout(() => { rerender(); SQ_BRIDGE.saveNow(); }, 0); });
ACT.arComplete = () => { if (!arAllDecided()) { toast('Decide for every person first', 'warn'); return; }
  const R = arCur(), act = USERS.filter(u => R[u.id] !== 'Keep');
  reasonDlg(`Complete the ${AR_Q} review`, act.length ? `${act.length} ${act.length === 1 ? 'person needs' : 'people need'} a change. Removing access disables their sign-in now; role changes are made from Internal users.` : 'Everyone keeps their access.', 'Complete review', note => {
    USERS.forEach(u => { if (R[u.id] === 'Remove access') u.status = 'Disabled'; });
    R._done = { by: vaMe(), at: new Date().toISOString(), note };
    AUDIT.unshift({ t: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ''), user: vaMe(), role: 'Roles & Permissions', act: 'access.review.complete', obj: `${AR_Q} · ${act.length} changes`, ip: '—', sens: true });
    rerender(); toast(`${AR_Q} access review completed`); SQ_BRIDGE.saveNow(); }, { label: 'Note' }); };
