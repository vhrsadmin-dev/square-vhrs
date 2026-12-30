/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* The Data Entry workflow (December 2026, modelled on the BVS screens)

   1  Mail Client          a client's Mail tab — only contacts that have an email address (server: /mailbox/client-mail;
                          client: emCustomer() in emailtpl.js). "Create batch" there opens Batch Creation for that client.
   2  Batch Creation       #batches            list of batches → Create batch: Customer · Date · Cases · TAT · Case rate ·
                                               Check list = the client's checks from Client Master → Assigned checks (not chosen on the form) ·
                                               optional split + "Assigned to".
   3  Batch Allocation     #batch-allocation   allocate / reallocate a batch to a person (reallocation needs a reason).
   4  Candidate Creation   #candidate-creation          Batch List (allocated batches; Data Entry users see their own) → open a batch →
                                               its candidates → Create candidate (Basic information, Check list = the batch's
                                               checks, Address) → Next → candidate record (status + files).
                                               Duplicate rules: see apDupes().
   5  Document Collection  #collection         Client → Batch → candidates with the documents their checks need
                                               (Check Master → required documents) → upload per document.

   Data: BATCHES and CANDS (saved to MySQL by the bridge). Batches made here have kind 'de'. Files go to the documents
   table: check "applicant" for candidate files, "doc:<document>" for Document Collection. */

const BA_STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
const BA_COUNTRIES = ['India', 'United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Oman', 'Kuwait', 'Bahrain', 'Singapore', 'Malaysia', 'Sri Lanka', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Other'];
const BA_GENDERS = ['Male', 'Female', 'Other'];
const BA_DE_ST = ['Entry Pending', 'Entry Completed', 'Insufficient'];
const BA_CREATE_ROLES = ['superadmin', 'manager', 'teamlead', 'dataentry'];     // create batches and candidates
const BA_ALLOC_ROLES = ['superadmin', 'manager', 'teamlead', 'crt'];           // allocate batches

const baMe = () => (ROLES.find(r => r.id === S.role) || {}).person || 'System';
const baRoleName = () => (ROLES.find(x => x.id === S.role) || {}).name || '';
const baIso = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const baClients = () => CLIENTS.filter(c => c.status === 'Active');
const baStaff = () => USERS.filter(u => !/inactive|disabled/i.test(u.status || '') && !/client/i.test(u.role || ''))
  .sort((a, b) => (b.role === 'Data Entry') - (a.role === 'Data Entry') || a.name.localeCompare(b.name));
const baIsNew = b => !!(b && (b.kind === 'de' || b.assignedTo !== undefined));   // made on the Batch Creation form
const baCases = b => +(b.cases || b.n || 0);
const baLeft = b => Math.max(0, baCases(b) - (b.cands || []).length);
const baAllocated = b => !!(b && b.assignedTo);
/* the batch's checklist: what it was created with, limited to what the client still has set up */
const baChecksOf = b => { const all = CLIENT_CHECKS[b.client] || []; return b.checks && b.checks.length ? all.filter(k => b.checks.includes(k)) : all; };
const baCkName = k => { const c = bvsCheck(k); return c ? c[1] : k; };
/* a check list laid out on an even grid (batch view, batch panel, Document Collection) */
const baCkGrid = (names, done) => `<ul class="ck-grid">${names.map((n, i) => `<li class="${done && done[i] ? 'on' : ''}">${ic(done ? (done[i] ? 'circle-check' : 'circle') : 'check', 'sm')}<span>${esc(n)}</span></li>`).join('')}</ul>`;
const baHead = (t, p, a = '') => head(t, p, a).replace(/<h1>[\s\S]*?<\/h1>(<p>[\s\S]*?<\/p>)?/, `<h1>${esc(t)}</h1>${p ? `<p>${p}</p>` : ''}`);
const baCanCreate = () => BA_CREATE_ROLES.includes(S.role);
const baCanAlloc = () => BA_ALLOC_ROLES.includes(S.role);
const baSeeAll = () => S.role !== 'dataentry';
const baMine = b => baSeeAll() || b.assignedTo === baMe();
const baSave = () => { try { if (window.SQ_BRIDGE) SQ_BRIDGE.saveNow(); } catch (_) { } };
const baErr = (html, msg) => msg ? html.replace(/^<div class="field /, '<div class="field bad ').replace(/<\/div>$/, `<span class="err">${esc(msg)}</span></div>`) : html;
const baNextBatchId = () => `Batch-${Math.max(10000, ...BATCHES.map(b => +((/^Batch-(\d+)$/.exec(b.id) || [])[1]) || 0)) + 1}`;
const baNextCandId = () => `CAN-${Math.max(26000, ...CANDS.map(c => +((/^CAN-(\d+)$/.exec(c.id) || [])[1]) || 0)) + 1}`;
const baStamp = d => d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '');
const baAudit = (act, obj, reason) => { try { AUDIT.unshift({ t: baStamp(new Date()), user: baMe(), role: baRoleName(), act, obj, ip: '—', ...(reason ? { reason } : {}) }); } catch (_) { } };
const baClear = el => { const fl = el && el.closest('.field'); if (fl) { fl.classList.remove('bad'); fl.querySelector('.err')?.remove(); } };
const baDue = b => b.expected ? fmtD(new Date(b.expected)) : '—';
const baPill = b => !baAllocated(b) ? tchip('Not allocated', 'warn') : !baLeft(b) ? tchip('All candidates created', 'ok') : tchip(`${baLeft(b)} to create`, 'info');

/* ================================================================ 2 · Batch Creation ================================================================ */
function baBlank(client) { const cl = clientBy(client) || baClients()[0]; return { client: cl ? cl.code : '', date: baIso(new Date()), cases: '', tat: cl && cl.tat ? String(cl.tat) : '', rate: '0', rows: [] }; }

const baSplitHTML = () => {
  const f = S.baF, e = S.baE || {}, total = +f.cases || 0, single = f.rows.length === 1, staff = baStaff();
  if (!f.rows.length) return `<p class="faint small u-mt-3">${ic('info', 'sm')} Enter the number of cases. You can split them into several batches. Each batch is allocated to one person — here or later in Batch Allocation.</p>`;
  const sum = f.rows.reduce((a, r) => a + (+r.n || 0), 0);
  return `<div class="fieldset u-mt-14px"><legend>Cases per batch</legend>
    ${f.rows.map((r, i) => `<div class="ba-split">
      ${baErr(field(`<span class="ba-rl" data-i="${i}">Batch ${i + 1}: (${+r.n || 0} cases)</span>`, `<input class="input" type="number" min="1" step="1" inputmode="numeric" id="baN${i}" data-change="baRowN" data-i="${i}" value="${esc(r.n)}" ${single ? 'readonly' : ''} aria-label="Cases in batch ${i + 1}">`), e['n' + i])}
      ${baCanAlloc() ? field('Allocate to', sel(staff.map(u => [u.id, `${u.name}${u.role === 'Data Entry' ? '' : ` · ${u.role}`}`]), { ph: 'Allocate later', v: r.user, attr: `id="baU${i}" data-change="baRowU" data-i="${i}" aria-label="Allocate batch ${i + 1} to"` })) : `<p class="faint small" style="align-self:center">Allocated later in Batch Allocation</p>`}
      <button type="button" class="btn danger icon ba-del" data-act="baRowDel" data-i="${i}" title="Remove this batch" aria-label="Remove batch ${i + 1}" ${single ? 'disabled' : ''}>${ic('trash-2', 'sm')}</button>
    </div>`).join('')}
    <div class="row between u-mt-3"><button type="button" class="btn sm" data-act="baRowAdd">${ic('split', 'sm')}Split into another batch</button>
    <span class="small ${sum === total ? 'faint' : 'ba-off'}" id="baSum">${sum} of ${total} cases in batches</span></div>
    ${e.sum ? `<div class="err u-mt-3">${esc(e.sum)}</div>` : ''}</div>`;
};
const baFormHTML = () => {
  const f = S.baF, e = S.baE || {};
  return `<div class="card u-mb-gap" id="baForm"><div class="card-h"><div><h3>Create new batch</h3><p>Pick the customer and the number of cases. The batch uses the checks set up for the customer in Client Master.</p></div></div>
   <div class="card-b"><div class="form-grid">
    ${baErr(field('Customer', sel(baClients().map(c => [c.code, c.name]), { ph: 'Select customer', v: f.client, attr: 'id="baClient" data-change="baSet" data-k="client"' }), { req: true }), e.client)}
    ${baErr(field('Date', `<input class="input" type="date" id="baDate" data-change="baSet" data-k="date" value="${esc(f.date)}" max="${baIso(new Date())}">`, { req: true }), e.date)}
    ${baErr(field('Cases', `<input class="input" type="number" min="1" step="1" inputmode="numeric" id="baCases" data-change="baSet" data-k="cases" value="${esc(f.cases)}" placeholder="Number of candidates">`, { req: true }), e.cases)}
    ${baErr(field('TAT (Days)', `<input class="input" type="number" min="1" step="1" inputmode="numeric" id="baTat" data-change="baSet" data-k="tat" value="${esc(f.tat)}">`, { req: true }), e.tat)}
    ${baErr(field('Case Rate (Approx)', `<input class="input" type="number" min="0" step="0.01" inputmode="decimal" id="baRate" data-change="baSet" data-k="rate" value="${esc(f.rate)}">`, { hint: 'Amount per case, in ₹' }), e.rate)}
   </div><div id="baChecks">${baNoChecksHTML()}</div><div id="baSplit">${baSplitHTML()}</div></div>
   <div class="card-f"><div class="row between" style="width:100%"><button type="button" class="btn" data-act="baList">${ic('arrow-left', 'sm')}Back</button><span class="row tight"><button type="button" class="btn ghost" data-act="baClear">Clear</button>${btn('Create batch', { c: 'primary', ic: 'plus', act: 'baCreate' })}</span></div></div></div>`;
};
const baPaint = all => { if (all) { const box = $('#baForm'); if (box) box.outerHTML = baFormHTML(); return; } const s = $('#baSplit'); if (s) s.innerHTML = baSplitHTML(); };
/* no check list on the form: a batch uses the checks set up for its client in Client Master. Only warn when there are none. */
const baNoChecksHTML = () => { const f = S.baF, cl = clientBy(f.client); return cl && !(CLIENT_CHECKS[f.client] || []).length ? `<div class="callout warn u-mt-14px">${ic('triangle-alert')}<div><b>${esc(cl.name)} has no checks set up.</b> Assign them in User Management → Client Master → Assigned checks before creating a batch.</div></div>` : ''; };
const baPaintChecks = () => { const c = $('#baChecks'); if (c) c.innerHTML = baNoChecksHTML(); };

ACT.baSet = el => {
  const f = S.baF, k = el.dataset.k; f[k] = el.value; if (S.baE) delete S.baE[k];
  if (k === 'client') { const cl = clientBy(el.value); if (cl && cl.tat) { f.tat = String(cl.tat); const t = $('#baTat'); if (t) t.value = f.tat; } baPaintChecks(); }
  if (k === 'cases') {
    const n = Math.max(0, parseInt(el.value, 10) || 0), had = f.rows.length;
    if (!n) f.rows = [];
    else if (f.rows.length <= 1) f.rows = [{ n: String(n), user: (f.rows[0] || {}).user || '' }];
    else { const others = f.rows.slice(0, -1).reduce((a, r) => a + (+r.n || 0), 0); f.rows[f.rows.length - 1].n = String(Math.max(0, n - others)); }
    /* same rows as before: update in place (a full repaint would swallow a click on "Split" or "Create") */
    if (had && had === f.rows.length) { f.rows.forEach((r, i) => { const x = $(`#baN${i}`); if (x) { x.value = r.n; ACT.baRowN(x); } }); } else baPaint();
  }
  baClear(el);
};
ACT.baRowN = el => {
  const f = S.baF, i = +el.dataset.i; f.rows[i].n = el.value;
  const l = $(`.ba-rl[data-i="${i}"]`); if (l) l.textContent = `Batch ${i + 1}: (${+el.value || 0} cases)`;
  const sum = f.rows.reduce((a, r) => a + (+r.n || 0), 0), s = $('#baSum'); if (s) { s.textContent = `${sum} of ${+f.cases || 0} cases in batches`; s.className = `small ${sum === (+f.cases || 0) ? 'faint' : 'ba-off'}`; }
};
ACT.baRowU = el => { S.baF.rows[+el.dataset.i].user = el.value; baClear(el); };
ACT.baRowAdd = () => { const f = S.baF; if (!f.rows.length) { toast('Enter the number of cases first', 'warn'); $('#baCases')?.focus(); return; } f.rows.push({ n: '', user: '' }); baPaint(); $(`#baN${f.rows.length - 1}`)?.focus(); };
ACT.baRowDel = el => { const f = S.baF; f.rows.splice(+el.dataset.i, 1); if (f.rows.length === 1) f.rows[0].n = String(+f.cases || 0); S.baE = {}; baPaint(); };
ACT.baClear = () => { S.baF = baBlank(S.baF && S.baF.client); S.baE = {}; baPaint(true); };

ACT.baCreate = () => {
  if (!baCanCreate()) { toast('Your role can’t create batches', 'warn'); return; }
  const f = S.baF, e = {}, today = baIso(new Date());
  ['client', 'date', 'cases', 'tat', 'rate'].forEach(k => { const el = $(`#ba${k[0].toUpperCase()}${k.slice(1)}`); if (el) f[k] = el.value.trim(); });
  f.rows.forEach((r, i) => { const n = $(`#baN${i}`), u = $(`#baU${i}`); if (n) r.n = n.value.trim(); if (u) r.user = u.value; });
  const cl = clientBy(f.client), cases = Number(f.cases), tat = Number(f.tat), rate = f.rate === '' ? 0 : Number(f.rate), all = CLIENT_CHECKS[f.client] || [];
  if (!cl) e.client = 'Select the customer'; else if (cl.status !== 'Active') e.client = 'This customer is not active';
  else if (!all.length) e.client = 'This customer has no checks set up in Client Master';
  if (!f.date) e.date = 'Enter the batch date'; else if (f.date > today) e.date = 'The date can’t be in the future';
  if (!Number.isInteger(cases) || cases < 1) e.cases = 'Enter the number of cases (1 or more)'; else if (cases > 2000) e.cases = 'Up to 2,000 cases in one go';
  if (!Number.isInteger(tat) || tat < 1) e.tat = 'Enter the TAT in days (1 or more)'; else if (tat > 365) e.tat = 'TAT can be up to 365 days';
  if (!Number.isFinite(rate) || rate < 0) e.rate = 'Enter 0 or a positive amount';
  if (!e.cases) {
    f.rows.forEach((r, i) => { const n = Number(r.n); if (!Number.isInteger(n) || n < 1) e['n' + i] = 'At least 1 case'; });
    const sum = f.rows.reduce((a, r) => a + (Number(r.n) || 0), 0);
    if (f.rows.length && sum !== cases) e.sum = `The batches add up to ${sum} cases — they must add up to ${cases}.`;
  }
  S.baE = e;
  if (Object.keys(e).length) { baPaint(true); const first = $('#baForm .field.bad input, #baForm .field.bad select, #baForm .fieldset.bad input'); if (first) { first.focus({ preventScroll: true }); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); } toast('Check the highlighted fields', 'warn'); return; }

  const d = new Date(f.date + 'T09:00'), at = new Date(), by = baMe(), made = [], checks = [...all];
  f.rows.forEach((r, i) => {
    const u = r.user ? USERS.find(x => x.id === r.user) : null, n = Number(r.n);
    const b = { id: baNextBatchId(), kind: 'de', client: cl.code, date: d, n, cases: n, tatDays: tat, rate, checks: [],   // [] = the client's checks, kept in step with Client Master
      assignedTo: u ? u.name : '', assignedId: u ? u.id : '', allocatedBy: u ? by : '', allocatedAt: u ? at : null, allocLog: u ? [{ to: u.name, by, at, reason: 'Allocated when the batch was created' }] : [],
      createdBy: by, createdAt: at, crt: u ? u.name : 'Not allocated', pkg: `${checks.length} ${checks.length === 1 ? 'check' : 'checks'}`, pct: 0, done: 0, qc: 0, ver: 0, ins: 0, risk: 0,
      status: 'On track', priority: 'Normal', expected: dAdd(d, tat), forwarded: false, cands: [], part: f.rows.length > 1 ? `${i + 1} of ${f.rows.length}` : '' };
    BATCHES.unshift(b); made.push(b);
    baAudit('batch.create', `${b.id} · ${cl.name} · ${n} cases · ${checks.length} checks${u ? ` · allocated to ${u.name}` : ''}`);
  });
  S.baF = baBlank(cl.code); S.baE = {}; S.baShow = false; baSave(); rerender(); scrollTo(0, 0);
  const un = made.filter(b => !b.assignedTo).length;
  toast(`${made.length === 1 ? `${made[0].id} created` : `${made.length} batches created (${made.map(b => b.id).join(', ')})`}${un ? ` · ${un === made.length ? 'allocate it' + (made.length > 1 ? ' them' : '') : `${un} still to allocate`} in Batch Allocation` : ''}`);
};

/* page: list of batches by default; the form only after "Create batch" */
{
  const orig = VIEWS.batches;
  VIEWS.batches = () => {
    if (!S.baF) S.baF = baBlank();
    if (S.baShow && baCanCreate()) {
      AFTER.push(() => { scrollTo(0, 0); $('#baClient')?.focus({ preventScroll: true }); });
      return `${baHead('Create New Batch', 'Customer, number of cases, TAT and case rate.', `<button type="button" class="btn fx-ghostbtn" data-act="baList">${ic('arrow-left', 'sm')}Back to batches</button>`)}${baFormHTML()}`;
    }
    S.baShow = false;
    const t = document.createElement('template'); t.innerHTML = orig();
    const h = t.content.querySelector('.fx-head'); if (h) h.remove();
    const wait = BATCHES.filter(b => baIsNew(b) && !baAllocated(b)).length;
    const vt = `<div class="cl-view" role="group" aria-label="View">${[['table', 'Table', 'table-2'], ['folders', 'Folders', 'folder-kanban']].map(([k, l, i]) => `<button class="${S.btView === k ? 'on' : ''}" aria-pressed="${S.btView === k}" data-act="btView" data-v="${k}" title="${l} view">${ic(i, 'sm')}<span class="desk-only">${l}</span></button>`).join('')}</div>`;
    return `${baHead('Batch Creation', 'All batches. Use Create batch to add a new one.', vt + (baCanCreate() ? btn('Create batch', { c: 'primary fx-cta', ic: 'plus', act: 'createBatch' }) : ''))}
      ${wait ? `<div class="callout warn u-mb-gap">${ic('git-branch-plus')}<div><b>${wait} ${wait === 1 ? 'batch is' : 'batches are'} waiting for allocation.</b> Candidates can be created once a batch is allocated.${baCanAlloc() ? ` ${btn('Open Batch Allocation', { c: 'sm', act: 'go', data: 'data-r="batch-allocation"' })}` : ''}</div></div>` : ''}${t.innerHTML}`;
  };
}
ACT.createBatch = el => {
  if (!baCanCreate()) { toast('Your role can’t create batches', 'warn'); return; }
  const cl = el && el.dataset && el.dataset.client;
  S.baShow = true; S.baF = baBlank(cl); S.baE = {}; closeAll(true); if (S.route === 'batches') rerender(); else go('batches');
};
ACT.baList = () => { S.baShow = false; S.baE = {}; rerender(); scrollTo(0, 0); };

/* batch folder (side panel) for batches made here: allocation, checklist and the next step */
{
  const orig = ACT.openBatch;
  ACT.openBatch = el => {
    orig(el);
    const b = BATCHES.find(x => x.id === el.dataset.id); if (!baIsNew(b)) return;
    const next = !baAllocated(b) ? (baCanAlloc() ? btn('Allocate', { c: 'primary', ic: 'git-branch-plus', act: 'baAllocOpen', data: `data-id="${b.id}"` }) : tchip('Waiting for allocation', 'warn'))
      : baLeft(b) && baMine(b) && baCanCreate() && !apBlocker(b) ? btn('Create candidate', { c: 'primary', ic: 'user-plus', act: 'baCandidate', data: `data-id="${b.id}"` }) : tchip(baLeft(b) ? `${baLeft(b)} candidates to create` : 'All candidates created', baLeft(b) ? 'info' : 'ok');
    const foot = $$('.drawer .m-f').pop();
    if (foot) foot.innerHTML = `${btn('Open in Candidate Creation', { ic: 'external-link', act: 'apPick', data: `data-id="${b.id}"` })}${next}`;
    const facts = $$('.drawer .bp-facts').pop();
    if (facts) facts.insertAdjacentHTML('beforeend', `<div><dt>Allocated to</dt><dd>${b.assignedTo ? `${av(b.assignedTo, 'sm')}${esc(b.assignedTo)}` : '<span class="ba-off">Not allocated</span>'}</dd></div><div><dt>Candidates created</dt><dd>${b.cands.length} of ${baCases(b)}</dd></div><div><dt>TAT</dt><dd>${b.tatDays} days</dd></div><div><dt>Case rate (approx)</dt><dd>₹${Number(b.rate || 0).toLocaleString('en-IN')}</dd></div><div style="grid-column:1/-1"><dt>Check list · ${baChecksOf(b).length}</dt><dd>${baCkGrid(baChecksOf(b).map(baCkName))}</dd></div>`);
  };
}
ACT.baCandidate = el => { closeAll(true); apOpenForm(el.dataset.id); };

/* ================================================================ 3 · Batch Allocation ================================================================ */
const baOpenLoad = u => BATCHES.filter(b => baIsNew(b) && b.assignedId === u.id).reduce((a, b) => a + baLeft(b), 0);
VIEWS['batch-allocation'] = () => {
  if (!baCanAlloc()) return `${baHead('Batch Allocation', '')}${card('', empty('You can’t allocate batches', 'Batch allocation is done by managers, team leads and CRT.', 'lock'))}`;
  const L = S.al || (S.al = { show: 'open', q: '' });
  const all = BATCHES.filter(baIsNew), staff = baStaff();
  const groups = { open: all.filter(b => !baAllocated(b)), done: all.filter(baAllocated), all };
  const q = L.q.trim().toLowerCase();
  const rows = groups[L.show].filter(b => !q || [b.id, (clientBy(b.client) || {}).name, b.assignedTo].some(x => String(x || '').toLowerCase().includes(q)))
    .sort((a, b) => (baAllocated(a) - baAllocated(b)) || +new Date(a.createdAt || a.date) - +new Date(b.createdAt || b.date));
  const tab = (k, l) => `<button class="btn sm ${L.show === k ? 'primary' : ''}" aria-pressed="${L.show === k}" data-act="alShow" data-v="${k}">${l} <span style="opacity:.7">${groups[k].length}</span></button>`;
  const opts = staff.map(u => [u.id, `${u.name} · ${u.role}${u.team ? ` · ${u.team}` : ''} · ${baOpenLoad(u)} open`]);
  const body = rows.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Batch</th><th>Customer</th><th class="num">Cases</th><th>Check list</th><th>TAT due</th><th>Allocated to</th><th style="min-width:280px">Allocate to</th><th></th></tr></thead><tbody>
    ${rows.map(b => `<tr><td><b class="mono">${b.id}</b><div class="faint small">${fmtD(new Date(b.date))}${b.part ? ` · part ${b.part}` : ''}</div></td>
      <td class="small">${esc((clientBy(b.client) || {}).name || b.client)}</td>
      <td class="num"><b>${baCases(b)}</b><div class="faint small">${b.cands.length} created</div></td>
      <td class="small">${baChecksOf(b).length} checks<div class="faint small" title="${esc(baChecksOf(b).map(baCkName).join(', '))}">${esc(baChecksOf(b).slice(0, 2).map(baCkName).join(', '))}${baChecksOf(b).length > 2 ? '…' : ''}</div></td>
      <td class="small">${baDue(b)}</td>
      <td>${b.assignedTo ? `<span class="cd-own">${av(b.assignedTo, 'sm')}<span>${esc(b.assignedTo)}<small class="faint" style="display:block">${b.allocatedAt ? fmtD(new Date(b.allocatedAt)) : ''}</small></span></span>` : tchip('Not allocated', 'warn')}</td>
      <td>${sel(opts, { c: 'sm', ph: 'Choose person', v: '', attr: `id="al_${b.id}" aria-label="Allocate ${b.id} to"` })}</td>
      <td class="num">${btn(b.assignedTo ? 'Reallocate' : 'Allocate', { c: `sm ${b.assignedTo ? '' : 'primary'}`, act: 'alDo', data: `data-id="${b.id}"` })}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="card-b">${empty(L.show === 'open' ? 'Nothing to allocate' : 'No batches', L.show === 'open' ? 'Every batch is allocated.' : 'No batches match.', 'git-branch-plus')}</div>`;
  return `${baHead('Batch Allocation', 'Allocate each batch to the person who creates its candidates and collects the documents.')}
  <div class="card"><div class="card-h ap-lh"><div class="row tight" style="flex-wrap:wrap;gap:6px">${tab('open', 'Not allocated')}${tab('done', 'Allocated')}${tab('all', 'All')}${L.q ? `<span class="chip">${esc(L.q)} <button type="button" class="btn xs ghost icon" data-act="alAll" aria-label="Show all batches">${ic('x', 'sm')}</button></span>` : ''}</div>
   </div>${body}</div>`;
};
ACT.alAll = () => { S.al.q = ''; rerender(); };
ACT.alShow = el => { S.al.show = el.dataset.v; rerender(); };
ACT.baAllocOpen = el => { closeAll(true); S.al = { show: 'all', q: el.dataset.id }; go('batch-allocation'); };
ACT.alDo = el => {
  const b = BATCHES.find(x => x.id === el.dataset.id), s = $(`#al_${b.id}`), u = s && USERS.find(x => x.id === s.value);
  if (!u) { toast('Choose the person to allocate this batch to', 'warn'); s && s.focus(); return; }
  if (u.id === b.assignedId) { toast(`${b.id} is already allocated to ${esc(u.name)}`, 'info'); return; }
  const apply = reason => {
    const prev = b.assignedTo, at = new Date();
    b.assignedTo = u.name; b.assignedId = u.id; b.crt = u.name; b.allocatedBy = baMe(); b.allocatedAt = at;
    (b.allocLog = b.allocLog || []).unshift({ to: u.name, from: prev || '', by: baMe(), at, reason: reason || '' });
    b.cands.forEach(c => { c.de = u.name; });
    baAudit(prev ? 'batch.reallocate' : 'batch.allocate', `${b.id} · ${prev ? `${prev} → ` : ''}${u.name}`, reason);
    baSave(); rerender(); toast(`${b.id} ${prev ? 'reallocated' : 'allocated'} to ${esc(u.name)}`);
  };
  if (!b.assignedTo) apply('');
  else reasonDlg(`Reallocate ${b.id}`, `From ${esc(b.assignedTo)} to ${esc(u.name)}. ${b.cands.length ? `Its ${b.cands.length} candidates move with it.` : ''}`, 'Reallocate', apply, { label: 'Reason for reallocation' });
};

/* ================================================================ 4 · Candidate Creation ================================================================ */
/* views: Batch List (default) → batch (its candidates) → form → candidate record */
const apListBatches = () => BATCHES.filter(b => baIsNew(b) && baAllocated(b) && baMine(b));
const AP_IDS = { first: 'apFirst', last: 'apLast', emp: 'apEmp', contact: 'apContact', dob: 'apDob', gender: 'apGender', email: 'apEmail', a1: 'apA1', a2: 'apA2', a3: 'apA3', dist: 'apDist', town: 'apTown', state: 'apState', country: 'apCountry', pin: 'apPin' };
const AP_TONE = { 'Entry Completed': 'ok', Insufficient: 'bad' };
const apAge = iso => { if (!iso) return ''; const b = new Date(iso + 'T00:00'), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--; return a >= 0 && a < 130 ? String(a) : ''; };
function apCollect() {
  if (!S.ap || !$('#apForm')) return;
  const f = S.ap.f = S.ap.f || {};
  Object.entries(AP_IDS).forEach(([k, id]) => { const el = $('#' + id); if (el) f[k] = el.value; });
  f.checks = $$('.ap-ck:checked').map(x => x.value); f.checksSet = true;
}
/* checks finished for a candidate = every verification check form saved (Data Entry → Verification Checks) */
const apChecksDone = c => { const k = cfKeys(c); return k.length > 0 && k.every(x => !!FORM_DATA[c.id + ':' + x]); };
const apChecksLeft = c => cfKeys(c).filter(x => !FORM_DATA[c.id + ':' + x]).length;
/* the candidate in this batch whose checks still need finishing (blocks the next candidate) */
const apBlocker = b => (b.cands || []).find(c => !apChecksDone(c));
const apOpenForm = (batchId, pre) => {
  const bb = BATCHES.find(x => x.id === batchId), bl = bb && apBlocker(bb);
  if (bl) { toast(`Finish the verification checks of ${esc(bl.name)} (${apChecksLeft(bl)} left) before creating the next candidate`, 'warn'); S.apBatch = batchId; S.apForm = false; S.apOpen = null; if (S.route === 'candidate-creation') rerender(); else go('candidate-creation'); return; } S.apOpen = null; S.apBatch = batchId; S.apForm = true; S.ap = { batch: batchId, f: { ...(pre || {}) }, e: {} }; if (S.route === 'candidate-creation') { rerender(); scrollTo(0, 0); } else go('candidate-creation'); };

VIEWS['candidate-creation'] = () => {
  const rec = S.apOpen && CANDS.find(c => c.id === S.apOpen);
  if (rec) return apRecordView(rec);
  const b = S.apBatch && BATCHES.find(x => x.id === S.apBatch && baIsNew(x) && baAllocated(x) && baMine(x));
  if (!b) { S.apBatch = null; S.apForm = false; return apBatchListView(); }
  if (S.apForm && baLeft(b) && baCanCreate()) return apFormView(b);
  S.apForm = false;
  return apBatchView(b);
};

/* --- Batch List --- */
function apBatchListView() {
  const L = S.apL || (S.apL = { q: '', show: 'open' }), all = apListBatches(), q = L.q.trim().toLowerCase();
  const groups = { open: all.filter(b => baLeft(b)), full: all.filter(b => !baLeft(b)), all };
  const rows = groups[L.show].filter(b => !q || [b.id, (clientBy(b.client) || {}).name, b.assignedTo].some(x => String(x || '').toLowerCase().includes(q)))
    .sort((a, b) => +new Date(a.expected || a.date) - +new Date(b.expected || b.date));
  const wait = BATCHES.filter(b => baIsNew(b) && !baAllocated(b)).length;
  const tab = (k, l) => `<button class="btn sm ${L.show === k ? 'primary' : ''}" aria-pressed="${L.show === k}" data-act="apShow" data-v="${k}">${l} <span style="opacity:.7">${groups[k].length}</span></button>`;
  const intro = baHead('Candidate Creation', baSeeAll() ? 'Batch List · open an allocated batch to create its candidates.' : 'Batch List · the batches allocated to you. Open one to create its candidates.');
  const note = wait && baSeeAll() ? `<p class="faint small u-mb-10px">${ic('info', 'sm')} ${wait} ${wait === 1 ? 'batch is' : 'batches are'} not allocated yet, so ${wait === 1 ? 'it is' : 'they are'} not listed here.</p>` : '';
  if (!all.length) return `${intro}${note}${card('', empty(baSeeAll() ? 'No allocated batches' : 'No batches allocated to you', 'A batch appears here once it has been created and allocated.', 'layers'))}`;
  return `${intro}${note}
  <div class="card"><div class="card-h ap-lh"><div class="row tight" style="flex-wrap:wrap;gap:6px">${tab('open', 'Open')}${tab('full', 'All created')}${tab('all', 'All')}</div>
    </div>
   ${rows.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Batch</th><th>Customer</th><th>Allocated to</th><th>Candidates</th><th class="num">Checks</th><th>TAT due</th><th>Status</th><th></th></tr></thead><tbody>
   ${rows.map(b => { const p = Math.round(b.cands.length / Math.max(1, baCases(b)) * 100); return `<tr class="ap-row" data-act="apPick" data-id="${b.id}" tabindex="0">
     <td><b class="mono">${b.id}</b><div class="faint small">${fmtD(new Date(b.date))}</div></td>
     <td class="small">${esc((clientBy(b.client) || {}).name || b.client)}</td>
     <td><span class="cd-own">${av(b.assignedTo, 'sm')}<span>${esc(b.assignedTo)}</span></span></td>
     <td style="min-width:150px"><div class="small"><b>${b.cands.length}</b> of ${baCases(b)}</div><div class="ap-bar"><i style="width:${p}%"></i></div></td>
     <td class="num">${baChecksOf(b).length}</td><td class="small">${baDue(b)}</td><td>${baPill(b)}</td>
     <td class="num">${btn('Open', { c: 'sm', ic: 'arrow-right', act: 'apPick', data: `data-id="${b.id}"` })}</td></tr>`; }).join('')}</tbody></table></div>`
     : `<div class="card-b">${empty('No batches here', 'Try another tab or search.', 'layers')}</div>`}</div>`;
}
ACT.apShow = el => { S.apL.show = el.dataset.v; rerender(); };
ACT.apPick = (el, e) => {
  if (e && e.target.closest('button') && e.target.closest('button') !== el) return;
  const b = BATCHES.find(x => x.id === el.dataset.id);
  if (!b || !baAllocated(b)) { toast(`${el.dataset.id} isn’t allocated yet — allocate it in Batch Allocation first`, 'warn'); return; }
  if (!baMine(b)) { toast(`${b.id} is allocated to ${esc(b.assignedTo)}`, 'warn'); return; }
  closeAll(true); S.apOpen = null; S.apForm = false; S.apBatch = b.id; if (S.route === 'candidate-creation') { rerender(); scrollTo(0, 0); } else go('candidate-creation');
};
document.addEventListener('keydown', e => { const r = e.target.closest && e.target.closest('tr.ap-row'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACT.apPick(r); } });

/* --- one batch: its candidates --- */
function apBatchView(b) {
  const cl = clientBy(b.client) || { name: b.client }, left = baLeft(b), can = baCanCreate();
  const bl = left ? apBlocker(b) : null;
  const create = can && left ? (bl ? `<button class="btn fx-cta" disabled title="Finish the verification checks of ${esc(bl.name)} first">${ic('lock', 'sm')}Create candidate</button>` : btn('Create candidate', { c: 'primary fx-cta', ic: 'plus', act: 'apCreate' })) : '';
  const rows = [...b.cands].sort((x, y) => +new Date(y.created) - +new Date(x.created));
  return `${baHead(`${b.id} · Candidates`, `${esc(cl.name)} · ${b.cands.length} of ${baCases(b)} candidates created${left ? '' : ' · batch complete'}`, `<button type="button" class="btn fx-ghostbtn" data-act="apToList">${ic('arrow-left', 'sm')}Batch List</button>${create}`)}
  ${bl && can ? `<div class="callout warn u-mb-gap">${ic('lock')}<div><b>Finish ${esc(bl.name)}’s verification checks first.</b> ${apChecksLeft(bl)} of ${cfKeys(bl).length} checks still to complete. A new candidate can be created once they are done. ${btn('Open verification checks', { c: 'sm', ic: 'square-check-big', act: 'apToChecks', data: `data-id="${bl.id}"` })}</div></div>` : ''}
  <div class="ap-sum u-mb-gap">
   <div><small>Customer</small><b>${esc(cl.name)}</b></div><div><small>Allocated to</small><b>${esc(b.assignedTo)}</b></div>
   <div><small>Candidates</small><b>${b.cands.length} / ${baCases(b)}</b></div><div><small>TAT due</small><b>${baDue(b)}</b></div>
   <div class="ap-sum-w"><small>Check list for this batch · ${baChecksOf(b).length} checks</small>${baCkGrid(baChecksOf(b).map(baCkName))}</div>
  </div>
  <div class="card">${rows.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th style="width:48px">S.No</th><th>Candidate</th><th>Contact</th><th class="num">Checks</th><th>Verification</th><th>Documents</th><th>Status</th><th>Created</th><th></th></tr></thead><tbody>
   ${rows.map((c, i) => { const d = dcProgress(c), vl = apChecksLeft(c), vn = cfKeys(c).length; return `<tr><td class="faint small">${rows.length - i}</td>
     <td><button class="linkish" data-act="apOpenRec" data-id="${c.id}"><b>${esc(c.name)}</b></button><div class="faint small mono">${c.id}${c.empCode ? ` · ${esc(c.empCode)}` : ''}</div></td>
     <td class="small">${esc(c.mobile || '—')}<div class="faint small">${esc(c.email || '')}</div></td>
     <td class="num small">${(c.checks || []).length}</td>
     <td>${vl ? tchip(`${vn - vl} of ${vn} done`, 'warn') : tchip('Completed', 'ok')}</td>
     <td class="small">${d.need ? `${d.got} of ${d.need}` : '<span class="faint">None needed</span>'}</td>
     <td>${tchip(c.deStatus || 'Entry Pending', AP_TONE[c.deStatus] || 'warn')}</td>
     <td class="small faint">${fmtD(new Date(c.created))}</td>
     <td class="num"><span class="row tight" style="justify-content:flex-end">${btn('Status & files', { c: 'xs', ic: 'paperclip', act: 'apOpenRec', data: `data-id="${c.id}"` })}${btn('Documents', { c: 'xs', ic: 'folder-kanban', act: 'dcOpen', data: `data-id="${c.id}"` })}${btn('Checks', { c: 'xs', ic: 'square-check-big', act: 'apToChecks', data: `data-id="${c.id}"` })}</span></td></tr>`; }).join('')}
   </tbody></table></div>` : `<div class="card-b">${empty('No candidates yet', `Create the ${baCases(b)} candidates of this batch.`, 'users', create)}</div>`}</div>`;
}
ACT.apToList = () => { S.apBatch = null; S.apForm = false; S.apOpen = null; rerender(); scrollTo(0, 0); };
ACT.apCreate = () => { if (!baCanCreate()) { toast('Your role can’t create candidates', 'warn'); return; } const b = BATCHES.find(x => x.id === S.apBatch); if (!b) return; if (!baLeft(b)) { toast(`${b.id} already has all ${baCases(b)} candidates`, 'warn'); return; } apOpenForm(b.id); };

/* --- the form, for the open batch --- */
function apFormView(b) {
  const cl = clientBy(b.client) || { name: b.client }, f = S.ap.f || {}, e = S.ap.e || {}, keys = baChecksOf(b);
  const picked = new Set(f.checksSet ? f.checks || [] : keys);          // the batch's checks are ticked to start with
  const v = k => f[k] || '';
  const T = (k, l, o = {}) => baErr(field(l, `<input class="input" id="${AP_IDS[k]}" type="${o.t || 'text'}" value="${esc(v(k))}" ${o.attr || ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''}>`, { req: o.req }), e[k]);
  return `${baHead('Create Candidate', `${b.id} · ${esc(cl.name)} · candidate ${b.cands.length + 1} of ${baCases(b)}`, `<button type="button" class="btn fx-ghostbtn" data-act="apBack">${ic('arrow-left', 'sm')}Back to ${b.id}</button>`)}
  <div class="card" id="apForm"><div class="card-b">
   <div class="form-grid">${field('Batch', inp({ v: b.id, ro: true }))}${field('Customer', inp({ v: cl.name, ro: true }))}</div>
   <p class="ap-who">Batch assigned to: <b>${esc(b.assignedTo)}</b><span class="faint small"> · ${b.cands.length} of ${baCases(b)} candidates created · TAT due ${baDue(b)}</span></p>
   <div class="fieldset u-mt-14px"><legend>Basic information</legend><div class="form-grid">
    ${T('first', 'First Name', { req: true, attr: 'autocomplete="off" maxlength="60"' })}${T('last', 'Last Name', { attr: 'autocomplete="off" maxlength="60"' })}
    ${T('emp', 'Client Employee Code', { attr: 'maxlength="40"' })}${T('contact', 'Contact', { req: true, t: 'tel', attr: 'inputmode="numeric" maxlength="14"', ph: '10-digit mobile number' })}
    ${baErr(field('DOB', `<input class="input" id="apDob" type="date" value="${esc(v('dob'))}" max="${baIso(new Date())}" data-change="apDob">`), e.dob)}${field('Age', `<input class="input" id="apAge" value="${esc(apAge(v('dob')))}" readonly tabindex="-1" placeholder="From the DOB">`)}
    ${field('Gender', sel(BA_GENDERS, { id: 'apGender', ph: 'Select', v: v('gender') }))}${T('email', 'Email ID', { t: 'email', attr: 'autocomplete="off" maxlength="120"' })}
   </div></div>
   <div class="fieldset u-mt-14px ${e.checks ? 'bad' : ''}"><legend class="row between" style="width:100%"><span>Check list <span class="req">*</span></span><button type="button" class="btn xs ghost" data-act="apCkAll">${keys.every(k => picked.has(k)) ? 'Clear all' : 'Select all'}</button></legend>
    <p class="faint small u-mb-10px">The checks of ${b.id} (set up for ${esc(cl.name)} in Client Master). Untick any this candidate doesn’t need.</p>
    <div class="ap-cks">${keys.map(k => `<label class="check"><input type="checkbox" class="ap-ck" value="${k}" ${picked.has(k) ? 'checked' : ''}> ${esc(baCkName(k))}</label>`).join('')}</div>
    ${e.checks ? `<div class="err u-mt-3">${esc(e.checks)}</div>` : ''}</div>
   <div class="fieldset u-mt-14px"><legend>Address</legend><div class="form-grid">
    ${T('a1', 'Address Line1')}${T('a2', 'Address Line2')}${T('a3', 'Address Line3')}${T('dist', 'Taluk / District')}${T('town', 'Town / City')}
    ${field('State', sel(BA_STATES, { id: 'apState', ph: 'Select state', v: v('state') }))}
    ${field('Country', sel(BA_COUNTRIES, { id: 'apCountry', v: v('country') || 'India' }))}
    ${T('pin', 'Pincode', { attr: 'inputmode="numeric" maxlength="6"' })}
   </div></div>
  </div><div class="card-f"><div class="row between" style="width:100%"><button type="button" class="btn" data-act="apBack">${ic('arrow-left', 'sm')}Back</button>${btn('Next', { c: 'primary', ic: 'arrow-right', act: 'apNext', dis: !keys.length })}</div></div></div>`;
}
ACT.apDob = el => { const a = $('#apAge'); if (a) a.value = apAge(el.value); };
ACT.apCkAll = el => { const bx = $$('.ap-ck'), on = bx.some(x => !x.checked); bx.forEach(x => { x.checked = on; }); el.textContent = on ? 'Clear all' : 'Select all'; };
ACT.apBack = () => { apCollect(); S.apForm = false; rerender(); scrollTo(0, 0); };

/* ---------- 2 · duplicate verification (all clients, all batches) ----------
   Blocked:  same mobile in the SAME BATCH (the same mobile is allowed in other batches)
             same customer, any batch: same email · same client employee code · same name + DOB
   Needs a reason (recorded in Duplicate Cases):  similar name + same DOB for the same customer (R3)
                                                   same email / name + DOB at another customer (R4) */
const apN10 = v => String(v || '').replace(/\D/g, '').slice(-10);
const apNm = v => dupNorm(v);
/* same rule as the Duplicate Cases page: exact, initials ("Saranya K") or at least 75% alike */
const apNear = (a, b) => !!a && !!b && ['same', 'near'].includes(dupCmp({ a: { name: a }, b: { name: b } }, 'name')[0]);
function apDupes(b, f, mob) {
  const em = String(f.email || '').trim().toLowerCase(), code = String(f.emp || '').trim().toLowerCase(), name = [f.first, f.last].map(x => String(x || '').trim()).filter(Boolean).join(' ');
  const dob = f.dob ? fmtD(new Date(f.dob + 'T00:00')) : '', block = {}, warn = [];
  const where = c => `${esc(c.name)} (${c.id}${c.batchId ? `, ${c.batchId}` : ''})`;
  CANDS.forEach(c => {
    const same = c.client === b.client, sameBatch = c.batchId === b.id, cDob = c.dob && c.dob !== '—' ? c.dob : '';
    const mM = mob && apN10(c.mobile) === mob, mE = em && String(c.email || '').toLowerCase() === em, mN = dob && cDob === dob && apNm(c.name) === apNm(name);
    if (same) {
      if (mM && sameBatch && !block.contact) block.contact = `This mobile number is already used in ${b.id}: ${where(c)}`;
      if (mE && !block.email) block.email = `Already a candidate for this customer: ${where(c)}`;
      if (code && String(c.empCode || '').trim().toLowerCase() === code && !block.emp) block.emp = `This employee code is already used by ${where(c)}`;
      if (mN && !block.first) block.first = `Same name and date of birth as ${where(c)}`;
      else if (dob && cDob === dob && apNear(c.name, name) && !(mM && sameBatch) && !mE) warn.push({ c, rule: 'R3 Demographic', score: 70, why: 'similar name, same date of birth, same customer' });
    } else if (mE || mN) warn.push({ c, rule: 'R4 Cross-client', score: 'Info', why: [mE && 'same email', mN && 'same name & date of birth'].filter(Boolean).join(', ') + ` at ${(clientBy(c.client) || {}).name || c.client}` });
  });
  return { block, warn: warn.slice(0, 5) };
}
const apDupSig = (b, f) => [b.id, f.first, f.last, f.contact, f.email, f.emp, f.dob].join('|');

const AP_NAME = /^[A-Za-z][A-Za-z .'-]{0,59}$/;
ACT.apNext = () => {
  apCollect();
  const b = BATCHES.find(x => x.id === S.apBatch), f = S.ap.f, e = {}, today = baIso(new Date());
  if (!b) { ACT.apToList(); return; }
  if (!baAllocated(b) || !baMine(b)) { toast(`${b.id} isn’t allocated to you`, 'warn'); return; }
  if (!baLeft(b)) { toast(`${b.id} already has all ${baCases(b)} candidates`, 'warn'); S.apForm = false; rerender(); return; }
  const tr = k => String(f[k] || '').trim(), mob = tr('contact').replace(/[\s-]/g, '').replace(/^(\+91|0)/, '');
  if (!tr('first')) e.first = 'Enter the first name'; else if (!AP_NAME.test(tr('first'))) e.first = 'Use letters, spaces, dots, hyphens or apostrophes';
  if (tr('last') && !AP_NAME.test(tr('last'))) e.last = 'Use letters, spaces, dots, hyphens or apostrophes';
  if (!mob) e.contact = 'Enter the contact number'; else if (!/^[6-9]\d{9}$/.test(mob)) e.contact = 'Enter a valid 10-digit mobile number';
  if (tr('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(tr('email'))) e.email = 'Enter a valid email address';
  if (tr('dob')) { if (tr('dob') > today) e.dob = 'DOB can’t be in the future'; else if (+apAge(tr('dob')) < 16) e.dob = 'The candidate must be at least 16 years old'; }
  if (tr('pin') && !/^[1-9]\d{5}$/.test(tr('pin'))) e.pin = 'Enter a 6-digit pincode';
  const keys = baChecksOf(b);
  if (!(f.checks || []).filter(k => keys.includes(k)).length) e.checks = 'Tick at least one check';
  if (!e.contact && !e.email && !e.first) { const d = apDupes(b, f, mob); Object.entries(d.block).forEach(([k, m]) => { if (!e[k]) e[k] = m; }); S.ap.warn = d.warn; }
  S.ap.e = e;
  if (Object.keys(e).length) { rerender(); const t = $('#apForm .field.bad input, #apForm .field.bad select, #apForm .fieldset.bad input'); if (t) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } toast(Object.keys(e).some(k => /Already a candidate|already used|Same name and date/.test(e[k])) ? 'Duplicate candidate — see the highlighted fields' : 'Check the highlighted fields', 'warn'); return; }
  const go_ = async why => {
    let c; const dup = why ? { why, matches: S.ap.warn } : null;
    if (typeof wfLive === 'function' && wfLive()) {
      if (S.ap.busy) return; S.ap.busy = true;
      try { c = await wfCreateInBatch(b, f, mob, why); apDupLog(c, dup); }
      catch (err) { S.ap.busy = false; const x = err.body || {}, r = (x.rows || {})[0]; if (r) { S.ap.e = r; rerender(); }
        if (x.warns && x.warns[0]) { S.ap.warn = x.warns[0].map(d => ({ c: CANDS.find(k => k.id === d.id) || { id: d.id, name: d.name, client: d.client }, rule: 'R4 Cross-client', score: 'Info', why: d.why })); apDupAsk(go_); return; }
        toast(esc(err.message), 'warn'); return; }
    } else c = apCreate(b, f, mob, dup);
    S.ap = { batch: b.id, f: {}, e: {} }; S.apForm = false; S.apOpen = c.id; baSave(); rerender(); scrollTo(0, 0);
    toast(`${esc(c.name)} added to ${b.id} · ${c.id}`);
  };
  if (!S.ap.warn.length || S.ap.dupOk === apDupSig(b, f)) { go_(S.ap.dupWhy || ''); return; }
  apDupAsk(go_);
};
function apDupAsk(go_) {
  modal('Possible duplicate', `<div class="callout warn u-mb-3">${ic('copy')}<div>This looks like ${S.ap.warn.length === 1 ? 'an existing candidate' : `${S.ap.warn.length} existing candidates`}. Check before creating a new one.</div></div>
   <div class="nw-dups">${S.ap.warn.map(({ c, why, rule }) => `<div class="nw-dup">${av(c.name)}<div class="grow"><b>${esc(c.name)}</b><small>${c.id} · ${esc((clientBy(c.client) || {}).name || c.client)}${c.batchId ? ` · ${c.batchId}` : ''}</small><span class="nw-dup-w"><em>${esc(rule.split(' ')[0])}</em><em>${esc(why)}</em></span></div></div>`).join('')}</div>
   ${field('Reason to continue', ta({ id: 'apDupWhy', ph: 'e.g. Different person with a similar name — checked the father’s name' }), { req: true, hint: 'Recorded with the candidate and in Duplicate Cases' })}`,
    { sub: 'Duplicate check · mobile, email, employee code, name and date of birth', foot: `<button class="btn" data-act="closeAll">Go back</button><button class="btn primary" data-act="apDupGo">Not a duplicate · create</button>` });
  S.ap.dupThen = go_;
}
ACT.apDupGo = () => {
  const w = (($('#apDupWhy') || {}).value || '').trim();
  if (w.length < 5) { const t = $('#apDupWhy'); if (t) { const fl = t.closest('.field'); fl && fl.classList.add('bad'); if (fl && !fl.querySelector('.err')) fl.insertAdjacentHTML('beforeend', '<span class="err">Give a reason (at least 5 characters)</span>'); t.focus(); } return; }
  const b = BATCHES.find(x => x.id === S.apBatch); S.ap.dupOk = apDupSig(b, S.ap.f); S.ap.dupWhy = w;
  const t = S.ap.dupThen; S.ap.dupThen = null; closeAll(true); t && t(w);
};

function apCreate(b, f, mob, dup) {
  const made = new Date(), id = baNextCandId(), num = id.replace(/\D/g, ''), name = [f.first, f.last].map(x => String(x || '').trim()).filter(Boolean).join(' ');
  const tat = +b.tatDays || 10, keys = baChecksOf(b).filter(k => f.checks.includes(k));
  const checks = keys.map((k, i) => {
    const code = BVS_CODE[k], m = catBy(code) || CATALOG[0];
    return { id: `CHK-${num}-${i + 1}`, code: m.code, cat: m.cat, label: baCkName(k).replace(/ Check$/, ' check'), status: 'Not Started', assignee: (EXECS[0] || {}).name || '', tat: m.tat, due: dAdd(made, tat), pct: 4, attempts: 0, detail: '', form: k };
  });
  const dob = f.dob ? new Date(f.dob + 'T00:00') : null;
  const c = { id, nw: true, by: baMe(), name, first: String(f.first).trim(), last: String(f.last || '').trim(), client: b.client, pkg: 'Selected checks', status: 'Not Started', group: 'Documents',
    created: made, source: 'Data Entry', de: b.assignedTo, exec: (EXECS[0] || {}).name || '', mobile: mob, email: String(f.email || '').trim(), dob: dob ? fmtD(dob) : '—', dobIso: f.dob || '', age: apAge(f.dob),
    gender: f.gender || '', empCode: String(f.emp || '').trim(), ref: String(f.emp || '').trim(), city: String(f.town || '').trim() || '—', father: '—', pan: '', aad: '—',
    address: { line1: f.a1 || '', line2: f.a2 || '', line3: f.a3 || '', district: f.dist || '', town: f.town || '', state: f.state || '', country: f.country || 'India', pin: f.pin || '' },
    checks, pct: 4, docPct: 0, done: 0, total: checks.length, result: 'N', batch: null, batchId: b.id, priority: 'Normal', consent: 'Pending', day: 1, tatd: tat, due: dAdd(made, tat), exp: '—',
    deChecks: keys, deStatus: 'Entry Pending', docCol: {}, ...(dup ? { dupNote: dup.why } : {}) };
  CANDS.push(c); b.cands.push(c);
  baAudit('candidate.create', `${c.id} · ${name} · ${b.id}`, dup ? `Possible duplicate: ${dup.why}` : '');
  apDupLog(c, dup, true);
  return c;
}
function apDupLog(c, dup, noted) {
  if (!noted) baAudit('candidate.create', `${c.id} · ${c.name} · ${c.batchId}`, dup ? `Possible duplicate: ${dup.why}` : '');
  if (dup) dup.matches.forEach(({ c: o, rule, score }) => {
    const n = Math.max(122, ...DUPES.map(x => +String(x.id).replace(/\D/g, '') || 0)) + 1, pick = x => ({ name: x.name, client: x.client, pan: x.pan || '—', dob: x.dob || '—', mobile: x.mobile || '—', id: x.id, father: x.father && x.father !== '—' ? x.father : '' });
    DUPES.unshift({ id: `D-${n}`, rule, score, action: `Created by ${baMe()} — ${dup.why}`, a: pick(o), b: pick(c) });
  });
}

/* ---------- candidate record (after Next): status + attached files ---------- */
function apRecordView(c) {
  const b = BATCHES.find(x => x.id === c.batchId), cl = clientBy(c.client) || { name: c.client }, left = b ? baLeft(b) : 0;
  AFTER.push(() => apLoadFiles(c.id));
  return `${baHead('Candidate Record', `${esc(c.name)} · ${c.batchId || ''}`, b ? `<button type="button" class="btn fx-ghostbtn" data-act="apRecBack">${ic('arrow-left', 'sm')}Back to ${b.id}</button>` : '')}
  <div class="card"><div class="card-h"><div><h3>${esc(c.name)} <span class="faint mono small">${c.id}</span></h3><p>${(c.checks || []).length} checks · created ${fmtD(new Date(c.created))}${c.dupNote ? ` · ${ic('copy', 'sm')} created after a duplicate warning` : ''}</p></div>${tchip(c.deStatus || 'Entry Pending', AP_TONE[c.deStatus] || 'warn')}</div>
   <div class="card-b"><div class="form-grid">
    ${field('Batch', inp({ v: c.batchId || 'Not batched', ro: true }))}${field('Customer', inp({ v: cl.name, ro: true }))}
    ${field('Candidate Name', inp({ v: c.name, ro: true }))}
    ${field('Status', sel(BA_DE_ST, { v: c.deStatus || 'Entry Pending', attr: `data-change="apStatus" data-id="${c.id}" aria-label="Data-entry status"` }))}
   </div>
   <div class="fieldset u-mt-14px de-docs"><legend>Files</legend>
    <label class="de-drop" data-apdrop="1"><input type="file" id="apFile" data-change="apAttach" data-id="${c.id}" accept="image/*,application/pdf" multiple hidden>${ic('paperclip')}<div><b>Attach file</b><span class="faint small">Drop files here or click to choose · PDF or image, up to 10 MB each</span></div></label>
    <div class="tbl-wrap u-mt-3"><table class="t"><thead><tr><th style="width:60px">S.No</th><th>File name</th><th>Size</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody id="apFiles"><tr><td colspan="4" class="faint small">Loading…</td></tr></tbody></table></div>
   </div></div>
   <div class="card-f"><div class="row between" style="width:100%;flex-wrap:wrap;gap:8px"><button type="button" class="btn" data-act="apRecBack">${ic('arrow-left', 'sm')}Back</button>
    <div class="row tight">${btn('Collect documents', { ic: 'folder-kanban', act: 'dcOpen', data: `data-id="${c.id}"` })}${btn('Fill verification checks', { c: 'primary', ic: 'square-check-big', act: 'apToChecks', data: `data-id="${c.id}"` })}</div></div></div></div>`;
}
const AP = { files: [] };
const baOkFile = f => { const bad = f.size > 10 * 1048576 ? 'is larger than 10 MB' : !f.size ? 'is empty' : !/^(image\/(png|jpe?g|webp|bmp|tiff?)|application\/pdf)$/.test(f.type || '') ? 'isn’t a PDF or image' : ''; if (bad) toast(`${esc(f.name)} ${bad}`, 'warn'); return !bad; };
async function apLoadFiles(id) {
  const box = $('#apFiles'); if (!box) return;
  if (!window.SQ_BRIDGE || !SQ_BRIDGE.api) { AP.files = []; apPaintFiles(); return; }
  try { AP.files = (await SQ_BRIDGE.api(`/documents?cand=${encodeURIComponent(id)}&check=applicant`)).rows || []; } catch (e) { box.innerHTML = `<tr><td colspan="4" class="small" style="color:var(--bad)">${esc(e.message)}</td></tr>`; return; }
  apPaintFiles();
}
function apPaintFiles() {
  const box = $('#apFiles'); if (!box) return;
  box.innerHTML = AP.files.length ? AP.files.map((d, i) => `<tr><td>${i + 1}</td><td><b class="small">${esc(d.name)}</b></td><td class="small faint">${deSize(d.size || 0)}</td><td class="num">${btn('View', { c: 'xs', ic: 'eye', act: 'deView', data: `data-id="${d.id}"` })}</td></tr>`).join('')
    : '<tr><td colspan="4" class="faint small">No data found</td></tr>';
}
async function apUpload(id, files) {
  const ok = [...files].filter(baOkFile); if (!ok.length) return;
  if (!window.SQ_BRIDGE || !SQ_BRIDGE.api) { toast('Files can be attached when Square is connected to the server', 'warn'); return; }
  let n = 0;
  for (const f of ok) {
    try { const { doc } = await SQ_BRIDGE.api('/documents', { method: 'POST', body: { cand: id, check: 'applicant', name: f.name, type: f.type, data: await deFileData(f) } }); AP.files.unshift(doc); n++; apPaintFiles(); }
    catch (e) { toast(`${esc(f.name)}: ${esc(e.message)}`, 'bad'); }
  }
  if (n) toast(`${n} ${n === 1 ? 'file' : 'files'} attached`);
}
ACT.apAttach = el => { const fs = [...(el.files || [])]; el.value = ''; apUpload(el.dataset.id, fs); };
document.addEventListener('dragover', e => { const z = e.target.closest && e.target.closest('[data-apdrop],[data-dcdrop]'); if (z) { e.preventDefault(); z.classList.add('over'); } });
document.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('[data-apdrop],[data-dcdrop]'); if (z) z.classList.remove('over'); });
document.addEventListener('drop', e => {
  const z = e.target.closest && e.target.closest('[data-apdrop],[data-dcdrop]'); if (!z) return; e.preventDefault(); z.classList.remove('over');
  const inp = z.querySelector('input[type=file]'); if (!inp) return;
  if (z.dataset.apdrop) apUpload(inp.dataset.id, e.dataTransfer.files); else dcUpload(inp.dataset.id, inp.dataset.doc, e.dataTransfer.files);
});

ACT.apStatus = el => { const c = CANDS.find(x => x.id === el.dataset.id); if (!c) return; c.deStatus = el.value; baAudit('candidate.status', `${c.id} · ${el.value}`); baSave(); rerender(); toast(`${esc(c.name)} · ${esc(el.value)}`, el.value === 'Insufficient' ? 'warn' : 'ok'); };
ACT.apRecBack = () => { const c = CANDS.find(x => x.id === S.apOpen); S.apOpen = null; S.apForm = false; if (c && c.batchId) S.apBatch = c.batchId; if (S.route === 'candidate-creation') { rerender(); scrollTo(0, 0); } else go('candidate-creation'); };
ACT.apToChecks = el => { const c = CANDS.find(x => x.id === el.dataset.id); if (!c) return; S.apOpen = null; S.cfClient = c.client; S.cfBatch = c.batchId || ''; S.cand = c.id; S.tab.cform = null; go('checkforms'); };
ACT.apOpenRec = el => { const c = CANDS.find(x => x.id === el.dataset.id); S.apOpen = el.dataset.id; if (c && c.batchId) S.apBatch = c.batchId; if (S.route === 'candidate-creation') { rerender(); scrollTo(0, 0); } else go('candidate-creation'); };

/* leaving a page resets it; a click on its menu entry always shows its list */
addEventListener('sq:route', () => {
  const p = pathRoute();
  if (p !== 'candidate-creation') { S.apOpen = null; S.apForm = false; S.apBatch = null; }
  if (p !== 'batches') S.baShow = false;
  if (p !== 'collection') S.dcOpen = null;
});
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('#nav a[href], #bnav a[href], #bnPop a[href]'); if (!a) return;
  const h = a.getAttribute('href');
  if (h === '/batches') S.baShow = false;
  if (h === '/candidate-creation') { S.apForm = false; S.apOpen = null; S.apBatch = null; }
  if (h === '/collection') S.dcOpen = null;
  if (h === location.pathname && ['/batches', '/candidate-creation', '/collection'].includes(h)) { e.preventDefault(); rerender(); scrollTo(0, 0); }
}, true);

/* other "new candidate" entry points: open the Batch List (and the client's first open batch when there is one) */
const apStart = (client, pre) => {
  const b = apListBatches().find(x => baLeft(x) && (!client || x.client === client));
  closeAll(true);
  if (b && client) { apOpenForm(b.id, pre); return; }
  S.apOpen = null; S.apForm = false; S.apBatch = null; go('candidate-creation');
  if (client) toast(`${esc((clientBy(client) || {}).name || client)} has no open batch allocated${baSeeAll() ? '' : ' to you'} — pick a batch from the Batch List`, 'warn');
};
ACT.newCand = el => { const cu = el && el.dataset && el.dataset.cust ? cstBy(el.dataset.cust) : null; apStart(cu ? cu.code : ''); };
ACT.goNewCandidate = () => apStart('');
ACT.deNewCandidate = () => apStart(S.cfClient);
ACT.ncFromMail = el => {
  const m = EMAILS.find(x => x.id === el.dataset.mail), p = (typeof NC_MAILC !== 'undefined' && NC_MAILC[el.dataset.mail]) || [];
  const [first, ...rest] = String(p[0] || '').split(' ');
  apStart(m && m.client ? m.client : '', { first: first || '', last: rest.join(' '), email: p[1] || '', contact: String(p[2] || '').replace(/^\+91\s?/, '').replace(/\s/g, '') });
};

/* ================================================================ 5 · Document Collection ================================================================ */
if (!ICONS.link) ICONS.link = '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>';
/* the documents a candidate needs: from their checks (Check Master → required documents), within the batch's checklist */
const dcSlug = d => 'doc:' + String(d).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 55);
function dcNeeds(c) {
  const b = BATCHES.find(x => x.id === c.batchId), allow = b && baIsNew(b) ? new Set(baChecksOf(b)) : null, map = new Map();
  (c.checks || []).filter(k => !allow || !k.form || allow.has(k.form)).forEach(k => (typeof ncDocsOfCode === 'function' ? ncDocsOfCode(k.code) : []).forEach(d => { if (!map.has(d)) map.set(d, []); map.get(d).push(k.label); }));
  return [...map].map(([doc, checks]) => ({ doc, checks: [...new Set(checks)], key: dcSlug(doc) }));
}
const dcGot = (c, d) => ((c.docCol || {})[d.key] || {}).n > 0;
/* one slot per document, filled when it is in. In a batch list `order` keeps the same document in the same place in every row */
const dcSlots = (c, order) => { const N = dcNeeds(c), by = new Map(N.map(d => [d.key, d])), L = order || N.map(d => d.key), miss = N.filter(d => !dcGot(c, d)).map(d => d.doc);
  return `<span class="dx-slots" role="img" aria-label="${esc(miss.length ? `Missing: ${miss.join(', ')}` : 'Every document is in')}">${L.map(k => { const d = by.get(k); return d ? `<i class="${dcGot(c, d) ? 'in' : ''}" title="${esc(d.doc)}: ${dcGot(c, d) ? 'collected' : 'pending'}"></i>` : '<i class="na" title="Not needed for this candidate"></i>'; }).join('')}</span>`; };
const dcProgress = c => { const n = dcNeeds(c), col = c.docCol || {}; const got = n.filter(x => (col[x.key] || {}).n > 0).length; return { need: n.length, got, pct: n.length ? Math.round(got / n.length * 100) : 100 }; };
const dcState = c => { const p = dcProgress(c); return !p.need ? ['No documents needed', ''] : p.got === p.need ? ['Complete', 'ok'] : p.got ? ['In progress', 'info'] : ['Not started', '']; };
const dcBatches = client => BATCHES.filter(b => b.client === client && (b.cands || []).length && (baIsNew(b) ? baAllocated(b) && baMine(b) : baSeeAll()))
  .sort((a, b) => (baIsNew(b) - baIsNew(a)) || +new Date(b.createdAt || b.date) - +new Date(a.createdAt || a.date));

VIEWS.collection = () => {
  const c = S.dcOpen && CANDS.find(x => x.id === S.dcOpen);
  if (c) return dcCandView(c);
  const withBatches = baClients().filter(x => dcBatches(x.code).length);
  const intro = baHead('Document Collection', 'Pick the customer and batch. Each candidate’s list of documents comes from the checks of that customer and batch.');
  if (!withBatches.length) return `${intro}${card('', empty('No batches with candidates', 'Documents are collected once candidates have been created in a batch.', 'folder-kanban'))}`;
  if (!withBatches.some(x => x.code === S.dcClient)) S.dcClient = (withBatches.find(x => x.code === S.cfClient) || withBatches[0]).code;
  const bs = dcBatches(S.dcClient); if (!bs.some(b => b.id === S.dcBatch)) S.dcBatch = bs[0].id;
  const b = BATCHES.find(x => x.id === S.dcBatch), cl = clientBy(b.client), keys = baIsNew(b) ? baChecksOf(b) : [...new Set(b.cands.flatMap(x => (x.checks || []).map(k => k.label)))];
  /* every document the batch needs, with who sent it: the same order in the summary and in each candidate's row of slots */
  const docs = new Map(); b.cands.forEach(x => dcNeeds(x).forEach(d => { const t = docs.get(d.key) || { doc: d.doc, n: 0, got: 0 }; t.n++; if (dcGot(x, d)) t.got++; docs.set(d.key, t); }));
  const order = [...docs.keys()], rows = b.cands.map((x, i) => [x, dcProgress(x), dcState(x), i + 1]);
  const grp = r => (!r[1].need || r[1].got === r[1].need ? 'done' : r[1].got ? 'part' : 'none'), n = { all: rows.length, none: 0, part: 0, done: 0 }; rows.forEach(r => { n[grp(r)]++; });
  const show = ['none', 'part', 'done'].includes(S.dcShow) ? S.dcShow : 'all', list = rows.filter(r => show === 'all' || grp(r) === show);
  const got = [...docs.values()].reduce((t, d) => t + d.got, 0), all = [...docs.values()].reduce((t, d) => t + d.n, 0);
  AFTER.push(() => dcRefreshBatch(b));
  return `${intro}
  <div class="card dx-pick u-mb-gap">
   ${field('Customer', sel(withBatches.map(x => [x.code, x.name]), { v: S.dcClient, attr: 'data-change="dcClient" aria-label="Customer"' }))}
   ${field('Batch', sel(bs.map(x => [x.id, `${x.id} · ${fmtD(new Date(x.date))} · ${x.cands.length} candidates${x.assignedTo ? ` · ${x.assignedTo}` : ''}`]), { v: S.dcBatch, attr: 'data-change="dcBatch" aria-label="Batch"' }))}
  </div>
  <section class="card dx-sum u-mb-gap" aria-label="Progress of ${b.id}">
   <div class="dx-sum-l"><h3>${n.done === n.all ? 'Every candidate is complete' : `${n.done} of ${n.all} candidates complete`}</h3><p>${all ? `${got} of ${all} documents are in for ${esc(cl.name)}.` : 'The checks of this batch need no documents.'}</p>
    <div class="dx-split" aria-hidden="true">${[['done', 'ok'], ['part', 'part'], ['none', 'none']].map(([k, c]) => n[k] ? `<i class="${c}" style="flex:${n[k]}"></i>` : '').join('')}</div>
    <ul class="dx-key"><li class="ok"><b>${n.done}</b> complete</li><li class="part"><b>${n.part}</b> in progress</li><li class="none"><b>${n.none}</b> not started</li></ul></div>
   <div class="dx-sum-r"><h4>Documents in this batch</h4>${docs.size ? `<ul class="dx-cov">${[...docs.values()].map(d => `<li class="${d.got === d.n ? 'ok' : ''}"><span title="${esc(d.doc)}">${esc(d.doc)}</span><i aria-hidden="true"><u style="width:${Math.round(d.got / d.n * 100)}%"></u></i><b>${d.got} of ${d.n}</b></li>`).join('')}</ul>` : '<p class="faint small">None needed.</p>'}</div>
   <details class="dx-checks" ${S.dcCk ? 'open' : ''}><summary data-act="dcCk">${ic('list-checks', 'sm')}<span>Check list</span><b>${keys.length}</b>${ic('chevron-down', 'sm')}</summary>${keys.length ? baCkGrid(keys.map(k => baIsNew(b) ? baCkName(k) : k)) : '<p class="faint small">No checks</p>'}</details>
  </section>
  <div class="card dx-list"><div class="card-h"><div><h3>Candidates in ${b.id}</h3></div>
   <div class="row tight">${sqSampleBtn('xiTemplate')}${btn('Excel upload', { c: 'sm', ic: 'file-spreadsheet', act: 'xiPick', data: `data-batch="${b.id}"` })}</div></div>
   <div class="dx-show" role="group" aria-label="Show candidates">${[['all', 'All'], ['none', 'Not started'], ['part', 'In progress'], ['done', 'Complete']].map(([k, l]) => `<button type="button" class="${show === k ? 'on' : ''}" aria-pressed="${show === k}" data-act="dcShow" data-v="${k}">${l}<em>${n[k]}</em></button>`).join('')}</div>
   ${list.length ? `<div class="tbl-wrap"><table class="t stack-sm dx-t"><thead><tr><th style="width:48px">S.No</th><th>Candidate</th><th>Employee ID</th><th>PAN</th><th>Aadhaar</th><th class="num">Checks</th><th>Documents</th><th>Upload link</th><th>Status</th><th></th></tr></thead><tbody>
   ${list.map(([x, p, st, no]) => `<tr class="ap-row" data-act="dcOpen" data-id="${x.id}" tabindex="0"><td class="faint small dx-no" data-l="">${no}</td>
     <td data-l=""><div class="dx-who">${av(x.name, 'sm')}<div><b>${esc(x.name)}</b><small>${x.id}</small></div></div></td><td class="small nowrap" data-l="Employee ID">${esc(x.empCode || '—')}</td><td class="small" data-l="PAN">${esc(x.pan || '—')}</td><td class="small" data-l="Aadhaar">${esc(x.aad && x.aad !== '—' ? x.aad : '—')}</td><td class="num small" data-l="Checks">${(x.checks || []).length}</td>
     <td data-l="Documents">${p.need ? `<div class="dx-doc">${dcSlots(x, order)}<small><b>${p.got}</b> of ${p.need}</small></div>` : '<span class="faint small">None needed</span>'}</td>
     <td class="dc-lk" data-l="Upload link" data-cand="${x.id}">${dcLinkChip(DCL.byCand[x.id])}</td>
     <td data-l="Status">${tchip(st[0], st[1])}</td><td class="num" data-l="">${grp([x, p]) === 'done' ? btn('View', { c: 'sm ghost', ic: 'eye', act: 'dcOpen', data: `data-id="${x.id}"` }) : btn('Collect', { c: 'sm', ic: 'upload', act: 'dcOpen', data: `data-id="${x.id}"` })}</td></tr>`).join('')}
   </tbody></table></div>` : `<div class="card-b">${empty('No candidates here', { none: 'Every candidate has sent at least one document.', part: 'Nobody is partly done at the moment.', done: 'No candidate has every document in yet.' }[show], 'folder-kanban', btn('Show all candidates', { c: 'sm', act: 'dcShow', data: 'data-v="all"' }))}</div>`}</div>`;
};
ACT.dcShow = el => { S.dcShow = el.dataset.v; rerender(); };
ACT.dcCk = () => { S.dcCk = !S.dcCk; };   // the browser opens the list; remembered for the next repaint
ACT.dcClient = el => { S.dcClient = el.value; S.dcBatch = null; S.dcShow = 'all'; rerender(); };
ACT.dcBatch = el => { S.dcBatch = el.value; S.dcShow = 'all'; rerender(); };
ACT.dcOpen = (el, e) => {
  if (e && e.target.closest('button') && e.target.closest('button') !== el) return;
  const c = CANDS.find(x => x.id === el.dataset.id); if (!c) return;
  S.dcOpen = c.id; S.dcClient = c.client; S.dcBatch = c.batchId || S.dcBatch;
  if (S.route === 'collection') { rerender(); scrollTo(0, 0); } else go('collection');
};
document.addEventListener('keydown', e => { const r = e.target.closest && e.target.closest('tr.ap-row[data-act="dcOpen"]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACT.dcOpen(r); } });
ACT.dcBack = () => { S.dcOpen = null; rerender(); scrollTo(0, 0); };

const DC = { cand: '', files: [] };
function dcCandView(c) {
  const b = BATCHES.find(x => x.id === c.batchId), cl = clientBy(c.client) || { name: c.client }, need = dcNeeds(c), p = dcProgress(c);
  if (DC.cand !== c.id) { DC.cand = c.id; DC.files = null; }
  AFTER.push(() => dcLoad(c.id));
  const mates = b ? b.cands : [], at = mates.findIndex(x => x.id === c.id), step = (x, l, i) => (x ? `<button type="button" class="btn fx-ghostbtn" data-act="dcOpen" data-id="${x.id}" title="${esc(x.name)}">${i < 0 ? ic('chevron-left', 'sm') : ''}${l}${i > 0 ? ic('chevron-right', 'sm') : ''}</button>` : '');
  const left = p.need - p.got;
  return `${baHead('Collect Documents', `${esc(c.name)} · ${c.id} · ${esc(cl.name)}${b ? ` · ${b.id}` : ''}`, `<button type="button" class="btn fx-ghostbtn" data-act="dcBack">${ic('arrow-left', 'sm')}Back to ${b ? b.id : 'batch'}</button>${at >= 0 ? step(mates[at - 1], 'Previous', -1) + step(mates[at + 1], 'Next', 1) : ''}`)}
  <div class="dx-cols">
  <div class="card dx-docs"><div class="card-h"><div><h3>Required documents</h3><p>PDF or image, up to 10 MB each. Upload, or drop files on a document. Files sent through the upload link appear here too.</p></div>${btn('Refresh', { c: 'sm ghost', ic: 'refresh-cw', act: 'dcReload', data: `data-id="${c.id}"` })}</div>
  ${need.length ? `<div class="tbl-wrap"><table class="t stack-sm dx-dt"><thead><tr><th style="width:48px">S.No</th><th>Document</th><th>Files</th><th>Status</th><th></th></tr></thead><tbody id="dcBody">${dcRows(c)}</tbody></table></div>`
    : `<div class="card-b">${empty('No documents needed', 'The checks of this candidate don’t need any documents.', 'circle-check')}</div>`}</div>
  <aside class="dx-side">
   <div class="card dx-prog"><div class="card-b"><div class="row between"><h3>${!p.need ? 'Nothing to collect' : left ? `${left} still to collect` : 'All documents are in'}</h3>${tchip(...dcState(c))}</div>
    ${p.need ? `${dcSlots(c)}<p class="small faint">${p.got} of ${p.need} documents collected</p>` : ''}
    <dl><dt>Data entry</dt><dd>${esc(c.de || '—')}</dd><dt>Mobile</dt><dd>${c.mobile ? esc(c.mobile) : '—'}</dd><dt>Email</dt><dd>${c.email ? esc(c.email) : '—'}</dd></dl></div></div>
   <div class="card" id="dcLinkCard">${dcLinkCard(c)}</div>
   <div class="card"><div class="card-h"><div><h3>Checks</h3><p>${(c.checks || []).length} for this candidate</p></div></div><div class="card-b dx-ck">${baCkGrid((c.checks || []).map(k => k.label))}</div></div>
  </aside></div>`;
}
function dcRows(c) {
  const col = c.docCol || {}, files = DC.cand === c.id && DC.files;
  return dcNeeds(c).map((d, i) => {
    const mine = files ? files.filter(f => f.checkKey === d.key) : null, n = mine ? mine.length : (col[d.key] || {}).n || 0;
    return `<tr data-dcdrop="1" class="${n ? 'in' : ''}"><td class="faint small dx-no" data-l="">${i + 1}</td><td data-l=""><div class="dx-name"><b>${esc(d.doc)}</b><small>For ${d.checks.map(x => esc(x)).join(', ')}</small></div></td>
     <td class="small" data-l="Files">${mine === null ? (n ? `${n} file${n === 1 ? '' : 's'}` : '<span class="faint">Loading…</span>') : mine.length ? `<div class="dx-files">${mine.map(f => `<span class="dx-file"><button type="button" class="dx-open" data-act="deView" data-id="${f.id}" title="Open ${esc(f.name)}">${ic(/pdf/i.test(f.type || '') ? 'file-text' : 'eye', 'sm')}<span>${esc(f.name)}</span></button>${f.byCandidate ? '<span class="chip info nodot" title="Uploaded by the candidate through the upload link">Candidate</span>' : ''}<button type="button" class="dx-del" data-act="dcDel" data-id="${f.id}" data-cand="${c.id}" data-doc="${esc(d.key)}" title="Remove" aria-label="Remove ${esc(f.name)}">${ic('trash-2', 'sm')}</button></span>`).join('')}</div>` : '<span class="faint">No file yet</span>'}</td>
     <td data-l="Status">${n ? tchip('Collected', 'ok') : tchip('Pending', 'warn')}</td>
     <td class="num" data-l=""><label class="btn sm ${n ? 'ghost' : ''}">${ic(n ? 'plus' : 'upload', 'sm')}${n ? 'Add file' : 'Upload'}<input type="file" class="sr-only" multiple accept="image/*,application/pdf" data-change="dcPick" data-id="${c.id}" data-doc="${esc(d.key)}" aria-label="Upload ${esc(d.doc)}"></label></td></tr>`;
  }).join('');
}
const dcPaint = c => { const t = $('#dcBody'); if (t) t.innerHTML = dcRows(c); };
async function dcLoad(id) {
  const c = CANDS.find(x => x.id === id); if (!c || !$('#dcBody')) return;
  if (!window.SQ_BRIDGE || !SQ_BRIDGE.api) { DC.files = []; dcPaint(c); return; }
  try { const r = await SQ_BRIDGE.api(`/documents?cand=${encodeURIComponent(id)}`); if (DC.cand !== id) return; DC.files = (r.rows || []).filter(f => String(f.checkKey || '').startsWith('doc:')); dcSync(c); dcPaint(c); }
  catch (e) { toast(esc(e.message), 'bad'); }
}
/* keep the counts on the candidate (used by lists and progress) in step with the stored files */
function dcSync(c) {
  const col = {}; dcNeeds(c).forEach(d => { const n = DC.files.filter(f => f.checkKey === d.key).length; if (n) col[d.key] = { n, at: new Date().toISOString() }; });
  const before = JSON.stringify(c.docCol || {}); c.docCol = col;
  const p = dcProgress(c); c.docPct = p.pct;
  if (p.need && p.got === p.need && c.status === 'Not Started') c.status = 'Documents Received';
  if (JSON.stringify(col) !== before) baSave();
}
async function dcUpload(id, key, files) {
  const c = CANDS.find(x => x.id === id), d = c && dcNeeds(c).find(x => x.key === key); if (!d) return;
  const ok = [...files].filter(baOkFile); if (!ok.length) return;
  if (!window.SQ_BRIDGE || !SQ_BRIDGE.api) { toast('Documents can be uploaded when Square is connected to the server', 'warn'); return; }
  if (DC.cand !== id || !DC.files) { DC.cand = id; DC.files = []; }
  let n = 0;
  for (const f of ok) {
    try { const { doc } = await SQ_BRIDGE.api('/documents', { method: 'POST', body: { cand: id, check: key, name: f.name, type: f.type, data: await deFileData(f) } }); DC.files.unshift({ ...doc, checkKey: doc.checkKey || key }); n++; }
    catch (e) { toast(`${esc(f.name)}: ${esc(e.message)}`, 'bad'); }
  }
  if (!n) return;
  const was = dcProgress(c).got; dcSync(c); baAudit('document.upload', `${c.id} · ${d.doc} · ${n} file${n === 1 ? '' : 's'}`);
  const p = dcProgress(c);
  if (S.route === 'collection' && S.dcOpen === id) rerender();
  toast(p.got === p.need && was < p.need ? `All ${p.need} documents collected for ${esc(c.name)}` : `${esc(d.doc)} · ${n} file${n === 1 ? '' : 's'} uploaded`);
}
ACT.dcPick = el => { const fs = [...(el.files || [])]; el.value = ''; dcUpload(el.dataset.id, el.dataset.doc, fs); };
ACT.dcDel = el => {
  const c = CANDS.find(x => x.id === el.dataset.cand), f = DC.files && DC.files.find(x => String(x.id) === el.dataset.id); if (!c || !f) return;
  modal('Remove this file?', `<p>${esc(f.name)} will be deleted from ${esc(c.name)}’s documents. This can’t be undone.</p>`, { ok: 'Remove file', danger: true, size: 'sm', onOk: async () => {
    try { await SQ_BRIDGE.api(`/documents/${f.id}`, { method: 'DELETE' }); DC.files = DC.files.filter(x => x !== f); dcSync(c); baAudit('document.delete', `${c.id} · ${f.name}`); rerender(); toast('File removed'); }
    catch (e) { toast(esc(e.message), 'bad'); }
  } });
};

/* ================================================================ 5b · Candidate upload link ================================================================ */
/* Staff create a link per candidate; the candidate opens it (no sign-in) and uploads the documents their checks need.
   The link (token) is shown once when created — copy or email it then. Status comes from the server. */
const DCL = { byCand: {}, urls: {}, list: {}, sig: '' };
const DCL_TONE = { Created: '', Sent: 'info', Opened: 'info', 'Partly uploaded': 'warn', 'All uploaded': 'ok', Submitted: 'ok', Expired: 'bad', Revoked: '' };
const dcLinkChip = l => !l ? '<span class="faint small">Not sent</span>' : `${tchip(l.status, DCL_TONE[l.status] || '')}${l.needed ? `<div class="faint tiny">${l.done} of ${l.needed} uploaded</div>` : ''}`;
const dcWhen = d => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
function dcLinkCard(c) {
  const l = (DCL.list[c.id] || [])[0], url = DCL.urls[c.id], live = l && !['Expired', 'Revoked'].includes(l.status);
  if (DCL.list[c.id] === undefined) AFTER.push(() => dcLinkLoad(c.id));
  const need = dcNeeds(c).length, top = `<div class="card-h"><div><h3>Upload link for the candidate</h3><p>${need ? `${esc(c.name.split(' ')[0])} uploads the ${need} document${need === 1 ? '' : 's'} without signing in.` : 'This candidate’s checks need no documents.'}</p></div>${l ? tchip(l.status, DCL_TONE[l.status] || '') : ''}</div>`;
  if (DCL.list[c.id] === undefined) return `${top}<div class="card-b"><p class="faint small">Looking for a link…</p></div>`;
  return `${top}<div class="card-b dx-link">
    ${url && live ? `<div class="dx-url"><input class="input" id="dcUrl" value="${esc(url)}" readonly aria-label="Upload link"><div class="row tight">${btn('Copy link', { c: 'sm', ic: 'copy', act: 'dcLinkCopy' })}${btn('Email to candidate', { c: 'sm primary', ic: 'send', act: 'dcLinkSend', data: `data-id="${c.id}"` })}</div><p class="faint tiny">The link is shown only now. If you lose it, create a new one; the old one stops working.</p></div>`
      : live ? '<p class="faint small">This link was created earlier and can’t be shown again. To copy or email it, create a new link; the current one then stops working.</p>' : ''}
    ${l ? `<dl><dt>Uploaded</dt><dd>${l.done} of ${l.needed}</dd><dt>Created</dt><dd>${dcWhen(l.createdAt)}${l.by ? `<small>${esc(l.by)}</small>` : ''}</dd><dt>Emailed</dt><dd>${l.sentAt ? dcWhen(l.sentAt) : 'Not yet'}${l.sentTo ? `<small>${esc(l.sentTo)}</small>` : ''}</dd><dt>Opened</dt><dd>${l.openedAt ? dcWhen(l.openedAt) : 'Not yet'}</dd><dt>Last upload</dt><dd>${l.lastUploadAt ? dcWhen(l.lastUploadAt) : '—'}</dd><dt>${l.status === 'Expired' ? 'Expired' : 'Valid until'}</dt><dd>${dcWhen(l.expiresAt)}</dd></dl>` : ''}
    ${need ? `<div class="dx-new">${field('Valid for', sel([['3', '3 days'], ['7', '7 days'], ['14', '14 days'], ['30', '30 days']], { id: 'dcDays', v: '7', c: 'sm' }))}${btn(l && live ? 'Create new link' : 'Create upload link', { c: l && live ? 'sm' : 'sm primary', ic: 'link', act: 'dcLinkNew', data: `data-id="${c.id}"` })}</div>` : ''}
    ${l && live ? btn('Cancel link', { c: 'sm ghost', ic: 'x', act: 'dcLinkRevoke', data: `data-id="${c.id}" data-link="${l.id}"` }) : ''}
   </div>`;
}
async function dcLinkLoad(id) {
  if (!window.SQ_BRIDGE || !SQ_BRIDGE.api) { DCL.list[id] = []; return; }
  try { DCL.list[id] = (await SQ_BRIDGE.api(`/upload-links?cand=${encodeURIComponent(id)}`)).rows || []; } catch (e) { DCL.list[id] = []; }
  DCL.byCand[id] = DCL.list[id][0];
  const c = CANDS.find(x => x.id === id), box = $('#dcLinkCard'); if (c && box && S.dcOpen === id) box.innerHTML = dcLinkCard(c);
}
ACT.dcLinkNew = async el => {
  const c = CANDS.find(x => x.id === el.dataset.id); if (!c) return;
  const prev = (DCL.list[c.id] || [])[0], go_ = async () => {
    const b = BATCHES.find(x => x.id === c.batchId), cl = clientBy(c.client);
    el.disabled = true;
    try {
      const r = await SQ_BRIDGE.api('/upload-links', { method: 'POST', body: { cand: c.id, name: c.name, client: c.client, clientName: cl ? cl.name : '', batch: b ? b.id : '', days: +(($('#dcDays') || {}).value || 7), docs: dcNeeds(c).map(d => ({ key: d.key, doc: d.doc, checks: d.checks })) } });
      DCL.urls[c.id] = r.url; DCL.list[c.id] = [r.link, ...(DCL.list[c.id] || [])]; DCL.byCand[c.id] = r.link;
      baAudit('upload_link.create', `${c.id} · ${dcNeeds(c).length} documents · valid till ${dcWhen(r.link.expiresAt)}`);
      const box = $('#dcLinkCard'); if (box) box.innerHTML = dcLinkCard(c);
      toast('Upload link created — copy it or email it to the candidate');
    } catch (e) { el.disabled = false; toast(esc(e.message), 'bad'); }
  };
  if (prev && !['Expired', 'Revoked'].includes(prev.status)) cstConfirm('Create a new link?', 'The current link stops working. Files already uploaded stay.', 'Create new link', go_, { icon: 'link' });
  else go_();
};
ACT.dcLinkCopy = async () => { const i = $('#dcUrl'); if (!i) return; try { await navigator.clipboard.writeText(i.value); toast('Link copied'); } catch (_) { i.select(); document.execCommand('copy'); toast('Link copied'); } };
ACT.dcLinkSend = el => {
  const c = CANDS.find(x => x.id === el.dataset.id), url = DCL.urls[c.id], l = (DCL.list[c.id] || [])[0]; if (!c || !url) return;
  if (!c.email) { toast(`${esc(c.name)} has no email address — copy the link and send it another way`, 'warn'); return; }
  const docs = dcNeeds(c), cl = clientBy(c.client);
  DCL.pending = { url, id: l && l.id, cand: c.id };
  emCompose({ to: [c.email], subject: `Documents for your background verification${cl ? ` — ${cl.name}` : ''}`,
    body: `<p>Dear ${esc(c.name.split(' ')[0])},</p><p>As part of your background verification${cl ? ` for ${esc(cl.name)}` : ''}, please upload the following documents using the secure link below:</p><ul>${docs.map(d => `<li>${esc(d.doc)}</li>`).join('')}</ul><p><a href="${esc(url)}">${esc(url)}</a></p><p>The link works until ${esc(dcWhen(l && l.expiresAt))}. You can upload a PDF or a clear photo of each document (up to 10 MB each), and come back to the same link to add more.</p><p>Regards,<br>Voltech HR Services — BGV team</p>` });
};
/* when the email with the link is sent, record it on the link */
{
  const deliver = emDeliver;
  emDeliver = async msg => {
    const r = await deliver(msg), p = DCL.pending;
    if (p && p.id && String(msg.html || '').includes(p.url)) {
      try { await SQ_BRIDGE.api(`/upload-links/${p.id}/sent`, { method: 'POST', body: { to: (msg.to || []).join(', ') } }); } catch (_) { }
      DCL.pending = null; DCL.list[p.cand] = undefined; if (S.dcOpen === p.cand) dcLinkLoad(p.cand);
      baAudit('upload_link.sent', `${p.cand} · ${(msg.to || []).join(', ')}`);
    }
    return r;
  };
}
ACT.dcLinkRevoke = el => {
  const c = CANDS.find(x => x.id === el.dataset.id); if (!c) return;
  cstConfirm('Cancel this upload link?', `${esc(c.name)} won’t be able to upload with it any more. Files already uploaded stay.`, 'Cancel link', async () => {
    try { await SQ_BRIDGE.api(`/upload-links/${el.dataset.link}`, { method: 'DELETE' }); delete DCL.urls[c.id]; DCL.list[c.id] = undefined; baAudit('upload_link.revoke', c.id); await dcLinkLoad(c.id); toast('Upload link cancelled'); }
    catch (e) { toast(esc(e.message), 'bad'); }
  }, { icon: 'x' });
};
ACT.dcReload = el => { DC.files = null; DCL.list[el.dataset.id] = undefined; rerender(); };

/* the batch list: link status and document counts for every candidate, fetched together */
async function dcRefreshBatch(b) {
  if (!window.SQ_BRIDGE || !SQ_BRIDGE.api || !b.cands.length) return;
  const ids = b.cands.map(c => c.id).join(',');
  try {
    const [links, sum] = await Promise.all([SQ_BRIDGE.api(`/upload-links?cands=${encodeURIComponent(ids)}`).catch(() => ({ rows: [] })), SQ_BRIDGE.api(`/documents-summary?cands=${encodeURIComponent(ids)}`).catch(() => null)]);
    (links.rows || []).forEach(l => { DCL.byCand[l.cand] = l; });
    let changed = false;
    if (sum) b.cands.forEach(c => {
      const col = {}; dcNeeds(c).forEach(d => { const r = sum.rows.find(x => x.candId === c.id && x.checkKey === d.key); if (r && r.n) col[d.key] = { n: r.n, at: (c.docCol || {})[d.key]?.at || new Date().toISOString() }; });
      const a = JSON.stringify(Object.keys(col).sort().map(k => [k, col[k].n])), was = JSON.stringify(Object.keys(c.docCol || {}).sort().map(k => [k, c.docCol[k].n]));
      if (a !== was) { c.docCol = col; const p = dcProgress(c); c.docPct = p.pct; if (p.need && p.got === p.need && c.status === 'Not Started') c.status = 'Documents Received'; changed = true; }
    });
    if (S.route !== 'collection' || S.dcOpen || S.dcBatch !== b.id) return;
    if (changed) { baSave(); rerender(); return; }
    $$('.dc-lk').forEach(td => { const h = dcLinkChip(DCL.byCand[td.dataset.cand]); if (td.innerHTML !== h) td.innerHTML = h; });
  } catch (_) { }
}

/* ================================================================ 5c · Excel upload (Document Collection) ================================================================
   Columns (exactly these six, any order): EMPLOYEE ID · NAME OF EMPLOYEE · STATE · PAN · AADHAR · MOBILE
   Each row is matched to a candidate of the selected batch by EMPLOYEE ID (else MOBILE) and the name must match.
   Valid rows update the candidate's employee ID, state, PAN, Aadhaar (stored masked: only the last 4 digits) and mobile.
   Rows with errors, duplicate rows and numbers already used by another candidate are not imported. */
const XI_COLS = ['EMPLOYEE ID', 'NAME OF EMPLOYEE', 'STATE', 'PAN', 'AADHAR', 'MOBILE'];
const XI_ST_ABBR = { AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', AS: 'Assam', BR: 'Bihar', CG: 'Chhattisgarh', CT: 'Chhattisgarh', GA: 'Goa', GJ: 'Gujarat', HR: 'Haryana', HP: 'Himachal Pradesh', JH: 'Jharkhand', KA: 'Karnataka', KL: 'Kerala', MP: 'Madhya Pradesh', MH: 'Maharashtra', MN: 'Manipur', ML: 'Meghalaya', MZ: 'Mizoram', NL: 'Nagaland', OD: 'Odisha', OR: 'Odisha', ORISSA: 'Odisha', PB: 'Punjab', RJ: 'Rajasthan', SK: 'Sikkim', TN: 'Tamil Nadu', TS: 'Telangana', TG: 'Telangana', TR: 'Tripura', UP: 'Uttar Pradesh', UK: 'Uttarakhand', UT: 'Uttarakhand', UTTARANCHAL: 'Uttarakhand', WB: 'West Bengal', AN: 'Andaman and Nicobar Islands', CH: 'Chandigarh', DN: 'Dadra and Nagar Haveli and Daman and Diu', DD: 'Dadra and Nagar Haveli and Daman and Diu', DL: 'Delhi', 'NEW DELHI': 'Delhi', NCT: 'Delhi', JK: 'Jammu and Kashmir', LA: 'Ladakh', LD: 'Lakshadweep', PY: 'Puducherry', PONDICHERRY: 'Puducherry' };
const xiState = v => { const t = String(v || '').trim().replace(/\s+/g, ' '); if (!t) return ''; const u = t.toUpperCase().replace(/&/g, 'AND'); return BA_STATES.find(s => s.toUpperCase() === u) || XI_ST_ABBR[u] || XI_ST_ABBR[u.replace(/\./g, '')] || ''; };
/* Aadhaar check digit (Verhoeff) */
const XI_D = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6], [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1], [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]];
const XI_P = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2], [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1], [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]];
const xiVerhoeff = n => { let c = 0; String(n).split('').reverse().forEach((d, i) => { c = XI_D[c][XI_P[i % 8][+d]]; }); return c === 0; };
const xiMaskA = a => `XXXX XXXX ${String(a).slice(-4)}`;
const xiStr = v => (v == null ? '' : v instanceof Date ? baIso(v) : String(v)).trim();
const xiHead = v => xiStr(v).toUpperCase().replace(/[\s_.]+/g, ' ').replace('AADHAAR', 'AADHAR').trim();

const XI_SAMPLE = ['EMP1001', 'Kabil Raj', 'Tamil Nadu', 'ABCPR1234K', '2345 6789 0124', '9876543210'];
ACT.xiTemplate = () => sqSample('Sample - document collection details', { sheet: 'Candidates', cols: XI_COLS.map((c, i) => [c, [16, 28, 20, 16, 20, 16][i]]), rows: [XI_SAMPLE], help: [['EMPLOYEE ID', 'Must be the employee ID of a candidate in this batch. Mandatory.'], ['NAME OF EMPLOYEE', 'The same name as in the batch. Mandatory.'], ['STATE', 'An Indian state or union territory, for example Tamil Nadu. Mandatory.'], ['PAN', '10 characters, for example ABCPR1234K. Mandatory.'], ['AADHAR', '12 digits. Square keeps only the last 4. Mandatory.'], ['MOBILE', '10-digit mobile number. Mandatory.'], ['Before uploading', 'Do not change the headings. The example row is ignored.']] });
ACT.xiPick = el => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';
  i.onchange = () => { const f = i.files && i.files[0]; if (f) xiRead(f, el.dataset.batch); }; i.click();
};
function xiCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
async function xiRead(file, batchId) {
  const b = BATCHES.find(x => x.id === batchId); if (!b) return;
  if (file.size > 5 * 1048576) { toast('The file is larger than 5 MB — split it into smaller files', 'warn'); return; }
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!['xlsx', 'csv'].includes(ext)) { toast(ext === 'xls' ? 'Old .xls files aren’t supported — open it in Excel and save as .xlsx' : 'Choose an Excel (.xlsx) or .csv file', 'warn'); return; }
  let grid;
  try {
    if (ext === 'csv') grid = xiCsv((await file.text()).replace(/^﻿/, ''));
    else { if (!SQ_BRIDGE.readXlsx) throw new Error('Excel reading isn’t available — reload the page'); grid = await SQ_BRIDGE.readXlsx(file); }
  } catch (e) { toast(`Couldn’t read ${esc(file.name)}: ${esc(e.message || 'not a valid Excel file')}`, 'bad'); return; }
  grid = (grid || []).filter(r => r && r.some(v => xiStr(v)));
  if (!grid.length) { toast('The file is empty', 'warn'); return; }
  const heads = grid[0].map(xiHead), extra = heads.filter(h => h && !XI_COLS.includes(h)), missing = XI_COLS.filter(c => !heads.includes(c)), dupH = heads.filter((h, i) => h && heads.indexOf(h) !== i);
  if (missing.length || extra.length || dupH.length) {
    modal('This file can’t be imported', `<div class="callout bad u-mb-3">${ic('circle-x')}<div>The first row must have exactly these columns: <b>${XI_COLS.join(', ')}</b>.</div></div>
      ${missing.length ? `<p class="small"><b>Missing:</b> ${missing.map(esc).join(', ')}</p>` : ''}${extra.length ? `<p class="small"><b>Not allowed:</b> ${extra.map(esc).join(', ')}</p>` : ''}${dupH.length ? `<p class="small"><b>Repeated:</b> ${[...new Set(dupH)].map(esc).join(', ')}</p>` : ''}`,
      { size: 'sm', foot: `${sqSampleBtn('xiTemplate', 'ghost')}<button class="btn primary" data-act="closeAll">OK</button>` });
    return;
  }
  const at = k => heads.indexOf(k), data = grid.slice(1).filter(r => !(xiStr(r[at('EMPLOYEE ID')]) === XI_SAMPLE[0] && xiStr(r[at('PAN')]) === XI_SAMPLE[3]));      // the example of the sample file
  if (!data.length) { toast('The file has the headings but no rows', 'warn'); return; }
  if (data.length > 2000) { toast('Up to 2,000 rows in one file', 'warn'); return; }
  S.xi = { file: file.name, batch: b.id, rows: xiValidate(b, data.map((r, i) => ({ line: i + 2, emp: xiStr(r[at('EMPLOYEE ID')]), name: xiStr(r[at('NAME OF EMPLOYEE')]), state: xiStr(r[at('STATE')]), pan: xiStr(r[at('PAN')]).toUpperCase().replace(/\s/g, ''), aad: xiStr(r[at('AADHAR')]).replace(/[\s-]/g, ''), mob: xiStr(r[at('MOBILE')]).replace(/[\s-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, '') }))) };
  xiPreview();
}
function xiValidate(b, rows) {
  const cnt = k => { const m = new Map(); rows.forEach(r => { const v = r[k]; if (v) m.set(v.toLowerCase(), (m.get(v.toLowerCase()) || 0) + 1); }); return m; };
  const dE = cnt('emp'), dP = cnt('pan'), dA = cnt('aad'), dM = cnt('mob');
  return rows.map(r => {
    const e = [];
    if (!r.emp) e.push('EMPLOYEE ID is empty'); else if (!/^[A-Za-z0-9][A-Za-z0-9/_.-]{0,39}$/.test(r.emp)) e.push('EMPLOYEE ID has characters that aren’t allowed');
    if (!r.name) e.push('NAME OF EMPLOYEE is empty'); else if (!/^[A-Za-z][A-Za-z .'-]{0,119}$/.test(r.name)) e.push('NAME OF EMPLOYEE can only have letters, spaces, dots, hyphens and apostrophes');
    const st = xiState(r.state); if (!r.state) e.push('STATE is empty'); else if (!st) e.push(`STATE “${r.state}” isn’t an Indian state or union territory`);
    if (!r.pan) e.push('PAN is empty'); else if (!/^[A-Z]{3}[ABCFGHLJPT][A-Z]\d{4}[A-Z]$/.test(r.pan)) e.push('PAN must look like ABCPE1234F (5 letters, 4 digits, 1 letter)');
    if (!r.aad) e.push('AADHAR is empty'); else if (!/^[2-9]\d{11}$/.test(r.aad)) e.push('AADHAR must be 12 digits and can’t start with 0 or 1'); else if (!xiVerhoeff(r.aad)) e.push('AADHAR number isn’t valid (check digit)');
    if (!r.mob) e.push('MOBILE is empty'); else if (!/^[6-9]\d{9}$/.test(r.mob)) e.push('MOBILE must be a 10-digit Indian mobile number');
    if (r.emp && dE.get(r.emp.toLowerCase()) > 1) e.push('EMPLOYEE ID repeats in this file');
    if (r.pan && dP.get(r.pan.toLowerCase()) > 1) e.push('PAN repeats in this file');
    if (r.aad && dA.get(r.aad) > 1) e.push('AADHAR repeats in this file');
    if (r.mob && dM.get(r.mob) > 1) e.push('MOBILE repeats in this file');
    /* match to a candidate of this batch */
    let c = null, how = '';
    if (!e.length || (r.emp || r.mob)) {
      c = r.emp && b.cands.find(x => String(x.empCode || '').toLowerCase() === r.emp.toLowerCase()); if (c) how = 'Employee ID';
      if (!c && r.mob) { c = b.cands.find(x => apN10(x.mobile) === r.mob); if (c) how = 'Mobile'; }
      if (!c) e.push(`No candidate in ${b.id} with this EMPLOYEE ID or MOBILE — create the candidate first`);
      else if (r.name && apNm(c.name) !== apNm(r.name) && !apNear(c.name, r.name)) e.push(`Name doesn’t match ${c.name} (${c.id})`);
    }
    if (c) {
      const others = CANDS.filter(x => x !== c && x.client === c.client);
      if (r.pan && others.some(x => String(x.pan || '').toUpperCase() === r.pan)) e.push('PAN is already used by another candidate of this customer');
      if (r.aad && others.some(x => x.aadLast4 && x.aadHash && x.aadHash === xiHash(r.aad))) e.push('AADHAR is already used by another candidate of this customer');
      if (r.mob && b.cands.some(x => x !== c && apN10(x.mobile) === r.mob)) e.push(`MOBILE is already used by another candidate in ${b.id}`);
      if (r.emp && b.cands.some(x => x !== c && String(x.empCode || '').toLowerCase() === r.emp.toLowerCase())) e.push(`EMPLOYEE ID belongs to another candidate in ${b.id}`);
    }
    const same = c && !e.length && String(c.empCode || '') === r.emp && String(c.pan || '') === r.pan && c.aadHash === xiHash(r.aad) && apN10(c.mobile) === r.mob && (c.address || {}).state === st;
    return { ...r, st, c, how, errors: e, status: e.length ? 'error' : same ? 'same' : 'ok' };
  });
}
/* a one-way fingerprint of the Aadhaar number, to spot duplicates without keeping the number */
function xiHash(a) { let h1 = 0x811c9dc5, h2 = 0; for (const ch of `sq-aad:${a}`) { h1 = Math.imul(h1 ^ ch.charCodeAt(0), 16777619) >>> 0; h2 = (h2 * 31 + ch.charCodeAt(0)) >>> 0; } return `${h1.toString(36)}${h2.toString(36)}`; }
function xiPreview() {
  const X = S.xi, ok = X.rows.filter(r => r.status === 'ok'), bad = X.rows.filter(r => r.status === 'error'), same = X.rows.filter(r => r.status === 'same');
  modal('Excel upload · check before importing', `
    <div class="ap-sum u-mb-3" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><small>Ready to import</small><b style="color:var(--ok)">${ok.length}</b></div><div><small>With errors (skipped)</small><b style="color:${bad.length ? 'var(--bad)' : 'inherit'}">${bad.length}</b></div><div><small>Already up to date</small><b>${same.length}</b></div></div>
    <p class="faint small u-mb-10px">${esc(X.file)} · ${X.rows.length} row${X.rows.length === 1 ? '' : 's'} · matched to candidates of ${X.batch} by Employee ID, else mobile. Aadhaar is stored masked (last 4 digits only).</p>
    <div class="tbl-wrap" style="max-height:52vh;overflow:auto" data-tc="off"><table class="t xi-t"><thead><tr><th>Row</th><th>Employee ID</th><th>Name</th><th>State</th><th>PAN</th><th>Aadhaar</th><th>Mobile</th><th>Result</th></tr></thead><tbody>
    ${X.rows.map(r => `<tr class="${r.status === 'error' ? 'xi-bad' : ''}"><td class="faint small">${r.line}</td><td class="mono small">${esc(r.emp || '—')}</td><td class="small">${esc(r.name || '—')}</td><td class="small">${esc(r.st || r.state || '—')}</td><td class="mono small">${esc(r.pan || '—')}</td><td class="mono small">${r.aad ? esc(xiMaskA(r.aad)) : '—'}</td><td class="mono small">${esc(r.mob || '—')}</td>
      <td class="small">${r.status === 'error' ? `<ul class="xi-err">${r.errors.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : r.status === 'same' ? tchip('No change', '') : `${tchip('Update', 'ok')} <span class="faint">${esc(r.c.name)} · ${r.c.id} · by ${esc(r.how)}</span>`}</td></tr>`).join('')}
    </tbody></table></div>`,
    { size: 'lg', sub: 'Only rows without errors are imported', foot: `<button class="btn" data-act="closeAll">Cancel</button>${bad.length ? btn('Download errors', { c: 'ghost', ic: 'download', act: 'xiErrCsv' }) : ''}${btn(ok.length ? `Import ${ok.length} row${ok.length === 1 ? '' : 's'}` : 'Nothing to import', { c: 'primary', ic: 'check', act: 'xiImport', dis: !ok.length })}` });
}
ACT.xiErrCsv = () => {
  const X = S.xi, q = v => `"${String(v || '').replace(/"/g, '""')}"`;
  const csv = [[...XI_COLS, 'ERRORS'].join(','), ...X.rows.filter(r => r.status === 'error').map(r => [r.emp, r.name, r.state, r.pan, r.aad ? xiMaskA(r.aad) : '', r.mob, r.errors.join('; ')].map(q).join(','))].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = `${X.file.replace(/\.[^.]+$/, '')} - errors.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
};
ACT.xiImport = () => {
  const X = S.xi; if (!X) return;
  const b = BATCHES.find(x => x.id === X.batch), fresh = xiValidate(b, X.rows.map(({ line, emp, name, state, pan, aad, mob }) => ({ line, emp, name, state, pan, aad, mob })));   // re-check: data may have changed
  const ok = fresh.filter(r => r.status === 'ok'); if (!ok.length) { toast('Nothing to import', 'warn'); return; }
  const at = new Date().toISOString(), by = baMe();
  ok.forEach(r => {
    const c = r.c;
    c.empCode = r.emp; if (!c.ref) c.ref = r.emp; c.pan = r.pan; c.aad = xiMaskA(r.aad); c.aadLast4 = r.aad.slice(-4); c.aadHash = xiHash(r.aad); c.mobile = r.mob;
    c.address = { ...(c.address || {}), state: r.st }; c.state = r.st;
    c.xlsImport = { at, by, file: X.file, line: r.line };
  });
  baAudit('collection.excel_import', `${X.batch} · ${X.file} · ${ok.length} updated · ${fresh.length - ok.length} skipped`);
  baSave(); closeAll(true); S.xi = null; rerender();
  const skipped = fresh.filter(r => r.status === 'error').length;
  toast(`${ok.length} candidate${ok.length === 1 ? '' : 's'} updated from ${esc(X.file)}${skipped ? ` · ${skipped} row${skipped === 1 ? '' : 's'} with errors skipped` : ''}`, skipped ? 'warn' : 'ok');
};
