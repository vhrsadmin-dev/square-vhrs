/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Candidate workflow — Mail → CRT → Team Lead → Data Entry → Operations (December 2026)

     Inbox → Send to Team Lead   CRT opens a client email, enters the candidates in it and sends both on. The email with every attachment
                                 is copied, so the Team Lead and Data Entry can read it although it is in the CRT member's own mailbox.
     wf-crt    CRT Intake        emails sent and candidates entered by CRT (also people without documents), returned ones, share with Data Entry
     wf-lead   Team Lead Desk    received emails and candidates → assign to a Data Entry member, reassign, return to CRT
     wf-mine   My Candidates     the member's own: contact, collect documents, fill the details and check forms, complete
     wf-ops    Operations        verify details, documents and checks → accept, or return to Data Entry
     wf-track  Workflow Tracker  every candidate and where it is

   A candidate opens as a page of its own inside these pages (S.wfOpen). Stages, permissions, duplicates and "can it move on" are decided by
   the server (backend/src/workflow.js); these screens only show them. */

const WF_ST = { crt: ['With CRT', 'info'], tl: ['With Team Lead', 'warn'], docs: ['Collecting documents', 'accent'], entry: ['Data entry', 'accent'], ops: ['With Operations', 'teal'], verified: ['Verified by Operations', 'ok'] };
const WF_STEPS = [['crt', 'CRT'], ['tl', 'Team Lead'], ['docs', 'Documents'], ['entry', 'Data entry'], ['ops', 'Operations'], ['verified', 'Verified']];
const WF = { sum: null, last: 0, people: null, lists: {}, hand: null, open: null, err: '', busy: false };
const wfApi = (p, method, body) => SQ_BRIDGE.api(`/workflow${p}`, method ? { method, body } : undefined);
const wfCan = k => typeof rbacAct === 'function' && rbacAct(`workflow.${k}`);
const wfLive = () => !!(window.SQ_BRIDGE && SQ_BRIDGE.user && SQ_BRIDGE.merge);
const wfT = s => (s ? new Date(String(s).replace(' ', 'T') + 'Z') : null);
const wfWhen = s => { const d = wfT(s); return d ? d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '—'; };
const wfChip = st => tchip(...WF_ST[st]);
const wfPl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/* everything typed so far is on the server before the next step reads it */
const wfFlush = async () => { await SQ_BRIDGE.saveNow(); await SQ_BRIDGE.saveNow(); };
const wfTake = r => { if (r) SQ_BRIDGE.merge('CANDS', [r]); };
const wfErr = e => toast(esc(e.message), 'bad');

/* ---------- a client's checks, and the documents they need (Check Master → required documents) ---------- */
const wfChecks = (client, keys) => { const all = CLIENT_CHECKS[client] || []; return all.filter(k => !keys || keys.includes(k)).map(k => { const m = catBy(BVS_CODE[k]) || CATALOG[0]; return { code: m.code, cat: m.cat, label: bvsCheck(k)[1].replace(/ Check$/, ' check'), form: k, tat: m.tat, tatd: m.tatd }; }); };
const wfReq = checks => { const map = new Map(); checks.forEach(k => ncDocsOfCode(k.code).forEach(d => { if (!map.has(d)) map.set(d, []); map.get(d).push(k.label); })); return [...map].map(([doc, L]) => ({ key: dcSlug(doc), doc, checks: [...new Set(L)] })); };

/* ---------- menu ---------- */
{
  const at = NAV.findIndex(g => g.g === 'Inbox') + 1;
  NAV.splice(at || 1, 0, { g: 'Candidate Workflow', items: [['wf-crt', 'CRT Intake', 'inbox', ['superadmin', 'manager', 'crt']], ['wf-lead', 'Team Lead Desk', 'user-check', ['superadmin', 'manager', 'teamlead']], ['wf-mine', 'My Candidates', 'folder-kanban', ['superadmin', 'manager', 'teamlead', 'dataentry']],
    ['wf-ops', 'Operations Verification', 'clipboard-check', ['superadmin', 'manager', 'executive']], ['wf-track', 'Workflow Tracker', 'chart-line', ['superadmin', 'manager', 'teamlead', 'crt']]] });
  NAV_ICON['Candidate Workflow'] = 'git-branch-plus'; BNAV_SHORT['Candidate Workflow'] = 'Workflow'; BNAV_TINY.Workflow = 'Flow';
  const D = { 'wf-crt': 'Emails sent to the Team Lead, and the candidates CRT entered.', 'wf-lead': 'Candidates received from CRT. Assign each one to a Data Entry member.', 'wf-mine': 'Contact the candidate, collect the documents, complete the data entry.', 'wf-ops': 'Check details, documents and check forms before verification starts.', 'wf-track': 'Every candidate, where it is and who has it.' };
  NAV.find(g => g.g === 'Candidate Workflow').items.forEach(i => { TITLES[i[0]] = [i[1], 'Candidate Workflow']; NAV_DESC[i[0]] = D[i[0]]; });
  if (window.SQ_BRIDGE) NAV.forEach(g => g.items.forEach(i => { if (typeof i[4] === 'number') i[4] = 0; }));   // the fixed sample counts on the menu
}
const wfBadges = () => { const c = (WF.sum || {}).counts, r = (WF.sum || {}).returned; if (!c) return;
  const B = { 'wf-crt': (wfCan('mail') ? c.crt + (r.handovers || 0) : 0), 'wf-lead': wfCan('assign') ? c.tl : 0, 'wf-mine': (WF.sum.mine.docs || 0) + (WF.sum.mine.entry || 0), 'wf-ops': wfCan('verify') ? c.ops : 0 }; let ch = false;
  NAV.forEach(g => g.items.forEach(i => { if (B[i[0]] != null && i[4] !== B[i[0]]) { i[4] = B[i[0]]; ch = true; } }));
  if (ch && $('#nav') && typeof navHTML === 'function') { $('#nav').innerHTML = navHTML(); navMark(); } };

/* counts, and notices about what happened for me (every 30 seconds) */
async function wfPoll() {
  if (!wfLive() || isClient() || !['mail', 'assign', 'collect', 'verify'].some(wfCan)) return;
  try {
    const s = await wfApi(`/summary?after=${WF.last}`); const first = !WF.last; WF.last = s.lastEvent; WF.sum = s; wfBadges();
    if (!first && s.news.length) {
      s.news.slice().reverse().forEach(n => znCard({ key: `wf-${n.id}`, kind: 'wf', eyebrow: 'Candidate workflow', who: n.action, title: n.note || '', text: `by ${n.byName}`, at: wfWhen(n.at), desktopTitle: n.action, open: () => (n.cand ? wfGo(n.cand, n.toStage) : (S.wfOpen = null, S.wfMail = n.handover, go(wfCan('assign') ? 'wf-lead' : 'wf-crt'), wfMailOpen(n.handover))) }));
      WF.lists = {}; if (/^wf-/.test(S.route) && !S.wfOpen && !$('.modal,.drawer')) rerender();
    }
  } catch (e) { /* offline: the next round tries again */ }
}
setTimeout(wfPoll, 2500); setInterval(() => { if (!document.hidden) wfPoll(); }, 30000);
const wfPage = st => ({ crt: 'wf-crt', tl: 'wf-lead', docs: wfCan('collect') ? 'wf-mine' : 'wf-lead', entry: wfCan('collect') ? 'wf-mine' : 'wf-lead', ops: 'wf-ops', verified: 'wf-ops' })[st] || 'wf-track';
const wfGo = (id, st) => { S.wfOpen = id; WF.open = null; const p = [wfPage(st), 'wf-track', 'wf-lead', 'wf-mine', 'wf-crt', 'wf-ops'].find(x => pageCan([x, '', '', []])) || 'dashboard'; if (S.route === p) { rerender(); scrollTo(0, 0); } else go(p); };

/* ---------- lists ---------- */
const wfList = view => {
  const L = WF.lists[view]; if (L) return L;
  const x = WF.lists[view] = { rows: null, err: '' };
  wfApi(view === 'mails' ? '/handovers' : `/candidates?view=${view}`).then(r => { x.rows = r.rows; }).catch(e => { x.err = e.message; x.rows = []; }).finally(() => { if (/^wf-/.test(S.route) && !S.wfOpen) rerender(); });
  return x;
};
const wfPeople = async () => { WF.people = await wfApi('/people'); return WF.people; };
const wfReload = () => { WF.lists = {}; wfPoll(); if (/^wf-/.test(S.route)) rerender(); };
ACT.wfReload = wfReload;
const wfWait = L => (L.err ? card('', `<div class="callout bad">${ic('circle-x')}<div class="grow">${esc(L.err)}</div>${btn('Try again', { c: 'sm', act: 'wfReload' })}</div>`) : card('', '<p class="faint small">Loading…</p>'));
const WFC = {
  name: { k: 'name', l: 'Candidate', r: r => `<b>${esc(r.name)}</b><div class="faint tiny">${r.id}${r.empCode ? ` · ${esc(r.empCode)}` : ''}</div>`, sv: r => r.name.toLowerCase() }, client: { k: 'clientName', l: 'Client' }, contact: { k: 'mobile', l: 'Contact', sort: false, r: r => `<span class="small">${esc(r.mobile || '—')}</span>${r.email ? `<div class="faint tiny">${esc(r.email)}</div>` : ''}` },
  stage: { k: 'stageL', l: 'Stage', r: r => `${wfChip(r.stage)}${r.returnReason ? `<div class="tiny wf-ret" title="${esc(r.returnReason)}">Returned by ${esc(r.returnedBy || '')}</div>` : ''}` }, docs: { k: 'docsDone', l: 'Documents', r: r => (r.docs ? `<div class="small"><b>${r.docsDone}</b> of ${r.docs}</div><div class="ap-bar"><i style="width:${Math.round(r.docsDone / r.docs * 100)}%"></i></div>` : '<span class="faint small">None needed</span>'), sv: r => (r.docs ? r.docsDone / r.docs : 1) },
  from: { k: 'sharedAt', l: 'Received', r: r => `<span class="small nowrap">${wfWhen(r.sharedAt || r.createdAt)}</span><div class="faint tiny">${esc(r.sharedBy || r.createdBy)}${r.handover ? ' · by email' : r.batch ? ` · ${esc(r.batch)}` : ''}</div>` }, who: { k: 'assignedName', l: 'Data Entry', r: r => (r.assignedName ? esc(r.assignedName) : '<span class="faint">Not assigned</span>') },
  touch: { k: 'lastContactAt', l: 'Last contact', r: r => (r.contacts ? `<span class="small">${esc(r.lastContact)}</span><div class="faint tiny">${wfWhen(r.lastContactAt)} · ${wfPl(r.contacts, 'time')}</div>` : '<span class="faint small">Not contacted yet</span>') }, upd: { k: 'updatedAt', l: 'Last change', r: r => `<span class="small nowrap">${wfWhen(r.updatedAt)}</span><div class="faint tiny">${esc(r.updatedBy || '')}</div>` },
};
const wfTable = (id, rows, cols, o = {}) => { const R = rows.map(r => ({ ...r, stageL: WF_ST[r.stage][0] })), f = (k, l) => ({ k, l, opts: [...new Set(R.map(r => r[k]).filter(Boolean))].sort() });
  return table(id, { key: 'id', rows: R, open: 'wfOpen', cols: cols.map(c => WFC[c] || c), filters: [f('clientName', 'Client'), ...(cols.includes('stage') ? [f('stageL', 'Stage')] : []), ...(cols.includes('who') ? [f('assignedName', 'Data Entry')] : [])], ...o }); };
const wfTabs = (k, items) => { const on = items.some(i => i[0] === S.tab[k]) ? S.tab[k] : items[0][0]; S.tab[k] = on; return [on, tabsHTML(items, on, k, 'pad wf-tabs')]; };
const wfHead = (t, a = '') => head(t, NAV_DESC[S.route] || '', a);
const wfView = f => () => { if (!wfLive()) return `${wfHead('Candidate Workflow')}${card('', empty('Needs the server', 'The workflow runs when Square is connected to its server.', 'plug'))}`; return S.wfOpen ? wfCandPage() : f(); };
ACT.wfOpen = el => { S.wfOpen = el.dataset.id; WF.open = null; closeAll(true); rerender(); scrollTo(0, 0); };
ACT.wfBack = () => { S.wfOpen = null; WF.open = null; WF.lists = {}; rerender(); scrollTo(0, 0); };
addEventListener('sq:route', () => { const p = pathRoute(); if (!/^wf-/.test(p)) { S.wfOpen = null; WF.open = null; } if (p !== WF.at) WF.lists = {}; WF.at = p; });
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('#nav a[href^="/wf-"], #bnav a[href^="/wf-"], #bnPop a[href^="/wf-"]'); if (!a) return; S.wfOpen = null; WF.open = null; WF.lists = {}; if (a.getAttribute('href') === location.pathname) { e.preventDefault(); rerender(); scrollTo(0, 0); } }, true);

/* ================================================================ CRT Intake ================================================================ */
VIEWS['wf-crt'] = wfView(() => {
  const L = wfList('crt'), M = wfList('mails'); if (!L.rows || !M.rows || L.err || M.err) return `${wfHead('CRT Intake')}${wfWait(L.err ? L : M)}`;
  const mine = L.rows.filter(r => r.stage === 'crt'), back = M.rows.filter(h => h.status === 'Returned');
  const [t, bar] = wfTabs('wfcrt', [['todo', 'To complete', mine.length || null], ['mails', 'Emails sent', M.rows.length || null], ['all', 'All candidates', L.rows.length || null]]);
  const acts = `${pageCan(['inbox', '', '', []]) ? btn('Open Inbox', { ic: 'mail', act: 'go', data: 'data-r="inbox"' }) : ''}${wfCan('mail') ? btn('Add candidate', { c: 'primary', ic: 'user-plus', act: 'wfAdd' }) : ''}`;
  const body = t === 'mails' ? wfMails(M.rows, 'wfMailsC') : t === 'all' ? (L.rows.length ? wfTable('wfCrtAll', L.rows, ['name', 'client', 'contact', 'stage', 'who', 'upd'], { sort: 'updatedAt', dir: -1 }) : card('', empty('No candidates yet', 'Open a client email in the Inbox and choose “Send to Team Lead”, or add a candidate here.', 'users')))
    : (mine.length ? wfTable('wfCrtT', mine, ['name', 'client', 'contact', 'stage', 'upd'], { sort: 'updatedAt', dir: -1, bulk: wfCan('mail') ? [{ l: 'Share with Data Entry', ic: 'send', act: 'wfShareSel' }] : null }) : card('', empty('Nothing to complete', 'Candidates you save without sharing, and candidates the Team Lead returns, are listed here.', 'circle-check')));
  return `${wfHead('CRT Intake', acts)}${back.length ? `<div class="callout warn u-mb-gap">${ic('undo-2')}<div class="grow"><b>${wfPl(back.length, 'email')} returned by the Team Lead:</b> ${back.map(h => `<a href="#" data-act="wfMail" data-id="${h.id}">${esc(h.subject || h.code)}</a>`).join(', ')}</div></div>` : ''}<div class="wf-bar">${bar}</div>${body}`;
});
const wfMails = (rows, id) => (rows.length ? table(id, { key: 'id', rows, open: 'wfMail', sort: 'sentAt', dir: -1, filters: [{ k: 'clientName', l: 'Client', opts: [...new Set(rows.map(r => r.clientName))].sort() }, { k: 'status', l: 'Status', opts: ['Sent', 'Returned', 'Closed'] }], cols: [
  { k: 'subject', l: 'Email', r: h => `<b>${esc(h.subject || '(no subject)')}</b><div class="faint tiny">${esc(h.fromName || h.fromAddr || '')} · ${h.code}</div>` }, { k: 'clientName', l: 'Client' }, { k: 'files', l: 'Attachments', cls: 'num' }, { k: 'candidates', l: 'Candidates', cls: 'num', r: h => `${h.candidates}${h.waiting ? `<div class="faint tiny">${h.waiting} to assign</div>` : ''}` },
  { k: 'sentAt', l: 'Sent', r: h => `<span class="small nowrap">${wfWhen(h.sentAt)}</span><div class="faint tiny">${esc(h.sentBy)} → ${esc(h.sentToName || 'any Team Lead')}</div>` }, { k: 'status', l: 'Status', r: h => tchip(h.status, { Sent: 'info', Returned: 'bad', Closed: 'ok' }[h.status]) }] })
  : card('', empty('No emails yet', 'Emails that CRT sends with “Send to Team Lead” are listed here with their attachments.', 'mail')));
ACT.wfShareSel = async el => { const ids = [...TBL[el.dataset.t].sel]; try { await wfFlush(); await wfApi('/share', 'POST', { ids }); TBL[el.dataset.t].sel.clear(); toast(`${wfPl(ids.length, 'candidate')} shared with Data Entry`); wfReload(); } catch (e) { wfErr(e); } };

/* ================================================================ Team Lead Desk ================================================================ */
VIEWS['wf-lead'] = wfView(() => {
  const L = wfList('tl'), M = wfList('mails'); if (!L.rows || !M.rows || L.err || M.err) return `${wfHead('Team Lead Desk')}${wfWait(L.err ? L : M)}`;
  if (!WF.people) wfPeople().then(() => rerender()).catch(() => {});
  const wait = L.rows.filter(r => r.stage === 'tl'), run = L.rows.filter(r => r.stage !== 'tl'), mails = M.rows.filter(h => h.status === 'Sent');
  const [t, bar] = wfTabs('wflead', [['assign', 'To assign', wait.length || null], ['run', 'With Data Entry', run.length || null], ['mails', 'Emails from CRT', mails.length || null]]);
  const bulk = wfCan('assign') ? [{ l: t === 'run' ? 'Reassign' : 'Assign', ic: 'user-check', act: 'wfAssignSel' }] : null;
  const load = WF.people && t !== 'mails' ? `<div class="wf-load">${WF.people.members.filter(p => !p.lead || p.open).slice(0, 12).map(p => `<span title="${esc(p.role)}">${av(p.name, 'sm')}<span>${esc(p.name)}<small>${p.away ? 'On leave · ' : ''}${wfPl(p.open, 'open candidate')}</small></span></span>`).join('')}</div>` : '';
  const body = t === 'mails' ? wfMails(M.rows, 'wfMailsL') : t === 'run' ? (run.length ? wfTable('wfRunT', run, ['name', 'client', 'stage', 'docs', 'who', 'touch', 'upd'], { sort: 'updatedAt', dir: -1, bulk }) : card('', empty('Nobody is working on candidates', 'Assigned candidates are listed here until they go to Operations.', 'users')))
    : (wait.length ? wfTable('wfWaitT', wait, ['name', 'client', 'contact', { k: 'docsAvailable', l: 'Documents', r: r => (r.docsAvailable ? tchip('In the email', 'ok') : tchip('To collect', 'warn')) }, 'from'], { sort: 'sharedAt', dir: 1, bulk }) : card('', empty('Nothing to assign', 'Candidates that CRT sends or shares appear here.', 'circle-check')));
  return `${wfHead('Team Lead Desk', btn('Refresh', { ic: 'refresh-cw', act: 'wfReload' }))}<div class="wf-bar">${bar}</div>${load}${body}`;
});
ACT.wfAssignSel = el => wfAssignDlg([...TBL[el.dataset.t].sel], () => TBL[el.dataset.t].sel.clear());
ACT.wfAssign = el => wfAssignDlg([el.dataset.id]);
async function wfAssignDlg(ids, done) {
  let P; try { P = await wfPeople(); } catch (e) { return wfErr(e); }
  const rows = [...(WF.lists.tl && WF.lists.tl.rows || []), ...(WF.open ? [WF.open.cand] : [])], names = ids.map(i => (rows.find(r => r.id === i) || {}).name || i), cur = ids.length === 1 ? (rows.find(r => r.id === ids[0]) || {}).assignedTo : null;
  if (!P.members.length) { toast('Nobody has the permission “Collect documents and complete data entry”. Give a role this permission first.', 'warn'); return; }
  modal(cur ? 'Reassign candidate' : `Assign ${wfPl(ids.length, 'candidate')}`, `<p class="small u-mb-3">${names.slice(0, 6).map(n => `<b>${esc(n)}</b>`).join(', ')}${names.length > 6 ? ` and ${names.length - 6} more` : ''}</p>
    <div class="wf-pick" role="radiogroup" aria-label="Data Entry member">${P.members.map(p => `<label class="${p.id === cur ? 'off' : ''}"><input type="radio" name="wfTo" value="${p.id}" ${p.id === cur ? 'disabled' : ''}>${av(p.name, 'sm')}<span><b>${esc(p.name)}</b><small>${esc(p.role)}${p.away ? ' · on leave' : ''}</small></span><em>${p.id === cur ? 'has it now' : wfPl(p.open, 'open')}</em></label>`).join('')}</div>
    <div class="u-mt-3">${field(cur ? 'Reason' : 'Note for the member', inp({ id: 'wfNote' }))}</div><p class="small" id="wfDErr" role="alert" style="color:var(--bad)"></p>`,
    { foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn(cur ? 'Reassign' : 'Assign', { c: 'primary', ic: 'user-check', act: 'wfAssignGo' })}` });
  ACT.wfAssignGo = async b => {
    const to = $('input[name="wfTo"]:checked'); if (!to) { $('#wfDErr').textContent = 'Choose a Data Entry member.'; return; }
    b.disabled = true;
    try {
      await wfFlush();
      const r = await wfApi('/assign', 'POST', { to: +to.value, note: $('#wfNote').value, items: ids.map(id => { const c = CANDS.find(x => x.id === id), cl = c ? c.client : (rows.find(x => x.id === id) || {}).client, ck = wfChecks(cl); return { id, checks: ck, req: wfReq(ck) }; }) });
      closeAll(true); if (done) done(); toast(`${wfPl(ids.length, 'candidate')} assigned to ${esc(r.to)}`); WF.lists = {}; if (S.wfOpen) wfOpenLoad(); wfPoll(); rerender();
    } catch (e) { b.disabled = false; $('#wfDErr').textContent = e.message; }
  };
}

/* ================================================================ My Candidates ================================================================ */
VIEWS['wf-mine'] = wfView(() => {
  const L = wfList('mine'); if (!L.rows || L.err) return `${wfHead('My Candidates')}${wfWait(L)}`;
  const by = (...s) => L.rows.filter(r => s.includes(r.stage)), docs = by('docs'), entry = by('entry'), done = by('ops', 'verified');
  const [t, bar] = wfTabs('wfmine', [['docs', 'Collect documents', docs.length || null], ['entry', 'Data entry', entry.length || null], ['done', 'Sent to Operations', done.length || null]]);
  const E = { docs: ['No documents to collect', 'Candidates the Team Lead assigns to you appear here.'], entry: ['Nothing waiting for data entry', 'A candidate comes here when every document is in.'], done: ['Nothing sent yet', 'Candidates you completed are listed here with the result from Operations.'] }[t], rows = { docs, entry, done }[t];
  const body = rows.length ? wfTable(`wfMine-${t}`, rows, t === 'done' ? ['name', 'client', 'stage', { k: 'completedAt', l: 'Completed', r: r => `<span class="small nowrap">${wfWhen(r.completedAt)}</span>` }, 'upd'] : ['name', 'client', 'contact', 'docs', t === 'docs' ? 'touch' : 'stage', { k: 'assignedAt', l: 'Assigned', r: r => `<span class="small nowrap">${wfWhen(r.assignedAt)}</span><div class="faint tiny">by ${esc(r.assignedBy || '')}</div>` }], { sort: t === 'done' ? 'completedAt' : 'assignedAt', dir: t === 'done' ? -1 : 1 }) : card('', empty(E[0], E[1], 'folder-kanban'));
  return `${wfHead('My Candidates', btn('Refresh', { ic: 'refresh-cw', act: 'wfReload' }))}<div class="wf-bar">${bar}</div>${body}`;
});
/* ================================================================ Operations ================================================================ */
VIEWS['wf-ops'] = wfView(() => {
  const L = wfList('ops'); if (!L.rows || L.err) return `${wfHead('Operations Verification')}${wfWait(L)}`;
  const todo = L.rows.filter(r => r.stage === 'ops'), ok = L.rows.filter(r => r.stage === 'verified'), [t, bar] = wfTabs('wfops', [['todo', 'To verify', todo.length || null], ['ok', 'Verified', ok.length || null]]), rows = t === 'ok' ? ok : todo;
  const by = t === 'ok' ? { k: 'verifiedAt', l: 'Verified', r: r => `<span class="small nowrap">${wfWhen(r.verifiedAt)}</span><div class="faint tiny">${esc(r.verifiedBy || '')}</div>` } : { k: 'completedAt', l: 'Received', r: r => `<span class="small nowrap">${wfWhen(r.completedAt)}</span><div class="faint tiny">from ${esc(r.completedBy || '')}</div>` };
  return `${wfHead('Operations Verification', btn('Refresh', { ic: 'refresh-cw', act: 'wfReload' }))}<div class="wf-bar">${bar}</div>${rows.length ? wfTable(`wfOps-${t}`, rows, ['name', 'client', 'contact', 'docs', by], { sort: by.k, dir: t === 'ok' ? -1 : 1 }) : card('', empty(t === 'ok' ? 'Nothing verified yet' : 'Nothing to verify', t === 'ok' ? 'Accepted candidates are listed here.' : 'Candidates arrive here as soon as Data Entry completes them.', 'circle-check'))}`;
});
/* ================================================================ Tracker ================================================================ */
VIEWS['wf-track'] = wfView(() => {
  const L = wfList('all'); if (!L.rows || L.err) return `${wfHead('Workflow Tracker')}${wfWait(L)}`;
  const n = s => L.rows.filter(r => r.stage === s).length, on = S.wfStage || '', rows = L.rows.filter(r => !on || r.stage === on);
  return `${wfHead('Workflow Tracker', btn('Refresh', { ic: 'refresh-cw', act: 'wfReload' }))}<div class="wf-flow" role="group" aria-label="Stages">${WF_STEPS.map(([k]) => `<button type="button" class="${on === k ? 'on' : ''}" aria-pressed="${on === k}" data-act="wfStage" data-v="${k}"><b>${n(k)}</b><span>${WF_ST[k][0]}</span></button>`).join('')}</div>
   ${rows.length ? wfTable('wfAll', rows, ['name', 'client', 'stage', 'docs', 'who', 'from', 'upd'], { sort: 'updatedAt', dir: -1 }) : card('', empty('No candidates here', on ? `Nobody is at “${WF_ST[on][0]}”.` : 'Candidates appear once CRT enters the first one.', 'users'))}`;
});
ACT.wfStage = el => { S.wfStage = S.wfStage === el.dataset.v ? '' : el.dataset.v; rerender(); };

/* ================================================================ one candidate ================================================================ */
const WF_F = [['first', 'First name', { req: 1 }], ['last', 'Last name'], ['contact', 'Mobile', { req: 1, t: 'tel' }], ['email', 'Email', { t: 'email' }], ['emp', 'Client employee code'], ['dob', 'Date of birth', { must: 1, t: 'date' }], ['gender', 'Gender', { must: 1, opts: () => BA_GENDERS }], ['father', 'Father’s name'],
  ['a1', 'Address line 1', { must: 1 }], ['a2', 'Address line 2'], ['a3', 'Address line 3'], ['dist', 'Taluk / District'], ['town', 'Town / City', { must: 1 }], ['state', 'State', { must: 1, opts: () => BA_STATES }], ['country', 'Country', { opts: () => BA_COUNTRIES }], ['pin', 'Pincode', { must: 1 }]];
const wfFields = (v, pre, all = true, errs = {}) => WF_F.map(([k, l, o = {}]) => { const id = `${pre}${k}`, val = v[k] || (k === 'country' ? 'India' : ''), x = o.opts ? sel(o.opts(), { id, ph: k === 'country' ? '' : 'Select', v: val }) : `<input class="input" id="${id}" type="${o.t || 'text'}" value="${esc(val)}" autocomplete="off" ${k === 'pin' ? 'inputmode="numeric" maxlength="6"' : ''} ${k === 'dob' ? `max="${baIso(new Date())}"` : ''}>`; return baErr(field(l, x, { req: !!(o.req || (all && o.must)) }), errs[k]); }).join('');
const wfRead = pre => Object.fromEntries(WF_F.map(([k]) => [k, ($(`#${pre}${k}`) || {}).value || '']));
const wfShowErr = (pre, errs, root) => { $$('.field.bad', root).forEach(f => { f.classList.remove('bad'); f.querySelector('.err')?.remove(); }); let first = null; Object.entries(errs || {}).forEach(([k, m]) => { const el = $(`#${pre}${k}`); if (el) { cstErr(el, m); first = first || el; } }); if (first) { first.scrollIntoView({ block: 'center' }); first.focus({ preventScroll: true }); } return first; };

async function wfOpenLoad() {
  const id = S.wfOpen;
  try { const r = await wfApi(`/candidates/${encodeURIComponent(id)}`); if (S.wfOpen !== id) return; WF.open = r; WF.err = ''; wfTake(r.record); if (SQ_BRIDGE.mergeMap) SQ_BRIDGE.mergeMap('FORM_DATA', r.forms); if (r.cand.handover && (!WF.hand || WF.hand.handover.id !== r.cand.handover)) wfApi(`/handovers/${r.cand.handover}`).then(h => { WF.hand = h; if (S.wfOpen === id) rerender(); }).catch(() => {}); }
  catch (e) { if (S.wfOpen !== id) return; WF.open = { id, gone: 1 }; WF.err = e.message; }
  if (/^wf-/.test(S.route)) rerender();
}
const wfStepper = st => { const at = WF_STEPS.findIndex(x => x[0] === st); return `<ol class="wf-steps" aria-label="Progress">${WF_STEPS.map(([k, l], i) => `<li class="${i < at || st === 'verified' ? 'done' : i === at ? 'on' : ''}" ${i === at ? 'aria-current="step"' : ''}><i>${i < at || st === 'verified' ? ic('check', 'sm') : i + 1}</i><span>${l}</span></li>`).join('')}</ol>`; };
const WF_DT = { Pending: 'warn', Requested: 'info', Received: 'ok', 'Not needed': '' };
const wfFileLink = f => `<span class="dc-f">${btn(esc(f.name), { c: 'xs ghost', ic: 'eye', act: 'deView', data: `data-id="${f.id}"` })}</span>`;
const wfFormRows = (c, k) => { const v = FORM_DATA[`${c.id}:${k}`]; if (!v) return ''; const F = (CHECK_FORMS[k] || { sections: [] }).sections.flatMap(s => s.f); const rows = F.filter(f => v[f.n] != null && v[f.n] !== '' && f.ty !== 'file').map(f => `<dt>${esc(f.l)}</dt><dd>${esc(typeof v[f.n] === 'boolean' ? (v[f.n] ? 'Yes' : 'No') : v[f.n])}</dd>`); return rows.length ? `<dl class="kv">${rows.join('')}</dl>` : '<p class="faint small">Saved without any values.</p>'; };

function wfCandPage() {
  const O = WF.open, back = btn('Back to list', { ic: 'arrow-left', act: 'wfBack' });
  if (!O || (O.cand ? O.cand.id : O.id) !== S.wfOpen) { wfOpenLoad(); return `${wfHead('Candidate', back)}${card('', '<p class="faint small">Loading…</p>')}`; }
  if (O.gone) return `${wfHead('Candidate', back)}${card('', empty('This candidate can’t be opened', esc(WF.err), 'lock', btn('Back to list', { act: 'wfBack' })))}`;
  const w = O.cand, c = CANDS.find(x => x.id === w.id) || { id: w.id, deChecks: [] }, can = O.can, work = ['docs', 'entry'].includes(w.stage), keys = (CLIENT_CHECKS[w.client] || []).filter(k => (c.deChecks || []).includes(k)), formOk = k => !!FORM_DATA[`${w.id}:${k}`];
  const docDone = O.docs.filter(d => ['Received', 'Not needed'].includes(d.status)).length, left = O.left, open = left.details.length + left.documents.length + left.checks.length, D = `data-id="${w.id}"`;
  const acts = [can.share && btn('Share with Data Entry', { c: 'primary', ic: 'send', act: 'wfShare', data: D }), can.assign && btn(w.assignedTo ? 'Reassign' : 'Assign to Data Entry', { c: w.assignedTo ? '' : 'primary', ic: 'user-check', act: 'wfAssign', data: D }), can.returnCrt && btn('Return to CRT', { ic: 'undo-2', act: 'wfReturn', data: D })].filter(Boolean).join('');
  const next = { crt: 'Complete what is known, then share the candidate with Data Entry. Documents can follow later.', tl: 'Waiting for the Data Entry Team Lead to assign a member.', docs: `${docDone} of ${O.docs.length} documents are in. Data entry can be completed when all are received.`, entry: open ? 'Every document is in. Finish what is listed below, then send the candidate to Operations.' : 'Everything is complete. Send the candidate to Operations.', ops: `Data entry completed by ${esc(w.completedBy || '')} on ${wfWhen(w.completedAt)}. Check the details, the documents and the check forms.`, verified: `Verified by ${esc(w.verifiedBy || '')} on ${wfWhen(w.verifiedAt)}. The checks are open for the verification teams.${w.verifyRemarks ? ` “${esc(w.verifyRemarks)}”` : ''}` }[w.stage];
  const todo = work ? `<ul class="wf-todo">${[[left.details.length ? `Details: ${left.details.map(x => x.replace(/^Enter the /, '')).join(', ')}` : 'Candidate details complete', !left.details.length], [left.documents.length ? `Documents: ${left.documents.join(', ')}` : 'All documents collected', !left.documents.length], [left.checks[0] === 'none' ? 'Checks: the client has no checks set up for this candidate' : left.checks.length ? `Check forms: ${left.formsDone} of ${left.formsAll} saved` : 'All check forms saved', !left.checks.length]].map(([l, ok]) => `<li class="${ok ? 'ok' : ''}">${ic(ok ? 'circle-check' : 'circle', 'sm')}<span>${esc(l)}</span></li>`).join('')}</ul>` : '';
  const stageCard = `<div class="card u-mb-gap"><div class="card-b">${wfStepper(w.stage)}${w.returnReason ? `<div class="callout bad u-mt-14px">${ic('undo-2')}<div><b>Returned by ${esc(w.returnedBy || '')}:</b> ${esc(w.returnReason)}</div></div>` : ''}<div class="wf-next"><div class="grow"><p>${next}</p>${todo}</div><div class="row tight" style="flex-wrap:wrap">${acts}${can.complete ? btn('Complete and send to Operations', { c: 'primary', ic: 'circle-check', act: 'wfComplete', data: D, dis: open > 0 || w.stage !== 'entry', title: open ? 'Finish the open items first' : '' }) : ''}</div></div></div></div>`;
  const mailFiles = (WF.hand && WF.hand.handover.id === w.handover ? WF.hand.files : []).filter(f => f.stored);
  const docs = card('Documents', O.docs.length ? `<div class="tbl-wrap"><table class="t stack-sm" data-tc="off"><thead><tr><th>Document</th><th>Files</th><th>Status</th><th></th></tr></thead><tbody>${O.docs.map(d => { const fs = O.files.filter(f => f.checkKey === d.key), DD = `${D} data-key="${esc(d.key)}"`;
    return `<tr><td data-l="Document"><b>${esc(d.doc)}</b><div class="faint tiny">${esc(d.checks || '')}</div></td><td data-l="Files">${fs.map(f => `<span class="dc-f">${btn(esc(f.name), { c: 'xs ghost', ic: 'eye', act: 'deView', data: `data-id="${f.id}"` })}${can.files ? `<button class="btn xs ghost icon" data-act="wfFileDel" data-id="${f.id}" title="Remove" aria-label="Remove ${esc(f.name)}">${ic('trash-2', 'sm')}</button>` : ''}</span>`).join('') || '<span class="faint small">—</span>'}</td>
      <td data-l="Status">${tchip(d.status, WF_DT[d.status])}${d.remark ? `<div class="faint tiny">${esc(d.remark)}</div>` : ''}<div class="faint tiny">${d.status !== 'Pending' ? `${esc(d.updatedBy || '')} · ${wfWhen(d.updatedAt)}` : ''}</div></td>
      <td data-l="">${can.files && w.stage !== 'crt' ? `<span class="row tight nowr"><label class="btn xs" title="PDF or image, up to 10 MB">${ic('upload', 'sm')}Upload<input type="file" hidden multiple accept="image/*,application/pdf" data-change="wfUp" ${DD}></label>${(can.collect || can.waive) && d.status !== 'Received' ? `<button class="btn xs ghost icon" data-act="wfDocMenu" ${DD} data-st="${esc(d.status)}" title="More" aria-label="More for ${esc(d.doc)}">${ic('ellipsis-vertical', 'sm')}</button>` : mailFiles.length && can.collect ? `<button class="btn xs ghost icon" data-act="wfDocMenu" ${DD} data-st="${esc(d.status)}" title="More" aria-label="More for ${esc(d.doc)}">${ic('ellipsis-vertical', 'sm')}</button>` : ''}</span>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="card-b">${empty('No documents needed', keys.length ? 'The checks of this candidate need no documents.' : 'The client’s checks are not set up yet. The Team Lead’s assignment adds them.', 'folder-kanban')}</div>`,
    { raw: true, sub: O.docs.length ? `${docDone} of ${O.docs.length} complete · ${O.docs.length - docDone} pending` : '', act: work && can.collect && O.docs.length && pageCan(['collection', '', '', []]) ? btn('Upload link for the candidate', { c: 'sm', ic: 'external-link', act: 'dcOpen', data: D }) : '' });
  const details = card('Candidate details', can.edit ? `<div class="form-grid" id="wfDet">${wfFields(O.fields, 'wd_', work)}${field('Remarks', ta({ id: 'wd_remarks', v: O.fields.remarks }), { full: true })}</div>` : `<dl class="kv">${WF_F.filter(([k]) => O.fields[k]).map(([k, l]) => `<dt>${l}</dt><dd>${esc(k === 'dob' ? fmtD(new Date(`${O.fields.dob}T00:00`)) : O.fields[k])}</dd>`).join('')}${O.fields.remarks ? `<dt>Remarks</dt><dd>${esc(O.fields.remarks)}</dd>` : ''}</dl>`, { foot: can.edit ? `<span class="faint tiny grow">${work ? 'Fields marked * are needed before Operations.' : ''}</span>${btn('Save details', { c: 'primary', act: 'wfSave', data: D })}` : '' });
  const forms = keys.length ? card('Check forms', `<div class="wf-forms">${keys.map(k => `<details ${formOk(k) ? '' : 'class="no"'}><summary>${ic(formOk(k) ? 'circle-check' : 'circle', 'sm')}<span>${esc(bvsCheck(k)[1])}</span>${tchip(formOk(k) ? 'Saved' : 'Open', formOk(k) ? 'ok' : 'warn')}</summary>${formOk(k) ? wfFormRows(c, k) : '<p class="faint small">Not filled yet.</p>'}</details>`).join('')}</div>`, { sub: `${keys.filter(formOk).length} of ${keys.length} saved`, act: work && can.collect && pageCan(['checkforms', '', '', []]) ? btn('Fill check forms', { c: 'sm', ic: 'square-check-big', act: 'wfForms', data: D }) : '' }) : '';
  const verify = can.verify ? card('Verification by Operations', `<div class="col" style="gap:8px">${[['wvD', 'The candidate’s details are correct and match the documents'], ['wvF', `The ${O.docs.length} documents are readable, complete and belong to this person`], ['wvC', `The ${keys.length} check forms are filled correctly for the checks this client ordered`]].map(([id, l]) => `<label class="check"><input type="checkbox" id="${id}"> ${l}</label>`).join('')}</div><div class="u-mt-3">${field('Remarks', ta({ id: 'wvR' }))}</div><p class="small" id="wvErr" role="alert" style="color:var(--bad)"></p>`, { cls: 'wf-verify', foot: `${btn('Return to Data Entry', { ic: 'undo-2', act: 'wfReturn', data: D })}<span class="grow"></span>${btn('Accept candidate', { c: 'primary', ic: 'badge-check', act: 'wfVerify', data: D })}` }) : '';
  const mail = w.handover && WF.hand && WF.hand.handover.id === w.handover ? card('Client email', `<b class="small">${esc(WF.hand.handover.subject || '(no subject)')}</b><p class="faint tiny">${esc(WF.hand.handover.fromName || WF.hand.handover.fromAddr || '')} · ${wfWhen(WF.hand.handover.receivedAt)}</p>${WF.hand.handover.note ? `<p class="small u-mt-6px">“${esc(WF.hand.handover.note)}” — ${esc(WF.hand.handover.sentBy)}</p>` : ''}<div class="u-mt-6px">${wfAtts(WF.hand)}</div>`, { act: btn('Read email', { c: 'sm', ic: 'mail', act: 'wfMail', data: `data-id="${w.handover}"` }) }) : '';
  const contact = work || w.contacts ? card('Contact with the candidate', `<p class="small">${w.contacts ? `${wfPl(w.contacts, 'time')} · last: <b>${esc(w.lastContact)}</b>, ${wfWhen(w.lastContactAt)}` : 'Not contacted yet.'}</p><p class="small u-mt-6px">${O.fields.contact ? `<a href="tel:+91${esc(O.fields.contact)}">${esc(O.fields.contact)}</a>` : ''}${O.fields.contact && O.fields.email ? ' · ' : ''}${esc(O.fields.email)}</p>`, { act: work && can.collect ? btn('Record contact', { c: 'sm', ic: 'phone-call', act: 'wfContact', data: D }) : '' }) : '';
  const who = card('Who did what', `<dl class="kv">${[['Entered by CRT', w.createdBy, w.createdAt], ['Shared by', w.sharedBy, w.sharedAt], ['Assigned to', w.assignedName, w.assignedAt], ['Assigned by', w.assignedBy, null], ['Data entry completed by', w.completedBy, w.completedAt], ['Verified by', w.verifiedBy, w.verifiedAt], ['Last change', w.updatedBy, w.updatedAt]].filter(x => x[1]).map(([l, n, t]) => `<dt>${l === 'Entered by CRT' && w.source === 'Batch' ? 'Created by' : l}</dt><dd>${esc(n)}${t ? `<div class="faint tiny">${wfWhen(t)}</div>` : ''}</dd>`).join('')}</dl>`);
  const hist = card('Activity history', `<div class="timeline">${O.events.map(e => `<div class="tl ${/Returned|missing|removed/i.test(e.action) ? 'warn' : /Verified|All documents|completed/i.test(e.action) ? 'ok' : ''}"><div class="row between" style="gap:8px"><b class="small">${esc(e.action)}</b><time>${wfWhen(e.at)}</time></div>${e.note ? `<p class="small">${esc(e.note)}</p>` : ''}<p class="faint tiny">${esc(e.byName)}</p></div>`).join('')}</div>`, { sub: wfPl(O.events.length, 'entry').replace('entrys', 'entries') });
  return `${head(esc(w.name), '', back).replace(/<h1>[\s\S]*?<\/h1>[\s\S]*?<\/div>/, `<h1>${esc(w.name)}</h1><p>${w.id} · ${esc(w.clientName || w.client)}${w.batch ? ` · ${esc(w.batch)}` : ''}</p></div>`)}${stageCard}<div class="wf-cols"><div class="col u-gap-gap">${verify}${work ? docs + details + forms : details + docs + forms}</div><div class="col u-gap-gap">${mail}${contact}${who}${hist}</div></div>`;
}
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
  const { id, key } = el.dataset, fs = [...el.files].filter(baOkFile); el.value = ''; if (!fs.length) return;
  if (wfDirty()) { toast('Save the candidate details first — they have changes', 'warn'); return; }
  let n = 0; for (const f of fs) { try { await SQ_BRIDGE.api('/documents', { method: 'POST', body: { cand: id, check: key, name: f.name, type: f.type, data: await deFileData(f) } }); n++; } catch (e) { toast(`${esc(f.name)}: ${esc(e.message)}`, 'bad'); } }
  await wfRe(n ? `${wfPl(n, 'file')} uploaded` : '');
};
ACT.wfFileDel = wfGuard(async el => cstConfirm('Remove file?', 'The document is pending again when it has no other file.', 'Remove', async () => { try { await SQ_BRIDGE.api(`/documents/${el.dataset.id}`, { method: 'DELETE' }); await wfRe('File removed'); } catch (e) { wfErr(e); } }, { icon: 'trash-2' }));
ACT.wfDocMenu = wfGuard(async el => {
  const { id, key, st } = el.dataset, d = `data-id="${id}" data-key="${esc(key)}"`, files = (WF.hand && WF.open.cand.handover === WF.hand.handover.id ? WF.hand.files : []).filter(f => f.stored && /pdf|image/.test(f.mime || ''));
  menu(el, [...(files.length ? [{ h: 'Use an attachment of the email' }, ...files.slice(0, 12).map(f => ({ l: esc(f.name), ic: 'paperclip', act: 'wfFromMail', data: `${d} data-file="${f.id}"` }))] : []), ...(st === 'Received' ? [] : [{ h: 'Status' }, { l: 'Requested from the candidate', ic: 'send', act: 'wfDocSt', data: `${d} data-v="Requested"`, on: st === 'Requested' }, { l: 'Pending', ic: 'clock', act: 'wfDocSt', data: `${d} data-v="Pending"`, on: st === 'Pending' }, ...(WF.open.can.waive ? [{ l: 'Not needed…', ic: 'minus', act: 'wfDocSt', data: `${d} data-v="Not needed"`, on: st === 'Not needed' }] : [])])]);
});
ACT.wfFromMail = async el => { const { id, key, file } = el.dataset; closeAll(true); try { await wfApi(`/candidates/${id}/documents/${encodeURIComponent(key)}/from-email`, 'POST', { file: +file }); await wfRe('Attachment added to the documents'); } catch (e) { wfErr(e); } };
ACT.wfDocSt = el => {
  const { id, key, v } = el.dataset, put = async remark => { try { await wfApi(`/candidates/${id}/documents/${encodeURIComponent(key)}`, 'PUT', { status: v, remark }); await wfRe(`Marked as ${v.toLowerCase()}`); } catch (e) { wfErr(e); } };
  closeAll(true); if (v === 'Not needed') reasonDlg('Document not needed', 'The candidate can go on without this document. The reason is kept in the history.', 'Mark as not needed', put, { label: 'Reason' }); else put('');
};
ACT.wfContact = wfGuard(el => { const id = el.dataset.id;
  modal('Record contact', `<div class="form-grid">${field('How', sel(['Call', 'WhatsApp', 'Email', 'SMS'], { id: 'wcH' }))}${field('What happened', sel(['Spoke · will send documents', 'Spoke · needs more time', 'No answer', 'Switched off / not reachable', 'Wrong number', 'Message sent', 'Refused'], { id: 'wcR' }))}${field('Note', ta({ id: 'wcN' }), { full: true })}</div>`, { foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Record contact', { c: 'primary', act: 'wfContactGo' })}` });
  ACT.wfContactGo = async b => { b.disabled = true; try { await wfApi(`/candidates/${id}/contact`, 'POST', { how: $('#wcH').value, result: $('#wcR').value, note: $('#wcN').value }); closeAll(true); await wfRe('Contact recorded'); } catch (e) { b.disabled = false; wfErr(e); } }; });
ACT.wfForms = wfGuard(el => { const c = CANDS.find(x => x.id === el.dataset.id); if (!c) return; S.cfClient = c.client; S.cfBatch = c.batchId || '-'; S.cand = c.id; S.tab.cform = null; S.cfPick = false; S.wfBackTo = c.id; go('checkforms'); });
ACT.wfComplete = wfGuard(async el => { el.disabled = true; try { await wfFlush(); const r = await wfApi(`/candidates/${el.dataset.id}/complete`, 'POST', {}); wfTake(r.record); await wfRe(`${esc(r.record.d.name)} sent to Operations`); } catch (e) { el.disabled = false; toast(esc(e.message), 'warn'); wfOpenLoad(); } });
ACT.wfVerify = wfGuard(async el => { const on = i => $(i).checked; if (!on('#wvD') || !on('#wvF') || !on('#wvC')) { $('#wvErr').textContent = 'Tick all three points after checking them, or return the candidate to Data Entry.'; return; }
  el.disabled = true; try { await wfFlush(); const r = await wfApi(`/candidates/${el.dataset.id}/verify`, 'POST', { details: true, documents: true, checks: true, remarks: $('#wvR').value }); wfTake(r.record); await wfRe(`${esc(r.record.d.name)} accepted · open for the verification teams`); } catch (e) { el.disabled = false; $('#wvErr').textContent = e.message; } });
ACT.wfReturn = wfGuard(el => { const O = WF.open, ops = O.cand.stage === 'ops'; reasonDlg(ops ? 'Return to Data Entry' : 'Return to CRT', ops ? `${esc(O.cand.assignedName || 'The Data Entry member')} gets the candidate back with your reason.` : 'CRT gets the candidate back with your reason.', ops ? 'Return to Data Entry' : 'Return to CRT', async why => { try { await wfApi(`/candidates/${O.cand.id}/return`, 'POST', { reason: why }); await wfRe(ops ? 'Returned to Data Entry' : 'Returned to CRT'); } catch (e) { wfErr(e); } }, { label: 'What must be corrected' }); });

/* ================================================================ add a candidate (CRT, no email needed) ================================================================ */
ACT.wfAdd = el => {
  const h = el && el.dataset && el.dataset.hand && WF.hand ? WF.hand.handover : null, cls = baClients();
  if (!cls.length) { toast('Add a client in User Management → Client Master first', 'warn'); return; }
  modal('Add candidate', `<div id="wfAdd"><div class="form-grid">${field('Client', sel(cls.map(c => [c.code, c.name]), { id: 'waClient', ph: 'Choose the client', v: h ? h.client : '', attr: `data-change="wfAddClient" ${h ? 'disabled' : ''}` }), { req: true })}<div class="field"><label>Documents</label>${sw('CRT already has the documents', false, 'waDocs')}<span class="hint">Leave off when the candidate has no documents yet: Data Entry collects them.</span></div></div>
     <div class="fieldset u-mt-14px"><legend>Candidate</legend><p class="faint small u-mb-10px">Enter what is available. Name and a mobile number or email are enough to start; Data Entry completes the rest.</p><div class="form-grid" id="waF">${wfFields({}, 'wa_', false)}${field('Remarks', ta({ id: 'wa_remarks' }), { full: true })}</div></div>
     <div class="fieldset u-mt-14px"><legend>Checks</legend><div id="waCk"></div></div><div id="waDup"></div><p class="small" id="waErr" role="alert" style="color:var(--bad)"></p></div>`,
    { size: 'lg', sub: h ? `From the email “${esc(h.subject || '')}”` : '', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Save for later', { act: 'wfAddGo', data: `data-share="0" ${h ? `data-hand="${h.id}"` : ''}` })}${btn('Save and share with Data Entry', { c: 'primary', ic: 'send', act: 'wfAddGo', data: `data-share="1" ${h ? `data-hand="${h.id}"` : ''}` })}` });
  ACT.wfAddClient({ value: h ? h.client : '' });
};
ACT.wfAddClient = el => { const L = CLIENT_CHECKS[el.value] || []; $('#waCk').innerHTML = !el.value ? '<p class="faint small">Choose the client to see its checks.</p>' : L.length ? `<div class="ap-cks">${L.map(k => `<label class="check"><input type="checkbox" class="wa-ck" value="${k}" checked> ${esc(bvsCheck(k)[1])}</label>`).join('')}</div>` : `<div class="callout warn">${ic('triangle-alert')}<div>This client has no checks set up yet. You can still enter the candidate; the checks are added when the Team Lead assigns it — set them up in Client Master → Assigned checks before.</div></div>`; };
const wfDupHtml = (warns, id) => `<div class="callout warn u-mt-3">${ic('copy')}<div class="grow"><b>This person may already exist:</b> ${warns.map(d => `${esc(d.name)} (${d.id}, ${esc((clientBy(d.client) || {}).name || d.client)}) — ${esc(d.why)}`).join('; ')}<div class="u-mt-6px">${field('Reason to add anyway', `<input class="input" id="${id}" maxlength="500" placeholder="e.g. Applied at another client">`, { req: true })}</div></div></div>`;
ACT.wfAddGo = async el => {
  const client = $('#waClient').value, share = el.dataset.share === '1'; $('#waErr').textContent = '';
  if (!client) { cstErr($('#waClient'), 'Choose the client'); $('#waClient').focus(); return; }
  const ck = wfChecks(client, $$('.wa-ck:checked').map(x => x.value)), btns = $$('.modal .m-f .btn'); btns.forEach(b => { b.disabled = true; });
  try {
    await wfFlush();
    const r = await wfApi('/candidates', 'POST', { client, fields: { ...wfRead('wa_'), remarks: $('#wa_remarks').value }, checks: ck, req: wfReq(ck), docsAvailable: $('#waDocs').checked, share, handover: +el.dataset.hand || null, dupReason: ($('#waWhy') || {}).value || '' });
    wfTake(r.record); closeAll(true); toast(`${esc(r.record.d.name)} added${share ? ' and shared with Data Entry' : ''}`); WF.hand = null; wfReload();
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
  const h = H.handover, lead = wfCan('assign'), crt = wfCan('mail'), wait = H.candidates.filter(c => c.stage === 'tl');
  drawer(esc(h.subject || '(no subject)'), `<dl class="kv u-mb-3"><dt>From</dt><dd>${esc(h.fromName || '')} &lt;${esc(h.fromAddr || '')}&gt;</dd><dt>To</dt><dd>${esc(h.to || '—')}</dd>${h.cc ? `<dt>Cc</dt><dd>${esc(h.cc)}</dd>` : ''}<dt>Received</dt><dd>${wfWhen(h.receivedAt)}</dd><dt>Client</dt><dd>${esc(h.clientName || h.client || '—')}</dd><dt>Sent on</dt><dd>${esc(h.sentBy)} → ${esc(h.sentToName || 'any Team Lead')} · ${wfWhen(h.sentAt)}</dd></dl>
    ${h.status === 'Returned' ? `<div class="callout bad u-mb-3">${ic('undo-2')}<div><b>Returned to CRT:</b> ${esc(h.statusNote || '')}</div></div>` : ''}${h.note ? `<div class="callout u-mb-3">${ic('message-square')}<div><b>Note from CRT:</b> ${esc(h.note)}</div></div>` : ''}
    <h3 class="rb-h">Attachments (${H.files.length})</h3>${wfAtts(H)}
    <h3 class="rb-h row between"><span>Candidates (${H.candidates.length})</span>${crt || lead ? btn('Add candidate', { c: 'sm', ic: 'user-plus', act: 'wfAdd', data: `data-hand="${h.id}"` }) : ''}</h3>${H.candidates.length ? `<div class="list wf-cl">${H.candidates.map(c => `<div class="li" data-act="wfOpen" data-id="${c.id}" role="button" tabindex="0"><div class="meta"><b>${esc(c.name)}</b><small>${esc([c.mobile, c.email].filter(Boolean).join(' · '))}</small></div>${wfChip(c.stage)}</div>`).join('')}</div>` : '<p class="faint small">No candidates entered from this email yet.</p>'}
    <h3 class="rb-h">Email</h3><div class="wf-mail">${h.html ? zmFrame(h.html, `wf${h.id}`) : `<pre class="zm-text">${esc(h.text || '')}</pre>`}</div>
    <h3 class="rb-h">History</h3><div class="timeline">${H.events.map(e => `<div class="tl"><div class="row between"><b class="small">${esc(e.action)}</b><time>${wfWhen(e.at)}</time></div>${e.note ? `<p class="small">${esc(e.note)}</p>` : ''}<p class="faint tiny">${esc(e.byName)}</p></div>`).join('')}</div>`,
    { wide: true, sub: `${h.code} · ${h.status}`, foot: `${lead && h.status === 'Sent' ? btn('Return to CRT', { ic: 'undo-2', act: 'wfHand', data: `data-id="${h.id}" data-op="return"` }) : ''}${lead && h.status === 'Sent' && H.candidates.length && !wait.length ? btn('Close email', { ic: 'circle-check', act: 'wfHand', data: `data-id="${h.id}" data-op="close"` }) : ''}<span style="flex:1"></span>${crt && h.status === 'Returned' ? btn('Send again', { c: 'primary', ic: 'send', act: 'wfHand', data: `data-id="${h.id}" data-op="resend"` }) : ''}${lead && wait.length ? btn(`Assign ${wfPl(wait.length, 'candidate')}`, { c: 'primary', ic: 'user-check', act: 'wfHandAssign' }) : ''}` });
  zmFitFrames();
}
ACT.wfHandAssign = () => { const w = WF.hand.candidates.filter(c => c.stage === 'tl'); WF.lists.tl = WF.lists.tl || { rows: w }; wfAssignDlg(w.map(c => c.id)); };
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
      : `<div class="wf-sent do">${ic('send', 'sm')}<span>Candidates for verification in this email?</span><button class="btn sm primary" data-act="wfSend" data-id="${m.id}">${ic('send', 'sm')}Send to Team Lead</button></div>`;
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
const wfRowsPaint = () => { $('#wsRows').innerHTML = WFS.rows.map(wfRowHtml).join('') || '<p class="faint small">No candidates yet. Add them now, or let the Team Lead enter them from the email.</p>'; WFS.rows.forEach((r, i) => { const w = $(`#ws${i}_why`); if (w) w.value = r.why || ''; }); const n = $('#wsN'); if (n) n.textContent = WFS.rows.length; };
ACT.wfSend = async el => {
  const m = ZM.read.messages.find(x => x.id === +el.dataset.id); if (!m) return; WFS.m = m;
  let P; try { P = await wfPeople(); } catch (e) { return wfErr(e); }
  const from = String(m.fromAddr || '').toLowerCase(), dom = from.split('@')[1], cls = baClients();
  const cu = cstAll().find(c => (c.contacts || []).some(x => String(x.email).toLowerCase() === from)), cl = cu ? cu.code : (cls.find(c => (c.domains || []).includes(dom) && !/^(gmail|yahoo|outlook|hotmail|rediffmail)\./.test(dom)) || {}).code || '';
  const text = m.text || (() => { const d = document.createElement('div'); d.innerHTML = SQ_BRIDGE.sanitize(String(m.html || '').replace(/<(br|\/p|\/div|\/tr|\/li|\/td)[^>]*>/gi, '\n')); return d.textContent; })();
  WFS.rows = wfGuess(text, new Set([from])); const got = WFS.rows.length; if (!got) WFS.rows = [{}];
  modal('Send to Team Lead', `<div class="wf-src">${ic('mail')}<div class="grow"><b>${esc(m.subject || '(no subject)')}</b><small>${esc(m.fromName || m.fromAddr || '')} · ${zmFull(m.at)}</small></div><span class="small">${m.attachments.length ? `${ic('paperclip', 'sm')} ${wfPl(m.attachments.length, 'attachment')}` : 'No attachments'}</span></div><p class="faint small u-mb-3">The whole email and its attachments go to the Team Lead and stay with the candidates.</p>
    <div class="form-grid">${field('Client', sel(cls.map(c => [c.code, c.name]), { id: 'wsClient', ph: 'Choose the client', v: cl }), { req: true, hint: cl ? (cu ? 'Recognised from the sender’s address' : 'Recognised from the sender’s email domain') : 'The sender is not a registered contact of a client' })}${field('Team Lead', sel([['', 'Any Team Lead'], ...P.leads.map(p => [String(p.id), `${p.name} · ${p.role}${p.away ? ' (on leave)' : ''}`])], { id: 'wsTo' }))}</div>
    <h3 class="rb-h row between u-mt-14px"><span>Candidates in this email (<span id="wsN"></span>)</span>${btn('Add candidate', { c: 'sm', ic: 'plus', act: 'wfRowAdd' })}</h3>${got ? `<p class="small u-mb-10px">${ic('info', 'sm')} Read from the email text — please check every name and number.</p>` : ''}<div id="wsRows"></div>
    <div class="u-mt-3">${field('Note for the Team Lead', ta({ id: 'wsNote', ph: 'e.g. Urgent — joining on the 5th' }), { full: true })}</div><p class="small" id="wsErr" role="alert" style="color:var(--bad)"></p>`,
    { size: 'lg', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Send to Team Lead', { c: 'primary', ic: 'send', act: 'wfSendGo' })}` });
  wfRowsPaint();
};
ACT.wfRowAdd = () => { wfRowsRead(); WFS.rows.push({}); wfRowsPaint(); $(`#ws${WFS.rows.length - 1}_first`)?.focus(); };
ACT.wfRowDel = el => { wfRowsRead(); WFS.rows.splice(+el.dataset.i, 1); wfRowsPaint(); };
ACT.wfSendGo = async el => {
  wfRowsRead(); $('#wsErr').textContent = ''; const client = $('#wsClient').value; if (!client) { cstErr($('#wsClient'), 'Choose the client'); $('#wsClient').focus(); return; }
  const used = WFS.rows.map((r, i) => [r, i]).filter(([r]) => [r.first, r.last, r.contact, r.email, r.emp].some(x => String(x || '').trim())), ck = wfChecks(client), req = wfReq(ck); el.disabled = true;
  try {
    await wfFlush();
    const r = await wfApi('/handovers', 'POST', { mail: WFS.m.id, client, to: +$('#wsTo').value || null, note: $('#wsNote').value, candidates: used.map(([x]) => ({ fields: { first: x.first, last: x.last, contact: x.contact, email: x.email, emp: x.emp }, checks: ck, req, docsAvailable: x.docs, dupReason: x.why })) });
    SQ_BRIDGE.merge('CANDS', r.records); closeAll(true); WF.mail = null; WF.lists = {}; zmPaint('reader'); wfPoll();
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
    const n = cfKeys(c).filter(k => !FORM_DATA[`${c.id}:${k}`]).length; return h.replace(/(<div class="card u-mb-gap">)/, `<div class="callout ${n ? '' : 'ok'} u-mb-gap">${ic(n ? 'info' : 'circle-check')}<div class="grow">${wfChip(c.wfStage)} <span class="small">${n ? `${wfPl(n, 'check form')} left for ${esc(c.name)}.` : `All check forms of ${esc(c.name)} are saved.`}</span></div>${btn(n ? 'Back to the candidate' : 'Continue to the hand-over', { c: `sm ${n ? '' : 'primary'}`, act: 'wfTo', data: `data-id="${c.id}"` })}</div>$1`); };
  /* Candidate record (Data Entry → Candidate Creation): "Entry Completed" goes through the hand-over */
  const st = ACT.apStatus; ACT.apStatus = el => { const c = CANDS.find(x => x.id === el.dataset.id); if (wfLive() && wfIn(c) && el.value === 'Entry Completed') { el.value = c.deStatus || 'Entry Pending'; toast('Complete the candidate from its workflow page: documents, details and check forms are checked there', 'info'); wfGo(c.id, c.wfStage); return; } st(el); };
  /* reallocating a batch moves its open candidates too */
  const al = ACT.alDo; ACT.alDo = el => { const b = BATCHES.find(x => x.id === el.dataset.id), was = b && b.assignedId; al(el); if (!wfLive() || !b) return;
    const t = setInterval(async () => { if (b.assignedId === was) { if (!$('.modal')) clearInterval(t); return; } clearInterval(t); const ids = b.cands.filter(c => ['tl', 'docs', 'entry'].includes(c.wfStage)); if (!ids.length || !wfCan('assign')) return;
      try { const P = await wfPeople(), p = P.members.find(x => x.staffId === b.assignedId); if (!p) { toast(`${esc(b.assignedTo)} doesn’t have the permission to complete data entry — the candidates stay with the earlier person`, 'warn'); return; } await wfApi('/assign', 'POST', { to: p.id, note: `Batch ${b.id} reallocated`, items: ids.map(c => ({ id: c.id })) }); wfPoll(); } catch (e) { wfErr(e); } }, 300); };
}
ACT.wfTo = async el => { const id = el.dataset.id; await wfFlush(); const c = CANDS.find(x => x.id === id); wfGo(id, c ? c.wfStage : ''); };
/* candidates created in a batch are stored by the server too: one place gives the numbers and checks for duplicates */
async function wfCreateInBatch(b, f, mob, why) {
  await wfFlush(); const ck = wfChecks(b.client, baChecksOf(b).filter(k => (f.checks || []).includes(k)));
  const r = await wfApi('/candidates', 'POST', { batch: b.id, client: b.client, fields: { ...f, contact: mob }, checks: ck, req: wfReq(ck), docsAvailable: true, dupReason: why });
  wfTake(r.record); const c = CANDS.find(x => x.id === r.record.k); if (!b.cands.includes(c)) b.cands.push(c); return c;
}
