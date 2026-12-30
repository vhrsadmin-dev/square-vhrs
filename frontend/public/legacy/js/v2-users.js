/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Master Setup → User Management → Users: the internal staff accounts.
   (December 2026: the tabs Teams and Client users were removed. A person's team is a field of their record;
   temporary team changes are in User Management → Team Changes.) */

const umIsMgr = () => (typeof rbacAct === 'function' ? rbacAct('users.manage') : ['superadmin', 'manager'].includes((window.SQ_BRIDGE && SQ_BRIDGE.user.role) || S.role));   // Roles & Permissions → Manage users
const UM_PEOPLE = ['users'], UM_ACCESS = ['roles', 'matrix'];
NAV_AT.users = ['users', 'users', [...UM_PEOPLE, ...UM_ACCESS]];
delete NAV_AT.roles;

/* team names offered in the Team field: the teams people are in, and the usual ones */
const TEAMS = [];                      // earlier installs kept a list; still read so its names stay available
const umTeams = () => [...new Set([...TEAMS.map(t => t.name), ...USERS.map(u => (u.tmpTeam && u.tmpTeam.on ? u.tmpTeam.home : u.team)), 'Admin', 'CRT', 'Data Entry', 'Operations', 'QC', ...CHECK_TEAMS.map(t => t.name)].filter(Boolean))].map(name => ({ name }));

/* Users and Roles & Permissions sections of the one User Management page (v2-usermgmt.js puts the page together) */
const umUsersPart = side => {
  const access = side === 'access', set = access ? UM_ACCESS : UM_PEOPLE, t = set.includes(S.tab.users) ? S.tab.users : set[0];
  S.tab.users = t;
  if (access) return rbPart(t);
  return { add: umIsMgr() ? btn('Invite user', { c: 'primary', ic: 'user-plus', act: 'inviteUser' }) : '', html: `<div class="card u-overflow-hidden">${umInternal()}</div>` };
};

const umInternal = () => `<div style="padding:0">${table('usersT', { key: 'id', rows: USERS, open: 'editUser', filters: [{ k: 'role', l: 'Role', opts: [...new Set(USERS.map(u => u.role))] }, { k: 'team', l: 'Team', opts: umTeams().map(t => t.name) }, { k: 'status', l: 'Status', opts: [...new Set(USERS.map(u => u.status))] }],
  cols: [{ k: 'name', l: 'User', r: u => person(u.name, u.email) }, { k: 'emp_code', l: 'Employee', r: u => `<span class="small nowrap">${esc(u.emp_code || '—')}</span>${u.emp_mobile_number ? `<div class="tiny nowrap"><a href="tel:+91${esc(u.emp_mobile_number)}" title="Mobile number">${esc(u.emp_mobile_number)}</a></div>` : ''}` },
    { k: 'role', l: 'Role', r: u => `${tchip(u.role, 'accent')}${u.emp_designation ? `<div class="faint tiny u-mt-6px">${esc(u.emp_designation)}</div>` : ''}` }, { k: 'team', l: 'Team', r: u => (typeof ttCell === 'function' ? ttCell(u) : esc(u.team || '')) }, { k: 'skill', l: 'Skill', r: u => `<span class="small">${u.skill || '—'}</span>` },
    { k: 'cap', l: 'Capacity', r: u => u.cap ? `${u.load}/${u.cap}` : '—', cls: 'num' }, { k: 'mfa', l: 'MFA', r: u => u.mfa ? tchip('On', 'ok') : tchip('Off', 'bad') },
    { k: 'status', l: 'Status', r: u => tchip(u.status, u.status === 'Active' ? 'ok' : u.status === 'On Leave' ? 'pause' : '') }, { k: 'last', l: 'Last sign-in', r: u => `<span class="small faint">${esc(u.last || '—')}</span>` },
    { k: 'act', l: '', sort: false, r: u => `<span class="row tight nowr">${umIsMgr() ? btn('Edit user', { c: 'xs', ic: 'pencil', act: 'editUser', data: `data-id="${u.id}"` }) : ''}${typeof rbacAct === 'function' && rbacAct('roles.manage') ? btn('Access of this person', { c: 'xs', ic: 'key-round', act: 'rbUserFor', data: `data-id="${u.id}"` }) : ''}</span>` }] })}</div>`;
