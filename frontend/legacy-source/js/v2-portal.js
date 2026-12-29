/* Client portal, for a client's own sign-in (User Management → client accounts; roles Client Admin and Client User).
     portal / portal-track   the client's cases and where each one is
     portal-add              share a case, with or without documents → CRT Intake (backend/src/routes/portal.js)
   The portal pages that still show sample content (insufficiency, reports, invoices, users) are not shown to a real client account.
   Staff who preview the portal keep the sample pages. */
{
  const live = () => isClient() && !!(window.SQ_BRIDGE && SQ_BRIDGE.user && /^client/.test(SQ_BRIDGE.user.role)), code = () => SQ_BRIDGE.user.clientCode, org = () => (clientBy(code()) || {}).name || '';
  const PT = { rows: null, err: '', f: {}, docs: true, files: new Map(), errs: {}, msg: '', busy: '' };
  const TONE = { Received: 'info', 'Collecting documents': 'warn', 'Data entry': 'accent', 'In verification': 'accent', 'On hold': 'pause', Completed: 'ok' };
  const FIELDS = [['first', 'First name', 1], ['last', 'Last name'], ['contact', 'Mobile number', 1, 'tel'], ['email', 'Email ID', 1, 'email'], ['emp', 'Employee code'], ['dob', 'Date of birth', 0, 'date']];
  const load = async () => { try { PT.rows = (await SQ_BRIDGE.api('/portal/cases')).rows; PT.err = ''; } catch (e) { PT.rows = []; PT.err = e.message; } if (/^portal/.test(S.route)) rerender(); };
  const list = () => { if (!PT.rows) { load(); return card('', '<p class="faint small">Loading…</p>'); }
    if (PT.err) return card('', `<div class="callout bad">${ic('circle-x')}<div class="grow">${esc(PT.err)}</div>${btn('Try again', { c: 'sm', act: 'ptReload' })}</div>`);
    if (!PT.rows.length) return card('', empty('No cases yet', 'Cases you share with us are listed here with their status.', 'users', btn('Add a candidate', { c: 'primary', ic: 'user-plus', act: 'go', data: 'data-r="portal-add"' })));
    return table('ptCases', { key: 'id', rows: PT.rows, sort: 'at', dir: -1, filters: [{ k: 'status', l: 'Status', opts: [...new Set(PT.rows.map(r => r.status))].sort() }], cols: [
      { k: 'name', l: 'Candidate', r: r => `<b>${esc(r.name)}</b><div class="faint tiny">${esc(r.id)}${r.emp ? ` · ${esc(r.emp)}` : ''}</div>` }, { k: 'status', l: 'Status', r: r => tchip(r.status, TONE[r.status]) },
      { k: 'docsDone', l: 'Documents', r: r => (r.docs ? `${r.docsDone} of ${r.docs}` : '<span class="faint small">None needed</span>') }, { k: 'at', l: 'Shared', r: r => `<span class="small nowrap">${wfWhen(r.at)}</span><div class="faint tiny">${esc(r.by)}</div>` }] }); };
  ACT.ptReload = () => { PT.rows = null; rerender(); };
  const page = (t, sub) => () => `${head(t, sub(), `${btn('Refresh', { ic: 'refresh-cw', act: 'ptReload' })}${btn('Add a candidate', { c: 'primary', ic: 'user-plus', act: 'go', data: 'data-r="portal-add"' })}`)}${list()}`;
  const add = () => {
    const ck = wfChecks(code()), req = wfReq(ck);
    return `${head('Add a candidate', esc(org()), btn('Your cases', { ic: 'list-checks', act: 'go', data: 'data-r="portal-track"' }))}
     ${ck.length ? '' : `<div class="callout warn u-mb-gap">${ic('triangle-alert')}<div>No checks are set up for your organisation yet. Contact your Voltech coordinator.</div></div>`}
     ${card('Do you have the documents?', `<div class="pt-way" role="radiogroup" aria-label="Documents"><label><input type="radio" name="ptWay" data-change="ptWay" value="1" ${PT.docs ? 'checked' : ''}><span><b>Yes, I will upload them now</b><small>Our team starts the data entry directly.</small></span></label><label><input type="radio" name="ptWay" data-change="ptWay" value="0" ${PT.docs ? '' : 'checked'}><span><b>No, only the candidate’s details</b><small>Our team contacts the candidate and collects the documents.</small></span></label></div>`)}
     <div class="u-mt-gap">${card('Candidate', `<div class="form-grid" id="ptF">${FIELDS.map(([k, l, r, t]) => baErr(field(l, `<input class="input" id="pt_${k}" data-pt="${k}" type="${t || 'text'}" value="${esc(PT.f[k] || '')}" autocomplete="off" ${k === 'dob' ? `max="${baIso(new Date())}"` : ''}>`, { req: !!r }), PT.errs[k])).join('')}</div>${ck.length ? `<p class="small faint u-mt-14px">Checks: ${ck.map(k => esc(k.label.replace(/ check$/, ''))).join(', ')}</p>` : ''}`)}</div>
     ${PT.docs && req.length ? `<div class="u-mt-gap">${card('Documents', `<div class="pt-docs">${req.map(d => { const F = PT.files.get(d.key) || []; return `<div><div class="grow"><b>${esc(d.doc)}</b><small>${F.length ? F.map(f => esc(f.name)).join(', ') : `For ${esc(d.checks.join(', '))}`}</small></div>${F.length ? `${tchip(`${F.length} chosen`, 'ok')}<button class="btn xs ghost" data-act="ptClear" data-key="${esc(d.key)}">Remove</button>` : ''}<label class="btn sm">${ic('upload', 'sm')}${F.length ? 'Add' : 'Choose file'}<input type="file" class="sr-only" multiple accept="image/*,application/pdf" data-change="ptFile" data-key="${esc(d.key)}"></label></div>`; }).join('')}</div>`, { sub: 'PDF or image, up to 10 MB each' })}</div>` : ''}
     <div class="wcl-foot"><p class="small" role="alert" id="ptMsg">${esc(PT.msg)}</p>${btn(PT.busy || 'Share this case', { c: 'primary', ic: 'send', act: 'ptSend', dis: !!PT.busy || !ck.length })}</div>`;
  };
  document.addEventListener('input', e => { const x = e.target.closest && e.target.closest('[data-pt]'); if (x) { PT.f[x.dataset.pt] = x.value; delete PT.errs[x.dataset.pt]; } });
  ACT.ptWay = el => { PT.docs = el.value === '1'; PT.msg = ''; rerender(); };
  ACT.ptFile = el => { const fs = [...el.files].filter(baOkFile), k = el.dataset.key; if (fs.length) { PT.files.set(k, [...(PT.files.get(k) || []), ...fs]); PT.msg = ''; rerender(); } };
  ACT.ptClear = el => { PT.files.delete(el.dataset.key); rerender(); };
  ACT.ptSend = async () => {
    const ck = wfChecks(code()), req = wfReq(ck), F = PT.docs ? [...PT.files].flatMap(([key, L]) => L.map(f => ({ key, f }))) : [], none = req.filter(d => !(PT.files.get(d.key) || []).length);
    if (PT.docs && req.length && !F.length) { PT.msg = 'Choose the documents, or select “No, only the candidate’s details”.'; rerender(); return; }
    const go1 = async () => {
      PT.busy = 'Sharing…'; PT.msg = ''; rerender(); let id;
      try { const r = await SQ_BRIDGE.api('/portal/cases', { method: 'POST', body: { documents: PT.docs, fields: PT.f, checks: ck, req } }); id = r.record.k; SQ_BRIDGE.merge('CANDS', [r.record]); }
      catch (e) { PT.busy = ''; PT.errs = (e.body && e.body.fields) || {}; PT.msg = e.message; rerender(); return; }
      const bad = [];
      for (const [i, x] of F.entries()) { PT.busy = `Uploading ${i + 1} of ${F.length}…`; rerender(); try { await SQ_BRIDGE.api(`/portal/cases/${id}/files`, { method: 'POST', body: { key: x.key, name: x.f.name, type: x.f.type, data: await deFileData(x.f) } }); } catch (e) { bad.push(`${x.f.name}: ${e.message}`); } }
      const name = [PT.f.first, PT.f.last].filter(Boolean).join(' '); Object.assign(PT, { rows: null, f: {}, files: new Map(), errs: {}, msg: '', busy: '' }); go('portal-track');
      if (bad.length) modal('Some files were not uploaded', `<p>The case of ${esc(name)} was shared, but these files were not. Send them to your Voltech coordinator by email.</p><ul class="u-mt-6px">${bad.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`, { size: 'sm', foot: '<button class="btn primary" data-act="closeAll">Close</button>' }); else toast(`${esc(name)} was shared with Voltech`);
    };
    if (PT.docs && none.length) cstConfirm('Some documents are missing', `Not chosen: ${none.map(d => esc(d.doc)).join(', ')}. You can share the case as it is; our team checks what is needed.`, 'Share the case', go1, { icon: 'file-warning', danger: false }); else go1();
  };
  const soon = t => () => `${head(t, esc(org()), '')}${card('', empty('Not available in the portal yet', 'Your Voltech coordinator sends you this by email.', 'mail'))}`;
  const own = { portal: page('Your cases', () => esc(org())), 'portal-track': page('Your cases', () => esc(org())), 'portal-add': add, 'portal-insuff': soon('Insufficiency'), 'portal-reports': soon('Reports'), 'portal-invoices': soon('Invoices'), 'portal-users': soon('Users') };
  Object.entries(own).forEach(([r, v]) => { const demo = VIEWS[r]; VIEWS[r] = () => (live() ? v() : demo()); });
  if (window.SQ_BRIDGE && /^client/.test((SQ_BRIDGE.user || {}).role || '')) CNAV.forEach(g => { if (/Zentrix/.test(g.g)) g.g = 'Client Portal'; g.items.forEach(i => { TITLES[i[0]] = [i[1], 'Client Portal']; if (typeof i[4] === 'number') i[4] = 0; }); ROLES.filter(r => /^client/.test(r.id)).forEach(r => { r.scope = r.id === 'clientadmin' ? 'Own organisation' : 'Own submissions'; }); });
}
