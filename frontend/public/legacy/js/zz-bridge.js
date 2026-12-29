/* Square ⇄ React bridge — loaded after every legacy module (classic script, global scope).
   Copied to public/legacy/js/zz-bridge.js by tools/port-legacy.mjs.
   window.SQ_BRIDGE is created by the React app (src/engine/bridge.js) before any legacy script runs. */
(function () {
  const B = window.SQ_BRIDGE;
  if (!B) return;

  /* 1 · data collections kept in MySQL, record by record (key field in brackets) */
  B.attach({
    keyed: {
      CANDS: [CANDS, 'id'], BATCHES: [BATCHES, 'id'], USERS: [USERS, 'id'], CLIENTS: [CLIENTS, 'code'],
      EMAILS: [EMAILS, 'id'], DUPES: [DUPES, 'id'], THIRD: [THIRD, 'id'], QC_ERRORS: [QC_ERRORS, 'id'],
      INVOICES: [INVOICES, 'no'], VENDORS: [VENDORS, 'id'],
      ...(typeof VASSIGN !== 'undefined' ? { VASSIGN: [VASSIGN, 'id'] } : {}),
    },
    /* lists without a record key are kept as one document each */
    docs: {
      NOTIFS, AUDIT, HOLIDAYS, INTEGRATIONS, FORM_DATA, CLIENT_CHECKS,
      /* lists added by the v2 modules — only when that module is loaded */
      ...(typeof TEAMS !== 'undefined' ? { TEAMS } : {}), ...(typeof WA_TPLS !== 'undefined' ? { WA_TPLS } : {}),
    },
  });

  /* 2 · the signed-in person, not the demo persona */
  const me = ROLES.find(r => r.id === S.role);
  if (me) { me.person = B.user.name; if (B.access) me.name = B.access.roleName; if (B.user.clientCode && /^client/.test(me.id)) { const cl = clientBy(B.user.clientCode); if (cl) me.scope = me.id === 'clientadmin' ? `Own org · ${cl.name.split(' ')[0]}` : 'Own submissions'; } }

  /* 3 · role switcher ("view the app as …"): a preview for people who manage roles. The roles come from the database. */
  const isAdmin = () => !!(B.access && B.access.actions.includes('roles.manage'));
  ACT.roleMenu = el => (isAdmin()
    ? menu(el, [{ h: 'View the app as… (preview)' }, ...B.access.roles.map(r => ({ l: esc(r.name), ic: r.client ? 'globe' : 'user', act: 'setRole', data: `data-v="${esc(r.id)}"`, on: S.viewRole ? S.viewRole.id === r.id : B.access.roleId === r.id }))])
    : toast(`Signed in as <b>${esc(B.user.name)}</b> · ${esc(me ? me.name : B.user.role)}`, 'info'));
  ACT.setRole = el => {
    const r = isAdmin() && B.access.roles.find(x => x.id === el.dataset.v); if (!r) return;
    S.viewRole = r.id === B.access.roleId ? null : r; S.role = r.base; closeAll(true); $('#root').innerHTML = '';
    go(isClient() ? 'portal' : 'dashboard'); render(); toast(S.viewRole ? `Now viewing as <b>${esc(r.name)}</b>` : 'Back to your own role', 'info');
  };

  /* 4 · account actions handled by React */
  ACT.sqSignOut = () => { closeAll(true); B.signOut(); };
  ACT.sqChangePw = () => { closeAll(true); B.changePassword(); };


  /* 5 · User Management: invite and edit now change real records and sign-in accounts
        (the HTML version only showed a confirmation). Saving a staff record creates or updates
        the person's account on the server; new accounts get a one-time temporary password. */
  const canManage = () => (B.access ? B.access.actions.includes('users.manage') : ['superadmin', 'manager'].includes(B.user.role));   // Roles & Permissions → Manage users and teams
  const userAudit = (act, obj) => AUDIT.unshift({ t: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ''), user: B.user.name, role: (ROLES.find(x => x.id === S.role) || {}).name || '', act, obj, ip: '—', sens: true });
  /* staff roles: from the database (Roles & Permissions) */
  const staffRoles = (cur = '') => [...new Set([...((B.access && B.access.roles) || []).filter(r => !r.client).map(r => r.name), ...(cur ? [cur] : [])])];
  /* team: pick one that exists or type a new name */
  const teamInput = (id, v) => `<input class="input" id="${id}" list="sqTeams" maxlength="60" value="${esc(v || '')}" placeholder="Pick or type a team" autocomplete="off"><datalist id="sqTeams">${umTeams().map(t => `<option value="${esc(t.name)}"></option>`).join('')}</datalist>`;
  /* employee details: emp_code, emp_mobile_number, emp_designation on the Users record; emp_team is the record's own team.
     Same rules as backend/src/staff.js, which checks them again. */
  const empInput = (n, v, o = {}) => `<input class="input" id="${n}" name="${n}" type="${o.t || 'text'}" value="${esc(v || '')}" maxlength="${o.max || 80}" ${o.attr || ''} autocomplete="off">`;
  const empFields = (u = {}, req = true) => `${field('Employee code', empInput('emp_code', u.emp_code, { max: 30 }), { req })}${field('Mobile number', empInput('emp_mobile_number', u.emp_mobile_number, { t: 'tel', max: 20, attr: 'inputmode="tel"' }), { req })}${field('Designation', `${empInput('emp_designation', u.emp_designation, { attr: 'list="sqDesig"' })}<datalist id="sqDesig">${[...new Set(USERS.map(x => x.emp_designation).filter(Boolean))].sort().map(d => `<option value="${esc(d)}"></option>`).join('')}</datalist>`, { req })}`;
  /* → { v } or { bad: [message, field] } */
  const empRead = (id, req = true) => {
    const v = { emp_code: $('#emp_code').value.trim().replace(/\s+/g, ' ').toUpperCase(), emp_mobile_number: $('#emp_mobile_number').value.replace(/[\s()-]/g, '').replace(/^(\+91|0091|91(?=\d{10}$)|0(?=\d{10}$))/, ''), emp_designation: $('#emp_designation').value.trim().replace(/\s+/g, ' ') };
    if (req && !v.emp_code) return { bad: ['Enter the employee code.', '#emp_code'] };
    if (v.emp_code && !/^[A-Z0-9][A-Z0-9 ./_-]{0,29}$/.test(v.emp_code)) return { bad: ['The employee code can have letters, numbers and - / . _', '#emp_code'] };
    const other = v.emp_code && USERS.find(u => u.id !== id && String(u.emp_code || '').toUpperCase() === v.emp_code);
    if (other) return { bad: [`Employee code ${v.emp_code} already belongs to ${other.name}.`, '#emp_code'] };
    if (req && !v.emp_mobile_number) return { bad: ['Enter the mobile number.', '#emp_mobile_number'] };
    if (v.emp_mobile_number && !/^[6-9]\d{9}$/.test(v.emp_mobile_number)) return { bad: ['Enter a valid 10-digit mobile number.', '#emp_mobile_number'] };
    if (req && !v.emp_designation) return { bad: ['Enter the designation.', '#emp_designation'] };
    return { v };
  };
  ACT.inviteUser = () => {
    if (!canManage()) { toast('Your role can’t add users', 'warn'); return; }
    modal('Invite internal user', `<div class="form-grid">${field('Full name', inp({ id: 'sqIuName' }), { req: true })}${field('Work email', inp({ id: 'sqIuEmail', t: 'email' }), { req: true })}${empFields()}${field('Team', teamInput('emp_team', ''), { req: true })}${field('Role', sel(staffRoles(), { id: 'sqIuRole', ph: 'Choose a role' }), { req: true })}${field('Skill (for routing)', sel(['—', 'Address / Field', 'Employment', 'Education', 'ID / Court'], { id: 'sqIuSkill' }))}${field('Capacity limit', inp({ id: 'sqIuCap', t: 'number', v: '30' }))}</div><div class="u-mt-3">${sw('Require MFA at first login', true, 'sqIuMfa')}</div><p class="small" id="sqIuErr" role="alert" style="color:var(--bad);margin-top:10px"></p>`,
      { sub: 'A sign-in account is created with a temporary password.', foot: '<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="sqIuSave">Add user</button>' });
  };
  ACT.sqIuSave = () => {
    const name = $('#sqIuName').value.trim(), email = $('#sqIuEmail').value.trim().toLowerCase(), err = $('#sqIuErr');
    const bad = (m, f) => { err.textContent = m; $(f).focus(); };
    if (!name) return bad('Enter the person’s full name.', '#sqIuName');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return bad('Enter a valid work email, like name@voltechhr.in.', '#sqIuEmail');
    if (USERS.some(u => (u.email || '').toLowerCase() === email)) return bad('Someone already uses this email.', '#sqIuEmail');
    const emp = empRead(null); if (emp.bad) return bad(...emp.bad);
    if (!$('#emp_team').value.trim()) return bad('Choose or type the team.', '#emp_team');
    if (!$('#sqIuRole').value) return bad('Choose the role.', '#sqIuRole');
    const n = Math.max(0, ...USERS.map(u => +String(u.id).replace(/\D/g, '') || 0)) + 1;
    const skill = $('#sqIuSkill').value, role = $('#sqIuRole').value;
    const u = { id: `U${String(n).padStart(2, '0')}`, name, role, team: $('#emp_team').value.trim(), email, ...emp.v, status: 'Active', last: 'Never', cap: Math.max(0, +$('#sqIuCap').value || 0), load: 0, mfa: $('#sqIuMfa').checked, ...(skill !== '—' ? { skill } : {}) };
    USERS.push(u); userAudit('user.create', `${u.id} · ${name} · ${role}`);
    closeAll(); rerender(); toast(`${esc(name)} added · creating sign-in account…`); B.saveNow();
  };
  ACT.editUser = el => {
    const u = USERS.find(x => x.id === el.dataset.id); if (!u) return;
    if (!canManage()) { toast('Your role can’t change users', 'warn'); return; }
    modal(`Edit · ${esc(u.name)}`, `<div class="form-grid">${empFields(u, false)}${field('Role', sel(staffRoles(u.role), { id: 'sqEuRole', v: u.role }))}${field(u.tmpTeam && u.tmpTeam.on ? 'Own team' : 'Team', teamInput('emp_team', u.tmpTeam && u.tmpTeam.on ? u.tmpTeam.home : u.team), u.tmpTeam && u.tmpTeam.on ? { hint: `Now in ${esc(u.tmpTeam.team)} until ${fmtDs(new Date(u.tmpTeam.to + 'T00:00'))} (temporary). Their own team comes back after that.` } : {})}${field('Capacity', inp({ id: 'sqEuCap', t: 'number', v: u.cap }))}${field('Status', sel(['Active', 'On Leave', 'Disabled'], { id: 'sqEuStatus', v: /^Inactive/.test(u.status) ? 'Disabled' : u.status }))}</div><div class="callout u-mt-3">${ic('key-round')}<div>Disabled users cannot sign in. Changes are recorded in the audit log.</div></div><p class="small" id="sqEuErr" role="alert" style="color:var(--bad);margin-top:10px"></p>`,
      { sub: esc(u.email), foot: `<button class="btn ghost" data-act="sqResetPw" data-id="${u.id}" style="margin-right:auto">${ic('key-round', 'sm')}Reset password</button><button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="sqEuSave" data-id="${u.id}">Save changes</button>` });
  };
  ACT.sqEuSave = el => {
    const u = USERS.find(x => x.id === el.dataset.id); if (!u) return;
    const emp = empRead(u.id, false); if (emp.bad) { $('#sqEuErr').textContent = emp.bad[0]; $(emp.bad[1]).focus(); return; }
    const show = () => [u.role, u.team, u.cap, u.status, u.emp_code, u.emp_designation, u.emp_mobile_number].map(x => x || '—').join(' · '), before = show();
    const team = $('#emp_team').value.trim();
    if (u.tmpTeam && u.tmpTeam.on) { if (team) u.tmpTeam.home = team; }   // during a temporary change the field is their own team
    else if (team) u.team = team;
    Object.assign(u, { ...emp.v, role: $('#sqEuRole').value, cap: Math.max(0, +$('#sqEuCap').value || 0), status: $('#sqEuStatus').value });
    userAudit('user.update', `${u.id} · ${before} → ${show()}`);
    closeAll(); rerender(); toast(`${esc(u.name)} updated`); B.saveNow();
  };
  ACT.sqResetPw = async el => {
    const u = USERS.find(x => x.id === el.dataset.id); if (!u) return;
    closeAll();
    try { await B.saveNow(); await B.resetPassword(u.id); userAudit('user.password.reset', `${u.id} · ${u.name}`); } catch (e) { toast(esc(e.message), 'bad'); }
  };

  /* 6 · pages rewritten as React components replace their template views */
  const RV_MENUS = {}; let rvN = 0;
  ACT.sqRvMenu = el => {
    const items = (RV_MENUS[el.dataset.mid] || (() => []))();
    menu(el, items.map(i => { if (!i || !i.run) return i; const a = `__rv${rvN = (rvN + 1) % 64}`; ACT[a] = () => { $$('.menu').forEach(m => m.remove()); i.run(); }; return { ...i, act: a }; }));
  };
  B.legacy = {
    get CATALOG() { return CATALOG; }, get CHECK_TEAMS() { return CHECK_TEAMS; }, get CANDS() { return CANDS; }, get CLIENTS() { return CLIENTS; },
    get role() { return S.role; },
    iconPaths: n => ICONS[n] || ICONS.circle, emptyHtml: (t, s, i) => empty(t, s, i),
    pageNav: () => phNav(), navDesc: id => NAV_DESC[id], registerMenu: (id, fn) => { RV_MENUS[id] = fn; },
    catTeam: t => catTeam(t), toast: (m, t) => toast(m, t), rerender: () => rerender(), go: r => go(r),
    act: (name, data = {}) => { const el = document.createElement('button'); Object.entries(data).forEach(([k, v]) => { el.dataset[k] = v; }); return ACT[name](el); },
  };
  (B.reactViews || []).forEach(name => {
    VIEWS[name] = () => { AFTER.push(() => B.mountViews()); return `<div class="sq-react-view" data-rview="${name}"></div>`; };
  });
})();
