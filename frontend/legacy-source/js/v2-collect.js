/* Document collection (December 2026)
     (Cases received WITH documents never come here: CRT shares them and they wait in Team Candidates → Ready for batch.)
     CRT          Document Collection → New collection list: customer, batch name, the candidate list from Excel → the Data Entry Team Leader
     Team Lead    assigns to one or several people; the dialog shows what each of them has open. A data entry batch is allocated
                  automatically to the lowest pending workload, unless the Team Lead chooses the people
     Executive    Document Collection → the assigned candidates and the exact step of each: call → send the link → wait → check and submit
     Everyone     My Candidates: what each case is assigned for (Document collection or Data entry)
   The earlier page (customer → batch → candidates) is the tab “Batches”. The daily reminder to the candidate is sent by the server (backend/src/followups.js). */

/* ---------- step of a candidate, status of the upload link, workload ---------- */
const WF_CSTEP = [['call', 'Call the candidate'], ['link', 'Send the upload link'], ['wait', 'Wait for the documents'], ['submit', 'Check and submit']];
/* the mandatory documents are in → submit; files that wait to be sorted count as well */
const wfStepNo = r => (r.docsDoneAt || !r.docs || (r.link && r.link.submittedAt) ? 3 : r.link && r.link.sentAt ? 2 : r.contacts ? 1 : 0);
const wfStep = r => (r.stage !== 'docs' ? [r.stage === 'entry' ? 'Fill and submit' : WF_ST[r.stage][0], ''] : r.hold ? ['On hold', 'bad'] : [WF_CSTEP[wfStepNo(r)][1], ['warn', 'warn', 'info', 'ok'][wfStepNo(r)]]);
const wfTrackOf = l => (!l ? ['Not sent', ''] : l.status === 'Sent' ? ['Sent, not opened yet', 'info'] : l.status === 'Opened' ? ['Opened, nothing uploaded', 'warn'] : [l.status, DCL_TONE[l.status] || '']);
const wfAt = d => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '');
const wfTrack = r => { const l = r.link; if (r.stage !== 'docs') return '<span class="faint small">—</span>'; const t = wfTrackOf(l); return `${l ? tchip(t[0], t[1]) : '<span class="faint small">Not sent</span>'}${l && l.sentAt ? `<div class="faint tiny">${l.remindError ? '<span style="color:var(--bad)">Reminder not sent</span>' : l.reminders ? `${wfPl(l.reminders, 'reminder')}, last ${wfAt(l.remindedAt)}` : `sent ${wfAt(l.sentAt)}`}</div>` : ''}`; };
const WL = [['entry', 'Pending entries', 'data entry'], ['docs', 'Document collections', 'to collect'], ['misc', 'Miscellaneous checks', 'miscellaneous'], ['criminal', 'Criminal / ID checks', 'criminal / ID'], ['zip', 'ZIP files', 'ZIP files'], ['employment', 'Employment', 'employment'], ['education', 'Education', 'education'], ['address', 'Address', 'address']];
const wfLoadSum = l => WL.reduce((t, [k]) => t + ((l || {})[k] || 0), 0);
const wfLoadText = l => WL.filter(([k]) => (l || {})[k]).map(([k, , s]) => `${l[k]} ${s}`).join(', ') || 'nothing open';
/* people to choose from, with what each has open. o: { cur, multi, cols } */
const wlTable = (P, o = {}) => { const cols = WL.filter(([k]) => (o.cols || ['entry', 'docs', 'misc', 'criminal']).includes(k) || P.some(p => (p.load || {})[k]));
  return `<div class="tbl-wrap wl-wrap"><table class="t wlt" data-tc="off"><thead><tr><th class="cb"></th><th>Team member</th>${cols.map(([, l]) => `<th class="num">${l}</th>`).join('')}<th class="num">Total open</th></tr></thead><tbody>${P.map(p => `<tr class="${p.id === o.cur ? 'off' : ''}"><td class="cb"><input type="${o.multi ? 'checkbox' : 'radio'}" name="wlTo" value="${p.id}" id="wl${p.id}" ${p.id === o.cur ? 'disabled data-cur="1"' : ''}></td><td><label for="wl${p.id}">${av(p.name, 'sm')}<span><b>${esc(p.name)}</b><small>${esc(p.id === o.cur ? 'has it now' : [p.away ? 'On leave' : '', p.other ? `${p.team} team` : '', p.team && !p.other ? p.team : p.role].filter(Boolean)[0] || '')}</small></span></label></td>${cols.map(([k]) => `<td class="num ${(p.load || {})[k] ? '' : 'z'}">${(p.load || {})[k] || 0}</td>`).join('')}<td class="num"><b>${wfLoadSum(p.load)}</b></td></tr>`).join('')}</tbody></table></div>`; };
const wlPicked = () => $$('input[name="wlTo"]:checked').map(x => +x.value);
/* who gets how many: each case to the person with the least open work, as the server does it (backend/src/allocation.js) */
const wlPlan = (R, P) => { const open = new Map(P.map(p => [p.id, wfLoadSum(p.load)])), got = new Map(); if (!P.length) return got;
  R.forEach(r => { const L = P.length > 1 ? P.filter(p => p.id !== r.assignedTo) : P, to = L.reduce((a, p) => (open.get(p.id) < open.get(a.id) ? p : a)); if (to.id === r.assignedTo) return; open.set(to.id, open.get(to.id) + 1); if (open.has(r.assignedTo)) open.set(r.assignedTo, open.get(r.assignedTo) - 1); got.set(to.id, (got.get(to.id) || 0) + 1); }); return got; };
const wlSay = (R, P) => { const el = $('#wlSay'); if (!el) return; const auto = ($('#wlAuto') || {}).checked, ids = wlPicked(), L = auto ? P.filter(p => p.auto) : P.filter(p => ids.includes(p.id)), got = wlPlan(R, L), T = [...got].map(([id, n]) => `${esc((P.find(p => p.id === id) || {}).name)} <b>${n}</b>`).join(', ');
  const box = $('#wlPeople'); if (box) { box.classList.toggle('auto', !!auto); $$('input', box).forEach(x => { x.disabled = !!auto || x.dataset.cur === '1'; if (auto) x.checked = false; }); }
  el.innerHTML = auto ? (L.length ? `Lowest pending workload first: ${T}.` : 'Nobody in the Data Entry team is available. Switch this off and choose a person.') : ids.length > 1 ? `Balanced by pending workload: ${T}.` : ''; };

async function wfAssignDlg(ids, done) {
  let P; try { P = await wfPeople(); } catch (e) { return wfErr(e); }
  const rows = [...(WF.lists.tl && WF.lists.tl.rows || []), ...(WF.open && WF.open.cand ? [WF.open.cand] : [])], R = ids.map(i => rows.find(r => r.id === i) || { id: i, name: i }), cur = ids.length === 1 ? R[0].assignedTo : null, again = R.some(r => ['docs', 'entry'].includes(r.stage)), entry = R.some(r => r.stage === 'collected');
  if (!P.members.length) { toast('Nobody has the permission “Collect documents and complete data entry”. Give a role this permission first.', 'warn'); return; }
  const ready = R.filter(r => r.stage === 'collected'), first = ready[0] || R[0]; if (new Set(ready.map(r => r.client)).size > 1) { toast('Cases for data entry are assigned one client at a time. Filter the list by client and select again.', 'warn'); return; }
  const goal = R.every(r => ['collected', 'entry'].includes(r.stage)) ? 'data entry' : R.every(r => ['tl', 'docs'].includes(r.stage)) ? 'document collection' : 'their next step', names = R.map(r => r.name);
  modal(again ? 'Reassign' : `Assign for ${goal}`, `<p class="small u-mb-3">${names.slice(0, 6).map(n => `<b>${esc(n)}</b>`).join(', ')}${names.length > 6 ? ` and ${names.length - 6} more` : ''}${R[0].clientName ? ` · ${esc([...new Set(R.map(r => r.clientName))].join(', '))}` : ''}</p>
    <div class="wl-auto">${sw('Give it to the person with the least open work', !again, 'wlAuto')}<p class="small faint u-mt-6px" id="wlSay"></p></div>
    <details class="wa-more" id="wlMore" ${again ? 'open' : ''}><summary>Choose the person myself</summary><div id="wlPeople">${wlTable(P.members, { cur, multi: ids.length > 1 })}</div></details>
    ${entry ? `<div class="u-mt-3">${field('Batch name', inp({ id: 'wfBatch', v: `${first.clientName || first.client} data entry ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}` }))}</div>` : ''}
    ${again ? `<div class="u-mt-3">${field('Reason', inp({ id: 'wfNote' }))}</div>` : ''}<p class="small" id="wfDErr" role="alert" style="color:var(--bad)"></p>`,
    { size: 'lg', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn(again ? 'Reassign' : `Assign ${wfPl(ids.length, 'candidate')}`, { c: 'primary', ic: 'user-check', act: 'wfAssignGo' })}` });
  $('#wlMore').addEventListener('toggle', e => { if (e.target.open && $('#wlAuto').checked) { $('#wlAuto').checked = false; wlSay(R, P.members); } });
  $$('input[name="wlTo"], #wlAuto').forEach(x => x.addEventListener('change', () => wlSay(R, P.members))); wlSay(R, P.members);
  ACT.wfAssignGo = async b => {
    const auto = $('#wlAuto').checked, to = wlPicked(); if (!auto && !to.length) { $('#wfDErr').textContent = 'Choose a team member.'; return; }
    b.disabled = true;
    try {
      await wfFlush();
      const r = await wfApi('/assign', 'POST', { auto, to, batch: ($('#wfBatch') || {}).value || '', note: ($('#wfNote') || {}).value || '', items: ids.map(id => { const c = CANDS.find(x => x.id === id), cl = c ? c.client : (rows.find(x => x.id === id) || {}).client, ck = wfChecks(cl); return { id, checks: ck, req: wfReq(ck) }; }) });
      closeAll(true); if (done) done(); toast(`${wfPl(ids.length, 'candidate')} assigned to ${esc(r.to)}`); WF.lists = {}; WF.people = null; if (S.wfOpen) wfOpenLoad(); wfPoll(); rerender();
    } catch (e) { b.disabled = false; $('#wfDErr').textContent = e.message; }
  };
}

/* ================================================================ My Candidates ================================================================ */
VIEWS['wf-mine'] = wfView(() => {
  if (!WF.sum && !WF.sumAsked) { WF.sumAsked = 1; wfPoll(); }
  const L = wfList('mine'); if (!L.rows || L.err) return `${wfHead('My Candidates')}${wfWait(L)}`;
  const mine = SQ_BRIDGE.user.id, open = L.rows.filter(r => r.assignedTo === mine && ['docs', 'entry'].includes(r.stage)), entry = open.filter(r => r.stage === 'entry'), docs = open.filter(r => r.stage === 'docs'), rest = L.rows.filter(r => !open.includes(r));
  const [t, bar] = wfTabs('wfmine', [...(docs.length && !entry.length ? [['docs', 'Document collection', docs.length], ['entry', 'Data entry', null]] : [['entry', 'Data entry', entry.length || null], ['docs', 'Document collection', docs.length || null]]), ['done', 'Submitted', rest.length || null]].reduce((A, x, i, all) => { const z = (WF.sum || {}).myZips || 0, zt = ['zips', 'ZIP files', z || null]; if (!i && z && !open.length) A.push(zt); A.push(x); if (i === all.length - 2 && (open.length || !z) && (z || S.tab.wfmine === 'zips')) A.push(zt); return A; }, []));
  if (t === 'zips') return S.czOpen ? czPage(S.czOpen, 'mine') : `${wfHead('My Candidates', btn('Refresh', { ic: 'refresh-cw', act: 'czReload' }))}<div class="wf-bar">${bar}</div>${czList('mine')}`;
  const bs = [...new Set(entry.map(r => r.entryTask || r.task || r.batch || 'Without a batch'))].map(n => [n, entry.filter(r => (r.entryTask || r.task || r.batch || 'Without a batch') === n)]), on = bs.find(b => b[0] === S.wfBatch) ? S.wfBatch : '';
  const strip = t === 'entry' && bs.length > 1 ? `<div class="wf-batches" role="group" aria-label="Batches">${bs.map(([n, R]) => `<button type="button" class="${on === n ? 'on' : ''}" aria-pressed="${on === n}" data-act="wfBatch" data-v="${esc(n)}">${ic('layers', 'sm')}<span><b>${esc(n)}</b><small>${esc(R[0].clientName || '')}, ${wfPl(R.length, 'candidate')}</small></span></button>`).join('')}</div>` : '';
  const rows = t === 'entry' ? entry.filter(r => !on || (r.entryTask || r.task || r.batch || 'Without a batch') === on) : t === 'docs' ? docs : rest;
  return `${wfHead('My Candidates', btn('Refresh', { ic: 'refresh-cw', act: 'wfReload' }))}<div class="wf-bar">${bar}</div>${strip}${rows.length ? wfTable(`wfMine-${t}`, rows, t === 'entry' ? ['name', 'client', 'deSt', 'docs', 'due'] : t === 'docs' ? ['name', 'client', 'contact', 'step', 'track', 'docs', 'due'] : ['name', 'client', 'stage', 'upd'], t === 'done' ? { sort: 'updatedAt', dir: -1 } : { sort: 'dueAt', dir: 1 })
    : card('', empty({ entry: 'No data entry assigned', docs: 'No document collection assigned', done: 'Nothing submitted yet' }[t], { entry: 'When the Team Lead assigns you a data entry batch, its candidates are listed here.', docs: 'When the Team Lead assigns you candidates for document collection, they are listed here.', done: 'Candidates you have submitted are listed here with their current stage.' }[t], 'folder-kanban'))}`;
});
ACT.wfBatch = el => { S.wfBatch = S.wfBatch === el.dataset.v ? '' : el.dataset.v; rerender(); };

/* ================================================================ Document Collection ================================================================ */
NAV_DESC.collection = 'Cases received without documents: the lists CRT created, and the documents of each candidate.';
{
  const batches = VIEWS.collection, open = ACT.dcOpen;
  ACT.dcOpen = (el, e) => { S.wfOpen = null; WF.open = null; S.tab.wfcol = 'batch'; return open(el, e); };
  VIEWS.collection = () => {
    if (S.dcOpen && S.tab.wfcol === 'batch' && !S.wfOpen || !wfLive()) return batches();
    if (S.wfOpen) return wfCandPage();
    if (WCL) return wclPage();
    const crt = wfCan('mail'), work = wfCan('collect'), items = [], M = work ? wfList('mine') : null, C = crt ? wfList('crt') : null, me = SQ_BRIDGE.user.id;
    const mine = M && M.rows ? M.rows.filter(r => r.stage === 'docs' && r.assignedTo === me) : [], lists = C && C.rows ? C.rows.filter(r => r.task) : [];
    if (work) items.push(['mine', 'Assigned to me', mine.length || null]); if (crt) items.push(['lists', 'Collection lists', new Set(lists.map(r => r.task)).size || null]); items.push(['batch', 'Batches']);
    const [t, bar] = wfTabs('wfcol', items), acts = `${crt ? btn('New collection list', { c: 'primary', ic: 'plus', act: 'wclNew' }) : ''}`;
    if (t === 'batch') { const x = document.createElement('template'); x.innerHTML = batches(); const h = x.content.querySelector('.fx-head'); if (h) { h.insertAdjacentHTML('afterend', `<div class="wf-bar">${bar}</div>`); return x.innerHTML; } return bar + x.innerHTML; }
    const L = t === 'mine' ? M : C; if (!L.rows || L.err) return `${wfHead('Document Collection', acts)}<div class="wf-bar">${bar}</div>${wfWait(L)}`;
    return `${wfHead('Document Collection', acts || btn('Refresh', { ic: 'refresh-cw', act: 'wfReload' }))}<div class="wf-bar">${bar}</div>${t === 'mine' ? wcMine(mine) : wcLists(lists)}`;
  };
}
/* the executive's work list: which candidate, and which step */
function wcMine(R) {
  if (!R.length) return card('', empty('No candidates to collect from', 'When the Team Lead assigns candidates to you for document collection, they are listed here with the next step for each.', 'folder-kanban'));
  const n = i => R.filter(r => !r.hold && wfStepNo(r) === i).length, on = S.wcStep == null ? -1 : S.wcStep, rows = R.filter(r => on < 0 || (!r.hold && wfStepNo(r) === on));
  return `<div class="wc-steps" role="group" aria-label="Steps">${WF_CSTEP.map(([, l], i) => `<button type="button" class="${on === i ? 'on' : ''}" aria-pressed="${on === i}" data-act="wcStep" data-v="${i}"><b>${n(i)}</b><span>${i + 1}. ${l}</span></button>`).join('')}</div>
   ${rows.length ? wfTable('wcMineT', rows, [{ ...WFC.name, r: r => `<b>${esc(r.name)}</b><div class="faint tiny">${r.id}</div>` }, 'client', { k: 'mobile', l: 'Contact number', r: r => (r.mobile ? `<a href="tel:+91${esc(r.mobile)}" class="nowrap">${esc(r.mobile)}</a>` : '<span class="faint small">Missing</span>') }, { k: 'email', l: 'Email ID', r: r => `<span class="small">${esc(r.email || '—')}</span>${r.emailOkAt ? `<div class="tiny" style="color:var(--ok)">Confirmed</div>` : ''}` }, { k: 'empCode', l: 'Employee code', r: r => esc(r.empCode || '—') }, 'step', 'track', 'docs', 'due'], { sort: null })
    : card('', empty('Nobody at this step', 'Choose another step, or select this one again to see all candidates.', 'circle-check'))}`;
}
ACT.wcStep = el => { const v = +el.dataset.v; S.wcStep = S.wcStep === v ? null : v; rerender(); };
/* CRT: every case list and how far it is */
const wcLists = R => { if (!R.length) return card('', empty('No collection lists yet', 'When a client sends candidates without documents, upload the list here. It goes to the Data Entry Team Lead, who allocates document collection.', 'file-spreadsheet', btn('New collection list', { c: 'primary', ic: 'plus', act: 'wclNew' })));
  const G = [...new Set(R.map(r => `${r.task}|${r.client}`))].map(k => { const L = R.filter(r => `${r.task}|${r.client}` === k), n = s => L.filter(r => s.includes(r.stage)).length; return { id: k, name: L[0].task, client: L[0].clientName, all: L.length, at: L.map(r => r.createdAt).sort()[0], wait: n(['tl']), docs: n(['docs', 'collected']), entry: n(['entry']), ver: n(['verify', 'qc']), done: n(['done']) }; });
  return `${table('wcListT', { key: 'id', rows: G, sort: 'at', dir: -1, filters: [{ k: 'client', l: 'Client', opts: [...new Set(G.map(g => g.client))].sort() }], cols: [{ k: 'name', l: 'Batch', r: g => `<b>${esc(g.name)}</b><div class="faint tiny">${esc(g.client)}</div>` }, { k: 'all', l: 'Candidates', cls: 'num' }, { k: 'wait', l: 'With Team Lead', cls: 'num' }, { k: 'docs', l: 'Documents', cls: 'num' }, { k: 'entry', l: 'Data entry', cls: 'num' }, { k: 'ver', l: 'Verification and QC', cls: 'num' }, { k: 'done', l: 'Completed', cls: 'num' }, { k: 'at', l: 'Uploaded', r: g => `<span class="small nowrap">${wfWhen(g.at)}</span>` }] })}`; };

/* ---------- new case list ---------- */
let WCL = null;
const WCL_H = { name: /^(candidate |employee |full |first )?name( of (the )?(candidate|employee))?$|^candidate$/, last: /^(last|sur) ?name$/, emp: /^(client )?(employee|emp)( ?(code|id|no|number))$/, email: /^(candidate )?(e ?mail|mail)( ?(id|address))?$/, contact: /^(candidate )?(contact|mobile|phone|cell)( ?(number|no|num))?$/ };
const wclHead = v => xiStr(v).toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const wclTel = v => { const d = xiStr(v).replace(/\.0$/, '').replace(/\D/g, ''); return d.length > 10 ? d.replace(/^(0?91|0)(?=\d{10}$)/, '') : d; };
const wclNew = () => ({ client: '', via: 'Email', name: '', note: '', file: '', rows: [], err: '', server: {}, warns: {} });
ACT.wclNew = () => { if (!baClients().length) { toast('Add a customer in User Management → Client Master first', 'warn'); return; } WCL = wclNew(); rerender(); scrollTo(0, 0); };
ACT.wclClose = () => { const end = () => { WCL = null; rerender(); scrollTo(0, 0); }; if (WCL.rows.length) cstConfirm('Discard this list?', 'The uploaded rows are not saved yet.', 'Discard', end); else end(); };
const wclErr = (r, i) => { const e = {}, seen = k => WCL.rows.findIndex(x => x[k] && String(x[k]).toLowerCase() === String(r[k]).toLowerCase());
  if (!r.name) e.name = 'Name is missing'; else if (!/^[A-Za-z][A-Za-z .'’-]*$/.test(r.name)) e.name = 'Only letters, spaces, dots and hyphens';
  if (!r.email) e.email = 'Email ID is missing'; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) e.email = 'Not a valid email ID'; else if (seen('email') < i) e.email = `Same as row ${seen('email') + 1}`;
  if (!r.contact) e.contact = 'Contact number is missing'; else if (!/^[6-9]\d{9}$/.test(r.contact)) e.contact = 'Must be a 10-digit mobile number'; else if (seen('contact') < i) e.contact = `Same as row ${seen('contact') + 1}`;
  const s = WCL.server[i]; if (s) { if (s.first || s.last) e.name ||= s.first || s.last; if (s.email) e.email ||= s.email; if (s.contact) e.contact ||= s.contact; if (s.emp) e.emp = s.emp; } return e; };
function wclPage() {
  const W = WCL, ck = W.client ? wfChecks(W.client) : [], E = W.rows.map(wclErr), bad = E.filter(e => Object.keys(e).length).length;
  const cell = (r, i, k, t) => `<td data-l="${{ name: 'Name', emp: 'Employee code', email: 'Email ID', contact: 'Contact number' }[k]}" class="${E[i][k] ? 'bad' : ''}"><input class="input" data-wcl="${k}" data-i="${i}" type="${t}" value="${esc(r[k])}" autocomplete="off" aria-label="${k} of row ${i + 1}" ${E[i][k] ? 'aria-invalid="true"' : ''}>${E[i][k] ? `<small>${esc(E[i][k])}</small>` : ''}</td>`;
  return `${head('New document collection list', '', btn('Back', { ic: 'arrow-left', act: 'wclClose' })).replace(/<h1>[\s\S]*?<\/h1>[\s\S]*?<\/div>/, '<h1>New document collection list</h1><p>For candidates a client sent without documents. When name, email ID and contact number are complete, the list goes to the Data Entry Team Lead.</p></div>')}
  ${card('Customer and batch', `<div class="form-grid">${field('Customer', sel(baClients().map(c => [c.code, c.name]), { v: W.client, ph: 'Choose the customer', attr: 'data-change="wclClient" id="wclClient"' }), { req: true })}${field('Batch name', `<input class="input" id="wclName" data-wcl="batch" value="${esc(W.name)}" maxlength="160" placeholder="e.g. December joiners">`, { req: true })}${field('Received through', sel(WF_VIA, { v: W.via, attr: 'data-change="wclVia"' }), { req: true })}${field('Note for the Team Leader', `<input class="input" data-wcl="note" value="${esc(W.note)}" maxlength="500">`, { full: true })}</div>
    ${W.client ? (ck.length ? `<p class="small faint u-mt-14px">Checks of this customer: ${ck.map(k => esc(k.label.replace(/ check$/, ''))).join(', ')}</p>` : `<div class="callout warn u-mt-14px">${ic('triangle-alert')}<div>This customer has no checks set up. Add them in User Management → Client Master → Assigned checks first, so it is clear which documents to collect.</div></div>`) : ''}`)}
  <div class="u-mt-gap">${card(W.rows.length ? `Candidates in ${esc(W.file || 'the list')}` : 'Candidate list', W.rows.length ? `<div class="tbl-wrap"><table class="t stack-sm wcl-t" data-tc="off"><thead><tr><th style="width:48px">No.</th><th>Name</th><th>Employee code (optional)</th><th>Email ID</th><th>Contact number</th><th></th></tr></thead><tbody>${W.rows.map((r, i) => `<tr><td class="faint small" data-l="">${i + 1}</td>${cell(r, i, 'name', 'text')}${cell(r, i, 'emp', 'text')}${cell(r, i, 'email', 'email')}${cell(r, i, 'contact', 'tel')}<td data-l=""><button class="btn xs ghost icon" data-act="wclDel" data-i="${i}" title="Remove this row" aria-label="Remove row ${i + 1}">${ic('trash-2', 'sm')}</button></td></tr>${W.warns[i] ? `<tr><td></td><td colspan="5"><div class="callout warn">${ic('copy')}<div class="grow"><b>This person may already exist:</b> ${W.warns[i].map(d => `${esc(d.name)} (${esc(d.id)}, ${esc((clientBy(d.client) || {}).name || d.client)}): ${esc(d.why)}`).join('; ')}<div class="u-mt-6px">${field('Reason to add anyway', `<input class="input" data-wcl="why" data-i="${i}" value="${esc(r.why || '')}" maxlength="500">`, { req: true })}</div></div></div></td></tr>` : ''}`).join('')}</tbody></table></div>`
    : `<div class="card-b"><label class="wcl-drop" id="wclDrop"><input type="file" id="wclFile" accept=".xlsx,.csv" data-change="wclFile" class="sr-only">${ic('file-spreadsheet', 'lg')}<b>Choose the Excel file, or drop it here</b><span>Columns: Name, Employee code (optional), Email ID, Contact number. Excel (.xlsx) or CSV, up to 300 candidates.</span></label></div>`,
    { raw: true, sub: W.rows.length ? (bad ? `${wfPl(bad, 'row')} to correct. You can type in the table.` : `${wfPl(W.rows.length, 'candidate')}, all details available`) : '', act: `${sqSampleBtn('wclTemplate')}${W.rows.length ? `${btn('Add row', { c: 'sm', ic: 'plus', act: 'wclAdd' })}<label class="btn sm">${ic('upload', 'sm')}Other file<input type="file" accept=".xlsx,.csv" data-change="wclFile" hidden></label>` : btn('Enter by hand', { c: 'sm', ic: 'plus', act: 'wclAdd' })}` })}</div>
  <div class="wcl-foot"><p class="small" role="alert" id="wclErr">${esc(W.err)}</p>${btn('Send to the Team Leader', { c: 'primary', ic: 'send', act: 'wclSend', dis: !W.rows.length || !ck.length })}</div>`;
}
document.addEventListener('input', e => { const x = e.target.closest && e.target.closest('[data-wcl]'); if (!x || !WCL) return; const k = x.dataset.wcl, i = +x.dataset.i; if (k === 'batch') WCL.name = x.value; else if (k === 'note') WCL.note = x.value; else { WCL.rows[i][k] = x.value; if (k !== 'why' && WCL.server[i]) delete WCL.server[i]; } });
/* a corrected cell is checked when the person leaves it, without repainting the row they are typing in */
document.addEventListener('focusout', e => { const x = e.target.closest && e.target.closest('.wcl-t [data-wcl]'); if (!x || !WCL || x.dataset.wcl === 'why') return; const i = +x.dataset.i, k = x.dataset.wcl, r = WCL.rows[i]; if (!r) return; r[k] = k === 'contact' ? wclTel(r[k]) : String(r[k]).trim(); x.value = r[k]; const m = wclErr(r, i)[k], td = x.closest('td'); td.classList.toggle('bad', !!m); td.querySelector('small')?.remove(); if (m) td.insertAdjacentHTML('beforeend', `<small>${esc(m)}</small>`); });
ACT.wclVia = el => { WCL.via = el.value; };
ACT.wclClient = el => { WCL.client = el.value; WCL.server = {}; WCL.warns = {}; rerender(); };
ACT.wclAdd = () => { WCL.rows.push({ name: '', emp: '', email: '', contact: '' }); rerender(); const L = $$('.wcl-t [data-wcl="name"]'); if (L.length) L[L.length - 1].focus(); };
ACT.wclDel = el => { WCL.rows.splice(+el.dataset.i, 1); WCL.server = {}; WCL.warns = {}; rerender(); };
ACT.wclTemplate = () => sqSample('Sample - document collection list', { sheet: 'Candidates', cols: [['Name', 28], ['Employee Code', 18], ['Email ID', 32], ['Contact Number', 18]], rows: [['Kabil Raj', 'EMP1001', 'kabil.raj@example.com', '9876543210'], ['Anitha S', '', 'anitha.s@example.com', '9123456780']], help: [['Name', 'Full name of the candidate. Mandatory.'], ['Employee Code', 'The client’s code. Can be empty.'], ['Email ID', 'The upload link goes to this address. Mandatory.'], ['Contact Number', '10-digit mobile number. Mandatory.'], ['Before uploading', 'One row per candidate, up to 300. Type over the example rows. Example rows that you leave unchanged are ignored.']] });
ACT.wclFile = async el => { const f = el.files && el.files[0]; el.value = ''; if (f) await wclRead(f); };
document.addEventListener('dragover', e => { const d = e.target.closest && e.target.closest('#wclDrop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', e => { const d = e.target.closest && e.target.closest('#wclDrop'); if (d) d.classList.remove('over'); });
document.addEventListener('drop', e => { const d = e.target.closest && e.target.closest('#wclDrop'); if (d) { e.preventDefault(); if (e.dataTransfer.files[0]) wclRead(e.dataTransfer.files[0]); } });
async function wclRead(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase(); let grid;
  if (!['xlsx', 'csv'].includes(ext)) { toast(ext === 'xls' ? 'Old .xls files can’t be read. Open it in Excel and save as .xlsx' : 'Choose an Excel (.xlsx) or CSV file', 'warn'); return; }
  if (file.size > 5 * 1048576) { toast('The file is larger than 5 MB', 'warn'); return; }
  try { grid = ext === 'csv' ? xiCsv((await file.text()).replace(/^\ufeff/, '')) : await SQ_BRIDGE.readXlsx(file); } catch (e) { toast(`${esc(file.name)} could not be read: ${esc(e.message || '')}`, 'bad'); return; }
  grid = (grid || []).filter(r => r && r.some(v => xiStr(v)));
  /* customers send their own lists: the headings may be further down and in any order */
  const at = grid.slice(0, 15).findIndex(r => { const h = r.map(wclHead); return h.some(x => WCL_H.name.test(x)) && (h.some(x => WCL_H.email.test(x)) || h.some(x => WCL_H.contact.test(x))); });
  if (at < 0) { modal('The columns were not found', `<p>The list needs a heading row with <b>Name</b>, <b>Email ID</b> and <b>Contact number</b>. <b>Employee code</b> is optional. Rename the headings in ${esc(file.name)}, or copy the rows into the template.</p>`, { size: 'sm', foot: `${sqSampleBtn('wclTemplate', '')}<button class="btn primary" data-act="closeAll">Close</button>` }); return; }
  const H = grid[at].map(wclHead), col = Object.fromEntries(Object.entries(WCL_H).map(([k, re]) => [k, H.findIndex(h => re.test(h))])), get = (r, k) => (col[k] < 0 ? '' : xiStr(r[col[k]]));
  const rows = grid.slice(at + 1).map(r => ({ name: `${get(r, 'name')} ${get(r, 'last')}`.replace(/\s+/g, ' ').trim(), emp: get(r, 'emp').replace(/\.0$/, ''), email: get(r, 'email').toLowerCase(), contact: wclTel(col.contact < 0 ? '' : r[col.contact]) })).filter(r => (r.name || r.email || r.contact) && !sqIsExample(r.name, r.email, r.contact));
  if (!rows.length) { sqOnlyExamples(file.name); return; } if (rows.length > 300) { toast(`The file has ${rows.length} candidates. Upload at most 300 at a time.`, 'warn'); return; }
  Object.assign(WCL, { rows, file: file.name, server: {}, warns: {}, err: '' }); if (!WCL.name) WCL.name = file.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 160); rerender();
}
ACT.wclSend = async el => {
  const W = WCL; W.err = !W.client ? 'Choose the customer.' : !W.name.trim() ? 'Enter a name for the batch.' : W.rows.some((r, i) => Object.keys(wclErr(r, i)).length) ? 'Correct the marked rows first.' : Object.keys(W.warns).some(i => String(W.rows[i].why || '').trim().length < 5) ? 'Give a reason for each person who may already exist, or remove the row.' : '';
  if (W.err) { rerender(); return; } el.disabled = true;
  try {
    await wfFlush(); const ck = wfChecks(W.client);
    const r = await wfApi('/tasks', 'POST', { client: W.client, channel: W.via, name: W.name, note: W.note, fileName: W.file, checks: ck, req: wfReq(ck), rows: W.rows.map(x => { const [first, ...rest] = x.name.trim().split(/\s+/); return { fields: { first, last: rest.join(' '), emp: x.emp, email: x.email, contact: x.contact }, dupReason: x.why || '' }; }) });
    SQ_BRIDGE.merge('CANDS', r.records); WCL = null; WF.lists = {}; S.tab.wfcol = 'lists'; toast(`${wfPl(r.records.length, 'candidate')} sent to the Data Entry Team Leader`); rerender(); scrollTo(0, 0); wfPoll();
  } catch (e) { const b = e.body || {}; W.err = e.message; W.server = b.rows && typeof b.rows === 'object' ? b.rows : {}; W.warns = b.warns || {}; if (b.field === 'name') $('#wclName')?.focus(); rerender(); }
};
addEventListener('sq:route', () => { if (pathRoute() !== 'collection') WCL = null; });

/* ================================================================ one candidate · collecting documents ================================================================ */
const wfSubmitBar = O => { const left = O.left.documents, un = O.files.filter(f => f.checkKey === 'doc:unsorted').length, got = O.files.length, ok = !left.length && (O.docs.some(d => d.status === 'Received') || !O.docs.some(d => d.status !== 'Not needed')), hold = O.cand.hold;
  return `<div class="card-f wf-sub" id="wfSubBar"><span class="grow small">${hold ? 'On hold until the insufficiency is cleared.' : ok ? `${un ? `${wfPl(un, 'file')} not sorted yet. ` : ''}Everything mandatory is in.${O.left.optional.length ? ` Optional and open: ${esc(O.left.optional.join(', '))}.` : ''}` : un ? `Sort ${wfPl(un, 'file')} first. Then you see what is missing.` : left.length ? `Mandatory and missing: <b>${esc(left.join(', '))}</b>` : 'No document has been received yet.'}</span>${ok || hold || !got ? btn('Submit to the Team Lead', { c: 'primary', ic: 'send', act: 'wfSubmitDocs', dis: !!hold || !ok }) : btn('Submit with what is there', { ic: 'send', act: 'wfSubmitDocs', data: 'data-without="1"' })}</div>`; };
ACT.wfSubmitDocs = wfGuard(el => { const O = WF.open, go = async without => { el.disabled = true; try { await wfApi(`/candidates/${O.cand.id}/submit-docs`, 'POST', { without }); await wfRe('Documents submitted to the Team Lead'); } catch (e) { el.disabled = false; toast(esc(e.message), 'warn'); wfOpenLoad(); } };
  if (!el.dataset.without) return go(''); reasonDlg('Submit with what is there', `${O.left.documents.length ? `Still missing: <b>${esc(O.left.documents.join(', '))}</b>. ` : ''}The case goes on. The candidate can still send the rest with the same link.`, 'Submit', go, { label: 'Why the case should not wait', ph: 'e.g. The candidate sends the experience letter next week' }); });

function wfSteps(O) {
  const w = O.cand, f = O.fields, l = O.link, can = O.can.collect && !w.hold, D = `data-id="${w.id}"`, r = { ...w, link: l, docs: O.docs.filter(d => d.status !== 'Not needed').length }, at = wfStepNo(r), t = wfTrackOf(l), first = esc(w.name.split(' ')[0]);
  const row = (i, title, body, acts = '', done) => `<li class="${done ? 'done' : i === at && !w.hold ? 'on' : ''}"><i>${done ? ic('check', 'sm') : i + 1}</i><div class="grow"><b>${title}</b>${body}</div>${acts ? `<div class="row tight">${acts}</div>` : ''}</li>`;
  const live = l && !['Expired', 'Revoked'].includes(l.status), sent = !!(l && l.sentAt);
  return card('Ask the candidate', `<ol class="wc-do">
   ${row(0, `Call ${first}`, `<p>${f.contact ? `<a href="tel:+91${esc(f.contact)}">${esc(f.contact)}</a>` : 'No contact number yet. Add it in the details below.'}${w.contacts ? `<br><span class="faint">${wfPl(w.contacts, 'contact')} recorded. Last: ${esc(w.lastContact)}, ${wfWhen(w.lastContactAt)}</span>` : ''}</p>`, can ? btn('Record call', { c: 'sm', ic: 'phone-call', act: 'wfContact', data: D }) : '', !!w.contacts)}
   ${row(1, 'Send the upload link', can ? `<div class="wc-mail"><input class="input" id="wcEmail" type="email" value="${esc(f.email)}" aria-label="Email ID" autocomplete="off">${btn(sent ? (live ? 'Send again' : 'Send a new link') : 'Send link', { c: sent ? 'sm' : 'primary sm', ic: 'send', act: 'wfLinkSend', data: D })}${O.url && live ? btn('Copy link', { c: 'sm ghost', ic: 'copy', act: 'wfLinkCopy' }) : ''}</div><p class="faint">${sent ? `Sent to ${esc(l.sentTo || f.email)}, ${wfAt(l.sentAt)}` : 'Check the email ID with the candidate, then send.'}</p>` : `<p>${esc(f.email || '—')}</p>`, '', sent)}
   ${sent ? row(2, 'Follow the submission', `<p>${tchip(t[0], t[1])}${l.openedAt ? ` first opened ${wfAt(l.openedAt)}` : ''}${l.lastUploadAt ? `, last upload ${wfAt(l.lastUploadAt)}` : ''}</p>${!w.docsDoneAt ? `<div class="wc-rem">${can ? `<label class="switch"><input type="checkbox" data-change="wfRemind" ${D} ${w.remind ? 'checked' : ''}><i></i><span>Remind by email every 24 hours</span></label>` : ''}<span class="faint">${l.remindError ? `<span style="color:var(--bad)">The last reminder was not sent: ${esc(l.remindError)}</span>` : l.reminders ? `${wfPl(l.reminders, 'reminder')} sent, last ${wfAt(l.remindedAt)}` : ''}</span></div>` : ''}`, '', !!w.docsDoneAt) : ''}</ol>`, { act: btn('Refresh', { c: 'sm ghost', ic: 'refresh-cw', act: 'wfReOpen' }) });
}
ACT.wfReOpen = () => wfOpenLoad();
ACT.wfLinkSend = async el => { const v = $('#wcEmail'); el.disabled = true; try { if (v.value.trim().toLowerCase() !== WF.open.fields.email || !WF.open.cand.emailOkAt) { const x = await wfApi(`/candidates/${el.dataset.id}/email`, 'POST', { email: v.value }); if (x.record) wfTake(x.record); } const r = await wfApi(`/candidates/${el.dataset.id}/link`, 'POST', {}); await wfRe(r.sent ? 'Link sent to the candidate' : ''); if (!r.sent) modal('The email was not sent', `<p>${esc(r.error)}</p><p class="u-mt-6px">The link is ready. You can copy it and send it yourself:</p><input class="input u-mt-6px" readonly value="${esc(r.url)}" id="wcUrl">`, { size: 'sm', foot: `<button class="btn" data-act="closeAll">Close</button>${btn('Copy link', { c: 'primary', ic: 'copy', act: 'wfLinkCopy' })}` }); } catch (e) { el.disabled = false; wfErr(e); } };
ACT.wfLinkCopy = async () => { const u = ($('#wcUrl') || {}).value || WF.open.url; try { await navigator.clipboard.writeText(u); toast('Link copied'); } catch (e) { modal('Copy the link', `<input class="input" readonly value="${esc(u)}" onfocus="this.select()">`, { size: 'sm', foot: '<button class="btn primary" data-act="closeAll">Close</button>' }); } };
ACT.wfRemind = async el => { try { await wfApi(`/candidates/${el.dataset.id}/remind`, 'PUT', { on: el.checked }); toast(el.checked ? 'A reminder goes out every 24 hours until the documents are in' : 'Reminders switched off'); } catch (e) { el.checked = !el.checked; wfErr(e); } };
ACT.wfSkip = wfGuard(el => { const { id, form } = el.dataset, label = bvsCheck(form)[1]; reasonDlg('Check does not apply', `${esc(label)} is taken off this candidate’s case. The reason is shown to QC.`, 'Remove the check', async why => { try { await wfFlush(); const r = await wfApi(`/candidates/${id}/skip-check`, 'POST', { form, label, reason: why }); wfTake(r.record); await wfRe('Check removed from this case'); } catch (e) { wfErr(e); } }, { label: 'Why it does not apply', ph: 'e.g. The candidate had only one employer' }); });
/* insufficiency or suggestion before verification → the Team Lead */
ACT.wfQuery = wfGuard(el => csRaise({ cand: el.dataset.id, kind: el.dataset.kind, done: () => wfRe(el.dataset.kind === 'Insufficiency' ? 'Insufficiency raised · the Team Lead was notified' : 'Suggestion sent to the Team Lead') }));
