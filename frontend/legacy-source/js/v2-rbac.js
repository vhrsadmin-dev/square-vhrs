/* Role-based access control — User Management → Roles & Permissions
     Roles            each role (system or custom) → Edit access: the pages it opens and what it may do
     Access by user   each person: their role, plus pages / actions allowed or removed for them only
   The menu, the pages that open and the buttons follow the signed-in person's access (pageCan below).
   The server checks the actions itself (src/rbac.js): managing users, roles, and temporary team changes. */

const RB = { data: null, err: '', busy: false };
const rbAccess = () => (window.SQ_BRIDGE && SQ_BRIDGE.access) || null;
/** may the signed-in person do this? (users.manage · roles.manage · teams.temp) */
function rbacAct(key) {
  const A = rbAccess();
  if (A) return A.actions.includes(key);
  return key === 'teams.temp' ? ['superadmin', 'manager', 'teamlead'].includes(S.role) : ['superadmin', 'manager'].includes(S.role);
}

/* the menu and the pages: built-in role rules, then the person's role access, then their own changes.
   A Super Admin previewing another role ("View the app as …") sees that role's built-in menu. */
pageCan = i => {
  const id = i[0], builtIn = !i[3] || i[3].includes(S.role), A = rbAccess();
  if (!A || S.role !== A.base) return builtIn;
  if (A.base === 'superadmin' && id === 'users') return true;     // the way back to Roles & Permissions is never closed
  if (A.denies.includes(id)) return false;
  if (A.grants.includes(id)) return true;
  return A.pages ? A.pages.includes(id) : builtIn;
};

/* ---------- the list of pages a role can be given ---------- */
const rbIsClient = base => /^client/.test(base || '');
const rbPages = client => {
  const seen = new Set(), out = [];
  const add = (id, label, group, roles) => { if (seen.has(id)) return; seen.add(id); out.push({ id, label, group, roles }); };
  (client ? CNAV : [...NAV, ...NAV_MORE]).forEach(g => g.items.forEach(i => add(i[0], i[1], client ? 'Client portal' : g.g, i[3])));
  if (!client) (window.SQ_EXTRA_PAGES || []).forEach(([id, label, group, roles]) => add(id, label, group, roles));
  return out;
};
const rbDefaultPages = base => rbPages(rbIsClient(base)).filter(p => !p.roles || p.roles.includes(base)).map(p => p.id);
const rbActions = () => (RB.data && RB.data.actions) || (rbAccess() && rbAccess().catalog.actions) || [];
const rbDefaultActions = base => rbActions().filter(a => a.roles.includes(base)).map(a => a.key);
const rbRolePages = r => r.pages || rbDefaultPages(r.base);
const rbRoleActions = r => r.actions || rbDefaultActions(r.base);
const rbRoleByName = n => RB.data && RB.data.roles.find(r => r.name === n || (n === 'QC Team Lead' && r.id === 'qc'));
/* a person's pages and actions after their own changes */
const rbEffective = (role, a) => {
  const pages = new Set(rbRolePages(role)), acts = new Set(rbRoleActions(role));
  (a.grants || []).forEach(k => (k.includes('.') ? acts : pages).add(k));
  (a.denies || []).forEach(k => (k.includes('.') ? acts : pages).delete(k));
  if (role.base === 'superadmin') { pages.add('users'); acts.add('users.manage'); acts.add('roles.manage'); }
  return { pages, acts };
};

const rbLoad = async () => {
  if (RB.busy) return; RB.busy = true;
  try { RB.data = await SQ_BRIDGE.api('/rbac'); RB.err = ''; } catch (e) { RB.err = e.message; }
  RB.busy = false;
  if (S.route === 'users') rerender();
};
const rbNeed = () => { if (!RB.data && !RB.err) { rbLoad(); return `<div class="card-b faint small">Loading access…</div>`; } if (RB.err) return `<div class="card-b"><div class="callout bad">${ic('circle-x')}<div>${esc(RB.err)}</div></div></div>`; return ''; };
const rbAfterChange = async () => {
  try { await SQ_BRIDGE.reloadAccess(); } catch (e) { /* keep the old one */ }
  $('#root').innerHTML = ''; render();                            // the menu may have changed
};

/* ---------- checkbox list of pages and actions, grouped as in the menu ---------- */
const rbChecks = (pages, acts, client, mark = {}) => {
  const groups = {}; rbPages(client).forEach(p => (groups[p.group] = groups[p.group] || []).push(p));
  const row = (k, l, on, sub = '') => `<label class="rb-ck"><input type="checkbox" class="rb-k" value="${esc(k)}" ${on ? 'checked' : ''}><span>${esc(l)}${sub ? `<small>${sub}</small>` : ''}</span>${mark[k] ? `<em class="${mark[k][1]}">${esc(mark[k][0])}</em>` : ''}</label>`;
  return `<div class="rb-grid">${Object.entries(groups).map(([g, L]) => `<fieldset class="rb-g"><legend>${esc(g)}</legend>${L.map(p => row(p.id, p.label, pages.has(p.id))).join('')}</fieldset>`).join('')}
    ${client ? '' : `<fieldset class="rb-g rb-acts"><legend>Actions</legend>${rbActions().map(a => row(a.key, a.label, acts.has(a.key), esc(a.desc))).join('')}</fieldset>`}</div>`;
};
const rbPicked = () => { const pages = [], acts = []; $$('.rb-k').forEach(x => { if (x.checked) (x.value.includes('.') ? acts : pages).push(x.value); }); return { pages, acts }; };

/* ---------- Roles: Edit access ---------- */
ACT.rbRoleEdit = async el => {
  if (!rbacAct('roles.manage')) { toast('You don’t have permission to manage roles', 'warn'); return; }
  if (!RB.data) await rbLoad();
  if (!RB.data) { toast(esc(RB.err || 'Could not load the roles'), 'bad'); return; }
  const name = el.dataset.name, r = rbRoleByName(name);
  const baseSel = !r ? field('Based on', sel(RB.data.roles.filter(x => x.system).map(x => [x.id, x.name]), { id: 'rbBase', v: 'executive' }), { hint: 'This role was added before access control: choose the role whose screens it uses.' }) : '';
  const role = r || { id: '', name, base: 'executive', pages: null, actions: null, system: false };
  const pages = new Set(rbRolePages(role)), acts = new Set(rbRoleActions(role)), client = rbIsClient(role.base);
  const people = USERS.filter(u => u.role === name || (name === 'QC' && u.role === 'QC Team Lead')).length;
  drawer(`Access · ${esc(name)}`, `${baseSel}
    <div class="callout u-mb-3">${ic('info')}<div>${role.system ? `System role. ${role.pages ? 'Its pages have been changed from the default.' : 'It uses the default pages.'}` : `Custom role, based on <b>${esc((RB.data.roles.find(x => x.id === role.base) || {}).name || role.base)}</b> — it uses that role’s screens.`} ${client ? 'Client portal role.' : `${people} ${people === 1 ? 'person has' : 'people have'} it.`} Changes apply the next time each person opens or reloads Square.</div></div>
    <div class="row between u-mb-3"><span class="small faint">Tick what this role may open and do.</span><span class="row tight">${btn('All', { c: 'xs', act: 'rbAll', data: 'data-v="1"' })}${btn('None', { c: 'xs', act: 'rbAll', data: 'data-v="0"' })}</span></div>
    ${rbChecks(pages, acts, client)}<p class="small" id="rbErr" role="alert" style="color:var(--bad)"></p>`,
    { wide: true, sub: esc(role.description || (typeof ROLE_DESC !== 'undefined' && ROLE_DESC[name]) || ''),
      foot: `${role.system ? btn('Reset to default', { c: 'ghost', act: 'rbRoleReset', data: `data-id="${role.id}"` }) : role.id ? btn('Delete role', { c: 'ghost', act: 'rbRoleDel', data: `data-id="${role.id}" data-name="${esc(name)}"` }) : ''}<span style="flex:1"></span><button class="btn" data-act="closeAll">Cancel</button>${btn('Save access', { c: 'primary', act: 'rbRoleSave', data: `data-id="${esc(role.id)}" data-name="${esc(name)}"` })}` });
};
ACT.rbAll = el => $$('.rb-k').forEach(x => { if (!x.closest('.rb-acts')) x.checked = el.dataset.v === '1'; });
ACT.rbRoleSave = async el => {
  const { pages, acts } = rbPicked(), err = $('#rbErr');
  el.disabled = true;
  try {
    if (el.dataset.id) await SQ_BRIDGE.api(`/rbac/roles/${encodeURIComponent(el.dataset.id)}`, { method: 'PUT', body: { pages, actions: acts } });
    else await SQ_BRIDGE.api('/rbac/roles', { method: 'POST', body: { name: el.dataset.name, base: $('#rbBase').value, pages, actions: acts } });
    rbAudit('role.access', `${el.dataset.name} · ${pages.length} pages · ${acts.join(', ') || 'no actions'}`);
    closeAll(); RB.data = null; toast(`Access for ${esc(el.dataset.name)} saved`); await rbAfterChange();
  } catch (e) { el.disabled = false; err.textContent = e.message; }
};
ACT.rbRoleReset = async el => {
  try { await SQ_BRIDGE.api(`/rbac/roles/${encodeURIComponent(el.dataset.id)}`, { method: 'PUT', body: { pages: null, actions: null } }); rbAudit('role.access.reset', el.dataset.id); closeAll(); RB.data = null; toast('Back to the default access'); await rbAfterChange(); }
  catch (e) { toast(esc(e.message), 'bad'); }
};
ACT.rbRoleDel = el => cstConfirm('Delete role?', `<b>${esc(el.dataset.name)}</b> will be removed. People must have another role first.`, 'Delete role', async () => {
  try {
    await SQ_BRIDGE.api(`/rbac/roles/${encodeURIComponent(el.dataset.id)}`, { method: 'DELETE' });
    const i = PERM_ROLES.indexOf(el.dataset.name); if (i >= 9) { PERM_ROLES.splice(i, 1); PERMS.forEach(row => row.splice(i + 1, 1)); }
    rbAudit('role.delete', el.dataset.name); RB.data = null; closeAll(); rerender(); toast('Role deleted'); SQ_BRIDGE.saveNow();
  } catch (e) { toast(esc(e.message), 'bad'); }
});

/* a role added in Roles → Add role also becomes a role people can be given (based on the role it starts from) */
{
  const orig = ACT.roleSave;
  ACT.roleSave = () => {
    const name = ($('#rlName') || {}).value?.trim(), from = PERM_ROLES[+($('#rlBase') || {}).value], before = PERM_ROLES.length;
    orig();
    if (!name || PERM_ROLES.length === before) return;           // the form showed an error
    const go = async () => {
      if (!RB.data) await rbLoad();
      const src = rbRoleByName(from) || { base: 'executive', pages: null, actions: null };
      try { await SQ_BRIDGE.api('/rbac/roles', { method: 'POST', body: { name, base: src.base, description: (typeof ROLE_DESC !== 'undefined' && ROLE_DESC[name]) || '', pages: rbRolePages(src), actions: rbRoleActions(src) } }); RB.data = null; await SQ_BRIDGE.reloadAccess(); rerender(); }
      catch (e) { toast(`${esc(name)} was added to the matrix, but not as a role people can be given: ${esc(e.message)}`, 'warn'); }
    };
    go();
  };
}

/* ---------- Access by user ---------- */
const rbAccountOf = u => RB.data && RB.data.users.find(a => a.staffId === u.id);
const umUserAccess = () => {
  const wait = rbNeed(); if (wait) return wait;
  const rows = RB.data.users.map(a => {
    const role = rbRoleByName(a.role) || RB.data.roles.find(r => r.id === a.base) || { base: a.base, pages: null, actions: null, name: a.role };
    const eff = rbEffective(role, a), u = USERS.find(x => x.id === a.staffId);
    return { ...a, roleName: role.name, baseName: (RB.data.roles.find(r => r.id === role.base) || {}).name || role.base, nPages: eff.pages.size, acts: [...eff.acts], person: u ? u.name : a.name, team: u ? u.team : (clientBy(a.client) || {}).name || '' };
  });
  const lbl = k => (rbActions().find(a => a.key === k) || {}).label || (rbPages(false).concat(rbPages(true)).find(p => p.id === k) || {}).label || k;
  return `<div style="padding:0">${table('rbUsersT', { key: 'id', rows, open: 'rbUserEdit', filters: [{ k: 'roleName', l: 'Role', opts: [...new Set(rows.map(r => r.roleName))] }],
    cols: [{ k: 'person', l: 'Person', r: a => person(a.person, a.email) }, { k: 'roleName', l: 'Role', r: a => `${tchip(a.roleName, 'accent')}${a.baseName !== a.roleName ? `<div class="faint tiny">based on ${esc(a.baseName)}</div>` : ''}` },
      { k: 'nPages', l: 'Pages', cls: 'num' }, { k: 'acts', l: 'Actions', sort: false, r: a => a.acts.map(k => `<div class="tiny">${esc(lbl(k))}</div>`).join('') || '<span class="faint small">—</span>' },
      { k: 'own', l: 'Own changes', sort: false, sv: a => a.grants.length + a.denies.length, r: a => [...a.grants.map(k => tchip(`+ ${lbl(k)}`, 'ok')), ...a.denies.map(k => tchip(`− ${lbl(k)}`, 'bad'))].join(' ') || `<span class="faint small">${a.active ? 'None' : 'Disabled'}</span>` },
      { k: 'act', l: '', sort: false, r: a => rbacAct('roles.manage') ? btn('Edit', { c: 'xs', ic: 'key-round', act: 'rbUserEdit', data: `data-id="${a.id}"` }) : '' }] })}</div>`;
};
ACT.rbUserPick = () => { S.tab.users = 'useraccess'; rerender(); };
ACT.rbUserFor = async el => { if (!RB.data) await rbLoad(); const a = RB.data && USERS.find(u => u.id === el.dataset.id) && rbAccountOf(USERS.find(u => u.id === el.dataset.id)); if (!a) { toast('This person has no sign-in account yet. Save their record first.', 'warn'); return; } ACT.rbUserEdit({ dataset: { id: String(a.id) } }); };
ACT.rbUserEdit = async el => {
  if (!rbacAct('roles.manage')) { toast('You don’t have permission to manage access', 'warn'); return; }
  if (!RB.data) await rbLoad();
  const a = RB.data && RB.data.users.find(x => String(x.id) === String(el.dataset.id)); if (!a) return;
  const client = rbIsClient(a.base), roles = RB.data.roles.filter(r => !!r.client === client);
  const role = rbRoleByName(a.role) || RB.data.roles.find(r => r.id === a.base);
  const items = [...rbPages(client).map(p => ({ k: p.id, l: p.label, g: p.group })), ...(client ? [] : rbActions().map(x => ({ k: x.key, l: x.label, g: 'Actions' })))];
  const state = k => a.grants.includes(k) ? 'allow' : a.denies.includes(k) ? 'deny' : '';
  const groups = {}; items.forEach(x => (groups[x.g] = groups[x.g] || []).push(x));
  drawer(`Access · ${esc(a.name)}`, `<div class="form-grid">${field('Role', a.staffId ? sel(roles.map(r => [r.name, r.system ? r.name : `${r.name} (custom)`]), { id: 'rbuRole', v: role ? role.name : a.role, attr: `data-change="rbuPaint" data-init="${esc(role ? role.name : a.role)}"` }) : inp({ v: role ? role.name : a.role, ro: true }), { hint: a.staffId ? 'Also changes the Role on their Users record.' : 'Client portal users: change the role in Client users.' })}${field('Why (kept with the change)', inp({ id: 'rbuNote', v: a.note }))}</div>
    <p class="small faint u-mt-3">For each page and action: keep what the role gives, <b>Allow</b> it for this person only, or <b>Remove</b> it for this person only.</p>
    <div class="rb-grid u-mt-3">${Object.entries(groups).map(([g, L]) => `<fieldset class="rb-g"><legend>${esc(g)}</legend>${L.map(x => `<div class="rb-row"><span>${esc(x.l)}</span><span class="rb-def" data-k="${esc(x.k)}"></span>${sel([['', 'Role default'], ['allow', 'Allow'], ['deny', 'Remove']], { c: 'sm rb-ov', v: state(x.k), attr: `data-k="${esc(x.k)}" data-change="rbuPaint"` })}</div>`).join('')}</fieldset>`).join('')}</div>
    <p class="small" id="rbuErr" role="alert" style="color:var(--bad)"></p>`,
    { wide: true, sub: `${esc(a.email)}${a.id === SQ_BRIDGE.user.id ? ' · you' : ''}`, foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Save access', { c: 'primary', act: 'rbuSave', data: `data-id="${a.id}"` })}` });
  ACT.rbuPaint();
};
/* show what the chosen role gives, and the result, next to each line */
ACT.rbuPaint = () => {
  const roleName = ($('#rbuRole') || {}).value, r = rbRoleByName(roleName) || RB.data.roles.find(x => x.name === roleName); if (!r) return;
  const pages = new Set(rbRolePages(r)), acts = new Set(rbRoleActions(r));
  $$('.rb-def').forEach(s => { const k = s.dataset.k, def = (k.includes('.') ? acts : pages).has(k), ov = ($(`.rb-ov[data-k="${CSS.escape(k)}"]`) || {}).value, on = ov === 'allow' ? true : ov === 'deny' ? false : def;
    s.innerHTML = `${tchip(def ? 'Role: yes' : 'Role: no', '')} ${ov ? tchip(on ? 'Can' : 'Can’t', on ? 'ok' : 'bad') : ''}`; });
};
ACT.rbuSave = async el => {
  const grants = [], denies = []; $$('.rb-ov').forEach(s => { if (s.value === 'allow') grants.push(s.dataset.k); if (s.value === 'deny') denies.push(s.dataset.k); });
  const a = RB.data.users.find(x => String(x.id) === el.dataset.id), roleSel = $('#rbuRole'), role = roleSel && roleSel.value !== roleSel.dataset.init ? roleSel.value : null;   // only when it was changed
  el.disabled = true;
  try {
    await SQ_BRIDGE.api(`/rbac/users/${el.dataset.id}`, { method: 'PUT', body: { grants, denies, note: $('#rbuNote').value, ...(role && a.staffId ? { role } : {}) } });
    const u = a.staffId && USERS.find(x => x.id === a.staffId);
    if (u && role && u.role !== role) u.role = role;
    rbAudit('user.access', `${a.name} · ${role || a.role}${grants.length ? ` · allowed ${grants.join(', ')}` : ''}${denies.length ? ` · removed ${denies.join(', ')}` : ''}`);
    closeAll(); RB.data = null; toast(`Access for ${esc(a.name)} saved`); SQ_BRIDGE.saveNow();
    if (a.id === SQ_BRIDGE.user.id) await rbAfterChange(); else rerender();
  } catch (e) { el.disabled = false; $('#rbuErr').textContent = e.message; }
};

const rbAudit = (act, obj) => AUDIT.unshift({ t: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ''), user: (window.SQ_BRIDGE && SQ_BRIDGE.user.name) || 'You', role: 'Roles & Permissions', act, obj, ip: '—', sens: true });
ACT.rbRefresh = () => { RB.data = null; rerender(); };
