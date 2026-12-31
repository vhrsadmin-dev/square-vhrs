/* =====================================================================================================
   CASE NOTIFICATIONS — mail pop-ups, bell, mailbox "Case activity" folder and Notification Rules.
   One entry point: ntFire(type, { c, k, remarks, client, … }) after a case activity succeeds. It reads the
   rule for that activity, works out the recipients from the case (check holder, team leader, CRT, SPOC …),
   stores one event with a read state per person, sends the mails and shows the pop-ups.
   Client users only ever see ntView(ev, 'client'): client message and shared files, never internal remarks.
   Prototype persistence: localStorage. With a backend, recipients and the client view MUST be enforced there.
   ===================================================================================================== */
const NT_KEY = 'sq.notify.v1', NT_RKEY = 'sq.notify.rules.v1', NT_MAX = 250;
Object.assign(ICONS, {
  'bell-ring': '<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/><path d="M22 8c0-2.3-.8-4.3-2-6"/><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>',
  'lightbulb': '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
});

/* ---------- the 16 activities. src = who does it · g = pair it belongs to (raise ↔ clear) · priv = never shown to clients ---------- */
const NT_STD = ['holder', 'tl', 'crt', 'mgr'], NT_QC = ['holder', 'tl', 'qc', 'qctl', 'crt', 'mgr'];
const NT_TYPES = [
  { k: 'new', n: 'New Cases Received', src: 'Client', ic: 'user-plus', tone: 'info', st: 'Received', int: ['bvs'], ti: 'A new case has arrived. Check the details and start document collection.', tc: 'We have received your verification request. Verification starts once the documents are complete.', by: 'Submitted by' },
  { k: 'ins_raise', g: 'ins', n: 'Insufficiency Raised', src: 'Internal', ic: 'file-warning', tone: 'warn', st: 'Insufficient', ti: 'TAT is paused until the client responds.', tc: 'We need a document or a decision from you to continue this check.' },
  { k: 'ins_clear', g: 'ins', n: 'Insufficiency Cleared', src: 'Client', ic: 'circle-check', tone: 'ok', st: 'Cleared', ti: 'The client has responded. Continue the check.', tc: 'Thank you. We have your response and the check will continue.' },
  { k: 'neg_raise', g: 'neg', n: 'Negative Intimation Raised', src: 'Internal', ic: 'shield-alert', tone: 'bad', st: 'Awaiting client', ti: 'A negative finding was shared with the client for a decision.', tc: 'A check has a negative finding. Please tell us how to proceed.' },
  { k: 'neg_clear', g: 'neg', n: 'Negative Intimation Cleared', src: 'Client', ic: 'badge-check', tone: 'ok', st: 'Cleared', ti: 'The client has given a decision on the negative finding.', tc: 'Thank you. Your decision has been recorded.' },
  { k: 'sug_raise', g: 'sug', n: 'Suggestion Raised', src: 'Internal', ic: 'lightbulb', tone: 'warn', st: 'Awaiting client', ti: 'A discrepancy was shared with the client for a decision.', tc: 'A check has a discrepancy. Please tell us how to proceed.' },
  { k: 'sug_clear', g: 'sug', n: 'Suggestion Cleared', src: 'Client', ic: 'circle-check', tone: 'ok', st: 'Cleared', ti: 'The client has replied to the suggestion.', tc: 'Thank you. Your reply has been recorded.' },
  { k: 'cost_raise', g: 'cost', n: 'Additional Cost Raised', src: 'Internal', ic: 'indian-rupee', tone: 'warn', st: 'Awaiting approval', ti: 'An extra fee was sent to the client for approval.', tc: 'An extra verification fee needs your approval.' },
  { k: 'cost_clear', g: 'cost', n: 'Additional Cost Cleared', src: 'Client', ic: 'wallet', tone: 'ok', st: 'Approved', ti: 'The client approved the extra fee. Continue the check.', tc: 'Thank you. Your approval has been recorded.' },
  { k: 'amber', n: 'Amber Closed', src: 'Internal', ic: 'flag', tone: 'warn', st: 'Amber closed', ti: 'The case was closed with an amber result.', tc: 'This case is closed with an amber result.' },
  { k: 'int_close', g: 'int', n: 'Interim Closed', src: 'Internal', ic: 'hourglass', tone: 'info', st: 'Interim closed', ti: 'The case was closed on an interim basis.', tc: 'This case is closed on an interim basis. You can ask us to re-initiate it.' },
  { k: 'int_re', g: 'int', n: 'Interim Re-initiation', src: 'Client', ic: 'refresh-cw', tone: 'info', st: 'Re-initiated', ti: 'The client asked to re-open this interim case.', tc: 'Your re-initiation request has been recorded.' },
  { k: 'stop', n: 'Stop Check', src: 'Client', ic: 'circle-x', tone: 'bad', st: 'Stopped', ti: 'Stop work on the client’s instruction.', tc: 'Verification has been stopped on your instruction.' },
  { k: 'qc_rej', g: 'qc', n: 'QC Rejection', src: 'Internal', ic: 'badge-alert', tone: 'bad', st: 'QC Rejected', int: NT_QC, priv: true, ti: 'QC returned this check for correction.', by: 'Rejected by' },
  { k: 'qc_ok', g: 'qc', n: 'QC Rejection Clearance', src: 'Internal', ic: 'clipboard-check', tone: 'ok', st: 'Correction submitted', int: NT_QC, priv: true, ti: 'The correction is done and ready for QC.' },
  { k: 'report', n: 'Confirmation / Report Received', src: 'Internal', ic: 'file-check-2', tone: 'ok', st: 'Received', priv: true, ti: 'Review the response and submit the result.', by: 'Recorded by' },
];
const ntType = k => NT_TYPES.find(t => t.k === k);
const ntFull = t => /^(new|qc_rej|qc_ok|report)$/.test(t.k) ? t.n : `${t.n} – ${t.src}`;
const ntByL = t => t.by || (/_raise$/.test(t.k) ? 'Raised by' : /_clear$|qc_ok/.test(t.k) ? 'Cleared by' : /close|amber/.test(t.k) ? 'Closed by' : 'Requested by');
/* activity 16 covers these checks only */
const ntRepName = k => !k ? '' : k.code === 'EMP' ? 'Employment Confirmation Received' : /^EDU/.test(k.code) ? 'Education Confirmation Received' : /^ADDR/.test(k.code) ? 'Address Report Received' : k.code === 'DB' ? 'GDB Report Received' : k.code === 'CIBIL' ? 'CIBIL Report Received' : '';

/* ---------- rules (Master Setup → Notification Rules) ---------- */
const NT_INT = { bvs: 'BVS Team', holder: 'Check Holder', tl: 'Team Leader', qc: 'QC Holder', qctl: 'QC Team Leader', crt: 'CRT', mgr: 'Manager', admin: 'Super Admin' };
const NT_CL = { spoc: 'Client SPOC', all: 'All client contacts' };
const NT_SUB = '{{Activity}} – {{Candidate_Name}} ({{Candidate_ID}})';
const NT_VARS = ['Activity', 'Candidate_Name', 'Candidate_ID', 'Client_Name', 'Batch_ID', 'Check_Name', 'Status', 'Date_Time'];
const ntRuleDef = t => ({ k: t.k, name: t.n, int: (t.int || NT_STD).slice(), cl: t.priv ? [] : ['spoc'], pop: true, mail: true, on: true, sub: NT_SUB, ti: t.ti, tc: t.tc || '' });
const ntRead = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (_) { return d; } };
const ntWrite = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { toast('Could not save — browser storage is full', 'bad'); return false; } };
const ntCfg = () => { const s = ntRead(NT_RKEY, {}); return { bvs: s.bvs || USERS.filter(u => ['Data Entry', 'CRT'].includes(u.team)).map(u => u.id), r: s.r || {} }; };
const ntRule = (k, cfg = ntCfg()) => { const t = ntType(k), r = { ...ntRuleDef(t), ...(cfg.r[k] || {}) }; if (t.priv) r.cl = []; return r; };   // client access to private activities can't be switched on
const ntRuleSave = (k, patch) => { const c = ntCfg(); c.r[k] = { ...(c.r[k] || {}), ...patch }; return ntWrite(NT_RKEY, c); };

/* ---------- recipients, worked out from the case ---------- */
const ntUser = n => USERS.find(u => u.name === n), ntLive = u => u && !/^Inactive/.test(u.status);
const ntCrt = c => {
  const b = c.batchId && BATCHES.find(x => x.id === c.batchId); if (b) return ntUser(b.crt);
  const cu = cstAll().find(x => x.code === c.client), u = cu && cstUserBy(cu.ispoc);
  return u && u.role === 'CRT' ? u : USERS.filter(x => x.role === 'CRT').sort((a, z) => a.load / a.cap - z.load / z.cap)[0];
};
function ntPeople(role, c, k, cfg) {
  const holders = () => (k ? [k] : c.checks || []).map(x => ntUser(x.assignee)).filter(Boolean);
  const L = role === 'bvs' ? USERS.filter(u => cfg.bvs.includes(u.id)) : role === 'mgr' ? USERS.filter(u => u.role === 'Manager') : role === 'admin' ? USERS.filter(u => u.role === 'Super Admin') : role === 'qctl' ? USERS.filter(u => u.role === 'QC Team Lead')
    : role === 'holder' ? holders() : role === 'tl' ? USERS.filter(u => u.role === 'Team Lead' && holders().some(h => h.team === u.team)) : role === 'crt' ? [ntCrt(c)] : role === 'qc' ? [ntUser(c.qcBy || 'Anitha Krishnan')] : [];
  return [...new Set(L)].filter(ntLive);
}
function ntRecipients(rule, c, k, cfg) {
  const M = new Map(), add = (aud, u, em, as) => { const id = aud + u; M.has(id) ? M.get(id).as.push(as) : M.set(id, { u, aud, em, as: [as], rd: null, ds: null }); };
  rule.int.forEach(r => ntPeople(r, c, k, cfg).forEach(u => add('int', u.name, u.email, NT_INT[r])));
  if (rule.cl.length) { const cu = emCustomer(c.client); cu.contacts.filter(x => x.primary || rule.cl.includes('all')).forEach(x => add('client', x.name, x.email, x.primary ? NT_CL.spoc : 'Client contact')); }
  return [...M.values()];
}

/* ---------- store: one event, with a read / dismissed state per recipient ---------- */
let NT = null, NT_MEM = false, NT_TOLD = false;   // NT_MEM: storage is full, so this tab keeps the list in memory
const ntLoad = () => NT_MEM && NT ? NT : (NT = ntRead(NT_KEY, null) || { v: 1, ev: [], sys: {} });
function ntKeep() {
  try { localStorage.setItem(NT_KEY, JSON.stringify(NT)); NT_MEM = false; }
  catch (_) { NT_MEM = true; if (!NT_TOLD) { NT_TOLD = true; toast('Browser storage is full. Notifications still work, but new ones are lost when you reload.', 'warn'); } }
}
const ntAll = () => (NT || ntLoad()).ev;
const ntEdit = fn => { ntLoad(); fn(NT); NT.ev = NT.ev.slice(0, NT_MAX); ntKeep(); };   // reload first: another tab may have written
const NT_CLIENT = 'ZTX';   // organisation of the demo client users
const ntMeName = () => (ROLES.find(r => r.id === S.role) || ROLES[0]).person;
const ntMe = ev => isClient() && (ev.client !== NT_CLIENT || ntType(ev.k).priv) ? null : ev.to.find(r => r.u === ntMeName() && r.aud === (isClient() ? 'client' : 'int')) || null;
const ntMine = () => ntAll().filter(ntMe).sort((a, b) => b.at.localeCompare(a.at));
const ntQueue = () => ntMine().filter(e => { const r = ntMe(e); return e.pop && !r.rd && !r.ds; }).reverse();
const ntMark = (ids, f, v = new Date().toISOString()) => { ntEdit(s => s.ev.forEach(e => { if (ids.includes(e.id)) { const r = ntMe(e); if (r) r[f] = v; } })); ntSync(); };

/* what one side may see. Everything on screen and in mails goes through here */
function ntView(e, aud = isClient() ? 'client' : 'int') {
  const cl = aud === 'client', t = ntType(e.k);
  return { id: e.id, t, title: e.title, name: e.name, cand: e.cand, client: e.cname, batch: e.batch || 'Not batched yet', check: e.check || 'All checks', st: e.st, byL: ntByL(t), at: e.at,
    by: cl && t.src === 'Internal' ? EM_FROM.name : e.by, msg: ntFill(cl ? e.tc : e.ti, e), remarks: cl ? e.client_r : e.remarks, note: cl ? '' : e.client_r, att: e.att.filter(a => !cl || a.share) };
}
const ntDT = iso => `${new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, ${emTm(iso)}`;
const ntAgo = iso => { const m = Math.floor((Date.now() - new Date(iso)) / 6e4); return m < 1 ? 'Now' : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} hr` : emDay(iso); };
const ntFill = (s, e) => { const v = { Activity: e.title, Candidate_Name: e.name, Candidate_ID: e.cand || '', Client_Name: e.cname, Batch_ID: e.batch || 'Not batched yet', Check_Name: e.check || 'All checks', Status: e.st, Date_Time: ntDT(e.at) }; return String(s || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => v[k] ?? m).replace(/ \(\)/g, ''); };

/* same activity already notified and not yet reversed? (raise → clear → raise again is fine) */
function ntDup(t, cand, name, check, ref) {
  for (const e of ntAll()) {
    if ((t.g ? ntType(e.k).g !== t.g : e.k !== t.k) || e.cand !== cand || (!cand && e.name !== name) || e.chk !== check) continue;
    if (e.k !== t.k) return null;
    if (!ref || !e.ref || ref === e.ref) return e;
  }
  return null;
}
/* latest raise of a pair that has not been cleared yet */
const ntOpen = (g, cand, ref) => { const e = ntAll().find(x => ntType(x.k).g === g && x.cand === cand && (!ref || x.ref === ref)); return e && ntType(e.k) === NT_TYPES.find(t => t.g === g) ? e : null; };

/* ---------- fire an activity ----------
   o: c candidate record · k check record · check label (no record) · remarks (internal) · client (client-safe text)
      · by · att [{ n, s, url, share }] · ref (tells two raises on one check apart) · quiet · at · seen */
function ntFire(type, o = {}) {
  const t = ntType(type), cfg = ntCfg(), rule = ntRule(type, cfg), c = o.c || {}, k = o.k || null;
  if (!rule.on) return { off: true };
  ntLoad();
  const chk = k ? k.id : o.check || '', dup = ntDup(t, c.id || '', c.name, chk, o.ref);
  if (dup) { if (!o.quiet && !isClient()) toast(`${esc(dup.title)} was already notified for ${esc(dup.name)}`, 'info'); return { dup }; }
  const cu = emCustomer(c.client), spoc = cu.contacts.find(x => x.primary) || cu.contacts[0] || { name: cu.name, email: '' };
  const e = {
    id: emUid('nt'), k: type, title: (type === 'report' && rule.name === t.n && ntRepName(k)) || rule.name, at: o.at || emNow(), cand: c.id || '', name: c.name, client: c.client, cname: cu.name, batch: c.batchId || '', chk, check: k ? k.label : o.check || '',
    st: o.st || t.st, by: o.by || (t.src === 'Client' && !isClient() ? spoc.name : ntMeName()), log: ntMeName(), remarks: o.remarks || '', client_r: o.client || '', att: (o.att || []).map(a => t.src === 'Client' ? { ...a, share: true } : a),
    ref: o.ref || '', pop: rule.pop, ti: rule.ti, tc: rule.tc, to: ntRecipients(rule, c, k, cfg),
  };
  if (!rule.mail) e.mail = false; if (rule.sub !== NT_SUB) e.sub = rule.sub; if (isClient()) e.snd = EM_FROM.name;
  if (o.seen) e.to.forEach(r => { r.rd = o.at; });
  if (t.src === 'Client') e.inb = { from: `${spoc.name} <${spoc.email}>`, text: o.client || `${e.title}: ${e.name}${e.check ? `, ${e.check}` : ''}.` };
  ntEdit(s => { s.ev.unshift(e); s.ev.sort((a, b) => b.at.localeCompare(a.at)); });
  ntSync();
  if (!o.quiet && !isClient()) toast(`${esc(e.title)} · ${ntPpl(e)} notified · <a href="#" data-act="ntWho" data-id="${e.id}">See who</a>`, 'info');
  return { ev: e };
}
/* internal and client mails are separate messages, shown in Mailbox → Sent. Built from the event, not stored */
const NT_MAILS = new Map();
function ntMailLog() {
  return ntAll().flatMap(e => {
    if (e.mail === false) return [];
    if (!NT_MAILS.has(e.id)) NT_MAILS.set(e.id, ['int', 'client'].flatMap(aud => {
      const to = e.to.filter(r => r.aud === aud && r.em); if (!to.length) return [];
      const v = ntView(e, aud), row = (l, x) => x ? `<b>${l}:</b> ${esc(x)}<br>` : '';
      const html = `<p>${aud === 'client' ? `Dear ${esc(to[0].u)},` : 'Hello team,'}</p><p>${esc(v.msg)}</p><p>${row('Candidate', `${v.name}${v.cand ? ` (${v.cand})` : ''}`)}${row('Client', v.client)}${row('Batch ID', v.batch)}${row('Check', v.check)}${row('Status', v.st)}${row(v.byL, v.by)}${row('Date and time', ntDT(v.at))}</p>${v.remarks ? `<p><b>${aud === 'client' ? 'Remarks' : 'Internal remarks'}:</b> ${esc(v.remarks)}</p>` : ''}${emSig}`;
      return [{ id: `${e.id}_${aud}`, nt: e.id, aud, rcp: to.map(r => r.u), candId: e.cand || null, candName: e.name, check: e.check, tplId: '', tplName: `${e.title} · ${aud === 'client' ? 'Client' : 'Internal'}`, from: `${EM_FROM.name} <${EM_FROM.email}>`, sender: e.snd || e.log, to: to.map(r => r.em), cc: [], subject: ntFill(e.sub || NT_SUB, e), html, attachments: v.att.map(a => ({ name: a.n, size: a.s || 0 })), at: e.at, status: 'Sent', messageId: `<${e.id}.${aud}@voltechhr.in>`, invite: null }];
    }));
    return NT_MAILS.get(e.id);
  });
}
const ntSeeMail = m => !m.nt || ['superadmin', 'manager'].includes(S.role) || m.sender === ntMeName() || (m.rcp || []).includes(ntMeName());   // used by Mailbox → Sent

/* ---------- attachments ---------- */
const ntThumb = a => a.url ? `<img src="${esc(a.url)}" alt="">` : '<i aria-hidden="true"></i>';
const ntKb = n => n ? n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB` : 'Document';
const ntAtts = v => v.att.length ? `<div class="nt-atts">${v.att.map((a, i) => `<button type="button" class="nt-att" data-act="ntAtt" data-id="${v.id}" data-i="${i}" aria-label="Preview ${esc(a.n)}"><span class="nt-th">${ntThumb(a)}</span><span><b>${esc(a.n)}</b><small>${ntKb(a.s)} · Preview</small></span></button>`).join('')}</div>` : '';
ACT.ntAtt = el => {
  const e = ntAll().find(x => x.id === el.dataset.id), v = e && (ntMe(e) || !isClient()) && ntView(e), a = v && v.att[+el.dataset.i]; if (!a) return;
  modal(esc(a.n), a.url ? `<img class="nt-full" src="${esc(a.url)}" alt="${esc(a.n)}">` : `<div class="report-paper" style="min-height:300px"><div class="wm">SQUARE · PREVIEW</div><h3>${esc(a.n)}</h3><table>${[['Candidate', v.name], ['Candidate ID', v.cand], ['Client', v.client], ['Check', v.check], ['Received', ntDT(v.at)]].map(([x, y]) => `<tr><th>${x}</th><td>${esc(y)}</td></tr>`).join('')}</table></div>`, { foot: '<button class="btn" data-act="closeAll">Close</button>' });
};

const ntPpl = e => `${e.to.length} ${e.to.length === 1 ? 'person' : 'people'}`;
/* ---------- pop-up: one card at a time, the rest wait behind it ---------- */
const ntIcon = (t, c = '') => `<span class="nt-ic ${t.tone} ${c}">${ic(t.ic)}</span>`;
const ntFacts = v => [['Client', v.client], ['Batch ID', v.batch], ['Verification check', v.check], [v.byL, v.by], ['Date and time', ntDT(v.at)]];
let NT_CUR = null;
function ntPop() {
  const q = ['login', 'invite'].includes(S.route) || /^invite\//.test(pathRoute()) ? [] : ntQueue(); let el = $('#ntPop');
  if (!q.length) { if (el) el.remove(); NT_CUR = null; return; }
  let i = q.findIndex(e => e.id === NT_CUR); if (i < 0) { i = 0; NT_CUR = q[0].id; }
  const v = ntView(q[i]), sig = [NT_CUR, i, q.length, S.role].join();
  if (el && el.dataset.sig === sig) return;
  const fresh = !el || el.dataset.cur !== NT_CUR;
  if (!el) { el = document.createElement('section'); el.id = 'ntPop'; el.className = 'nt-pop'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Case notification'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  el.dataset.sig = sig; el.dataset.cur = NT_CUR; el.classList.toggle('more', q.length > 1);
  el.innerHTML = `<div class="nt-card ${fresh && motionOn() ? 'in' : ''}">
    ${q.length > 1 ? `<div class="nt-q"><button type="button" class="nt-nav" data-act="ntStep" data-d="-1" ${i ? '' : 'disabled'} aria-label="Previous notification">${ic('chevron-left', 'sm')}</button><span>${i + 1} of ${q.length}</span><button type="button" class="nt-nav" data-act="ntStep" data-d="1" ${i < q.length - 1 ? '' : 'disabled'} aria-label="Next notification">${ic('chevron-right', 'sm')}</button><button type="button" class="nt-all" data-act="ntDismissAll">Dismiss all</button></div>` : ''}
    <header>${ntIcon(v.t)}<div><h2>${esc(v.title)}</h2><p>${esc(v.msg)}</p></div></header>
    <div class="nt-b">
     <div class="nt-who">${av(v.name)}<div><b>${esc(v.name)}</b><small>${esc(v.cand || 'ID not created yet')}</small></div><span class="chip ${v.t.tone}">${esc(v.st)}</span></div>
     <dl>${ntFacts(v).map(([l, x]) => `<div><dt>${l}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>
     ${v.remarks ? `<div class="nt-rm"><b>${isClient() ? 'Remarks' : 'Internal remarks'}</b><p>${esc(v.remarks)}</p></div>` : v.note ? `<div class="nt-rm"><b>Client message</b><p>${esc(v.note)}</p></div>` : ''}
     ${ntAtts(v)}
    </div>
    <footer><button type="button" class="btn sm nt-go" data-act="ntOpenCase" data-id="${v.id}">View Case Details</button><button type="button" class="btn sm" data-act="ntReadOne" data-id="${v.id}">Mark as Read</button><button type="button" class="btn sm ghost" data-act="ntDismiss" data-id="${v.id}">Dismiss</button></footer></div>`;
}
ACT.ntStep = el => { const q = ntQueue(), i = q.findIndex(e => e.id === NT_CUR) + +el.dataset.d; if (q[i]) { NT_CUR = q[i].id; ntPop(); } };
const ntLeave = id => { if (id === NT_CUR) { const q = ntQueue(), i = q.findIndex(e => e.id === id); NT_CUR = (q[i + 1] || q[i - 1] || {}).id || null; } };
ACT.ntReadOne = el => { ntLeave(el.dataset.id); ntMark([el.dataset.id], 'rd'); };
ACT.ntDismiss = el => { ntLeave(el.dataset.id); ntMark([el.dataset.id], 'ds'); };
ACT.ntDismissAll = () => ntMark(ntQueue().map(e => e.id), 'ds');
/* open the candidate on the right check; clients get their own candidate panel */
ACT.ntOpenCase = el => {
  const e = ntAll().find(x => x.id === el.dataset.id); if (!e) return;
  if (ntMe(e)) { ntLeave(e.id); ntMark([e.id], 'rd'); }
  const c = CANDS.find(x => x.id === e.cand), k = c && c.checks.find(x => x.id === e.chk);
  if (isClient()) {
    closeAll(true); go('portal-track');
    if (c && c.client === NT_CLIENT) setTimeout(() => { ACT.portalCand({ dataset: { id: c.id } }); $$('.drawer .li').forEach(li => { if (k && li.querySelector('b')?.textContent === k.label) { li.classList.add('nt-hit'); li.scrollIntoView({ block: 'nearest' }); } }); }, 420);
    return;
  }
  if (!c) { closeAll(true); go('candidates'); return; }
  const tpl = k && cfTpls(c).tpls.find(t => t.id === k.tpl || t.services.includes(k.code));
  S.tab.case = tpl ? 'forms' : k ? 'overview' : 'consent';
  ACT.openCand({ dataset: { id: c.id } }); S.tab.cform = tpl ? tpl.id : null;
  if (S.route === 'candidate') rerender();
};

/* ---------- bell ---------- */
const ntSys = () => isClient() ? (window.sqClientNews ? sqClientNews() : []) : NOTIFS.filter(n => allowed(n.go)).map(n => ({ ...n, unread: n.unread && !((NT || ntLoad()).sys[S.role] || []).includes(n.t) }));
const ntUnread = () => ntMine().filter(e => !ntMe(e).rd).length;
const ntCount = () => ntUnread() + ntSys().filter(n => n.unread).length + (isClient() ? 0 : cstApprNotifs().length);
const ntBell = () => { const n = ntCount(); return n ? `<span class="nt-n" aria-label="${n} unread">${n > 99 ? '99+' : n}</span>` : ''; };
function ntSync() {
  const b = $('.topbar [data-act=notifs]'); if (b) { b.querySelector('.nt-n')?.remove(); b.insertAdjacentHTML('beforeend', ntBell()); }
  ntPop(); const d = $('#ntDrawer .m-b'); if (d) d.innerHTML = ntBody();
  if (S.route === 'intake' && S.tab.intake === 'activity' && $('#ntMailList')) $('#ntMailList').innerHTML = ntMailList();
}
function ntBody() {
  const f = S.ntF || 'All', un = f === 'Unread', mine = ntMine().filter(e => !un || !ntMe(e).rd), sys = ntSys().filter(n => !un || n.unread);
  const tabsL = isClient() ? ['All', 'Unread'] : ['All', 'Unread', 'Case activity', 'System'];
  const rowE = e => { const v = ntView(e), rd = ntMe(e).rd; return `<div class="nt-li ${rd ? '' : 'un'}"><button type="button" class="nt-li-b" data-act="ntOpenCase" data-id="${e.id}">${ntIcon(v.t, 'sm')}<span><b>${esc(v.title)}</b><small>${esc([v.name, v.check, isClient() ? '' : v.client].filter(Boolean).join(' · '))}</small></span><time>${ntAgo(e.at)}</time></button><button type="button" class="ibtn" data-act="ntTogRead" data-id="${e.id}" title="${rd ? 'Mark as unread' : 'Mark as read'}" aria-label="${rd ? 'Mark as unread' : 'Mark as read'}">${ic(rd ? 'mail' : 'mail-open', 'sm')}</button></div>`; };
  const rowS = n => `<div class="nt-li ${n.unread ? 'un' : ''}"><button type="button" class="nt-li-b" ${n.id ? `data-c="${esc(n.cand || '')}"` : ''} data-act="${n.id ? 'clNews' : 'ntSysGo'}" data-t="${esc(n.t)}" data-r="${n.go}"><span class="nt-ic sm ${n.tone}">${ic(n.ic)}</span><span><b>${esc(n.t)}</b><small>${esc(n.s)}</small></span><time>${n.time}</time></button></div>`;
  const A = f === 'System' ? '' : mine.map(rowE).join(''), B = f === 'Case activity' ? '' : sys.map(rowS).join(''), ap = f === 'Case activity' || isClient() ? '' : cstApprNotifHTML();
  return `<div class="pill-tabs u-mb-3">${tabsL.map(x => `<button type="button" class="${f === x ? 'on' : ''}" data-act="ntF" data-v="${x}">${x}</button>`).join('')}</div>
   <div class="nt-list">${ap ? `<div class="list">${ap}</div>` : ''}${A && B && !isClient() ? '<h3>Case activity</h3>' : ''}${A}${A && B && !isClient() ? '<h3>System</h3>' : ''}${B}${A || B || ap ? '' : empty(un ? 'All caught up' : 'No notifications', un ? 'You have no unread notifications.' : 'Case updates meant for you appear here.', 'bell')}</div>`;
}
ACT.notifs = () => drawer('Notifications', ntBody(), { id: 'ntDrawer', sub: isClient() ? 'Updates on your candidates' : 'Case activity, escalations and approvals', foot: `${['superadmin', 'manager'].includes(S.role) ? '<button class="btn" data-act="go" data-r="notification-rules">Notification rules</button>' : ''}<button class="btn primary" data-act="ntReadAll">Mark all as read</button>` });
ACT.ntF = el => { S.ntF = el.dataset.v; ntSync(); };
ACT.ntTogRead = el => { const e = ntAll().find(x => x.id === el.dataset.id); if (e) { if (ntMe(e).rd) ntEdit(s => { const r = ntMe(s.ev.find(x => x.id === e.id)); r.rd = null; r.ds = r.ds || emNow(); }), ntSync(); else ntMark([e.id], 'rd'); } };
const ntSysRead = L => ntEdit(s => { s.sys[S.role] = [...new Set([...(s.sys[S.role] || []), ...L])]; });
ACT.ntSysGo = el => { ntSysRead([el.dataset.t]); ntSync(); closeAll(true); go(el.dataset.r); };
ACT.ntReadAll = () => { if (isClient() && window.sqClientRead) sqClientRead(); ntSysRead(NOTIFS.map(n => n.t)); ntMark(ntMine().filter(e => !ntMe(e).rd).map(e => e.id), 'rd'); };

/* who was notified, with a shortcut to look at it as that person (demo) */
const ntState = r => r.rd ? ['Read', 'ok'] : r.ds ? ['Dismissed', 'pause'] : ['Unread', 'warn'];
const ntWhoHTML = e => `<div class="nt-who-l">${e.to.map(r => { const p = ROLES.find(x => x.person === r.u && (r.aud === 'client') === /^client/.test(x.id) && (r.aud === 'int' || e.client === NT_CLIENT)), s = ntState(r); return `<div>${av(r.u, 'sm')}<span><b>${esc(r.u)}</b><small>${esc(r.as.join(', '))}</small></span>${tchip(...s)}${p && p.id !== S.role ? `<button type="button" class="btn xs" data-act="setRole" data-v="${p.id}">View as</button>` : ''}</div>`; }).join('') || '<p class="muted">No one matches this rule for this case.</p>'}${ntType(e.k).priv ? `<p class="nt-lock">${ic('lock', 'sm')}Not shown to the client</p>` : ''}</div>`;
ACT.ntWho = el => { const e = ntAll().find(x => x.id === el.dataset.id); if (e && !isClient()) modal(esc(e.title), ntWhoHTML(e), { sub: `${esc(e.name)}${e.check ? ` · ${esc(e.check)}` : ''}`, foot: '<button class="btn primary" data-act="closeAll">Close</button>' }); };

/* ---------- Mailbox → Case activity: one thread per activity ---------- */
S.ntQ = ''; S.ntMF = 'All'; S.ntM = '';
const ntThreads = () => { const full = ['superadmin', 'manager'].includes(S.role), q = S.ntQ.trim().toLowerCase();
  return ntAll().filter(e => (full || ntMe(e) || e.log === ntMeName()) && (S.ntMF === 'All' || (S.ntMF === 'From client' ? e.inb : S.ntMF === 'To client' ? e.to.some(r => r.aud === 'client') : !e.to.some(r => r.aud === 'client'))) && (!q || [e.title, e.name, e.cand, e.cname, e.check, e.batch].join(' ').toLowerCase().includes(q))); };
const ntMailList = () => { const L = ntThreads(); return L.length ? L.map(e => { const me = ntMe(e), t = ntType(e.k); return `<button class="mb-mi ${e.id === S.ntM ? 'on' : ''} ${me && !me.rd ? 'unread' : ''}" data-act="ntMailSel" data-id="${e.id}">${ntIcon(t)}<span class="mb-mt"><span class="mb-r1"><b>${esc(e.title)}</b><time>${esc(emWhen(e.at))}</time></span><span class="mb-subj">${esc(e.name)}${e.check ? ` · ${esc(e.check)}` : ''}</span><span class="mb-tags"><span class="mb-st ${e.inb ? 'info' : 'ok'}">${e.inb ? 'From client' : 'Sent'}</span><span class="mb-tg">${esc(e.client || '')}</span>${e.att.length ? `<span class="mb-tg">${ic('paperclip', 'sm')}${e.att.length}</span>` : ''}</span></span></button>`; }).join('') : `<div class="mb-none">${ic('bell', 'lg')}<b>No matching activity</b></div>`; };
window.ntMailFind = v => { S.ntQ = v; $('#ntMailList').innerHTML = ntMailList(); };
function ntMailView() {
  const L = ntThreads(); if (!L.some(e => e.id === S.ntM)) S.ntM = L[0] ? L[0].id : '';
  const e = L.find(x => x.id === S.ntM), v = e && ntView(e), mails = e ? emLog().filter(m => m.nt === e.id) : [], spoc = e && e.to.find(r => r.aud === 'client');
  const msg = (dir, who, tag, body, at) => `<article class="nt-msg ${dir}"><header><b>${esc(who)}</b>${tchip(tag, tag === 'Internal' ? 'pause' : 'info')}<time>${emTm(at)}</time></header><div>${body}</div></article>`;
  return `<section class="mb-listcol"><div class="mb-lh"><div class="mb-search">${ic('search', 'sm')}<input type="search" placeholder="Search case activity" value="${esc(S.ntQ)}" oninput="ntMailFind(this.value)" aria-label="Search case activity"></div>
     <div class="mb-filters">${['All', 'From client', 'To client', 'Internal'].map(x => `<button class="${S.ntMF === x ? 'on' : ''}" data-act="ntMailF" data-v="${x}">${x}</button>`).join('')}</div></div><div class="mb-list" id="ntMailList">${ntMailList()}</div></section>
   <section class="mb-read">${e ? `<div class="mb-tool"><div class="row nowr tight">${btn('View case', { c: 'sm', act: 'ntOpenCase', data: `data-id="${e.id}"` })}${spoc ? btn('Email client', { c: 'sm', act: 'ntReply', data: `data-id="${e.id}"` }) : ''}</div><span class="mb-st lg ${v.t.tone === 'pause' ? 'info' : v.t.tone}">${esc(v.st)}</span></div>
    <div class="mb-scroll"><h2 class="mb-h">${esc(v.title)}</h2><div class="mb-from">${av(v.name, 'lg')}<div class="grow"><b>${esc(v.name)}</b><span>${esc(v.cand || 'ID not created yet')}</span></div><time>${esc(emDay(e.at))}, ${emTm(e.at)}</time></div>
     <dl class="nt-dl">${ntFacts(v).map(([l, x]) => `<div><dt>${l}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>${ntAtts(v)}
     <div class="mb-sec"><h3 class="mb-sh">Messages <span>${mails.length + (e.inb ? 1 : 0)}</span></h3>${e.inb ? msg('in', `From ${emAddr(e.inb.from).n}`, 'Client', `<p>${esc(e.inb.text)}</p>`, e.at) : ''}${mails.map(m => msg('out', `To ${m.rcp.join(', ')}`, m.aud === 'client' ? 'Client' : 'Internal', emClean(m.html), m.at)).join('') || (e.inb ? '' : '<p class="muted small">Email is switched off for this activity.</p>')}</div></div>` : `<div class="mb-none">${ic('bell', 'lg')}<b>No case activity yet</b></div>`}</section>`;
}
ACT.ntMailSel = el => { S.ntM = el.dataset.id; S.mbM = true; const e = ntAll().find(x => x.id === S.ntM), r = e && ntMe(e); if (r && !r.rd) ntMark([e.id], 'rd'); rerender(); };
ACT.ntMailF = el => { S.ntMF = el.dataset.v; rerender(); };
ACT.ntReply = el => { const e = ntAll().find(x => x.id === el.dataset.id), r = e.to.find(x => x.aud === 'client'); emCompose({ cand: e.cand || null, to: [r.em], subject: `Re: ${e.title} – ${e.name}`, body: '<p><br></p>' }); };

/* ---------- candidate timelines ---------- */
const ntActs = c => ntAll().filter(e => e.cand === c.id).map(e => { const t = ntType(e.k), cl = e.to.some(r => r.aud === 'client'); return { at: e.at, row: [{ ok: 'ok', warn: 'warn', bad: 'bad' }[t.tone] || '', t.ic, esc(e.title), esc([e.check, e.remarks || e.client_r, `${e.to.length} notified${cl ? ', client informed' : ''}`].filter(Boolean).join(' · ')), `${emDay(e.at)} ${emTm(e.at)}`, e.by] }; });
const ntInbound = c => ntAll().filter(e => e.cand === c.id && e.inb).map(e => ({ at: e.at, row: [emDay(e.at), 'email', 'in', 'mail', 'ok', esc(`Email · ${e.title}`), esc(`${emAddr(e.inb.from).n} → ${EM_FROM.name}`), esc(`“${e.inb.text}”`), 'Received', 'info', emTm(e.at), '', false] }));

/* =====================================================================================================
   CASE ACTIONS that trigger notifications
   ===================================================================================================== */
const ntC = id => CANDS.find(c => c.id === id);
const ntK = (c, re) => c.checks.find(k => re.test(k.status)) || null;
const ntFileIn = () => `<div class="full">${field('Attachment', '<input class="input" type="file" id="ntFile" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx">')}<div class="u-mt-2">${sw('Share the attachment with the client', false, 'ntShare')}</div></div>`;
/* images are kept as a small preview (≤ 700 px) so they don't fill the browser's storage */
const ntFile = async share => {
  const f = $('#ntFile')?.files[0]; if (!f) return []; const a = { n: f.name, s: f.size, share };
  if (/^image\/(png|jpe?g|webp)$/.test(f.type)) try { const b = await createImageBitmap(f), z = Math.min(1, 700 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, b.width * z); c.height = Math.max(1, b.height * z); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); a.url = c.toDataURL('image/jpeg', .7); } catch (_) { }
  return [a];
};
/* one form for activities recorded on a case */
const NT_FORM = {
  ins_raise: ['Raise insufficiency', 'TAT pauses and the client is informed.', 'Raise insufficiency', 'Insufficiency raised · TAT paused'],
  amber: ['Close as amber', 'The case closes with an amber result.', 'Close case', 'Case closed as amber'],
  int_close: ['Close as interim', 'The client can re-initiate the case later.', 'Close case', 'Case closed as interim'],
  int_re: ['Re-initiate interim case', 'Record the client’s request to re-open the case.', 'Re-initiate', 'Interim case re-initiated'],
};
function ntForm(type, c) {
  const [h, sub, ok, done] = NT_FORM[type], ins = type === 'ins_raise', cl = ntType(type).src === 'Client';
  modal(h, `<div class="form-grid">${ins ? field('Check', sel(c.checks.map(k => [k.id, k.label]), { id: 'ntChk', v: (ntK(c, /Insufficient|Clarification|Awaiting|Progress/) || c.checks[0]).id })) + field('Missing item', sel(['Relieving letter', 'Payslips', 'Degree certificate', 'Address proof', 'Consent for credit check'], { id: 'ntItem' })) : ''}
    <div class="full">${field(cl ? 'Client’s message' : 'Message to client', ta({ id: 'ntCl', ph: 'The client sees this', req: cl }), { req: cl })}</div><div class="full">${field('Internal remarks', ta({ id: 'ntIn', ph: 'Only the internal team sees this', req: !cl }), { req: !cl })}</div>${ntFileIn()}</div>`,
    { sub: `${esc(c.name)} · ${sub}`, ok, onOk: async () => {
      const k = ins ? c.checks.find(x => x.id === $('#ntChk').value) : null, item = ins ? $('#ntItem').value : '', client = $('#ntCl').value.trim(), remarks = $('#ntIn').value.trim(), att = await ntFile($('#ntShare').checked);
      toast(done); ntFire(type, { c, k, ref: item, client: client || (item ? `${item} is missing.` : ''), remarks: [item && `Missing: ${item}`, remarks].filter(Boolean).join('. '), att });
    } });
}
const ntCase = el => ntC(el?.dataset?.id) || ntC(S.cand);
ACT.raiseInsuff = el => ntForm('ins_raise', ntCase(el));
ACT.ntCaseAct = el => ntForm(el.dataset.k, ntC(S.cand));
const ntCaseItems = () => [...['amber', 'int_close'].map((k, i) => ({ l: `${NT_FORM[k][0]}…`, ic: ['flag', 'hourglass'][i], act: 'ntCaseAct', data: `data-k="${k}"` })), ...(ntOpen('int', S.cand) ? [{ l: 'Re-initiate interim case…', ic: 'refresh-cw', act: 'ntCaseAct', data: 'data-k="int_re"' }] : [])];
ACT.ntInsNow = el => { const c = ntC(el.dataset.id), k = ntK(c, /Pending|Resubmission/) || c.checks[0]; toast(`${esc(c.name)} marked Insufficient`); ntFire('ins_raise', { c, k, ref: 'Documents', client: 'Required documents were not received from the candidate.', remarks: 'No response after the reminder calls.' }); };
/* client answered an insufficiency: provided, waived or stopped */
/* client portal → Insufficiency: sample items plus whatever the team has raised, until the client answers */
const ntPortalIns = () => {
  const L = [['CAN-26253', 'Employment 2', 'Relieving letter — Employment 2', '22–24 Nov', 3], ['CAN-26274', 'Education – UG', 'UG degree certificate', '21–23 Nov', 4]].map(([id, lb, ...r]) => { const c = ntC(id); return [c.name, id, ...r, c.checks.find(k => k.label === lb).id]; }), seen = new Set(), live = [];
  ntAll().filter(e => e.client === NT_CLIENT && e.cand && (ntType(e.k).g === 'ins' || e.k === 'stop')).forEach(e => { if (seen.has(e.chk)) return; seen.add(e.chk); if (e.k === 'ins_raise') live.push([e.name, e.cand, [e.ref, e.check].filter(Boolean).join(' — '), emDay(e.at), Math.floor((Date.now() - new Date(e.at)) / 864e5), e.chk].map(x => typeof x === 'string' ? esc(x) : x)); });
  return [...live, ...L.filter(r => !seen.has(r[5]))];
};
function ntInsDone(id, v, note, chk) {
  const c = ntC(id); if (!c) return; const op = ntOpen('ins', id), k = chk || op ? c.checks.find(x => x.id === (chk || op.chk)) : ntK(c, /Insufficient|On Hold|Clarification|Awaiting/) || c.checks[0];
  ntFire(v === 'stop' ? 'stop' : 'ins_clear', { c, k, st: v === 'waive' ? 'Waived' : undefined, client: v === 'provided' ? 'The requested document has been provided.' : v === 'waive' ? 'Please waive this check.' : 'Please stop this check.', remarks: note ? `Client reference: ${note}` : '' });
  if (S.route === 'portal-insuff') rerender();
}
/* suggestion / negative intimation page */
function ntSni(r, reply, note) {
  const c = ntC(r.cand), k = c.checks.find(x => x.id === r.id), p = r.type === 'Suggestion' ? 'sug' : 'neg';
  if (!reply) ntFire(p + '_raise', { c, k, client: note, remarks: `Result: ${r.found}` });
  else { ntFire(p + '_clear', { c, k, client: `Decision: ${reply}.${note ? ` ${note}` : ''}` }); if (reply === 'Stop the case') ntFire('stop', { c, k, client: 'Please stop the case.' }); }
}
/* additional cost: raise on save, clear when the client approves */
const ntCostRef = r => `${r.payee}|${r.amount}`;
const ntCostOf = r => { const c = CANDS.find(x => x.name === r.cand); return { c, e: c && ntAll().find(x => ntType(x.k).g === 'cost' && x.cand === c.id && x.ref === ntCostRef(r)) }; };
const ntCostCheck = (c, check) => c.checks.find(k => k.label === check || (catBy(k.code) || {}).name === check) || null;
function ntCostNew(row) { const r = { cand: row[0], check: row[1], payee: row[2], amount: row[3] }, c = CANDS.find(x => x.name === r.cand); if (c) ntFire('cost_raise', { c, k: ntCostCheck(c, r.check), check: r.check, ref: ntCostRef(r), client: `${inr(r.amount)} is payable to ${r.payee}.` }); }
const ntCostCell = r => { const { e } = ntCostOf(r); return !e ? '<span class="faint">—</span>' : e.k === 'cost_clear' ? tchip('Approved', 'ok') : btn('Record approval', { c: 'xs', act: 'ntCostOk', data: `data-id="${e.id}"` }); };
ACT.ntCostOk = el => { const e = ntAll().find(x => x.id === el.dataset.id), c = ntC(e.cand); modal('Record client approval', field('Client reference', ta({ id: 'ntRef', ph: 'e.g. Email from the client', req: true }), { req: true }), { sub: `${esc(e.name)} · ${esc(e.check)}`, ok: 'Record approval', size: 'sm', onOk: () => { ntFire('cost_clear', { c, k: c.checks.find(k => k.id === e.chk), check: e.check, ref: e.ref, client: `Approved. ${$('#ntRef').value.trim()}` }); rerender(); } }); };
/* QC: reject from the review workspace, clear from the Returned tab or by resubmitting the check */
const ntQcPick = el => { const c = ntC(el.dataset.id), i = $$('tbody tr', el.closest('.grid')).findIndex(tr => /Reject/.test(tr.querySelector('.seg .on')?.textContent || '')); return { c, k: c && (c.checks[i] || c.checks[0]) }; };
const ntQcOpen = () => CANDS.flatMap(c => c.checks.map(k => ({ c, k, e: ntAll().find(x => x.chk === k.id && ntType(x.k).g === 'qc') }))).filter(x => x.e && x.e.k === 'qc_rej');
const ntQcRows = () => ntQcOpen().map(({ c, k, e }) => `<tr><td data-l="Candidate">${person(c.name, c.id)}</td><td data-l="Check">${esc(k.label)}</td><td data-l="Category">${tchip('Process', 'info')}</td><td data-l="Severity">${tchip('Major', 'warn')}</td><td data-l="Returned to">${person(k.assignee)}</td><td data-l="Since">${emDay(e.at)}</td><td data-l="Status">${btn('Mark corrected', { c: 'xs', act: 'ntQcOk', data: `data-id="${k.id}"` })}</td></tr>`).join('');
ACT.ntQcOk = el => { const x = ntQcOpen().find(q => q.k.id === el.dataset.id); if (x) { ntFire('qc_ok', { ...x, by: x.k.assignee, remarks: 'Correction done and sent back to QC.' }); rerender(); } };
/* verification desk: a response or report came in */
const ntDesk = () => { const q = vQueue((CHECK_TEAMS.find(t => t.id === S.tab.vteam) || CHECK_TEAMS[0]).id), m = q.find(x => x[5] === S.vt) || q[0]; if (!m) return {}; const c = CANDS.find(x => x.checks.some(k => k.id === m[5])); return { c, k: c.checks.find(k => k.id === m[5]) }; };
function ntResult(d, res) {
  if (!d.k) return; const rej = ntQcOpen().some(x => x.k.id === d.k.id) || d.k.status === 'QC Rejected';
  if (rej) ntFire('qc_ok', { ...d, remarks: `Resubmitted as ${res}.` }); else if (ntRepName(d.k) && res !== 'Unable to Verify') ntFire('report', { ...d, quiet: !!ntDup(ntType('report'), d.c.id, d.c.name, d.k.id), remarks: res ? `Proposed result: ${res}` : '' });
}

/* =====================================================================================================
   MASTER SETUP → NOTIFICATION RULES
   ===================================================================================================== */
const ntCan = () => ['superadmin', 'manager'].includes(S.role);
const ntSw = (k, f, on, l) => `<label class="switch"><input type="checkbox" ${on ? 'checked' : ''} data-change="ntTog" data-k="${k}" data-f="${f}" aria-label="${esc(l)}"><i></i></label>`;
VIEWS['notification-rules'] = () => {
  const t = S.tab.ntr || 'rules', cfg = ntCfg(), rows = NT_TYPES.map((x, i) => ({ ...ntRule(x.k, cfg), no: i + 1, t: x, src: x.src, act: ntFull(x) }));
  return `${head('Notification Rules', 'Choose who is told about each case activity, and how.', btn('BVS Team members', { act: 'ntBvs' }))}
  ${tabs([['rules', 'Rules', rows.length], ['demo', 'Test notifications']], t, 'ntr')}
  <div class="u-mt-gap">${t === 'demo' ? ntDemo() : table('ntr', { key: 'k', rows, ps: 25, text: r => `${r.name} ${r.act}`, ph: 'Search activities…', filters: [{ k: 'src', l: 'Done by', opts: ['Internal', 'Client'] }],
    cols: [{ k: 'no', l: 'Activity', r: r => `<div class="nt-act">${ntIcon(r.t, 'sm')}<span><b>${esc(r.name)}</b><small>${r.src}</small></span></div>` },
      { k: 'int', l: 'Internal recipients', sort: false, r: r => `<span class="nt-tags">${r.int.map(x => `<span class="tag">${NT_INT[x]}</span>`).join('') || '—'}</span>`, csv: r => r.int.map(x => NT_INT[x]).join(', ') },
      { k: 'cl', l: 'Client recipients', sort: false, r: r => r.t.priv ? `<span class="nt-lock">${ic('lock', 'sm')}Never</span>` : `<span class="nt-tags">${r.cl.map(x => `<span class="tag">${NT_CL[x]}</span>`).join('') || 'None'}</span>`, csv: r => r.cl.map(x => NT_CL[x]).join(', ') },
      { k: 'pop', l: 'Pop-up', sort: false, r: r => ntSw(r.k, 'pop', r.pop, `Pop-up for ${r.name}`) }, { k: 'mail', l: 'Email', sort: false, r: r => ntSw(r.k, 'mail', r.mail, `Email for ${r.name}`) }, { k: 'on', l: 'Active', sort: false, r: r => ntSw(r.k, 'on', r.on, `${r.name} active`) },
      { k: 'e', l: '', sort: false, r: r => btn('Edit', { c: 'xs', act: 'ntEditR', data: `data-k="${r.k}"` }) }] })}</div>`;
};
TAB_HANDLERS.ntr = () => rerender();
ACT.ntTog = el => { if (!ntCan()) return; const r = ntRule(el.dataset.k); ntRuleSave(r.k, { [el.dataset.f]: el.checked }); tRefreshRule(r.k, el.dataset.f, el.checked); toast(`${esc(r.name)}: ${{ pop: 'pop-up', mail: 'email', on: 'rule' }[el.dataset.f]} ${el.checked ? 'on' : 'off'}`); };
const tRefreshRule = (k, f, v) => { const r = TBL.ntr && TBL.ntr.rows.find(x => x.k === k); if (r) r[f] = v; };
const ntChecks = (o, on, nm) => `<div class="nt-ck">${Object.entries(o).map(([k, l]) => `<label class="check"><input type="checkbox" data-${nm}="${k}" ${on.includes(k) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>`;
ACT.ntEditR = el => {
  const r = ntRule(el.dataset.k), t = ntType(r.k);
  modal(esc(r.name), `<div class="form-grid"><div class="full">${field('Activity name', inp({ id: 'nrName', v: r.name, req: true }), { req: true })}</div>
    <div>${field('Internal recipients', ntChecks(NT_INT, r.int, 'int'))}</div><div>${field('Client recipients', t.priv ? `<span class="nt-lock">${ic('lock', 'sm')}This activity is never shown to clients</span>` : ntChecks(NT_CL, r.cl, 'cl'))}<div class="nt-sws">${sw('Show pop-up', r.pop, 'nrPop')}${sw('Send email', r.mail, 'nrMail')}${sw('Active', r.on, 'nrOn')}</div></div>
    <div class="full">${field('Email subject', inp({ id: 'nrSub', v: r.sub, req: true }), { req: true })}</div><div class="full">${field('Internal message', ta({ id: 'nrTi', v: r.ti, req: true }), { req: true })}</div>${t.priv ? '' : `<div class="full">${field('Client message', ta({ id: 'nrTc', v: r.tc, req: true }), { req: true })}</div>`}
    <p class="full nt-vars">You can use ${NT_VARS.map(v => `<code>{{${v}}}</code>`).join(' ')}</p></div>`, { size: 'lg', sub: `${t.src === 'Client' ? 'Done by the client' : 'Done by the internal team'}`,
    foot: `<button class="btn ghost" data-act="ntResetR" data-k="${r.k}">Reset to default</button><button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="ntSaveR" data-k="${r.k}">Save rule</button>` });
};
ACT.ntSaveR = el => {
  const m = $('.modal'), k = el.dataset.k, pick = n => $$(`[data-${n}]`, m).filter(x => x.checked).map(x => x.dataset[n]); if (!ntCan()) return;
  if (!validate(m)) { toast('Please complete the required fields', 'warn'); return; }
  const p = { name: $('#nrName').value.trim(), int: pick('int'), cl: pick('cl'), pop: $('#nrPop').checked, mail: $('#nrMail').checked, on: $('#nrOn').checked, sub: $('#nrSub').value.trim(), ti: $('#nrTi').value.trim(), ...($('#nrTc') ? { tc: $('#nrTc').value.trim() } : {}) };
  if (!p.int.length && !p.cl.length) { toast('Choose at least one recipient', 'warn'); return; }
  ntRuleSave(k, p); closeAll(); rerender(); toast(`${esc(p.name)} saved`);
};
ACT.ntResetR = el => { const c = ntCfg(); delete c.r[el.dataset.k]; ntWrite(NT_RKEY, c); closeAll(); rerender(); toast('Rule reset to default'); };
ACT.ntBvs = () => { const on = ntCfg().bvs; modal('BVS Team members', `<div class="nt-ck two">${cstInternalUsers().map(u => `<label class="check"><input type="checkbox" data-bvs="${u.id}" ${on.includes(u.id) ? 'checked' : ''}> ${esc(u.name)} <small class="faint">${esc(u.role)}</small></label>`).join('')}</div>`, { sub: 'They are notified when new cases arrive', ok: 'Save members', onOk: () => { const c = ntCfg(); c.bvs = $$('[data-bvs]').filter(x => x.checked).map(x => x.dataset.bvs); ntWrite(NT_RKEY, c); toast('BVS Team saved'); } }); };

/* ---------- test notifications (demo): uses the same ntFire() as the real actions ---------- */
const NT_DEMO = {
  new: { client: 'Please start verification for this candidate.', remarks: 'All mandatory fields are filled.', att: [['Candidate_details.xlsx', 48200, 1]] },
  ins_raise: { client: 'The relieving letter is missing. Please upload it.', remarks: 'Candidate did not respond after three calls.', ref: 'Relieving letter' },
  ins_clear: { client: 'The relieving letter is attached.', att: [['Relieving_letter.pdf', 228400, 1]] },
  neg_raise: { client: 'The employer did not confirm the employment dates.', remarks: 'HR mentioned misconduct on the call. Do not share before senior review.', att: [['HR_response_internal.pdf', 96100, 0]] },
  neg_clear: { client: 'Please proceed with the remaining checks.' }, sug_raise: { client: 'The designation does not match the resume.', remarks: 'Level difference is material.' }, sug_clear: { client: 'The difference is accepted. Please proceed.' },
  cost_raise: { client: '₹1,200 is payable to Anna University.', remarks: 'Vendor rate is ₹950.', ref: 'Anna University|1200', att: [['University_fee_notice.pdf', 132000, 1]] }, cost_clear: { client: 'The fee is approved.', ref: 'Anna University|1200' },
  amber: { client: 'One check has a minor discrepancy.', remarks: 'Approved by the Manager.' }, int_close: { client: 'One employer response is still pending.', remarks: 'Employer has not replied to five follow-ups.' }, int_re: { client: 'Please re-open the case and complete the pending check.' }, stop: { client: 'The candidate has withdrawn. Please stop this check.' },
  qc_rej: { remarks: 'Verifier name and designation are missing.', att: [['QC_error_screenshot.png', 74200, 0]] }, qc_ok: { remarks: 'Verifier details added.' }, report: { remarks: 'Reply received from the verified HR mailbox.', att: [['Employment_confirmation.pdf', 184300, 0]] },
};
const ntDemoFire = (type, c, k, o = {}) => { if (type === 'report' && !ntRepName(k)) k = c.checks.find(ntRepName) || k; const d = NT_DEMO[type], qc = /^qc_/.test(type);
  return ntFire(type, { c, k: type === 'new' ? null : k, quiet: true, ...d, by: qc ? (type === 'qc_rej' ? 'Anitha Krishnan' : k.assignee) : type === 'report' ? k.assignee : ntType(type).src === 'Internal' && k ? k.assignee : undefined, att: (d.att || []).map(([n, s, sh]) => ({ n: type === 'report' ? `${ntRepName(k).replace(/ Received$/, '').replace(/ /g, '_')}.pdf` : n, s, share: !!sh })), ...o }); };
const ntDemoSel = () => { const c = ntC(S.ntDc) || ntC('CAN-26253') || CANDS.find(x => x.batchId), k = c.checks.find(x => x.id === S.ntDk) || c.checks.find(x => x.code === 'EMP') || c.checks[0]; return { c, k }; };
function ntDemo() {
  const { c, k } = ntDemoSel(), last = ntAll().find(e => e.id === S.ntLast);
  return `<div class="grid g-main">${card('Choose an activity', `<div class="form-grid">${field('Candidate', sel(CANDS.filter(x => x.batchId).sort((a, b) => (b.client === NT_CLIENT) - (a.client === NT_CLIENT)).map(x => [x.id, `${x.name} · ${x.client}`]), { id: 'ntDc', v: c.id }))}${field('Check', sel(c.checks.map(x => [x.id, x.label]), { id: 'ntDk', v: k.id }))}</div>
    <div class="nt-grid">${NT_TYPES.map(t => `<button type="button" data-act="ntTest" data-k="${t.k}">${ntIcon(t, 'sm')}<span>${esc(ntFull(t))}</span></button>`).join('')}</div>`, { foot: `<button class="btn" data-act="ntClear">Reset demo data</button><button class="btn primary" data-act="ntTestAll">Send all 16</button>` })}
   ${card('Who was notified', last ? `<p class="nt-last"><b>${esc(last.title)}</b><span>${esc(last.name)}${last.check ? ` · ${esc(last.check)}` : ''}</span></p>${ntWhoHTML(last)}` : empty('Nothing sent yet', 'Choose an activity to see who gets it.', 'bell'))}</div>`;
}
document.addEventListener('change', e => { if (e.target.id === 'ntDc') { S.ntDc = e.target.value; S.ntDk = ''; rerender(); } if (e.target.id === 'ntDk') S.ntDk = e.target.value; });
ACT.ntTest = el => { const { c, k } = ntDemoSel(), r = ntDemoFire(el.dataset.k, c, k), n = esc(ntType(el.dataset.k).n); if (r.off) toast(`${n} is inactive. Nothing was sent.`, 'warn'); else if (r.dup) toast(`${n} was already sent for this check. The duplicate was blocked.`, 'warn'); else toast(`${n} sent to ${ntPpl(r.ev)}`); S.ntLast = (r.ev || r.dup || {}).id || S.ntLast; rerender(); };
ACT.ntTestAll = () => { const { c, k } = ntDemoSel(), t0 = Date.now() - 16; let ok = 0, dup = 0, off = 0; NT_TYPES.forEach((t, i) => { const r = ntDemoFire(t.k, c, k, { at: new Date(t0 + i).toISOString() }); if (r.ev) { ok++; S.ntLast = r.ev.id; } else r.dup ? dup++ : off++; }); rerender(); toast(`${ok} sent${dup ? ` · ${dup} duplicates blocked` : ''}${off ? ` · ${off} inactive` : ''}`, ok ? 'ok' : 'warn'); };
ACT.ntClear = () => { localStorage.removeItem(NT_KEY); NT = null; NT_MEM = false; NT_MAILS.clear(); NT_CUR = null; S.ntLast = ''; ntSeed(); ntSync(); rerender(); toast('Demo notifications reset'); };

/* sample history: one of each activity, older ones already read. No pop-ups */
function ntSeed() {
  if (ntRead(NT_KEY, null)) return;
  NT = { v: 1, ev: [], sys: {} }; ntKeep();
  if (window.SQ_BRIDGE || !CANDS.some(c => c.batchId)) return;   // live app: no sample notifications
  const L = [...CANDS.filter(c => c.batchId && c.client === NT_CLIENT && c.id !== 'CAN-26253'), ...CANDS.filter(c => c.batchId && c.client !== NT_CLIENT)], own = c => c.checks.find(k => k.assignee === 'Deepak Thangaraj') || c.checks[0], G = {};
  NT_TYPES.forEach((t, i) => { const c = G[t.g || t.k] = G[t.g || t.k] || L[Object.keys(G).length % L.length]; ntDemoFire(t.k, c, own(c), { at: new Date(Date.now() - (16 - i) * 4.3 * 36e5).toISOString(), seen: i < 12 }); });
  ntEdit(s => s.ev.forEach(e => { e.pop = false; }));
}

/* earlier versions stored a copy of every notification mail: free that space */
if (emLogOwn().some(m => m.nt)) ntWrite(EM_LKEY, emLogOwn().filter(m => !m.nt));
ntSeed();
const ntSetRole = ACT.setRole; ACT.setRole = el => { NT_CUR = null; ntSetRole(el); ntSync(); };
addEventListener('sq:route', () => ntSync());
addEventListener('load', () => ntSync());
addEventListener('storage', e => { if (e.key === NT_KEY && !NT_MEM) { ntLoad(); ntSync(); } });   // another tab (e.g. signed in as the client) gets the pop-up live
