/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* =====================================================================================================
   EMAIL TEMPLATES + COMPOSE
   · Master Setup → Settings & masters → "Email Templates": create, edit, duplicate, activate / deactivate,
     preview. Rich-text body with Insert Variable. Six default system templates (resettable, not deletable).
   · Inbox → Compose (also Reply / Forward): Gmail-style window. Pick a template + candidate; client,
     recipients and verification details are pulled from the BGV records; missing values are highlighted and
     block sending; subject, body and recipients stay editable; sensitive templates only go to authorised
     recipients. Sent mail is logged on the candidate (Calls & messages + Activity).
   Prototype persistence: SQ_STORE (sq.emailTpl.v1, sq.emailLog.v1). Sending is simulated — wire
   emDeliver() to the mail service (Zoho Mail / SMTP) when the backend is connected.
   ===================================================================================================== */
const EM_TKEY = 'sq.emailTpl.v1', EM_LKEY = 'sq.emailLog.v1';
const EM_FROM = { name: 'Voltech BGV Desk', email: 'bgv.desk@voltechhr.in' }, EM_INTERNAL = 'voltechhr.in';
const emNow = () => new Date().toISOString();
const emWho = () => (typeof ftWho === 'function' ? ftWho() : 'Arun Prakash');
const emUid = p => p + '_' + Math.random().toString(36).slice(2, 9);
const emSig = '<p>Regards,<br>Voltech BGV Desk</p>';
const emOpen = '<p>Dear Sir / Madam,</p><p>This is regarding {{Candidate_Name}} ({{Candidate_ID}}) for {{Customer_Name}}.</p>';

/* ---------- variables: label, where the value comes from, sensitivity ---------- */
const EM_VARS = [
  { k: 'Candidate_Name', l: 'Candidate name', src: 'Candidate record' },
  { k: 'Candidate_ID', l: 'Candidate ID', src: 'Candidate record' },
  { k: 'Customer_Name', l: 'Client name', src: 'Clients / client master' },
  { k: 'Customer_Contact', l: 'Client contact', src: 'Client primary contact' },
  { k: 'Invitation_Link', l: 'Invitation link', src: 'Generated secure link (per candidate)' },
  { k: 'Invitation_Button', l: 'Invitation button', src: 'Opens the candidate’s application' },
  { k: 'Link_Expiry', l: 'Link valid until', src: 'Candidate invitation' },
  { k: 'Validity_Days', l: 'Link validity (days)', src: 'Default 7 days' },
  { k: 'Insufficiency_Details', l: 'Insufficiency details', src: 'Insufficiency records', sens: true, long: true },
  { k: 'Negative_Findings', l: 'Negative findings', src: 'Verified check results', sens: true, long: true },
  { k: 'Institution_Name', l: 'Institution name', src: 'Pass-through fee request' },
  { k: 'Additional_Cost', l: 'Additional cost (₹)', src: 'Pass-through fee request', num: true },
  { k: 'Sender_Name', l: 'Sender name', src: 'Signed-in user' },
  { k: 'Today', l: 'Today’s date', src: 'System date' },
];
const emVar = k => EM_VARS.find(v => v.k === k);
const emVarsIn = s => [...new Set((String(s).match(/\{\{\s*([A-Za-z_]+)\s*\}\}/g) || []).map(m => m.replace(/[{}\s]/g, '')))];

/* ---------- default system templates ---------- */
const EM_DEFAULTS = [
  { key: 'ack', name: 'Acknowledgement', desc: 'Confirms receipt of a verification request.', subject: 'Verification Request Acknowledgement – {{Candidate_ID}}', body: `${emOpen}<p>We acknowledge receipt of the verification request. Verification will start once documents are complete.</p>${emSig}`, to: 'customer' },
  { key: 'invite', name: 'Candidate Invitation', desc: 'Sends the candidate a secure link to fill details and upload documents.', subject: 'Background Verification Invitation – {{Candidate_Name}}', body: '<p>Dear {{Candidate_Name}},</p><p>Greetings from Voltech HR Services!</p><p>We are initiating your background verification process on behalf of {{Customer_Name}}.</p><p>Kindly complete the required information and upload the supporting documents using the secure link below.</p><p>{{Invitation_Button}}</p><p>{{Invitation_Link}}</p><p>Candidate Reference ID: {{Candidate_ID}}<br>Link Valid Until: {{Link_Expiry}}</p><p>Regards,<br>Voltech BGV Team</p>', to: 'candidate' },
  { key: 'insuff', name: 'Insufficiency Intimation', desc: 'Tells the client which document is missing.', subject: 'Document Insufficiency Intimation – {{Candidate_ID}}', body: `${emOpen}<p>{{Insufficiency_Details}}. Please provide the required document or advise.</p>${emSig}`, to: 'customer', restricted: true },
  { key: 'negative', name: 'Suggestion / Negative Intimation', desc: 'Shares a discrepancy and asks whether to proceed.', subject: 'Verification Discrepancy – Confirmation Required – {{Candidate_ID}}', body: `${emOpen}<p>{{Negative_Findings}}. Please confirm whether we should proceed.</p>${emSig}`, to: 'customer', restricted: true },
  { key: 'cost', name: 'Additional Cost Approval', desc: 'Requests approval for an institution’s verification fee.', subject: 'Additional Verification Cost – Approval Required – {{Candidate_ID}}', body: `${emOpen}<p>The {{Institution_Name}} charges ₹{{Additional_Cost}} for verification. Please approve so that we can proceed.</p>${emSig}`, to: 'customer', restricted: true },
  { key: 'final', name: 'Final Report', desc: 'Delivers the approved, password-protected final report.', subject: 'Final Background Verification Report – {{Candidate_ID}}', body: `${emOpen}<p>Please find the final background verification report attached (password protected).</p>${emSig}`, to: 'customer', restricted: true, attach: 'finalReport' },
];
let EMT = null;
function emStore() {
  if (EMT) return EMT;
  try { const j = JSON.parse(SQ_STORE.getItem(EM_TKEY) || 'null'); if (j && Array.isArray(j.list)) { EMT = j; emEnsureDefaults(); return EMT; } } catch (_) { }
  EMT = { v: 1, list: [] }; emEnsureDefaults(); emSave(); return EMT;
}
/* saved copies of the first invitation wording get the new one (edited templates are kept) */
const EM_INV_OLD = `${emOpen}<p>Please complete your details and upload documents using the secure link: {{Invitation_Link}} (valid {{Validity_Days}} days).</p>${emSig}`;
function emEnsureDefaults() {
  const inv = EMT.list.find(t => t.key === 'invite'), d0 = EM_DEFAULTS.find(d => d.key === 'invite');
  if (inv && inv.body === EM_INV_OLD) { Object.assign(inv, { subject: d0.subject, body: d0.body }); emSave(); }
  EM_DEFAULTS.forEach((d, i) => { if (!EMT.list.some(t => t.key === d.key)) EMT.list.splice(i, 0, emFromDefault(d)); }); }
const emFromDefault = d => ({ id: 'tpl_' + d.key, key: d.key, system: true, name: d.name, desc: d.desc, subject: d.subject, body: d.body, to: d.to, restricted: !!d.restricted, attach: d.attach || '', status: 'Active', created: emNow(), modified: emNow(), by: 'System' });
function emSave() { try { SQ_STORE.setItem(EM_TKEY, JSON.stringify(EMT)); return true; } catch (_) { toast('Could not save — browser storage is full.', 'bad'); return false; } }
const emTpls = () => emStore().list;
const emTpl = id => emTpls().find(t => t.id === id);
const emActive = () => emTpls().filter(t => t.status === 'Active');
const emRestricted = t => !!t && (t.restricted || !!t.attach || emVarsIn(t.subject + t.body).some(k => emVar(k)?.sens));

/* ---------- sent-mail log (per candidate) ---------- */
function emLogOwn() { try { return JSON.parse(SQ_STORE.getItem(EM_LKEY) || '[]'); } catch (_) { return []; } }
/* case-notification mails are rebuilt from their event (js/notify.js), so they take no storage */
const emLog = () => [...(typeof ntMailLog === 'function' ? ntMailLog() : []), ...emLogOwn()].sort((a, b) => String(b.at).localeCompare(String(a.at)));
function emLogAdd(e) { const L = emLogOwn(); L.unshift(e); try { SQ_STORE.setItem(EM_LKEY, JSON.stringify(L.slice(0, 500))); } catch (_) { toast('Sent, but the activity log is full in this browser', 'warn'); } }
const emLogFor = id => emLog().filter(e => e.candId === id);

/* ---------- candidates & context (live BGV records) ---------- */
function emCands() {
  const a = (typeof CANDS !== 'undefined' ? CANDS : []).map(c => ({ id: c.id, name: c.name, email: c.email, mobile: c.mobile, client: c.client, status: c.status, group: c.group, checks: c.checks || [], dob: c.dob, src: 'case', ref: c }));
  const b = typeof cstAll === 'function' ? cstAll().flatMap(cu => (cu.cases || []).map(k => ({ id: k.id, name: k.cand, email: k.email, mobile: k.mobile, client: cu.code, status: k.status || 'Not Started', group: 'Documents', checks: [], dob: k.dob, src: 'customer', ref: k }))) : [];
  const have = new Set(a.map(x => x.id)); return [...b.filter(x => !have.has(x.id)), ...a].sort((x, y) => (y.ref.nw ? 1 : 0) - (x.ref.nw ? 1 : 0));
}
const emCand = id => emCands().find(c => c.id === id) || null;
function emCustomer(code) {
  const cu = typeof cstByCode === 'function' ? cstByCode(code) : null, cl = typeof clientBy === 'function' ? clientBy(code) : null;
  /* only contacts that have a valid email address take part in client mail */
  const okMail = x => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(x.email || '').trim());
  const contacts = (cu ? cu.contacts.map(x => ({ name: x.name, email: String(x.email || '').trim(), primary: !!x.primary })) : cl ? [{ name: cl.spoc, email: String(cl.email || '').trim(), primary: true }] : []).filter(okMail);
  if (contacts.length && !contacts.some(x => x.primary)) contacts[0].primary = true;    // SPOC without an email → the first contact that has one
  const domains = new Set([...(cl?.domains || []), ...contacts.map(x => x.email.split('@')[1]).filter(Boolean)].map(d => d.toLowerCase()));
  return { name: cu?.name || cl?.name || code, code, contacts, domains };
}
/* insufficiency reason: same records the Insufficiency page uses */
function emInsuff(c) {
  const row = typeof insRows === 'function' ? insRows().find(r => r.id === c.id) : null;
  const chk = c.checks.filter(k => /Insufficient|On Hold|Resubmission/i.test(k.status));
  if (!row && !chk.length) return '';
  const what = row ? row.missing : 'the required document';
  const where = chk.length ? ` for ${chk.map(k => `${k.label}${k.detail ? ` (${k.detail})` : ''}`).join(', ')}` : '';
  return `${what} is pending${where}`;
}
function emNegative(c) {
  const bad = c.checks.filter(k => /Discrepancy|Negative|Unable to Verify/i.test(k.status));
  if (!bad.length) return '';
  return 'Our verification found: ' + bad.map(k => `${k.label}${k.detail ? ` (${k.detail})` : ''} — ${k.status.replace('Verified – ', '').toLowerCase()}`).join('; ');
}
const emFee = c => (typeof PASS_THRU !== 'undefined' ? PASS_THRU : []).find(r => r[0] === c.name) || null;
/* approved final report = case closed (Terminal) */
function emReport(c) {
  if (!c || c.group !== 'Terminal') return null;
  return { name: `RPT-${c.client}-0${c.id.slice(-3)}_${c.name.replace(/\s+/g, '_')}.pdf`, size: 1180000 + (parseInt(c.id.slice(-3), 10) || 0) * 913, locked: true, note: 'Password: candidate date of birth (DDMMYYYY)', auto: true };
}
/* the candidate’s own invitation link (js/invite.js); sending renews how long it is valid */
const emInvTpl = t => /\{\{\s*(Invitation_Link|Invitation_Button|Link_Expiry)/.test(t.subject + t.body);
function emInvite(c, days) {
  const r = ivGet(ivCand(c.id));
  return { url: ivUrl(r), token: r.tok, days: days || 7, expires: new Date(Date.now() + (days || 7) * 864e5).toISOString() };
}
/* resolve every variable for a candidate; '' = not available → must be filled before sending */
function emResolve(c, X = {}) {
  const cu = c ? emCustomer(c.client) : null, fee = c ? emFee(c) : null, prim = cu?.contacts.find(x => x.primary);
  const auto = {
    Candidate_Name: c?.name || '', Candidate_ID: c?.id || '', Customer_Name: cu?.name || '', Customer_Contact: prim?.name || '',
    Invitation_Link: X.invite?.url || '', Invitation_Button: X.invite ? 'Complete Background Verification' : '', Link_Expiry: X.invite ? new Date(X.invite.expires).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '', Validity_Days: String(X.invite?.days || 7),
    Insufficiency_Details: c ? emInsuff(c) : '', Negative_Findings: c ? emNegative(c) : '',
    Institution_Name: fee ? fee[2] : '', Additional_Cost: fee ? amtFmt(String(fee[3]), 0) : '',
    Sender_Name: emWho(), Today: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
  };
  return Object.fromEntries(EM_VARS.map(v => [v.k, (X.fill && X.fill[v.k] != null && X.fill[v.k] !== '') ? X.fill[v.k] : auto[v.k]]));
}

/* ---------- HTML helpers: sanitise rich text, render variables ---------- */
const EM_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SUB', 'SUP', 'BR', 'HR', 'P', 'DIV', 'UL', 'OL', 'LI', 'A', 'SPAN', 'FONT', 'CENTER', 'PRE', 'CODE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE',
  'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH', 'CAPTION', 'COLGROUP', 'COL', 'IMG']);
/* attributes kept on formatted mail (tables, signatures, pictures); style is kept minus anything that could break out of the email */
const EM_ATTRS = new Set(['style', 'align', 'valign', 'width', 'height', 'border', 'cellpadding', 'cellspacing', 'colspan', 'rowspan', 'bgcolor', 'color', 'face', 'size', 'alt', 'title', 'dir', 'span']);
const emSafeStyle = v => String(v || '').replace(/expression\s*\(|javascript:|behavior\s*:|-moz-binding/gi, '').replace(/url\(\s*(['"]?)(?!data:image\/)[^)]*\1\s*\)/gi, 'none').replace(/position\s*:\s*(fixed|absolute|sticky)/gi, 'position:static');
function emClean(html) {
  const tpl = document.createElement('template'); tpl.innerHTML = String(html || '');
  const walk = n => [...n.childNodes].forEach(ch => {
    if (ch.nodeType === 3) return;
    if (ch.nodeType !== 1 || !EM_TAGS.has(ch.tagName)) { if (ch.nodeType === 1 && !['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT'].includes(ch.tagName)) { walk(ch); ch.replaceWith(...ch.childNodes); } else ch.remove(); return; }
    [...ch.attributes].forEach(a => {
      const n = a.name.toLowerCase();
      const keep = (ch.tagName === 'A' && n === 'href' && /^(https?:|mailto:)/i.test(a.value)) || (ch.tagName === 'SPAN' && n === 'data-var') || (ch.tagName === 'A' && n === 'data-btn')
        || (ch.tagName === 'IMG' && n === 'src' && /^(https:|data:image\/(png|jpe?g|gif|webp);)/i.test(a.value)) || (EM_ATTRS.has(n) && !/^on/.test(n));
      if (!keep) ch.removeAttribute(a.name); else if (n === 'style') ch.setAttribute('style', emSafeStyle(a.value));
    });
    if (ch.tagName === 'IMG' && !ch.getAttribute('src')) { ch.remove(); return; }
    if (ch.tagName === 'A') { ch.setAttribute('target', '_blank'); ch.setAttribute('rel', 'noopener'); }
    walk(ch);
  });
  walk(tpl.content); return tpl.innerHTML;
}
/* template html (tokens as text) → editor html with variable chips; mode 'edit' (missing highlighted) | 'final' (plain values) */
function emRender(html, vals, mode = 'edit') {
  return emClean(html).replace(/\{\{\s*([A-Za-z_]+)\s*\}\}/g, (m, k) => {
    const v = emVar(k), val = vals[k];
    if (!v) return mode === 'final' ? '' : `<span class="em-var bad" data-var="${esc(k)}" contenteditable="false" title="Unknown variable">${esc(m)}</span>`;
    if (mode === 'final' && k === 'Invitation_Button') return val ? `<a data-btn="1" href="${esc(vals.Invitation_Link)}">${esc(val)}</a>` : '';
    if (mode === 'final') return k === 'Invitation_Link' && val ? `<a href="${esc(val)}">${esc(val)}</a>` : esc(val || '');
    return val ? `<span class="em-var ${k === 'Invitation_Button' ? 'btnv' : ''}" data-var="${k}" contenteditable="false" title="${esc(v.l)} · ${esc(v.src)}">${esc(val)}</span>`
      : `<span class="em-var miss" data-var="${k}" contenteditable="false" title="Missing: ${esc(v.l)}">${esc(v.l)}</span>`;
  });
}
const emSubj = (s, vals) => String(s || '').replace(/\{\{\s*([A-Za-z_]+)\s*\}\}/g, (m, k) => vals[k] || m);
/* editor DOM → final html (variable chips become their text) */
function emFinalHtml(root) {
  const c = root.cloneNode(true);
  const url = EMC && EMC.invite ? EMC.invite.url : '';
  c.querySelectorAll('.em-var').forEach(s => { const k = s.dataset.var; if (k === 'Invitation_Button' && url && !s.classList.contains('miss')) { const a = document.createElement('a'); a.href = url; a.dataset.btn = '1'; a.textContent = s.textContent; s.replaceWith(a); } else if (k === 'Invitation_Link' && !s.classList.contains('miss')) { const a = document.createElement('a'); a.href = s.textContent; a.textContent = s.textContent; s.replaceWith(a); } else s.replaceWith(document.createTextNode(s.textContent)); });
  return emClean(c.innerHTML);
}
const emText = html => { const d = document.createElement('div'); d.innerHTML = html.replace(/<\/p>|<br\s*\/?>/gi, '$&\n'); return d.textContent.replace(/\n{3,}/g, '\n\n').trim(); };

/* =====================================================================================================
   COMPOSE WINDOW (Gmail-style: docked · minimised · expanded with live preview)
   ===================================================================================================== */
let EMC = null;   // { tpl, cand, to[], cc[], showCc, subject, subjDirty, fill{}, invite, atts[], mode, view, busy, dirty }
const emEmailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
function emAllowed(e) {
  if (!EMC.tpl || !emRestricted(EMC.tpl)) return true;
  const c = EMC.cand; if (!c) return e.toLowerCase().endsWith('@' + EM_INTERNAL);
  const cu = emCustomer(c.client), d = (e.split('@')[1] || '').toLowerCase();
  return d === EM_INTERNAL || cu.contacts.some(x => x.email.toLowerCase() === e.toLowerCase()) || cu.domains.has(d);
}
function emCompose(o = {}) {
  if (EMC && !o.force) { emWinState('normal'); toast('Finish or discard the message that is open', 'info'); return; }
  emClose(true);
  EMC = { tpl: null, cand: null, to: [], cc: [], showCc: false, subject: '', subjDirty: false, fill: {}, invite: null, atts: [], mode: 'normal', view: 'edit', busy: false, dirty: false, body: '' };
  const w = document.createElement('div'); w.className = 'em-win'; w.id = 'emWin'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'New message');
  document.body.appendChild(w);
  if (o.tpl) EMC.tpl = emTpl(o.tpl) || null;
  if (o.cand) EMC.cand = emCand(o.cand);
  if (o.to) EMC.to = o.to.slice();
  if (Array.isArray(o.ccList)) { EMC.cc = o.ccList.slice(); EMC.showCc = EMC.cc.length > 0; }
  if (o.replyTo) EMC.replyTo = o.replyTo;
  if (Array.isArray(o.atts)) EMC.atts = o.atts.slice();
  emApply(true);
  if (o.subject) { EMC.subject = o.subject; EMC.subjDirty = true; }
  if (o.body) EMC.body = o.body;
  if (o.quote) EMC.quote = { on: true, ...o.quote };   // { head, html, mode } — shown in its own frame, sent as it is
  if (o.cc) EMC.showCc = true;
  emPaint();
  if (o.max && innerWidth >= 1000) emWinState('max');
  requestAnimationFrame(() => w.classList.add('in'));
  setTimeout(() => { if (!EMC) return; (EMC.tpl ? (EMC.cand ? $('#emTo .em-rin') : $('#emCandBtn')) : $('#emTplBtn'))?.focus(); }, 80);
}
/* (re)build subject, body, recipients, attachments from template + candidate */
function emApply(fresh) {
  const t = EMC.tpl, c = EMC.cand;
  if (t && c && emInvTpl(t) && (!EMC.invite || EMC.invite.cand !== c.id)) { EMC.invite = { ...emInvite(c, EMC.invite?.days || 7), cand: c.id }; }
  const vals = emResolve(c, { invite: EMC.invite, fill: EMC.fill });
  if (t) { if (!EMC.subjDirty) EMC.subject = emSubj(t.subject, vals); EMC.body = emRender(t.body, vals, 'edit'); }
  else if (fresh) EMC.body = EMC.body || '';
  if (c && t && (fresh || !EMC.toTouched)) {
    const cu = emCustomer(c.client);
    EMC.to = t.to === 'candidate' ? [c.email].filter(Boolean) : cu.contacts.filter(x => x.primary).map(x => x.email);
    EMC.cc = t.to === 'candidate' ? [] : cu.contacts.filter(x => !x.primary).map(x => x.email);
    EMC.showCc = EMC.showCc || EMC.cc.length > 0;
  }
  EMC.atts = EMC.atts.filter(a => !a.auto);
  if (t && t.attach === 'finalReport') { const r = emReport(c); EMC.atts.unshift(r || { name: 'Final report', missing: true, auto: true, note: c ? 'No approved final report for this candidate yet' : 'Select a candidate' }); }
}
/* missing variables = highlighted chips still in the message + unresolved {{tokens}} in the subject.
   Always read from EMC.body (kept in sync with the editor) — never from a DOM that is about to be replaced. */
const emMissing = () => {
  const out = []; if (!EMC) return out;
  const d = document.createElement('div'); d.innerHTML = EMC.body || '';
  const fromBody = [...d.querySelectorAll('.em-var.miss')].map(s => s.dataset.var), fromSubj = emVarsIn(EMC.subject);
  [...new Set([...fromSubj, ...fromBody])].forEach(k => { if (emVar(k)) out.push(k); });
  return out;
};
function emPaint() {
  const w = $('#emWin'); if (!w || !EMC) return;
  const t = EMC.tpl, c = EMC.cand, restricted = emRestricted(t), cu = c ? emCustomer(c.client) : null;
  w.className = `em-win in ${EMC.mode}`; w.setAttribute('aria-label', t ? t.name : 'New message');
  const chip = e => { const okE = emEmailOk(e), okA = okE && emAllowed(e); return `<span class="em-chip ${!okE ? 'bad' : !okA ? 'warn' : ''}" title="${!okE ? 'Not a valid email address' : !okA ? 'Not an authorised recipient for this candidate’s information' : esc(e)}">${!okE || !okA ? ic('triangle-alert', 'sm') : ''}<span>${esc(e)}</span><button type="button" data-act="emRcRm" data-f="${'{F}'}" data-v="${esc(e)}" aria-label="Remove ${esc(e)}">${ic('x', 'sm')}</button></span>`; };
  const rc = (f, l) => `<div class="em-row em-rc" id="em${f === 'to' ? 'To' : 'Cc'}"><label for="em${f}In">${l}</label><div class="em-rcs">${EMC[f].map(e => chip(e).replace("data-f=\"{F}\"", `data-f="${f}"`)).join('')}<input class="em-rin" id="em${f}In" data-emrc="${f}" type="email" autocomplete="off" placeholder="${EMC[f].length ? '' : 'Add recipients'}" aria-label="${l} recipients"></div>${f === 'to' && !EMC.showCc ? `<button type="button" class="em-cc" data-act="emShowCc">Cc</button>` : ''}</div>`;
  const missing = emMissing();
  w.innerHTML = `<header class="em-h" data-act="emHdr"><b>${esc(t ? t.name : 'New message')}</b><span class="em-hs">${c ? esc(`${c.name} · ${c.id}`) : ''}</span>
    <div class="em-hb"><button type="button" data-act="emMin" title="${EMC.mode === 'min' ? 'Restore' : 'Minimise'}" aria-label="${EMC.mode === 'min' ? 'Restore' : 'Minimise'}">${ic(EMC.mode === 'min' ? 'chevron-up' : 'minus', 'sm')}</button><button type="button" data-act="emMax" title="${EMC.mode === 'max' ? 'Exit full view' : 'Full view with live preview'}" aria-label="${EMC.mode === 'max' ? 'Exit full view' : 'Full view'}">${ic(EMC.mode === 'max' ? 'minimize-2' : 'maximize-2', 'sm')}</button><button type="button" data-act="emClose" title="Close" aria-label="Close">${ic('x', 'sm')}</button></div></header>
   <div class="em-main"><div class="em-b">
    <div class="em-sel">
     <button type="button" class="em-pk" id="emTplBtn" data-act="emTplPick" aria-haspopup="listbox"><span class="em-pk-l">Template</span><b>${esc(t ? t.name : 'Blank Message')}</b>${ic('chevron-down', 'sm')}</button>
     <button type="button" class="em-pk ${t && !c ? 'need' : ''}" id="emCandBtn" data-act="emCandPick" aria-haspopup="listbox"><span class="em-pk-l">Candidate</span><b>${c ? `${esc(c.name)} <small>${esc(c.id)}</small>` : '<span class="faint">Search name or ID</span>'}</b>${ic('chevron-down', 'sm')}</button>
    </div>
    ${c ? `<div class="em-ctx">${av(c.name)}<div><b>${esc(c.name)}</b><span>${esc(c.id)} · ${esc(cu.name)}</span></div>${chip_(c.status)}${restricted ? `<span class="em-lock" title="Only the client’s registered contacts and internal users can receive this message">${ic('lock', 'sm')}Restricted</span>` : ''}</div>` : ''}
    <div class="em-row em-from"><label>From</label><span>${esc(EM_FROM.name)} &lt;${esc(EM_FROM.email)}&gt;</span></div>
    ${rc('to', 'To')}${EMC.showCc ? rc('cc', 'Cc') : ''}
    <div class="em-row em-sub"><input id="emSubj" placeholder="Subject" value="${esc(EMC.subject)}" aria-label="Subject" autocomplete="off"></div>
    ${missing.length ? `<div class="em-miss" role="alert"><div class="em-miss-h">${ic('triangle-alert', 'sm')}<b>${missing.length} detail${missing.length > 1 ? 's' : ''} needed before sending</b><span>Not found in the BGV records — fill them in below or edit the text.</span></div>${missing.map(k => { const v = emVar(k); return `<label class="em-mf ${v.long ? 'long' : ''}"><span>${esc(v.l)}<small>${esc(v.src)}</small></span>${v.long ? `<textarea class="textarea" rows="2" data-emfill="${k}" placeholder="Type the ${esc(v.l.toLowerCase())}…">${esc(EMC.fill[k] || '')}</textarea>` : `<input class="input" data-emfill="${k}" ${v.num ? 'inputmode="decimal"' : ''} value="${esc(EMC.fill[k] || '')}" placeholder="${esc(v.l)}">`}</label>`; }).join('')}</div>` : ''}
    ${EMC.invite && t && emInvTpl(t) ? `<div class="em-inv">${ic('link-2', 'sm')}<span class="iv-u" title="${esc(EMC.invite.url)}">${esc(EMC.invite.url)}</span><span>valid</span><select class="select sm" id="emDays" aria-label="Link validity">${[3, 5, 7, 10, 14].map(d => `<option value="${d}" ${+EMC.invite.days === d ? 'selected' : ''}>${d} days</option>`).join('')}</select><span class="faint">expires ${new Date(EMC.invite.expires).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span></div>` : ''}
    <div class="em-tb" role="toolbar" aria-label="Formatting">${[['bold', 'bold', 'Bold (Ctrl+B)'], ['italic', 'italic', 'Italic (Ctrl+I)'], ['underline', 'underline', 'Underline (Ctrl+U)'], ['insertUnorderedList', 'list', 'Bulleted list'], ['insertOrderedList', 'list-ordered', 'Numbered list'], ['createLink', 'link-2', 'Insert link'], ['removeFormat', 'remove-formatting', 'Clear formatting']].map(([cmd, i, l]) => `<button type="button" data-act="emFmt" data-c="${cmd}" title="${l}" aria-label="${l}">${ic(i, 'sm')}</button>`).join('')}<span class="em-sep"></span><button type="button" class="em-iv" data-act="emVarPick" aria-haspopup="listbox">${ic('braces', 'sm')}Insert variable</button><div class="grow"></div><button type="button" class="em-pv ${EMC.view === 'preview' ? 'on' : ''}" data-act="emView" aria-pressed="${EMC.view === 'preview'}">${ic('eye', 'sm')}Preview</button></div>
    <div class="em-ed" id="emEd" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Message" data-ph="Write your message…" ${EMC.view === 'preview' && EMC.mode !== 'max' ? 'hidden' : ''}>${EMC.body}</div>
    ${EMC.quote && !(EMC.view === 'preview' && EMC.mode !== 'max') ? (typeof mxQuoteBlock === 'function' ? mxQuoteBlock() : '') : ''}
    ${EMC.view === 'preview' && EMC.mode !== 'max' ? `<div class="em-prev-in">${emPreviewHTML()}</div>` : ''}
    ${EMC.atts.length ? `<div class="em-atts">${EMC.atts.map((a, i) => `<span class="em-att ${a.missing ? 'bad' : ''}" title="${esc(a.note || a.name)}">${ic(a.missing ? 'triangle-alert' : a.locked ? 'lock' : 'paperclip', 'sm')}<span><b>${esc(a.name)}</b><small>${a.missing ? esc(a.note) : `${cstSize ? cstSize(a.size) : ''}${a.locked ? ' · password protected' : ''}${a.auto ? ' · auto-attached' : ''}`}</small></span>${a.auto ? '' : `<button type="button" data-act="emAttRm" data-i="${i}" aria-label="Remove ${esc(a.name)}">${ic('x', 'sm')}</button>`}</span>`).join('')}</div>` : ''}
   </div>${EMC.mode === 'max' ? `<aside class="em-live"><div class="em-live-h">${ic('eye', 'sm')}Live preview<span>as the recipient sees it</span></div><div class="em-prev-in" id="emLive">${emPreviewHTML()}</div></aside>` : ''}</div>
   <footer class="em-f"><button type="button" class="btn primary em-send" data-act="emSend" ${EMC.busy ? 'aria-busy="true" disabled' : ''}>${ic('send', 'sm')}Send</button><label class="em-fb" title="Attach files" aria-label="Attach files">${ic('paperclip', 'sm')}<input type="file" id="emFile" multiple hidden></label><span class="em-fs" id="emFs">${emStatus()}</span><button type="button" class="em-fb del" data-act="emDiscard" title="Discard draft" aria-label="Discard draft">${ic('trash-2', 'sm')}</button></footer>`;
}
const chip_ = s => typeof chip === 'function' ? chip(s) : esc(s);
function emStatus() {
  const m = emMissing().length, bad = [...EMC.to, ...EMC.cc].filter(e => !emEmailOk(e) || !emAllowed(e)).length, att = EMC.atts.some(a => a.missing);
  if (!EMC.to.length) return `<span class="warn">${ic('info', 'sm')}Add a recipient</span>`;
  if (m) return `<span class="warn">${ic('triangle-alert', 'sm')}${m} missing detail${m > 1 ? 's' : ''}</span>`;
  if (bad) return `<span class="bad">${ic('lock', 'sm')}${bad} recipient${bad > 1 ? 's' : ''} not allowed</span>`;
  if (att) return `<span class="bad">${ic('triangle-alert', 'sm')}Report not available</span>`;
  return `<span class="ok">${ic('circle-check', 'sm')}Ready to send</span>`;
}
function emPreviewHTML() {
  const tmp = document.createElement('div'); tmp.innerHTML = EMC.body || ''; const html = emFinalHtml(tmp) + (EMC.quote && EMC.quote.on && typeof mxQuoteOut === 'function' ? mxQuoteOut() : '');
  const sub = EMC.subject, miss = /\{\{/.test(sub);
  return `<div class="em-mail ${html.includes('data-btn') ? 'inv' : ''}"><div class="em-mail-s ${miss ? 'miss' : ''}">${esc(sub || '(no subject)')}</div>
   <div class="em-mail-m">${av(EM_FROM.name)}<div><b>${esc(EM_FROM.name)}</b><span>to ${esc([...EMC.to, ...EMC.cc].join(', ') || '—')}</span></div><time>now</time></div>
   <div class="em-mail-b">${html || '<p class="faint">(empty message)</p>'}</div>
   ${EMC.atts.filter(a => !a.missing).length ? `<div class="em-mail-a">${EMC.atts.filter(a => !a.missing).map(a => `<span>${ic(a.locked ? 'lock' : 'file-text', 'sm')}${esc(a.name)}</span>`).join('')}</div>` : ''}</div>`;
}
/* light refresh of status / preview while typing (no full repaint, keeps the caret) */
function emSoft() {
  if (!EMC) return; EMC.dirty = true;
  const fs = $('#emFs'); if (fs) fs.innerHTML = emStatus();
  const lv = $('#emLive'); if (lv) lv.innerHTML = emPreviewHTML();
}
function emRepaint(focusSel) { const ed = $('#emEd'); if (ed) EMC.body = ed.innerHTML; emPaint(); if (focusSel) $(focusSel)?.focus(); }
function emWinState(m) { if (!EMC) return; const ed = $('#emEd'); if (ed) EMC.body = ed.innerHTML; EMC.mode = m; emPaint(); const s = $('.em-scrim'); if (m === 'max' && !s) { const d = document.createElement('div'); d.className = 'em-scrim'; d.dataset.act = 'emMax'; document.body.appendChild(d); } else if (m !== 'max' && s) s.remove(); }
function emClose(force) { if (typeof cstPickClose === 'function') cstPickClose(); $('#emWin')?.remove(); $('.em-scrim')?.remove(); if (force !== 'keep') EMC = null; }

ACT.emCompose = () => emCompose();
ACT.emHdr = (el, e) => { if (EMC && EMC.mode === 'min' && !e.target.closest('button')) emWinState('normal'); };
ACT.emMin = () => emWinState(EMC.mode === 'min' ? 'normal' : 'min');
ACT.emMax = () => emWinState(EMC.mode === 'max' ? 'normal' : 'max');
ACT.emClose = el => { if (EMC && EMC.dirty && typeof cstAsk === 'function') cstAsk(el, 'Discard this message? Your changes will be lost.', 'Discard', () => { emClose(); toast('Draft discarded', 'info'); }); else emClose(); };
ACT.emDiscard = el => ACT.emClose(el);
ACT.emShowCc = () => { EMC.showCc = true; emRepaint('#emccIn'); };
ACT.emView = () => { const ed = $('#emEd'); if (ed) EMC.body = ed.innerHTML; EMC.view = EMC.view === 'preview' ? 'edit' : 'preview'; emPaint(); };
ACT.emTplPick = el => cstPick(el, { title: 'Template', ph: 'Search templates…', items: [{ v: '', l: 'Blank Message', sub: 'Start from an empty message' }, ...emActive().map(t => ({ v: t.id, l: t.name, sub: t.system ? 'System template' : 'Custom template' }))], sel: EMC.tpl ? EMC.tpl.id : '', emptyText: 'No active templates',
  onChange: v => { EMC.tpl = v ? emTpl(v) : null; EMC.subjDirty = false; EMC.toTouched = false; EMC.fill = {}; EMC.dirty = true; if (!EMC.tpl) { EMC.subject = ''; EMC.body = ''; EMC.atts = EMC.atts.filter(a => !a.auto); } emApply(true); emPaint(); (EMC.tpl && !EMC.cand ? $('#emCandBtn') : $('#emSubj'))?.focus(); } });
ACT.emCandPick = el => cstPick(el, { title: 'Candidate', ph: 'Search candidate name or ID…', items: emCands().map(c => ({ v: c.id, l: c.name, sub: `${c.id} · ${emCustomer(c.client).name} · ${c.status}` })), sel: EMC.cand ? EMC.cand.id : '', emptyText: 'No candidates',
  onChange: v => { EMC.cand = emCand(v); EMC.fill = {}; EMC.toTouched = false; EMC.invite = null; EMC.dirty = true; emApply(true); emPaint(); $('#emSubj')?.focus(); } });
ACT.emVarPick = el => { const ed = $('#emEd'); const sel = window.getSelection(), rng = sel && sel.rangeCount && ed.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
  cstPick(el, { title: 'Insert variable', ph: 'Search variables…', items: EM_VARS.map(v => ({ v: v.k, l: v.l, sub: `{{${v.k}}} · ${v.src}` })), sel: '', onChange: k => {
    const vals = emResolve(EMC.cand, { invite: EMC.invite, fill: EMC.fill }), html = emRender(`{{${k}}}`, vals, 'edit') + '&nbsp;';
    ed.focus(); if (rng) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(rng); }
    document.execCommand('insertHTML', false, html); EMC.body = ed.innerHTML; emRepaint(); } }); };
ACT.emFmt = el => { const ed = $('#emEd'); ed.focus(); const c = el.dataset.c; if (c === 'createLink') { const u = prompt('Link address (https://…)', 'https://'); if (!u || !/^(https?:\/\/|mailto:)/i.test(u)) return; document.execCommand('createLink', false, u); } else document.execCommand(c, false, null); emSoft(); };
ACT.emRcRm = el => { const f = el.dataset.f; EMC[f] = EMC[f].filter(x => x !== el.dataset.v); EMC.toTouched = true; EMC.dirty = true; emRepaint(`#em${f}In`); };
ACT.emAttRm = el => { EMC.atts.splice(+el.dataset.i, 1); EMC.dirty = true; emRepaint(); };
const emAddRc = (f, raw) => { const parts = String(raw).split(/[,;\s]+/).map(x => x.trim()).filter(Boolean); if (!parts.length) return false; parts.forEach(p => { if (!EMC[f].some(x => x.toLowerCase() === p.toLowerCase())) EMC[f].push(p); }); EMC.toTouched = true; EMC.dirty = true; return true; };
document.addEventListener('keydown', e => {
  const t = e.target; if (!t || !t.dataset || !EMC) return;
  if (t.dataset.emrc) {
    const f = t.dataset.emrc;
    if ((e.key === 'Enter' || e.key === ',' || e.key === ';' || e.key === 'Tab') && t.value.trim()) { e.preventDefault(); if (emAddRc(f, t.value)) emRepaint(`#em${f}In`); }
    else if (e.key === 'Backspace' && !t.value && EMC[f].length) { EMC[f].pop(); emRepaint(`#em${f}In`); }
  }
  if (e.key === 'Escape' && t.closest && t.closest('#emWin') && !(typeof CST_PICK !== 'undefined' && CST_PICK)) { e.preventDefault(); e.stopImmediatePropagation(); if (EMC.mode === 'max') emWinState('normal'); else emWinState('min'); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && t.closest && t.closest('#emWin')) { e.preventDefault(); ACT.emSend($('.em-send')); }
}, true);
document.addEventListener('focusout', e => { const t = e.target; if (t && t.dataset && t.dataset.emrc && t.value.trim() && EMC) { const f = t.dataset.emrc, v = t.value; setTimeout(() => { if (EMC && emAddRc(f, v)) emRepaint(); }, 0); } });
document.addEventListener('paste', e => { const t = e.target; if (t && t.closest && t.closest('#emEd')) { e.preventDefault(); const cd = e.clipboardData || window.clipboardData, h = cd.getData('text/html'); if (h) document.execCommand('insertHTML', false, emClean(h.replace(/<!--[\s\S]*?-->/g, ''))); else document.execCommand('insertText', false, cd.getData('text/plain')); } });
document.addEventListener('input', e => {
  const t = e.target; if (!EMC || !t.closest || !t.closest('#emWin')) return;
  if (t.id === 'emSubj') { EMC.subject = t.value; EMC.subjDirty = true; emSoft(); }
  else if (t.id === 'emEd') { EMC.body = t.innerHTML; emSoft(); }
  else if (t.dataset.emfill) {
    const k = t.dataset.emfill, v = emVar(k); let val = t.value; if (v.num) { val = val.replace(/[^\d,.]/g, ''); if (val !== t.value) t.value = val; }
    EMC.fill[k] = val; $$('#emEd .em-var[data-var="' + k + '"]').forEach(s => { s.textContent = val || v.l; s.classList.toggle('filled', !!val); s.classList.toggle('miss', !val); });
    const ed = $('#emEd'); if (ed) EMC.body = ed.innerHTML;
    if (!EMC.subjDirty && EMC.tpl) { EMC.subject = emSubj(EMC.tpl.subject, emResolve(EMC.cand, { invite: EMC.invite, fill: EMC.fill })); const si = $('#emSubj'); if (si) si.value = EMC.subject; }
    emSoft();
  }
});
document.addEventListener('change', e => {
  const t = e.target; if (!EMC || !t.closest || !t.closest('#emWin')) return;
  if (t.dataset.emfill) { const k = t.dataset.emfill; if (EMC.fill[k]) { $$('#emEd .em-var[data-var="' + k + '"]').forEach(s => s.classList.remove('miss', 'filled')); } emRepaint(); }
  if (t.id === 'emDays' && EMC.invite) { EMC.invite = { ...emInvite(EMC.cand, +t.value), cand: EMC.cand.id }; const ed = $('#emEd'); EMC.body = ed ? ed.innerHTML : EMC.body; $$('#emEd .em-var[data-var="Validity_Days"]').forEach(s => { s.textContent = String(EMC.invite.days); }); $$('#emEd .em-var[data-var="Invitation_Link"]').forEach(s => { s.textContent = EMC.invite.url; }); $$('#emEd .em-var[data-var="Link_Expiry"]').forEach(s => { s.textContent = emResolve(EMC.cand, { invite: EMC.invite }).Link_Expiry; }); emRepaint(); toast(`Link will be valid for ${EMC.invite.days} days`, 'info'); }
  if (t.id === 'emFile' && t.files) { const max = 20 * 1048576; [...t.files].forEach(f => { const total = EMC.atts.reduce((n, a) => n + (a.size || 0), 0) + f.size; if (total > max) toast(`${esc(f.name)} can’t be added — attachments can be up to 20 MB in total`, 'bad'); else EMC.atts.push({ name: f.name, size: f.size, file: f }); }); t.value = ''; EMC.dirty = true; emRepaint(); }
});

/* ---------- send ---------- */
ACT.emSend = el => {
  if (!EMC || EMC.busy) return; const ed = $('#emEd'); if (ed) EMC.body = ed.innerHTML;
  const miss = emMissing(), rc = [...EMC.to, ...EMC.cc], badE = rc.filter(e => !emEmailOk(e)), badA = rc.filter(e => emEmailOk(e) && !emAllowed(e));
  const stop = (m, sel) => { toast(m, 'warn'); if (sel) $(sel)?.focus(); };
  if (!EMC.to.length) return stop('Add at least one recipient', '#emtoIn');
  if (badE.length) return stop(`Fix ${badE.length} invalid email address${badE.length > 1 ? 'es' : ''}`, '#emtoIn');
  if (badA.length) return stop(`${badA.join(', ')} ${badA.length > 1 ? 'aren’t' : 'isn’t'} authorised to receive this candidate’s information`, '#emtoIn');
  if (EMC.tpl && !EMC.cand) return stop('Select the candidate this message is about', '#emCandBtn');
  if (miss.length) return stop(`Complete ${miss.length} missing detail${miss.length > 1 ? 's' : ''}: ${miss.map(k => emVar(k).l).join(', ')}`, `[data-emfill="${miss[0]}"]`);
  if (EMC.atts.some(a => a.missing)) return stop('The final report isn’t approved for this candidate yet — it can’t be attached', null);
  if (!EMC.subject.trim()) return stop('Add a subject', '#emSubj');
  const own = ed ? emFinalHtml(ed) : emClean(EMC.body);
  if (!emText(own) && !(EMC.quote && EMC.quote.on && EMC.quote.mode === 'fwd')) return stop('Write a message', '#emEd');
  const html = own + (EMC.quote && EMC.quote.on && typeof mxQuoteOut === 'function' ? mxQuoteOut() : '');
  EMC.busy = true; emPaint();
  const M = EMC;   // the message being sent, even if the window is closed meanwhile
  emDeliver({ to: M.to, cc: M.cc, subject: M.subject.trim(), html, text: emText(html), atts: M.atts, replyTo: M.replyTo }).then(res => {
    const c = M.cand, t = M.tpl;
    const rec = { id: emUid('em'), candId: c ? c.id : null, candName: c ? c.name : '', tplId: t ? t.id : '', tplName: t ? t.name : 'Blank Message', from: `${EM_FROM.name} <${EM_FROM.email}>`, sender: emWho(), to: M.to.slice(), cc: M.cc.slice(), subject: M.subject.trim(), html, text: emText(html), attachments: M.atts.map(a => ({ name: a.name, size: a.size || 0, locked: !!a.locked })), at: emNow(), status: res.status, messageId: res.id, invite: M.invite && html.includes(M.invite.url) ? { url: M.invite.url, expires: M.invite.expires, days: M.invite.days } : null };
    emLogAdd(rec); if (rec.invite && c) ivSent(c.id, rec);
    if (EMC === M) emClose();
    toast(`Message sent to ${esc(rec.to[0])}${rec.to.length + rec.cc.length > 1 ? ` +${rec.to.length + rec.cc.length - 1}` : ''}${c && c.src === 'case' ? ` · <a href="#" data-act="openCand" data-id="${esc(c.id)}">View in case file</a>` : ''}`);
    if (['candidate', 'candidates', 'collection'].includes(S.route) || (S.route === 'intake' && S.tab.intake === 'sent')) rerender();
  }).catch(e => { M.busy = false; if (EMC === M) emPaint(); toast(esc(e && e.message ? e.message : 'Couldn’t send the message — please try again'), 'bad'); });
};
/* delivery: sent from the signed-in person's own Zoho mailbox (Inbox → Settings), stored in their Sent folder */
const emB64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error(`Couldn’t read ${f.name}`)); r.readAsDataURL(f); });
async function emDeliver(msg) {
  const api = (p, o) => SQ_BRIDGE.api(p, o);
  const st = await api('/mailbox/status');
  if (!st.configured) throw new Error('Set up your Zoho Mail first: Inbox → Set up Zoho Mail.');
  const files = msg.atts.filter(a => a.file), fwd = msg.atts.filter(a => a.fwdId).map(a => a.fwdId);
  const skipped = msg.atts.filter(a => !a.file && !a.fwdId && !a.missing).map(a => a.name);
  if (skipped.length) throw new Error(`${skipped.join(', ')} can’t be attached from here. Remove it and attach the file from your computer.`);
  const attachments = await Promise.all(files.map(async a => ({ name: a.name, type: a.file.type || '', data: await emB64(a.file) })));
  const r = await api('/mailbox/send', { method: 'POST', body: { to: msg.to.join(', '), cc: msg.cc.join(', '), subject: msg.subject, html: msg.html, text: msg.text, attachments, forwardAttachments: fwd, replyTo: msg.replyTo || undefined } });
  if (typeof zmAfterSend === 'function') zmAfterSend();
  return { status: 'Sent', id: r.messageId || `<${emUid('m')}@voltechhr.in>` };
}

/* ---------- hooks used by the case file timelines (index.html) ---------- */
const emDay = iso => { const d = new Date(iso), days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }); };
const emTm = iso => new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
/* Calls & messages rows: [day, type, dir, icon, tone, title, who, note, outcome, outcomeTone, time, duration, recorded] */
const emCommRows = c => [...ntInbound(c), ...emLogFor(c.id).map(e => ({ at: e.at, row: [emDay(e.at), 'email', 'out', 'mail', 'info', esc(`Email · ${e.tplName}`), esc(`${e.sender} → ${[...e.to, ...e.cc].join(', ')}`), esc(`“${e.subject}”${e.attachments.length ? ` · ${e.attachments.map(a => a.name).join(', ')}` : ''}`), e.status, 'ok', emTm(e.at), '', false] }))].sort((a, b) => b.at.localeCompare(a.at)).map(x => x.row);
/* Activity rows: [tone, icon, title, detail, time, who] */
const emActRows = c => emLogFor(c.id).map(e => ['', 'mail', esc(`Email sent · ${e.tplName}`), esc(`${e.subject} → ${e.to.join(', ')}${e.cc.length ? ` (cc ${e.cc.join(', ')})` : ''}${e.attachments.length ? ` · ${e.attachments.length} attachment${e.attachments.length > 1 ? 's' : ''}` : ''} · ${e.status}`), `${emDay(e.at)} ${emTm(e.at)}`, e.sender]);

/* ---------- Inbox: reply / forward open the composer ---------- */
ACT.emReply = el => { const m = EMAILS.find(x => x.id === el.dataset.id); if (!m) return; emCompose({ to: [m.from], subject: /^re:/i.test(m.subj) ? m.subj : `Re: ${m.subj}`, body: `<p><br></p><blockquote>${esc(m.snippet)}</blockquote>` }); };
ACT.emForward = el => { const m = EMAILS.find(x => x.id === el.dataset.id); if (!m) return; emCompose({ subject: `Fwd: ${m.subj}`, body: `<p><br></p><blockquote><b>From:</b> ${esc(m.from)}<br><b>Subject:</b> ${esc(m.subj)}<br><br>${esc(m.snippet)}</blockquote>` }); };

/* =====================================================================================================
   EMAIL TEMPLATE MASTER (Settings & masters → Email Templates)
   ===================================================================================================== */
const emCanEdit = () => ['superadmin', 'manager'].includes(S.role);
function emMasterView() {
  const L = emTpls(), q = (S.emQ || '').trim().toLowerCase(), f = S.emF || 'All';
  const rows = L.filter(t => (f === 'All' || t.status === f) && (!q || `${t.name} ${t.subject} ${t.desc}`.toLowerCase().includes(q)));
  return `<div class="card-b em-m">
   <div class="em-m-top"><p class="muted small">Email templates used by Compose in the Inbox. Variables like <code>{{Candidate_Name}}</code> are filled from the BGV records when a message is written. The six system templates can be edited and reset, but not removed.</p>${emCanEdit() ? btn('New template', { c: 'primary', ic: 'plus', act: 'emTNew' }) : ''}</div>
   <div class="em-m-bar"><div class="input-ic em-m-q">${ic('search', 'sm')}<input class="input" id="emQ" placeholder="Search templates…" value="${esc(S.emQ || '')}" aria-label="Search templates"></div><div class="em-m-f" role="group" aria-label="Filter">${['All', 'Active', 'Inactive'].map(x => `<button class="${f === x ? 'on' : ''}" data-act="emTF" data-v="${x}" aria-pressed="${f === x}">${x}<span>${x === 'All' ? L.length : L.filter(t => t.status === x).length}</span></button>`).join('')}</div></div>
   ${rows.length ? `<div class="em-m-g">${rows.map(t => { const vars = emVarsIn(t.subject + t.body); return `<article class="em-m-c ${t.status === 'Active' ? '' : 'off'}">
     <header><span class="em-m-ic">${ic(t.attach ? 'file-check-2' : t.to === 'candidate' ? 'user' : 'mail', 'sm')}</span><div><h4>${esc(t.name)}</h4><span>${t.system ? '<span class="chip info nodot">System</span>' : '<span class="chip nodot">Custom</span>'}${cstStatus ? cstStatus(t.status) : esc(t.status)}${emRestricted(t) ? `<span class="em-lock sm" title="Only authorised recipients">${ic('lock', 'sm')}</span>` : ''}</span></div></header>
     <div class="em-m-s"><small>Subject</small><b>${esc(t.subject)}</b></div>
     <p class="em-m-d">${esc(t.desc || emText(t.body).slice(0, 120))}</p>
     <div class="em-m-v">${vars.slice(0, 5).map(k => `<code>${esc(k)}</code>`).join('')}${vars.length > 5 ? `<code>+${vars.length - 5}</code>` : ''}</div>
     <footer><span class="tiny faint">Updated ${new Date(t.modified).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} · ${esc(t.by)}</span><div class="cst-acts"><button class="btn xs ghost icon" data-act="emTPrev" data-id="${t.id}" title="Preview" aria-label="Preview ${esc(t.name)}">${ic('eye', 'sm')}</button>${emCanEdit() ? `<button class="btn xs ghost icon" data-act="emTEdit" data-id="${t.id}" title="Edit" aria-label="Edit ${esc(t.name)}">${ic('pencil', 'sm')}</button><button class="btn xs ghost icon" data-act="emTDup" data-id="${t.id}" title="Duplicate" aria-label="Duplicate ${esc(t.name)}">${ic('copy', 'sm')}</button><button class="btn xs ghost icon ${t.status === 'Active' ? 'cst-off' : 'cst-on'}" data-act="emTToggle" data-id="${t.id}" title="${t.status === 'Active' ? 'Deactivate' : 'Activate'}" aria-label="${t.status === 'Active' ? 'Deactivate' : 'Activate'} ${esc(t.name)}">${ic('power', 'sm')}</button>` : ''}</div></footer>
    </article>`; }).join('')}</div>` : empty('No templates match', 'Try another search or filter.', 'mail', btn('Clear', { c: 'sm', act: 'emTF', data: 'data-v="All" data-clear="1"' }))}
  </div>`;
}
document.addEventListener('input', e => { if (e.target.id === 'emQ') { S.emQ = e.target.value; const p = e.target.selectionStart; rerender(); const q = $('#emQ'); if (q) { q.focus(); try { q.setSelectionRange(p, p); } catch (_) { } } } });
ACT.emTF = el => { S.emF = el.dataset.v; if (el.dataset.clear) S.emQ = ''; rerender(); };
ACT.emTToggle = el => { const t = emTpl(el.dataset.id); if (!t) return; const go_ = () => { t.status = t.status === 'Active' ? 'Inactive' : 'Active'; t.modified = emNow(); t.by = emWho(); emSave(); rerender(); toast(`“${esc(t.name)}” ${t.status === 'Active' ? 'activated' : 'deactivated'}`); };
  if (t.status === 'Active') cstConfirm('Deactivate template?', `<b>${esc(t.name)}</b> will no longer be offered in Compose. Messages already sent are not affected.`, 'Deactivate', go_, { icon: 'power' }); else go_(); };
ACT.emTDup = el => { const t = emTpl(el.dataset.id); if (!t) return; let n = `${t.name} (copy)`, i = 2; while (emTpls().some(x => x.name.toLowerCase() === n.toLowerCase())) n = `${t.name} (copy ${i++})`;
  const d = { ...JSON.parse(JSON.stringify(t)), id: emUid('tpl'), key: '', system: false, name: n, status: 'Inactive', created: emNow(), modified: emNow(), by: emWho() }; emTpls().push(d); emSave(); rerender(); toast(`Duplicated as “${esc(n)}” (inactive) — edit and activate it when ready`); };
ACT.emTPrev = el => { const t = emTpl(el.dataset.id); if (!t) return; S.emPrevCand = S.emPrevCand || (emCands().find(c => c.group === 'Terminal') || emCands()[0])?.id; emPrevModal(t); };
function emPrevModal(t) {
  const c = emCand(S.emPrevCand), vals = emResolve(c, { invite: c ? emInvite(c, 7) : null }), miss = emVarsIn(t.subject + t.body).filter(k => !vals[k]);
  modal(`Preview · ${esc(t.name)}`, `<div class="em-pvbar"><span class="small faint">Sample candidate</span>${sel(emCands().slice(0, 60).map(x => [x.id, `${x.name} · ${x.id}`]), { v: S.emPrevCand, id: 'emPrevSel', attr: 'data-change="emPrevSel"' })}</div>
   ${miss.length ? `<div class="callout warn u-mb-3">${ic('triangle-alert')}<div>For this candidate, ${miss.map(k => `<b>${esc(emVar(k).l)}</b>`).join(', ')} ${miss.length > 1 ? 'are' : 'is'} not in the records — Compose will ask for ${miss.length > 1 ? 'them' : 'it'} before sending.</div></div>` : ''}
   <div class="em-mail"><div class="em-mail-s">${esc(emSubj(t.subject, vals))}</div><div class="em-mail-m">${av(EM_FROM.name)}<div><b>${esc(EM_FROM.name)}</b><span>to ${esc(c ? (t.to === 'candidate' ? c.email : emCustomer(c.client).contacts.map(x => x.email).join(', ')) : '—')}</span></div></div><div class="em-mail-b">${emRender(t.body, vals, 'edit')}</div>${t.attach === 'finalReport' ? `<div class="em-mail-a"><span>${ic('lock', 'sm')}${esc(emReport(c)?.name || 'Final report (attached when approved)')}</span></div>` : ''}</div>`,
    { size: 'lg', foot: `<button class="btn" data-act="closeAll">Close</button>${emCanEdit() ? `<button class="btn" data-act="emTEdit" data-id="${t.id}">${ic('pencil', 'sm')}Edit</button>` : ''}${t.status === 'Active' ? `<button class="btn primary" data-act="emUseTpl" data-id="${t.id}">${ic('send', 'sm')}Use in Compose</button>` : ''}` });
}
ACT.emPrevSel = el => { S.emPrevCand = el.value; const id = $('.modal [data-act=emTEdit],.modal [data-act=emUseTpl]')?.dataset.id; const t = id && emTpl(id); if (t) emPrevModal(t); };
ACT.emUseTpl = el => { closeAll(true); emCompose({ tpl: el.dataset.id }); };
/* editor */
ACT.emTNew = () => emTForm(null);
ACT.emTEdit = el => { closeAll(true); emTForm(el.dataset.id); };
function emTForm(id) {
  if (!emCanEdit()) { toast('Only administrators can change email templates', 'warn'); return; }
  const t = id ? emTpl(id) : null;
  S.emEdit = { id: t ? t.id : null };
  const m = modal(t ? `Edit · ${esc(t.name)}` : 'New email template', `<div class="em-te">
    <div class="em-te-f">
     <div class="form-grid">
      ${field('Template name', `<input class="input" id="emtName" value="${esc(t ? t.name : '')}" maxlength="60" placeholder="e.g. Document Reminder">`, { req: true })}
      ${field('Send to by default', sel([['customer', 'Client contacts'], ['candidate', 'Candidate']], { v: t ? t.to : 'customer', id: 'emtTo' }))}
      ${field('Description', `<input class="input" id="emtDesc" value="${esc(t ? t.desc : '')}" maxlength="140" placeholder="When to use this template">`, { full: true })}
      ${field('Subject', `<div class="em-te-sub"><input class="input" id="emtSub" value="${esc(t ? t.subject : '')}" placeholder="Subject with {{Variables}}"><button type="button" class="btn sm" data-act="emTVar" data-t="sub">${ic('braces', 'sm')}Variable</button></div>`, { req: true, full: true })}
     </div>
     <div class="field full u-mt-3"><label>Message <span class="req">*</span></label>
      <div class="em-te-ed"><div class="em-tb" role="toolbar" aria-label="Formatting">${[['bold', 'bold', 'Bold'], ['italic', 'italic', 'Italic'], ['underline', 'underline', 'Underline'], ['insertUnorderedList', 'list', 'Bulleted list'], ['insertOrderedList', 'list-ordered', 'Numbered list'], ['createLink', 'link-2', 'Insert link'], ['removeFormat', 'remove-formatting', 'Clear formatting']].map(([cmd, i, l]) => `<button type="button" data-act="emTFmt" data-c="${cmd}" title="${l}" aria-label="${l}">${ic(i, 'sm')}</button>`).join('')}<span class="em-sep"></span><button type="button" class="em-iv" data-act="emTVar" data-t="body">${ic('braces', 'sm')}Insert variable</button></div>
      <div class="em-ed tall" id="emtBody" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Template message">${emTokens(t ? t.body : `${emOpen}<p></p>${emSig}`)}</div></div>
      <span class="hint">Variables show as chips and are filled from the BGV records in Compose.</span></div>
     <div class="em-te-o">${sw('Restrict to authorised recipients (client contacts & internal users)', t ? !!t.restricted : false, 'emtRes')}${sw('Attach the approved final report automatically', t ? t.attach === 'finalReport' : false, 'emtAtt')}${sw('Active', t ? t.status === 'Active' : true, 'emtOn')}</div>
    </div>
    <aside class="em-te-p"><div class="em-live-h">${ic('eye', 'sm')}Preview<span>sample: ${esc((emCands()[0] || {}).name || '—')}</span></div><div id="emtPrev"></div></aside>
   </div>`, { size: 'xl', sub: t && t.system ? 'System template — you can edit it and reset it to the default later.' : 'Use Insert variable to add dynamic details without coding.',
    foot: `${t && t.system ? `<button class="btn ghost" data-act="emTReset" data-id="${t.id}" style="margin-right:auto">${ic('rotate-ccw', 'sm')}Reset to default</button>` : ''}<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="emTSave">${ic('check', 'sm')}${t ? 'Save template' : 'Create template'}</button>` });
  emTPrev();
}
/* template html → editor html: tokens become non-editable chips */
const emTokens = html => emClean(html).replace(/\{\{\s*([A-Za-z_]+)\s*\}\}/g, (m, k) => `<span class="em-var tok ${emVar(k) ? '' : 'bad'}" data-var="${esc(k)}" contenteditable="false">{{${esc(k)}}}</span>`);
const emUntoken = root => { const c = root.cloneNode(true); c.querySelectorAll('.em-var').forEach(s => s.replaceWith(document.createTextNode(`{{${s.dataset.var}}}`))); return emClean(c.innerHTML); };
function emTPrev() { const b = $('#emtBody'), p = $('#emtPrev'); if (!b || !p) return; const c = emCands()[0], vals = emResolve(c, { invite: c ? emInvite(c, 7) : null }); p.innerHTML = `<div class="em-mail"><div class="em-mail-s">${esc(emSubj($('#emtSub').value, vals) || '(no subject)')}</div><div class="em-mail-b">${emRender(emUntoken(b), vals, 'edit')}</div></div>`; }
document.addEventListener('input', e => { if (e.target.closest && (e.target.closest('#emtBody') || e.target.id === 'emtSub')) emTPrev(); });
ACT.emTFmt = el => { const b = $('#emtBody'); b.focus(); const c = el.dataset.c; if (c === 'createLink') { const u = prompt('Link address (https://…)', 'https://'); if (!u || !/^(https?:\/\/|mailto:)/i.test(u)) return; document.execCommand('createLink', false, u); } else document.execCommand(c, false, null); emTPrev(); };
ACT.emTVar = el => {
  const target = el.dataset.t, b = $('#emtBody'), sub = $('#emtSub'), s = window.getSelection();
  const rng = target === 'body' && s && s.rangeCount && b.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null, pos = sub.selectionStart ?? sub.value.length;
  cstPick(el, { title: 'Insert variable', ph: 'Search variables…', items: EM_VARS.map(v => ({ v: v.k, l: v.l, sub: `{{${v.k}}} · ${v.src}` })), sel: '', onChange: k => {
    if (target === 'sub') { sub.value = sub.value.slice(0, pos) + `{{${k}}}` + sub.value.slice(pos); sub.focus(); const p2 = pos + k.length + 4; sub.setSelectionRange(p2, p2); }
    else { b.focus(); if (rng) { s.removeAllRanges(); s.addRange(rng); } document.execCommand('insertHTML', false, `<span class="em-var tok" data-var="${k}" contenteditable="false">{{${k}}}</span>&nbsp;`); }
    emTPrev(); } });
};
ACT.emTReset = el => { const t = emTpl(el.dataset.id), d = EM_DEFAULTS.find(x => x.key === t?.key); if (!d) return; cstAsk(el, `Reset <b>${esc(t.name)}</b> to the default wording?`, 'Reset', () => { Object.assign(t, emFromDefault(d), { status: t.status, created: t.created, modified: emNow(), by: emWho() }); emSave(); closeAll(); rerender(); toast(`“${esc(t.name)}” reset to default`); }); };
ACT.emTSave = () => {
  const root = $('.modal'); cstErrClear(root);
  const id = S.emEdit?.id, name = $('#emtName').value.trim(), subject = $('#emtSub').value.trim(), body = emUntoken($('#emtBody')), text = emText(body);
  let bad = null; const E = (sel, m) => { const el = $(sel); cstErr(el, m); bad = bad || el; };
  if (!name) E('#emtName', 'Enter a template name'); else if (emTpls().some(t => t.id !== id && t.name.toLowerCase() === name.toLowerCase())) E('#emtName', 'Another template already has this name');
  if (!subject) E('#emtSub', 'Enter a subject');
  if (!text) E('#emtBody', 'Write the message');
  const unknown = emVarsIn(subject + body).filter(k => !emVar(k)); if (unknown.length) E(unknown.some(k => subject.includes(k)) ? '#emtSub' : '#emtBody', `Unknown variable${unknown.length > 1 ? 's' : ''}: ${unknown.map(k => `{{${k}}}`).join(', ')}`);
  if (bad) { bad.focus?.(); return; }
  const vals = { name, desc: $('#emtDesc').value.trim(), subject, body, to: $('#emtTo').value, restricted: $('#emtRes').checked, attach: $('#emtAtt').checked ? 'finalReport' : '', status: $('#emtOn').checked ? 'Active' : 'Inactive', modified: emNow(), by: emWho() };
  if (id) Object.assign(emTpl(id), vals); else emTpls().push({ id: emUid('tpl'), key: '', system: false, created: emNow(), ...vals });
  emSave(); closeAll(); rerender(); toast(id ? `“${esc(name)}” saved` : `“${esc(name)}” created`);
};

/* icons used here that the app may not have yet */
Object.assign(ICONS, {
  'braces': '<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>',
  'bold': '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>',
  'italic': '<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>',
  'underline': '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" x2="20" y1="20" y2="20"/>',
  'list-ordered': '<path d="M10 12h11"/><path d="M10 18h11"/><path d="M10 6h11"/><path d="M4 10h2"/><path d="M4 6h1v4"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>',
  'remove-formatting': '<path d="M4 7V4h16v3"/><path d="M5 20h6"/><path d="M13 4 8 20"/><path d="m15 15 5 5"/><path d="m20 15-5 5"/>',
  'minus': '<path d="M5 12h14"/>',
  'maximize-2': '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
  'minimize-2': '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/>',
  'chevron-up': '<path d="m18 15-6-6-6 6"/>',
});

/* =====================================================================================================
   INBOX · SENT — every message sent from Compose (sq.emailLog.v1), newest first
   ===================================================================================================== */
S.sentId = S.sentId || ''; S.sentQ = S.sentQ || ''; S.sentF = S.sentF || 'All';
const emSentAll = () => emLog().filter(ntSeeMail).sort((a, b) => String(b.at).localeCompare(String(a.at)));
const emSentFiltered = () => {
  const q = S.sentQ.trim().toLowerCase();
  return emSentAll().filter(e => (S.sentF === 'All' || (S.sentF === 'Templates' ? e.tplId : S.sentF === 'Attachments' ? e.attachments.length : true))
    && (!q || [e.subject, e.candName, e.candId, e.tplName, ...e.to, ...e.cc].some(x => String(x || '').toLowerCase().includes(q))));
};
const emWhen = iso => { const d = emDay(iso); return d === 'Today' ? emTm(iso) : d; };
const emAddr = a => { const m = /^(.*?)\s*<([^>]+)>$/.exec(a || ''); return m ? { n: m[1] || m[2], e: m[2] } : { n: a, e: a }; };
const emSentList = () => {
  const L = emSentFiltered(), cur = S.sentId;
  return L.length ? L.map(e => { const r = emAddr(e.to[0]), more = e.to.length + e.cc.length - 1; return `<button class="mb-mi ${e.id === cur ? 'on' : ''}" data-act="emSentSel" data-id="${esc(e.id)}">
    <span class="em-s-av">${ic('send', 'sm')}</span><span class="mb-mt"><span class="mb-r1"><b>To: ${esc(r.n)}${more > 0 ? ` <em class="em-s-more">+${more}</em>` : ''}</b><time>${esc(emWhen(e.at))}</time></span><span class="mb-subj">${esc(e.subject)}</span>
     <span class="mb-tags"><span class="mb-st ok">${esc(e.status || 'Sent')}</span><span class="mb-tg">${esc(e.tplName)}</span>${e.attachments.length ? `<span class="mb-tg">${ic('paperclip', 'sm')}${e.attachments.length}</span>` : ''}</span></span></button>`; }).join('')
    : `<div class="mb-none">${ic('send', 'lg')}<b>${S.sentQ || S.sentF !== 'All' ? 'No matching messages' : 'Nothing sent yet'}</b>${S.sentQ || S.sentF !== 'All' ? '' : '<small>Messages you send from Compose appear here.</small>'}</div>`;
};
window.emSentSearch = v => { S.sentQ = v; const l = $('#emSentList'); if (l) l.innerHTML = emSentList(); };
function emSentView() {
  const all = emSentAll(), L = emSentFiltered();
  if (!L.some(e => e.id === S.sentId)) S.sentId = L[0] ? L[0].id : '';
  const e = all.find(x => x.id === S.sentId);
  const fl = ['All', 'Templates', 'Attachments'];
  const inCase = e && e.candId && typeof CANDS !== 'undefined' && CANDS.some(c => c.id === e.candId);
  const exp = e && e.invite ? new Date(e.invite.expires) : null, live = exp && exp > new Date();
  const ppl = (l, arr) => arr.length ? `<div class="em-s-to"><span>${l}</span><div>${arr.map(a => { const r = emAddr(a); return `<span class="em-s-p" title="${esc(r.e)}">${esc(r.n)}</span>`; }).join('')}</div></div>` : '';
  const kb = n => n ? (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`) : '';
  return `<section class="mb-listcol">
    <div class="mb-lh"><div class="mb-search">${ic('search', 'sm')}<input type="search" placeholder="Search sent" value="${esc(S.sentQ)}" oninput="emSentSearch(this.value)" aria-label="Search sent messages"></div>
     <div class="mb-filters">${fl.map(f => `<button class="${S.sentF === f ? 'on' : ''}" data-act="emSentF" data-v="${f}">${f}</button>`).join('')}</div></div>
    <div class="mb-list" id="emSentList">${emSentList()}</div>
   </section>
   <section class="mb-read">
    ${e ? `<div class="mb-tool"><div class="row nowr tight">
      <button class="mb-ib" title="Forward" aria-label="Forward" data-act="emSentFwd" data-id="${esc(e.id)}">${ic('forward', 'sm')}</button>
      ${e.tplId && e.candId ? `<button class="mb-ib" title="Send again with this template" aria-label="Send again" data-act="emSentAgain" data-id="${esc(e.id)}">${ic('refresh-cw', 'sm')}</button>` : ''}
      ${inCase ? `<button class="mb-ib" title="Open case file" aria-label="Open case file" data-act="openCand" data-id="${esc(e.candId)}">${ic('external-link', 'sm')}</button>` : ''}</div>
      <span class="mb-st lg ok">${ic('check', 'sm')}${esc(e.status || 'Sent')}</span></div>
    <div class="mb-scroll">
     <h2 class="mb-h">${esc(e.subject)}</h2>
     <div class="mb-from"><span class="mb-av lg em-s-me">${ic('send', 'sm')}</span><div class="grow"><b>${esc(emAddr(e.from).n)}</b><span>${esc(emAddr(e.from).e)} · sent by ${esc(e.sender)}</span></div><time>${esc(emDay(e.at))}, ${esc(emTm(e.at))}</time></div>
     <div class="em-s-rc">${ppl('To', e.to)}${ppl('Cc', e.cc)}</div>
     <div class="em-s-meta">
      <span>${ic('file-text', 'sm')}${esc(e.tplName)}</span>
      ${e.candName ? `<span>${ic('user', 'sm')}${esc(e.candName)}${e.candId ? ` · ${esc(e.candId)}` : ''}</span>` : ''}${e.check ? `<span>${ic('list-checks', 'sm')}${esc(e.check)}</span>` : ''}
      ${exp ? `<span class="${live ? 'ok' : 'bad'}">${ic('link-2', 'sm')}Invitation link ${live ? `valid till ${esc(exp.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }))}` : 'expired'}</span>` : ''}
     </div>
     <div class="em-s-body em-mail ${(e.html || '').includes('data-btn') ? 'inv' : ''}">${emClean(e.html || '')}</div>
     ${e.attachments.length ? `<div class="mb-sec"><h3 class="mb-sh">Attachments <span>${e.attachments.length}</span></h3><div class="mb-files">${e.attachments.map(a => `<span class="mb-file"><span class="mb-ft pdf">${ic(a.locked ? 'lock' : 'paperclip', 'sm')}</span><span class="mb-fn"><b>${esc(a.name)}</b><small>${[kb(a.size), a.locked ? 'Password protected' : ''].filter(Boolean).join(' · ') || 'Attachment'}</small></span></span>`).join('')}</div></div>` : ''}
     <p class="em-s-id">Message ID ${esc(e.messageId || '—')}</p>
    </div>`
    : `<div class="em-s-empty">${empty(all.length ? 'Select a message' : 'No sent messages', all.length ? 'Choose a message on the left to read it.' : 'Messages you send from Compose — with or without a template — are kept here.', 'send')}${all.length ? '' : `<button class="btn primary" data-act="emCompose">${ic('pencil', 'sm')}Compose</button>`}</div>`}
   </section>`;
}
ACT.emSentSel = el => { S.sentId = el.dataset.id; S.mbM = true; rerender(); };
ACT.emSentF = el => { S.sentF = el.dataset.v; rerender(); };
ACT.emSentFwd = el => { const e = emLog().find(x => x.id === el.dataset.id); if (!e) return; emCompose({ subject: /^fwd:/i.test(e.subject) ? e.subject : `Fwd: ${e.subject}`, body: `<p><br></p><blockquote><b>From:</b> ${esc(e.from)}<br><b>To:</b> ${esc(e.to.join(', '))}<br><b>Subject:</b> ${esc(e.subject)}<br><br>${emClean(e.html || '')}</blockquote>` }); };
ACT.emSentAgain = el => { const e = emLog().find(x => x.id === el.dataset.id); if (!e) return; if (!emTpl(e.tplId)) { toast('That template no longer exists', 'warn'); return; } if (!emCand(e.candId)) { toast('That candidate is no longer available', 'warn'); return; } emCompose({ tpl: e.tplId, cand: e.candId }); };
