/* Client login (30 December 2026): the account a client signs in with.
     Client Master → Add client / Edit   section 5: username, password, role
     Client Master → a client → Client login   all logins of the client: add, change, new password, switch off
   Server: backend/src/clientlogins.js, routes/accounts.js. The password is only sent, never kept in the client record. */
const CL_ROLES = { clientadmin: 'Client Admin', clientuser: 'Client User' };
const CL_HINT = 'Client Admin sees all cases of the organisation. Client User sees only the cases they add.';
const clMay = () => rbacAct('clients.manage') || rbacAct('users.manage');
const clBlank = on => ({ on, name: '', username: '', password: '', role: 'clientadmin', change: true });
const clPwOk = p => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p), clUserOk = u => (u.includes('@') ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(u) : /^[a-z0-9][a-z0-9._-]{2,59}$/.test(u));
/* an easy to read random password: no 0/O, 1/l/I */
const clRandom = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ', a = 'abcdefghijkmnpqrstuvwxyz', d = '23456789', r = crypto.getRandomValues(new Uint32Array(12)), S1 = [A, a, a, a, a, d, d, d, a, a, A, d]; return S1.map((s, i) => s[r[i] % s.length]).join(''); };
const clFields = (L, what = {}) => `<div class="form-grid" id="clF">
  ${what.pwOnly ? '' : `${field('Username', `<input class="input" id="cl_username" data-cl="username" value="${esc(L.username)}" maxlength="190" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="e.g. zentrix.hr">`, { req: true, hint: 'Letters, digits, dots, hyphens, or an email address' })}`}
  ${what.noPw ? '' : `<div class="field"><label for="cl_password">Password <span class="req">*</span></label><div class="cl-pw"><input class="input" id="cl_password" data-cl="password" type="password" value="${esc(L.password)}" maxlength="72" autocomplete="new-password">${btn('Show', { c: 'sm', act: 'clEye' })}${btn('Generate', { c: 'sm', act: 'clGen' })}</div><span class="hint">At least 8 characters with a letter and a number</span></div>`}
  ${what.pwOnly ? '' : `${field('Role', `<select class="select" id="cl_role" data-cl="role">${Object.entries(CL_ROLES).map(([k, l]) => `<option value="${k}" ${L.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`, { req: true, hint: CL_HINT })}
  ${field('Name of the person', `<input class="input" id="cl_name" data-cl="name" value="${esc(L.name)}" maxlength="190" autocomplete="off" placeholder="${esc(what.ph || 'Optional')}">`)}`}
  ${what.noPw ? '' : `<div class="field full"><label class="check"><input type="checkbox" id="cl_change" data-cl="change" ${L.change ? 'checked' : ''}> Ask the client to choose a new password at the first sign-in</label></div>`}</div>`;
let CLD = null;                                                                  // the login being typed outside the client form
const clCur = () => ($('#cstForm') ? cstDraft().login : CLD);
document.addEventListener('input', e => { const x = e.target.closest && e.target.closest('[data-cl]'), L = x && clCur(); if (!L) return; L[x.dataset.cl] = x.type === 'checkbox' ? x.checked : x.value; if ($('#cstForm')) cstDraft().dirty = true; const f = x.closest('.field'); f.classList.remove('bad'); f.querySelector('.err')?.remove(); });
ACT.clEye = el => { const i = $('#cl_password'), on = i.type === 'password'; i.type = on ? 'text' : 'password'; el.textContent = on ? 'Hide' : 'Show'; };
ACT.clGen = () => { const i = $('#cl_password'), L = clCur(); i.value = L.password = clRandom(); i.type = 'text'; const b = $('[data-act="clEye"]'); if (b) b.textContent = 'Hide'; if ($('#cstForm')) cstDraft().dirty = true; const f = i.closest('.field'); f.classList.remove('bad'); f.querySelector('.err')?.remove(); };

/* ---------- section 5 of the client form ---------- */
const clFormHTML = (D, c) => `<label class="check"><input type="checkbox" id="clOn" data-change="clOn" ${D.login.on ? 'checked' : ''}> ${c ? 'Add a login for this client' : 'Create a login for this client'}</label>${c ? '<p class="small faint u-mt-6px">Existing logins are on the client’s page, tab “Client login”.</p>' : ''}<div id="clBox" class="u-mt-14px">${D.login.on ? clFields(D.login, { ph: 'Optional, else the client’s name' }) : ''}</div>`;
ACT.clOn = el => { const D = cstDraft(); D.login.on = el.checked; D.dirty = true; $('#clBox').innerHTML = el.checked ? clFields(D.login, { ph: 'Optional, else the client’s name' }) : ''; if (el.checked) $('#cl_username').focus(); };
const clCheck = (L, E, o = {}) => { const u = L.username.trim().toLowerCase(); if (!o.pwOnly) { if (!u) E('#cl_username', 'Enter a username'); else if (!clUserOk(u)) E('#cl_username', 'Use 3 to 60 letters, digits, dots, hyphens or underscores, or a complete email address'); } if (!o.noPw && !clPwOk(L.password)) E('#cl_password', L.password ? 'Use at least 8 characters with a letter and a number' : 'Enter a password'); };
function clValidate(D, E) { if (D.login && D.login.on && $('#clBox')) clCheck(D.login, E); }
const clOf = D => (D.login && D.login.on && cstLive() && clMay() ? { name: D.login.name.trim(), username: D.login.username.trim().toLowerCase(), password: D.login.password, role: D.login.role, change: !!D.login.change } : null);

/* what to give to the client: shown once */
const clText = (c, L) => `Square, Voltech HR Services\n${location.origin}/login\nUsername: ${L.username}\nPassword: ${L.password}`;
function clShow(c, L) {
  modal('Client login is ready', `<p class="small u-mb-3">${esc(c.name)} can sign in now. Send these details to the client privately. The password is shown only this once.</p><dl class="kv"><dt>Address</dt><dd>${esc(location.origin)}/login</dd><dt>Username</dt><dd><b>${esc(L.username)}</b></dd><dt>Password</dt><dd><code class="sq-pw">${esc(L.password)}</code></dd>${L.role ? `<dt>Role</dt><dd>${CL_ROLES[L.role]}</dd>` : ''}</dl>${L.change ? '<p class="small faint u-mt-3">The client is asked to choose a new password at the first sign-in.</p>' : ''}`, { size: 'sm', foot: `<button class="btn" data-act="closeAll">Close</button>${btn('Copy details', { c: 'primary', ic: 'copy', act: 'clCopy' })}` });
  ACT.clCopy = async () => { try { await navigator.clipboard.writeText(clText(c, L)); toast('Copied'); } catch { toast('Could not copy. Select the text and copy it.', 'warn'); } };
}

/* ---------- the client's page → Client login ---------- */
const CLL = { code: '', rows: null, err: '' };
const clLoad = async code => { CLL.code = code; CLL.rows = null; CLL.err = ''; try { const r = (await SQ_BRIDGE.api(`/accounts/client-users?client=${encodeURIComponent(code)}`)).rows; if (CLL.code === code) CLL.rows = r; } catch (e) { CLL.err = e.message; } if (S.route === 'customer' && S.tab.cst === 'login') rerender(); };
const clAt = s => (s ? cstDT(`${String(s).replace(' ', 'T')}Z`) : 'Never');
function clTab(c) {
  if (CLL.code !== c.code) { clLoad(c.code); return card('Client login', '<p class="faint small">Loading…</p>'); }
  if (CLL.err) return card('Client login', `<div class="callout bad">${ic('circle-x')}<div class="grow">${esc(CLL.err)}</div>${btn('Try again', { c: 'sm', act: 'clRe' })}</div>`); if (!CLL.rows) return card('Client login', '<p class="faint small">Loading…</p>');
  const add = btn('Add login', { c: 'sm primary', ic: 'user-plus', act: 'clAdd' }), D = u => `data-id="${u.id}"`;
  return card('Client login', CLL.rows.length ? `<div class="tbl-wrap"><table class="t stack-sm" data-tc="off"><thead><tr><th>Username</th><th>Role</th><th>Last sign-in</th><th>Status</th><th></th></tr></thead><tbody>${CLL.rows.map(u => `<tr><td data-l="Username"><b>${esc(u.username)}</b><div class="faint tiny">${esc(u.name)}${u.email && u.email !== u.username ? ` · ${esc(u.email)}` : ''}</div></td><td data-l="Role">${CL_ROLES[u.role]}</td><td data-l="Last sign-in" class="small">${clAt(u.lastLogin)}</td><td data-l="Status">${!u.active ? tchip('Switched off', 'pause') : u.locked ? tchip('Locked for 15 minutes', 'warn') : tchip('Active', 'ok')}${u.active && u.mustChange ? '<div class="faint tiny">Must choose a new password</div>' : ''}</td><td data-l=""><span class="row tight">${btn('Edit', { c: 'xs', act: 'clEdit', data: D(u) })}${btn('New password', { c: 'xs', act: 'clPw', data: D(u) })}${btn(u.active ? 'Switch off' : 'Switch on', { c: 'xs', act: 'clOnOff', data: D(u) })}</span></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="card-b">${empty('No login yet', 'Without a login this client can’t sign in. Add one with a username, password and role.', 'key-round', add)}</div>`, { raw: true, sub: `The client signs in at ${esc(location.origin)}/login. ${CL_HINT}`, act: CLL.rows.length ? add : '' }) + cdSettings(c);
}
ACT.clRe = () => { CLL.code = ''; rerender(); };
const clC = () => cstBy(S.custId), clU = id => CLL.rows.find(u => u.id === +id);
const clErrs = o => { cstErrClear($('#clF')); let n = 0; clCheck(CLD, (s, m) => { cstErr($(s), m); n++; }, o); return n; };
const clFail = (e, b) => { b.disabled = false; const f = e.body && e.body.field, i = f && $(`#cl_${f}`); if (i) { cstErr(i, e.message); i.focus(); } else toast(esc(e.message), 'bad'); };
const clDone = async msg => { closeAll(true); toast(msg); await clLoad(clC().code); };
const clDlg = (title, body, ok, act) => modal(title, body, { size: 'md', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn(ok, { c: 'primary', act })}` });
ACT.clAdd = () => { const c = clC(); CLD = clBlank(true); clDlg(`Add a login for ${esc(c.name)}`, clFields(CLD, { ph: 'Optional, else the client’s name' }), 'Create login', 'clAddGo'); setTimeout(() => $('#cl_username')?.focus(), 60);
  ACT.clAddGo = async b => { if (clErrs()) return; b.disabled = true; const L = { ...CLD, username: CLD.username.trim().toLowerCase() }; try { await SQ_BRIDGE.api('/accounts/client-users', { method: 'POST', body: { ...L, client: c.code } }); cstLog(c, 'Client login created', `${L.username} · ${CL_ROLES[L.role]}`); cstSave(); await clDone('Login created'); clShow(c, L); } catch (e) { clFail(e, b); } }; };
ACT.clEdit = el => { const u = clU(el.dataset.id); CLD = { ...clBlank(true), name: u.name, username: u.username, role: u.role }; clDlg('Edit login', clFields(CLD, { noPw: 1 }), 'Save', 'clEditGo');
  ACT.clEditGo = async b => { if (clErrs({ noPw: 1 })) return; b.disabled = true; try { await SQ_BRIDGE.api(`/accounts/client-users/${u.id}`, { method: 'PATCH', body: { name: CLD.name, username: CLD.username, role: CLD.role } }); cstLog(clC(), 'Client login changed', CLD.username.trim().toLowerCase()); cstSave(); await clDone('Saved'); } catch (e) { clFail(e, b); } }; };
ACT.clPw = el => { const u = clU(el.dataset.id), c = clC(); CLD = { ...clBlank(true), username: u.username }; clDlg(`New password for ${esc(u.username)}`, clFields(CLD, { pwOnly: 1 }), 'Save password', 'clPwGo');
  ACT.clPwGo = async b => { if (clErrs({ pwOnly: 1 })) return; b.disabled = true; const L = { username: u.username, password: CLD.password, change: CLD.change }; try { await SQ_BRIDGE.api(`/accounts/client-users/${u.id}/reset-password`, { method: 'POST', body: { password: L.password, change: L.change } }); cstLog(c, 'Client login: new password', u.username); cstSave(); await clDone('Password saved'); clShow(c, L); } catch (e) { clFail(e, b); } }; };
ACT.clOnOff = el => { const u = clU(el.dataset.id), go1 = async () => { try { await SQ_BRIDGE.api(`/accounts/client-users/${u.id}`, { method: 'PATCH', body: { active: !u.active } }); cstLog(clC(), u.active ? 'Client login switched off' : 'Client login switched on', u.username); cstSave(); await clDone(u.active ? 'Login switched off' : 'Login switched on'); } catch (e) { toast(esc(e.message), 'bad'); } };
  if (u.active) cstConfirm('Switch off this login?', `${esc(u.username)} can’t sign in any more, until you switch it on again.`, 'Switch off', go1, { danger: false }); else go1(); };
addEventListener('sq:route', () => { if (pathRoute() !== 'customer') CLL.code = ''; });
