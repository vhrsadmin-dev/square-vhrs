/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* =====================================================================================================
   CANDIDATE INVITATIONS + CANDIDATE PORTAL  (prototype: everything is simulated in this browser)
   1 · Store      one record per candidate: link, statuses, dates, activity      (SQ_STORE sq.invite.v1)
   2 · Cases      cases created from "New BGV case" join the candidate list (CANDS)
   3 · Staff side profile card, list columns, link actions, activity timeline
   4 · Portal     /invite/<code> — the page the candidate sees. Its sections come from the checks assigned to
                  the case: fields from Form Templates, documents from the Check Master.
   Privacy: SQ_STORE keeps statuses and non-personal answers (course, employer, dates …) only. Personal and
   ID details and file names stay in sessionStorage (gone when the tab closes); file contents stay in memory.
   ===================================================================================================== */
const IV_KEY = 'sq.invite.v1', IV_DKEY = 'sq.inviteDraft.v1', IV_URL = 'https://bgv.example.com/invite/', IV_DAYS = 7, IV_DAY = 864e5;
const IV_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ivNow = () => new Date().toISOString();
const ivJson = (st, k, d) => { try { return JSON.parse(st.getItem(k)) || d; } catch (_) { return d; } };
const ivPut = (st, k, v) => { try { st.setItem(k, JSON.stringify(v)); return true; } catch (_) { toast('Could not save — browser storage is full', 'bad'); return false; } };
const ivTok = () => 'BGV-' + [...crypto.getRandomValues(new Uint8Array(7))].map(b => IV_ABC[b % 32]).join('');
const ivHash = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };
const ivDT = iso => iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const ivD = iso => iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const ivCand = id => CANDS.find(c => c.id === id);

/* ---------- 1 · store ---------- */
let IV_RAW = null, IV_ALL = {};
const IV_SEED = {};
function ivAll() { const raw = SQ_STORE.getItem(IV_KEY) || '{}'; if (raw !== IV_RAW) { IV_RAW = raw; IV_ALL = ivJson(SQ_STORE, IV_KEY, {}); } return IV_ALL; }
const ivGet = c => ivAll()[c.id] || IV_SEED[c.id] || (IV_SEED[c.id] = ivSeed(c));
const ivBlank = (tok, at, by) => ({ tok, exp: new Date(Date.now() + IV_DAYS * IV_DAY).toISOString(), off: false, inv: 'Not Sent', sentAt: '', openAt: '', app: 'Not Started', pct: 0, dp: 0, doc: 'Document Pending', subAt: '', files: [], old: [], last: at,
  log: [{ a: 'Invitation Link Generated', at, by: 'System', d: '' }, { a: 'BGV Case Created', at, by, d: '' }] });
/* sample candidates get an invitation that matches their stage */
function ivSeed(c) {
  let h = ivHash('sq' + c.id), tok = 'BGV-'; for (let i = 0, x = h; i < 7; i++) { x = Math.imul(x ^ (x >>> 13), 1540483477) + i * 977 >>> 0; tok += IV_ABC[(x >>> 7) % 32]; }
  if (c.nw) return ivBlank(tok, c.created.toISOString(), c.by || 'System');
  const ago = (d, hr = 0) => new Date(Date.now() - d * IV_DAY - hr * 36e5).toISOString();
  const r = { ...ivBlank(tok, ago(6), 'System'), log: [] }, add = (a, at, by, d = '') => r.log.unshift({ a, at, by, d });
  if (c.status === 'Not Started') { add('Invitation Link Generated', ago(1), 'System'); r.last = ago(1); return r; }
  const docs = c.group === 'Documents', sub = !docs || c.status === 'Documents Received', late = docs && !sub && h % 6 === 0;
  const d0 = docs ? (late ? 9 : 2 + h % 4) : 12 + h % 9;
  r.sentAt = ago(d0, h % 5); r.exp = new Date(+new Date(r.sentAt) + IV_DAYS * IV_DAY).toISOString(); r.inv = 'Sent';
  add('Invitation Link Generated', ago(d0, h % 5 + 1), 'System'); add('Invitation Email Sent', r.sentAt, c.de, c.email);
  r.openAt = ago(d0 - 1, h % 7); add('Candidate Opened Link', r.openAt, 'Candidate'); add('Application Started', r.openAt, 'Candidate');
  r.pct = sub ? 100 : c.docPct; r.dp = r.pct; r.app = sub ? 'Submitted' : h % 3 ? 'In Progress' : 'Draft Saved';
  if (r.app === 'Draft Saved') add('Draft Saved', r.openAt, 'Candidate', `${r.pct}% complete`);
  if (c.status === 'Resubmission Required') { r.inv = 'Resent'; r.sentAt = ago(1, h % 5); r.exp = new Date(+new Date(r.sentAt) + IV_DAYS * IV_DAY).toISOString(); add('Invitation Resent', r.sentAt, c.de, c.email); }
  if (sub) { r.subAt = ago(d0 - 1.2, 0); add('Documents Uploaded', r.subAt, 'Candidate'); add('Application Submitted', r.subAt, 'Candidate'); r.doc = !docs || h % 2 ? 'Ready for Data Entry' : h % 3 ? 'Document Received' : 'Under Review'; }
  r.last = r.log[0].at; return r;
}
function ivSet(c, patch, act, d = '', by) {
  const at = ivNow(), r = { ...ivGet(c), ...patch, last: at };
  if (act) r.log = [{ a: act, at, by: by || emWho(), d }, ...r.log].slice(0, 80);
  ivPut(SQ_STORE, IV_KEY, { ...ivAll(), [c.id]: r }); ivSync(c); return r;
}
const ivLink = r => r.off ? 'Disabled' : new Date(r.exp) < new Date() ? 'Expired' : 'Active';
const ivUrl = r => IV_URL + r.tok;
const ivHref = r => `${location.origin}/invite/${encodeURIComponent(r.tok)}`;   // the address that works in this demo
/* keep the candidate's status and document score in step with the application */
function ivSync(c) {
  const r = ivGet(c), kept = !!ivAll()[c.id];
  if (c.group !== 'Documents') return;
  if (c.nw || kept) {
    c.docPct = r.app === 'Submitted' ? 100 : r.dp;
    c.status = r.app === 'Submitted' ? 'Documents Received' : c.status === 'Resubmission Required' ? c.status : r.inv === 'Not Sent' && r.app === 'Not Started' ? 'Not Started' : 'Pending Documents';
    if (c.nw) { c.consent = r.app === 'Submitted' ? 'Signed v2.1' : 'Pending'; c.checks.forEach(k => { k.status = c.status; }); }
  } else if (r.app === 'Submitted') c.docPct = 100; else if (r.app === 'Not Started') c.docPct = 0;
}

/* ---------- 2 · cases created here join the candidate list ---------- */
function ivAddCase(cu, k) {
  if (ivCand(k.id)) return ivCand(k.id);
  if (!clientBy(cu.code)) { CLIENTS.push({ code: cu.code, name: cu.name, industry: '—', status: 'Active', state: '', gstin: '', pan: '', tat: 10, terms: 'Net 30', cycle: 'Monthly', dpa: true, msa: '—', retention: '3 years', template: 'Standard v4', spoc: (cu.contacts[0] || {}).name || '', email: (cu.contacts[0] || {}).email || '', domains: [], pkg: [], active: 0, color: '#1240e0' }); }
  const made = new Date(k.at), seen = {}, who = { Address: 'Gokul Senthil', Education: 'Fathima Nazeer', Identity: 'Sneha Raman', Criminal: 'Sneha Raman' };
  const checks = k.tpls.map((t, i) => {
    const tp = ftBy(t.id) || {}, svc = t.svc && catBy(t.svc) ? t.svc : (tp.services || []).find(catBy), m = catBy(svc) || CATALOG.find(x => x.cat === tp.vt) || CATALOG[0];
    return { id: `CHK-${k.id.replace(/\D/g, '')}-${i + 1}`, code: m.code, cat: m.cat, label: t.name.replace(/ Check$/, ' check'), status: 'Not Started', assignee: who[m.cat] || EXECS[0].name, tat: m.tat, due: dAdd(made, m.tatd + 4), pct: 4, attempts: 0, detail: '', tpl: t.id, gen: !t.svc };
  }).filter(x => !seen[x.tpl] && (seen[x.tpl] = 1)).sort((a, b) => ckRank(a.code) - ckRank(b.code));
  const tatd = Math.max(5, ...checks.map(x => catBy(x.code).tatd));
  const c = { id: k.id, nw: true, by: k.by, name: k.cand, first: k.cand.split(' ')[0], client: cu.code, pkg: k.pkgName || (k.bill === 'check' ? 'Individual checks' : 'Selected checks'), status: 'Not Started', group: 'Documents', created: made, source: 'F4 Internal', de: DES[0].name, exec: EXECS[0].name,
    mobile: k.mobile, email: k.email, dob: k.dob ? fmtD(new Date(k.dob)) : '—', city: '—', father: '—', pan: '', aad: '—', ref: k.ref || '', checks, pct: 4, docPct: 0, done: 0, total: checks.length, result: 'N', batch: null, priority: /Urgent/.test(k.priority || '') ? 'Urgent' : 'Normal', consent: 'Pending', day: 1, tatd, due: dAdd(made, tatd + 4), exp: '—' };
  CANDS.push(c); ivSync(c); return c;
}
/* a brand-new case: random link, invitation not sent yet */
function ivCreate(cu, k) { const c = ivAddCase(cu, k); ivPut(SQ_STORE, IV_KEY, { ...ivAll(), [c.id]: ivBlank(ivTok(), k.at, k.by) }); ivSync(c); S.clSel = c.id; return c; }
cstAll().forEach(cu => (cu.cases || []).forEach(k => ivAddCase(cu, k)));
CANDS.forEach(ivSync);

/* ---------- 3 · staff side ---------- */
const IV_TONE = { 'Not Sent': '', Sent: 'info', Resent: 'info', Active: 'ok', Expired: 'warn', Disabled: 'bad', 'Not Started': '', 'In Progress': 'info', 'Draft Saved': 'warn', Submitted: 'ok', 'Document Pending': 'warn', 'Document Received': 'info', 'Under Review': 'info', 'Ready for Data Entry': 'ok' };
const ivChip = s => cfBadge(s, IV_TONE[s] || '');
const ivBar = (p, w = '') => `<span class="iv-bar ${w}" role="img" aria-label="${p}% complete"><i><b style="width:${p}%"></b></i><em>${p}%</em></span>`;
const ivB = (act, icon, l, c, o = {}) => `<button class="btn ${o.c || 'sm'}" data-act="${act}" data-id="${c.id}" title="${l}" ${o.hide ? `aria-label="${l}"` : ''}>${ic(icon, 'sm')}${o.hide ? '' : l}</button>`;
const ivSendL = r => r.inv === 'Not Sent' ? 'Send invitation' : 'Resend invitation';
function ivCard(c) {
  const r = ivGet(c), ln = ivLink(r);
  const f = (l, v) => `<div><dt>${l}</dt><dd>${v}</dd></div>`;
  return `<section class="cf-card iv-card" aria-label="Candidate invitation">
   <div class="iv-h"><h3>Candidate invitation</h3>${ivChip(r.app)}${ivChip(r.doc)}
    <div class="iv-a">${r.app === 'Submitted' ? '' : ivB('ivSend', 'send', ivSendL(r), c, { c: r.inv === 'Not Sent' ? 'sm primary' : 'sm' })}<button class="btn sm icon" data-act="ivMenu" data-id="${c.id}" aria-label="More invitation actions" aria-haspopup="menu">${ic('ellipsis', 'sm')}</button></div></div>
   <div class="iv-l ${ln === 'Active' ? '' : 'dead'}">${ic('link-2', 'sm')}<span class="iv-u" title="${ivUrl(r)}">${ivUrl(r)}</span>${ivB('ivCopy', 'copy', 'Copy link', c, { c: 'sm ghost' })}${ivB('ivOpen', 'external-link', 'Open link', c, { c: 'sm ghost' })}</div>
   <dl class="iv-f">${f('Invitation', ivChip(r.inv))}${f('Link', ivChip(ln))}${f('Sent on', ivDT(r.sentAt))}${f(ln === 'Expired' ? 'Expired on' : 'Expires on', ivD(r.exp))}${f('Last opened', ivDT(r.openAt))}${f('Completed', ivBar(r.pct))}</dl>
  </section>`;
}
/* one-line version for the list preview */
const ivStrip = c => { const r = ivGet(c); return `<div class="iv-strip">${ic('link-2', 'sm')}<span class="iv-u">${ivUrl(r)}</span>${ivChip(r.inv)}${ivBar(r.pct)}${ivB('ivCopy', 'copy', 'Copy link', c, { c: 'xs ghost icon', hide: 1 })}${ivB('ivOpen', 'external-link', 'Open candidate portal', c, { c: 'xs ghost icon', hide: 1 })}</div>`; };
/* optional columns for the candidate tables */
const ivAgo = iso => { if (!iso) return '—'; const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 6e4)); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} hr ago` : m < 2880 ? 'Yesterday' : `${Math.floor(m / 1440)} days ago`; };
const ivCols = () => [
  { k: 'ivInv', l: 'Invitation status', r: c => ivChip(ivGet(c).inv), sv: c => ivGet(c).inv, csv: c => ivGet(c).inv },
  { k: 'ivLink', l: 'Invitation link', r: c => { const r = ivGet(c), ln = ivLink(r); return `<span class="iv-td"><span class="mono small">${r.tok}</span>${ivB('ivCopy', 'copy', 'Copy invitation link', c, { c: 'xs ghost icon', hide: 1 })}${ln === 'Active' ? '' : ivChip(ln)}</span>`; }, sv: c => ivLink(ivGet(c)), csv: c => ivUrl(ivGet(c)) },
  { k: 'ivPct', l: 'Application progress', r: c => ivBar(ivGet(c).pct, 'sm'), sv: c => ivGet(c).pct, csv: c => `${ivGet(c).pct}%` },
  { k: 'ivDoc', l: 'Document status', r: c => ivChip(ivGet(c).doc), sv: c => ivGet(c).doc, csv: c => ivGet(c).doc },
  { k: 'ivLast', l: 'Last activity', r: c => `<span class="small nowrap">${ivAgo(ivGet(c).last)}</span>`, sv: c => ivGet(c).last, csv: c => ivDT(ivGet(c).last) }];
const ivItems = c => { const r = ivGet(c), d = `data-id="${c.id}"`; return [{ l: 'Copy invitation link', ic: 'copy', act: 'ivCopy', data: d }, { l: 'Open candidate portal', ic: 'external-link', act: 'ivOpen', data: d }, ...(r.app === 'Submitted' ? [] : [{ l: ivSendL(r), ic: 'send', act: 'ivSend', data: d }])]; };

/* activity timeline: [{ at, row: [tone, icon, title, detail, time, who] }] */
const IV_IC = { 'BGV Case Created': ['', 'user-plus'], 'Invitation Link Generated': ['', 'link-2'], 'Invitation Email Sent': ['', 'mail'], 'Invitation Resent': ['', 'send'], 'Candidate Opened Link': ['', 'eye'], 'Application Started': ['', 'pencil'], 'Draft Saved': ['', 'clock'], 'Documents Uploaded': ['ok', 'upload'], 'Application Submitted': ['ok', 'circle-check'], 'Link Regenerated': ['warn', 'refresh-cw'], 'Link Expired': ['warn', 'clock'], 'Link Disabled': ['bad', 'lock'], 'Link Enabled': ['ok', 'link-2'], 'Application Reopened': ['warn', 'pencil'] };
function ivActs(c) {
  const r = ivGet(c), L = r.log.map(e => ({ at: e.at, e }));
  if (ivLink(r) === 'Expired') L.push({ at: r.exp, e: { a: 'Link Expired', at: r.exp, by: 'System', d: '' } });
  const mail = emLogFor(c.id), rows = emActRows(c);
  return [...L.map(({ at, e }) => { const [t, i] = IV_IC[e.a] || ['', 'history']; return { at, row: [t, i, esc(e.a), esc(e.d || ''), `${emDay(at)} ${emTm(at)}`, e.by] }; }),
    ...mail.map((m, i) => ({ at: m.at, row: rows[i], inv: !!m.invite || !!m.nt })).filter(x => !x.inv), ...ntActs(c)].sort((a, b) => String(b.at).localeCompare(String(a.at))).map(x => x.row);
}

/* link actions */
const ivRe = () => { if (['candidate', 'candidates', 'collection'].includes(S.route)) rerender(); };
ACT.ivCopy = el => {
  const c = ivCand(el.dataset.id), u = ivHref(ivGet(c)), done = () => toast('Link copied · paste it in this browser to open the candidate page');
  const old = () => { const t = document.createElement('textarea'); t.value = u; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); ok ? done() : toast('Could not copy the link', 'bad'); };
  navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(u).then(done, old) : old();
};
ACT.ivOpen = el => window.open(ivHref(ivGet(ivCand(el.dataset.id))), '_blank', 'noopener');
ACT.ivSend = el => {
  const c = ivCand(el.dataset.id), r = ivGet(c);
  if (r.app === 'Submitted') { toast(`${esc(c.name)} has already submitted the application`, 'info'); return; }
  if (r.off) { toast('This link is disabled — enable it before sending', 'warn'); return; }
  closeAll(true); emCompose({ tpl: 'tpl_invite', cand: c.id, max: true, cc: true });
};
/* called by the composer after the invitation email is sent */
function ivSent(id, rec) { const c = ivCand(id); if (!c) return; const again = ivGet(c).inv !== 'Not Sent'; ivSet(c, { inv: again ? 'Resent' : 'Sent', sentAt: rec.at, exp: rec.invite.expires }, again ? 'Invitation Resent' : 'Invitation Email Sent', rec.to.join(', ')); }
ACT.ivMenu = (el, e) => {
  const c = ivCand(el.dataset.id), r = ivGet(c), ln = ivLink(r), d = `data-id="${c.id}"`, sub = r.app === 'Submitted';
  const st = (l, i, v) => ({ l, ic: i, act: 'ivDocSt', data: `${d} data-v="${v}"` });
  menu(el, [{ l: 'Regenerate link…', ic: 'refresh-cw', act: 'ivRegen', data: d }, ...(ln === 'Active' ? [{ l: 'Expire link now (demo)', ic: 'clock', act: 'ivExpire', data: d }] : []),
    { l: 'View activity', ic: 'history', act: 'ivLogGo', data: d },
    ...(sub ? ['-', ...(r.doc === 'Document Received' ? [st('Start document review', 'eye', 'Under Review')] : []), ...(r.doc !== 'Ready for Data Entry' ? [st('Ready for data entry', 'circle-check', 'Ready for Data Entry')] : []), ...(c.group === 'Documents' ? [{ l: 'Reopen application…', ic: 'pencil', act: 'ivReopen', data: d }] : [])] : []),
    '-', r.off ? { l: 'Enable link', ic: 'link-2', act: 'ivToggle', data: d } : { l: 'Disable link…', ic: 'lock', act: 'ivToggle', danger: true, data: d }]);
};
ACT.ivLogGo = el => { S.cand = el.dataset.id; S.tab.case = 'consent'; S.route === 'candidate' ? rerender() : go('candidate'); };
ACT.ivDocSt = el => { const c = ivCand(el.dataset.id); ivSet(c, { doc: el.dataset.v }, el.dataset.v === 'Under Review' ? 'Document Review Started' : 'Ready for Data Entry'); ivRe(); toast(`${esc(c.name)} · ${el.dataset.v}`); };
ACT.ivRegen = el => { const c = ivCand(el.dataset.id), r = ivGet(c);
  cstConfirm('Regenerate link?', `The current link for <b>${esc(c.name)}</b> will stop working. Send the new link to the candidate.`, 'Regenerate link', () => {
    const was = ivUrl(r), n = ivSet(c, { tok: ivTok(), old: [r.tok, ...(r.old || [])].slice(0, 20), off: false, exp: new Date(Date.now() + IV_DAYS * IV_DAY).toISOString(), inv: 'Not Sent', sentAt: '' }, 'Link Regenerated');
    if (EMC && EMC.invite && EMC.invite.cand === c.id) { const ed = $('#emEd'); EMC.body = (ed ? ed.innerHTML : EMC.body).split(was).join(ivUrl(n)); EMC.invite.url = ivUrl(n); emPaint(); }
    ivRe(); toast('New link ready · the old link no longer works'); }, { icon: 'refresh-cw' }); };
ACT.ivExpire = el => { const c = ivCand(el.dataset.id); ivSet(c, { exp: new Date(Date.now() - 1000).toISOString() }); ivRe(); toast('Link expired · resend the invitation to renew it', 'warn'); };
ACT.ivToggle = el => { const c = ivCand(el.dataset.id), r = ivGet(c), f = () => { ivSet(c, { off: !r.off }, r.off ? 'Link Enabled' : 'Link Disabled'); ivRe(); toast(r.off ? 'Link enabled' : 'Link disabled'); };
  r.off ? f() : cstConfirm('Disable link?', `<b>${esc(c.name)}</b> won’t be able to open the application until you enable the link again.`, 'Disable link', f, { icon: 'lock' }); };
ACT.ivReopen = el => { const c = ivCand(el.dataset.id);
  cstConfirm('Reopen application?', `<b>${esc(c.name)}</b> will be able to edit the application and submit it again.`, 'Reopen', () => { const r = ivGet(c); ivSet(c, { app: 'In Progress', pct: 95, doc: 'Document Pending', subAt: '', off: false, exp: new Date(Math.max(+new Date(r.exp), Date.now() + IV_DAYS * IV_DAY)).toISOString() }, 'Application Reopened'); ivRe(); toast('Application reopened · valid for 7 days'); }, { icon: 'pencil' }); };

/* the demo address in emails opens the simulated portal */
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest(`a[href^="${IV_URL}"]`); if (!a || a.closest('[contenteditable=true]')) return; e.preventDefault(); e.stopPropagation(); window.open(`${location.origin}/invite/${encodeURIComponent(a.getAttribute('href').slice(IV_URL.length))}`, '_blank', 'noopener'); }, true);
/* the portal runs in another tab: refresh this one when it changes something */
let IV_T = 0;
window.addEventListener('storage', e => {
  if (e.key !== IV_KEY) return; CANDS.forEach(ivSync);
  if (S.route === 'invite') { const c = IVP.c; if (!c) { ivStart(IVP.tok); return; } { const r = ivGet(c); if (r.tok !== IVP.tok || ivLink(r) !== 'Active' || (r.app === 'Submitted') !== (IVP.view !== 'form')) ivStart(IVP.tok); } return; }
  clearTimeout(IV_T); IV_T = setTimeout(() => { if (!$('.modal,.drawer,.menu') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) ivRe(); }, 400);
});

/* =====================================================================================================
   4 · CANDIDATE PORTAL
   ===================================================================================================== */
const IVP = { c: null, tok: '', steps: [], i: 0, v: {}, rep: {}, f: {}, e: {}, pick: {}, ok: {}, view: 'form', nav: false, newDocs: [], lost: false };
const IV_GRP = { Address: ['address', 'Address Verification', 'map-pin'], Employment: ['employment', 'Employment Verification', 'briefcase'], Education: ['education', 'Education Verification', 'graduation-cap'], Identity: ['identity', 'Identity Verification', 'id-card'], Reference: ['reference', 'Reference Verification', 'phone'], Criminal: ['criminal', 'Criminal Verification', 'gavel'] };
const IV_STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
/* the same detail is asked by several checks: fill it once, reuse it everywhere */
const IV_SK = { firstname: 'first', givenname: 'first', lastname: 'last', surname: 'last', name: 'name', employeename: 'name', studentname: 'name', dob: 'dob', dateofbirth: 'dob', fathername: 'father', fathersname: 'father', gender: 'gender', contact: 'mobile', emailid: 'email', panno: 'pan', pannumber: 'pan', aadhaarno: 'aad', aadhaarnumber: 'aad', presentaddress: 'addr', address: 'addr', addressline1: 'a1', address1: 'a1', addressline2: 'a2', address2: 'a2', addressline3: 'a3', address3: 'a3', talukdistrict: 'taluk', towncity: 'town', state: 'state', pincode: 'pin', clientemployeecode: 'ref' };
const IV_OPEN = /^(employer name|university name|institution name|course|education|education mode|study|year of passing|designation|employment \(|employment type|employment tenure|gap period|address type|residence type|qualification|occupation|state|country)/i;
const IV_INT = /^(batch|checks to run|physical verification|uan status|age$)/i;   // filled by the BGV team
const ivSkip = f => f.hidden || (f.roles && f.roles.length) || (f.map && /^(case|cand|client|user|vm|status)\./.test(f.map)) || ['verification', 'layout'].includes((FT_FIELDS[f.type] || [])[2]) || ['calc', 'table', 'location', 'statusind', 'cond', 'repeat'].includes(f.type) || IV_INT.test(f.label);
const ivData = t => (ftLive(t) || {}).data || t.data;
/* candidate-facing sections of one form template */
const ivSecs = (t, n) => ivData(t).body.sections.map(s => ({ id: s.id, title: s.title, desc: s.desc, repeat: s.repeat, max: s.maxRep || 5, n: s.repeat ? Math.max(1, n || 1) : 1, t, fields: s.fields.filter(f => !ivSkip(f)).map(f => ({ ...f, sk: /Family|Reference|Gap/.test(t.vt) ? '' : IV_SK[f.label.toLowerCase().replace(/[^a-z0-9]/g, '')] || '' })) })).filter(s => s.fields.length);
/* documents to upload: from the Check Master's "documents" list */
const ivDocs = k => { const m = catBy(k.code); return !m || m.docs === '—' ? [] : m.docs.split(/,\s*/).filter(d => !/consent|contacts|number|lab report|family details/i.test(d)).map((d, i) => { const l = d[0].toUpperCase() + d.slice(1) + (m.cat === 'Education' && !k.gen && m.name.includes('–') ? ` (${m.name.split('–')[1].trim()})` : ''); return { k: ftSlug(l), l, req: i === 0 && !/if any|\+/.test(d) }; }); };
function ivSteps(c) {
  const L = ftStore().list.filter(t => t.status === 'Active' && ['standard', 'hybrid'].includes(t.fmt)), by = {};
  const info = L.find(t => t.purpose === 'Candidate Information');
  const steps = [{ id: 'personal', t: 'Personal Information', ic: 'user', secs: info ? ivSecs(info) : ivSecs({ vt: '', data: { body: { sections: [ftSec('Basic information', [ftH('Name', { req: true }), ftDob('DOB', { req: true }), fx('phone', 'Contact', { req: true }), fx('email', 'Email ID', { req: true })])] } }, versions: [] }), docs: [] }];
  c.checks.forEach(k => {
    const [id, t, i] = IV_GRP[k.cat === 'Court Records' ? 'Criminal' : k.cat] || ['more', 'Additional Verification Checks', 'list-checks'];
    const st = by[id] = by[id] || { id, t, ic: i, tp: {}, docs: [] }, tp = (k.tpl && L.find(x => x.id === k.tpl)) || L.find(x => x.purpose === 'Verification' && (x.services || []).includes(k.code));
    if (tp) { const x = st.tp[tp.id] = st.tp[tp.id] || { t: tp, n: 0, codes: [], gen: false }; x.n++; x.codes.push(k.code); x.gen = x.gen || !!k.gen; }
    if (!(k.gen && k.cat === 'Identity')) ivDocs(k).forEach(d => { if (!st.docs.some(y => y.k === d.k)) st.docs.push(d); });
  });
  Object.values(by).forEach(st => {
    st.secs = Object.values(st.tp).flatMap(x => {
      let s = ivSecs(x.t, x.n);
      if (x.t.vt === 'Identity' && s.length > 1) {   // only the IDs that were ordered; with none named, the candidate chooses
        const want = x.codes.map(k => ({ PAN: /^PAN/i, AAD: /^Aadhaar/i, PASS: /^Passport/i })[k]).filter(Boolean);
        if (!x.gen && want.length) s = s.filter(z => want.some(w => w.test(z.title)));
        else { s.forEach(z => { z.id_ = z.title.replace(/ check details$/i, ''); }); st.pick = s; }
      }
      return s;
    });
  });
  const rest = Object.values(by).filter(s => s.secs.length || s.docs.length);
  return [...steps, ...rest.filter(s => s.id !== 'more'), ...rest.filter(s => s.id === 'more'), { id: 'consent', t: 'Declaration & Consent', ic: 'shield-check', secs: [], docs: [] }, { id: 'review', t: 'Review & Submit', ic: 'clipboard-check', secs: [], docs: [] }];
}
const IV_CONS = c => [['true', 'The details and documents I have given are true and complete.'], ['auth', `I authorise Voltech HR Services to verify them with my employers, institutions and public records for ${(clientBy(c.client) || {}).name}.`], ['priv', 'I have read how my information is used. It is used only for this verification, and I can withdraw my consent at any time.']];

/* ---------- answers ---------- */
const ivIso = d => { const x = new Date(d); return isNaN(x) || !/\d{4}/.test(d || '') ? '' : `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const ivBase = k => { const c = IVP.c, n = c.name.split(' '); return { name: c.name, first: n[0], last: n.slice(1).join(' '), mobile: c.mobile, email: c.email, dob: ivIso(c.dob), ref: c.ref || '' }[k] || ''; };
const ivOwn = sk => { for (const s of IVP.steps) for (const z of s.secs) for (const f of z.fields) if (f.sk === sk) { const v = IVP.v[f.id + '#0']; if (v) return v; } return ''; };
function ivVal(f, i = 0) {
  const own = IVP.v[`${f.id}#${i}`]; if (own != null) return own;
  if (f.sk && i === 0) { const v = f.sk === 'addr' ? ivOwn('addr') || ['a1', 'a2', 'town', 'state', 'pin'].map(ivOwn).filter(Boolean).join(', ') : ivOwn(f.sk) || ivBase(f.sk); if (v) return v; }
  return f.def ?? '';
}
const ivReps = s => IVP.rep[s.id] || s.n;
const ivShown = st => st.pick ? st.secs.filter(s => !s.id_ || ivPicked(st).includes(s.id_)) : st.secs;
const ivPicked = st => IVP.pick[st.id] || ['Aadhaar', 'PAN'];
const ivDocsOf = st => st.pick ? [...st.docs, ...ivPicked(st).map(x => ({ k: ftSlug(x + ' copy'), l: `${x} copy`, req: true }))] : st.docs;
/* show / hide / require rules from the form template's Logic tab */
function ivRule(s, i) {
  const d = s.t.id && ivData(s.t); if (!d || !(d.rules || []).some(r => r.on)) return null;
  const keep = { cfg: PV.cfg, vals: PV.vals, role: PV.role };
  try { PV.cfg = { data: d }; PV.role = 'superadmin'; PV.vals = {}; d.body.sections.forEach(z => z.fields.forEach(f => { PV.vals[f.id] = ivVal(f, z.repeat ? i : 0); })); return pvEval(); } catch (_) { return null; } finally { Object.assign(PV, keep); }
}
const ivFields = (s, i) => { const r = ivRule(s, i); return r && r.sec[s.id] === false ? [] : s.fields.map(f => ({ f, req: r ? r.st[f.id].req : !!f.req })).filter(x => !r || r.st[x.f.id].vis); };
function ivBad(f, v, req) {
  const e = Array.isArray(v) ? !v.length : f.type === 'daterange' ? !String(v).split('|')[0] : v === '' || v == null || v === false;
  if (e) return req ? (/dropdown|radio|mchoice|yna|checkbox|multiselect|date/.test(f.type) ? 'Select ' : 'Enter ') + (f.type === 'daterange' ? 'the dates' : f.type === 'date' ? 'the date' : /dropdown|radio|yna|choice|multi|checkbox/.test(f.type) ? 'an option' : 'this detail') : '';
  const s = String(v).trim(), l = f.label.toLowerCase(), today = ivIso(new Date().toISOString());
  if (f.type === 'email' && !CST_RE.email.test(s)) return 'Enter a valid email address';
  if (f.type === 'phone' && !cstPhoneOk(s)) return 'Enter a valid 10-digit mobile number';
  if (f.type === 'number' && (isNaN(+s) || (f.min !== '' && f.min != null && +s < +f.min) || (f.max !== '' && f.max != null && +s > +f.max))) return `Enter a number from ${f.min ?? 0} to ${f.max ?? '…'}`;
  if (f.type === 'daterange') { const [a, b] = s.split('|'); return !b ? (req ? 'Select the end date' : '') : b < a ? 'The end date is before the start date' : ''; }
  if (f.val === 'nofuture' && s > today) return 'This date can’t be in the future';
  if (/pincode/.test(l) && !/^\d{4,10}$/.test(s)) return 'Enter a valid pincode';
  if (/aadhaar n/.test(l) && !/^\d{12}$/.test(s.replace(/\s/g, ''))) return 'Enter the 12-digit Aadhaar number';
  if (/pan n/.test(l) && !/^[A-Z]{5}\d{4}[A-Z]$/i.test(s)) return 'Enter a valid PAN, e.g. ABCDE1234F';
  return '';
}
/* what is done and what is missing in one step */
function ivCheck(st) {
  const e = {}; let done = 0, all = 0; const t = (k, bad, req) => { if (req) { all++; if (!bad) done++; } if (bad) e[k] = bad; };
  if (st.id === 'consent') { IV_CONS(IVP.c).forEach(([k]) => t('ok:' + k, IVP.ok[k] ? '' : 'Tick this to continue', true)); t('ok:sign', (IVP.ok.sign || '').trim().length > 1 ? '' : 'Type your full name', true); return { e, done, all }; }
  if (st.pick && !ivPicked(st).length) t('pick', 'Choose at least one ID', true);
  ivShown(st).forEach(s => { for (let i = 0; i < ivReps(s); i++) ivFields(s, i).forEach(({ f, req }) => t(`${f.id}#${i}`, FT_FILE.has(f.type) ? (req && !(IVP.f['f_' + f.id + '_' + i] || []).length ? 'Upload this document' : '') : ivBad(f, ivVal(f, i), req), req)); });
  ivDocsOf(st).forEach(d => t('doc:' + d.k, d.req && !(IVP.f[d.k] || []).length ? 'Upload this document' : '', d.req));
  return { e, done, all };
}
const ivForm = () => IVP.steps.filter(s => s.id !== 'review');
const ivPct = () => { let d = 0, a = 0; ivForm().forEach(s => { const x = ivCheck(s); d += x.done; a += x.all; }); return Math.floor(d / Math.max(1, a) * 100); };
const ivDocPct = () => { let d = 0, a = 0; IVP.steps.forEach(s => ivDocsOf(s).forEach(x => { if (x.req) { a++; if ((IVP.f[x.k] || []).length) d++; } })); return a ? Math.floor(d / a * 100) : ivPct(); };

/* ---------- saving: plain answers → SQ_STORE, personal details → this tab only ---------- */
const ivSKey = () => 'sq.ivs.' + IVP.c.id;
function ivKeep() {
  const c = IVP.c, pub = {};
  IVP.steps.forEach(s => s.secs.forEach(z => z.fields.forEach(f => { if (IV_OPEN.test(f.label) && !['Confidential', 'Restricted'].includes(f.sens)) Object.keys(IVP.v).filter(k => k.startsWith(f.id + '#')).forEach(k => { pub[k] = IVP.v[k]; }); })));
  ivPut(SQ_STORE, IV_DKEY, { ...ivJson(SQ_STORE, IV_DKEY, {}), [c.id]: { v: pub, rep: IVP.rep, pick: IVP.pick, i: IVP.i } });
  ivPut(sessionStorage, ivSKey(), { v: IVP.v, ok: IVP.ok, f: Object.fromEntries(Object.entries(IVP.f).map(([k, L]) => [k, L.map(({ n, s, t }) => ({ n, s, t }))])) });
}
function ivSave(app, act, d) {
  const c = IVP.c; ivKeep();
  const files = IVP.steps.flatMap(s => ivDocsOf(s)).filter(x => (IVP.f[x.k] || []).length).map(x => x.l), patch = { pct: ivPct(), dp: ivDocPct(), files, ...(app ? { app } : {}) };
  if (IVP.newDocs.length) { ivSet(c, patch, 'Documents Uploaded', [...new Set(IVP.newDocs)].join(', '), 'Candidate'); IVP.newDocs = []; }
  ivSet(c, patch, act, d, 'Candidate');
}
let IV_ST = 0;
function ivTouch() {
  const r = ivGet(IVP.c);
  if (r.app === 'Not Started') ivSave('In Progress', 'Application Started'); else if (r.app === 'Draft Saved') ivSet(IVP.c, { app: 'In Progress' });
  clearTimeout(IV_ST); IV_ST = setTimeout(() => { if (S.route === 'invite' && IVP.view === 'form') { ivSave(); ivProg(); } }, 500);
}

/* ---------- sample answers (sample candidates and the demo "Fill sample details" link) ---------- */
function ivSampleV(f, i) {
  const l = f.label.toLowerCase(), o = f.type === 'dropdown' ? ivOpts(f, i) : f.opts || [], y = 2018 - i * 3;
  if (f.sk === 'aad') return '234567890123'; if (f.sk === 'pan') return 'ABCPK1234F';
  if (f.type === 'dropdown') return /state/.test(l) ? 'Tamil Nadu' : o[Math.min(i, o.length - 1)] || ''; if (['radio', 'mchoice', 'yna'].includes(f.type)) return o[0]; if (['checkbox', 'multiselect'].includes(f.type)) return o.slice(0, 1);
  if (f.type === 'daterange') return `${y}-06-01|${y + 2}-05-31`; if (f.type === 'date') return /expiry|till/.test(l) ? '2032-05-01' : /issue/.test(l) ? '2022-05-01' : '1995-06-18';
  if (f.type === 'number') return /passing/.test(l) ? '2016' : '45'; if (f.type === 'amount') return '45000'; if (f.type === 'phone') return '98400 12345'; if (f.type === 'email') return 'sample@mail.example'; if (f.type === 'consent') return true;
  const M = [[/pincode/, '600040'], [/father/, 'Raman Kumar'], [/employer|company/, ['Wipro Ltd', 'Freshworks', 'HCLTech'][i % 3]], [/university/, 'Anna University'], [/institution/, 'PSG College of Technology'], [/course/, 'B.E. Computer Science'], [/designation/, 'Software Engineer'], [/reference name|officer name/, 'Priya Nair'], [/relationship/, 'Reporting manager'], [/reason/, 'Career growth'], [/line ?1|^address 1/, '14, 2nd Cross Street'], [/line ?2|^address 2/, 'Anna Nagar West'], [/line ?3|^address 3/, 'Near the park'], [/town|city|place/, 'Chennai'], [/taluk/, 'Chennai'], [/address/, '14, 2nd Cross Street, Anna Nagar West, Chennai 600040'], [/first name/, 'Meena'], [/last name/, 'Kumar'], [/name/, 'Meena Kumar'], [/number|no\b|code/, 'TN' + (20251234 + i)], [/nationality/, 'Indian']];
  return (M.find(m => m[0].test(l)) || [0, 'Sample'])[1];
}
function ivFill(steps) {
  steps.forEach(st => {
    if (st.id === 'consent') { IV_CONS(IVP.c).forEach(([k]) => { IVP.ok[k] = true; }); IVP.ok.sign = IVP.c.name; }
    ivShown(st).forEach(s => { for (let i = 0; i < ivReps(s); i++) s.fields.forEach(f => { if (FT_FILE.has(f.type)) { if (f.req) IVP.f[`f_${f.id}_${i}`] = [{ n: 'sample.pdf', s: 182000, t: 'application/pdf' }]; } else if (ivBad(f, ivVal(f, i), f.req)) IVP.v[`${f.id}#${i}`] = ivSampleV(f, i); }); });
    ivDocsOf(st).forEach(d => { if (d.req && !(IVP.f[d.k] || []).length) IVP.f[d.k] = [{ n: `${d.k}.pdf`, s: 182000, t: 'application/pdf' }]; });
  });
}

/* ---------- open a link ---------- */
const ivMast = c => `<header class="ivp-top"><div class="ivp-w"><div class="ivp-brand"><b>Voltech HR Services</b><span>Background Verification Portal</span></div>${c ? `<div class="ivp-ref"><small>Reference ID</small><b>${esc(c.id)}</b></div>` : ''}<button type="button" class="btn ivp-help" data-act="ivHelp" aria-label="Help and support">${ic('circle-help', 'sm')}<span>Help &amp; Support</span></button></div></header>`;
function ivRoute(tok) {
  closeAll(true); emClose(); S.route = 'invite'; IVP.tok = tok; IVP.c = null; document.title = 'Background Verification Portal · Voltech HR Services';
  $('#root').innerHTML = `<div class="ivp" id="ivp">${ivMast()}<div class="ivp-w ivp-load" aria-busy="true" aria-label="Loading your application"><span class="sq-skeleton"></span><span class="sq-skeleton"></span><span class="sq-skeleton"></span></div></div>`;
  setTimeout(() => { if (S.route === 'invite' && IVP.tok === tok) ivStart(tok); }, 450);
}
const ivStop = (i, t, p) => { IVP.c = null; $('#root').innerHTML = `<div class="ivp" id="ivp">${ivMast()}<main class="ivp-w"><section class="ivp-msg"><span class="ivp-msg-i">${ic(i, 'lg')}</span><h1>${t}</h1><p>${p}</p><button type="button" class="btn" data-act="ivHelp">Contact support</button></section></main></div>`; };
function ivStart(tok) {
  const c = CANDS.find(x => ivGet(x).tok === tok), r = c && ivGet(c);
  if (!c) return CANDS.some(x => (ivGet(x).old || []).includes(tok)) ? ivStop('refresh-cw', 'This link has been replaced', 'A newer link was created for you. Please use the link in your latest email.') : ivStop('link-2', 'Link not found', 'Please check the link in your invitation email.');
  if (ivLink(r) === 'Disabled') return ivStop('lock', 'This link is turned off', 'Please contact the BGV team to continue your application.');
  if (ivLink(r) === 'Expired') return ivStop('clock', 'This link has expired', `It was valid until ${ivD(r.exp)}. Please ask the BGV team for a new invitation.`);
  Object.assign(IVP, { c, tok, v: {}, rep: {}, f: {}, e: {}, pick: {}, ok: {}, i: 0, nav: false, newDocs: [], lost: false, view: r.app === 'Submitted' ? 'done' : 'form' });
  IVP.steps = ivSteps(c);
  const d = ivJson(SQ_STORE, IV_DKEY, {})[c.id], s = ivJson(sessionStorage, ivSKey(), null);
  if (d || s) { Object.assign(IVP.v, d && d.v, s && s.v); Object.assign(IVP, { rep: (d && d.rep) || {}, pick: (d && d.pick) || {}, ok: (s && s.ok) || {}, f: (s && s.f) || {} }); IVP.i = Math.min((d && d.i) || 0, IVP.steps.length - 1); IVP.lost = !s && r.app !== 'Submitted'; }
  else if (!c.nw && r.pct) { const F = ivForm(); ivFill(F.slice(0, r.app === 'Submitted' ? F.length : Math.max(1, Math.round(F.length * r.pct / 100) - 1))); }
  if (!r.openAt || Date.now() - new Date(r.openAt) > 6e4) ivSet(c, { openAt: ivNow() }, 'Candidate Opened Link', '', 'Candidate');
  ivPaint();
}

/* ---------- page ---------- */
const ivStat = st => { const x = ivCheck(st), n = Object.keys(x.e).length; return !n ? 'done' : x.done && ivGet(IVP.c).app !== 'Not Started' ? 'part' : ''; };
function ivNavHTML() {
  return IVP.steps.map((s, i) => { const st = s.id === 'review' ? '' : ivStat(s); return `<li><button type="button" class="${i === IVP.i ? 'on' : ''} ${st}" data-act="ivGo" data-i="${i}" ${i === IVP.i ? 'aria-current="step"' : ''}><i>${st === 'done' ? ic('check', 'sm') : i + 1}</i><span><b>${s.t}</b><small>${s.id === 'review' ? 'Check and send' : st === 'done' ? 'Completed' : st === 'part' ? 'In progress' : 'Not started'}</small></span></button></li>`; }).join('');
}
function ivProg() { const n = $('#ivNav'), p = ivPct(); if (n) n.innerHTML = ivNavHTML(); $$('.ivp [data-ivpct]').forEach(x => { x.style.width = p + '%'; }); $$('.ivp [data-ivpt]').forEach(x => { x.textContent = p + '%'; }); $$('.ivp [data-ivapp]').forEach(x => { x.innerHTML = ivChip(ivGet(IVP.c).app); }); }
function ivPaint(keep) {
  const c = IVP.c, r = ivGet(c), cl = clientBy(c.client) || { name: c.client }, root = $('#root');
  const y = keep ? scrollY : 0, foc = keep && document.activeElement && document.activeElement.id;
  if (IVP.view === 'done') root.innerHTML = `<div class="ivp" id="ivp">${ivMast(c)}<main class="ivp-w"><section class="ivp-msg ok"><svg class="ivp-tick" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><path d="m20 33 8.5 8.5L45 25"/></svg><h1>Application Submitted Successfully</h1><p>Thank you, ${esc(c.name)}. The BGV team will review your details and contact you if anything else is needed.</p><dl><div><dt>Candidate reference ID</dt><dd>${esc(c.id)}</dd></div><div><dt>Submitted on</dt><dd>${ivDT(r.subAt)}</dd></div></dl><button type="button" class="btn" data-act="ivView" data-v="read">View my application</button></section></main></div>`;
  else if (IVP.view === 'read') root.innerHTML = `<div class="ivp" id="ivp">${ivMast(c)}<main class="ivp-w ivp-read"><div class="ivp-rh"><button type="button" class="btn" data-act="ivView" data-v="done">${ic('arrow-left', 'sm')}Back</button><div><h1>Your application</h1><p>Submitted on ${ivDT(r.subAt)}. It can’t be changed unless the BGV team reopens it.</p></div></div>${ivSummary(false)}</main></div>`;
  else {
    const st = IVP.steps[IVP.i], p = r.app === 'Not Started' ? 0 : ivPct(), last = st.id === 'review';
    root.innerHTML = `<div class="ivp" id="ivp">${ivMast(c)}<div class="ivp-w">
     ${IVP.i === 0 ? `<section class="ivp-hi"><div><h1>Welcome, ${esc(c.name)}</h1><p>${esc(cl.name)} has asked us to verify your background. Complete each section, upload your documents, then submit. You can save and come back before the link expires.</p></div>
      <dl><div><dt>Status</dt><dd data-ivapp>${ivChip(r.app)}</dd></div><div><dt>Completed</dt><dd data-ivpt>${p}%</dd></div><div><dt>Link valid until</dt><dd>${ivD(r.exp)}</dd></div></dl></section>` : ''}
     ${IVP.lost ? `<div class="callout info ivp-note">${ic('lock')}<div>To protect your privacy, personal details and files aren’t kept after the tab is closed. Please add them again.</div></div>` : ''}
     <div class="ivp-g">
      <aside class="ivp-nav ${IVP.nav ? 'open' : ''}" aria-label="Application sections">
       <button type="button" class="ivp-nt" data-act="ivNav" aria-expanded="${IVP.nav}" aria-controls="ivNav"><span><small>Step ${IVP.i + 1} of ${IVP.steps.length}</small><b>${st.t}</b></span><em data-ivpt>${p}%</em>${ic('chevron-down', 'sm')}</button>
       <div class="ivp-pb"><i data-ivpct style="width:${p}%"></i></div><p class="ivp-pt"><b data-ivpt>${p}%</b> completed</p>
       <ol id="ivNav">${ivNavHTML()}</ol></aside>
      <main class="ivp-c" id="ivMain"><div class="ivp-ch"><h2 tabindex="-1" id="ivH">${st.t}</h2><p>${last ? 'Check everything before you submit. You can edit any section.' : st.id === 'consent' ? 'Read and accept these before you submit.' : 'Fields marked <span class="req">*</span> are required.'}</p></div>${last ? ivReview() : st.id === 'consent' ? ivConsent() : ivStepHTML(st)}</main>
     </div></div>
     <footer class="ivp-bar"><div class="ivp-w"><button type="button" class="btn" data-act="ivPrev" ${IVP.i ? '' : 'disabled'}>${ic('arrow-left', 'sm')}<span>Previous</span></button><span class="grow"></span><button type="button" class="btn" data-act="ivDraft">Save draft</button><button type="button" class="btn primary" data-act="${last ? 'ivSubmit' : 'ivNext'}">${last ? 'Submit' : 'Continue'}${ic(last ? 'check' : 'arrow-right', 'sm')}</button></div></footer></div>`;
  }
  scrollTo(0, y); if (foc) $('#' + CSS.escape(foc))?.focus({ preventScroll: true });
}
const ivErrT = k => IVP.e[k] ? `<span class="err" role="alert">${esc(IVP.e[k])}</span>` : '';
function ivOpts(f, i) {
  if (f.map === 'geo.country') return Object.keys(FT_GEO);
  if (f.map === 'geo.state') { const s = IVP.steps.flatMap(x => x.secs).find(z => z.fields.some(y => y.id === f.id)), co = s && s.fields.find(y => y.map === 'geo.country'), v = co ? ivVal(co, i) || 'India' : 'India'; return v === 'India' ? IV_STATES : Object.keys(FT_GEO[v] || {}); }
  return f.map === 'doc.type' ? FT_DOCS : f.opts || [];
}
function ivF({ f, req }, i) {
  const k = `${f.id}#${i}`, id = `iv_${f.id}_${i}`, v = ivVal(f, i), er = IVP.e[k], a = `id="${id}" data-iv="${k}" ${er ? 'aria-invalid="true"' : ''}`, ph = esc(f.ph || ''); let x;
  if (FT_FILE.has(f.type)) return `<div class="field full">${ivDocRow({ k: `f_${f.id}_${i}`, l: f.label, req }, k)}</div>`;
  if (f.type === 'consent') return `<label class="ivp-ck ${er ? 'bad' : ''}"><input type="checkbox" ${a} ${v === true ? 'checked' : ''}><span>${esc(f.label)}</span></label>`;
  if (['textarea', 'address', 'vremarks'].includes(f.type)) x = `<textarea class="textarea" ${a} rows="3" placeholder="${ph}">${esc(v)}</textarea>`;
  else if (f.type === 'dropdown') x = `<select class="select" ${a}><option value="">Select</option>${ivOpts(f, i).map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  else if (f.type === 'daterange') { const [p, q] = String(v || '|').split('|'); x = `<div class="ivp-2"><input class="input" type="date" ${a} data-part="0" value="${esc(p)}" aria-label="${esc(f.label)} from"><input class="input" type="date" data-iv="${k}" data-part="1" value="${esc(q || '')}" aria-label="${esc(f.label)} to"></div>`; }
  else if (['radio', 'mchoice', 'yna', 'checkbox', 'multiselect', 'rating'].includes(f.type)) { const m = /checkbox|multiselect/.test(f.type), L = f.type === 'rating' ? ['1', '2', '3', '4', '5'] : f.type === 'yna' && !(f.opts || []).length ? ['Yes', 'No', 'Not Applicable'] : f.opts || []; x = `<div class="ivp-o" role="group" aria-label="${esc(f.label)}">${L.map((o, n) => `<label><input type="${m ? 'checkbox' : 'radio'}" name="${id}" ${n ? '' : `id="${id}"`} data-iv="${k}" ${m ? 'data-multi="1"' : ''} value="${esc(o)}" ${(m ? (v || []).includes(o) : v === o) ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`; }
  else { const T = { number: 'number', email: 'email', phone: 'tel', url: 'url', date: 'date', vdate: 'date' }[f.type] || 'text'; x = `<input class="input" type="${T}" ${a} value="${esc(v)}" placeholder="${ph || (/pan n/i.test(f.label) ? 'ABCDE1234F' : '')}" autocomplete="off" ${f.type === 'amount' || /pincode|aadhaar n/i.test(f.label) ? 'inputmode="numeric"' : ''} ${f.val === 'nofuture' ? `max="${ivIso(new Date().toISOString())}"` : ''} ${f.maxLen ? `maxlength="${f.maxLen}"` : ''}>`; }
  return `<div class="field ${f.w === 'full' ? 'full' : ''} ${er ? 'bad' : ''}"><label for="${id}">${esc(f.label)}${req ? ' <span class="req">*</span>' : ''}</label>${x}${f.help ? `<span class="hint">${esc(f.help)}</span>` : ''}${ivErrT(k)}</div>`;
}
const ivKb = n => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
function ivDocRow(d, ek) {
  const L = IVP.f[d.k] || [], er = IVP.e[ek || 'doc:' + d.k];
  return `<div class="ivp-d ${er ? 'bad' : ''}" data-doc="${d.k}"><div class="ivp-dh"><span class="ivp-di ${L.length ? 'ok' : ''}">${ic(L.length ? 'check' : 'file-text', 'sm')}</span><div><b>${esc(d.l)}${d.req ? ' <span class="req">*</span>' : ''}</b><small>${er ? `<span class="err" role="alert">${esc(er)}</span>` : 'PDF, JPG or PNG, up to 5 MB'}</small></div>
    <label class="btn ivp-up" tabindex="0">${ic('upload', 'sm')}${L.length ? 'Add' : 'Upload'}<input type="file" data-ivf="${d.k}" data-l="${esc(d.l)}" accept=".pdf,.jpg,.jpeg,.png" multiple aria-label="Upload ${esc(d.l)}"></label></div>
   ${L.map((x, n) => `<div class="ivp-fl"><span>${esc(x.n)}</span><small>${ivKb(x.s)}</small><button type="button" class="btn ghost icon" data-act="ivFv" data-k="${d.k}" data-n="${n}" aria-label="Preview ${esc(x.n)}" title="Preview">${ic('eye', 'sm')}</button><button type="button" class="btn ghost icon" data-act="ivFx" data-k="${d.k}" data-n="${n}" aria-label="Remove ${esc(x.n)}" title="Remove">${ic('trash-2', 'sm')}</button></div>`).join('')}</div>`;
}
function ivStepHTML(st) {
  const D = ivDocsOf(st), pk = st.pick ? `<fieldset class="ivp-s"><legend>Which IDs can you share?</legend><div class="ivp-o">${st.pick.map(s => `<label><input type="checkbox" data-ivpick="${st.id}" value="${esc(s.id_)}" ${ivPicked(st).includes(s.id_) ? 'checked' : ''}><span>${esc(s.id_)}</span></label>`).join('')}</div>${ivErrT('pick')}</fieldset>` : '';
  return pk + ivShown(st).map(s => { const n = ivReps(s); return [...Array(n)].map((_, i) => { const F = ivFields(s, i); return F.length ? `<fieldset class="ivp-s"><legend>${esc(s.title.replace(/ check details$/i, ' details'))}${n > 1 ? ` ${i + 1}` : ''}</legend>${s.desc && !i ? `<p>${esc(s.desc)}</p>` : ''}<div class="form-grid">${F.map(x => ivF(x, i)).join('')}</div>${s.repeat && i === n - 1 ? `<div class="ivp-r">${n < s.max ? `<button type="button" class="btn" data-act="ivRep" data-s="${s.id}" data-d="1">${ic('plus', 'sm')}Add another</button>` : ''}${n > 1 ? `<button type="button" class="btn ghost" data-act="ivRep" data-s="${s.id}" data-d="-1">Remove last</button>` : ''}</div>` : ''}</fieldset>` : ''; }).join(''); }).join('')
    + (D.length ? `<fieldset class="ivp-s"><legend>Documents</legend>${D.map(d => ivDocRow(d)).join('')}</fieldset>` : '');
}
const ivConsent = () => `<fieldset class="ivp-s"><legend>Declaration</legend>${IV_CONS(IVP.c).map(([k, l]) => `<label class="ivp-ck ${IVP.e['ok:' + k] ? 'bad' : ''}"><input type="checkbox" id="ivok_${k}" data-ivok="${k}" ${IVP.ok[k] ? 'checked' : ''}><span>${esc(l)}${ivErrT('ok:' + k)}</span></label>`).join('')}
   <div class="field ivp-sign ${IVP.e['ok:sign'] ? 'bad' : ''}"><label for="ivok_sign">Type your full name as signature <span class="req">*</span></label><input class="input" id="ivok_sign" data-ivok="sign" value="${esc(IVP.ok.sign || '')}" autocomplete="off">${ivErrT('ok:sign')}</div></fieldset>`;
function ivSummary(edit) {
  const show = (f, i) => { const v = ivVal(f, i); return v === true ? 'Yes' : Array.isArray(v) ? v.join(', ') : f.type === 'daterange' ? String(v).split('|').filter(Boolean).map(ivD).join(' – ') : f.type === 'date' && v ? ivD(v) : String(v); };
  const gone = !edit && !ivJson(sessionStorage, ivSKey(), null) && !!ivAll()[IVP.c.id] && !!ivJson(SQ_STORE, IV_DKEY, {})[IVP.c.id], none = r => r && gone ? '<span class="faint">Provided</span>' : '<span class="faint">—</span>';
  return `<section class="ivp-s"><div class="ivp-sh"><h3>Assigned verification checks</h3></div><div class="ivp-tags">${[...new Set(IVP.c.checks.map(k => k.label))].map(x => `<span>${esc(x)}</span>`).join('')}</div></section>` + ivForm().map(st => {
    const miss = edit ? Object.keys(ivCheck(st).e).length : 0, D = ivDocsOf(st);
    const kv = st.id === 'consent' ? `<ul class="ivp-dec">${IV_CONS(IVP.c).map(([k, l]) => `<li>${ic(IVP.ok[k] || gone ? 'circle-check' : 'circle', 'sm')}${esc(l)}</li>`).join('')}</ul><dl><div><dt>Signed by</dt><dd>${esc(IVP.ok.sign || (gone ? IVP.c.name : '')) || none()}</dd></div></dl>`
      : ivShown(st).map(s => [...Array(ivReps(s))].map((_, i) => `<h4>${esc(s.title.replace(/ check details$/i, ' details'))}${ivReps(s) > 1 ? ` ${i + 1}` : ''}</h4><dl>${ivFields(s, i).filter(x => x.req || String(ivVal(x.f, i)).replace('|', '')).map(({ f, req }) => `<div><dt>${esc(f.label)}</dt><dd>${FT_FILE.has(f.type) ? esc((IVP.f[`f_${f.id}_${i}`] || []).map(x => x.n).join(', ')) || none(req) : esc(show(f, i)) || none(req)}</dd></div>`).join('')}</dl>`).join('')).join('');
    return `<section class="ivp-s"><div class="ivp-sh"><h3>${st.t}</h3>${miss ? `<span class="cf-badge warn">${miss} to complete</span>` : ''}${edit ? `<button type="button" class="btn" data-act="ivGo" data-i="${IVP.steps.indexOf(st)}" aria-label="Edit ${st.t}">${ic('pencil', 'sm')}Edit</button>` : ''}</div>${kv}${D.length ? `<h4>Documents</h4><dl>${D.map(d => { const L = IVP.f[d.k] || []; return `<div><dt>${esc(d.l)}</dt><dd>${L.length ? esc(L.map(x => x.n).join(', ')) : none(d.req)}</dd></div>`; }).join('')}</dl>` : ''}</section>`;
  }).join('');
}
const ivReview = () => `${ivSummary(true)}<label class="ivp-ck last ${IVP.e.final ? 'bad' : ''}"><input type="checkbox" id="ivok_final" data-ivok="final" ${IVP.ok.final ? 'checked' : ''}><span>I have checked my application and agree to submit it for verification. <span class="req">*</span>${ivErrT('final')}</span></label>`;

/* ---------- portal actions ---------- */
const ivTo = i => { IVP.i = i; IVP.e = {}; IVP.nav = false; ivKeep(); ivPaint(); $('#ivH')?.focus({ preventScroll: true }); if (i) { const g = $('.ivp-g'); if (g) g.scrollIntoView({ block: 'start' }); } };
const ivFail = e => { IVP.e = e; ivPaint(true); const el = $('.ivp-c [aria-invalid=true],.ivp-c .bad input,.ivp-c .bad'); if (el) { (el.closest('.field,.ivp-d,.ivp-ck') || el).scrollIntoView({ block: 'center' }); el.focus?.({ preventScroll: true }); } const n = Object.keys(e).length; toast(`${n} detail${n > 1 ? 's' : ''} to complete`, 'warn'); };
ACT.ivGo = el => ivTo(+el.dataset.i);
ACT.ivNav = () => { IVP.nav = !IVP.nav; const n = $('.ivp-nav'); n.classList.toggle('open', IVP.nav); $('.ivp-nt').setAttribute('aria-expanded', IVP.nav); };
ACT.ivPrev = () => { if (IVP.i) ivTo(IVP.i - 1); };
ACT.ivNext = () => { const { e } = ivCheck(IVP.steps[IVP.i]); if (Object.keys(e).length) return ivFail(e); const r = ivGet(IVP.c); ivSave('In Progress', r.app === 'Not Started' ? 'Application Started' : ''); ivTo(IVP.i + 1); };
ACT.ivDraft = el => { el.setAttribute('aria-busy', 'true'); el.disabled = true; setTimeout(() => { ivSave('Draft Saved', 'Draft Saved', `${ivPct()}% complete`); el.removeAttribute('aria-busy'); el.disabled = false; ivProg(); toast('Draft saved'); }, 400); };
ACT.ivRep = el => { const s = IVP.steps.flatMap(x => x.secs).find(x => x.id === el.dataset.s), n = ivReps(s) + +el.dataset.d; if (+el.dataset.d < 0) s.fields.forEach(f => { delete IVP.v[`${f.id}#${n}`]; }); IVP.rep[s.id] = n; ivTouch(); ivPaint(true); };
ACT.ivView = el => { IVP.view = el.dataset.v; ivPaint(); };
ACT.ivSubmit = () => {
  const bad = ivForm().find(s => Object.keys(ivCheck(s).e).length);
  if (bad) { const e = ivCheck(bad).e; IVP.i = IVP.steps.indexOf(bad); return ivPaint(), ivFail(e); }
  if (!IVP.ok.final) return ivFail({ final: 'Tick this to submit' });
  modal('Submit your application?', `<p class="muted">You won’t be able to change it after submitting, unless the BGV team reopens it.</p>`, { size: 'sm', foot: `<button class="btn" data-act="closeAll">Go back</button><button class="btn primary" data-act="ivSubmitOk">Submit application</button>` });
};
ACT.ivSubmitOk = el => {
  if (el.disabled) return; el.disabled = true; el.setAttribute('aria-busy', 'true');
  setTimeout(() => { clearTimeout(IV_ST); ivSave(); ivSet(IVP.c, { app: 'Submitted', subAt: ivNow(), pct: 100, dp: 100, doc: 'Document Received' }, 'Application Submitted', '', 'Candidate'); closeAll(true); IVP.view = 'done'; ivPaint(); }, 700);
};
ACT.ivHelp = () => modal('Help & Support', `<div class="ivp-hp"><p>Contact the Voltech BGV team if your link doesn’t open or you’re not sure what to upload.</p><a href="mailto:${EM_FROM.email}">${ic('mail', 'sm')}${EM_FROM.email}</a>${IVP.c && IVP.view === 'form' ? `<hr><button type="button" class="btn sm" data-act="ivDemo">${ic('sparkles', 'sm')}Fill sample details (demo only)</button>` : ''}</div>`, { size: 'sm', foot: '<button class="btn primary" data-act="closeAll">Close</button>' });
ACT.ivDemo = () => { ivFill(ivForm()); ivTouch(); closeAll(true); IVP.e = {}; ivPaint(true); toast('Sample details added'); };
ACT.ivFx = el => { const L = IVP.f[el.dataset.k], x = L.splice(+el.dataset.n, 1)[0]; if (x && x.u) URL.revokeObjectURL(x.u); ivTouch(); ivPaint(true); };
ACT.ivFv = el => { const x = IVP.f[el.dataset.k][+el.dataset.n]; modal(esc(x.n), x.u ? /^image/.test(x.t) ? `<img class="ivp-pv" src="${x.u}" alt="${esc(x.n)}">` : `<iframe class="ivp-pv" src="${x.u}" title="${esc(x.n)}"></iframe>` : empty('Preview not available', 'This file was added before the page was refreshed, or it is a sample file.', 'file-text'), { size: 'lg', foot: '<button class="btn" data-act="closeAll">Close</button>' }); };
document.addEventListener('input', e => {
  const t = e.target; if (S.route !== 'invite' || !t.dataset) return;
  const clr = k => { if (IVP.e[k]) { delete IVP.e[k]; const b = t.closest('.bad'); if (b) { b.classList.remove('bad'); b.querySelector('.err')?.remove(); } t.removeAttribute('aria-invalid'); } };
  if (t.dataset.ivok) { IVP.ok[t.dataset.ivok] = t.type === 'checkbox' ? t.checked : t.value; clr(t.dataset.ivok === 'final' ? 'final' : 'ok:' + t.dataset.ivok); ivTouch(); return; }
  if (!t.dataset.iv) return; const k = t.dataset.iv;
  if (t.dataset.multi) { const s = new Set(IVP.v[k] || []); t.checked ? s.add(t.value) : s.delete(t.value); IVP.v[k] = [...s]; }
  else if (t.dataset.part != null) { const [id, i] = k.split('#'), f = IVP.steps.flatMap(s => s.secs).flatMap(s => s.fields).find(x => x.id === id), p = String(ivVal(f, +i) || '|').split('|'); p[+t.dataset.part] = t.value; IVP.v[k] = `${p[0] || ''}|${p[1] || ''}`; }
  else IVP.v[k] = t.type === 'checkbox' ? t.checked : t.value;
  clr(k); ivTouch();
});
document.addEventListener('change', e => {
  const t = e.target; if (S.route !== 'invite' || !t.dataset) return;
  if (t.dataset.ivpick) { const st = IVP.steps[IVP.i], s = new Set(ivPicked(st)); t.checked ? s.add(t.value) : s.delete(t.value); IVP.pick[st.id] = st.pick.map(x => x.id_).filter(x => s.has(x)); ivTouch(); ivPaint(true); return; }
  if (t.dataset.ivf) {
    const k = t.dataset.ivf, L = IVP.f[k] = IVP.f[k] || [];
    const ok = [...t.files].filter(f => { const m = !/\.(pdf|jpe?g|png)$/i.test(f.name) ? 'isn’t a PDF, JPG or PNG file' : f.size > 5 * 1048576 ? 'is larger than 5 MB' : ''; if (m) toast(`${esc(f.name)} ${m}`, 'bad'); return !m; });
    if (!ok.length) { t.value = ''; return; }
    const b = t.closest('.ivp-up'); b.setAttribute('aria-busy', 'true'); t.disabled = true;
    setTimeout(() => { ok.forEach(f => L.push({ n: f.name, s: f.size, t: f.type, u: URL.createObjectURL(f) })); IVP.newDocs.push(t.dataset.l); delete IVP.e['doc:' + k]; Object.keys(IVP.e).forEach(x => { if ('f_' + x.replace('#', '_') === k) delete IVP.e[x]; }); ivTouch(); if (IVP.view === 'form') ivPaint(true); toast(`${esc(t.dataset.l)} uploaded`); }, 500); return;
  }
  /* dropdowns and choices can change other fields (country → state, template rules) */
  if (t.dataset.iv && (t.tagName === 'SELECT' || /radio|checkbox/.test(t.type))) ivPaint(true);
});
document.addEventListener('keydown', e => { const l = e.target.closest && e.target.closest('.ivp-up'); if (l && e.target === l && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); l.querySelector('input').click(); } });
