/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Vendors: send selected checks to an external vendor, track them, record the vendor's report,
   then accept the result (it becomes the check's result) or return it to the vendor.
   Records: VASSIGN (MySQL table vendor_assignments). Vendors: Vendor Master (VENDORS, now editable). */

const VASSIGN = [];
const VA_OPEN = ['Assigned', 'Acknowledged', 'In Progress', 'Returned'];
const VA_TONE = { Assigned: 'info', Acknowledged: 'teal', 'In Progress': 'accent', 'Report Submitted': 'warn', Accepted: 'ok', Returned: 'bad', Cancelled: '' };
const VA_RESULTS = ['Verified – Clear', 'Verified – Discrepancy', 'Unable to Verify', 'Negative'];
const VA_CATS = { 'Address verification': ['Address', 'Neighbourhood', 'Database'], 'Education verification': ['Education'], 'Employment verification': ['Employment'], 'Identity verification': ['Identity'], 'Court / database checks': ['Court', 'Database', 'Criminal'], 'Drug / medical test': ['Drug', 'Medical', 'Health'], 'Address / field': ['Address', 'Neighbourhood', 'Database'], 'Police verification': ['Criminal', 'Court', 'Police'], 'Education (remote)': ['Education'], 'Drug / medical': ['Drug', 'Medical', 'Health'] };

const vaNow = () => new Date().toISOString();
const vaMe = () => (window.SQ_BRIDGE && SQ_BRIDGE.user.name) || (ROLES.find(r => r.id === S.role) || {}).person || 'Me';
const vaDay = iso => iso ? fmtDs(new Date(iso)) : '—';
const vaYmd = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const vaIsOpen = a => VA_OPEN.includes(a.status);
const vaOverdue = a => vaIsOpen(a) && a.due && new Date(a.due + 'T23:59:59') < new Date();
const vaForCheck = id => VASSIGN.find(a => a.checkId === id && a.status !== 'Cancelled' && a.status !== 'Accepted');
const vContact = v => { const c = (typeof NC_VC !== 'undefined' && NC_VC[v.id]) || []; return { spoc: v.spoc || c[1] || '', email: v.email || c[2] || '', phone: v.phone || c[3] || '' }; };
const vSuits = (v, k) => { const cat = (catBy(k.code) || {}).cat || k.cat || ''; return (VA_CATS[v.type] || v.cats || []).some(c => cat.toLowerCase().includes(c.toLowerCase())); };
const vaLog = (a, act, note = '') => { a.hist = a.hist || []; a.hist.unshift({ a: act, d: note, at: vaNow(), by: vaMe() }); a.upd = vaNow(); };
const vaFind = id => VASSIGN.find(a => a.id === id);
const vaMail = (a, subject, text) => SQ_BRIDGE.api('/mail/send', { method: 'POST', body: { to: a.vendorEmail, subject, text, context: `vendor:${a.id}` } })
  .then(r => { vaLog(a, r.status === 'sent' ? 'Email sent to vendor' : 'Email not sent', r.status === 'sent' ? subject : (r.error || r.status)); return r; })
  .catch(e => { vaLog(a, 'Email not sent', e.message); return { status: 'failed', error: e.message }; });

/* ---------- assign selected checks ---------- */
ACT.vaAssign = el => {
  const c = CANDS.find(x => x.id === (el.dataset.cand || S.vcand)); if (!c) return;
  const ids = el.dataset.check ? [el.dataset.check] : [...(S.vsel || [])];
  const ks = c.checks.filter(k => ids.includes(k.id) && !vaForCheck(k.id));
  if (!ks.length) { toast('Select checks that are not already with a vendor', 'warn'); return; }
  const vs = [...VENDORS].filter(v => v.status !== 'Inactive').sort((a, b) => ks.filter(k => vSuits(b, k)).length - ks.filter(k => vSuits(a, k)).length);
  const v0 = vs[0], due = vaYmd(dAdd(new Date(), Math.ceil(v0 ? v0.tat || 5 : 5) + 1));
  modal(`Assign to vendor · ${esc(c.name)}`, `<div class="col u-gap-10px">
    <div class="small"><b>${ks.length} ${ks.length === 1 ? 'check' : 'checks'}:</b> ${ks.map(k => `<span class="tag">${esc(k.label)}</span>`).join(' ')}</div>
    <div class="form-grid">${field('Vendor', sel(vs.map(v => [v.id, `${v.name} · ${v.type}${ks.some(k => vSuits(v, k)) ? ' (suits these checks)' : ''}`]), { id: 'vaVendor', v: v0 && v0.id }), { req: true })}
      ${field('Due date', inp({ id: 'vaDue', t: 'date', v: due }), { req: true })}
      ${field('Cost per check (₹)', inp({ id: 'vaCost', t: 'number', v: v0 && v0.rate ? (String(v0.rate).match(/\d+/) || [''])[0] : '' }), { hint: 'Recorded with the assignment for vendor billing' })}
      ${field('Priority', sel(['Normal', 'Urgent'], { id: 'vaPri' }))}</div>
    ${field('Instructions for the vendor', ta({ id: 'vaInstr', v: 'Verify the details shown and send the report with evidence (photos / documents) before the due date.' }), { full: true })}
    <div>${sw('Email the vendor now', true, 'vaNotify')}</div>
    <p class="small" id="vaErr" role="alert" style="color:var(--bad)"></p></div>`,
    { sub: 'The checks stay on the case; their results come back through the vendor report.', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Assign', { c: 'primary', ic: 'truck', act: 'vaAssignSave', data: `data-cand="${c.id}" data-ids="${ks.map(k => k.id).join(',')}"` })}` });
};
ACT.vaAssignSave = async el => {
  const c = CANDS.find(x => x.id === el.dataset.cand), ids = el.dataset.ids.split(','), v = VENDORS.find(x => x.id === $('#vaVendor').value);
  const due = $('#vaDue').value, err = $('#vaErr');
  if (!v) { err.textContent = 'Choose a vendor.'; return; }
  if (!due || new Date(due) < new Date(vaYmd(new Date()))) { err.textContent = 'Choose a due date from today onwards.'; $('#vaDue').focus(); return; }
  const ct = vContact(v), notify = $('#vaNotify').checked, instr = $('#vaInstr').value.trim(), cost = +$('#vaCost').value || 0, pri = $('#vaPri').value;
  let n = Math.max(0, ...VASSIGN.map(a => +String(a.id).replace(/\D/g, '') || 0));
  const made = c.checks.filter(k => ids.includes(k.id)).map(k => {
    const a = { id: `VA-${String(++n).padStart(4, '0')}`, cand: c.id, candName: c.name, client: c.client, checkId: k.id, checkLabel: k.label, checkCat: (catBy(k.code) || {}).cat || '',
      vendorId: v.id, vendorName: v.name, vendorEmail: ct.email, vendorSpoc: ct.spoc, assigned: vaNow(), due, instr, cost, priority: pri, status: 'Assigned', result: '', findings: '', hist: [] };
    vaLog(a, 'Assigned to vendor', `${v.name} · due ${fmtDs(new Date(due))}`);
    k.va = a.id; VASSIGN.unshift(a); return a;
  });
  S.vsel = new Set();
  closeAll(); rerender();
  toast(`${made.length} ${made.length === 1 ? 'check' : 'checks'} assigned to ${esc(v.name)}`);
  if (notify) {
    const body = `Dear ${ct.spoc || v.name},\n\nVoltech HR Services has assigned you ${made.length === 1 ? 'a verification check' : `${made.length} verification checks`} for ${c.name} (${(clientBy(c.client) || {}).name || c.client}).\n\n${made.map(a => `• ${a.checkLabel} — reference ${a.id}`).join('\n')}\n\nDue date: ${fmtDs(new Date(due))}${pri === 'Urgent' ? ' (URGENT)' : ''}\n\nInstructions:\n${instr || '—'}\n\nPlease reply with your report and evidence quoting the reference number.\n\nRegards,\n${vaMe()}\nVoltech HR Services`;
    const r = await vaMail(made[0], `Verification assigned · ${c.name} · ${made.map(a => a.id).join(', ')}`, body);
    made.slice(1).forEach(a => vaLog(a, r.status === 'sent' ? 'Email sent to vendor' : 'Email not sent', r.status === 'sent' ? 'Sent with the first check' : (r.error || '')));
    toast(r.status === 'sent' ? `Email sent to ${esc(ct.email)}` : r.status === 'not-configured' ? 'Vendor not emailed — outgoing email (SMTP) is not set up yet' : `Vendor email failed: ${esc(r.error || '')}`, r.status === 'sent' ? 'ok' : 'warn');
  }
  SQ_BRIDGE.saveNow();
};

/* ---------- vendor work page (no longer in the menu) ---------- */
VIEWS.vendorwork = () => {
  const rows = VASSIGN.map(a => ({ ...a, stShow: vaOverdue(a) ? 'Overdue' : a.status, clientName: (clientBy(a.client) || {}).name || a.client }));
  const k = (l, v, i, tone) => kpi({ l, v, ic: i, tone });
  return `${head('Checks with vendors', 'Checks sent to external vendors: due dates, vendor reports and results. Assign checks from a Verification team page.', btn('Vendor Master', { ic: 'truck', act: 'go', data: 'data-r="vendors"' }))}
  <div class="grid g4 u-mb-gap">${k('With vendors', VASSIGN.filter(vaIsOpen).length, 'truck', 'info')}${k('Overdue', VASSIGN.filter(vaOverdue).length, 'siren', 'bad')}${k('Reports to review', VASSIGN.filter(a => a.status === 'Report Submitted').length, 'clipboard-check', 'warn')}${k('Accepted (all time)', VASSIGN.filter(a => a.status === 'Accepted').length, 'circle-check', 'ok')}</div>
  ${rows.length ? table('vawork', { key: 'id', rows, open: 'vaOpen', sort: 'due', dir: 1,
    filters: [{ k: 'vendorName', l: 'Vendor', opts: [...new Set(rows.map(r => r.vendorName))].sort() }, { k: 'stShow', l: 'Status', opts: ['Assigned', 'Acknowledged', 'In Progress', 'Overdue', 'Report Submitted', 'Returned', 'Accepted', 'Cancelled'] }, { k: 'clientName', l: 'Client', opts: [...new Set(rows.map(r => r.clientName))].sort() }],
    cols: [
      { k: 'candName', l: 'Candidate', r: a => person(a.candName, a.clientName) },
      { k: 'checkLabel', l: 'Check', r: a => `<b class="small">${esc(a.checkLabel)}</b>${a.checkCat ? `<div class="faint tiny">${esc(a.checkCat)}</div>` : ''}` },
      { k: 'vendorName', l: 'Vendor', r: a => `<span class="small">${esc(a.vendorName)}</span>` },
      { k: 'due', l: 'Due', r: a => `<span class="nowrap ${vaOverdue(a) ? '' : ''}" style="${vaOverdue(a) ? 'color:var(--bad);font-weight:600' : ''}">${vaDay(a.due)}</span>${a.priority === 'Urgent' ? ` ${tchip('Urgent', 'bad')}` : ''}`, sv: a => a.due },
      { k: 'stShow', l: 'Status', r: a => tchip(a.stShow, a.stShow === 'Overdue' ? 'bad' : VA_TONE[a.status]) },
      { k: 'result', l: 'Result', r: a => a.result ? chip(a.result) : '<span class="faint small">—</span>' },
      { k: 'act', l: '', sort: false, r: a => btn('Open', { c: 'xs', act: 'vaOpen', data: `data-id="${a.id}"` }) },
    ] }) : card('', empty('Nothing with vendors yet', 'Open a Verification team page, open a check and choose “Send to a vendor”.', 'truck', btn('Address Team', { c: 'primary', act: 'go', data: 'data-r="vf-address"' })))}`;
};

ACT.vaOpen = el => {
  const a = vaFind(el.dataset.id); if (!a) return;
  const open = vaIsOpen(a), sub = a.status === 'Report Submitted';
  const acts = [
    a.status === 'Assigned' && btn('Mark acknowledged', { c: 'sm', ic: 'check', act: 'vaStep', data: `data-id="${a.id}" data-to="Acknowledged"` }),
    ['Assigned', 'Acknowledged', 'Returned'].includes(a.status) && btn('Mark in progress', { c: 'sm', ic: 'circle-play', act: 'vaStep', data: `data-id="${a.id}" data-to="In Progress"` }),
    open && btn('Record vendor report', { c: 'sm primary', ic: 'file-check-2', act: 'vaReport', data: `data-id="${a.id}"` }),
    sub && btn('Accept result', { c: 'sm primary', ic: 'badge-check', act: 'vaAccept', data: `data-id="${a.id}"` }),
    sub && btn('Return to vendor', { c: 'sm', ic: 'undo-2', act: 'vaReturn', data: `data-id="${a.id}"` }),
    open && btn('Send reminder', { c: 'sm', ic: 'mail', act: 'vaRemind', data: `data-id="${a.id}"` }),
    open && btn('Change due date', { c: 'sm', ic: 'calendar', act: 'vaDue', data: `data-id="${a.id}"` }),
    (open || sub) && btn('Cancel assignment', { c: 'sm ghost', ic: 'circle-x', act: 'vaCancel', data: `data-id="${a.id}"` }),
  ].filter(Boolean).join('');
  drawer(`${esc(a.checkLabel)} · ${esc(a.candName)}`, `
    <dl class="kv u-mb-4"><dt>Reference</dt><dd>${a.id}</dd><dt>Vendor</dt><dd>${esc(a.vendorName)}${a.vendorSpoc ? `<div class="faint tiny">${esc(a.vendorSpoc)} · ${esc(a.vendorEmail || '')}</div>` : ''}</dd><dt>Client</dt><dd>${esc((clientBy(a.client) || {}).name || a.client)}</dd>
    <dt>Assigned</dt><dd>${vaDay(a.assigned)}</dd><dt>Due</dt><dd>${vaDay(a.due)} ${vaOverdue(a) ? tchip('Overdue', 'bad') : ''}</dd><dt>Status</dt><dd>${tchip(a.status, VA_TONE[a.status])}</dd>
    ${a.cost ? `<dt>Cost</dt><dd>₹${(+a.cost).toLocaleString('en-IN')}</dd>` : ''}${a.result ? `<dt>Result</dt><dd>${chip(a.result)}</dd>` : ''}</dl>
    ${a.instr ? `<div class="fieldset u-mb-4"><legend>Instructions</legend><p class="small" style="white-space:pre-wrap">${esc(a.instr)}</p></div>` : ''}
    ${a.findings || a.verifier ? `<div class="fieldset u-mb-4"><legend>Vendor report</legend>${a.verifier ? `<p class="small"><b>Verified by:</b> ${esc(a.verifier)}${a.verifiedOn ? ` · ${vaDay(a.verifiedOn)}` : ''}</p>` : ''}<p class="small u-mt-6px" style="white-space:pre-wrap">${esc(a.findings || '')}</p>${a.reportDoc ? `<div class="u-mt-6px">${btn(`Report · ${esc(a.reportDoc.name)}`, { c: 'xs', ic: 'paperclip', act: 'vaDoc', data: `data-doc="${a.reportDoc.id}"` })}</div>` : ''}</div>` : ''}
    ${acts ? `<div class="row tight u-mb-4" style="flex-wrap:wrap">${acts}</div>` : ''}
    <h3 class="u-mb-10px">History</h3><div class="timeline">${(a.hist || []).map(h => `<div class="tl ${/Returned|not sent|Cancel|Overdue/.test(h.a) ? 'warn' : /Accepted|sent/.test(h.a) ? 'ok' : ''}"><div class="row between"><b>${esc(h.a)}</b><time>${fmtDs(new Date(h.at))}</time></div>${h.d ? `<p>${esc(h.d)}</p>` : ''}<p class="faint tiny">${esc(h.by || '')}</p></div>`).join('')}</div>`,
    { wide: true, sub: `${esc(a.vendorName)} · ${a.id}` });
};
const vaReopen = a => { rerender(); SQ_BRIDGE.saveNow(); ACT.vaOpen({ dataset: { id: a.id } }); };
ACT.vaDoc = el => window.open(SQ_BRIDGE.apiUrl(`/documents/${el.dataset.doc}/file`), '_blank', 'noopener');
ACT.vaStep = el => { const a = vaFind(el.dataset.id); a.status = el.dataset.to; vaLog(a, el.dataset.to === 'Acknowledged' ? 'Vendor acknowledged' : 'Vendor started work'); toast(`${a.id} · ${a.status}`); vaReopen(a); };
ACT.vaDue = el => { const a = vaFind(el.dataset.id);
  modal('Change due date', `${field('New due date', inp({ id: 'vaNd', t: 'date', v: a.due }), { req: true })}${field('Reason', inp({ id: 'vaNr', ph: 'e.g. candidate unavailable until Monday' }))}`, { ok: 'Save', onOk: () => {
    const d = $('#vaNd').value; if (!d) return; const was = a.due; a.due = d; vaLog(a, 'Due date changed', `${vaDay(was)} → ${vaDay(d)}${$('#vaNr').value ? ` · ${$('#vaNr').value}` : ''}`); vaReopen(a); } }); };
ACT.vaRemind = async el => { const a = vaFind(el.dataset.id);
  const r = await vaMail(a, `Reminder · ${a.id} · ${a.checkLabel} · ${a.candName}`, `Dear ${a.vendorSpoc || a.vendorName},\n\nThis is a reminder for verification ${a.id} (${a.checkLabel} for ${a.candName}), due on ${vaDay(a.due)}.\n\nPlease send your report and evidence, or reply with the expected date.\n\nRegards,\n${vaMe()}\nVoltech HR Services`);
  toast(r.status === 'sent' ? 'Reminder emailed' : r.status === 'not-configured' ? 'Not emailed — outgoing email (SMTP) is not set up yet' : `Reminder failed: ${esc(r.error || '')}`, r.status === 'sent' ? 'ok' : 'warn'); vaReopen(a); };
ACT.vaReport = el => { const a = vaFind(el.dataset.id);
  modal(`Vendor report · ${esc(a.checkLabel)}`, `<div class="form-grid">${field('Result', sel(['Choose…', ...VA_RESULTS], { id: 'vrRes' }), { req: true })}${field('Verified by (vendor staff)', inp({ id: 'vrBy', v: a.verifier || '' }))}${field('Verified on', inp({ id: 'vrOn', t: 'date', v: vaYmd(new Date()) }))}${field('Report file', '<input class="input" type="file" id="vrFile" accept="image/*,application/pdf">', { hint: 'PDF or image, up to 10 MB' })}</div>${field('Findings', ta({ id: 'vrFind', v: a.findings || '', ph: 'What the vendor found, who was met, evidence collected' }), { full: true })}<p class="small" id="vrErr" role="alert" style="color:var(--bad)"></p>`,
    { foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Save report', { c: 'primary', ic: 'check', act: 'vaReportSave', data: `data-id="${a.id}"` })}` }); };
ACT.vaReportSave = async el => {
  const a = vaFind(el.dataset.id), res = $('#vrRes').value, find = $('#vrFind').value.trim(), f = $('#vrFile').files[0], err = $('#vrErr');
  if (!VA_RESULTS.includes(res)) { err.textContent = 'Choose the result the vendor reported.'; return; }
  if (!find) { err.textContent = 'Write the vendor’s findings.'; $('#vrFind').focus(); return; }
  if (f) {
    if (f.size > 10 * 1048576) { err.textContent = 'The report file can be up to 10 MB.'; return; }
    try { el.disabled = true; const { doc } = await SQ_BRIDGE.api('/documents', { method: 'POST', body: { cand: a.cand, check: `vendor:${a.id}`, name: f.name, type: f.type, data: await deFileData(f) } }); a.reportDoc = { id: doc.id, name: doc.name }; }
    catch (e) { el.disabled = false; err.textContent = e.message; return; }
  }
  Object.assign(a, { result: res, findings: find, verifier: $('#vrBy').value.trim(), verifiedOn: $('#vrOn').value, status: 'Report Submitted' });
  vaLog(a, 'Vendor report recorded', `${res}${a.reportDoc ? ` · ${a.reportDoc.name}` : ''}`);
  closeAll(); toast('Report saved · review and accept it to update the check'); vaReopen(a);
};
ACT.vaAccept = el => { const a = vaFind(el.dataset.id), c = CANDS.find(x => x.id === a.cand), k = c && c.checks.find(x => x.id === a.checkId);
  const go = async () => {
    const wf = await csVendorAccepted(a);          // a check of the workflow: the report counts as its confirmation, the executive closes it
    a.status = 'Accepted'; vaLog(a, 'Result accepted', a.result);
    if (wf) { toast(`${esc(a.checkLabel)}: the vendor’s report is in. The executive records the result.`); vaReopen(a); return; }
    if (k) { k.status = a.result; k.pct = Math.min(k.pct, 100); k.vendorResult = { by: a.vendorName, ref: a.id, at: vaNow() }; delete k.va; }
    toast(`${esc(a.checkLabel)} for ${esc(a.candName)} is now “${esc(a.result)}”`); vaReopen(a);
  };
  a.result === 'Verified – Clear' ? go() : reasonDlg(`Accept “${a.result}”`, 'Adverse results never auto-clear: the check goes to QC with this result.', 'Accept result', go);
};
ACT.vaReturn = el => { const a = vaFind(el.dataset.id);
  modal('Return to vendor', field('What needs correcting', ta({ id: 'vaRr', ph: 'e.g. photos of the door number are missing' }), { req: true }), { ok: 'Return', onOk: async () => {
    const why = $('#vaRr').value.trim() || 'Correction needed'; a.status = 'Returned'; vaLog(a, 'Returned to vendor', why);
    await vaMail(a, `Correction needed · ${a.id} · ${a.checkLabel}`, `Dear ${a.vendorSpoc || a.vendorName},\n\nYour report for ${a.id} (${a.checkLabel}, ${a.candName}) needs correction:\n\n${why}\n\nPlease resubmit by ${vaDay(a.due)}.\n\nRegards,\n${vaMe()}`);
    toast('Returned to the vendor'); vaReopen(a); } }); };
ACT.vaCancel = el => { const a = vaFind(el.dataset.id), c = CANDS.find(x => x.id === a.cand), k = c && c.checks.find(x => x.id === a.checkId);
  reasonDlg('Cancel vendor assignment', 'The check comes back to the team. The vendor is not paid for cancelled work unless agreed.', 'Cancel assignment', r => { a.status = 'Cancelled'; vaLog(a, 'Assignment cancelled', typeof r === 'string' ? r : ''); if (k) delete k.va; toast(`${a.id} cancelled`); vaReopen(a); }); };

/* ---------- Vendor Master: a plain list of vendors with their basic details ----------
   Name, service, contact person, email, phone, status, notes. (December 2026: regions, geo-tagging, the field-agent preview,
   rates and performance figures were removed — vendors are not tied to a location.) */
VIEWS.vendors = () => {
  const rows = VENDORS.map(v => ({ ...v, ...vContact(v), st: v.status === 'Inactive' ? 'Inactive' : 'Active' })), can = vmCan();
  return `${head('Vendor Master', 'Vendors who verify checks for us, with their contact details.', `${VASSIGN.length ? btn('Checks with vendors', { ic: 'clipboard-check', act: 'go', data: 'data-r="vendorwork"' }) : ''}${can ? btn('Add vendor', { c: 'primary', ic: 'plus', act: 'vmEdit' }) : ''}`)}
  ${rows.length ? table('vendors', { key: 'id', rows, open: 'vmEdit', sort: 'name', filters: [{ k: 'type', l: 'Service', opts: [...new Set(rows.map(v => v.type).filter(Boolean))].sort() }, { k: 'st', l: 'Status', opts: ['Active', 'Inactive'] }], cols: [
    { k: 'name', l: 'Vendor', r: v => `<b>${esc(v.name)}</b>` }, { k: 'type', l: 'Service', r: v => esc(v.type || '—') }, { k: 'spoc', l: 'Contact person', r: v => esc(v.spoc || '—') },
    { k: 'email', l: 'Email', r: v => esc(v.email || '—') }, { k: 'phone', l: 'Phone', r: v => `<span class="nowrap">${esc(v.phone || '—')}</span>` }, { k: 'st', l: 'Status', r: v => tchip(v.st, v.st === 'Active' ? 'ok' : '') },
    { k: 'act', l: '', sort: false, r: v => (can ? btn('Edit', { c: 'xs', ic: 'pencil', act: 'vmEdit', data: `data-id="${v.id}"` }) : '') }] })
    : card('', empty('No vendors yet', 'Add the vendors you send checks to.', 'truck', can ? btn('Add vendor', { c: 'primary', ic: 'plus', act: 'vmEdit' }) : ''))}`;
};
const vmCan = () => ['superadmin', 'manager', 'teamlead'].includes(S.role);
const VM_TYPES = ['Address verification', 'Police verification', 'Education verification', 'Employment verification', 'Identity verification', 'Court / database checks', 'Drug / medical test', 'Other'];
ACT.vmEdit = el => {
  if (!vmCan()) { toast('Your role can view vendors but not change them', 'info'); return; }
  const v = el && el.dataset && el.dataset.id ? VENDORS.find(x => x.id === el.dataset.id) : null, ct = v ? vContact(v) : {}, types = [...new Set([...VM_TYPES, ...(v && v.type ? [v.type] : [])])];
  modal(v ? `Edit vendor · ${esc(v.name)}` : 'Add vendor', `<div class="form-grid">${field('Vendor name', inp({ id: 'vmName', v: v ? v.name : '' }), { req: true })}${field('Service', sel(types, { id: 'vmType', v: v ? v.type : VM_TYPES[0] }))}
    ${field('Contact person', inp({ id: 'vmSpoc', v: ct.spoc || '' }), { req: true })}${field('Phone', inp({ id: 'vmPhone', t: 'tel', v: ct.phone || '' }))}${field('Email', inp({ id: 'vmEmail', t: 'email', v: ct.email || '' }), { req: true, hint: 'Checks assigned to the vendor are emailed here' })}${field('Status', sel(['Active', 'Inactive'], { id: 'vmSt', v: v ? v.status || 'Active' : 'Active' }))}
    ${field('Notes', ta({ id: 'vmNote', v: v ? v.notes || '' : '' }), { full: true })}</div>`,
    { foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn(v ? 'Save changes' : 'Add vendor', { c: 'primary', act: 'vmSave', data: v ? `data-id="${v.id}"` : '' })}` });
};
ACT.vmSave = el => {
  const g = id => $(id).value.trim(), name = g('#vmName'), email = g('#vmEmail'), spoc = g('#vmSpoc'), phone = g('#vmPhone'), m = $('.modal');
  $$('.field.bad', m).forEach(f => { f.classList.remove('bad'); f.querySelector('.err')?.remove(); });
  const bad = (id, t) => { cstErr($(id), t); $(id).focus(); };
  if (!name) return bad('#vmName', 'Enter the vendor name');
  if (VENDORS.some(x => x.id !== el.dataset.id && x.name.trim().toLowerCase() === name.toLowerCase())) return bad('#vmName', 'This vendor is already in the list');
  if (!spoc) return bad('#vmSpoc', 'Enter the contact person');
  if (phone && !/^[+\d][\d\s-]{7,16}$/.test(phone)) return bad('#vmPhone', 'Enter a valid phone number');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return bad('#vmEmail', 'Enter a valid email address');
  let v = el.dataset.id && VENDORS.find(x => x.id === el.dataset.id);
  if (!v) { const n = Math.max(20, ...VENDORS.map(x => +String(x.id).replace(/\D/g, '') || 0)) + 1; v = { id: `V-${n}` }; VENDORS.push(v); }
  Object.assign(v, { name, type: $('#vmType').value, spoc, email, phone, status: $('#vmSt').value, notes: g('#vmNote') });
  ['region', 'geo', 'quality', 'open'].forEach(k => delete v[k]);       // location and performance fields of older records
  closeAll(); rerender(); toast(`${esc(name)} saved`); SQ_BRIDGE.saveNow();
};

/* The "Vendor Verification" menu entry and page title were removed (December 2026). Checks sent to vendors are still
   tracked: Vendor Master lists them ("Checks with vendors") and each opens in its side panel. */
{
  const vm = NAV.flatMap(x => x.items).find(x => x[0] === 'vendors'); if (vm) { vm[1] = 'Vendor Master'; TITLES.vendors = ['Vendor Master', 'Master Setup']; }
}
