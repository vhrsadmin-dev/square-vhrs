/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Role-based access control — User Management → Roles & Permissions
     Roles              each role: view its permissions, edit its access, copy it, delete it
     Permission matrix  every role side by side; click a cell to allow or remove, then save
   Roles come only from the database (table rbac_roles, API /rbac). There is no list of roles in the code.
   The menu, the pages that open and the buttons follow the signed-in person's access (pageCan below). The server checks the permissions itself. */

const RB = { data: null, err: '', busy: false, mx: { side: 'staff', only: null, q: '', diff: false, draft: new Map() } };
const rbAccess = () => (window.SQ_BRIDGE && SQ_BRIDGE.access) || null;
const RB_DEMO = { 'teams.temp': ['superadmin', 'manager', 'teamlead'], 'workflow.mail': ['superadmin', 'manager', 'crt'], 'workflow.assign': ['superadmin', 'manager', 'teamlead'], 'workflow.collect': ['superadmin', 'manager', 'teamlead', 'dataentry'], 'workflow.verify': ['superadmin', 'manager', 'executive', 'teamlead'], 'checks.assign': ['superadmin', 'manager', 'teamlead'], 'qc.review': ['superadmin', 'manager', 'qc'], 'reports.deliver': ['superadmin', 'manager', 'crt'] };   // stand-alone HTML preview only (no server)
/** may the signed-in person do this? */
function rbacAct(key) { const A = rbAccess(); return A ? A.actions.includes(key) : (RB_DEMO[key] || ['superadmin', 'manager']).includes(S.role); }

/* the menu and the pages: the role's pages (database), then the person's own changes.
   Someone who manages roles can preview another role ("View the app as …"): then that role's pages count. */
const pageAllowed = i => {
  const id = i[0], A = rbAccess();
  if (!A) return !i[3] || i[3].includes(S.role);
  if (S.viewRole) return (S.viewRole.pages || []).includes(id);
  if (id === 'users' && A.actions.includes('roles.manage')) return true;     // the way back to Roles & Permissions is never closed
  if (A.denies.includes(id)) return false;
  /* a verification team sees its own team's page only; the server limits the checks the same way */
  if (/^vf-/.test(id) && !A.grants.includes(id) && (A.vteams || []).some(t => t !== '-') && !A.actions.includes('mails.oversee') && !A.actions.includes('roles.manage') && !A.vteams.includes(id.slice(3))) return false;
  return A.grants.includes(id) || A.pages.includes(id);
};
/* User Management also holds Team Changes: people who may only open that see the menu with just that section (v2-usermgmt.js) */
const RB_TEAMCH = ['team-changes', 'Team Changes', 'shuffle', [...R_TL]];
pageCan = i => pageAllowed(i) || (i[0] === 'users' && pageAllowed(RB_TEAMCH));

/* ---------- the list of pages a role can be given ---------- */
const rbIsClient = base => /^client/.test(base || '');
const rbPages = client => {
  const seen = new Set(), out = [];
  const add = (id, label, group) => { if (seen.has(id)) return; seen.add(id); out.push({ id, label, group }); };
  (client ? CNAV : [...NAV, ...NAV_MORE]).forEach(g => g.items.forEach(i => add(i[0], i[1], client ? 'Client portal' : g.g)));
  if (!client) (window.SQ_EXTRA_PAGES || []).forEach(([id, label, group]) => add(id, label, group));
  const order = [...new Set(out.map(p => p.group))]; return out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
};
const rbActions = () => (RB.data && RB.data.actions) || (rbAccess() && rbAccess().catalog.actions) || [];
const rbRoleByName = n => RB.data && RB.data.roles.find(r => r.name.toLowerCase() === String(n || '').toLowerCase());
const rbRoleById = id => RB.data && RB.data.roles.find(r => r.id === id);
const rbPeople = r => USERS.filter(u => String(u.role).toLowerCase() === r.name.toLowerCase());
const rbKnown = (r, k) => rbPages(r.client).filter(p => k.includes(p.id));

const rbLoad = async () => {
  if (RB.busy) return RB.busy;
  RB.busy = (async () => { try { RB.data = await SQ_BRIDGE.api('/rbac'); RB.err = ''; } catch (e) { RB.err = e.message; } RB.busy = false; if (S.route === 'users') rerender(); })();
  return RB.busy;
};
/* the roles are loaded (or an error was shown) before a dialog opens */
const rbReady = async () => { if (!rbacAct('roles.manage')) { toast('Your role doesn’t have the permission “Manage roles and permissions”', 'warn'); return false; } if (!RB.data) { RB.err = ''; await rbLoad(); } if (!RB.data) toast(esc(RB.err || 'Could not load the roles'), 'bad'); return !!RB.data; };
const rbAfterChange = async roles => {
  if (roles && RB.data) RB.data.roles = roles;
  try { await SQ_BRIDGE.reloadAccess(); } catch (e) { /* keep the old one until the next page load */ }
  RB.data = null; $('#root').innerHTML = ''; render();                            // the menu may have changed
};
const rbAudit = (act, obj) => AUDIT.unshift({ t: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ''), user: (window.SQ_BRIDGE && SQ_BRIDGE.user.name) || 'You', role: 'Roles & Permissions', act, obj, ip: '—', sens: true });

function rbPart(t) {
  const can = rbacAct('roles.manage');
  const bar = tabsHTML([['roles', 'Roles', RB.data ? RB.data.roles.length : null], ['matrix', 'Permission matrix']], t, 'users', 'pad');
  let body;
  if (!can) body = `<div class="card-b">${empty('You can’t open roles', 'This needs the permission “Manage roles and permissions”.', 'lock')}</div>`;
  else if (!RB.data && !RB.err) { rbLoad(); body = '<div class="card-b faint small">Loading roles…</div>'; }
  else if (!RB.data) body = `<div class="card-b"><div class="callout bad">${ic('circle-x')}<div class="grow">${esc(RB.err)}</div>${btn('Try again', { c: 'sm', ic: 'refresh-cw', act: 'rbRefresh' })}</div></div>`;
  else body = t === 'matrix' ? rbMatrix() : rbRoles();
  return { add: can ? btn('Add role', { c: 'primary', ic: 'plus', act: 'roleNew' }) : '', html: `<div class="card ${t === 'matrix' ? '' : 'u-overflow-hidden'}">${bar}${body}</div>` };
}
ACT.rbRefresh = () => { RB.data = null; RB.err = ''; rerender(); };

/* ================================================================ Roles ================================================================ */
const rbRoles = () => {
  const L = RB.data.roles, card_ = r => { const n = rbPeople(r).length;
    return `<div class="check-card rb-card"><div class="ct"><span class="li-ic ${r.client ? 'teal' : 'accent'}">${ic(r.client ? 'building-2' : 'key-round')}</span><div class="grow"><b>${esc(r.name)}</b><div class="faint tiny">${esc(r.description || 'No description')}</div></div></div>
      <div class="row between u-mt-6px"><span class="small">${r.client ? 'Client portal' : `${n} ${n === 1 ? 'person' : 'people'}`} · ${rbKnown(r, r.pages).length} pages${r.client ? '' : ` · ${r.actions.length} permissions`}</span>
      <span class="row tight nowr">${btn('View permissions', { c: 'xs', ic: 'eye', act: 'roleView', data: `data-id="${esc(r.id)}"` })}${btn('Edit access', { c: 'xs', ic: 'key-round', act: 'rbRoleEdit', data: `data-id="${esc(r.id)}"` })}${btn('Copy role', { c: 'xs', ic: 'copy', act: 'roleNew', data: `data-from="${esc(r.id)}"` })}${btn('Delete role', { c: 'xs ghost', ic: 'trash-2', act: 'rbRoleDel', data: `data-id="${esc(r.id)}"`, dis: n > 0, title: n ? `${n} ${n === 1 ? 'person has' : 'people have'} this role` : 'Delete role' })}</span></div></div>`; };
  const part = (t, list) => (list.length ? `<h3 class="rb-h">${t}</h3><div class="grid g3">${list.map(card_).join('')}</div>` : '');
  return `<div class="card-b">${part('Staff roles', L.filter(r => !r.client))}${part('Client portal roles', L.filter(r => r.client))}</div>`;
};

/* View permissions: what the role can open and do, in plain words (read only) */
ACT.roleView = async el => {
  if (!await rbReady()) return;
  const r = rbRoleById(el.dataset.id); if (!r) { toast('This role no longer exists', 'warn'); ACT.rbRefresh(); return; }
  const people = rbPeople(r), groups = {}; rbPages(r.client).forEach(p => (groups[p.group] = groups[p.group] || []).push(p));
  const li = (l, on, d = '') => `<li class="${on ? 'on' : 'off'}">${ic(on ? 'check' : 'minus', 'sm')}<span>${esc(l)}${d ? `<small>${esc(d)}</small>` : ''}</span><i class="sr-only">${on ? 'allowed' : 'not allowed'}</i></li>`;
  drawer(`Permissions · ${esc(r.name)}`, `<p class="small faint u-mb-3">${people.length ? `${people.length} ${people.length === 1 ? 'person has' : 'people have'} this role: ${people.slice(0, 8).map(u => esc(u.name)).join(', ')}${people.length > 8 ? ` and ${people.length - 8} more` : ''}.` : r.client ? 'Used by client portal accounts.' : 'Nobody has this role yet.'}</p>
    ${r.client ? '' : `<h3 class="rb-h">What they can do</h3><ul class="rb-v one">${rbActions().map(a => li(a.label, r.actions.includes(a.key), a.desc)).join('')}</ul>`}
    <h3 class="rb-h">Pages they can open</h3><div class="rb-grid">${Object.entries(groups).map(([g, L]) => `<div class="rb-g"><b class="small">${esc(g)}</b><ul class="rb-v">${L.map(p => li(p.label, r.pages.includes(p.id))).join('')}</ul></div>`).join('')}</div>`,
    { wide: true, sub: esc(r.description), foot: `<button class="btn" data-act="closeAll">Close</button>${btn('Edit access', { c: 'primary', ic: 'key-round', act: 'rbRoleEdit', data: `data-id="${esc(r.id)}"` })}` });
};

/* Add role / Edit access: name, what it is for, whose screens it uses, permissions, pages */
const rbForm = (r, isNew) => {
  const groups = {}; rbPages(r.client).forEach(p => (groups[p.group] = groups[p.group] || []).push(p));
  const ck = (k, l, on, d = '') => `<label class="rb-ck"><input type="checkbox" class="rb-k" data-kind="${k.includes('.') ? 'a' : 'p'}" value="${esc(k)}" ${on ? 'checked' : ''}><span>${esc(l)}${d ? `<small>${esc(d)}</small>` : ''}</span></label>`;
  const prof = RB.data.profiles.filter(p => rbIsClient(p.id) === r.client);
  return `<div class="form-grid">${field('Role name', `<input class="input" id="rbName" maxlength="80" value="${esc(r.name)}" placeholder="e.g. Senior Executive">`, { req: true })}${field('Screens', sel(prof.map(p => [p.id, p.name]), { id: 'rbBase', v: r.base }), { req: true, hint: 'Which dashboard and work lists the person sees' })}${field('What this role is for', `<input class="input" id="rbDesc" maxlength="255" value="${esc(r.description)}">`, { full: true })}</div>
    ${r.client ? '' : `<h3 class="rb-h">What they can do</h3><div class="rb-grid">${[...new Set(rbActions().map(a => a.group))].map(g => `<fieldset class="rb-g"><legend>${esc(g)}</legend>${rbActions().filter(a => a.group === g).map(a => ck(a.key, a.label, r.actions.includes(a.key), a.desc)).join('')}</fieldset>`).join('')}</div>`}
    <h3 class="rb-h row between"><span>Pages they can open</span><span class="row tight">${btn('All', { c: 'xs', act: 'rbAll', data: 'data-v="1"' })}${btn('None', { c: 'xs', act: 'rbAll', data: 'data-v="0"' })}</span></h3>
    <div class="rb-grid">${Object.entries(groups).map(([g, L]) => `<fieldset class="rb-g"><legend>${esc(g)}</legend>${L.map(p => ck(p.id, p.label, r.pages.includes(p.id))).join('')}</fieldset>`).join('')}</div>
    ${isNew ? '' : `<p class="small faint u-mt-3">${rbPeople(r).length ? `${rbPeople(r).length} ${rbPeople(r).length === 1 ? 'person gets' : 'people get'} the change the next time they open or reload Square.` : ''}</p>`}<p class="small" id="rbErr" role="alert" style="color:var(--bad)"></p>`;
};
ACT.rbRoleEdit = async el => {
  if (!await rbReady()) return;
  const r = rbRoleById(el.dataset.id); if (!r) { toast('This role no longer exists', 'warn'); ACT.rbRefresh(); return; }
  drawer(`Edit access · ${esc(r.name)}`, rbForm(r), { wide: true, foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Save access', { c: 'primary', act: 'rbRoleSave', data: `data-id="${esc(r.id)}"` })}` });
};
ACT.roleNew = async el => {
  if (!await rbReady()) return;
  const from = el && el.dataset && rbRoleById(el.dataset.from), r = from ? { ...from, id: '', name: '', description: from.description } : { id: '', name: '', description: '', base: 'executive', pages: ['dashboard', 'inbox'], actions: [], client: false };
  drawer(from ? `New role · copy of ${esc(from.name)}` : 'Add role', rbForm(r, true), { wide: true, foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Add role', { c: 'primary', act: 'rbRoleSave', data: 'data-id=""' })}` });
  setTimeout(() => $('#rbName')?.focus(), 80);
};
ACT.rbAll = el => $$('.rb-k[data-kind="p"]').forEach(x => { x.checked = el.dataset.v === '1'; });
ACT.rbRoleSave = async el => {
  const id = el.dataset.id, was = rbRoleById(id), pick = k => $$(`.rb-k[data-kind="${k}"]:checked`).map(x => x.value), known = new Set(was ? rbPages(was.client).map(p => p.id) : []);
  const body = { name: $('#rbName').value.trim(), base: $('#rbBase').value, description: $('#rbDesc').value.trim(), pages: [...pick('p'), ...(was ? was.pages.filter(p => !known.has(p)) : [])], actions: pick('a') };
  $('#rbErr').textContent = '';
  if (!body.name) { $('#rbErr').textContent = 'Enter the role name.'; $('#rbName').focus(); return; }
  el.disabled = true;
  try {
    const x = await SQ_BRIDGE.api(id ? `/rbac/roles/${encodeURIComponent(id)}` : '/rbac/roles', { method: id ? 'PUT' : 'POST', body });
    if (was && was.name !== body.name) USERS.forEach(u => { if (u.role === was.name) u.role = body.name; });
    rbAudit(id ? 'role.access' : 'role.create', `${body.name} · ${body.pages.length} pages · ${body.actions.length} permissions`); RB.mx.draft.delete(id);
    closeAll(true); toast(id ? `Access of ${esc(body.name)} saved` : `${esc(body.name)} added · give it to people in Users`); await rbAfterChange(x.roles); SQ_BRIDGE.saveNow();
  } catch (e) { el.disabled = false; if ($('#rbErr')) $('#rbErr').textContent = e.message; if (e.body && e.body.field === 'name') $('#rbName')?.focus(); }
};
ACT.rbRoleDel = async el => {
  if (!await rbReady()) return; const r = rbRoleById(el.dataset.id); if (!r) return;
  cstConfirm('Delete role?', `<b>${esc(r.name)}</b> is removed for good.`, 'Delete role', async () => {
    try { const x = await SQ_BRIDGE.api(`/rbac/roles/${encodeURIComponent(r.id)}`, { method: 'DELETE' }); rbAudit('role.delete', r.name); RB.mx.draft.delete(r.id); toast(`${esc(r.name)} deleted`); await rbAfterChange(x.roles); } catch (e) { toast(esc(e.message), 'bad'); }
  }, { icon: 'trash-2' });
};

/* ================================================================ Permission matrix ================================================================
   Rows: what a role can do, then the pages it can open, grouped as in the menu. Columns: the roles. A cell is a switch.
   Changes are kept as a draft and marked until Save. */
const mxNow = r => RB.mx.draft.get(r.id) || { pages: new Set(r.pages), actions: new Set(r.actions) };
const mxHas = (r, k) => { const d = mxNow(r); return (k.includes('.') ? d.actions : d.pages).has(k); };
const mxWas = (r, k) => (k.includes('.') ? r.actions : r.pages).includes(k);
const mxGroups = client => { const G = []; const put = (g, x, kind) => { let o = G.find(y => y.g === g && y.kind === kind); if (!o) G.push(o = { g, kind, rows: [] }); o.rows.push(x); };
  if (!client) rbActions().forEach(a => put(a.group, { k: a.key, l: a.label, d: a.desc }, 'do')); rbPages(client).forEach(p => put(p.group, { k: p.id, l: p.label }, 'open')); return G; };
const mxChanges = () => (RB.data ? RB.data.roles : []).flatMap(r => { const d = RB.mx.draft.get(r.id); if (!d) return []; const now = [...d.pages, ...d.actions], was = [...r.pages, ...r.actions]; return [...now.filter(k => !was.includes(k)).map(k => ({ r, k, on: true })), ...was.filter(k => !now.includes(k)).map(k => ({ r, k, on: false }))]; });
const mxCell = (r, k, l) => { const on = mxHas(r, k), ch = on !== mxWas(r, k);
  return `<td class="${ch ? 'ch' : ''}"><button type="button" role="switch" aria-checked="${on}" class="mx-c ${on ? 'on' : ''}" data-act="mxTog" data-r="${esc(r.id)}" data-k="${esc(k)}" title="${esc(r.name)}: ${esc(l)} — ${on ? 'allowed' : 'not allowed'}" aria-label="${esc(r.name)}: ${esc(l)}">${on ? ic('check', 'sm') : ''}</button></td>`; };
const mxBar = () => { const c = mxChanges(), n = new Set(c.map(x => x.r.id)).size; return `<div class="mx-save ${c.length ? 'in' : ''}" id="mxSave" role="status">${c.length ? `<span><b>${c.length} ${c.length === 1 ? 'change' : 'changes'}</b> in ${n} ${n === 1 ? 'role' : 'roles'}: ${c.slice(0, 3).map(x => `${esc(x.r.name)} ${x.on ? '+' : '−'} ${esc(mxLabel(x.k))}`).join(' · ')}${c.length > 3 ? ' …' : ''}</span><span class="row tight"><button class="btn keep-text" data-act="mxDrop">Discard</button><button class="btn primary keep-text" data-act="mxSave">Save changes</button></span>` : ''}</div>`; };
const mxLabel = k => (rbActions().find(a => a.key === k) || rbPages(false).concat(rbPages(true)).map(p => ({ key: p.id, label: p.label })).find(p => p.key === k) || { label: k }).label;
function rbMatrix() {
  const M = RB.mx, client = M.side === 'client', all = RB.data.roles.filter(r => r.client === client), shown = all.filter(r => !M.only || M.only.has(r.id)), q = M.q.trim().toLowerCase();
  const groups = mxGroups(client).map(g => ({ ...g, rows: g.rows.filter(x => (!q || `${x.l} ${x.d || ''} ${g.g}`.toLowerCase().includes(q)) && (!M.diff || new Set(shown.map(r => mxHas(r, x.k))).size > 1)) })).filter(g => g.rows.length);
  let kind = '';
  const rows = groups.map(g => { const top = g.kind !== kind ? `<tr class="mx-top"><th colspan="${shown.length + 1}" scope="colgroup"><span>${(kind = g.kind) === 'do' ? 'What they can do' : 'Pages they can open'}</span></th></tr>` : '';
    return `${top}<tr class="mx-g"><th scope="rowgroup">${esc(g.g)}</th>${shown.map(r => { const n = g.rows.filter(x => mxHas(r, x.k)).length, every = n === g.rows.length; return `<td><button type="button" class="mx-all" data-act="mxGrp" data-r="${esc(r.id)}" data-g="${esc(g.g)}" data-kind="${g.kind}" data-v="${every ? 0 : 1}" title="${every ? 'Remove' : 'Allow'} all of ${esc(g.g)} for ${esc(r.name)}">${n}/${g.rows.length}</button></td>`; }).join('')}</tr>
    ${g.rows.map(x => `<tr><th scope="row">${esc(x.l)}${x.d ? `<small>${esc(x.d)}</small>` : ''}</th>${shown.map(r => mxCell(r, x.k, x.l)).join('')}</tr>`).join('')}`; }).join('');
  return `<div class="card-b mx-tools">
     <div class="row between" style="flex-wrap:wrap;gap:10px"><div class="row tight" style="flex-wrap:wrap"><div class="seg" role="group" aria-label="Kind of role">${[['staff', 'Staff roles'], ['client', 'Client portal roles']].map(([k, l]) => `<button class="${M.side === k ? 'on' : ''}" aria-pressed="${M.side === k}" data-act="mxSide" data-v="${k}">${l}</button>`).join('')}</div>
       <input class="input mx-q" type="search" id="mxQ" placeholder="Find a page or permission" value="${esc(M.q)}" aria-label="Find a page or permission" data-mxq="1"></div>
      <label class="switch"><input type="checkbox" data-change="mxDiff" ${M.diff ? 'checked' : ''}><i></i><span class="small">Only where roles differ</span></label></div>
     <div class="mx-pick" role="group" aria-label="Roles shown"><span class="small faint">Show:</span><button type="button" class="mx-chip ${!M.only ? 'on' : ''}" aria-pressed="${!M.only}" data-act="mxOnly" data-id="">All</button>${all.map(r => `<button type="button" class="mx-chip ${M.only && M.only.has(r.id) ? 'on' : ''}" aria-pressed="${!!(M.only && M.only.has(r.id))}" data-act="mxOnly" data-id="${esc(r.id)}">${esc(r.name)}</button>`).join('')}</div>
     <p class="small faint">Click a cell to allow or remove. <span class="mx-key"><i class="mx-c on">${ic('check', 'sm')}</i> allowed</span> <span class="mx-key"><i class="mx-c"></i> not allowed</span> <span class="mx-key"><i class="mx-c on ch">${ic('check', 'sm')}</i> changed, not saved yet</span></p></div>
   ${rows ? `<div class="mx-wrap" data-noglossary><table class="mx" data-tc="off"><thead><tr><th scope="col">Permission</th>${shown.map(r => `<th scope="col"><button type="button" class="mx-r" data-act="rbRoleEdit" data-id="${esc(r.id)}" title="Edit access of ${esc(r.name)}">${esc(r.name)}</button><small>${r.client ? 'portal' : `${rbPeople(r).length} ${rbPeople(r).length === 1 ? 'person' : 'people'}`}</small></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="card-b">${empty('Nothing matches', 'Try another word, or switch off “Only where roles differ”.', 'search')}</div>`}${mxBar()}`;
}
const mxDraft = r => { if (!RB.mx.draft.has(r.id)) RB.mx.draft.set(r.id, { pages: new Set(r.pages), actions: new Set(r.actions) }); return RB.mx.draft.get(r.id); };
const mxSet = (r, k, on) => { const s = k.includes('.') ? mxDraft(r).actions : mxDraft(r).pages; on ? s.add(k) : s.delete(k); };
const mxRepaint = focus => { const w = $('.mx-wrap'), x = w ? w.scrollLeft : 0, y = w ? w.scrollTop : 0; rerender(); const n = $('.mx-wrap'); if (n) { n.scrollLeft = x; n.scrollTop = y; } if (focus) $(focus)?.focus({ preventScroll: true }); };
ACT.mxTog = el => { const r = rbRoleById(el.dataset.r), k = el.dataset.k; if (!r) return; mxSet(r, k, !mxHas(r, k)); mxRepaint(`.mx-c[data-r="${CSS.escape(r.id)}"][data-k="${CSS.escape(k)}"]`); };
ACT.mxGrp = el => { const r = rbRoleById(el.dataset.r), g = mxGroups(r.client).find(x => x.g === el.dataset.g && x.kind === el.dataset.kind); g.rows.forEach(x => mxSet(r, x.k, el.dataset.v === '1')); mxRepaint(`.mx-all[data-r="${CSS.escape(r.id)}"][data-g="${CSS.escape(g.g)}"][data-kind="${g.kind}"]`); };
ACT.mxSide = el => { RB.mx.side = el.dataset.v; RB.mx.only = null; rerender(); };
ACT.mxOnly = el => { const M = RB.mx, id = el.dataset.id; if (!id) M.only = null; else { M.only = M.only || new Set(); M.only.has(id) ? M.only.delete(id) : M.only.add(id); if (!M.only.size) M.only = null; } mxRepaint(`.mx-chip[data-id="${CSS.escape(id)}"]`); };
ACT.mxDiff = el => { RB.mx.diff = el.checked; mxRepaint('[data-change="mxDiff"]'); };
document.addEventListener('input', e => { if (!e.target.dataset || !e.target.dataset.mxq) return; RB.mx.q = e.target.value; const at = e.target.selectionStart; mxRepaint('#mxQ'); $('#mxQ')?.setSelectionRange(at, at); });
ACT.mxDrop = () => { RB.mx.draft.clear(); mxRepaint(); };
ACT.mxSave = async el => {
  const c = mxChanges(); if (!c.length) return; el.disabled = true;
  const ids = [...new Set(c.map(x => x.r.id))];
  try {
    const x = await SQ_BRIDGE.api('/rbac/matrix', { method: 'PUT', body: { changes: ids.map(id => { const d = RB.mx.draft.get(id); return { id, pages: [...d.pages], actions: [...d.actions] }; }) } });
    rbAudit('role.matrix', c.map(y => `${y.r.name} ${y.on ? '+' : '−'} ${mxLabel(y.k)}`).join(' · ').slice(0, 900));
    RB.mx.draft.clear(); toast(`${c.length} ${c.length === 1 ? 'change' : 'changes'} saved · people get them the next time they open Square`); await rbAfterChange(x.roles); SQ_BRIDGE.saveNow();
  } catch (e) { el.disabled = false; toast(esc(e.message), 'bad'); }
};
addEventListener('beforeunload', e => { if (RB.mx.draft.size && mxChanges().length) { e.preventDefault(); e.returnValue = ''; } });

/* ================================================================ one person's access (key icon in Users) ================================================================ */
const rbAccountOf = u => RB.data && RB.data.users.find(a => a.staffId === u.id);
ACT.rbUserFor = async el => {
  if (!await rbReady()) return;
  const u = USERS.find(x => x.id === el.dataset.id), a = u && rbAccountOf(u); if (!a) { toast('This person has no sign-in account yet. Save their record first.', 'warn'); return; }
  const roles = RB.data.roles.filter(r => !r.client), role = rbRoleByName(a.role) || roles[0];
  const items = [...rbActions().map(x => ({ k: x.key, l: x.label, g: 'What they can do' })), ...rbPages(false).map(p => ({ k: p.id, l: p.label, g: p.group }))], groups = {}; items.forEach(x => (groups[x.g] = groups[x.g] || []).push(x));
  const state = k => (a.grants.includes(k) ? 'allow' : a.denies.includes(k) ? 'deny' : '');
  drawer(`Access · ${esc(a.name)}`, `<div class="form-grid">${field('Role', sel(roles.map(r => r.name), { id: 'rbuRole', v: role.name, attr: `data-change="rbuPaint" data-init="${esc(role.name)}"` }), { hint: 'Also changes the Role on their Users record.' })}${field('Why (kept with the change)', inp({ id: 'rbuNote', v: a.note }))}</div>
    <p class="small faint u-mt-3">For each line: keep what the role gives, <b>Allow</b> it for this person only, or <b>Remove</b> it for this person only.</p>
    <div class="rb-grid u-mt-3">${Object.entries(groups).map(([g, L]) => `<fieldset class="rb-g"><legend>${esc(g)}</legend>${L.map(x => `<div class="rb-row"><span>${esc(x.l)}</span><span class="rb-def" data-k="${esc(x.k)}"></span>${sel([['', 'As the role'], ['allow', 'Allow'], ['deny', 'Remove']], { c: 'sm rb-ov', v: state(x.k), attr: `data-k="${esc(x.k)}" data-change="rbuPaint" aria-label="${esc(x.l)}"` })}</div>`).join('')}</fieldset>`).join('')}</div>
    <p class="small" id="rbuErr" role="alert" style="color:var(--bad)"></p>`,
    { wide: true, sub: `${esc(a.email)}${a.id === SQ_BRIDGE.user.id ? ' · you' : ''}`, foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Save access', { c: 'primary', act: 'rbuSave', data: `data-id="${a.id}"` })}` });
  ACT.rbuPaint();
};
ACT.rbuPaint = () => {
  const r = rbRoleByName(($('#rbuRole') || {}).value); if (!r) return;
  $$('.rb-def').forEach(s => { const k = s.dataset.k, def = mxWas(r, k), ov = ($(`.rb-ov[data-k="${CSS.escape(k)}"]`) || {}).value; s.innerHTML = ov ? tchip(ov === 'allow' ? 'Allowed for them' : 'Removed for them', ov === 'allow' ? 'ok' : 'bad') : tchip(def ? 'Yes' : 'No', def ? 'ok' : ''); });
};
ACT.rbuSave = async el => {
  const grants = [], denies = []; $$('.rb-ov').forEach(s => { if (s.value === 'allow') grants.push(s.dataset.k); if (s.value === 'deny') denies.push(s.dataset.k); });
  const a = RB.data.users.find(x => String(x.id) === el.dataset.id), rs = $('#rbuRole'), role = rs.value !== rs.dataset.init ? rs.value : null;
  el.disabled = true;
  try {
    await SQ_BRIDGE.saveNow();
    await SQ_BRIDGE.api(`/rbac/users/${a.id}`, { method: 'PUT', body: { grants, denies, note: $('#rbuNote').value, ...(role ? { role } : {}) } });
    const u = USERS.find(x => x.id === a.staffId); if (u && role) u.role = role;
    rbAudit('user.access', `${a.name} · ${role || a.role}${grants.length ? ` · allowed ${grants.map(mxLabel).join(', ')}` : ''}${denies.length ? ` · removed ${denies.map(mxLabel).join(', ')}` : ''}`);
    closeAll(true); RB.data = null; toast(`Access of ${esc(a.name)} saved`); SQ_BRIDGE.saveNow();
    if (a.id === SQ_BRIDGE.user.id) await rbAfterChange(); else rerender();
  } catch (e) { el.disabled = false; $('#rbuErr').textContent = e.message; }
};
