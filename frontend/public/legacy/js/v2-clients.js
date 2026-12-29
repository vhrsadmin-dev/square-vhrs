/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Master Setup → User Management → Client Master section, with its own tabs; the Add button follows the selected tab.
     Clients · Assigned checks (grouped by check category) · Escalation matrix · Escalations
   Client details → "Checks & pricing" groups the client's checks by check category (packages stay as price bundles).
   Escalations are stored and emailed by the server (escalation_matrix, escalations, escalation_events). */

const CM_ADD = { clients: ['Add client', 'plus', 'cstNew'], checks: ['Assign checks', 'list-checks', 'cmAssign'], matrix: ['Set up escalation matrix', 'git-branch', 'emEdit'], esc: ['Raise escalation', 'siren', 'escNew'] };
const CAT_ORDER = ['Address', 'Employment', 'Education', 'Identity', 'Criminal', 'Court Records', 'Database', 'Financial', 'Reference', 'Family', 'Gap', 'Professional', 'Verification'];
const catSort = (a, b) => (CAT_ORDER.indexOf(a) + 1 || 99) - (CAT_ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b);
const groupBy = (list, f) => list.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
const EM = { rows: null }, ESC = { rows: null };
const emLoad = async () => { try { EM.rows = (await SQ_BRIDGE.api('/escalation-matrix')).rows; } catch (e) { EM.rows = []; toast(esc(e.message), 'bad'); } if (cmOn()) rerender(); };
const escLoad = async () => { try { ESC.rows = (await SQ_BRIDGE.api('/escalations')).rows; } catch (e) { ESC.rows = []; toast(esc(e.message), 'bad'); } if (cmOn()) rerender(); };
const cmClients = () => CLIENTS.filter(c => c.status !== 'Prospect');
const utc = s => s ? new Date(String(s).replace(' ', 'T') + 'Z') : null;
const relIn = d => { if (!d) return ''; const m = Math.round((d - new Date()) / 6e4); if (m <= 0) return 'due now'; return m < 90 ? `in ${m} min` : m < 48 * 60 ? `in ${Math.round(m / 60)} h` : `in ${Math.round(m / 1440)} days`; };
const cmCanEsc = () => ['superadmin', 'manager', 'teamlead', 'crt'].includes(S.role);

/* Client Master section of the one User Management page (v2-usermgmt.js puts the page together) */
const cmOn = () => S.route === 'users' && S.tab.um === 'clients';
const cmOrig = VIEWS.customers;
const cmPart = () => {
  const t = ['clients', 'checks', 'matrix', 'esc'].includes(S.tab.cm) ? S.tab.cm : 'clients';
  S.tab.cm = t;
  const [al, ai, aa] = CM_ADD[t];
  const add = (t === 'clients' ? (typeof rbacAct !== 'function' || rbacAct('clients.manage')) : cmCanEsc()) ? btn(al, { c: 'primary', ic: ai, act: aa }) : '';
  if (EM.rows === null) emLoad(); if (ESC.rows === null) escLoad();
  const open = (ESC.rows || []).filter(e => e.status === 'Open').length;
  const items = [['clients', 'Clients', cmClients().length], ['checks', 'Assigned checks'], ['matrix', 'Escalation matrix', EM.rows ? EM.rows.length : null], ['esc', 'Escalations', open || null]];
  let body;
  if (t === 'clients') {
    const html = cmOrig(), i = html.indexOf('<div class="card tblcard'), cb = html.indexOf('<div class="callout bad');
    body = `${cb >= 0 && cb < i ? html.slice(cb, html.indexOf('</div></div>', cb) + 12) : ''}${cmKpis()}${html.slice(i)}`;
  } else body = { checks: cmChecksTab, matrix: emTab, esc: escTab }[t]();
  return { add, html: `<div class="tabs pad v2-cmtabs" data-tabs="cm" style="margin-bottom:16px">${items.map(([k, l, n]) => `<button class="${k === t ? 'on' : ''}" data-act="cmTab" data-v="${k}">${l}${n != null ? `<span class="cnt">${n}</span>` : ''}</button>`).join('')}</div>${body}` };
};
ACT.cmTab = el => { S.tab.cm = el.dataset.v; rerender(); };

/* KPI row: categories instead of packages */
const cmKpis = () => {
  const L = cstAll(), act = L.filter(c => c.status === 'Active').length;
  const cats = code => new Set((CLIENT_CHECKS[code] || []).map(deCatOf)).size;
  const avg = cmClients().length ? Math.round(cmClients().reduce((a, c) => a + cats(c.code), 0) / cmClients().length) : 0;
  const open = (ESC.rows || []).filter(e => e.status === 'Open').length;
  return `<div class="grid g4 u-mb-gap">${kpi({ l: 'Clients', v: L.length, ic: 'building-2', s: `${act} active` })}${kpi({ l: 'Inactive', v: L.length - act, ic: 'power', tone: 'pause', s: 'Cannot receive new cases' })}${kpi({ l: 'Check categories', v: avg, ic: 'list-checks', tone: 'info', s: 'Covered per client on average' })}${kpi({ l: 'Open escalations', v: open, ic: 'siren', tone: open ? 'bad' : 'ok', s: open ? 'Waiting to be resolved' : 'Nothing open' })}</div>`;
};

/* ---------- Assigned checks (data-entry forms per client), grouped by check category ---------- */
const cmChecksTab = () => {
  const rows = cmClients().map(c => { const ks = CLIENT_CHECKS[c.code] || [], g = groupBy(ks, deCatOf); return { code: c.code, name: c.name, n: ks.length, g, cats: Object.keys(g).sort(catSort) }; });
  return table('cmchk', { key: 'code', rows, open: 'cmAssign', sort: 'name',
    cols: [{ k: 'name', l: 'Client', r: r => `<b>${esc(r.name)}</b>` }, { k: 'n', l: 'Checks', cls: 'num' },
      { k: 'cats', l: 'By check category', sort: false, r: r => r.cats.length ? `<div class="row tight" style="flex-wrap:wrap;gap:4px">${r.cats.map(k => `<span class="tag" title="${esc(r.g[k].map(x => bvsCheck(x)[1]).join(', '))}">${esc(k)} · ${r.g[k].length}</span>`).join('')}</div>` : '<span class="faint small">None assigned</span>', sv: r => r.cats.join(' ') },
      { k: 'act', l: '', sort: false, r: r => btn('Edit', { c: 'xs', ic: 'pencil', act: 'cmAssign', data: `data-id="${r.code}"` }) }] });
};
ACT.cmAssign = el => {
  if (!cmClients().length) { toast('Add a client first', 'info'); S.tab.cm = 'clients'; rerender(); return; }
  const code = (el && el.dataset && el.dataset.id) || S.cmPick || cmClients()[0].code, cl = clientBy(code), keys = new Set(CLIENT_CHECKS[code] || []);
  const g = groupBy(BVS_CHECKS.map(x => x[0]), deCatOf);
  modal('Assign checks', `${field('Client', sel(cmClients().map(c => [c.code, c.name]), { id: 'cmaCl', v: code, attr: 'data-change="cmAssignPick"' }))}
    <p class="small muted u-mt-3 u-mb-10px">Candidates of ${esc(cl.name)} get only these check forms in Data Entry and the candidate form.</p>
    <div class="col" style="gap:12px;max-height:52vh;overflow:auto">${Object.keys(g).sort(catSort).map(cat => `<div class="fieldset"><legend class="row between" style="width:100%"><span>${esc(cat)}</span><button type="button" class="btn xs ghost" data-act="cmCatAll" data-cat="${esc(cat)}">Select all</button></legend><div class="grid g3" style="gap:8px">${g[cat].map(k => `<label class="switch"><input type="checkbox" class="cma-k" data-cat="${esc(cat)}" value="${k}" ${keys.has(k) ? 'checked' : ''}><i></i><span class="small">${esc(bvsCheck(k)[1])}</span></label>`).join('')}</div></div>`).join('')}</div>`,
    { size: 'lg', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Save', { c: 'primary', act: 'cmAssignSave' })}` });
};
ACT.cmAssignPick = el => { S.cmPick = el.value; ACT.cmAssign({ dataset: { id: el.value } }); };
ACT.cmCatAll = el => { const bx = $$(`.cma-k[data-cat="${el.dataset.cat}"]`), on = bx.some(x => !x.checked); bx.forEach(x => { x.checked = on; }); el.textContent = on ? 'Clear' : 'Select all'; };
ACT.cmAssignSave = () => {
  const code = $('#cmaCl').value, picked = new Set($$('.cma-k:checked').map(x => x.value));
  CLIENT_CHECKS[code] = BVS_CHECKS.map(x => x[0]).filter(k => picked.has(k));
  closeAll(); rerender(); toast(`${picked.size} checks assigned to ${esc(clientBy(code).name)}`); SQ_BRIDGE.saveNow();
};

/* ---------- Escalation matrix ---------- */
const emTab = () => {
  if (EM.rows === null) return '<div class="card"><div class="card-b faint small">Loading…</div></div>';
  const rows = EM.rows.map(m => ({ ...m, name: (clientBy(m.client) || {}).name || m.client, n: m.levels.length }));
  const none = cmClients().filter(c => !EM.rows.some(m => m.client === c.code));
  return `${none.length ? `<div class="callout warn u-mb-gap">${ic('triangle-alert')}<div><b>${none.length} ${none.length === 1 ? 'client has' : 'clients have'} no escalation matrix:</b> ${none.map(c => esc(c.name)).join(', ')}. Escalations can’t be raised for them until one is set up.</div></div>` : ''}
  ${rows.length ? table('emT', { key: 'client', rows, open: 'emEdit', sort: 'name', cols: [
    { k: 'name', l: 'Client', r: m => `<b>${esc(m.name)}</b>` },
    { k: 'levels', l: 'Escalation path', sort: false, r: m => `<ol class="esc-steps" style="min-width:280px">${m.levels.map(l => `<li><span class="esc-dot">L${l.level}</span><div class="small"><b>${l.contacts.map(c => esc(c.name)).join(', ')}</b><div class="faint tiny">${l.contacts.map(c => `${esc(c.role)}${c.side === 'Client' ? ' (client)' : ''}`).join(' · ')}${l.hours && l.level < m.levels.length ? ` · moves up after ${l.hours} h` : ''}</div></div></li>`).join('')}</ol>` },
    { k: 'autoTat', l: 'Automatic', r: m => m.autoTat ? tchip('On TAT breach', 'info') : '<span class="faint small">Manual only</span>' },
    { k: 'cc', l: 'Always copied', r: m => `<span class="small">${esc(m.cc || '—')}</span>` },
    { k: 'act', l: '', sort: false, r: m => cmCanEsc() ? btn('Edit', { c: 'xs', ic: 'pencil', act: 'emEdit', data: `data-id="${m.client}"` }) : '' }] })
    : card('', empty('No escalation matrices yet', 'Set up who is emailed, in which order, when something goes wrong for a client.', 'git-branch', cmCanEsc() ? btn('Set up escalation matrix', { c: 'primary', act: 'emEdit' }) : ''))}`;
};
let EMD = null;   // matrix being edited
const emDefault = code => {
  const cl = clientBy(code) || {}, crt = USERS.find(u => u.role === 'CRT') || {}, mgr = USERS.find(u => u.role === 'Manager') || {}, sa = USERS.find(u => u.role === 'Super Admin') || {};
  return { client: code, autoTat: false, cc: '', levels: [
    { hours: 24, contacts: [{ side: 'Voltech', role: 'CRT · account owner', name: crt.name || '', email: crt.email || '' }, ...(cl.spoc ? [{ side: 'Client', role: 'Client SPOC', name: cl.spoc, email: cl.email || '' }] : [])] },
    { hours: 48, contacts: [{ side: 'Voltech', role: 'Operations Manager', name: mgr.name || '', email: mgr.email || '' }] },
    { hours: 0, contacts: [{ side: 'Voltech', role: 'Director', name: sa.name || '', email: sa.email || '' }] }] };
};
ACT.emEdit = el => {
  const id = el && el.dataset && el.dataset.id, cur = id && (EM.rows || []).find(m => m.client === id);
  const free = cmClients().filter(c => !(EM.rows || []).some(m => m.client === c.code));
  if (!id && !free.length) { toast('Every client already has a matrix — edit it from the list', 'info'); return; }
  EMD = cur ? JSON.parse(JSON.stringify(cur)) : emDefault(free[0].code); EMD.isNew = !cur;
  modal(cur ? `Escalation matrix · ${esc((clientBy(id) || {}).name || id)}` : 'Set up escalation matrix', '<div id="emEd"></div>', { size: 'lg', sub: 'Level 1 is emailed when an escalation is raised. If it is still open after the hours you set, it moves to the next level, copying the earlier ones.',
    foot: `${cur ? `<button class="btn ghost" data-act="emDel" style="margin-right:auto">${ic('trash-2', 'sm')}Remove matrix</button>` : ''}<button class="btn" data-act="closeAll">Cancel</button>${btn('Save matrix', { c: 'primary', act: 'emSave' })}` });
  emxPaint();
};
const emxPaint = () => { const box = $('#emEd'); if (!box) return; const D = EMD;
  box.innerHTML = `${D.isNew ? field('Client', sel(cmClients().filter(c => !(EM.rows || []).some(m => m.client === c.code)).map(c => [c.code, c.name]), { id: 'emCl', v: D.client, attr: 'data-change="emClient"' })) : ''}
  <div class="col u-mt-3" style="gap:12px">${D.levels.map((l, li) => `<div class="fieldset"><legend class="row between" style="width:100%"><span>Level ${li + 1}</span><span class="row tight">${li < D.levels.length - 1 ? `<label class="small row tight">Moves up after <input class="input sm" type="number" min="1" max="720" style="width:72px" data-em="hours" data-l="${li}" value="${l.hours || ''}"> hours</label>` : '<span class="faint small">Top level</span>'}${D.levels.length > 1 ? `<button type="button" class="btn xs ghost icon" data-act="emLvDel" data-l="${li}" title="Remove level ${li + 1}" aria-label="Remove level ${li + 1}">${ic('trash-2', 'sm')}</button>` : ''}</span></legend>
    <div class="col" style="gap:6px">${l.contacts.map((c, ci) => `<div class="esc-lv" style="grid-template-columns:110px 1.1fr 1.2fr 1.5fr 36px"><select class="select sm" data-em="side" data-l="${li}" data-c="${ci}" aria-label="Side">${['Voltech', 'Client'].map(s => `<option ${c.side === s ? 'selected' : ''}>${s}</option>`).join('')}</select><input class="input sm" placeholder="Role, e.g. Operations Manager" data-em="role" data-l="${li}" data-c="${ci}" value="${esc(c.role)}" aria-label="Role"><input class="input sm" placeholder="Name" data-em="name" data-l="${li}" data-c="${ci}" value="${esc(c.name)}" list="emPeople" aria-label="Name"><input class="input sm" placeholder="Email" type="email" data-em="email" data-l="${li}" data-c="${ci}" value="${esc(c.email)}" aria-label="Email"><button type="button" class="btn xs ghost icon" data-act="emPDel" data-l="${li}" data-c="${ci}" aria-label="Remove person">${ic('x', 'sm')}</button></div>`).join('')}
    <button type="button" class="btn xs ghost" data-act="emPAdd" data-l="${li}" style="align-self:flex-start">${ic('plus', 'sm')}Add person</button></div></div>`).join('')}
    <button type="button" class="btn sm" data-act="emLvAdd" style="align-self:flex-start">${ic('plus', 'sm')}Add level ${D.levels.length + 1}</button></div>
  <div class="form-grid u-mt-3">${field('Always copy (optional)', inp({ id: 'emCc', v: D.cc || '', ph: 'e.g. bgv-escalations@voltechhr.in' }), { hint: 'Comma-separated emails copied on every escalation' })}${field('Raise automatically', sw('When a case breaches its TAT', !!D.autoTat, 'emAuto'))}</div>
  <datalist id="emPeople">${USERS.map(u => `<option value="${esc(u.name)}">${esc(u.role)}</option>`).join('')}</datalist>
  <p class="small" id="emErr" role="alert" style="color:var(--bad);margin-top:8px"></p>`;
};
document.addEventListener('input', e => { const x = e.target; if (!EMD || !x.dataset || !x.dataset.em) return; const l = EMD.levels[+x.dataset.l];
  if (x.dataset.em === 'hours') l.hours = +x.value || 0; else { l.contacts[+x.dataset.c][x.dataset.em] = x.value;
    if (x.dataset.em === 'name') { const u = USERS.find(u => u.name === x.value); if (u) { const c = l.contacts[+x.dataset.c]; if (!c.email) { c.email = u.email; const em = $(`[data-em="email"][data-l="${x.dataset.l}"][data-c="${x.dataset.c}"]`); if (em) em.value = u.email; } if (!c.role) { c.role = u.role; const r = $(`[data-em="role"][data-l="${x.dataset.l}"][data-c="${x.dataset.c}"]`); if (r) r.value = u.role; } } } } });
document.addEventListener('change', e => { const x = e.target; if (EMD && x.dataset && x.dataset.em === 'side') EMD.levels[+x.dataset.l].contacts[+x.dataset.c].side = x.value; });
const emSync = () => { EMD.cc = ($('#emCc') || {}).value || ''; EMD.autoTat = !!($('#emAuto') || {}).checked; };
ACT.emClient = el => { emSync(); const d = emDefault(el.value); d.isNew = true; EMD = d; emxPaint(); };
ACT.emLvAdd = () => { emSync(); EMD.levels.push({ hours: 0, contacts: [{ side: 'Voltech', role: '', name: '', email: '' }] }); const p = EMD.levels[EMD.levels.length - 2]; if (p && !p.hours) p.hours = 24; emxPaint(); };
ACT.emLvDel = el => { emSync(); EMD.levels.splice(+el.dataset.l, 1); emxPaint(); };
ACT.emPAdd = el => { emSync(); EMD.levels[+el.dataset.l].contacts.push({ side: 'Voltech', role: '', name: '', email: '' }); emxPaint(); };
ACT.emPDel = el => { emSync(); const l = EMD.levels[+el.dataset.l]; l.contacts.splice(+el.dataset.c, 1); if (!l.contacts.length) l.contacts.push({ side: 'Voltech', role: '', name: '', email: '' }); emxPaint(); };
ACT.emSave = async el => { emSync(); el.disabled = true;
  try { await SQ_BRIDGE.api(`/escalation-matrix/${encodeURIComponent(EMD.client)}`, { method: 'PUT', body: { levels: EMD.levels, cc: EMD.cc, autoTat: EMD.autoTat } }); closeAll(); EMD = null; EM.rows = null; S.tab.cm = 'matrix'; rerender(); toast('Escalation matrix saved'); }
  catch (e) { el.disabled = false; $('#emErr').textContent = e.message; } };
ACT.emDel = () => { const code = EMD.client; cstConfirm('Remove escalation matrix?', 'Open escalations for this client stop moving up. You can set it up again later.', 'Remove', async () => { try { await SQ_BRIDGE.api(`/escalation-matrix/${encodeURIComponent(code)}`, { method: 'DELETE' }); EMD = null; EM.rows = null; closeAll(true); rerender(); toast('Matrix removed'); } catch (e) { toast(esc(e.message), 'bad'); } }, { icon: 'trash-2' }); };

/* ---------- Escalations ---------- */
const ESC_CATS = ['TAT breach', 'Report quality', 'Delayed response', 'Data protection', 'Billing', 'Candidate complaint', 'Other'];
const SEV_TONE = { Low: '', Medium: 'info', High: 'warn', Critical: 'bad' };
const escTab = () => {
  if (ESC.rows === null) return '<div class="card"><div class="card-b faint small">Loading…</div></div>';
  const rows = ESC.rows.map(e => ({ ...e, clientName: (clientBy(e.client_code) || {}).name || e.client_code, cand: (CANDS.find(c => c.id === e.cand_id) || {}).name || '', due: utc(e.next_at), raised: utc(e.raised_at) }));
  const k = (l, v, i, tone) => kpi({ l, v, ic: i, tone });
  return `<div class="grid g4 u-mb-gap">${k('Open', rows.filter(e => e.status === 'Open').length, 'siren', 'bad')}${k('At level 2 or higher', rows.filter(e => e.status === 'Open' && e.level > 1).length, 'chevrons-up', 'warn')}${k('Resolved', rows.filter(e => e.status === 'Resolved').length, 'circle-check', 'ok')}${k('Emails not delivered', rows.reduce((a, e) => a + e.events.filter(x => x.action === 'Email not sent').length, 0), 'mail', 'pause')}</div>
  ${rows.length ? table('escT', { key: 'id', rows, open: 'escOpen', sort: 'raised', dir: -1, sv: {},
    filters: [{ k: 'status', l: 'Status', opts: ['Open', 'Resolved', 'Cancelled'] }, { k: 'severity', l: 'Severity', opts: ['Critical', 'High', 'Medium', 'Low'] }, { k: 'clientName', l: 'Client', opts: [...new Set(rows.map(r => r.clientName))].sort() }],
    cols: [{ k: 'subject', l: 'Escalation', r: e => `<b class="small">${esc(e.subject)}</b><div class="faint tiny">${esc(e.clientName)}${e.cand ? ` · ${esc(e.cand)}` : ''}</div>` },
      { k: 'category', l: 'Category', r: e => `<span class="small">${esc(e.category)}</span>` }, { k: 'severity', l: 'Severity', r: e => tchip(e.severity, SEV_TONE[e.severity]) },
      { k: 'level', l: 'Level', cls: 'num', r: e => `<b>L${e.level}</b>` }, { k: 'status', l: 'Status', r: e => tchip(e.status, e.status === 'Open' ? 'bad' : e.status === 'Resolved' ? 'ok' : '') },
      { k: 'due', l: 'Moves up', r: e => e.status === 'Open' ? (e.due ? `<span class="small">${relIn(e.due)}</span>` : '<span class="faint small">Top level</span>') : '<span class="faint small">—</span>', sv: e => e.due ? +e.due : 9e15 },
      { k: 'raised', l: 'Raised', r: e => `<span class="small nowrap">${fmtDs(e.raised)}</span><div class="faint tiny">${esc(e.raised_by_name || 'Automatic')}</div>`, sv: e => +e.raised }] })
    : card('', empty('No escalations', 'Raise one when a client issue needs attention: the client’s matrix decides who is emailed.', 'siren', cmCanEsc() ? btn('Raise escalation', { c: 'primary', act: 'escNew' }) : ''))}`;
};
ACT.escNew = el => {
  const withM = cmClients().filter(c => (EM.rows || []).some(m => m.client === c.code));
  if (!withM.length) { toast('Set up an escalation matrix for the client first', 'warn'); S.tab.cm = 'matrix'; if (cmOn()) rerender(); else { S.tab.um = 'clients'; go('users'); }; return; }
  const code = (el && el.dataset && el.dataset.client && withM.some(c => c.code === el.dataset.client)) ? el.dataset.client : withM[0].code;
  const cands = CANDS.filter(c => c.client === code);
  modal('Raise escalation', `<div class="form-grid">${field('Client', sel(withM.map(c => [c.code, c.name]), { id: 'esCl', v: code, attr: 'data-change="escNewPick"' }), { req: true })}${field('Candidate (optional)', sel([['', '—'], ...cands.map(c => [c.id, c.name])], { id: 'esCand' }))}${field('Category', sel(ESC_CATS, { id: 'esCat' }))}${field('Severity', sel(['Low', 'Medium', 'High', 'Critical'], { id: 'esSev', v: 'Medium' }))}</div>
    ${field('Subject', inp({ id: 'esSub', ph: 'e.g. Final report delayed beyond agreed TAT' }), { req: true, full: true })}<div class="u-mt-3">${field('What happened', ta({ id: 'esDet', ph: 'Facts, dates, what the client asked for' }), { req: true, full: true })}</div>
    <div id="esPath" class="u-mt-3">${escPathHTML(code)}</div><p class="small" id="esErr" role="alert" style="color:var(--bad)"></p>`,
    { size: 'lg', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Raise and email level 1', { c: 'primary', ic: 'siren', act: 'escSave' })}` });
};
const escPathHTML = code => { const m = (EM.rows || []).find(x => x.client === code); return m ? `<div class="callout">${ic('git-branch')}<div class="small"><b>Who is emailed:</b> ${m.levels.map(l => `L${l.level} ${l.contacts.map(c => esc(c.name)).join(', ')}${l.hours && l.level < m.levels.length ? ` (after ${l.hours} h)` : ''}`).join(' → ')}</div></div>` : ''; };
ACT.escNewPick = el => { const s = $('#esCand'); s.innerHTML = `<option value="">—</option>${CANDS.filter(c => c.client === el.value).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}`; $('#esPath').innerHTML = escPathHTML(el.value); };
ACT.escSave = async el => {
  const cand = $('#esCand').value, body = { client: $('#esCl').value, cand: cand || null, candName: cand ? (CANDS.find(c => c.id === cand) || {}).name : '', category: $('#esCat').value, severity: $('#esSev').value, subject: $('#esSub').value, details: $('#esDet').value };
  el.disabled = true;
  try { const r = await SQ_BRIDGE.api('/escalations', { method: 'POST', body }); closeAll(); ESC.rows = null; S.tab.cm = 'esc'; if (cmOn()) rerender(); else { S.tab.um = 'clients'; go('users'); };
    toast(r.mail.status === 'sent' ? `Escalation raised · emailed ${esc(r.mail.who || r.mail.to)}` : r.mail.status === 'not-configured' ? 'Escalation raised · email not sent: outgoing email (SMTP) is not set up' : `Escalation raised · email failed: ${esc(r.mail.error || '')}`, r.mail.status === 'sent' ? 'ok' : 'warn'); }
  catch (e) { el.disabled = false; $('#esErr').textContent = e.message; }
};
ACT.escOpen = el => { const e = (ESC.rows || []).find(x => String(x.id) === el.dataset.id); if (!e) return;
  const m = (EM.rows || []).find(x => x.client === e.client_code), cand = CANDS.find(c => c.id === e.cand_id), open = e.status === 'Open';
  drawer(esc(e.subject), `<dl class="kv u-mb-4"><dt>Client</dt><dd>${esc((clientBy(e.client_code) || {}).name || e.client_code)}</dd>${cand ? `<dt>Candidate</dt><dd>${esc(cand.name)}</dd>` : ''}<dt>Category</dt><dd>${esc(e.category)}</dd><dt>Severity</dt><dd>${tchip(e.severity, SEV_TONE[e.severity])}</dd><dt>Status</dt><dd>${tchip(e.status, open ? 'bad' : e.status === 'Resolved' ? 'ok' : '')}</dd><dt>Level</dt><dd>L${e.level}${open && e.next_at ? ` · moves up ${relIn(utc(e.next_at))}` : ''}</dd><dt>Raised</dt><dd>${fmtDs(utc(e.raised_at))} · ${esc(e.raised_by_name || 'automatically')}</dd></dl>
    <div class="fieldset u-mb-4"><legend>What happened</legend><p class="small" style="white-space:pre-wrap">${esc(e.details)}</p></div>
    ${e.resolution ? `<div class="fieldset u-mb-4"><legend>Resolution</legend><p class="small" style="white-space:pre-wrap">${esc(e.resolution)}</p></div>` : ''}
    ${m ? `<h3 class="u-mb-10px">Escalation path</h3><ol class="esc-steps u-mb-4">${m.levels.map(l => `<li><span class="esc-dot ${l.level < e.level ? 'ok' : l.level === e.level && open ? 'on' : ''}">L${l.level}</span><div class="small"><b>${l.contacts.map(c => esc(c.name)).join(', ')}</b><div class="faint tiny">${l.contacts.map(c => `${esc(c.role)} · ${esc(c.email)}`).join(' — ')}</div></div></li>`).join('')}</ol>` : ''}
    ${open && cmCanEsc() ? `<div class="row tight u-mb-4" style="flex-wrap:wrap">${btn('Resolve', { c: 'sm primary', ic: 'circle-check', act: 'escResolve', data: `data-id="${e.id}"` })}${m && e.level < m.levels.length ? btn(`Escalate to L${e.level + 1} now`, { c: 'sm', ic: 'chevrons-up', act: 'escUp', data: `data-id="${e.id}"` }) : ''}${btn('Cancel', { c: 'sm ghost', ic: 'circle-x', act: 'escCancel', data: `data-id="${e.id}"` })}</div>` : ''}
    <h3 class="u-mb-10px">History</h3><div class="timeline">${e.events.map(x => `<div class="tl ${/not sent|Cancel/.test(x.action) ? 'warn' : /Resolved|sent/.test(x.action) ? 'ok' : /Escalated|Top/.test(x.action) ? 'bad' : ''}"><div class="row between"><b>${esc(x.action)}${x.level ? ` · L${x.level}` : ''}</b><time>${fmtDs(utc(x.at))} ${utc(x.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</time></div>${x.note ? `<p>${esc(x.note)}</p>` : ''}<p class="faint tiny">${esc(x.by_name || 'System')}</p></div>`).join('')}</div>`,
    { wide: true, sub: `${esc(e.category)} · L${e.level}` }); };
const escReopen = id => { ESC.rows = null; escLoad().then(() => ACT.escOpen({ dataset: { id: String(id) } })); };
ACT.escUp = async el => { try { const r = await SQ_BRIDGE.api(`/escalations/${el.dataset.id}/escalate`, { method: 'POST', body: {} }); toast(r.top ? 'Already at the top level' : r.mail && r.mail.status === 'sent' ? `Moved to L${r.level} · emailed` : `Moved to L${r.level} · email not sent`, r.mail && r.mail.status !== 'sent' ? 'warn' : 'ok'); escReopen(el.dataset.id); } catch (e) { toast(esc(e.message), 'bad'); } };
ACT.escResolve = el => reasonDlg('Resolve escalation', 'Everyone already informed gets a resolution email.', 'Resolve', async r => { try { await SQ_BRIDGE.api(`/escalations/${el.dataset.id}/resolve`, { method: 'POST', body: { resolution: r } }); toast('Resolved · resolution emailed'); escReopen(el.dataset.id); } catch (e) { toast(esc(e.message), 'bad'); } }, { label: 'How it was resolved' });
ACT.escCancel = el => reasonDlg('Cancel escalation', 'Use this when it was raised by mistake. Nobody is emailed.', 'Cancel escalation', async r => { try { await SQ_BRIDGE.api(`/escalations/${el.dataset.id}/cancel`, { method: 'POST', body: { reason: r } }); toast('Escalation cancelled'); escReopen(el.dataset.id); } catch (e) { toast(esc(e.message), 'bad'); } });

/* ---------- client details: "Raise escalation" button + checks grouped by category ---------- */
{
  const orig = VIEWS.customer;
  VIEWS.customer = () => {
    let h = orig().replace(/<\/svg>Pricing/, '</svg>Checks &amp; pricing');
    const c = cstBy(S.custId);
    if (c && cmCanEsc() && clientBy(c.code)) h = h.replace(`${btn('Edit', { c: 'primary', ic: 'pencil', act: 'cstEdit', data: `data-id="${c.id}"` })}`, `${btn('Raise escalation', { ic: 'siren', act: 'escNew', data: `data-client="${c.code}"` })}${btn('Edit', { c: 'primary', ic: 'pencil', act: 'cstEdit', data: `data-id="${c.id}"` })}`);
    if (EM.rows === null) emLoad();
    return h;
  };
  const pricing = cstTabPackages;
  cstTabPackages = c => `${cmCatSection(c)}<div class="cdx-sh u-mt-4"><h4>${ic('indian-rupee', 'sm')}Prices</h4></div>${pricing(c)}`;
}
/* the client's checks by category: forms assigned for data entry + templates it is billed for (packages / per-check rates) */
function cmCatSection(c) {
  const code = c.code, forms = (CLIENT_CHECKS[code] || []).map(k => ({ cat: deCatOf(k), name: bvsCheck(k)[1], how: 'Data entry form' }));
  const rate = {}; (cstHasChk(c) ? cstRates(c) : []).forEach(r => { rate[r.tpl] = r; });
  const tpls = new Map();
  (cstHasPk(c) ? cstActivePk(c) : []).forEach(p => p.tpls.forEach(id => { const t = cstTpl(id); if (t) tpls.set(id, { cat: t.vt || 'Verification', name: t.name, how: `In package “${p.name}”` }); }));
  Object.values(rate).forEach(r => { const t = cstTpl(r.tpl); if (t) tpls.set(r.tpl, { cat: t.vt || 'Verification', name: t.name, how: `${cstAmt(r.amount)} per check` }); });
  const all = [...tpls.values(), ...forms.filter(f => ![...tpls.values()].some(t => t.name === f.name))].filter(x => x.cat && !/Candidate Information|Reporting/.test(x.cat));
  const g = groupBy(all, x => x.cat), cats = Object.keys(g).sort(catSort);
  return `<div class="cdx-sh"><h4>${ic('list-checks', 'sm')}Checks by category<span>${all.length}</span></h4>${btn('Assign checks', { c: 'sm', ic: 'pencil', act: 'cmAssign', data: `data-id="${code}"` })}</div>
  ${cats.length ? `<div class="grid g3" style="gap:12px">${cats.map(k => `<div class="cdx-c"><header><h3>${esc(k)}<span class="cdx-n">${g[k].length}</span></h3></header><div class="list">${g[k].map(x => `<div class="li"><div class="meta"><b class="small">${esc(x.name)}</b><small>${esc(x.how)}</small></div></div>`).join('')}</div></div>`).join('')}</div>`
    : `<div class="cdx-c"><p class="cdx-e cdx-e-pad">${ic('info', 'sm')}<span>No checks assigned yet.</span></p></div>`}`;
}
