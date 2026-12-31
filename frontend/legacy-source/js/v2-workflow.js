/* Candidate workflow — CRT → Team Lead → Document collection → Team Lead → Data entry → verification teams (December 2026)
   Document collection, assigning and My Candidates: v2-collect.js. Verification teams, insufficiency, QC, reports: v2-cases.js.

     Inbox → Send to Team Lead   CRT opens a client email, enters the candidates in it and sends both on. The email with every attachment
                                 is copied, so the Team Lead and Data Entry can read it although it is in the CRT member's own mailbox.
     wf-crt    CRT Intake        emails sent and candidates entered by CRT (also people without documents), returned ones, share with Data Entry
     wf-lead   Team Candidates   for the Data Entry Team Lead and a deputy only: what is to assign, and who works on what
     wf-mine   My Candidates     the member's own: contact, collect documents, fill the details and check forms, complete

   Two ways in:  with documents     CRT → ready for batch → data entry (no document collection)
                 without documents  CRT → Team Lead → document collection → Team Lead → batch → data entry

   A candidate opens as a page of its own inside these pages (S.wfOpen). Stages, permissions, duplicates and "can it move on" are decided by
   the server (backend/src/workflow.js); these screens only show them. */

const WF_ST = { crt: ['With CRT', 'info'], tl: ['With Team Lead', 'warn'], docs: ['Document collection', 'accent'], collected: ['Ready for batch', 'teal'], entry: ['Data entry', 'accent'], verify: ['In verification', 'info'], qc: ['Quality control', 'pause'], done: ['Completed', 'ok'], stop: ['Stopped', 'pause'] };
const WF_STEPS = [['crt', 'CRT'], ['tl', 'Team Lead'], ['docs', 'Documents'], ['collected', 'Batch'], ['entry', 'Data entry'], ['verify', 'Verification'], ['qc', 'QC'], ['done', 'Completed']];
const wfRoute = r => /^wf-/.test(r) || r === 'collection';
const WF = { sum: null, last: 0, people: null, lists: {}, hand: null, open: null, err: '', busy: false };
const wfApi = (p, method, body) => SQ_BRIDGE.api(`/workflow${p}`, method ? { method, body } : undefined);
const wfCan = k => typeof rbacAct === 'function' && rbacAct(`workflow.${k}`);
const wfLive = () => !!(window.SQ_BRIDGE && SQ_BRIDGE.user && SQ_BRIDGE.merge);
const wfT = s => (s ? new Date(String(s).replace(' ', 'T') + 'Z') : null);
const wfWhen = s => { const d = wfT(s); return d ? d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '—'; };
const wfChip = st => tchip(...WF_ST[st]);
const wfPl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/* document collection and data entry: a status each, and the SLA of the step that runs now (backend/src/allocation.js) */
const WF_TR = { 'Not started': '', 'Not required': '', 'To allocate': 'warn', 'Ready for batch': 'warn', Allocated: 'info', 'In progress': 'accent', Completed: 'ok' };
const wfTr = s => (s ? tchip(s, WF_TR[s]) : '<span class="faint small">—</span>');
const wfDue = r => (r.stage === 'docs' ? r.docDueAt : r.stage === 'entry' ? r.deDueAt : null);
const wfSpan = ms => { const m = Math.max(1, Math.round(Math.abs(ms) / 60000)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`; };
const wfDueHtml = r => { const d = wfT(wfDue(r)); if (!d) return '<span class="faint small">—</span>'; if (r.hold) return tchip('Paused', 'pause'); const left = d - Date.now(); return `${tchip(left < 0 ? `${wfSpan(left)} late` : `${wfSpan(left)} left`, left < 0 ? 'bad' : left < 4 * 3600e3 ? 'warn' : '')}<div class="faint tiny nowrap">${wfWhen(wfDue(r))}</div>`; };
/* everything typed so far is on the server before the next step reads it */
const wfFlush = async () => { await SQ_BRIDGE.saveNow(); await SQ_BRIDGE.saveNow(); };
const wfTake = r => { if (r) SQ_BRIDGE.merge('CANDS', [r]); };
const wfErr = e => toast(esc(e.message), 'bad');

/* ---------- a client's checks, and the documents they need (Check Master → required documents) ---------- */
const wfChecks = (client, keys) => (keys || CLIENT_CHECKS[client] || []).map(k => { const m = catBy(BVS_CODE[k]) || CATALOG[0]; return { code: m.code, cat: m.cat, label: bvsCheck(k)[1].replace(/ Check$/, ' check'), form: k, tat: m.tat, tatd: m.tatd }; });
const wfReq = checks => { const map = new Map(); checks.forEach(k => ncDocsOfCode(k.code).forEach(d => { if (!map.has(d)) map.set(d, []); map.get(d).push(k.label); })); return [...map].map(([doc, L]) => ({ key: dcSlug(doc), doc, checks: [...new Set(L)] })); };

/* ---------- menu ---------- */
{
  const at = NAV.findIndex(g => g.g === 'Inbox') + 1;
  NAV.splice(at || 1, 0, { g: 'Candidate Workflow', items: [['wf-crt', 'CRT Intake', 'inbox', ['superadmin', 'manager', 'crt']], ['wf-lead', 'Team Candidates', 'user-check', ['superadmin', 'manager', 'teamlead']], ['wf-mine', 'My Candidates', 'folder-kanban', ['superadmin', 'manager', 'teamlead', 'dataentry']]] });
  NAV_ICON['Candidate Workflow'] = 'git-branch-plus'; BNAV_SHORT['Candidate Workflow'] = 'Workflow'; BNAV_TINY.Workflow = 'Flow';
  const D = { 'mail-check': 'Every email of a client needs an action. What is still open is listed here.', 'wf-crt': 'Emails sent to the Team Lead, and the candidates CRT entered.', 'wf-lead': 'Assign what came in, and see who is working on what.', 'wf-mine': 'Everything assigned to you, and what each case is assigned for.', 'wf-track': '' };
  NAV.find(g => g.g === 'Candidate Workflow').items.forEach(i => { TITLES[i[0]] = [i[1], 'Candidate Workflow']; NAV_DESC[i[0]] = D[i[0]]; });
  /* no menu entry: the open client emails (from the dashboard and its alerts), and one candidate for people without another list */
  TITLES['mail-check'] = ['Client Emails', '']; NAV_DESC['mail-check'] = D['mail-check']; TITLES['wf-track'] = ['Candidate', '']; NAV_DESC['wf-track'] = '';
  HIDDEN_OK['mail-check'] = () => !isClient() && (wfCan('mail') || rbacAct('mails.oversee')); HIDDEN_OK['wf-track'] = () => !isClient();
  if (window.SQ_BRIDGE) NAV.forEach(g => g.items.forEach(i => { if (typeof i[4] === 'number') i[4] = 0; }));   // the fixed sample counts on the menu
}
const wfBadges = () => { const c = (WF.sum || {}).counts, r = (WF.sum || {}).returned; if (!c) return;
  const B = { 'wf-crt': (wfCan('mail') ? c.crt + (r.handovers || 0) + (WF.sum.zips || 0) + (WF.sum.requests || 0) : 0), 'wf-lead': wfCan('assign') ? c.tl + c.collected + (WF.sum.leadZips || 0) : 0, collection: WF.sum.mine.docs || 0, 'wf-mine': (WF.sum.mine.docs || 0) + (WF.sum.mine.entry || 0) + (WF.sum.myZips || 0), ...csBadges() }; let ch = false;
  NAV.forEach(g => g.items.forEach(i => { if (B[i[0]] != null && i[4] !== B[i[0]]) { i[4] = B[i[0]]; ch = true; } }));
  if (ch && $('#nav') && typeof navHTML === 'function') { $('#nav').innerHTML = navHTML(); navMark(); } };

/* counts, and notices about what happened for me (every 30 seconds) */
async function wfPoll() {
  if (!wfLive() || isClient() || !(['mail', 'assign', 'collect', 'verify'].some(wfCan) || ['checks.assign', 'qc.review', 'reports.deliver', 'mails.oversee'].some(csCan))) return;
  try {
    const seen = WF.last || +localStorage.getItem('sq.wfSeen.v1') || 0;            // also what came in while the person was signed out
    const s = await wfApi(`/summary?after=${seen}`); WF.last = s.lastEvent; const z0 = (WF.sum || {}).myZips || 0; WF.sum = s; wfBadges(); if (S.route === 'wf-mine' && z0 !== (s.myZips || 0) && !S.wfOpen && !S.czOpen && !$('.modal,.drawer')) rerender();     // the tab “ZIP files” comes and goes with them
    if (String(s.lastEvent) !== localStorage.getItem('sq.wfSeen.v1')) localStorage.setItem('sq.wfSeen.v1', String(s.lastEvent));
    if (s.news.length) {
      s.news.slice().reverse().forEach(n => znCard({ key: `wf-${n.id}`, kind: 'wf', eyebrow: 'Candidate workflow', who: n.action, title: n.note || '', text: `by ${n.byName}`, at: wfWhen(n.at), desktopTitle: n.action, open: () => wfNewsOpen(n) }));
      WF.lists = {}; csStale(); deskStale(); if (((wfRoute(S.route) || ['dashboard', 'mail-check'].includes(S.route)) && !S.wfOpen || csRoute()) && !$('.modal,.drawer') && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) rerender();
    }
  } catch (e) { /* offline: the next round tries again */ }
}
setTimeout(wfPoll, 2500); setInterval(() => { if (!document.hidden) wfPoll(); }, 30000);
const wfPage = st => ({ crt: 'wf-crt', tl: 'wf-lead', docs: wfCan('assign') ? 'wf-lead' : 'wf-mine', collected: 'wf-lead', entry: wfCan('assign') ? 'wf-lead' : 'wf-mine' })[st] || 'wf-track';
/* a notice → the page where its work is */
const wfNewsOpen = n => {
  closeAll(true);
  if (/^Client asks (for a re-initiation|to stop)/.test(n.action)) { S.wfOpen = null; S.tab.wfcrt = 'req'; CD.req = null; WF.lists = {}; if (S.route === 'wf-crt') rerender(); else go('wf-crt'); return; }
  if (/^ZIP file (assigned to you|is with)/.test(n.action) || (/^Client ZIP file/.test(n.action) && !wfCan('mail'))) { const p = wfCan('assign') ? 'wf-lead' : 'wf-mine'; S.czOpen = null; S.wfOpen = null; CZ.rows = null; S.tab[p === 'wf-lead' ? 'wflead' : 'wfmine'] = 'zips'; WF.lists = {}; if (S.route === p) rerender(); else go(p); return; }
  if (/^You are the Team Lead/.test(n.action)) { location.assign('/dashboard'); return; }
  if (/^(Client )?ZIP file/.test(n.action)) { S.czOpen = null; S.wfOpen = null; CZ.rows = null; S.tab.wfcrt = 'zips'; WF.lists = {}; go('wf-crt'); return; }
  if (/^Client email/.test(n.action)) { deskStale(); go('mail-check'); return; }
  if (/deputy/.test(n.action)) { location.assign('/wf-lead'); return; }
  if (/insufficien|suggestion/i.test(n.action) && (csCan('checks.assign') || wfCan('assign') || csCan('reports.deliver'))) { S.csOpen = null; csStale(); go(/suggestion/i.test(n.action) ? 'suggestion' : 'insufficiency'); return; }
  if (n.check) { csGo(n.check); return; }
  if (n.act === 'checks.assign') { S.csOpen = null; csStale(); csTeamGo(n.team); return; }
  if (n.toStage === 'qc' || /^QC reviewer/.test(n.action)) { csStale(); S.qcOpen = n.cand; go('qc-verification'); return; }
  if (n.toStage === 'done') { csStale(); go('reports'); return; }
  if (n.cand) { wfGo(n.cand, n.toStage); return; }
  S.wfOpen = null; WF.lists = {}; if (n.handover) { S.wfMail = n.handover; go(wfCan('assign') ? 'wf-lead' : 'wf-crt'); wfMailOpen(n.handover); } else go(wfCan('assign') ? 'wf-lead' : 'wf-crt');
};
const wfGo = (id, st) => { S.wfOpen = id; WF.open = null; const p = [wfPage(st), 'wf-lead', 'wf-mine', 'wf-crt'].find(x => x !== 'wf-track' && pageCan([x, '', '', []])) || 'wf-track'; if (S.route === p) { rerender(); scrollTo(0, 0); } else go(p); };

/* ---------- lists ---------- */
const wfList = view => {
  const L = WF.lists[view]; if (L) return L;
  const x = WF.lists[view] = { rows: null, err: '' };
  wfApi(view === 'mails' ? '/handovers' : `/candidates?view=${view}`).then(r => { x.rows = r.rows; }).catch(e => { x.err = e.message; x.rows = []; }).finally(() => { if (wfRoute(S.route) && !S.wfOpen) rerender(); });
  return x;
};
const wfPeople = async () => { WF.people = await wfApi('/people'); return WF.people; };
const wfReload = () => { WF.lists = {}; wfPoll(); if (wfRoute(S.route)) rerender(); };
ACT.wfReload = wfReload;
const wfWait = L => (L.err ? card('', `<div class="callout bad">${ic('circle-x')}<div class="grow">${esc(L.err)}</div>${btn('Try again', { c: 'sm', act: 'wfReload' })}</div>`) : card('', '<p class="faint small">Loading…</p>'));
const WFC = {
  name: { k: 'name', l: 'Candidate', r: r => `<b>${esc(r.name)}</b><div class="faint tiny">${r.id}${r.empCode ? ` · ${esc(r.empCode)}` : ''}</div>`, sv: r => r.name.toLowerCase() }, client: { k: 'clientName', l: 'Client' }, contact: { k: 'mobile', l: 'Contact', sort: false, r: r => `<span class="small">${esc(r.mobile || '—')}</span>${r.email ? `<div class="faint tiny">${esc(r.email)}</div>` : ''}` },
  stage: { k: 'stageL', l: 'Stage', r: r => `${wfChip(r.stage)}${r.hold ? ` ${tchip('Insufficiency', 'bad')}` : ''}${r.returnReason ? `<div class="tiny wf-ret" title="${esc(r.returnReason)}">Returned by ${esc(r.returnedBy || '')}</div>` : ''}` }, docs: { k: 'docsDone', l: 'Documents', r: r => (r.docs ? `<div class="small"><b>${r.docsDone}</b> of ${r.docs}${r.docsDoneAt ? ' <span class="faint">mandatory in</span>' : r.asked ? ` <span class="faint">${r.asked} asked for</span>` : ''}</div><div class="ap-bar"><i style="width:${Math.round(r.docsDone / r.docs * 100)}%"></i></div>` : '<span class="faint small">None needed</span>'), sv: r => (r.docs ? r.docsDone / r.docs : 1) },
  from: { k: 'sharedAt', l: 'Received', r: r => `<span class="small nowrap">${wfWhen(r.sharedAt || r.createdAt)}</span><div class="faint tiny">${esc(r.sharedBy || r.createdBy)}${r.handover ? ' · by email' : r.task ? ` · ${esc(r.task)}` : r.batch ? ` · ${esc(r.batch)}` : ''}</div>` }, who: { k: 'assignedName', l: 'Data Entry', r: r => (r.assignedName ? esc(r.assignedName) : '<span class="faint">Not assigned</span>') },
  task: { k: 'taskL', l: 'Batch', r: r => (r.taskL ? `<span class="small">${esc(r.taskL)}</span>` : '<span class="faint small">—</span>') },
  why: { k: 'why', l: 'Assigned for', r: r => tchip(r.why, r.why === 'Data entry' ? 'info' : r.why === 'Document collection' ? 'accent' : '') },
  step: { k: 'stepL', l: 'Step', r: r => { const [l, t] = wfStep(r); return tchip(l, t); } }, track: { k: 'trackL', l: 'Upload link', r: r => wfTrack(r) },
  via: { k: 'viaL', l: 'Received', r: r => `<span class="small">${r.docsAvailable ? 'With documents' : 'Without documents'}</span>${r.channel ? `<div class="faint tiny">${esc(r.channel)}</div>` : ''}` },
  docSt: { k: 'docStatus', l: 'Document collection', r: r => wfTr(r.docStatus) }, deSt: { k: 'deStatus', l: 'Data entry status', r: r => wfTr(r.deStatus) },
  due: { k: 'dueAt', l: 'SLA', r: wfDueHtml, sv: r => r.dueAt || '9' },
  touch: { k: 'lastContactAt', l: 'Last contact', r: r => (r.contacts ? `<span class="small">${esc(r.lastContact)}</span><div class="faint tiny">${wfWhen(r.lastContactAt)} · ${wfPl(r.contacts, 'time')}</div>` : '<span class="faint small">Not contacted yet</span>') }, upd: { k: 'updatedAt', l: 'Last change', r: r => `<span class="small nowrap">${wfWhen(r.updatedAt)}</span><div class="faint tiny">${esc(r.updatedBy || '')}</div>` },
};
const wfTable = (id, rows, cols, o = {}) => { const R = rows.map(r => ({ ...r, stageL: WF_ST[r.stage][0], viaL: r.docsAvailable ? 'With documents' : 'Without documents', dueAt: wfDue(r), taskL: r.stage === 'entry' ? r.entryTask || r.task || r.batch || '' : r.task || r.batch || '', why: { docs: 'Document collection', entry: 'Data entry' }[r.stage] || 'Submitted', stepL: wfStep(r)[0], trackL: r.link ? r.link.status : 'Not sent' })), f = (k, l) => ({ k, l, opts: [...new Set(R.map(r => r[k]).filter(Boolean))].sort() });
  return table(id, { key: 'id', rows: R, open: 'wfOpen', cols: cols.map(c => WFC[c] || c), filters: [f('clientName', 'Client'), ...(cols.includes('stage') ? [f('stageL', 'Stage')] : []), ...(cols.includes('who') ? [f('assignedName', 'Data Entry')] : []), ...(cols.includes('task') ? [f('taskL', 'Batch')] : []), ...(cols.includes('why') ? [f('why', 'Assigned for')] : []), ...(cols.includes('step') ? [f('stepL', 'Step')] : []), ...(cols.includes('via') ? [f('viaL', 'Received')] : []), ...(cols.includes('docSt') ? [f('docStatus', 'Document collection')] : []), ...(cols.includes('deSt') ? [f('deStatus', 'Data entry status')] : [])], ...o }); };
const wfTabs = (k, items) => { const on = items.some(i => i[0] === S.tab[k]) ? S.tab[k] : items[0][0]; S.tab[k] = on; return [on, tabsHTML(items, on, k, 'pad wf-tabs')]; };
const wfHead = (t, a = '') => head(t, NAV_DESC[S.route] || '', a);
const wfView = f => () => { if (!wfLive()) return `${wfHead('Candidate Workflow')}${card('', empty('Needs the server', 'The workflow runs when Square is connected to its server.', 'plug'))}`; return S.wfOpen ? wfCandPage() : f(); };
ACT.wfOpen = el => { S.wfOpen = el.dataset.id; WF.open = null; closeAll(true); rerender(); scrollTo(0, 0); };
ACT.wfBack = () => { S.wfOpen = null; WF.open = null; WF.lists = {}; rerender(); scrollTo(0, 0); };
addEventListener('sq:route', () => { const p = pathRoute(); if (!wfRoute(p)) { S.wfOpen = null; WF.open = null; } if (p !== WF.at) WF.lists = {}; WF.at = p; });
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('#nav a[href^="/wf-"], #bnav a[href^="/wf-"], #bnPop a[href^="/wf-"], #nav a[href="/collection"], #bnav a[href="/collection"], #bnPop a[href="/collection"]'); if (!a) return; S.wfOpen = null; WF.open = null; WF.lists = {}; if (a.getAttribute('href') === location.pathname) { e.preventDefault(); rerender(); scrollTo(0, 0); } }, true);

/* ================================================================ CRT Intake ================================================================ */
VIEWS['wf-crt'] = wfView(() => {
  const L = wfList('crt'), M = wfList('mails'); if (!L.rows || !M.rows || L.err || M.err) return `${wfHead('CRT Intake')}${wfWait(L.err ? L : M)}`;
  const mine = L.rows.filter(r => r.stage === 'crt'), back = M.rows.filter(h => h.status === 'Returned');
  const [t, bar] = wfTabs('wfcrt', [['todo', 'To complete', mine.length || null], ['mails', 'Emails sent', M.rows.length || null], ['zips', 'ZIP files', (WF.sum || {}).zips || null], ['req', 'Client requests', (WF.sum || {}).requests || null], ['inv', 'Candidate invites', null], ['all', 'All candidates', L.rows.length || null]]);
  if (t === 'zips' && S.czOpen) return czPage(S.czOpen, 'crt');
  const acts = `${pageCan(['inbox', '', '', []]) ? btn('Open Inbox', { ic: 'mail', act: 'go', data: 'data-r="inbox"' }) : ''}`;
  const body = t === 'zips' ? czList('crt') : t === 'req' ? cdRequests() : t === 'inv' ? cdInvites() : t === 'mails' ? wfMails(M.rows, 'wfMailsC') : t === 'all' ? (L.rows.length ? wfTable('wfCrtAll', L.rows, ['name', 'client', 'via', 'stage', 'docSt', 'deSt', 'upd'], { sort: 'updatedAt', dir: -1 }) : card('', empty('No candidates yet', 'Open a client email in the Inbox and choose “Send to Team Lead”.', 'users')))
    : (mine.length ? wfTable('wfCrtT', mine, ['name', 'client', 'contact', 'via', 'docs', 'upd'], { sort: 'updatedAt', dir: -1, bulk: wfCan('mail') ? [{ l: 'Share with Data Entry', ic: 'send', act: 'wfShareSel' }] : null }) : card('', empty('Nothing to complete', 'Cases that clients add in the portal, candidates you save without sharing, and candidates the Team Lead returns are listed here.', 'circle-check')));
  return `${wfHead('CRT Intake', acts)}${back.length ? `<div class="callout warn u-mb-gap">${ic('undo-2')}<div class="grow"><b>${wfPl(back.length, 'email')} returned by the Team Lead:</b> ${back.map(h => `<a href="#" data-act="wfMail" data-id="${h.id}">${esc(h.subject || h.code)}</a>`).join(', ')}</div></div>` : ''}<div class="wf-bar">${bar}</div>${body}`;
});
const wfMails = (rows, id) => (rows.length ? table(id, { key: 'id', rows, open: 'wfMail', sort: 'sentAt', dir: -1, filters: [{ k: 'clientName', l: 'Client', opts: [...new Set(rows.map(r => r.clientName))].sort() }, { k: 'status', l: 'Status', opts: ['Sent', 'Returned', 'Closed'] }], cols: [
  { k: 'subject', l: 'Email', r: h => `<b>${esc(h.subject || '(no subject)')}</b><div class="faint tiny">${esc(h.fromName || h.fromAddr || '')} · ${h.code}</div>` }, { k: 'clientName', l: 'Client' }, { k: 'files', l: 'Attachments', cls: 'num' }, { k: 'candidates', l: 'Candidates', cls: 'num', r: h => `${h.candidates}${h.waiting ? `<div class="faint tiny">${h.waiting} to assign</div>` : ''}` },
  { k: 'sentAt', l: 'Sent', r: h => `<span class="small nowrap">${wfWhen(h.sentAt)}</span><div class="faint tiny">${esc(h.sentBy)} → ${esc(h.sentToName || 'any Team Lead')}</div>` }, { k: 'status', l: 'Status', r: h => tchip(h.status, { Sent: 'info', Returned: 'bad', Closed: 'ok' }[h.status]) }] })
  : card('', empty('No emails yet', 'Emails that CRT sends with “Send to Team Lead” are listed here with their attachments.', 'mail')));
ACT.wfShareSel = async el => { const ids = [...TBL[el.dataset.t].sel]; try { await wfFlush(); await wfApi('/share', 'POST', { ids }); TBL[el.dataset.t].sel.clear(); toast(`${wfPl(ids.length, 'candidate')} shared with Data Entry`); wfReload(); } catch (e) { wfErr(e); } };

/* ================================================================ Team Candidates ================================================================ */
VIEWS['wf-lead'] = wfView(() => {
  const L = wfList('tl'), M = wfList('mails'); if (!L.rows || !M.rows || L.err || M.err) return `${wfHead('Team Candidates')}${wfWait(L.err ? L : M)}`;
  const wait = L.rows.filter(r => ['tl', 'collected'].includes(r.stage)).map(r => ({ ...r, next: r.stage === 'tl' ? 'Document collection' : 'Data entry', readyAt: r.collectedAt || r.sharedAt || r.createdAt })), run = L.rows.filter(r => ['docs', 'entry'].includes(r.stage)), mails = M.rows.filter(h => h.status === 'Sent');
  const zips = (WF.sum || {}).leadZips || 0, [t, bar] = wfTabs('wflead', [['assign', 'To assign', wait.length || null], ['run', 'In progress', run.length || null], ...(wfCan('assign') ? [['zips', 'ZIP files', zips || null]] : []), ...(mails.length || S.tab.wflead === 'mails' ? [['mails', 'Emails from CRT', mails.length || null]] : [])]);
  if (t === 'zips' && S.czOpen) return czPage(S.czOpen, 'lead');
  const lead = wfCan('assign'), who = S.wfWho && run.some(r => r.assignedTo === S.wfWho) ? S.wfWho : 0, name = who ? run.find(r => r.assignedTo === who).assignedName : '';
  /* who has how much: closed until it is needed; a name shows that person's cases */
  if (S.wfTeam && !WF.people) wfPeople().then(() => rerender()).catch(() => {});
  const team = t === 'run' ? `<details class="wf-team" ${S.wfTeam ? 'open' : ''} data-toggle="wfTeam"><summary>Work of each person</summary>${WF.people ? `<div class="wf-load">${WF.people.members.filter(p => !p.lead || p.deputy || p.open).map(p => `<button type="button" class="${who === p.id ? 'on' : ''}" aria-pressed="${who === p.id}" data-act="wfWho" data-id="${p.id}" ${p.open ? '' : 'disabled'}>${av(p.name, 'sm')}<span>${esc(p.name)}<small>${p.away ? 'On leave · ' : ''}${p.deputy ? 'Deputy · ' : ''}${wfLoadText(p.load)}</small></span></button>`).join('')}</div>` : '<p class="faint small">Loading…</p>'}</details>${who ? `<p class="wf-note"><span>Only cases of <b>${esc(name)}</b>.</span>${btn('Show all', { c: 'xs', act: 'wfWho', data: 'data-id="0"' })}</p>` : ''}` : '';
  const body = t === 'zips' ? czList('lead') : t === 'mails' ? wfMails(M.rows, 'wfMailsL')
    : t === 'run' ? (run.length ? wfTable('wfRunT', who ? run.filter(r => r.assignedTo === who) : run, ['name', 'client', 'why', 'docs', 'who', 'due'], { sort: 'dueAt', dir: 1, bulk: lead ? [{ l: 'Reassign', ic: 'user-check', act: 'wfAssignSel' }] : null }) : card('', empty('Nobody has a case now', 'Cases you assign are listed here until they are submitted.', 'users')))
    : (wait.length ? wfTable('wfWaitT', wait, ['name', 'client', { k: 'next', l: 'Next step', r: r => `${tchip(r.next, r.next === 'Data entry' ? 'info' : 'accent')}${r.hold ? ` ${tchip('Insufficiency', 'bad')}` : ''}` }, 'docs', { k: 'readyAt', l: 'Waiting since', r: r => `<span class="small nowrap">${wfWhen(r.readyAt)}</span><div class="faint tiny">${esc(r.collectedBy ? `collected by ${r.collectedBy}` : r.sharedBy || r.createdBy || '')}</div>` }], { sort: 'readyAt', dir: 1, bulk: lead ? [{ l: 'Assign', ic: 'user-check', act: 'wfAssignSel' }] : null }) : card('', empty('Nothing to assign', 'New cases from CRT, and cases whose documents are collected, appear here.', 'circle-check')));
  return `${wfHead('Team Candidates', `${btn('Refresh', { ic: 'refresh-cw', act: 'wfReload' })}${lead || csCan('clients.manage') ? btn('Settings', { ic: 'settings', act: 'wfLeadSet' }) : ''}`)}<div class="wf-bar">${bar}</div>${team}${body}`;
});
ACT.wfWho = el => { S.wfWho = +el.dataset.id === S.wfWho ? 0 : +el.dataset.id; rerender(); };
document.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details[data-toggle="wfTeam"]') && !!S.wfTeam !== d.open) { S.wfTeam = d.open; if (d.open && !WF.people) rerender(); } }, true);
/* settings of the Data Entry team: deputy and mandatory documents (v2-desk.js), SLA */
ACT.wfLeadSet = el => menu(el, [...(wfCan('assign') && !((window.SQ_BRIDGE && SQ_BRIDGE.access) || {}).deputy ? [{ l: 'Deputy of the Team Lead', ic: 'user-cog', act: 'deDeputy' }] : []), { l: 'Mandatory documents', ic: 'star', act: 'deRules' }, ...(csCan('clients.manage') ? [{ l: 'SLA', ic: 'timer', act: 'wfSla' }] : [])]);
ACT.wfSla = async () => {
  closeAll(true);
  let v; try { v = await wfApi('/sla'); } catch (e) { return wfErr(e); }
  modal('SLA for Data Entry', `<div class="form-grid">${field('Document collection (hours)', inp({ id: 'slaDocs', t: 'number', v: String(v.docs) }), { req: true, hint: 'From allocation to the executive until the documents are submitted' })}${field('Data entry (hours)', inp({ id: 'slaEntry', t: 'number', v: String(v.entry) }), { req: true, hint: 'From the batch until the case is submitted' })}</div><p class="small faint u-mt-3">Clock hours, nights and holidays included. An open insufficiency pauses the clock. Cases already running keep their date.</p><p class="small" id="slaErr" role="alert" style="color:var(--bad)"></p>`, { size: 'sm', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Save SLA', { c: 'primary', act: 'wfSlaGo' })}` });
  ACT.wfSlaGo = async b => { b.disabled = true; try { await wfApi('/sla', 'PUT', { docs: +$('#slaDocs').value, entry: +$('#slaEntry').value }); closeAll(true); toast('SLA saved'); } catch (e) { b.disabled = false; $('#slaErr').textContent = e.message; } };
};
ACT.wfAssignSel = el => wfAssignDlg([...TBL[el.dataset.t].sel], () => TBL[el.dataset.t].sel.clear());
ACT.wfAssign = el => wfAssignDlg([el.dataset.id]);
/* ================================================================ Tracker ================================================================ */
/* the list was removed from the menu; the address still shows one candidate */
VIEWS['wf-track'] = wfView(() => { setTimeout(() => { if (S.route === 'wf-track' && !S.wfOpen) go('dashboard'); }); return wfHead('Candidate'); });

/* ================================================================ one candidate ================================================================ */
const WF_F = [['first', 'First name', { req: 1 }], ['last', 'Last name'], ['contact', 'Mobile', { req: 1, t: 'tel' }], ['email', 'Email', { t: 'email' }], ['emp', 'Client employee code'], ['dob', 'Date of birth', { must: 1, t: 'date' }], ['gender', 'Gender', { must: 1, opts: () => BA_GENDERS }], ['father', 'Father’s name'],
  ['a1', 'Address line 1', { must: 1 }], ['a2', 'Address line 2'], ['a3', 'Address line 3'], ['dist', 'Taluk / District'], ['town', 'Town / City', { must: 1 }], ['state', 'State', { must: 1, opts: () => BA_STATES }], ['country', 'Country', { opts: () => BA_COUNTRIES }], ['pin', 'Pincode', { must: 1 }]];
const wfFields = (v, pre, all = true, errs = {}, only = null, not = []) => WF_F.filter(([k]) => (!only || only.includes(k)) && !not.includes(k)).map(([k, l, o = {}]) => { const id = `${pre}${k}`, val = v[k] || (k === 'country' ? 'India' : ''), x = o.opts ? sel(o.opts(), { id, ph: k === 'country' ? '' : 'Select', v: val }) : `<input class="input" id="${id}" type="${o.t || 'text'}" value="${esc(val)}" autocomplete="off" ${k === 'pin' ? 'inputmode="numeric" maxlength="6"' : ''} ${k === 'dob' ? `max="${baIso(new Date())}"` : ''}>`; return baErr(field(l, x, { req: !!(o.req || (all && o.must)) }), errs[k]); }).join('');
const wfRead = pre => Object.fromEntries(WF_F.map(([k]) => [k, ($(`#${pre}${k}`) || {}).value || '']));
const wfShowErr = (pre, errs, root) => { $$('.field.bad', root).forEach(f => { f.classList.remove('bad'); f.querySelector('.err')?.remove(); }); let first = null; Object.entries(errs || {}).forEach(([k, m]) => { const el = $(`#${pre}${k}`); if (el) { cstErr(el, m); first = first || el; } }); if (first) { first.scrollIntoView({ block: 'center' }); first.focus({ preventScroll: true }); } return first; };

async function wfOpenLoad() {
  const id = S.wfOpen;
  try { const r = await wfApi(`/candidates/${encodeURIComponent(id)}`); if (S.wfOpen !== id) return; WF.open = r; WF.err = ''; wfTake(r.record); if (SQ_BRIDGE.mergeMap) SQ_BRIDGE.mergeMap('FORM_DATA', r.forms); if (r.cand.handover && (!WF.hand || WF.hand.handover.id !== r.cand.handover)) wfApi(`/handovers/${r.cand.handover}`).then(h => { WF.hand = h; if (S.wfOpen === id) rerender(); }).catch(() => {}); }
  catch (e) { if (S.wfOpen !== id) return; WF.open = { id, gone: 1 }; WF.err = e.message; }
  if (wfRoute(S.route)) rerender();
}
const wfStepper = (st, direct) => { const L = direct ? WF_STEPS.filter(x => !['tl', 'docs'].includes(x[0])) : WF_STEPS, at = L.findIndex(x => x[0] === st); return `<ol class="wf-steps" aria-label="Progress">${L.map(([k, l], i) => `<li class="${i < at || st === 'done' ? 'done' : i === at ? 'on' : ''}" ${i === at ? 'aria-current="step"' : ''}><i>${i < at || st === 'done' ? ic('check', 'sm') : i + 1}</i><span>${l}</span></li>`).join('')}</ol>`; };
const WF_DT = { Pending: 'warn', Requested: 'info', Received: 'ok', 'Not needed': '' };
const wfFileLink = f => `<span class="dc-f">${btn(esc(f.name), { c: 'xs ghost', ic: 'eye', act: 'deView', data: `data-id="${f.id}"` })}</span>`;
const wfFormRows = (c, k) => { const v = FORM_DATA[`${c.id}:${k}`]; if (!v) return ''; const F = (CHECK_FORMS[k] || { sections: [] }).sections.flatMap(s => s.f); const rows = F.filter(f => v[f.n] != null && v[f.n] !== '' && f.ty !== 'file').map(f => `<dt>${esc(f.l)}</dt><dd>${esc(typeof v[f.n] === 'boolean' ? (v[f.n] ? 'Yes' : 'No') : v[f.n])}</dd>`); return rows.length ? `<dl class="kv">${rows.join('')}</dl>` : '<p class="faint small">Saved without any values.</p>'; };

function wfCandPage() {
  const O = WF.open, back = btn('Back to list', { ic: 'arrow-left', act: 'wfBack' });
  if (!O || (O.cand ? O.cand.id : O.id) !== S.wfOpen) { wfOpenLoad(); return `${wfHead('Candidate', back)}${card('', '<p class="faint small">Loading…</p>')}`; }
  if (O.gone) return `${wfHead('Candidate', back)}${card('', empty('This candidate can’t be opened', esc(WF.err), 'lock', btn('Back to list', { act: 'wfBack' })))}`;
  const w = O.cand, c = CANDS.find(x => x.id === w.id) || { id: w.id, deChecks: [] }, can = O.can, work = ['docs', 'entry'].includes(w.stage), keys = (c.deChecks || []).length ? cfKeys(c) : [], formOk = k => !!FORM_DATA[`${w.id}:${k}`];
  const docNeed = O.docs.filter(d => d.status !== 'Not needed').length, docDone = O.docs.filter(d => d.status === 'Received').length, left = O.left, open = left.details.length + left.documents.length + left.checks.length, onlyDocs = left.documents.length && !left.details.length && !left.checks.length, D = `data-id="${w.id}"`, hold = O.queries.find(q => q.kind === 'Insufficiency' && !q.checkId && q.status !== 'closed');
  const more = WF.more = [can.returnDocs && { l: 'Return to the collector', ic: 'undo-2', act: 'wfReturn', data: D }, can.returnCrt && { l: 'Return to CRT', ic: 'undo-2', act: 'wfReturn', data: D }, can.noDocs && { l: 'Documents missing', ic: 'file-warning', act: 'wfReceived', data: `${D} data-on="0"` }, can.query && !hold && { l: 'Raise insufficiency', ic: 'circle-pause', act: 'wfQuery', data: `${D} data-kind="Insufficiency"` }, can.query && { l: 'Suggestion to the Team Lead', ic: 'message-circle', act: 'wfQuery', data: `${D} data-kind="Suggestion"` }].filter(Boolean);
  const acts = [can.share && btn('Share with Data Entry', { c: 'primary', ic: 'send', act: 'wfShare', data: D }), can.gotDocs && btn('Documents received', { ic: 'file-check', act: 'wfReceived', data: `${D} data-on="1"` }), can.assign && btn(w.assignedTo ? 'Reassign' : w.stage === 'collected' ? 'Assign for data entry' : 'Assign for document collection', { c: w.assignedTo ? '' : 'primary', ic: 'user-check', act: 'wfAssign', data: D }), more.length ? btn('More', { ic: 'ellipsis', act: 'wfMore', data: D }) : ''].filter(Boolean).join('');
  const next = { crt: w.docsAvailable ? 'Received with documents. Check them, then share the case: it goes directly to the data entry batch.' : 'Received without documents. Complete what is known, then share the case: the Data Entry team collects the documents.', tl: 'Received without documents. Waiting for the Data Entry Team Lead to allocate document collection.', docs: `${w.assignedName ? `<b>${esc(w.assignedName)}</b> collects the documents. ` : ''}${docDone} of ${docNeed} are in${left.documents.length ? `, mandatory and missing: ${esc(left.documents.join(', '))}` : ''}.`, collected: `${w.collectedBy ? `Documents checked and submitted by ${esc(w.collectedBy)} on ${wfWhen(w.collectedAt)}.` : 'Received with documents, so no document collection is needed.'} Next, a data entry batch is created.`, entry: `${w.assignedName ? `<b>${esc(w.assignedName)}</b> has this case for data entry${w.entryTask ? ` in ${esc(w.entryTask)}` : ''}. ` : ''}${open ? 'Finish what is listed below, then submit the case.' : 'Everything is complete. Submit the case.'}`, verify: `Data entry submitted by ${esc(w.completedBy || '')} on ${wfWhen(w.completedAt)}. ${O.checks.filter(k => k.stage === 'done').length} of ${O.checks.length} checks are completed.`, qc: 'Every check is completed. The case is in quality control.', done: `Cleared by QC (${esc(w.qcBy || '')}) on ${wfWhen(w.qcAt)}. Result: ${esc(w.result || '')}, ${wfPl(w.days || 1, 'day')}.`, stop: 'This case is stopped. Nobody works on it until it is resumed.' }[w.stage];
  const todo = w.stage === 'entry' ? `<ul class="wf-todo">${[[left.details.length ? `Details: ${left.details.map(x => x.replace(/^Enter the /, '')).join(', ')}` : 'Candidate details complete', !left.details.length], [left.documents.length ? `Mandatory documents: ${left.documents.join(', ')}` : 'Mandatory documents are in', !left.documents.length], [left.checks[0] === 'none' ? 'Checks: the client has no checks set up for this candidate' : left.checks.length ? `Check forms: ${left.formsDone} of ${left.formsAll} saved` : 'All check forms saved', !left.checks.length]].map(([l, ok]) => `<li class="${ok ? 'ok' : ''}">${ic(ok ? 'circle-check' : 'circle', 'sm')}<span>${esc(l)}</span></li>`).join('')}</ul>` : '';
  const trackBar = `<dl class="wf-tracks"><div><dt>Received</dt><dd>${w.docsAvailable ? 'With documents' : 'Without documents'}${w.channel ? `<small>${esc(w.channel)}</small>` : ''}</dd></div><div><dt>Document collection</dt><dd>${wfTr(w.docStatus)}</dd></div><div><dt>Data entry</dt><dd>${wfTr(w.deStatus)}</dd></div>${wfDue(w) ? `<div><dt>SLA</dt><dd>${wfDueHtml(w)}</dd></div>` : ''}</dl>`;
  const stageCard = `<div class="card u-mb-gap"><div class="card-b">${wfStepper(w.stage, w.docsAvailable && !w.collectedById && !['tl', 'docs'].includes(w.stage))}${trackBar}${hold ? `<div class="callout warn u-mt-14px">${ic('circle-pause')}<div><b>Insufficiency:</b> ${esc(hold.body)}<div class="faint tiny">Raised by ${esc(hold.raisedBy)}. ${{ lead: 'With the Team Lead', crt: 'With CRT', client: 'Waiting for the customer', review: 'The client answered, CRT checks it', cleared: `Clearance received: ${esc(hold.answer || '')}` }[hold.status]}. The case goes on when the Team Lead resumes it.</div></div></div>` : ''}${w.returnReason ? `<div class="callout bad u-mt-14px">${ic('undo-2')}<div><b>Returned by ${esc(w.returnedBy || '')}:</b> ${esc(w.returnReason)}</div></div>` : ''}<div class="wf-next"><div class="grow"><p>${next}</p>${todo}</div><div class="row tight" style="flex-wrap:wrap">${acts}${can.complete ? (onlyDocs && !hold ? btn('Submit without the missing documents', { ic: 'circle-check', act: 'wfComplete', data: `${D} data-without="1"` }) : btn('Submit the case', { c: 'primary', ic: 'circle-check', act: 'wfComplete', data: D, dis: open > 0 || !!hold, title: open ? 'Finish the open items first' : '' })) : ''}</div></div></div></div>`;
  const docs = wfDocsCard(O, docDone, docNeed);
  const details = card('Candidate details', can.edit ? `<div class="form-grid" id="wfDet">${wfFields(O.fields, 'wd_', work)}${field('Remarks', ta({ id: 'wd_remarks', v: O.fields.remarks }), { full: true })}</div>` : `<dl class="kv">${WF_F.filter(([k]) => O.fields[k]).map(([k, l]) => `<dt>${l}</dt><dd>${esc(k === 'dob' ? fmtD(new Date(`${O.fields.dob}T00:00`)) : O.fields[k])}</dd>`).join('')}${O.fields.remarks ? `<dt>Remarks</dt><dd>${esc(O.fields.remarks)}</dd>` : ''}</dl>`, { foot: can.edit ? `<span class="faint tiny grow">${work ? 'Fields marked * are needed before the case can be submitted.' : ''}</span>${btn('Save details', { c: 'primary', act: 'wfSave', data: D })}` : '' });
  const forms = keys.length ? card('Check forms', `<div class="wf-forms">${keys.map(k => `<details ${formOk(k) ? '' : 'class="no"'}><summary>${ic(formOk(k) ? 'circle-check' : 'circle', 'sm')}<span>${esc(bvsCheck(k)[1])}</span>${tchip(formOk(k) ? 'Saved' : 'Open', formOk(k) ? 'ok' : 'warn')}</summary>${formOk(k) ? wfFormRows(c, k) : '<p class="faint small">Not filled yet.</p>'}${!formOk(k) && can.complete && keys.length > 1 ? `<p class="small">${btn('This check does not apply', { c: 'xs ghost', act: 'wfSkip', data: `${D} data-form="${k}"` })}</p>` : ''}</details>`).join('')}</div>`, { sub: `${keys.filter(formOk).length} of ${keys.length} saved`, act: w.stage === 'entry' && can.collect && pageCan(['checkforms', '', '', []]) ? btn('Fill check forms', { c: 'sm', ic: 'square-check-big', act: 'wfForms', data: D }) : '' }) : '';
  const mail = w.handover && WF.hand && WF.hand.handover.id === w.handover ? card('Client email', `<b class="small">${esc(WF.hand.handover.subject || '(no subject)')}</b><p class="faint tiny">${esc(WF.hand.handover.fromName || WF.hand.handover.fromAddr || '')} · ${wfWhen(WF.hand.handover.receivedAt)}</p>${WF.hand.handover.note ? `<p class="small u-mt-6px">“${esc(WF.hand.handover.note)}” — ${esc(WF.hand.handover.sentBy)}</p>` : ''}<div class="u-mt-6px">${wfAtts(WF.hand)}</div>`, { act: btn('Read email', { c: 'sm', ic: 'mail', act: 'wfMail', data: `data-id="${w.handover}"` }) }) : '';
  const contact = work || w.contacts ? card('Contact with the candidate', `<p class="small">${w.contacts ? `${wfPl(w.contacts, 'time')} · last: <b>${esc(w.lastContact)}</b>, ${wfWhen(w.lastContactAt)}` : 'Not contacted yet.'}</p><p class="small u-mt-6px">${O.fields.contact ? `<a href="tel:+91${esc(O.fields.contact)}">${esc(O.fields.contact)}</a>` : ''}${O.fields.contact && O.fields.email ? ' · ' : ''}${esc(O.fields.email)}</p>`, { act: work && can.collect ? btn('Record contact', { c: 'sm', ic: 'phone-call', act: 'wfContact', data: D }) : '' }) : '';
  const who = card('Who did what', `<dl class="kv">${[['Entered by CRT', w.createdBy, w.createdAt], ['Shared by', w.sharedBy, w.sharedAt], ['Assigned to', w.assignedName, w.assignedAt], ['Assigned by', w.assignedBy, null], ['Documents collected by', w.collectedBy, w.collectedAt], ['Data entry submitted by', w.completedBy, w.completedAt], ['QC cleared by', w.qcBy, w.qcAt], ['Last change', w.updatedBy, w.updatedAt]].filter(x => x[1]).map(([l, n, t]) => `<dt>${l === 'Entered by CRT' && w.source === 'Batch' ? 'Created by' : l}</dt><dd>${esc(n)}${t ? `<div class="faint tiny">${wfWhen(t)}</div>` : ''}</dd>`).join('')}</dl>`);
  const hist = card('Activity history', `<div class="timeline">${O.events.map(e => `<div class="tl ${/Returned|missing|removed/i.test(e.action) ? 'warn' : /Verified|All documents|completed/i.test(e.action) ? 'ok' : ''}"><div class="row between" style="gap:8px"><b class="small">${esc(e.action)}</b><time>${wfWhen(e.at)}</time></div>${e.note ? `<p class="small">${esc(e.note)}</p>` : ''}<p class="faint tiny">${esc(e.byName)}</p></div>`).join('')}</div>`, { sub: wfPl(O.events.length, 'entry').replace('entrys', 'entries') });
  return `${head(esc(w.name), '', back).replace(/<h1>[\s\S]*?<\/h1>[\s\S]*?<\/div>/, `<h1>${esc(w.name)}</h1><p>${w.id} · ${esc(w.clientName || w.client)}${w.task || w.batch ? ` · ${esc(w.task || w.batch)}` : ''}</p></div>`)}${stageCard}<div class="wf-cols"><div class="col u-gap-gap">${w.stage === 'docs' ? (O.files.length ? docs + wfSteps(O) : wfSteps(O) + docs) + (can.edit ? `<details class="card wf-fold"><summary>Candidate details<small>Can be filled now or at data entry</small></summary>${details}</details>` : details) : w.stage === 'entry' ? docs + details + forms : (O.checks.length ? wfChecksCard(O) : '') + details + docs + (work || O.checks.length ? '' : forms)}</div><div class="col u-gap-gap">${cdCard(O)}${mail}${w.stage === 'docs' ? '' : contact}${who}${hist}</div></div>`;
}
ACT.wfMore = el => menu(el, WF.more);
const wfRe = async m => { if (m) toast(m); WF.lists = {}; await wfOpenLoad(); wfPoll(); };

ACT.wfSave = async el => {
  const id = el.dataset.id, f = { ...wfRead('wd_'), remarks: $('#wd_remarks').value }; el.disabled = true;
  try { await wfFlush(); const r = await wfApi(`/candidates/${id}`, 'PUT', { fields: f }); wfTake(r.record); await wfRe('Details saved'); }
  catch (e) { el.disabled = false; if (e.body && e.body.fields) wfShowErr('wd_', e.body.fields, $('#wfDet')); toast(esc(e.message), 'warn'); }
};
/* typed details are not lost when another action on the page reloads it */
const wfDirty = () => { const O = WF.open; if (!O || !O.can || !O.can.edit || !$('#wfDet')) return false; const f = { ...wfRead('wd_'), remarks: $('#wd_remarks').value }; return Object.keys(f).some(k => String(f[k]).trim() !== String(O.fields[k] || (k === 'country' ? 'India' : '')).trim()); };
const wfGuard = fn => async (el, e) => { if (wfDirty()) { toast('Save the candidate details first — they have changes', 'warn'); $('[data-act="wfSave"]')?.focus(); return; } return fn(el, e); };
ACT.wfShare = wfGuard(async el => { el.disabled = true; try { await wfApi('/share', 'POST', { ids: [el.dataset.id] }); await wfRe('Shared with Data Entry'); } catch (e) { el.disabled = false; wfErr(e); } });
{ const a = ACT.wfAssign; ACT.wfAssign = wfGuard(a); }
ACT.wfUp = async el => {
  const { id, key } = el.dataset, fs = [...el.files].filter(key === 'doc:unsorted' ? deOkAny : baOkFile); el.value = ''; if (!fs.length) return;
  if (wfDirty()) { toast('Save the candidate details first — they have changes', 'warn'); return; }
  let n = 0; for (const f of fs) { try { const r = await SQ_BRIDGE.api('/documents', { method: 'POST', body: { cand: id, check: key, name: f.name, type: f.type, data: await deFileData(f) } }); n += r.files || 1; if (r.skipped && r.skipped.length) toast(`Left out, not a PDF or image: ${esc(r.skipped.join(', '))}`, 'warn'); } catch (e) { toast(`${esc(f.name)}: ${esc(e.message)}`, 'bad'); } }
  await wfRe(n ? `${wfPl(n, 'file')} uploaded` : '');
};
ACT.wfFileDel = wfGuard(async el => cstConfirm('Remove file?', 'The document is pending again when it has no other file.', 'Remove', async () => { try { await SQ_BRIDGE.api(`/documents/${el.dataset.id}`, { method: 'DELETE' }); await wfRe('File removed'); } catch (e) { wfErr(e); } }, { icon: 'trash-2' }));
ACT.wfDocMenu = wfGuard(async el => {
  const { id, key, st } = el.dataset, d = `data-id="${id}" data-key="${esc(key)}"`, files = (WF.hand && WF.open.cand.handover === WF.hand.handover.id ? WF.hand.files : []).filter(f => f.stored && deMailOk(f));
  menu(el, [...(files.length ? [{ h: 'Use an attachment of the email' }, ...files.slice(0, 12).map(f => ({ l: esc(f.name), ic: 'paperclip', act: 'wfFromMail', data: `${d} data-file="${f.id}"` }))] : []), ...(st === 'Received' ? [] : [{ h: 'Status' }, { l: 'Pending', ic: 'clock', act: 'wfDocSt', data: `${d} data-v="Pending"`, on: st === 'Pending' }, ...(WF.open.can.waive ? [{ l: 'Not needed…', ic: 'circle-x', act: 'wfDocSt', data: `${d} data-v="Not needed"`, on: st === 'Not needed' }] : [])]), ...(WF.open.can.waive && wfCan('assign') ? [{ h: 'For this case' }, ...DE_RULES.map(([v, l]) => ({ l, ic: v === 'must' ? 'star' : 'circle', act: 'deRuleOne', data: `${d} data-v="${v}"`, on: (WF.open.docs.find(x => x.key === key) || {}).rule === v }))] : [])]);
});
ACT.wfFromMail = async el => { const { id, key, file } = el.dataset; closeAll(true); try { await wfApi(`/candidates/${id}/documents/${encodeURIComponent(key)}/from-email`, 'POST', { file: +file }); await wfRe('Taken from the email'); } catch (e) { wfErr(e); } };
ACT.wfDocSt = el => {
  const { id, key, v } = el.dataset, put = async remark => { try { await wfApi(`/candidates/${id}/documents/${encodeURIComponent(key)}`, 'PUT', { status: v, remark }); await wfRe(`Marked as ${v.toLowerCase()}`); } catch (e) { wfErr(e); } };
  closeAll(true); if (v === 'Not needed') reasonDlg('Document not needed', 'The candidate can go on without this document. The reason is kept in the history.', 'Mark as not needed', put, { label: 'Reason' }); else put('');
};
ACT.wfContact = wfGuard(el => { const id = el.dataset.id;
  modal('Record contact', `<div class="form-grid">${field('How', sel(['Call', 'WhatsApp', 'Email', 'SMS'], { id: 'wcH' }))}${field('What happened', sel(['Spoke · will send documents', 'Spoke · needs more time', 'No answer', 'Switched off / not reachable', 'Wrong number', 'Message sent', 'Refused'], { id: 'wcR' }))}${field('Note', ta({ id: 'wcN' }), { full: true })}</div>`, { foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Record contact', { c: 'primary', act: 'wfContactGo' })}` });
  ACT.wfContactGo = async b => { b.disabled = true; try { await wfApi(`/candidates/${id}/contact`, 'POST', { how: $('#wcH').value, result: $('#wcR').value, note: $('#wcN').value }); closeAll(true); await wfRe('Contact recorded'); } catch (e) { b.disabled = false; wfErr(e); } }; });
ACT.wfForms = wfGuard(el => { const c = CANDS.find(x => x.id === el.dataset.id); if (!c) return; S.cfClient = c.client; S.cfBatch = c.batchId || '-'; S.cand = c.id; S.tab.cform = null; S.cfPick = false; S.wfBackTo = c.id; go('checkforms'); });
ACT.wfComplete = wfGuard(el => { if (el.dataset.without) reasonDlg('Submit without the missing documents', `Missing and mandatory: <b>${esc(WF.open.left.documents.join(', '))}</b>. The checks start with what is there. The upload link stays open for the candidate.`, 'Submit the case', why => wfCompleteGo(el, why), { label: 'Reason' }); else return wfCompleteGo(el, ''); });
const wfCompleteGo = async (el, without) => { el.disabled = true; try { await wfFlush(); const r = await wfApi(`/candidates/${el.dataset.id}/complete`, 'POST', { without }); wfTake(r.record); await wfRe(`${esc(r.record.d.name)} submitted · the checks are with the verification teams`); } catch (e) { el.disabled = false; toast(esc(e.message), 'warn'); wfOpenLoad(); } };
/* how the case was received: the documents came after all, or some are missing */
ACT.wfReceived = wfGuard(el => {
  const { id, on } = el.dataset, put = async note => { try { await wfApi(`/candidates/${id}/received`, 'POST', { documents: on === '1', note }); await wfRe(on === '1' ? 'Received with documents' : 'Moved to document collection'); } catch (e) { wfErr(e); } };
  if (on === '1') cstConfirm('Documents received from the client?', 'The case then skips document collection and goes to the data entry batch.', 'Documents received', () => put(''), { icon: 'file-check', danger: false });
  else reasonDlg('Documents missing', 'The case goes to the Data Entry Team Lead for document collection.', 'Collect the documents', put, { label: 'Which documents are missing' });
});
ACT.wfReturn = wfGuard(() => { const O = WF.open, col = O.can.returnDocs; reasonDlg(col ? 'Return for document collection' : 'Return to CRT', col ? `${esc(O.cand.collectedBy || 'The collector')} gets the candidate back with your reason.` : 'CRT gets the candidate back with your reason.', col ? 'Return' : 'Return to CRT', async why => { try { await wfApi(`/candidates/${O.cand.id}/return`, 'POST', { reason: why }); await wfRe(col ? 'Returned for document collection' : 'Returned to CRT'); } catch (e) { wfErr(e); } }, { label: 'What must be corrected' }); });

/* ================================================================ add a candidate (CRT, no email needed) ================================================================ */
const WF_VIA = ['Email', 'Client Portal', 'BGV Portal'];
const WF_FIRST = ['first', 'last', 'contact', 'email', 'emp'];
ACT.wfAdd = el => {
  const z = WF.zip = el && el.zip || null, h = el && el.dataset && el.dataset.hand && WF.hand ? WF.hand.handover : null, cls = baClients(), D = h ? `data-hand="${h.id}"` : '';
  if (!cls.length) { toast('Add a client in User Management → Client Master first', 'warn'); return; }
  modal('Add candidate', `<div id="wfAdd"><fieldset class="pt-way wa-way"><legend class="sr-only">Documents</legend><label><input type="radio" name="waDocs" value="1" data-change="wfAddWay"><span><b>With documents</b><small>The client sent the documents. The case goes straight to data entry.</small></span></label><label><input type="radio" name="waDocs" value="0" data-change="wfAddWay"><span><b>Without documents</b><small>Data Entry collects them from the candidate.</small></span></label></fieldset>
     <div id="waRest" hidden><div class="form-grid u-mt-14px" id="waF">${field('Client', sel(cls.map(c => [c.code, c.name]), { id: 'waClient', ph: 'Choose the client', v: h ? h.client : '', attr: `data-change="wfAddClient" ${h ? 'disabled' : ''}` }), { req: true })}${h ? '' : field('Received through', sel(WF_VIA, { id: 'waVia', v: 'Email' }))}${wfFields({}, 'wa_', false, {}, WF_FIRST).replace(/(for="wa_emp"[^>]*>|<label>)(Client employee code)/, '$1Employee code (optional)')}
       <div class="field full" id="waFilesF" hidden><label for="waFiles">Documents</label><input class="input" type="file" id="waFiles" multiple accept="application/pdf,image/*,.zip"><span class="hint">All files together: PDFs, photos or one ZIP. Data Entry sorts them.</span></div></div>
     <details class="wa-more"><summary>Checks: <span id="waCkN">choose the client first</span></summary><div id="waCk"></div></details>
     <details class="wa-more"><summary>More details <span class="faint">(optional, Data Entry fills them)</span></summary><div class="form-grid">${wfFields({}, 'wa_', false, {}, null, WF_FIRST)}${field('Remarks', ta({ id: 'wa_remarks' }), { full: true })}</div></details></div>
     <div id="waDup"></div><p class="small" id="waErr" role="alert" style="color:var(--bad)"></p></div>`,
    { size: 'lg', sub: h ? `From the email “${esc(h.subject || '')}”` : '', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Save for later', { act: 'wfAddGo', data: `data-share="0" ${D}`, dis: true })}${btn('Save and share with Data Entry', { c: 'primary', ic: 'send', act: 'wfAddGo', data: `data-share="1" ${D}`, dis: true })}` });
  if (z) { $('#waClient').value = z.client; $('#waClient').disabled = true; if ($('#waVia')) $('#waVia').value = 'BGV Portal'; const w = $('input[name="waDocs"][value="1"]'); w.checked = true; $('input[name="waDocs"][value="0"]').disabled = true; $('#wa_first').value = z.first; $('#wa_last').value = z.last; ACT.wfAddWay(); $('#waFilesF').hidden = true; $('.modal .m-f [data-share="0"]').remove(); $('.modal .m-f [data-share="1"]').textContent = 'Add candidate'; $('.wa-way').hidden = true; $('#waF').insertAdjacentHTML('beforeend', `<div class="field full"><p class="small">${ic('archive', 'sm')} ${wfPl(z.files.length, 'document')} from <b>${esc(z.name)}</b> will be added to the case.</p></div>`); }
  ACT.wfAddClient({ value: h ? h.client : z ? z.client : '' });
};
document.addEventListener('input', e => { const x = e.target.closest && e.target.closest('#wfAdd .field.bad'); if (x) { x.classList.remove('bad'); x.querySelector('.err')?.remove(); } });
const waWith = () => ($('input[name="waDocs"]:checked') || {}).value === '1';
ACT.wfAddWay = () => { $('#waRest').hidden = false; $('#waFilesF').hidden = !waWith(); cstErrClear($('#waF')); $('#waErr').textContent = ''; $$('.modal .m-f .btn[data-act="wfAddGo"]').forEach(b => { b.disabled = false; }); const c = $('#waClient'); (c.value ? $('#wa_first') : c).focus(); };
ACT.wfAddClient = el => { const L = CLIENT_CHECKS[el.value] || [], rest = BVS_CHECKS.map(x => x[0]).filter(k => !L.includes(k)), box = (k, on) => `<label class="check"><input type="checkbox" class="wa-ck" data-change="wfAddCk" value="${k}" ${on ? 'checked' : ''}> ${esc(bvsCheck(k)[1])}</label>`;
  $('#waCk').innerHTML = !el.value ? '' : L.length ? `<div class="ap-cks">${L.map(k => box(k, 1)).join('')}</div><p class="small u-mt-14px"><b>Add-on checks</b> <span class="faint">asked for this candidate only</span></p><div class="ap-cks">${rest.map(k => box(k)).join('')}</div>` : `<div class="callout warn">${ic('triangle-alert')}<div>This client has no checks set up yet. You can still enter the candidate; the checks are added when the Team Lead assigns it — set them up in Client Master → Assigned checks before.</div></div>`; ACT.wfAddCk(); };
ACT.wfAddCk = () => { const c = $('#waClient').value, L = $$('.wa-ck:checked').map(x => bvsCheck(x.value)[1].replace(/ Check$/, '')); $('#waCkN').textContent = !c ? 'choose the client first' : L.length ? L.join(', ') : 'none set up for this client'; };
const wfDupHtml = (warns, id) => `<div class="callout warn u-mt-3">${ic('copy')}<div class="grow"><b>This person may already exist:</b> ${warns.map(d => `${esc(d.name)} (${d.id}, ${esc((clientBy(d.client) || {}).name || d.client)}) — ${esc(d.why)}`).join('; ')}<div class="u-mt-6px">${field('Reason to add anyway', `<input class="input" id="${id}" maxlength="500" placeholder="e.g. Applied at another client">`, { req: true })}</div></div></div>`;
ACT.wfAddGo = async el => {
  const client = $('#waClient').value, share = el.dataset.share === '1'; $('#waErr').textContent = '';
  if (!client) { cstErr($('#waClient'), 'Choose the client'); $('#waClient').focus(); return; }
  const withDocs = waWith(), files = withDocs ? [...$('#waFiles').files] : []; if (files.some(f => !deOkAny(f))) return;
  if (!withDocs) { let bad = 0; [['wa_contact', 'Enter the mobile number'], ['wa_email', 'Enter the email ID: the upload link goes there']].forEach(([id, m]) => { const x = $(`#${id}`); if (!x.value.trim()) { cstErr(x, m); bad = 1; } }); if (bad) return; }
  const ck = wfChecks(client, (CLIENT_CHECKS[client] || []).length ? $$('.wa-ck:checked').map(x => x.value) : []), btns = $$('.modal .m-f .btn'); btns.forEach(b => { b.disabled = true; });
  try {
    await wfFlush();
    const r = await wfApi('/candidates', 'POST', { client, fields: { ...wfRead('wa_'), remarks: $('#wa_remarks').value }, checks: ck, req: wfReq(ck), docsAvailable: withDocs, channel: ($('#waVia') || {}).value || null, share: share && !files.length && !WF.zip, zip: WF.zip ? WF.zip.id : null, handover: +el.dataset.hand || null, dupReason: ($('#waWhy') || {}).value || '' });
    wfTake(r.record); const id = r.record.k, name = esc(r.record.d.name); let failed = 0;
    /* the files first, then the case goes on: Data Entry never sees it without them */
    for (const [i, f] of files.entries()) { $('#waErr').textContent = `Uploading ${f.name} (${i + 1} of ${files.length})…`; try { await SQ_BRIDGE.api('/documents', { method: 'POST', body: { cand: id, check: 'doc:unsorted', name: f.name, type: f.type || 'application/zip', data: await deFileData(f) } }); } catch (e) { failed++; toast(`${esc(f.name)}: ${esc(e.message)}`, 'bad'); } }
    if (WF.zip) try { await wfApi(`/client-zips/${WF.zip.id}/to-case`, 'POST', { cand: id, files: WF.zip.files }); CZ.one = null; } catch (e) { failed++; toast(esc(e.message), 'bad'); }
    const own = WF.zip && r.record.d.wfStage === 'entry';             // added by the member who has the ZIP file
    if ((files.length || WF.zip) && share && !failed && !own) await wfApi('/share', 'POST', { ids: [id] });
    closeAll(true); WF.hand = null; if (failed) { toast(`${name} is saved, but not shared: ${wfPl(failed, 'file')} could not be uploaded`, 'warn'); WF.lists = {}; wfGo(id, 'crt'); return; }
    toast(`${name} added${own ? ' to your data entry' : WF.zip ? ', ready for a data entry batch' : share ? ' and shared with Data Entry' : ''}`); wfReload();
  } catch (e) {
    btns.forEach(b => { b.disabled = false; }); const b = e.body || {}, f = b.rows && b.rows[0];
    if (b.warns && b.warns[0]) { $('#waDup').innerHTML = wfDupHtml(b.warns[0], 'waWhy'); $('#waWhy').focus(); }
    if (f) wfShowErr('wa_', f, $('#waF')); $('#waErr').textContent = e.message;
  }
};

/* ================================================================ the client's email ================================================================ */
const wfAtts = H => (H.files.length ? `<div class="wf-att">${H.files.map(f => (f.stored ? `<a href="${SQ_BRIDGE.apiUrl(`/workflow/handovers/${H.handover.id}/files/${f.id}`)}" target="_blank" rel="noopener">${ic('paperclip', 'sm')}<span>${esc(f.name)}</span><small>${zmSize(f.size)}</small></a>` : `<span class="no" title="${esc(f.error || '')}">${ic('triangle-alert', 'sm')}<span>${esc(f.name)}</span><small>not copied</small></span>`)).join('')}</div>` : '<p class="faint small">No attachments.</p>');
ACT.wfMail = el => wfMailOpen(+el.dataset.id);
async function wfMailOpen(id) {
  let H; try { H = await wfApi(`/handovers/${id}`); } catch (e) { return wfErr(e); } WF.hand = H;
  const h = H.handover, lead = wfCan('assign'), crt = wfCan('mail'), wait = H.candidates.filter(c => c.stage === 'tl'), ready = H.candidates.filter(c => c.stage === 'collected');
  drawer(esc(h.subject || '(no subject)'), `<dl class="kv u-mb-3"><dt>From</dt><dd>${esc(h.fromName || '')} &lt;${esc(h.fromAddr || '')}&gt;</dd><dt>To</dt><dd>${esc(h.to || '—')}</dd>${h.cc ? `<dt>Cc</dt><dd>${esc(h.cc)}</dd>` : ''}<dt>Received</dt><dd>${wfWhen(h.receivedAt)}</dd><dt>Client</dt><dd>${esc(h.clientName || h.client || '—')}</dd><dt>Sent on</dt><dd>${esc(h.sentBy)} → ${esc(h.sentToName || 'any Team Lead')} · ${wfWhen(h.sentAt)}</dd></dl>
    ${h.status === 'Returned' ? `<div class="callout bad u-mb-3">${ic('undo-2')}<div><b>Returned to CRT:</b> ${esc(h.statusNote || '')}</div></div>` : ''}${h.note ? `<div class="callout u-mb-3">${ic('message-square')}<div><b>Note from CRT:</b> ${esc(h.note)}</div></div>` : ''}
    <h3 class="rb-h">Attachments (${H.files.length})</h3>${wfAtts(H)}
    <h3 class="rb-h row between"><span>Candidates (${H.candidates.length})</span>${crt || lead ? btn('Add candidate', { c: 'sm', ic: 'user-plus', act: 'wfAdd', data: `data-hand="${h.id}"` }) : ''}</h3>${H.candidates.length ? `<div class="list wf-cl">${H.candidates.map(c => `<div class="li" data-act="wfOpen" data-id="${c.id}" role="button" tabindex="0"><div class="meta"><b>${esc(c.name)}</b><small>${esc([c.mobile, c.email].filter(Boolean).join(' · '))}</small></div>${wfChip(c.stage)}</div>`).join('')}</div>` : '<p class="faint small">No candidates entered from this email yet.</p>'}
    <h3 class="rb-h">Email</h3><div class="wf-mail">${h.html ? zmFrame(h.html, `wf${h.id}`) : `<pre class="zm-text">${esc(h.text || '')}</pre>`}</div>
    <h3 class="rb-h">History</h3><div class="timeline">${H.events.map(e => `<div class="tl"><div class="row between"><b class="small">${esc(e.action)}</b><time>${wfWhen(e.at)}</time></div>${e.note ? `<p class="small">${esc(e.note)}</p>` : ''}<p class="faint tiny">${esc(e.byName)}</p></div>`).join('')}</div>`,
    { wide: true, sub: `${h.code} · ${h.status}`, foot: `${lead && h.status === 'Sent' ? btn('Return to CRT', { ic: 'undo-2', act: 'wfHand', data: `data-id="${h.id}" data-op="return"` }) : ''}${lead && h.status === 'Sent' && H.candidates.length && !wait.length && !ready.length ? btn('Close email', { ic: 'circle-check', act: 'wfHand', data: `data-id="${h.id}" data-op="close"` }) : ''}<span style="flex:1"></span>${crt && h.status === 'Returned' ? btn('Send again', { c: 'primary', ic: 'send', act: 'wfHand', data: `data-id="${h.id}" data-op="resend"` }) : ''}${lead && wait.length ? btn(`Assign ${wfPl(wait.length, 'candidate')} for document collection`, { c: ready.length ? '' : 'primary', ic: 'user-check', act: 'wfHandAssign', data: 'data-st="tl"' }) : ''}${lead && ready.length ? btn(`Create batch of ${ready.length}`, { c: 'primary', ic: 'layers', act: 'wfHandAssign', data: 'data-st="collected"' }) : ''}` });
  zmFitFrames();
}
ACT.wfHandAssign = el => { const w = WF.hand.candidates.filter(c => c.stage === el.dataset.st); WF.lists.tl = { rows: [...((WF.lists.tl || {}).rows || []).filter(r => !w.some(x => x.id === r.id)), ...w] }; wfAssignDlg(w.map(c => c.id)); };
ACT.wfHand = el => { const { id, op } = el.dataset, run = async note => { try { await wfApi(`/handovers/${id}/${op}`, 'POST', { note }); closeAll(true); toast({ return: 'Email returned to CRT', close: 'Email closed', resend: 'Sent to the Team Lead again' }[op]); wfReload(); } catch (e) { wfErr(e); } };
  if (op === 'close') run(''); else reasonDlg(op === 'return' ? 'Return email to CRT' : 'Send to the Team Lead again', op === 'return' ? 'CRT sees the email under “returned” with your note.' : 'Say what was added or corrected.', op === 'return' ? 'Return to CRT' : 'Send again', run, { label: op === 'return' ? 'What is missing' : 'Note' }); };

/* ================================================================ Inbox → Send to Team Lead ================================================================ */
{
  const orig = zmReaderHtml;
  zmReaderHtml = () => {
    const h = orig(); if (!wfLive() || !wfCan('mail') || !ZM.read || !ZM.read.messages) return h;
    const m = [...ZM.read.messages].reverse().find(x => x.dir === 'in'); if (!m) return h;
    const st = WF.mail && WF.mail.id === m.id ? WF.mail : null; if (!st) { WF.mail = { id: m.id }; wfApi(`/mail/${m.id}`).then(r => { if (WF.mail.id === m.id) { WF.mail = { id: m.id, ...r, ok: 1 }; zmPaint('reader'); } }).catch(() => {}); }
    const bar = st && st.handover ? `<div class="wf-sent">${ic('circle-check', 'sm')}<span>Sent to the Team Lead by <b>${esc(st.handover.by)}</b> · ${wfWhen(st.handover.at)}</span><button class="btn sm" data-act="wfMail" data-id="${st.handover.id}">Open</button></div>`
      : st && st.watch && st.watch.status !== 'open' ? `<div class="wf-sent">${ic('circle-check', 'sm')}<span>${esc(st.watch.action)} by <b>${esc(st.watch.by || '')}</b> · ${wfWhen(st.watch.at)}${st.watch.note ? ` · ${esc(st.watch.note)}` : ''}</span><button class="btn sm" data-act="wfSend" data-id="${m.id}">Send to Team Lead</button></div>`
      : `<div class="wf-sent do">${ic(st && st.watch ? 'flag' : 'send', 'sm')}<span>${st && st.watch ? '<b>This client email needs an action.</b>' : 'Candidates for verification in this email?'}</span>${st && st.watch ? `<button class="btn sm" data-act="mcNone" data-id="${st.watch.id}">No action needed</button>` : ''}<button class="btn sm primary" data-act="wfSend" data-id="${m.id}">${ic('send', 'sm')}Send to Team Lead</button></div>`;
    return h.replace('<div class="mb-scroll">', `${bar}<div class="mb-scroll">`);
  };
}
/* read "Name: … Mobile: … Email: …" from the email so CRT only has to check it */
function wfGuess(text, skip) {
  const out = []; let c = null; const push = () => { if (c && c.first) out.push(c); };
  String(text || '').split(/\r?\n|\s{3,}|\s\|\s/).map(x => x.replace(/^[\s>*•\-\d.)]+(?=[A-Za-z])/, '').trim()).forEach(l => {
    let m;
    if ((m = /^(?:candidate(?:['’]s)?\s*name|full\s*name|employee\s*name|name(?:\s*of\s*(?:the\s*)?(?:candidate|employee))?)\s*[:\-–]\s*([A-Za-z][A-Za-z .'-]{1,80})/i.exec(l))) { push(); const p = m[1].replace(/\b(mobile|phone|email|contact|dob).*$/i, '').trim().replace(/^(mr|mrs|ms|dr)\.?\s+/i, '').split(/\s+/); c = { first: p[0], last: p.slice(1).join(' ') }; }
    if (!c) return;
    if (!c.contact && (m = /(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})\b/.exec(l))) c.contact = m[1].replace(/\D/g, '');
    if (!c.email && (m = /[\w.+-]+@[\w-]+\.[\w.-]+\w/.exec(l)) && !skip.has(m[0].toLowerCase())) c.email = m[0].toLowerCase();
    if (!c.emp && (m = /^(?:employee|emp)\.?\s*(?:id|code|no)\.?\s*[:\-–]\s*([\w/-]{2,40})/i.exec(l))) c.emp = m[1];
  });
  push(); return out.slice(0, 50);
}
const WFS = { rows: [], m: null };
const wfRowHtml = (r, i) => `<div class="wf-row" data-i="${i}"><span class="wf-n">${i + 1}</span><div class="wf-rg">${[['first', 'First name *'], ['last', 'Last name'], ['contact', 'Mobile'], ['email', 'Email'], ['emp', 'Employee code']].map(([k, l]) => `<div class="field"><label for="ws${i}_${k}">${l}</label><input class="input sm" id="ws${i}_${k}" value="${esc(r[k] || '')}" autocomplete="off"></div>`).join('')}<label class="check small"><input type="checkbox" id="ws${i}_docs" ${r.docs !== false && WFS.m.attachments.length ? 'checked' : ''}> Documents are in this email</label></div><button type="button" class="btn xs ghost icon" data-act="wfRowDel" data-i="${i}" title="Remove" aria-label="Remove candidate ${i + 1}">${ic('trash-2', 'sm')}</button><div class="wf-dup" id="ws${i}_dup">${r.warn ? wfDupHtml(r.warn, `ws${i}_why`) : ''}</div></div>`;
const wfRowsRead = () => { WFS.rows = WFS.rows.map((r, i) => { const g = k => ($(`#ws${i}_${k}`) || {}).value || ''; return { ...r, first: g('first'), last: g('last'), contact: g('contact'), email: g('email'), emp: g('emp'), docs: ($(`#ws${i}_docs`) || {}).checked, why: g('why') }; }); };
const wfRowsPaint = () => { $('#wsRows').innerHTML = WFS.rows.map(wfRowHtml).join('') || '<p class="faint small">No candidates yet. Add them now, or let the Team Lead enter them from the email.</p>'; WFS.rows.forEach((r, i) => { const w = $(`#ws${i}_why`); if (w) w.value = r.why || ''; }); const n = $('#wsN'); if (n) n.textContent = WFS.rows.length; if ($('#wsTally')) wsTally(); };
ACT.wfSend = async el => {
  const m = ZM.read.messages.find(x => x.id === +el.dataset.id); if (!m) return; WFS.m = m;
  let P; try { P = await wfPeople(); } catch (e) { return wfErr(e); }
  const from = String(m.fromAddr || '').toLowerCase(), dom = from.split('@')[1], cls = baClients();
  const cu = cstAll().find(c => (c.contacts || []).some(x => String(x.email).toLowerCase() === from)), cl = cu ? cu.code : (cls.find(c => (c.domains || []).includes(dom) && !/^(gmail|yahoo|outlook|hotmail|rediffmail)\./.test(dom)) || {}).code || '';
  const text = m.text || (() => { const d = document.createElement('div'); d.innerHTML = SQ_BRIDGE.sanitize(String(m.html || '').replace(/<(br|\/p|\/div|\/tr|\/li|\/td)[^>]*>/gi, '\n')); return d.textContent; })();
  WFS.rows = wfGuess(text, new Set([from])); const got = WFS.rows.length; if (!got) WFS.rows = [{}];
  modal('Send to Team Lead', `<div class="wf-src">${ic('mail')}<div class="grow"><b>${esc(m.subject || '(no subject)')}</b><small>${esc(m.fromName || m.fromAddr || '')} · ${zmFull(m.at)}</small></div><span class="small">${m.attachments.length ? `${ic('paperclip', 'sm')} ${wfPl(m.attachments.length, 'attachment')}` : 'No attachments'}</span></div><p class="faint small u-mb-3">The whole email and its attachments go to the Team Lead and stay with the candidates.</p>
    <div class="form-grid">${field('Client', sel(cls.map(c => [c.code, c.name]), { id: 'wsClient', ph: 'Choose the client', v: cl }), { req: true, hint: cl ? (cu ? 'Recognised from the sender’s address' : 'Recognised from the sender’s email domain') : 'The sender is not a registered contact of a client' })}${field('Team Lead', sel([['', 'Any Team Lead'], ...P.leads.map(p => [String(p.id), `${p.name} · ${p.role}${p.away ? ' (on leave)' : ''}`])], { id: 'wsTo' }))}</div>
    <div class="form-grid u-mt-14px">${field('Cases in this email', inp({ id: 'wsCases', t: 'number', v: '', ph: 'How many did the client send?' }), { req: true, hint: 'Square compares it with the cases entered, so none is missed' })}${field('Stopped or not to be started', inp({ id: 'wsHeld', t: 'number', v: '', ph: '0' }), { hint: 'Stop check, duplicate … Leave empty when there are none' })}<div class="field full" id="wsHeldN" hidden><label for="wsHeldNote">Which cases are stopped, and why *</label><input class="input" id="wsHeldNote" maxlength="500"></div></div><p class="small" id="wsTally" role="status"></p>
    <h3 class="rb-h row between u-mt-14px"><span>Candidates in this email (<span id="wsN"></span>)</span>${btn('Add candidate', { c: 'sm', ic: 'plus', act: 'wfRowAdd' })}</h3>${got ? `<p class="small u-mb-10px">${ic('info', 'sm')} Read from the email text — please check every name and number.</p>` : ''}<div id="wsRows"></div>
    <div class="u-mt-3">${field('Note for the Team Lead', ta({ id: 'wsNote', ph: 'e.g. Urgent — joining on the 5th' }), { full: true })}</div><p class="small" id="wsErr" role="alert" style="color:var(--bad)"></p>`,
    { size: 'lg', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Send to Team Lead', { c: 'primary', ic: 'send', act: 'wfSendGo' })}` });
  wfRowsPaint(); $('#wsCases').addEventListener('input', wsTally); $('#wsHeld').addEventListener('input', wsTally);
};
/* sent by the client against entered here */
const wsTally = () => { const c = +($('#wsCases') || {}).value || 0, h = +($('#wsHeld') || {}).value || 0, n = $$('.wf-row').filter(r => $$('input:not([type=checkbox])', r).some(x => x.value.trim())).length, left = c - h - n, el = $('#wsTally'); if (!el) return; $('#wsHeldN').hidden = !h; el.innerHTML = !c ? '' : left > 0 ? `<span style="color:var(--warn)">${wfPl(left, 'case')} of ${c} not entered yet. You can send now and add the rest later; the email stays marked until the numbers match.</span>` : left < 0 ? '<span style="color:var(--bad)">More candidates than cases. Check the number.</span>' : `<span style="color:var(--ok)">All ${c} accounted for.</span>`; };
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('.wf-row')) wsTally(); });
ACT.wfRowAdd = () => { wfRowsRead(); WFS.rows.push({}); wfRowsPaint(); $(`#ws${WFS.rows.length - 1}_first`)?.focus(); };
ACT.wfRowDel = el => { wfRowsRead(); WFS.rows.splice(+el.dataset.i, 1); wfRowsPaint(); };
ACT.wfSendGo = async el => {
  wfRowsRead(); $('#wsErr').textContent = ''; const client = $('#wsClient').value; if (!client) { cstErr($('#wsClient'), 'Choose the client'); $('#wsClient').focus(); return; }
  if ($('#wsCases').value === '') { cstErr($('#wsCases'), 'Enter how many cases the client sent (0 if none)'); $('#wsCases').focus(); return; }
  const used = WFS.rows.map((r, i) => [r, i]).filter(([r]) => [r.first, r.last, r.contact, r.email, r.emp].some(x => String(x || '').trim())), ck = wfChecks(client), req = wfReq(ck); el.disabled = true;
  try {
    await wfFlush();
    const r = await wfApi('/handovers', 'POST', { mail: WFS.m.id, client, to: +$('#wsTo').value || null, note: $('#wsNote').value, cases: $('#wsCases').value, held: +$('#wsHeld').value || 0, heldNote: $('#wsHeldNote').value, candidates: used.map(([x]) => ({ fields: { first: x.first, last: x.last, contact: x.contact, email: x.email, emp: x.emp }, checks: ck, req, docsAvailable: x.docs, dupReason: x.why })) });
    SQ_BRIDGE.merge('CANDS', r.records); closeAll(true); WF.mail = null; WF.lists = {}; deskStale(); if (S.route === 'mail-check') rerender(); else zmPaint('reader'); wfPoll();
    toast(`Sent to the Team Lead · ${r.code} · ${wfPl(r.records.length, 'candidate')}${r.missing.length ? ` · not copied: ${esc(r.missing.join(', '))}` : ''}`, r.missing.length ? 'warn' : 'ok');
  } catch (e) {
    el.disabled = false; const b = e.body || {}; $('#wsErr').textContent = e.message;
    if (b.rows || b.warns) { used.forEach(([x], n) => { x.warn = (b.warns || {})[n] || null; }); wfRowsPaint(); used.forEach(([, i], n) => { const f = (b.rows || {})[n]; if (f) wfShowErr(`ws${i}_`, f, $(`.wf-row[data-i="${i}"]`)); }); }
    if (b.code === 'sent') { WF.mail = null; zmPaint('reader'); }
  }
};

/* ================================================================ links with the existing Data Entry pages ================================================================ */
const wfIn = c => !!(c && c.wfStage);
const wfSync = async id => { try { await wfFlush(); const r = await wfApi(`/candidates/${encodeURIComponent(id)}`); wfTake(r.record); if (SQ_BRIDGE.mergeMap) SQ_BRIDGE.mergeMap('FORM_DATA', r.forms); return r; } catch (e) { return null; } };
{
  /* Document Collection: after a file is added or removed, take the new stage from the server */
  const up = dcUpload, del = ACT.dcDel; dcUpload = async (id, key, files) => { await up(id, key, files); if (wfLive() && wfIn(CANDS.find(c => c.id === id))) { await wfSync(id); wfPoll(); } };
  /* Verification Checks: a way back to the candidate, and to the hand-over when every form is saved */
  const cf = VIEWS.checkforms; VIEWS.checkforms = () => { const h = cf(), c = CANDS.find(x => x.id === S.cand); if (!wfLive() || !wfIn(c)) return h;
    const n = cfKeys(c).filter(k => !FORM_DATA[`${c.id}:${k}`]).length; return h.replace(/(<div class="card u-mb-gap">)/, `<div class="callout ${n ? '' : 'ok'} u-mb-gap">${ic(n ? 'info' : 'circle-check')}<div class="grow">${wfChip(c.wfStage)} <span class="small">${n ? `${wfPl(n, 'check form')} left for ${esc(c.name)}.` : `All check forms of ${esc(c.name)} are saved.`}</span></div>${btn(n ? 'Back to the candidate' : 'Continue and submit the case', { c: `sm ${n ? '' : 'primary'}`, act: 'wfTo', data: `data-id="${c.id}"` })}</div>$1`); };
  /* Candidate record (Data Entry → Candidate Creation): "Entry Completed" goes through the hand-over */
  const st = ACT.apStatus; ACT.apStatus = el => { const c = CANDS.find(x => x.id === el.dataset.id); if (wfLive() && wfIn(c) && el.value === 'Entry Completed') { el.value = c.deStatus || 'Entry Pending'; toast('Complete the candidate from its workflow page: documents, details and check forms are checked there', 'info'); wfGo(c.id, c.wfStage); return; } st(el); };
  /* reallocating a batch moves its open candidates too */
  const al = ACT.alDo; ACT.alDo = el => { const b = BATCHES.find(x => x.id === el.dataset.id), was = b && b.assignedId; al(el); if (!wfLive() || !b) return;
    const t = setInterval(async () => { if (b.assignedId === was) { if (!$('.modal')) clearInterval(t); return; } clearInterval(t); const ids = b.cands.filter(c => ['docs', 'entry'].includes(c.wfStage)); if (!ids.length || !wfCan('assign')) return;
      try { const P = await wfPeople(), p = P.members.find(x => x.staffId === b.assignedId); if (!p) { toast(`${esc(b.assignedTo)} doesn’t have the permission to complete data entry — the candidates stay with the earlier person`, 'warn'); return; } await wfApi('/assign', 'POST', { to: p.id, note: `Batch ${b.id} reallocated`, items: ids.map(c => ({ id: c.id })) }); wfPoll(); } catch (e) { wfErr(e); } }, 300); };
}
ACT.wfTo = async el => { const id = el.dataset.id; await wfFlush(); const c = CANDS.find(x => x.id === id); wfGo(id, c ? c.wfStage : ''); };
/* candidates created in a batch are stored by the server too: one place gives the numbers and checks for duplicates */
async function wfCreateInBatch(b, f, mob, why) {
  await wfFlush(); const ck = wfChecks(b.client, baChecksOf(b).filter(k => (f.checks || []).includes(k)));
  const r = await wfApi('/candidates', 'POST', { batch: b.id, client: b.client, fields: { ...f, contact: mob }, checks: ck, req: wfReq(ck), docsAvailable: true, dupReason: why });
  wfTake(r.record); const c = CANDS.find(x => x.id === r.record.k); if (!b.cands.includes(c)) b.cands.push(c); return c;
}
