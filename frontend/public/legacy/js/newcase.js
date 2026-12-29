/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* =====================================================================================================
   NEW BGV CASE — case creation methods, intake review & approval, centralized candidate list, vendor portal
   1 · Data       entry methods, workflows, vendors (Vendor Master), intake store (sq.intake.v1)
   2 · Intake     status per method, document completion, approval gate, audit timeline
   3 · Chooser    "+ New BGV Case" → Manual Case Entry · Candidate Invitation
   4 · Wizard     #newcase — multi-step form, drafts, duplicate check, previews, create
   5 · List       Candidate List — summary cards, entry-method tabs, advanced table (one list for all methods)
   6 · Case file  "Intake & documents" + "Remarks" tabs, method actions, invitation / vendor history
   7 · Vendor     /vendor/<token> — the case-specific page the vendor sees
   Every case — whatever the method — is created through the Client Master (cu.cases) and joins CANDS via
   ivAddCase(), so there is one candidate record and one list. Email delivery, secure links, reminders and the
   vendor portal are SIMULATED in this browser (prototype): nothing is sent, and the UI says so.
   ===================================================================================================== */
const NC_KEY = 'sq.intake.v1', NC_DKEY = 'sq.intakeDrafts.v1', NC_SKEY = 'sq.ncw.session', NC_GKEY = 'sq.candGrid.v1';
const NC_SIM = 'Simulated in this prototype — no email, SMS or link has been delivered.';
const NC_ROLES_CREATE = ['superadmin', 'manager', 'teamlead', 'crt', 'dataentry'];
const NC_ROLES_APPROVE = ['superadmin', 'manager', 'teamlead'];
const ncCanCreate = () => NC_ROLES_CREATE.includes(S.role);
const ncCanApprove = () => NC_ROLES_APPROVE.includes(S.role);
const NC_M = {
  manual: { l: 'Manual Case Entry', s: 'Manual Entry', ic: 'mail', d: 'Create a BGV case using candidate details and documents received via email.' },
  invite: { l: 'Candidate Invitation', s: 'Candidate Invitation', ic: 'send', d: 'Send a secure BGV form link directly to the candidate to collect personal details and supporting documents.' },
  /* retired Dec 2026: no longer offered when creating a case; kept only so older vendor-entry records still display */
  vendor: { l: 'Vendor-Assisted Entry', s: 'Vendor Entry', ic: 'truck', d: 'Assign a BGV case to an external vendor for candidate information and document collection.', retired: true },
};
const NC_FLOW = {
  manual: ['Email Received', 'Details Review', 'Candidate Entry', 'Document Upload', 'Internal Review', 'Approved'],
  invite: ['Case Creation', 'Invitation Sent', 'Candidate Form Submission', 'Internal Review', 'Approved'],
  vendor: ['Case Creation', 'Vendor Assignment', 'Vendor Submission', 'Internal Review', 'Approved'],
};
const NC_NEXT = ['Approved Case', 'Batches & DE Allocation', 'Data Entry', 'Verification', 'Quality', 'Reports'];
const NC_ST = {
  manual: ['Email Received', 'Details Review', 'Candidate Entry', 'Document Upload', 'Internal Review', 'Correction Required', 'Approved'],
  invite: ['Invitation Pending', 'Invitation Sent', 'Link Opened', 'Form In Progress', 'Submitted', 'Under Review', 'Correction Required', 'Link Expired', 'Link Revoked', 'Approved'],
  vendor: ['Assigned', 'Acknowledged', 'In Progress', 'Document Pending', 'Submitted', 'Under Review', 'Correction Required', 'Overdue', 'Cancelled', 'Approved'],
};
const NC_TONE = { 'Email Received': '', 'Details Review': 'info', 'Candidate Entry': 'info', 'Document Upload': 'warn', 'Internal Review': 'teal', 'Correction Required': 'bad', Approved: 'ok',
  'Invitation Pending': '', 'Invitation Sent': 'info', 'Link Opened': 'info', 'Form In Progress': 'info', Submitted: 'teal', 'Under Review': 'teal', 'Link Expired': 'warn', 'Link Revoked': 'bad',
  Assigned: '', Acknowledged: 'info', 'In Progress': 'info', 'Document Pending': 'warn', Overdue: 'bad', Cancelled: 'pause' };
const NC_REVIEW = ['Internal Review', 'Submitted', 'Under Review'];
const NC_DOC_CATS = ['Identity proof', 'Address proof', 'Degree certificate', 'Marksheet', 'Relieving letter', 'Payslips', 'Offer letter', 'Resume', 'Consent form', 'Passport photo', 'Other'];
const NC_FILE_OK = /\.(pdf|jpe?g|png|docx?)$/i, NC_FILE_MAX = 10 * 1048576;
const NC_SUBJ = 'Background Verification – Candidate Information Required';
const NC_PH = 'https://bgv.example.com/invite/[secure-link-generated-on-creation]';
const NC_PROFILE = [['father', 'Father’s name'], ['gender', 'Gender'], ['caddr', 'Current address'], ['paddr', 'Permanent address'], ['pan', 'PAN number'], ['aadhaar', 'Aadhaar (last 4 digits)'], ['passport', 'Passport number'], ['emerg', 'Emergency contact'], ['altmob', 'Alternate mobile']];
const NC_PROFILE_DEF = { father: 'req', gender: 'req', caddr: 'req', paddr: 'opt', pan: 'req', aadhaar: 'opt', passport: 'off', emerg: 'opt', altmob: 'off' };
const ncNowIso = () => new Date().toISOString();
const ncYmd = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const ncDay = (iso) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const ncDT = iso => iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const ncCap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const ncUniq = a => [...new Set(a)];
const ncPl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const ncTok = p => p + '-' + [...crypto.getRandomValues(new Uint8Array(8))].map(b => IV_ABC[b % 32]).join('');
const ncKb = n => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
const ncJ = (st, k, d) => { try { return JSON.parse(st.getItem(k)) || d; } catch (_) { return d; } };
const ncChip = s => `<span class="chip ${NC_TONE[s] ?? ''}">${esc(s)}</span>`;
const ncMTag = (m, o = '') => `<span class="nw-mtag ${m} ${o}" title="${esc(NC_M[m].l)}">${ic(NC_M[m].ic, 'sm')}<span>${esc(NC_M[m].s)}</span></span>`;

/* ---------- 1 · vendors: the Vendor Master, plus contact details for the assignment screen ---------- */
/* sample vendors: only in the stand-alone HTML preview — the live app shows what is in MySQL */
if (!window.SQ_BRIDGE) [{ id: 'V-26', name: 'OnboardPro Field Services', type: 'Candidate onboarding & document collection', region: 'Pan-India', open: 12, tat: 3.1, quality: 96, rate: '₹250 / case', geo: false },
 { id: 'V-27', name: 'DocuTrail Collection Partners', type: 'Document collection', region: 'South India', open: 7, tat: 2.6, quality: 93, rate: '₹220 / case', geo: false }].forEach(v => { if (!VENDORS.some(x => x.id === v.id)) VENDORS.push(v); });
const NC_VC = window.SQ_BRIDGE ? {} : { 'V-21': ['TAF', 'Ramya Sundar', 'ops@trueaddress.example', '+91 98400 11223'], 'V-22': ['SPV', 'Inspector (Retd.) K. Mohan', 'desk@southernpv.example', '+91 94440 22871'], 'V-23': ['ECN', 'Farhan Ali', 'verify@educonfirm.example', '+91 99620 45112'], 'V-24': ['MLP', 'Dr. Swathi Rao', 'lab@medlab.example', '+91 90031 88231'], 'V-25': ['NSV', 'Rohit Patil', 'cases@northstar.example', '+91 98201 66420'], 'V-26': ['OPF', 'Anjali Menon', 'assign@onboardpro.example', '+91 98450 31876'], 'V-27': ['DTC', 'Sathish Kumar', 'collect@docutrail.example', '+91 97910 22045'] };
const ncVendor = id => { const v = VENDORS.find(x => x.id === id); if (!v) return null; const [code, spoc, email, phone] = NC_VC[v.id] || [v.id.replace('-', ''), v.spoc || '—', v.email || '—', v.phone || '—']; return { ...v, code, spoc, email, phone }; };
const ncVendors = () => VENDORS.map(v => ncVendor(v.id));

/* ---------- 1 · intake store ---------- */
let NCS = null;
const ncStore = () => NCS || (NCS = ncJ(SQ_STORE, NC_KEY, { v: 1, cases: {} }));
const ncSave = () => { try { SQ_STORE.setItem(NC_KEY, JSON.stringify(NCS)); return true; } catch (_) { toast('Could not save — browser storage is full', 'bad'); return false; } };
const NC_SEED = {};
const ncRec = c => ncStore().cases[c.id] || NC_SEED[c.id] || (NC_SEED[c.id] = ncSeed(c));
const ncKept = c => !!ncStore().cases[c.id];
/* change a record (sample records are copied into the store the first time they change) */
function ncEdit(c, fn) { const s = ncStore(); const r = s.cases[c.id] || JSON.parse(JSON.stringify(ncRec(c))); fn(r); r.upd = ncNowIso(); s.cases[c.id] = r; ncSave(); ncApply(c); return r; }
function ncLog(r, a, d = '', tone = '', icon = 'history', by) { (r.log = r.log || []).unshift({ a, d, tone, ic: icon, at: ncNowIso(), by: by || emWho() }); if (r.log.length > 120) r.log.length = 120; }
function ncAudit(act, obj, sens = false, reason = '') {
  const role = (ROLES.find(x => x.id === S.role) || {}).name || '';
  AUDIT.unshift({ t: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ''), user: emWho(), role, act, obj, ip: '10.12.4.2', sens, ...(reason ? { reason } : {}) });
}
/* required documents for a case: from its checks (Check Master → required documents) */
const ncDocsOfCode = code => { const m = catBy(code); return !m || !m.docs || m.docs === '—' ? [] : m.docs.split(/,\s*/).map(x => ncCap(x.trim())).filter(x => x && !/^explicit|consent$|declaration$|contacts$/i.test(x)); };
const ncReqOfCase = c => ncUniq(c.checks.flatMap(k => ncDocsOfCode(k.code)));
const ncTplCheck = id => { const t = cstTpl(id) || {}; const svc = (t.services || []).find(x => catBy(x)); return catBy(svc) || CATALOG.find(x => x.cat === t.vt) || null; };
const ncReqOfTpls = ids => ncUniq(ids.flatMap(id => { const m = ncTplCheck(id); return m ? ncDocsOfCode(m.code) : []; }));
const ncReq = (c, r) => (r.method === 'vendor' && r.vendor && r.vendor.docs) || r.reqDocs || ncReqOfCase(c);
const ncHas = (r, cat) => (r.docs || []).some(d => d.cat === cat && d.st !== 'Rejected');

/* sample cases get an intake record that matches their source and stage */
const NC_MAILC = { M1: ['Aravind Raman', 'aravind.r@mail.example', '+91 98410 22871'], M2: ['Imran Khan', 'imran.khan@mail.example', '+91 98840 61234'], M3: ['Ravi Kumar', 'ravi.kumar@mail.example', '+91 90030 11274'], M4: ['Divya Prakash', 'divya.p@mail.example', '+91 97100 44871'], M5: ['Nandini Rao', 'nandini.rao@mail.example', '+91 98400 77129'], M6: ['Sister Mary Thomas', 'mary.t@mail.example', '+91 94470 33910'], M7: ['Murugan S', 'murugan.s@mail.example', '+91 99400 12093'] };
const NC_MAILATT = { M1: ['Tracker_Dec_Joiners.xlsx', 'Aravind_Resume.pdf', 'Aravind_Relieving_Wipro.pdf', 'Aravind_Payslips_Q3.pdf', 'Aravind_PAN.jpg', 'Aravind_Degree.pdf', 'scan_0021.pdf'], M2: ['Imran_Relieving_Letter.pdf', 'Imran_Form16.pdf'], M3: ['Ravi_Aadhaar.jpg', 'Ravi_Address_Proof.pdf', 'Candidate2_ID.jpg', 'details.docx'], M4: ['Fresher_Batch_Template.xlsx'], M5: ['Nandini_Resume.pdf', 'Nandini_PAN.jpg', 'Nandini_Aadhaar.jpg', 'Nandini_Degree.pdf', 'Nandini_Marksheet.pdf', 'Nandini_Relieving.pdf', 'Nandini_Payslips.pdf', 'Nandini_Offer.pdf', 'Nandini_Photo.jpg'], M6: ['Nurse_Certificates.pdf', 'Nurse_ID_Proofs.pdf', 'Nurse_Address.pdf'], M7: ['Drivers_List.xlsx', 'DL_Copies.pdf', 'Address_Proofs.pdf'] };
function ncSeed(c) {
  const h = ivHash('nc' + c.id), docs = c.group === 'Documents';
  const m = c.nw ? 'invite' : /portal|Internal/i.test(c.source) ? 'invite' : 'manual';
  const at = new Date(c.created).toISOString(), by = c.by || ['Priya Srinivasan', 'Karthik Rajan', 'Lakshmi Venkat'][h % 3];
  const r = { id: c.id, method: m, at, by, seed: true, docs: [], log: [], remarks: [], corr: [], upd: at };
  const ago = d => new Date(+new Date(at) + d * 864e5).toISOString();
  const req = ncReqOfCase(c);
  if (m !== 'invite') { const full = !docs || c.status === 'Documents Received' || c.docPct >= 100, n = c.nw ? 0 : full ? req.length : Math.round(req.length * c.docPct / 100); r.docs = req.slice(0, n).map((cat, i) => ({ id: `${c.id}-d${i}`, name: `${c.first}_${cat.replace(/\W+/g, '_')}.pdf`, size: 180000 + (h % 90) * 4100 + i * 3333, type: 'application/pdf', cat, st: 'Received', at: ago(.3), by: m === 'vendor' ? 'Vendor' : by, src: m === 'vendor' ? 'vendor' : 'email' })); }
  if (m === 'manual') {
    const em = EMAILS[h % EMAILS.length]; r.email = { id: em.id, subj: em.subj, from: em.from, at: ago(-.1) };
    r.st = !docs ? 'Approved' : c.status === 'Resubmission Required' ? 'Correction Required' : c.docPct >= 100 || c.status === 'Documents Received' ? 'Internal Review' : 'Document Upload';
    ncLog(r, 'Email received', `${em.subj} · ${em.from}`, '', 'mail', 'System'); r.log[0].at = ago(-.1);
    ncLog(r, 'BGV case created', 'Manual case entry', '', 'user-plus', by); r.log[0].at = at;
    if (r.docs.length) { ncLog(r, 'Documents uploaded', ncPl(r.docs.length, 'document'), 'ok', 'upload', by); r.log[0].at = ago(.3); }
  }
  if (m === 'vendor') {
    const L = ncVendors(), v = L[(h >>> 3) % L.length];
    const st = !docs ? 'Approved' : c.status === 'Resubmission Required' ? 'Correction Required' : c.status === 'Documents Received' ? 'Submitted' : c.status === 'Not Started' ? 'Assigned' : ['Acknowledged', 'In Progress', 'Document Pending'][h % 3];
    r.vendor = { id: v.id, name: v.name, code: v.code, spoc: v.spoc, email: v.email, phone: v.phone, assigned: at, due: ago(5), docs: req, instr: 'Meet the candidate, collect self-attested copies and the signed consent form.', internal: '', tok: 'VND-' + c.id.replace(/\D/g, '') + 'K' + (h % 97), st, ack: st === 'Assigned' ? '' : ago(.2), subAt: ['Submitted', 'Approved'].includes(st) ? ago(2) : '', data: {}, consent: ['Submitted', 'Approved'].includes(st) ? { mode: 'Signed consent form', at: ago(1.5), by: v.spoc } : null, hist: [] };
    const H = (a, d, t) => r.vendor.hist.unshift({ a, d, at: t, by: a === 'Assigned to vendor' ? by : v.spoc });
    H('Assigned to vendor', v.name, at); if (r.vendor.ack) H('Assignment acknowledged', '', r.vendor.ack); if (r.vendor.subAt) H('Vendor submitted details', ncPl(r.docs.length, 'document'), r.vendor.subAt);
    ncLog(r, 'BGV case created', 'Vendor-assisted entry', '', 'user-plus', by); r.log[0].at = at;
    ncLog(r, 'Assigned to vendor', v.name, '', 'truck', by); r.log[0].at = at;
  }
  if (m === 'invite') { r.form = { validity: 7, rem: { on: true, every: 2, max: 3, ch: ['Email', 'SMS'] } }; ncLog(r, 'BGV case created', 'Candidate invitation', '', 'user-plus', by); r.log[0].at = at; }
  if (!docs) { r.approved = { at: ago(1), by: 'Meena Raghavan' }; ncLog(r, 'Submission approved', 'Moved to Batches & DE Allocation', 'ok', 'badge-check', 'Meena Raghavan'); r.log[0].at = ago(1); }
  return r;
}

/* ---------- 2 · intake status, document completion ---------- */
function ncIntake(c) {
  const r = ncRec(c);
  if (r.approved || c.group !== 'Documents') return 'Approved';
  if (r.method === 'manual') return r.st || 'Document Upload';
  if (r.method === 'vendor') { const v = r.vendor || {}; if (['Assigned', 'Acknowledged', 'In Progress', 'Document Pending'].includes(v.st) && v.due && new Date(v.due) < new Date()) return 'Overdue'; return v.st || 'Assigned'; }
  const v = ivGet(c), corr = (r.corr || []).find(x => x.open);
  if (v.doc === 'Ready for Data Entry') return 'Approved';
  if (corr && !(v.app === 'Submitted' && v.subAt > corr.at)) return 'Correction Required';
  if (v.app === 'Submitted') return v.doc === 'Under Review' ? 'Under Review' : 'Submitted';
  if (v.off) return 'Link Revoked';
  if (ivLink(v) === 'Expired' && v.inv !== 'Not Sent') return 'Link Expired';
  if (v.app === 'In Progress' || v.app === 'Draft Saved') return 'Form In Progress';
  if (v.openAt) return 'Link Opened';
  if (v.inv !== 'Not Sent') return 'Invitation Sent';
  return 'Invitation Pending';
}
const ncApproved = c => ncIntake(c) === 'Approved';
function ncDocPct(c) {
  const r = ncRec(c);
  if (r.method === 'invite') return c.group !== 'Documents' ? 100 : ivGet(c).app === 'Submitted' ? 100 : ivGet(c).dp || 0;
  if (c.group !== 'Documents' || r.approved) return 100;
  const q = ncReq(c, r); return q.length ? Math.round(q.filter(x => ncHas(r, x)).length / q.length * 100) : 100;
}
const ncDocSt = c => { const p = ncDocPct(c); return p >= 100 ? 'Received' : p > 0 ? 'Partial' : 'Pending'; };
const NC_DTONE = { Received: 'ok', Partial: 'info', Pending: 'warn' };
const ncUpdated = c => { const r = ncRec(c); const a = [r.upd, (r.log[0] || {}).at, r.vendor && r.vendor.hist[0] && r.vendor.hist[0].at, r.method === 'invite' ? ivGet(c).last : ''].filter(Boolean).sort(); return a[a.length - 1] || new Date(c.created).toISOString(); };
const ncBy = c => ncRec(c).by || c.by || '—';
/* something needs attention soon: link expiring / vendor due within 48 h, or overdue */
function ncAttn(c) {
  if (c.group !== 'Documents') return '';
  const r = ncRec(c), st = ncIntake(c), soon = iso => iso && (new Date(iso) - Date.now()) < 2 * 864e5;
  if (st === 'Overdue') return 'Vendor submission overdue';
  if (st === 'Link Expired') return 'Invitation link expired';
  if (r.method === 'invite' && ['Invitation Sent', 'Link Opened', 'Form In Progress'].includes(st) && soon(ivGet(c).exp)) return 'Link expires within 48 hours';
  if (r.method === 'vendor' && ['Assigned', 'Acknowledged', 'In Progress', 'Document Pending'].includes(st) && soon(r.vendor.due)) return 'Vendor due within 48 hours';
  if (st === 'Correction Required') return 'Correction pending';
  return '';
}
/* manual & vendor cases keep the candidate's document score and status in step with their intake record */
function ncApply(c) {
  const r = ncStore().cases[c.id]; if (!r || r.method === 'invite' || c.group !== 'Documents') return;
  c.docPct = ncDocPct(c);
  const st = ncIntake(c);
  c.status = st === 'Approved' ? 'Documents Received' : st === 'Correction Required' ? 'Resubmission Required' : c.docPct > 0 || ['Submitted', 'Under Review', 'Internal Review'].includes(st) ? 'Pending Documents' : 'Not Started';
  if (st === 'Internal Review' || st === 'Submitted' || st === 'Under Review') c.status = 'Documents Received';
  if (c.nw) { c.checks.forEach(k => { k.status = c.status; }); c.consent = r.method === 'vendor' ? (r.vendor.consent ? 'Signed v2.1' : 'Pending') : (ncHas(r, 'Consent form') || r.approved ? 'Signed v2.1' : c.consent); }
}
{ const _iv = ivSync; ivSync = c => { const r = ncStore().cases[c.id]; if (r && r.method !== 'invite') { ncApply(c); return; } _iv(c); }; }
CANDS.forEach(c => { if (ncKept(c)) ncSync0(c); });
function ncSync0(c) { const r = ncStore().cases[c.id]; if (r.method === 'invite') return; ncApply(c); }
/* what still blocks approval */
function ncMissing(c) {
  const r = ncRec(c), st = ncIntake(c), out = [];
  if (r.method === 'invite') { const v = ivGet(c); if (v.app !== 'Submitted') out.push('The candidate has not submitted the form yet'); if (st === 'Correction Required') out.push('A correction is still open'); return out; }
  ncReq(c, r).filter(x => !ncHas(r, x)).forEach(x => out.push(`${x} — document pending`));
  if (r.method === 'vendor') { if (!['Submitted', 'Under Review'].includes(r.vendor.st)) out.push('The vendor has not submitted the case yet'); if (!r.vendor.consent) out.push('Candidate consent has not been recorded'); }
  if (r.method === 'manual' && st === 'Correction Required') out.push('A correction is still open');
  return out;
}

/* ---------- Status Master: the intake statuses sit in their own stage (independent statuses, not locked) ---------- */
try {
  if (!STATUS_MASTER.some(x => x.id === 'intake')) {
    const have = new Set(); smWalk(n => { have.add(n.s.toLowerCase()); });
    const list = ncUniq([...NC_ST.manual, ...NC_ST.invite, ...NC_ST.vendor]).filter(s => !have.has(s.toLowerCase()))
      .map(s => smN(s, { tone: NC_TONE[s] || '', used: 'New Cases → Case intake (Manual · Invitation · Vendor)', tat: 'Running', client: ['Approved'].includes(s) ? 'In progress' : 'Documents pending' }));
    STATUS_MASTER.splice(1, 0, { id: 'intake', name: 'Case Intake', ic: 'user-plus', list });
  }
} catch (e) { console.error(e); }

/* ---------- routes ---------- */
/* menu entry: Data Entry → Candidate Creation (placed by v2-menu.js) */
NAV_MORE[0].items.push(['newcase', 'Candidate Creation', 'user-plus', NC_ROLES_CREATE]);
TITLES.newcase = ['Candidate Creation', 'Data Entry'];
{ const _r = render; render = function () { const m = /^vendor\/(.+)$/.exec(pathRoute()); if (m) { ncVpRoute(m[1]); return; } return _r(); }; }
window.addEventListener('sq:route', () => { const m = /^vendor\/(.+)$/.exec(pathRoute()); if (m) ncVpRoute(m[1]); });

/* =====================================================================================================
   3 · METHOD CHOOSER
   ===================================================================================================== */
ACT.newCand = el => {
  if (!ncCanCreate()) { toast('Your role can’t create BGV cases', 'warn'); return; }
  const cu = el && el.dataset && el.dataset.cust ? el.dataset.cust : '', mail = el && el.dataset && el.dataset.mail ? el.dataset.mail : '';
  S.ncPick = { m: mail ? 'manual' : '', cust: cu, mail };
  modal('Candidate Creation', `<div class="nw-ch" role="radiogroup" aria-label="Case creation method">${ncChooserCards()}</div>
   <p class="nw-ch-note">${ic('info', 'sm')}All three methods create the case in the same Candidate List and follow the same review and approval workflow.</p>`,
    { size: 'lg', sub: 'Select your preferred method to initiate a background verification case.', foot: `<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="ncChooseGo" id="ncChGo" ${S.ncPick.m ? '' : 'disabled'}>Continue${ic('arrow-right', 'sm')}</button>` });
};
const ncChooserCards = () => Object.entries(NC_M).filter(([k]) => !NC_M[k].retired).map(([k, m], i) => `<button type="button" class="nw-chc ${S.ncPick && S.ncPick.m === k ? 'on' : ''}" role="radio" aria-checked="${S.ncPick && S.ncPick.m === k}" data-act="ncChoose" data-m="${k}">
   <span class="nw-chc-n">0${i + 1}</span><span class="nw-chc-ic">${ic(m.ic)}</span><span class="nw-chc-t"><b>${esc(m.l)}</b><small>${esc(m.d)}</small></span><span class="nw-chc-go">${ic('chevron-right', 'sm')}</span></button>`).join('');
ACT.ncChoose = (el, e) => {
  S.ncPick = { ...(S.ncPick || {}), m: el.dataset.m };
  $$('.nw-chc').forEach(b => { const on = b.dataset.m === el.dataset.m; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  const g = $('#ncChGo'); if (g) g.disabled = false;
  if (e && e.detail === 2) ACT.ncChooseGo();       // double-click continues
};
ACT.ncChooseGo = () => { const p = S.ncPick; if (!p || !p.m) return; closeAll(true); ncStart(p.m, { cust: p.cust, mail: p.mail }); if (S.route === 'newcase') render(); else go('newcase'); };
/* keyboard: arrows move between the cards */
document.addEventListener('keydown', e => {
  const b = e.target.closest && e.target.closest('.nw-chc'); if (!b) return;
  const L = $$('.nw-chc'), i = L.indexOf(b);
  if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); const n = L[(i + (/Down|Right/.test(e.key) ? 1 : L.length - 1)) % L.length]; n.focus(); n.click(); }
  if (e.key === 'Enter' && b.classList.contains('on')) { e.preventDefault(); ACT.ncChooseGo(); }
});

/* =====================================================================================================
   4 · WIZARD (#newcase)
   ===================================================================================================== */
const NC_STEPS = {
  manual: [['case', 'Case information', 'briefcase'], ['cand', 'Candidate information', 'user'], ['email', 'Email reference', 'mail'], ['docs', 'Document collection', 'upload'], ['review', 'Review & create', 'clipboard-check']],
  invite: [['case', 'Case information', 'briefcase'], ['cand', 'Candidate details', 'user'], ['form', 'Form configuration', 'layout-template'], ['mail', 'Email invitation', 'mail'], ['review', 'Review & send', 'clipboard-check']],
  vendor: [['case', 'Case information', 'briefcase'], ['cand', 'Candidate details', 'user'], ['vendor', 'Vendor assignment', 'truck'], ['access', 'Vendor access', 'lock'], ['review', 'Review & assign', 'clipboard-check']],
};
const NC_FOOT = { manual: ['Preview Case', 'Create BGV Case'], invite: ['Preview Invitation', 'Create & Send Invitation'], vendor: ['Preview Assignment', 'Create & Assign Vendor'] };
let NCW = null;
const NC_MEM = {};                 // document id → { url, file } for this browser session
const ncBlank = m => ({
  cust: '', cspoc: '', ispoc: '', pkg: '', tpls: [], priority: 'Normal', recv: ncYmd(new Date()), refNo: '', remarks: '',
  name: '', empId: '', email: '', mobile: '', dob: '', gender: '', desig: '', loc: '',
  mail: '', reqDocs: null, fcfg: { ...NC_PROFILE_DEF }, optDocs: [], validity: 7, exp: '', remOn: true, remEvery: 2, remMax: 3, remCh: ['Email', 'SMS'], cc: true, subj: NC_SUBJ, body: '',
  vid: '', vAssigned: ncYmd(new Date()), vDue: ncYmd(Date.now() + 5 * 864e5), vDocs: null, instr: '', internal: '', access: 'link', vNotify: true, vAckRem: true,
});
function ncStart(m, o = {}) {
  NCW = { m, i: 0, f: ncBlank(m), docs: [], e: {}, dirty: false, busy: false, draft: o.draft || '', dupOk: '', seen: { 0: true }, from: o.mail ? 'mail' : '' };
  if (o.cust) { const c = cstBy(o.cust); if (c && c.status === 'Active') ncSetCust(c.id); }
  if (o.mail) ncUseMail(o.mail, true);
  ncKeep();
}
const ncKeep = () => { if (!NCW) return; try { sessionStorage.setItem(NC_SKEY, JSON.stringify({ ...NCW, busy: false, docs: NCW.docs.map(d => ({ ...d })) })); } catch (_) { } };
function ncRestore() { const s = ncJ(sessionStorage, NC_SKEY, null); if (s && s.m && NC_STEPS[s.m]) { NCW = { ...s, e: {}, busy: false }; return true; } return false; }
const ncSteps = () => NC_STEPS[NCW.m];
const ncStepK = () => ncSteps()[NCW.i][0];
const ncCu = () => NCW && NCW.f.cust ? cstBy(NCW.f.cust) : null;
const ncNextId = () => 'BGV-' + ((cstStore().cseq || 2600) + 1);

/* client → SPOCs, package, checks */
function ncSetCust(id) {
  const c = cstBy(id), f = NCW.f; f.cust = id; f.cspoc = ''; f.ispoc = ''; f.pkg = ''; f.tpls = []; f.reqDocs = null; f.vDocs = null;
  if (!c) return;
  const p = c.contacts.find(x => x.primary) || c.contacts[0]; f.cspoc = p ? p.id : '';
  f.ispoc = c.ispoc || '';
  const { apk, rates } = cstNcOpts(c);
  if (apk.length === 1) { f.pkg = apk[0].id; f.tpls = [...apk[0].tpls]; } else if (!apk.length && rates.length) f.pkg = 'chk'; else if (!apk.length) f.pkg = 'custom';
}
const ncPkgOpts = c => { if (!c) return []; const { apk, rates } = cstNcOpts(c); return [...apk.map(p => ({ v: p.id, l: p.name, sub: `${ncPl(p.tpls.length, 'check form')} · ${cstAmt(p.amount)}` })), ...(rates.length ? [{ v: 'chk', l: 'Individual checks', sub: `${ncPl(rates.length, 'priced check')} · billed per check` }] : []), ...(!apk.length && !rates.length ? [{ v: 'custom', l: 'Custom selection', sub: 'Choose the check forms · billed as per agreement' }] : [])]; };
const ncPkgName = () => { const c = ncCu(), f = NCW.f; if (!c || !f.pkg) return ''; if (f.pkg === 'chk') return 'Individual checks'; if (f.pkg === 'custom') return 'Custom selection'; const p = c.packages.find(x => x.id === f.pkg); return p ? p.name : ''; };
const ncTplsNow = () => { const c = ncCu(), f = NCW.f; if (!c) return []; if (f.pkg && f.pkg !== 'chk' && f.pkg !== 'custom') { const p = c.packages.find(x => x.id === f.pkg); return p ? p.tpls : []; } return f.tpls; };
const ncReqNow = () => NCW.f.reqDocs || ncReqOfTpls(ncTplsNow());
const ncVDocsNow = () => NCW.f.vDocs || ncReqOfTpls(ncTplsNow());
const ncCheckChips = ids => ids.length ? `<div class="nw-cks">${cstIds(ids).map(id => { const m = ncTplCheck(id); return `<span class="nw-ck">${ic(CHECK_IC[m && m.cat] || 'circle-dot', 'sm')}${esc(cstTplName(id))}${m ? `<small>${esc(m.tat)} wd</small>` : ''}</span>`; }).join('')}</div>` : '<p class="nw-muted">No checks yet — choose a BGV package.</p>';

/* email → prefill */
function ncUseMail(id, init) {
  const m = EMAILS.find(x => x.id === id); if (!m) return; const f = NCW.f; f.mail = id;
  if (m.client && !f.cust) { const cu = cstByCode(m.client); if (cu && cu.status === 'Active') ncSetCust(cu.id); }
  const p = NC_MAILC[id]; if (p) { if (!f.name) f.name = p[0]; if (!f.email) f.email = p[1]; if (!f.mobile) f.mobile = p[2]; }
  f.recv = ncYmd(new Date()); f.refNo = f.refNo || `MAIL-${id}-${ncYmd(new Date()).replace(/-/g, '')}`;
  if (/urgent/i.test(m.subj)) f.priority = 'Urgent';
  NCW.auto = true; if (!init) NCW.dirty = true;
}
const ncMailAt = m => { const [h, mi] = String(m.time).split(':').map(Number), d = new Date(); d.setHours(h || 0, mi || 0, 0, 0); return d.toISOString(); };

/* ---------- validation ---------- */
const ncEmailOk = v => CST_RE.email.test(String(v || '').trim());
function ncCheckStep(k) {
  const f = NCW.f, e = {}, c = ncCu(), today = ncYmd(new Date());
  if (k === 'case') {
    if (!c) e.cust = 'Select the client';
    else if (c.status !== 'Active') e.cust = 'This client is inactive';
    if (c && !f.pkg) e.pkg = 'Select a BGV package';
    if (c && f.pkg && !ncTplsNow().length) e.tpls = 'Select at least one verification check';
    if (NCW.m === 'manual') { if (!f.recv) e.recv = 'Enter the date the request was received'; else if (f.recv > today) e.recv = 'The received date can’t be in the future'; }
    if (f.remarks.length > 500) e.remarks = 'Keep remarks under 500 characters';
  }
  if (k === 'cand') {
    if (!f.name.trim()) e.name = 'Enter the candidate’s full name'; else if (!/^[A-Za-z][A-Za-z .'-]{1,79}$/.test(f.name.trim())) e.name = 'Use letters, spaces, dots, hyphens or apostrophes only';
    if (!f.email.trim()) e.email = 'Enter the email address'; else if (!ncEmailOk(f.email)) e.email = 'Enter a valid email address';
    if (!f.mobile.trim()) e.mobile = 'Enter the mobile number'; else if (!cstPhoneOk(f.mobile)) e.mobile = 'Enter a valid 10-digit mobile number';
    if (f.dob) { const age = (Date.now() - new Date(f.dob)) / 31557600000; if (f.dob > today) e.dob = 'Date of birth can’t be in the future'; else if (age < 16) e.dob = 'The candidate must be at least 16 years old'; }
    if (f.empId && !/^[\w\-/ ]{1,30}$/.test(f.empId)) e.empId = 'Use letters, numbers, - or / (30 characters max)';
  }
  if (k === 'docs') { NCW.docs.forEach(d => { if (!d.cat) e['doc_' + d.id] = 'Choose a category'; }); }
  if (k === 'form') {
    if (!ncTplsNow().length) e.tpls = 'Select at least one form template';
    const v = +f.validity; if (!(v >= 1 && v <= 30)) e.validity = 'Link validity must be between 1 and 30 days';
    if (f.remOn) { if (!(+f.remEvery >= 1 && +f.remEvery <= 7)) e.remEvery = 'Send reminders every 1 to 7 days'; if (!(+f.remMax >= 1 && +f.remMax <= 10)) e.remMax = 'Allow 1 to 10 reminders'; if (+f.remEvery >= +f.validity) e.remEvery = 'The interval must be shorter than the link validity'; }
  }
  if (k === 'mail') { ncMailBody(); if (!f.subj.trim()) e.subj = 'Add a subject'; if (!emText(f.body || '').trim()) e.body = 'Write the invitation message'; if (!String(f.body).includes(NC_PH)) e.body = 'Keep the secure link in the message'; }
  if (k === 'vendor') {
    if (!f.vid) e.vid = 'Select a vendor from the Vendor Master';
    if (!f.vAssigned) e.vAssigned = 'Enter the assigned date';
    if (!f.vDue) e.vDue = 'Enter the submission due date'; else if (f.vDue < f.vAssigned) e.vDue = 'The due date must be on or after the assigned date'; else if (f.vDue < today) e.vDue = 'The due date can’t be in the past';
    if (!ncVDocsNow().length) e.vDocs = 'Select at least one required document';
    if (f.instr.length > 1000) e.instr = 'Keep instructions under 1,000 characters';
  }
  return e;
}
const ncAllErrors = () => { for (let i = 0; i < ncSteps().length; i++) { const e = ncCheckStep(ncSteps()[i][0]); if (Object.keys(e).length) return { i, e }; } return null; };

/* ---------- duplicate detection ---------- */
function ncDupes() {
  const f = NCW.f, em = f.email.trim().toLowerCase(), mob = String(f.mobile).replace(/\D/g, '').slice(-10), nm = f.name.trim().toLowerCase(), dob = f.dob ? fmtD(new Date(f.dob)) : '';
  return CANDS.map(c => {
    const why = [];
    if (em && String(c.email).toLowerCase() === em) why.push('same email');
    if (mob.length === 10 && String(c.mobile).replace(/\D/g, '').slice(-10) === mob) why.push('same mobile');
    if (nm && c.name.toLowerCase() === nm && (dob ? c.dob === dob : (clientBy(c.client) || {}).code === (ncCu() || {}).code)) why.push(dob ? 'same name & date of birth' : 'same name, same client');
    return why.length ? { c, why } : null;
  }).filter(Boolean).slice(0, 5);
}
const ncSig = () => `${NCW.f.email}|${NCW.f.mobile}|${NCW.f.name}|${NCW.f.dob}`;
function ncDupGate(then) {
  const d = ncDupes(); if (!d.length || NCW.dupOk === ncSig()) { then(); return; }
  modal('Possible duplicate case', `<div class="callout warn u-mb-3">${ic('copy')}<div>We found ${ncPl(d.length, 'existing case')} that may be the same candidate. Check before creating a new one.</div></div>
   <div class="nw-dups">${d.map(({ c, why }) => `<div class="nw-dup">${av(c.name)}<div class="grow"><b>${esc(c.name)}</b><small>${c.id} · ${esc((clientBy(c.client) || {}).name || c.client)} · ${chip(c.status)}</small><span class="nw-dup-w">${why.map(w => `<em>${esc(w)}</em>`).join('')}</span></div><button class="btn sm" data-act="ncDupView" data-id="${c.id}">${ic('external-link', 'sm')}View</button></div>`).join('')}</div>
   ${field('Reason to continue', ta({ id: 'ncDupWhy', ph: 'e.g. Re-verification requested by the client' }), { req: true, hint: 'Recorded in the case audit trail' })}`,
    { sub: 'Duplicate check · email, mobile, name and date of birth', foot: `<button class="btn" data-act="closeAll">Go back</button><button class="btn primary" data-act="ncDupGo">Not a duplicate · continue</button>` });
  S.ncDupThen = then;
}
ACT.ncDupGo = () => { const w = ($('#ncDupWhy') || {}).value || ''; if (w.trim().length < 5) { cstErr($('#ncDupWhy'), 'Give a reason (at least 5 characters)'); $('#ncDupWhy').focus(); return; } NCW.dupOk = ncSig(); NCW.dupWhy = w.trim(); const t = S.ncDupThen; S.ncDupThen = null; closeAll(true); t && t(); };
ACT.ncDupView = el => { if (NCW) { ncDraftSave(); ncEnd(); } closeAll(true); S.cand = el.dataset.id; S.tab.case = 'overview'; go('candidate'); toast('Your new case was saved as a draft — resume it from the Candidate List', 'info'); };

/* ---------- field builders ---------- */
const ncErrOf = k => NCW.e[k] ? `<span class="err" role="alert">${esc(NCW.e[k])}</span>` : '';
const ncF = (k, label, inner, o = {}) => `<div class="field ${o.full ? 'full' : ''} ${NCW.e[k] ? 'bad' : ''}" data-ncfield="${k}"><label for="ncf_${k}">${label}${o.req ? ' <span class="req">*</span>' : ''}${o.auto ? `<span class="nw-auto" title="Filled automatically">${ic('sparkles', 'sm')}Auto</span>` : ''}</label>${inner}${o.hint ? `<span class="hint">${o.hint}</span>` : ''}${ncErrOf(k)}</div>`;
const ncIn = (k, o = {}) => `<input class="input" id="ncf_${k}" data-ncf="${k}" type="${o.t || 'text'}" value="${esc(NCW.f[k] ?? '')}" placeholder="${esc(o.ph || '')}" ${o.ro ? 'readonly tabindex="-1"' : ''} ${o.attr || ''} ${NCW.e[k] ? 'aria-invalid="true"' : ''} autocomplete="off">`;
const ncRo = (v, ph = '—') => `<div class="input nw-ro" aria-readonly="true">${v ? esc(v) : `<span class="faint">${esc(ph)}</span>`}</div>`;
const ncSelF = (k, opts, o = {}) => sel(opts, { id: 'ncf_' + k, v: String(NCW.f[k] ?? ''), ph: o.ph, attr: `data-ncf="${k}" ${o.r ? 'data-ncr="1"' : ''}` });
const ncTa = (k, o = {}) => `<textarea class="textarea" id="ncf_${k}" data-ncf="${k}" rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}" maxlength="${o.max || 1000}">${esc(NCW.f[k] || '')}</textarea>`;
const ncPickB = (k, label, act) => `<button type="button" class="cst-select" id="ncf_${k}" data-act="${act}" aria-haspopup="listbox" aria-expanded="false">${label}${ic('chevron-down', 'sm')}</button>`;
const ncSec = (t, s, body, o = {}) => `<section class="nw-sec"><div class="nw-sec-h"><div><h3>${t}</h3>${s ? `<p>${s}</p>` : ''}</div>${o.act || ''}</div>${body}</section>`;

/* ---------- steps ---------- */
function ncStepCase() {
  const f = NCW.f, c = ncCu(), contacts = c ? c.contacts : [], isp = f.ispoc ? cstUserBy(f.ispoc) : null, pk = ncPkgOpts(c), pkName = ncPkgName(), sp = contacts.find(x => x.id === f.cspoc);
  const pkgEditable = f.pkg === 'chk' || f.pkg === 'custom';
  return `${NCW.from === 'mail' && NCW.auto ? `<div class="callout info u-mb-3">${ic('sparkles')}<div>Details were filled in from the selected email. Review and edit them before creating the case.</div></div>` : ''}
  ${ncSec('Case information', 'The client, package and checks for this case.', `<div class="form-grid">
    ${ncF('caseId', 'Case ID', ncRo(ncNextId()), { auto: 1, hint: 'Generated automatically when the case is created' })}
    ${ncF('cust', 'Client name', ncPickB('cust', c ? `<span class="cst-sel-c">${cstLogo(c)}<span><b>${esc(c.name)}</b><small>${esc(c.code)}</small></span></span>` : '<span class="faint">Search and select a client</span>', 'ncPickCust'), { req: true })}
    ${ncF('cspoc', 'Client SPOC', c ? sel(contacts.map(x => [x.id, `${x.name}${x.designation ? ' · ' + x.designation : ''}`]), { id: 'ncf_cspoc', v: f.cspoc, attr: 'data-ncf="cspoc"' }) : ncRo('', 'Select a client first'), { auto: !!c, hint: sp ? `${esc(sp.email || '')}${sp.phone ? ' · ' + esc(sp.phone) : ''}` : '' })}
    ${ncF('ispoc', 'Internal SPOC', c ? sel(cstInternalUsers().map(u => [u.id, `${u.name} · ${u.role}`]), { id: 'ncf_ispoc', v: f.ispoc, ph: 'Not assigned', attr: 'data-ncf="ispoc"' }) : ncRo('', 'Select a client first'), { auto: !!isp, hint: isp ? 'From the Client Master' : '' })}
    ${ncF('pkg', 'BGV package', c ? (pk.length ? ncPickB('pkg', pkName ? `<span><b>${esc(pkName)}</b></span>` : '<span class="faint">Select a package</span>', 'ncPickPkg') : ncRo('', 'This client has no active packages or rates')) : ncRo('', 'Select a client first'), { req: true, hint: c && !pk.length ? 'Add packages in Client Master → Pricing' : 'Loaded from the client’s configured packages' })}
    ${ncF('priority', 'Priority', `<div class="nw-seg" role="radiogroup" aria-label="Priority">${['Normal', 'High', 'Urgent'].map(p => `<label class="nw-seg-o ${f.priority === p ? 'on' : ''} ${p.toLowerCase()}"><input type="radio" name="ncpri" data-ncf="priority" data-ncr="1" value="${p}" ${f.priority === p ? 'checked' : ''}>${ic(p === 'Normal' ? 'clock' : p === 'High' ? 'flag' : 'zap', 'sm')}${p}</label>`).join('')}</div>`)}
    ${ncF('tpls', 'Required verification checks', `${ncCheckChips(ncTplsNow())}${c && pkgEditable ? `<button type="button" class="cst-add u-mt-2" data-act="ncPickTpls" aria-haspopup="listbox">${ic('plus', 'sm')}${ncTplsNow().length ? 'Add or change checks' : 'Select checks'}</button>` : c && f.pkg ? `<span class="hint">${ic('lock', 'sm')} Set by the package · TAT applied as per the TAT Master</span>` : ''}`, { full: true, req: true })}
    ${NCW.m === 'manual' ? `${ncF('recv', 'Received date', ncIn('recv', { t: 'date', attr: `max="${ncYmd(new Date())}"` }), { req: true })}${ncF('refNo', 'Reference number', ncIn('refNo', { ph: 'Client reference / email ref.' }))}` : ''}
    ${ncF('remarks', 'Remarks', ncTa('remarks', { ph: 'Internal notes about this case', max: 500 }), { full: true, hint: 'Internal only — never shown to the candidate or vendor' })}
   </div>`)}`;
}
function ncStepCand() {
  const full = NCW.m === 'manual';
  return ncSec(full ? 'Candidate information' : 'Candidate basic information', full ? 'As received from the client.' : `${NCW.m === 'invite' ? 'The invitation is sent to this email and mobile.' : 'Shared with the vendor to contact the candidate.'}`, `<div class="form-grid">
    ${ncF('name', 'Candidate name', ncIn('name', { ph: 'Full name as per ID' }), { req: true })}
    ${ncF('empId', 'Employee ID / Reference ID', ncIn('empId', { ph: 'Optional' }))}
    ${ncF('email', 'Email address', ncIn('email', { t: 'email', ph: 'name@example.com' }), { req: true })}
    ${ncF('mobile', 'Mobile number', ncIn('mobile', { t: 'tel', ph: '+91 98xxx xxxxx', attr: 'inputmode="tel"' }), { req: true })}
    ${full ? `${ncF('dob', 'Date of birth', ncIn('dob', { t: 'date', attr: `max="${ncYmd(new Date())}"` }))}
    ${ncF('gender', 'Gender', ncSelF('gender', ['Female', 'Male', 'Non-binary', 'Prefer not to say'], { ph: 'Select' }))}
    ${ncF('desig', 'Designation', ncIn('desig', { ph: 'e.g. Senior Analyst' }))}
    ${ncF('loc', 'Location', ncIn('loc', { ph: 'e.g. Chennai' }))}` : ''}
   </div>
   <p class="nw-note">${ic('shield-check', 'sm')}We check the email, mobile number, name and date of birth against existing cases before the case is created.</p>`);
}
function ncStepEmail() {
  const f = NCW.f, q = (NCW.mq || '').toLowerCase(), cu = ncCu(), m = EMAILS.find(x => x.id === f.mail);
  const L = EMAILS.filter(e => !q || `${e.subj} ${e.from} ${e.snippet}`.toLowerCase().includes(q)).sort((a, b) => ((cu && b.client === cu.code) - (cu && a.client === cu.code)));
  const imported = NCW.docs.filter(d => d.src === 'email').length;
  return `${ncSec('Email reference', 'Link the client email this case came from. Optional, but recommended for the audit trail.', `
   <div class="nw-mail">
    <div class="nw-mail-l"><label class="nw-srch">${ic('search', 'sm')}<input type="search" placeholder="Search mailbox" value="${esc(NCW.mq || '')}" data-ncmq="1" aria-label="Search mailbox"></label>
     <div class="nw-mail-list" role="radiogroup" aria-label="Mailbox emails">${L.length ? L.map(e => `<button type="button" role="radio" aria-checked="${e.id === f.mail}" class="nw-mi ${e.id === f.mail ? 'on' : ''}" data-act="ncMailPick" data-id="${e.id}"><span class="mb-av ${e.client ? '' : 'unk'}">${e.client || '?'}</span><span class="nw-mi-t"><b>${esc(e.subj)}</b><small>${esc(e.from)} · ${e.time}</small></span>${cu && e.client === cu.code ? `<em class="nw-mi-m">Client match</em>` : ''}</button>`).join('') : `<div class="nw-empty">${ic('search-x')}<b>No emails found</b><span>Try another search.</span></div>`}</div></div>
    <div class="nw-mail-r">${m ? `<div class="nw-ref">
      <dl class="nw-kv">${[['Email subject', esc(m.subj)], ['Sender email', esc(m.from)], ['Received', ncDT(ncMailAt(m))], ['Attachments', ncPl((NC_MAILATT[m.id] || []).length, 'file')]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <p class="nw-snip">“${esc(m.snippet)}”</p>
      <div class="row tight wrap"><button type="button" class="btn sm" data-act="ncMailView" data-id="${m.id}">${ic('mail-open', 'sm')}View original email</button><button type="button" class="btn sm ${imported ? '' : 'primary'}" data-act="ncMailImport" data-id="${m.id}">${ic('paperclip', 'sm')}${imported ? `Imported ${imported} · import again` : 'Import email attachments'}</button><button type="button" class="btn sm ghost" data-act="ncMailClear">${ic('x', 'sm')}Unlink</button></div>
     </div>` : `<div class="nw-empty">${ic('mail')}<b>No email linked</b><span>Select an email on the left, or continue without one.</span></div>`}</div>
   </div>`)}`;
}
function ncDocRows(docs, ctx, o = {}) {
  if (!docs.length) return `<div class="nw-empty sm">${ic('file-text')}<b>No documents yet</b><span>${o.none || 'Upload files or import them from the email.'}</span></div>`;
  const cats = ncUniq([...(o.req || []), ...NC_DOC_CATS]);
  return `<div class="nw-docs" role="list">${docs.map(d => { const img = /^image/.test(d.type) || /\.(jpe?g|png)$/i.test(d.name), err = ctx === 'wiz' ? NCW.e['doc_' + d.id] : '';
    return `<div class="nw-doc ${err ? 'bad' : ''}" role="listitem"><span class="nw-ft ${img ? 'img' : /\.docx?$/i.test(d.name) ? 'doc' : 'pdf'}">${ic(img ? 'image' : 'file-text', 'sm')}</span>
     <span class="nw-doc-n"><b title="${esc(d.name)}">${esc(d.name)}</b><small>${ncKb(d.size)} · ${d.src === 'email' ? 'From email' : d.src === 'vendor' ? 'From vendor' : d.src === 'candidate' ? 'From candidate' : 'Uploaded'} · ${ncDay(d.at)}</small></span>
     ${o.ro ? `<span class="nw-doc-c">${esc(d.cat || '—')}</span>` : `<select class="select sm nw-doc-c" data-ncdoccat="${ctx}" data-id="${d.id}" aria-label="Document category for ${esc(d.name)}"><option value="">Category…</option>${cats.map(x => `<option ${x === d.cat ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`}
     ${tchip(d.st === 'Rejected' ? 'Rejected' : 'Received', d.st === 'Rejected' ? 'bad' : 'ok')}
     <span class="nw-doc-a"><button type="button" class="btn xs ghost icon" data-act="ncDocView" data-ctx="${ctx}" data-id="${d.id}" title="Preview" aria-label="Preview ${esc(d.name)}">${ic('eye', 'sm')}</button>${o.ro ? '' : `<button type="button" class="btn xs ghost icon" data-act="ncDocRep" data-ctx="${ctx}" data-id="${d.id}" title="Replace" aria-label="Replace ${esc(d.name)}">${ic('refresh-cw', 'sm')}</button><button type="button" class="btn xs ghost icon" data-act="ncDocDel" data-ctx="${ctx}" data-id="${d.id}" title="Remove" aria-label="Remove ${esc(d.name)}">${ic('trash-2', 'sm')}</button>`}</span>
     ${err ? `<span class="err">${esc(err)}</span>` : ''}</div>`; }).join('')}</div>`;
}
const ncDrop = (ctx, l = 'Drag and drop files here') => `<label class="nw-drop" data-ncdrop="${ctx}"><input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" data-ncup="${ctx}" class="sr-only"><span class="nw-drop-ic">${ic('cloud-upload')}</span><b>${l}</b><span>or <u>browse</u> · PDF, JPG, PNG, DOC · up to 10 MB each</span></label>`;
function ncChecklist(req, has) {
  const got = req.filter(has).length;
  return `<div class="nw-cl"><div class="nw-cl-h"><b>Missing document checklist</b><span>${got} of ${req.length} received</span></div>${ivBar(req.length ? Math.round(got / req.length * 100) : 100, 'sm')}
   <ul>${req.length ? req.map(x => `<li class="${has(x) ? 'ok' : ''}">${ic(has(x) ? 'circle-check' : 'circle-dashed' in ICONS ? 'circle-dashed' : 'circle', 'sm')}<span>${esc(x)}</span>${has(x) ? tchip('Document Received', 'ok') : tchip('Document Pending', 'warn')}</li>`).join('') : '<li class="ok">No documents required by these checks</li>'}</ul></div>`;
}
function ncStepDocs() {
  const req = ncReqNow();
  return `${ncSec('Document collection', 'Upload the documents received with the request. Pending documents can be collected after the case is created.', `
   <div class="nw-docgrid"><div>${ncDrop('wiz')}${ncDocRows(NCW.docs, 'wiz', { req })}</div><aside>${ncChecklist(req, x => NCW.docs.some(d => d.cat === x))}</aside></div>`)}`;
}
function ncStepForm() {
  const f = NCW.f, ids = ncTplsNow(), req = ncReqNow(), exp = new Date(Date.now() + (+f.validity || 7) * 864e5);
  let secs = '';
  try { secs = cstIds(ids).map(id => { const t = cstTpl(id); const S2 = t ? (ivData(t).body.sections || []) : []; return `<div class="nw-tpl"><span class="nw-tpl-ic">${ic(CHECK_IC[(ncTplCheck(id) || {}).cat] || 'layout-template', 'sm')}</span><div class="grow"><b>${esc(cstTplName(id))}</b><small>${t ? `${esc(t.code)} · v${esc(cstTplVer(t))} · ${ncPl(S2.length, 'section')}` : 'Template not found'}</small>${S2.length ? `<span class="nw-tpl-s">${S2.slice(0, 5).map(s => `<em>${esc(s.title)}</em>`).join('')}${S2.length > 5 ? `<em>+${S2.length - 5}</em>` : ''}</span>` : ''}</div></div>`; }).join(''); } catch (_) { secs = ''; }
  return `${ncSec('Form template', 'Fields load automatically from the form templates of the selected BGV package.', `${secs || '<p class="nw-muted">No templates — choose a package on step 1.</p>'}${(f.pkg === 'chk' || f.pkg === 'custom') ? `<button type="button" class="cst-add u-mt-2" data-act="ncPickTpls">${ic('plus', 'sm')}Add or change form templates</button>` : ''}${ncErrOf('tpls')}`)}
  ${ncSec('Required documents', 'Mandatory documents block submission; optional ones can be skipped by the candidate.', `<div class="nw-req">${req.length ? req.map(x => { const opt = f.optDocs.includes(x); return `<div class="nw-req-r"><span>${ic('file-text', 'sm')}${esc(x)}</span><div class="nw-mini-seg" role="radiogroup" aria-label="${esc(x)}">${['Mandatory', 'Optional'].map(l => `<button type="button" class="${(l === 'Optional') === opt ? 'on' : ''}" data-act="ncDocOpt" data-k="${esc(x)}" data-v="${l}">${l}</button>`).join('')}</div></div>`; }).join('') : '<p class="nw-muted">These checks need no documents.</p>'}</div>`)}
  ${ncSec('Mandatory and optional fields', 'Candidate profile fields shown on the form.', `<div class="nw-req">${NC_PROFILE.map(([k, l]) => `<div class="nw-req-r"><span>${esc(l)}</span><div class="nw-mini-seg" role="radiogroup" aria-label="${esc(l)}">${[['req', 'Mandatory'], ['opt', 'Optional'], ['off', 'Hidden']].map(([v, t]) => `<button type="button" class="${f.fcfg[k] === v ? 'on' : ''}" data-act="ncFcfg" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div></div>`).join('')}</div>`)}
  ${ncSec('Link validity & reminders', 'The secure link is generated when the case is created and stops working after it expires.', `<div class="form-grid">
    ${ncF('validity', 'Link validity (days)', ncIn('validity', { t: 'number', attr: 'min="1" max="30" data-ncr="side"' }), { req: true, hint: 'Default 7 days' })}
    ${ncF('exp', 'Expiry date and time', ncRo(ncDT(exp.toISOString())), { auto: 1, hint: 'Counted from when the invitation is sent' })}
    ${ncF('remOn', 'Automatic reminders', `<label class="switch"><input type="checkbox" data-ncf="remOn" data-ncr="1" ${f.remOn ? 'checked' : ''}><i></i><span>${f.remOn ? 'On' : 'Off'}</span></label>`)}
    ${f.remOn ? `${ncF('remEvery', 'Remind every (days)', ncIn('remEvery', { t: 'number', attr: 'min="1" max="7"' }))}${ncF('remMax', 'Maximum reminders', ncIn('remMax', { t: 'number', attr: 'min="1" max="10"' }))}
    ${ncF('remCh', 'Channels', `<div class="row tight wrap">${['Email', 'SMS', 'WhatsApp'].map(ch => `<label class="nw-cbx"><input type="checkbox" data-ncch="${ch}" ${f.remCh.includes(ch) ? 'checked' : ''}>${ch}</label>`).join('')}</div>`)}` : ''}
   </div>`)}`;
}
function ncMailVals() {
  const c = ncCu(), f = NCW.f, exp = new Date(Date.now() + (+f.validity || 7) * 864e5).toISOString();
  return emResolve({ id: ncNextId(), name: f.name || 'Candidate', client: c ? c.code : '', checks: [] }, { invite: { url: NC_PH, days: +f.validity || 7, expires: exp } });
}
function ncMailBody() { if (!NCW.f.body || !NCW.bodyEdited) { const t = emTpl('tpl_invite') || emTpls().find(x => x.key === 'invite'); NCW.f.body = t ? emRender(t.body, ncMailVals(), 'final') : `<p>Dear ${esc(NCW.f.name)},</p><p>Please complete your background verification: <a href="${NC_PH}">${NC_PH}</a></p>`; } return NCW.f.body; }
function ncStepMail() {
  const f = NCW.f, c = ncCu(), sp = c ? c.contacts.find(x => x.id === f.cspoc) : null;
  return `${ncSec('Email invitation', 'Uses the Candidate Invitation template from Email Templates. You can edit it for this candidate.', `
   <div class="nw-em">
    <div class="nw-em-r"><span>From</span><b>${esc(EM_FROM.name)} &lt;${esc(EM_FROM.email)}&gt;</b></div>
    <div class="nw-em-r"><span>To</span><b>${esc(f.email || '—')}</b></div>
    <div class="nw-em-r"><span>Cc</span><label class="nw-cbx"><input type="checkbox" data-ncf="cc" ${f.cc ? 'checked' : ''} ${sp && sp.email ? '' : 'disabled'}>${sp && sp.email ? `Client SPOC · ${esc(sp.email)}` : 'No client SPOC email'}</label></div>
    ${ncF('subj', 'Subject', ncIn('subj'), { req: true, full: true })}
    <div class="field ${NCW.e.body ? 'bad' : ''}" data-ncfield="body"><label>Message <span class="req">*</span></label><div class="nw-em-body" contenteditable="true" id="ncMailEd" data-ncbody="1" role="textbox" aria-multiline="true" aria-label="Invitation message">${ncMailBody()}</div>${ncErrOf('body')}<span class="hint">${ic('link-2', 'sm')} A unique secure link replaces <b>[secure-link-generated-on-creation]</b> when the case is created.</span></div>
    <div class="row tight"><button type="button" class="btn sm ghost" data-act="ncMailReset">${ic('rotate-ccw', 'sm')}Reset to template</button></div>
   </div>`)}`;
}
function ncStepVendor() {
  const f = NCW.f, v = f.vid ? ncVendor(f.vid) : null, docs = ncVDocsNow(), all = ncUniq([...ncReqOfTpls(ncTplsNow()), ...NC_DOC_CATS.filter(x => x !== 'Other')]);
  return `${ncSec('Vendor assignment', 'Vendor details come from the Vendor Master.', `<div class="form-grid">
    ${ncF('vid', 'Vendor name', ncPickB('vid', v ? `<span class="cst-sel-c"><span class="nw-vlogo">${ic('truck', 'sm')}</span><span><b>${esc(v.name)}</b><small>${esc(v.type)}</small></span></span>` : '<span class="faint">Search the Vendor Master</span>', 'ncPickVendor'), { req: true, full: true })}
    ${ncF('vcode', 'Vendor code', ncRo(v && v.code, 'Auto-filled'), { auto: !!v })}${ncF('vspoc', 'Vendor SPOC', ncRo(v && v.spoc, 'Auto-filled'), { auto: !!v })}
    ${ncF('vemail', 'Vendor email', ncRo(v && v.email, 'Auto-filled'), { auto: !!v })}${ncF('vphone', 'Vendor contact number', ncRo(v && v.phone, 'Auto-filled'), { auto: !!v })}
    ${ncF('vAssigned', 'Assigned date', ncIn('vAssigned', { t: 'date' }), { req: true })}${ncF('vDue', 'Submission due date', ncIn('vDue', { t: 'date', attr: `min="${ncYmd(new Date())}"` }), { req: true, hint: v ? `Average turnaround for this vendor: ${v.tat} days` : '' })}
    ${ncF('vDocs', 'Required documents', `<div class="nw-chkl">${all.map(x => `<label class="nw-cbx ${docs.includes(x) ? 'on' : ''}"><input type="checkbox" data-ncvdoc="${esc(x)}" ${docs.includes(x) ? 'checked' : ''}>${esc(x)}</label>`).join('')}</div>`, { full: true, req: true })}
    ${ncF('instr', 'Assignment instructions', ncTa('instr', { ph: 'Shared with the vendor, e.g. visit timing, documents to self-attest', max: 1000 }), { full: true, hint: 'Visible to the vendor' })}
    ${ncF('internal', `${ic('lock', 'sm')} Internal remarks`, ncTa('internal', { ph: 'Never shown to the vendor', max: 500 }), { full: true, hint: 'Internal only — hidden from the vendor portal' })}
   </div>`)}`;
}
function ncStepAccess() {
  const f = NCW.f;
  return `${ncSec('Vendor access', 'How the vendor opens this case.', `<div class="nw-opts" role="radiogroup">
    <label class="nw-opt ${f.access === 'link' ? 'on' : ''}"><input type="radio" name="ncacc" data-ncf="access" data-ncr="1" value="link" ${f.access === 'link' ? 'checked' : ''}><span class="nw-opt-ic">${ic('link-2')}</span><span><b>Secure case-specific link</b><small>A unique link that opens only this case. It stops working if the case is reassigned or cancelled.</small></span></label>
    <label class="nw-opt dis"><input type="radio" name="ncacc" disabled><span class="nw-opt-ic">${ic('globe')}</span><span><b>Existing Vendor Portal</b><small>Not available — no vendor portal is configured for this environment.</small></span></label>
   </div>
   <div class="nw-two u-mt-14px"><div class="nw-can"><h4>${ic('circle-check', 'sm')}The vendor can</h4><ul>${['View the assigned candidate’s details', 'Acknowledge the assignment', 'Enter candidate information', 'Collect and upload supporting documents', 'Record candidate consent', 'Save as draft and submit', 'Respond to correction requests'].map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div class="nw-cant"><h4>${ic('eye-off', 'sm')}The vendor never sees</h4><ul>${['Internal remarks and notes', 'Client commercials and package pricing', 'Other vendors’ cases', 'Cases not assigned to them'].map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>`)}
  ${ncSec('Notifications', NC_SIM, `<div class="col u-gap-10px">${sw('Notify the vendor SPOC by email when the case is created', f.vNotify, 'ncvNotify')}${sw('Remind the vendor if not acknowledged within 24 hours', f.vAckRem, 'ncvAck')}</div>`)}`;
}
function ncSummaryHTML(o = {}) {
  const f = NCW.f, c = ncCu(), sp = c ? c.contacts.find(x => x.id === f.cspoc) : null, isp = f.ispoc ? cstUserBy(f.ispoc) : null, v = f.vid ? ncVendor(f.vid) : null, m = EMAILS.find(x => x.id === f.mail);
  const blk = (t, i, rows) => `<div class="nw-rv"><div class="nw-rv-h"><h4>${t}</h4>${o.edit ? `<button type="button" class="btn xs ghost" data-act="ncGoStep" data-i="${i}">${ic('pencil', 'sm')}Edit</button>` : ''}</div><dl class="nw-kv">${rows.filter(Boolean).map(([k, val]) => `<div><dt>${k}</dt><dd>${val || '<span class="faint">—</span>'}</dd></div>`).join('')}</dl></div>`;
  const ix = k => ncSteps().findIndex(s => s[0] === k);
  let out = blk('Case information', ix('case'), [['Case ID', `<span class="mono">${ncNextId()}</span> <small class="faint">(on creation)</small>`], ['Entry method', ncMTag(NCW.m)], ['Client', c ? esc(c.name) : ''], ['Client SPOC', sp ? esc(sp.name) : ''], ['Internal SPOC', isp ? esc(isp.name) : ''], ['BGV package', esc(ncPkgName())], ['Checks', ncTplsNow().length ? cstIds(ncTplsNow()).map(id => esc(cstTplName(id))).join(', ') : ''], ['Priority', esc(f.priority)], NCW.m === 'manual' ? ['Received date', f.recv ? ncDay(f.recv) : ''] : null, NCW.m === 'manual' ? ['Reference number', esc(f.refNo)] : null, ['Remarks', esc(f.remarks)]]);
  out += blk('Candidate', ix('cand'), [['Name', esc(f.name)], ['Employee / Ref ID', esc(f.empId)], ['Email', esc(f.email)], ['Mobile', esc(f.mobile)], ...(NCW.m === 'manual' ? [['Date of birth', f.dob ? ncDay(f.dob) : ''], ['Gender', esc(f.gender)], ['Designation', esc(f.desig)], ['Location', esc(f.loc)]] : [])]);
  if (NCW.m === 'manual') { const req = ncReqNow(), got = req.filter(x => NCW.docs.some(d => d.cat === x)); out += blk('Email & documents', ix('email'), [['Email', m ? `${esc(m.subj)}<br><small class="faint">${esc(m.from)}</small>` : 'Not linked'], ['Documents', `${ncPl(NCW.docs.length, 'file')} · ${got.length} of ${req.length} required received`], ['Pending', req.filter(x => !got.includes(x)).map(esc).join(', ') || 'None']]); }
  if (NCW.m === 'invite') out += blk('Form & invitation', ix('form'), [['Form templates', ncPl(ncTplsNow().length, 'template')], ['Required documents', ncReqNow().map(x => esc(x) + (f.optDocs.includes(x) ? ' <small class="faint">(optional)</small>' : '')).join(', ')], ['Link validity', `${+f.validity} days · expires ${ncDT(new Date(Date.now() + (+f.validity || 7) * 864e5).toISOString())}`], ['Reminders', f.remOn ? `Every ${f.remEvery} days · max ${f.remMax} · ${f.remCh.join(', ') || 'no channel'}` : 'Off'], ['Email subject', esc(f.subj)]]);
  if (NCW.m === 'vendor') out += blk('Vendor assignment', ix('vendor'), [['Vendor', v ? `${esc(v.name)} <small class="faint">${esc(v.code)}</small>` : ''], ['Vendor SPOC', v ? `${esc(v.spoc)} · ${esc(v.email)}` : ''], ['Assigned', f.vAssigned ? ncDay(f.vAssigned) : ''], ['Due', f.vDue ? ncDay(f.vDue) : ''], ['Required documents', ncVDocsNow().map(esc).join(', ')], ['Instructions', esc(f.instr)], ['Internal remarks', f.internal ? `${ic('lock', 'sm')} ${esc(f.internal)}` : ''], ['Access', 'Secure case-specific link']]);
  return out;
}
function ncStepReview() {
  const d = ncDupes(), errs = ncAllErrors();
  const what = { manual: ['Case ID is generated and the case joins the Candidate List', 'Status: Document Upload (or Internal Review when every required document is in)', 'Email reference and documents are attached to the case', 'Internal review, then approval moves it to Batches & DE Allocation'],
    invite: ['Case ID and a unique, expiring secure link are generated', 'The invitation email is queued to the candidate (simulated)', 'Reminders follow the schedule you set until the form is submitted', 'After submission: internal review → approval → Batches & DE Allocation'],
    vendor: ['Case ID and a case-specific vendor link are generated', 'The vendor SPOC is notified (simulated)', 'Status tracks: Assigned → Acknowledged → In Progress → Submitted', 'After submission: internal review → approval → Batches & DE Allocation'] }[NCW.m];
  return `${errs ? `<div class="callout warn u-mb-3">${ic('triangle-alert')}<div><b>Some details need attention.</b> Fix step ${errs.i + 1} — ${esc(ncSteps()[errs.i][1])}. <a href="#" data-act="ncGoStep" data-i="${errs.i}">Go to step</a></div></div>` : ''}
   ${d.length ? `<div class="callout ${NCW.dupOk === ncSig() ? 'info' : 'warn'} u-mb-3">${ic('copy')}<div>${NCW.dupOk === ncSig() ? `Possible duplicate reviewed — reason recorded: “${esc(NCW.dupWhy || '')}”` : `${ncPl(d.length, 'possible duplicate')} found (${esc(d[0].c.name)}, ${d[0].c.id}). You’ll be asked to confirm before the case is created.`}</div></div>` : `<div class="callout ok u-mb-3">${ic('shield-check')}<div>No duplicate cases found for this email, mobile number or name.</div></div>`}
   <div class="nw-rvg">${ncSummaryHTML({ edit: true })}</div>
   ${ncSec('What happens next', '', `<ol class="nw-next">${what.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`)}`;
}
const NC_BODY = { case: ncStepCase, cand: ncStepCand, email: ncStepEmail, docs: ncStepDocs, form: ncStepForm, mail: ncStepMail, vendor: ncStepVendor, access: ncStepAccess, review: ncStepReview };

/* live summary panel */
function ncSide() {
  const f = NCW.f, c = ncCu(), v = f.vid ? ncVendor(f.vid) : null, st = ncSteps();
  const done = st.map((s, i) => s[0] === 'review' ? !ncAllErrors() : !Object.keys(ncCheckStep(s[0])).length);
  const left = done.filter(x => !x).length;
  return `<div class="nc-card"><div class="nc-card-h"><small>Case summary</small>${left ? `<span class="nc-todo">${left} to go</span>` : `<span class="nc-ready">${ic('check', 'sm')}Ready</span>`}</div>
   <div class="nw-sid"><span class="mono">${ncNextId()}</span>${ncMTag(NCW.m)}</div>
   <div class="nc-cust">${c ? `${cstLogo(c)}<span><b>${esc(c.name)}</b><small>${esc(ncPkgName() || 'No package yet')}</small></span>` : `<span class="nc-ph">${ic('building-2', 'sm')}</span><span><b class="faint">No client yet</b><small>Step 1</small></span>`}</div>
   <dl class="nc-kv"><div><dt>${ic('user', 'sm')}Candidate</dt><dd>${f.name ? esc(f.name) : '—'}</dd></div><div><dt>${ic('list-checks', 'sm')}Checks</dt><dd>${ncTplsNow().length || '—'}</dd></div><div><dt>${ic('flag', 'sm')}Priority</dt><dd class="${f.priority !== 'Normal' ? 'urg' : ''}">${esc(f.priority)}</dd></div>
    ${NCW.m === 'manual' ? `<div><dt>${ic('paperclip', 'sm')}Documents</dt><dd>${NCW.docs.length}</dd></div>` : NCW.m === 'invite' ? `<div><dt>${ic('timer', 'sm')}Link valid</dt><dd>${+f.validity || 7} days</dd></div>` : `<div><dt>${ic('truck', 'sm')}Vendor</dt><dd title="${esc(v ? v.name : '')}">${v ? esc(v.name) : '—'}</dd></div>`}</dl>
   <ul class="nc-check">${st.map((s, i) => `<li class="${done[i] ? 'ok' : ''} ${i === NCW.i ? 'cur' : ''}">${ic(done[i] ? 'circle-check' : 'circle', 'sm')}${esc(s[1])}</li>`).join('')}</ul>
   <p class="nw-sim">${ic('info', 'sm')}${NC_SIM}</p></div>`;
}

VIEWS.newcase = () => {
  if (!ncCanCreate()) return `${head('Candidate Creation', '')}${empty('You can’t create candidates', 'Your role doesn’t have permission to create candidates.', 'lock', btn('Back to Data Entry', { act: 'go', data: 'data-r="checkforms"' }))}`;
  if (!NCW && !ncRestore()) { S.ncPick = { m: '', cust: (S.ncPick && S.ncPick.cust) || '' }; const pc = S.ncPick.cust && cstBy(S.ncPick.cust); return `<div class="fx-head"><span class="ph-ic" aria-hidden="true">${ic('user-plus')}</span><div class="ph-tx"><span class="ph-eb">Data Entry</span><h1>Candidate Creation</h1><p>Choose how to create the candidate${pc ? ` for <b>${esc(pc.name)}</b>` : ''}. The checks come from the client’s setup in Client Master.</p></div></div>
    <div class="card nw-inline"><div class="nw-ch" role="radiogroup" aria-label="Case creation method">${ncChooserCards()}</div><div class="nw-inline-f"><button class="btn" data-act="go" data-r="checkforms">Cancel</button><button class="btn primary" data-act="ncChooseGo" id="ncChGo" disabled>Continue${ic('arrow-right', 'sm')}</button></div></div>`; }
  const st = ncSteps(), [foot1, foot2] = NC_FOOT[NCW.m], last = NCW.i === st.length - 1;
  AFTER.push(ncBindStep);
  return `<div class="ncw">
   <div class="fx-head"><span class="ph-ic" aria-hidden="true">${ic(NC_M[NCW.m].ic)}</span><div class="ph-tx"><span class="ph-eb">Data Entry · Candidate Creation</span><h1>${esc(NC_M[NCW.m].l)}</h1><p>${esc(NC_M[NCW.m].d)} <button class="nw-link" data-act="ncChangeM">Change method</button></p></div>
    <div class="row nowr">${NCW.draft ? `<span class="nw-saved">${ic('circle-check', 'sm')}Draft saved</span>` : ''}</div></div>
   <nav class="ncw-steps" aria-label="Progress"><ol>${st.map(([k, l, i2], i) => { const cls = i < NCW.i ? 'done' : i === NCW.i ? 'cur' : NCW.seen[i] ? 'seen' : ''; return `<li class="${cls}"><button type="button" data-act="ncGoStep" data-i="${i}" ${i === NCW.i ? 'aria-current="step"' : ''} ${i > NCW.i && !NCW.seen[i] ? 'disabled' : ''}><i>${i < NCW.i ? ic('check', 'sm') : i + 1}</i><span><small>Step ${i + 1}</small>${esc(l)}</span></button></li>`; }).join('')}</ol>
    <div class="ncw-prog" aria-hidden="true"><b style="width:${Math.round(NCW.i / (st.length - 1) * 100)}%"></b></div></nav>
   <div class="ncw-grid"><section class="ncw-main card" id="ncwMain" aria-labelledby="ncwH"><h2 class="sr-only" id="ncwH">${esc(st[NCW.i][1])}</h2>${NC_BODY[ncStepK()]()}</section><aside class="ncw-side" id="ncwSide">${ncSide()}</aside></div>
   <div class="ncw-foot"><div class="ncw-foot-in">
    <span class="ncw-sim">${ic('info', 'sm')}<span>Prototype: delivery and links are simulated</span></span>
    <div class="ncw-acts"><button class="btn ghost" data-act="ncCancel">Cancel</button><button class="btn" data-act="ncDraft">${ic('file-text', 'sm')}<span>Save as Draft</span></button><button class="btn" data-act="ncPreview">${ic('eye', 'sm')}<span>${foot1}</span></button>
     <span class="ncw-sep"></span>${NCW.i ? `<button class="btn" data-act="ncBack">${ic('arrow-left', 'sm')}<span>Back</span></button>` : ''}${last ? `<button class="btn primary" data-act="ncCreate" id="ncCreateBtn" ${NCW.busy ? 'aria-busy="true" disabled' : ''}>${ic(NCW.m === 'invite' ? 'send' : NCW.m === 'vendor' ? 'truck' : 'check', 'sm')}${foot2}</button>` : `<button class="btn primary" data-act="ncNext">Continue${ic('arrow-right', 'sm')}</button>`}</div>
   </div></div>
  </div>`;
};
const ncPaint = (focus) => { if (S.route !== 'newcase') return; const y = scrollY; $('#main').innerHTML = VIEWS.newcase(); afterRender(); scrollTo(0, focus ? Math.min(y, ($('.ncw-steps') || {}).offsetTop || 0) : y); if (focus) { const t = $('#ncwMain [aria-invalid=true], #ncwMain .field.bad input, #ncwMain .field.bad select, #ncwMain .field.bad button, #ncwMain .field.bad textarea, #ncwMain .nw-doc.bad select'); if (t) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'center' }); } } };
const ncPaintSide = () => { const s = $('#ncwSide'); if (s) s.innerHTML = ncSide(); };
function ncBindStep() {
  const ed = $('#ncMailEd'); if (ed) ed.addEventListener('input', () => { NCW.f.body = emClean(ed.innerHTML); NCW.bodyEdited = true; NCW.dirty = true; if (NCW.e.body) { delete NCW.e.body; const fl = ed.closest('.field'); fl.classList.remove('bad'); fl.querySelector('.err')?.remove(); } ncKeep(); });
}

/* field input → state */
function ncSetF(k, v, t) {
  if (!NCW) return; const f = NCW.f;
  if (k === 'remOn' || k === 'cc') v = !!t.checked;
  if (['validity', 'remEvery', 'remMax'].includes(k)) v = v === '' ? '' : +v;
  f[k] = v; NCW.dirty = true;
  if (NCW.e[k]) { delete NCW.e[k]; const fl = t.closest('.field'); if (fl) { fl.classList.remove('bad'); fl.querySelector('.err')?.remove(); } t.removeAttribute('aria-invalid'); }
  if (k === 'validity') { const x = $('[data-ncfield="exp"] .nw-ro'); if (x) x.textContent = ncDT(new Date(Date.now() + (+v || 7) * 864e5).toISOString()); }
  ncKeep();
  if (t.dataset.ncr === '1') ncPaint(); else ncPaintSide();
}
document.addEventListener('input', e => { const t = e.target; if (!t.dataset) return; if (t.dataset.ncf && t.type !== 'radio' && t.type !== 'checkbox' && t.tagName !== 'SELECT') ncSetF(t.dataset.ncf, t.value, t); if (t.dataset.ncmq) { NCW.mq = t.value; const p = t.selectionStart; ncPaint(); const n = $('[data-ncmq]'); if (n) { n.focus(); n.setSelectionRange(p, p); } } });
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset) return;
  if (t.dataset.ncf && (t.type === 'radio' || t.type === 'checkbox' || t.tagName === 'SELECT' || t.type === 'date')) ncSetF(t.dataset.ncf, t.value, t);
  if (t.dataset.ncch) { const L = new Set(NCW.f.remCh); t.checked ? L.add(t.dataset.ncch) : L.delete(t.dataset.ncch); NCW.f.remCh = [...L]; NCW.dirty = true; ncKeep(); }
  if (t.dataset.ncvdoc) { const L = new Set(ncVDocsNow()); t.checked ? L.add(t.dataset.ncvdoc) : L.delete(t.dataset.ncvdoc); NCW.f.vDocs = [...L]; NCW.dirty = true; t.closest('.nw-cbx').classList.toggle('on', t.checked); if (NCW.e.vDocs && L.size) { delete NCW.e.vDocs; ncPaint(); } else { ncKeep(); ncPaintSide(); } }
  if (t.id === 'ncvNotify') { NCW.f.vNotify = t.checked; ncKeep(); } if (t.id === 'ncvAck') { NCW.f.vAckRem = t.checked; ncKeep(); }
  if (t.dataset.ncdoccat) ncDocCat(t.dataset.ncdoccat, t.dataset.id, t.value);
  if (t.dataset.ncup) { ncTakeFiles([...t.files], t.dataset.ncup, t.dataset.ncrep || ''); t.value = ''; }
});

/* pickers */
ACT.ncPickCust = el => cstPick(el, { title: 'Client', ph: 'Search clients…', items: cstAll().filter(c => c.status === 'Active').map(c => ({ v: c.id, l: c.name, sub: `${c.code} · ${cstBillSub(c)}` })), sel: NCW.f.cust, emptyText: 'No active clients in the Client Master',
  onChange: v => { if (v === NCW.f.cust) return; ncSetCust(v); delete NCW.e.cust; delete NCW.e.pkg; NCW.dirty = true; ncKeep(); ncPaint(); $('#ncf_cust')?.focus(); } });
ACT.ncPickPkg = el => cstPick(el, { title: 'BGV package', ph: 'Search packages…', items: ncPkgOpts(ncCu()), sel: NCW.f.pkg, emptyText: 'No packages for this client',
  onChange: v => { const c = ncCu(), p = c.packages.find(x => x.id === v); NCW.f.pkg = v; NCW.f.tpls = p ? [...p.tpls] : []; NCW.f.reqDocs = null; NCW.f.vDocs = null; delete NCW.e.pkg; delete NCW.e.tpls; NCW.dirty = true; ncKeep(); ncPaint(); $('#ncf_pkg')?.focus(); } });
ACT.ncPickTpls = el => { const c = ncCu(); if (!c) return; const items = NCW.f.pkg === 'chk' ? cstNcOpts(c).rates.map(r => ({ v: r.tpl, l: cstTplName(r.tpl), sub: cstAmt(r.amount) })) : cstTplItems(c.code);
  cstPick(el, { title: 'Verification checks', ph: 'Search checks…', multi: true, items, sel: new Set(NCW.f.tpls), emptyText: 'No active check forms', onChange: v => { NCW.f.tpls = [...new Set(v)]; NCW.f.reqDocs = null; NCW.f.vDocs = null; delete NCW.e.tpls; NCW.dirty = true; ncKeep(); ncPaint(); } }); };
ACT.ncPickVendor = el => cstPick(el, { title: 'Vendor', ph: 'Search vendors…', items: ncVendors().map(v => ({ v: v.id, l: v.name, sub: `${v.code} · ${v.type}` })), sel: NCW.f.vid, emptyText: 'No vendors in the Vendor Master',
  onChange: v => { NCW.f.vid = v; delete NCW.e.vid; NCW.dirty = true; ncKeep(); ncPaint(); $('#ncf_vid')?.focus(); } });
ACT.ncDocOpt = el => { const L = new Set(NCW.f.optDocs); el.dataset.v === 'Optional' ? L.add(el.dataset.k) : L.delete(el.dataset.k); NCW.f.optDocs = [...L]; NCW.dirty = true; ncKeep(); ncPaint(); };
ACT.ncFcfg = el => { NCW.f.fcfg = { ...NCW.f.fcfg, [el.dataset.k]: el.dataset.v }; NCW.dirty = true; ncKeep(); ncPaint(); };
ACT.ncMailPick = el => { ncUseMail(el.dataset.id); ncKeep(); ncPaint(); toast('Email linked · available details filled in for review', 'info'); };
ACT.ncMailClear = () => { NCW.f.mail = ''; NCW.dirty = true; ncKeep(); ncPaint(); };
ACT.ncMailView = el => { const m = EMAILS.find(x => x.id === el.dataset.id); if (!m) return; const att = NC_MAILATT[m.id] || [];
  modal(esc(m.subj), `<div class="nw-orig"><div class="mb-from"><span class="mb-av lg ${m.client ? '' : 'unk'}">${m.client || '?'}</span><div class="grow"><b>${esc(mbSender(m))}</b><span>${esc(m.from)} → bgv.desk@voltechhr.in</span></div><time>${ncDT(ncMailAt(m))}</time></div><p class="mb-body">${esc(m.snippet)}</p><p class="mb-body">Regards,<br>${esc(mbSender(m))}</p>
   <h4 class="nw-h4">Attachments (${att.length})</h4><div class="nw-attl">${att.map(n => `<span class="nw-att">${ic(/\.(jpe?g|png)$/i.test(n) ? 'image' : /xlsx$/.test(n) ? 'file-spreadsheet' : 'file-text', 'sm')}${esc(n)}</span>`).join('')}</div></div>`, { size: 'lg', sub: 'Original email · read only', foot: '<button class="btn" data-act="closeAll">Close</button>' }); };
ACT.ncMailImport = el => {
  const id = el.dataset.id, att = (NC_MAILATT[id] || []).filter(n => !/\.xlsx$/i.test(n)), req = ncReqNow(); let n = 0;
  att.forEach((nm, i) => { if (NCW.docs.some(d => d.name === nm && d.src === 'email')) return; NCW.docs.push({ id: 'd' + Math.random().toString(36).slice(2, 9), name: nm, size: 140000 + i * 52211, type: /\.(jpe?g|png)$/i.test(nm) ? 'image/jpeg' : 'application/pdf', cat: ncGuessCat(nm, req), st: 'Received', at: ncNowIso(), by: emWho(), src: 'email' }); n++; });
  NCW.dirty = true; ncKeep(); ncPaint(); toast(n ? `${ncPl(n, 'attachment')} imported · check each category on the Documents step` : 'These attachments are already imported', n ? 'ok' : 'info');
};
ACT.ncMailReset = () => { NCW.f.body = ''; NCW.bodyEdited = false; NCW.f.subj = NC_SUBJ; delete NCW.e.body; NCW.dirty = true; ncKeep(); ncPaint(); toast('Message reset to the Candidate Invitation template', 'info'); };

/* step navigation */
function ncGoTo(i) { NCW.i = Math.max(0, Math.min(i, ncSteps().length - 1)); NCW.seen[NCW.i] = true; NCW.e = {}; ncKeep(); ncPaint(); const t = $('.ncw-steps'); if (t && t.getBoundingClientRect().top < 0) t.scrollIntoView({ block: 'start' }); }
ACT.ncGoStep = (el, e) => { if (e) e.preventDefault(); const i = +el.dataset.i; if (i > NCW.i) { for (let k = NCW.i; k < i; k++) { const er = ncCheckStep(ncSteps()[k][0]); if (Object.keys(er).length) { NCW.i = k; NCW.e = er; ncPaint(true); toast('Please complete the highlighted fields', 'warn'); return; } } } if (S.route !== 'newcase') { closeAll(true); go('newcase'); } else closeAll(true); ncGoTo(i); };
ACT.ncNext = () => {
  const k = ncStepK(), e = ncCheckStep(k);
  if (Object.keys(e).length) { NCW.e = e; ncPaint(true); toast('Please complete the highlighted fields', 'warn'); return; }
  if (k === 'cand') { ncDupGate(() => ncGoTo(NCW.i + 1)); return; }
  ncGoTo(NCW.i + 1);
};
ACT.ncBack = () => ncGoTo(NCW.i - 1);
ACT.ncChangeM = () => { const was = NCW; cstConfirm('Change the method?', 'The client and candidate details you entered are kept. Method-specific details (email, documents, form or vendor settings) are cleared.', 'Change method', () => { S.ncPick = { m: '' }; modal('Candidate Creation', `<div class="nw-ch" role="radiogroup">${ncChooserCards()}</div>`, { size: 'lg', sub: 'Select your preferred method to initiate a background verification case.', foot: `<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="ncChangeGo" id="ncChGo" disabled>Continue${ic('arrow-right', 'sm')}</button>` }); S.ncKeepF = was; }, { danger: false, icon: 'shuffle' }); };
ACT.ncChangeGo = () => { const p = S.ncPick, was = S.ncKeepF; if (!p || !p.m || !was) return; closeAll(true); const keep = ['cust', 'cspoc', 'ispoc', 'pkg', 'tpls', 'priority', 'remarks', 'name', 'empId', 'email', 'mobile', 'dob', 'gender', 'desig', 'loc', 'refNo', 'recv']; ncStart(p.m, {}); keep.forEach(k => { NCW.f[k] = was.f[k]; }); NCW.draft = was.draft; NCW.dirty = true; ncKeep(); ncPaint(); toast(`Switched to ${NC_M[p.m].l}`, 'info'); };

/* cancel · draft · preview */
ACT.ncCancel = () => { if (!NCW.dirty) { ncEnd(); go('checkforms'); return; } cstConfirm('Discard this case?', 'You have unsaved changes. Save a draft to finish later, or discard them.', 'Discard changes', () => { ncEnd(); go('checkforms'); toast('Candidate discarded', 'info'); }); setTimeout(() => { const f = $('.modal .m-f'); if (f && !f.querySelector('[data-act=ncDraftLeave]')) f.insertAdjacentHTML('afterbegin', '<button class="btn" data-act="ncDraftLeave" style="margin-right:auto">Save draft & leave</button>'); }, 0); };
ACT.ncDraftLeave = () => { closeAll(true); ncDraftSave(); ncEnd(); go('checkforms'); };
const ncEnd = () => { NCW = null; try { sessionStorage.removeItem(NC_SKEY); } catch (_) { } };
const ncDrafts = () => ncJ(SQ_STORE, NC_DKEY, []);
function ncDraftSave() {
  const L = ncDrafts(), id = NCW.draft || 'DR-' + Date.now().toString(36).toUpperCase(), c = ncCu();
  const d = { id, m: NCW.m, i: NCW.i, f: NCW.f, docs: NCW.docs.map(x => ({ ...x, mem: false })), at: ncNowIso(), by: emWho(), label: `${NCW.f.name || 'Unnamed candidate'} · ${c ? c.name : 'No client'}` };
  const out = [d, ...L.filter(x => x.id !== id)].slice(0, 30);
  try { SQ_STORE.setItem(NC_DKEY, JSON.stringify(out)); } catch (_) { toast('Could not save — browser storage is full', 'bad'); return false; }
  NCW.draft = id; NCW.dirty = false; ncKeep(); return true;
}
ACT.ncDraft = () => { if (ncDraftSave()) { ncPaint(); toast(`Draft saved · resume it from the Candidate List${NCW.docs.some(d => !NC_MEM[d.id]) ? '' : ''}`); } };
ACT.ncResume = el => { const d = ncDrafts().find(x => x.id === el.dataset.id); if (!d) { toast('This draft no longer exists', 'warn'); return; } closeAll(true); NCW = { m: d.m, i: d.i, f: { ...ncBlank(d.m), ...d.f }, docs: d.docs || [], e: {}, dirty: false, busy: false, draft: d.id, dupOk: '', seen: Object.fromEntries(Array.from({ length: d.i + 1 }, (_, i) => [i, true])) }; ncKeep(); go('newcase'); };
ACT.ncDraftDel = el => cstConfirm('Delete draft?', 'This draft will be removed from this browser.', 'Delete draft', () => { SQ_STORE.setItem(NC_DKEY, JSON.stringify(ncDrafts().filter(x => x.id !== el.dataset.id))); if (NCW && NCW.draft === el.dataset.id) NCW.draft = ''; rerender(); toast('Draft deleted'); });
ACT.ncDrafts = el => { const L = ncDrafts(); menu(el, [{ h: `Saved drafts (${L.length})` }, ...L.map(d => ({ l: `${esc(d.label)}<small class="nw-mmeta">${NC_M[d.m].s} · ${ncDT(d.at)}</small>`, ic: NC_M[d.m].ic, act: 'ncResume', data: `data-id="${d.id}"` })), '-', ...L.map(d => ({ l: `Delete “${esc(d.label)}”`, ic: 'trash-2', act: 'ncDraftDel', danger: true, data: `data-id="${d.id}"` }))]); };
ACT.ncPreview = () => {
  const f = NCW.f, c = ncCu(), v = f.vid ? ncVendor(f.vid) : null;
  const extra = NCW.m === 'invite' ? `<h4 class="nw-h4">Email preview</h4><div class="nw-mailpv"><div class="nw-mailpv-h"><span>To: <b>${esc(f.email || '—')}</b></span><span>Subject: <b>${esc(f.subj)}</b></span></div><div class="nw-mailpv-b">${emClean(ncMailBody())}</div></div><p class="nw-note">${ic('info', 'sm')}${NC_SIM}</p>`
    : NCW.m === 'vendor' ? `<h4 class="nw-h4">What the vendor sees</h4><div class="nw-vpv"><b>${esc(f.name || 'Candidate')}</b> · ${esc(c ? c.name : '—')}<br><small>Due ${f.vDue ? ncDay(f.vDue) : '—'} · ${ncPl(ncVDocsNow().length, 'document')} to collect</small><p>${esc(f.instr || 'No instructions')}</p><span class="nw-vpv-l">${ic('eye-off', 'sm')}Internal remarks, pricing and other cases are hidden</span></div>` : '';
  modal(`Preview · ${NC_FOOT[NCW.m][0].replace('Preview ', '')}`, `<div class="nw-rvg one">${ncSummaryHTML()}</div>${extra}`, { size: 'lg', sub: `${NC_M[NCW.m].l} · nothing is saved or sent from this preview`, foot: `<button class="btn" data-act="closeAll">Close</button>${NCW.i === ncSteps().length - 1 ? `<button class="btn primary" data-act="ncCreate">${NC_FOOT[NCW.m][1]}</button>` : `<button class="btn primary" data-act="ncGoStep" data-i="${ncSteps().length - 1}">Go to review</button>`}` });
};

/* ---------- create (one click → one case: repeated clicks are ignored) ---------- */
ACT.ncCreate = () => {
  if (!NCW || NCW.busy) return;
  if (!ncCanCreate()) { toast('Your role can’t create BGV cases', 'bad'); return; }
  const bad = ncAllErrors(); if (bad) { closeAll(true); NCW.i = bad.i; NCW.e = bad.e; NCW.seen[bad.i] = true; ncPaint(true); toast(`Fix step ${bad.i + 1} · ${ncSteps()[bad.i][1]}`, 'warn'); return; }
  closeAll(true);
  ncDupGate(() => {
    if (NCW.busy) return; NCW.busy = true; const b = $('#ncCreateBtn'); if (b) { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
    const sig = ncSig() + '|' + NCW.f.cust;
    if (S.ncLastSig === sig && Date.now() - (S.ncLastAt || 0) < 15000) { NCW.busy = false; toast('This case was just created — not created again', 'warn'); return; }
    setTimeout(() => { try { ncDoCreate(); S.ncLastSig = sig; S.ncLastAt = Date.now(); } catch (e) { console.error(e); NCW && (NCW.busy = false); const b2 = $('#ncCreateBtn'); if (b2) { b2.disabled = false; b2.removeAttribute('aria-busy'); } toast('Couldn’t create the case — please try again', 'bad'); } }, 450);
  });
};
function ncDoCreate() {
  const f = NCW.f, cu = ncCu(), m = NCW.m, { apk } = cstNcOpts(cu), p = apk.find(x => x.id === f.pkg) || null, chk = f.pkg === 'chk';
  const ids = ncTplsNow(), live = ids.map(cstTpl).filter(t => t && t.status === 'Active');
  if (live.length !== ids.length) throw new Error('inactive template');
  const at = ncNowIso(), by = emWho(), rep = cu.report ? cstTpl(cu.report) : null;
  const k = { id: cstNextCase(), cand: f.name.trim(), mobile: f.mobile.trim(), email: f.email.trim(), dob: f.dob, ref: f.empId.trim(), priority: f.priority === 'Normal' ? 'Normal' : 'Urgent (Manager override)', at, by, status: 'Not Started',
    bill: p ? 'package' : chk ? 'check' : 'manual', pkgId: p ? p.id : null, pkgName: p ? p.name : '', amount: p ? p.amount : chk ? String(cstNcTotal(cu, live.map(t => t.id))) : '',
    tpls: live.map(t => ({ id: t.id, name: t.name, code: t.code, v: cstTplVer(t), ...(chk ? { amount: cstRateOf(cu, t.id)?.amount || '', svc: cstSvcOf(cstRateOf(cu, t.id) || { tpl: t.id })?.code || '' } : p ? { svc: cstPkSvc(p.svcs, t.id)?.code || '' } : {}) })),
    report: rep ? { id: rep.id, name: rep.name, v: cstTplVer(rep) } : null, method: m };
  cu.cases.unshift(k); cstLog(cu, 'BGV case created', `${k.id} · ${k.cand} · ${NC_M[m].l}`); cstSave();
  const sp = cu.contacts.find(x => x.id === f.cspoc), isp = f.ispoc ? cstUserBy(f.ispoc) : null;
  const r = { id: k.id, method: m, at, by, docs: [], log: [], remarks: [], corr: [], upd: at, priority: f.priority, cspoc: sp ? { name: sp.name, email: sp.email, phone: sp.phone } : null, ispoc: isp ? isp.name : '', refNo: f.refNo, recv: f.recv, empId: f.empId, cand: { gender: f.gender, desig: f.desig, loc: f.loc, dob: f.dob }, dupWhy: NCW.dupOk ? NCW.dupWhy : '' };
  if (f.remarks.trim()) r.remarks.push({ id: 'rm' + Date.now(), at, by, text: f.remarks.trim() });
  let c;
  if (m === 'invite') { c = ivCreate(cu, k); r.form = { tpls: ids, reqDocs: ncReqNow(), opt: f.optDocs, fields: f.fcfg, validity: +f.validity, rem: { on: f.remOn, every: +f.remEvery, max: +f.remMax, ch: f.remCh }, subj: f.subj }; }
  else c = ivAddCase(cu, k);
  ncLog(r, 'BGV case created', `${NC_M[m].l} · ${ncPkgName()}`, '', 'user-plus', by);
  if (r.dupWhy) ncLog(r, 'Duplicate check overridden', r.dupWhy, 'warn', 'copy', by);
  if (m === 'manual') {
    const em = EMAILS.find(x => x.id === f.mail);
    if (em) { r.email = { id: em.id, subj: em.subj, from: em.from, at: ncMailAt(em) }; ncLog(r, 'Email reference linked', `${em.subj} · ${em.from}`, '', 'mail', by); }
    r.reqDocs = ncReqNow(); r.docs = NCW.docs.map(d => ({ ...d, by }));
    if (r.docs.length) ncLog(r, 'Documents uploaded', ncPl(r.docs.length, 'document'), 'ok', 'upload', by);
    r.st = r.reqDocs.every(x => ncHas(r, x)) ? 'Internal Review' : 'Document Upload';
    ncLog(r, `Status: ${r.st}`, r.st === 'Internal Review' ? 'All required documents received' : `${r.reqDocs.filter(x => !ncHas(r, x)).length} document(s) pending`, r.st === 'Internal Review' ? 'ok' : 'warn', 'tag', 'System');
  }
  if (m === 'vendor') {
    const v = ncVendor(f.vid);
    r.vendor = { id: v.id, name: v.name, code: v.code, spoc: v.spoc, email: v.email, phone: v.phone, assigned: new Date(f.vAssigned + 'T09:00').toISOString(), due: new Date(f.vDue + 'T18:00').toISOString(), docs: ncVDocsNow(), instr: f.instr.trim(), internal: f.internal.trim(), tok: ncTok('VND'), st: 'Assigned', ack: '', subAt: '', data: {}, consent: null, hist: [], ackRem: f.vAckRem, old: [] };
    r.vendor.hist.unshift({ a: 'Assigned to vendor', d: `${v.name} · due ${ncDay(r.vendor.due)}`, at, by });
    ncLog(r, 'Assigned to vendor', `${v.name} · due ${ncDay(r.vendor.due)}`, '', 'truck', by);
    if (f.vNotify) { r.vendor.hist.unshift({ a: 'Notification queued (simulated)', d: `To ${v.spoc} <${v.email}>`, at, by: 'System' }); ncLog(r, 'Vendor notification queued', `${v.email} · simulated, not delivered`, 'info', 'mail', 'System'); }
  }
  ncStore().cases[c.id] = r; ncSave(); ncApply(c);
  if (m === 'invite') {
    const exp = new Date(Date.now() + r.form.validity * 864e5).toISOString(); ivSet(c, { exp }, null);
    const v = ivGet(c), url = ivUrl(v), html = emClean(ncMailBody()).split(NC_PH).join(url);
    const rec = { id: emUid('em'), candId: c.id, candName: c.name, tplId: 'tpl_invite', tplName: 'Candidate Invitation', from: `${EM_FROM.name} <${EM_FROM.email}>`, sender: by, to: [c.email], cc: f.cc && sp && sp.email ? [sp.email] : [], subject: f.subj.trim(), html, text: emText(html), attachments: [], at: ncNowIso(), status: 'Simulated', messageId: 'sim-' + Date.now(), invite: { url, expires: exp, days: r.form.validity } };
    emLogAdd(rec); ivSent(c.id, rec);
    ncEdit(c, x => { ncLog(x, 'Secure link generated', `${v.tok} · expires ${ncDT(exp)}`, '', 'link-2', 'System'); ncLog(x, 'Invitation queued (simulated)', `${c.email} · ${NC_SIM}`, 'info', 'send', by); });
  }
  try { ntFire('new', { c, client: 'New verification request.', quiet: true }); } catch (_) { }
  ncAudit('case.create', `${c.id} · ${c.name} · ${NC_M[m].l}`);
  if (NCW.draft) SQ_STORE.setItem(NC_DKEY, JSON.stringify(ncDrafts().filter(x => x.id !== NCW.draft)));
  NCW.dirty = false; ncEnd();
  S.cand = c.id; S.clSel = c.id; S.cfClient = c.client; S.cfBatch = ''; S.tab.cform = null; S.ncPick = { m: '' }; go('checkforms');
  toast(m === 'invite' ? `${c.id} created · invitation queued for ${esc(c.email)} <small>(simulated — not delivered)</small>` : m === 'vendor' ? `${c.id} created · assigned to ${esc(r.vendor.name)} <small>(notification simulated)</small>` : `${c.id} created · ${r.st === 'Internal Review' ? 'ready for internal review' : 'documents pending'}`);
}

/* ---------- documents (wizard, case file, vendor portal) ---------- */
const NC_GUESS = [[/pan|aadha?ar|passport|voter|licen[cs]e|dl_|id_|_id/i, 'Identity proof'], [/address|utility|bill|rent|electric/i, 'Address proof'], [/degree|convocation|diploma|certificate/i, 'Degree certificate'], [/mark/i, 'Marksheet'], [/reliev|experience|exit/i, 'Relieving letter'], [/payslip|salary|form16/i, 'Payslips'], [/offer|appointment/i, 'Offer letter'], [/resume|cv/i, 'Resume'], [/consent|authori[sz]ation/i, 'Consent form'], [/photo/i, 'Passport photo']];
function ncGuessCat(name, req = []) {
  const n = name.toLowerCase().replace(/[_\-.]/g, ' ');
  const hit = req.find(r => r.toLowerCase().split(/\W+/).filter(w => w.length > 3).some(w => n.includes(w.replace(/s$/, '')))); if (hit) return hit;
  const g = NC_GUESS.find(([re]) => re.test(name)); if (!g) return '';
  return req.find(r => r.toLowerCase().includes(g[1].split(' ')[0].toLowerCase())) || g[1];
}
function ncCtx(ctx) {   // → { list, req, save, by, src }
  if (ctx === 'wiz') return { list: NCW.docs, req: ncReqNow(), save: () => { NCW.dirty = true; ncKeep(); ncPaint(); }, src: 'upload' };
  if (ctx === 'vp') { const c = VP.c; return { list: ncRec(c).docs, req: ncRec(c).vendor.docs, save: null, src: 'vendor', c }; }
  const c = CANDS.find(x => x.id === ctx); return { list: ncRec(c).docs, req: ncReq(c, ncRec(c)), save: null, src: 'upload', c };
}
function ncTakeFiles(files, ctx, repId) {
  const ok = files.filter(fl => { const why = !NC_FILE_OK.test(fl.name) ? 'isn’t a PDF, JPG, PNG or DOC file' : fl.size > NC_FILE_MAX ? 'is larger than 10 MB' : !fl.size ? 'is empty' : ''; if (why) toast(`${esc(fl.name)} ${why}`, 'bad'); return !why; });
  if (!ok.length) return;
  const X = ncCtx(ctx), by = ctx === 'vp' ? (VP.c ? ncRec(VP.c).vendor.spoc : 'Vendor') : emWho();
  const make = fl => { const id = 'd' + Math.random().toString(36).slice(2, 9); NC_MEM[id] = { url: URL.createObjectURL(fl), file: fl }; return { id, name: fl.name, size: fl.size, type: fl.type, cat: ctx === 'vp' && VP.cat ? VP.cat : ncGuessCat(fl.name, X.req), st: 'Received', at: ncNowIso(), by, src: X.src }; };
  if (X.c) {
    const c = X.c; let n = 0;
    ncEdit(c, r => { if (repId) { const i = r.docs.findIndex(d => d.id === repId); if (i >= 0) { const old = r.docs[i]; r.docs[i] = { ...make(ok[0]), cat: old.cat }; ncLog(r, 'Document replaced', `${old.name} → ${ok[0].name}`, 'info', 'refresh-cw', by); n = 1; } } else { ok.forEach(fl => { r.docs.push(make(fl)); n++; }); ncLog(r, 'Documents uploaded', `${ncPl(n, 'document')}${ctx === 'vp' ? ' by the vendor' : ''}`, 'ok', 'upload', by); }
      if (r.method === 'manual' && ['Document Upload', 'Email Received', 'Details Review', 'Candidate Entry'].includes(r.st) && ncReq(c, r).every(x => ncHas(r, x))) { r.st = 'Internal Review'; ncLog(r, 'Status: Internal Review', 'All required documents received', 'ok', 'tag', 'System'); }
      if (r.method === 'vendor' && ctx === 'vp' && ['Acknowledged', 'Assigned'].includes(r.vendor.st)) r.vendor.st = 'In Progress'; });
    if (ctx === 'vp') ncVpPaint(); else rerender();
    toast(repId ? 'Document replaced' : `${ncPl(n, 'document')} uploaded`); return;
  }
  if (repId) { const i = X.list.findIndex(d => d.id === repId); if (i >= 0) { const old = X.list[i]; if (NC_MEM[old.id]) URL.revokeObjectURL(NC_MEM[old.id].url); X.list[i] = { ...make(ok[0]), cat: old.cat }; } }
  else ok.forEach(fl => X.list.push(make(fl)));
  X.save(); toast(repId ? 'Document replaced' : `${ncPl(ok.length, 'document')} added${ok.some(f2 => !ncGuessCat(f2.name, X.req)) ? ' · choose a category for each' : ''}`);
}
function ncDocCat(ctx, id, v) {
  const X = ncCtx(ctx);
  if (X.c) { ncEdit(X.c, r => { const d = r.docs.find(x => x.id === id); if (d) { d.cat = v; ncLog(r, 'Document category changed', `${d.name} → ${v || 'none'}`, '', 'tag'); } if (r.method === 'manual' && r.st === 'Document Upload' && ncReq(X.c, r).every(x => ncHas(r, x))) { r.st = 'Internal Review'; ncLog(r, 'Status: Internal Review', 'All required documents received', 'ok', 'tag', 'System'); } }); ctx === 'vp' ? ncVpPaint() : rerender(); return; }
  const d = X.list.find(x => x.id === id); if (d) d.cat = v; delete NCW.e['doc_' + id]; X.save();
}
ACT.ncDocRep = el => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.pdf,.jpg,.jpeg,.png,.doc,.docx'; inp.addEventListener('change', () => { if (inp.files[0]) ncTakeFiles([inp.files[0]], el.dataset.ctx, el.dataset.id); }); inp.click(); };
ACT.ncDocDel = el => { const X = ncCtx(el.dataset.ctx), d = X.list.find(x => x.id === el.dataset.id); if (!d) return;
  const run = () => { if (NC_MEM[d.id]) { URL.revokeObjectURL(NC_MEM[d.id].url); delete NC_MEM[d.id]; } if (X.c) { ncEdit(X.c, r => { r.docs = r.docs.filter(x => x.id !== d.id); ncLog(r, 'Document removed', d.name, 'warn', 'trash-2', el.dataset.ctx === 'vp' ? 'Vendor' : undefined); if (r.method === 'manual' && r.st === 'Internal Review' && !ncReq(X.c, r).every(x => ncHas(r, x))) { r.st = 'Document Upload'; ncLog(r, 'Status: Document Upload', 'A required document was removed', 'warn', 'tag', 'System'); } }); el.dataset.ctx === 'vp' ? ncVpPaint() : rerender(); } else { const i = X.list.indexOf(d); X.list.splice(i, 1); X.save(); } toast(`${esc(d.name)} removed`); };
  if (X.c) cstConfirm('Remove document?', `<b>${esc(d.name)}</b> will be removed from this case. This is recorded in the activity timeline.`, 'Remove', run, { icon: 'trash-2' }); else run(); };
ACT.ncDocView = el => { const X = ncCtx(el.dataset.ctx), d = X.list.find(x => x.id === el.dataset.id); if (!d) return; const mem = NC_MEM[d.id];
  const body = mem ? (/^image/.test(d.type) ? `<img class="nw-pv-img" src="${mem.url}" alt="${esc(d.name)}">` : /pdf/.test(d.type) ? `<iframe class="nw-pv-pdf" src="${mem.url}" title="${esc(d.name)}"></iframe>` : `<div class="nw-empty">${ic('file-text')}<b>No preview for this file type</b><span>Download it to view.</span></div>`)
    : `<div class="report-paper nw-pv-ph"><div class="wm">SQUARE · PREVIEW</div><h3>${esc(d.cat || 'Document')}</h3><p class="faint">${esc(d.name)}</p><p style="margin-top:16px">Sample document — the original file is kept on the document server (simulated in this prototype).</p></div>`;
  modal(esc(d.name), body, { size: 'lg', sub: `${esc(d.cat || 'No category')} · ${ncKb(d.size)} · ${d.src === 'email' ? 'imported from email' : d.src === 'vendor' ? 'uploaded by the vendor' : 'uploaded'} ${ncDT(d.at)}`, foot: `<button class="btn" data-act="closeAll">Close</button>${mem ? `<a class="btn primary" href="${mem.url}" download="${esc(d.name)}">${ic('download', 'sm')}Download</a>` : ''}` }); };
/* drag & drop on any .nw-drop */
document.addEventListener('dragover', e => { const z = e.target.closest && e.target.closest('[data-ncdrop]'); if (!z) return; e.preventDefault(); z.classList.add('over'); });
document.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('[data-ncdrop]'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('over'); });
document.addEventListener('drop', e => { const z = e.target.closest && e.target.closest('[data-ncdrop]'); if (!z) return; e.preventDefault(); z.classList.remove('over'); ncTakeFiles([...e.dataTransfer.files], z.dataset.ncdrop); });

/* ---------- leaving an unsaved form ---------- */
document.addEventListener('click', e => {
  if (S.route !== 'newcase' || !NCW || !NCW.dirty) return;
  const a = e.target.closest && e.target.closest('a[href^="/"], [data-act="go"], #backBtn, [data-act="openCand"], [data-act="setRole"], [data-act="newCand"], [data-act="morePages"]');
  if (!a || a.closest('.ncw, .modal') || S.ncLeaving) return;
  e.preventDefault(); e.stopImmediatePropagation();
  cstConfirm('Leave without saving?', 'You have unsaved changes to this case. Save a draft to finish later, or leave and discard them.', 'Leave without saving', () => { S.ncLeaving = true; ncEnd(); a.click(); S.ncLeaving = false; });
  setTimeout(() => { const f = $('.modal .m-f'); if (f) f.insertAdjacentHTML('afterbegin', '<button class="btn" data-act="ncDraftGo" style="margin-right:auto">Save draft & leave</button>'); S.ncLeaveEl = a; }, 0);
}, true);
ACT.ncDraftGo = () => { const a = S.ncLeaveEl; closeAll(true); ncDraftSave(); ncEnd(); toast('Draft saved'); if (a) { S.ncLeaving = true; a.click(); S.ncLeaving = false; } };
window.addEventListener('beforeunload', e => { if (S.route === 'newcase' && NCW && NCW.dirty) { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('sq:route', () => { if (NCW && NCW.dirty && S.route !== 'newcase' && !/^newcase/.test(pathRoute())) { ncDraftSave(); ncEnd(); toast('Your unsaved case was kept as a draft', 'info'); } });

/* =====================================================================================================
   5 · CANDIDATE LIST — one list for every entry method
   ===================================================================================================== */
const ncMethod = c => ncRec(c).method;
const NC_CARDS = [['total', 'Total Candidates', 'users'], ['manual', 'Manual Entry', 'mail'], ['invite', 'Candidate Invitation', 'send'], ['docpend', 'Document Pending', 'file-warning'], ['review', 'Under Review', 'eye'], ['approved', 'Approved', 'badge-check']];
const ncCardHit = (k, c) => k === 'total' ? true : NC_M[k] ? ncMethod(c) === k : k === 'docpend' ? c.group === 'Documents' && ncDocSt(c) !== 'Received' && ncIntake(c) !== 'Approved' : k === 'review' ? NC_REVIEW.includes(ncIntake(c)) : k === 'approved' ? ncIntake(c) === 'Approved' : k === 'attn' ? !!ncAttn(c) : true;
S.ncM = S.ncM || 'all'; S.ncF = S.ncF || ''; S.ncAF = S.ncAF || {};
function ncRows(o = {}) {
  const grp = S.tab.cgrp || 'All', q = (S.clQ || '').trim().toLowerCase(), A = S.ncAF;
  return scoped().filter(c => (o.noGrp || grp === 'All' || c.group === grp) && (o.noM || S.ncM === 'all' || ncMethod(c) === S.ncM) && (!S.ncF || ncCardHit(S.ncF, c)) && (!S.clClient || c.client === S.clClient)
    && (!q || `${c.name} ${c.id} ${c.mobile} ${c.email} ${c.pan} ${(clientBy(c.client) || {}).name || ''} ${(ncRec(c).vendor || {}).name || ''}`.toLowerCase().includes(q))
    && (!A.client || c.client === A.client) && (!A.method || ncMethod(c) === A.method) && (!A.intake || ncIntake(c) === A.intake) && (!A.doc || ncDocSt(c) === A.doc) && (!A.status || c.status === A.status) && (!A.priority || c.priority === A.priority) && (!A.by || ncBy(c) === A.by)
    && (!A.from || ncYmd(c.created) >= A.from) && (!A.to || ncYmd(c.created) <= A.to) && (!A.vendor || (ncRec(c).vendor || {}).id === A.vendor));
}
const ncSortDefault = (x, y) => (y.nw && y.group === 'Documents' ? 1 : 0) - (x.nw && x.group === 'Documents' ? 1 : 0) || (x.nw && y.nw ? y.created - x.created : 0) || (x.group === 'Terminal') - (y.group === 'Terminal') || (y.priority === 'Urgent') - (x.priority === 'Urgent') || y.pct - x.pct;
const ncClList = () => { const rows = ncRows().sort(ncSortDefault); return rows.length ? rows.map(c => `<button class="mb-mi ${c.id === S.clSel ? 'on' : ''} ${c.priority === 'Urgent' && c.group !== 'Terminal' ? 'unread' : ''}" data-act="clSel" data-id="${c.id}">
    ${av(c.name)}<span class="mb-mt"><span class="mb-r1"><b>${esc(c.name)}</b><time>${c.id}</time></span>
    <span class="mb-subj">${esc((clientBy(c.client) || {}).name || c.client)} · ${esc(c.pkg)}</span>
    <span class="cl-mi-st">${ncMTag(ncMethod(c), 'ico')}<span class="mb-st ${clTone(c)}">${esc(c.status)}</span>${ncAttn(c) ? `<em class="nw-attn-i" title="${esc(ncAttn(c))}">${ic('bell-ring', 'sm')}</em>` : ''}${c.group === 'Terminal' ? '<em class="cl-tat">Done</em>' : `<em class="cl-tat ${slaTone(c.pct, c.group === 'Waiting on client')}">${c.pct}% TAT</em>`}</span></span></button>`).join('')
  : `<div class="mb-none">${ic('search', 'lg')}<b>No candidates</b><span>Try another stage, entry method or search.</span></div>`; };
window.clSearch = v => { S.clQ = v; const l = $('#clList'); if (l) l.innerHTML = ncClList(); };
VIEWS.candidates = () => {
  const grp = S.tab.cgrp || 'All', all = scoped(), view = S.clView;
  const base = ncRows({ noGrp: 1 }), count = g => g === 'All' ? base.length : base.filter(c => c.group === g).length;
  const rows = ncRows().sort(ncSortDefault);
  if (!rows.some(c => c.id === S.clSel)) S.clSel = rows[0] ? rows[0].id : null;
  const picked = CANDS.find(c => c.id === S.clSel), clients = [...new Set(all.map(c => c.client))].map(k => [k, (clientBy(k) || {}).name || k]);
  const n = k => all.filter(c => ncCardHit(k, c)).length, drafts = ncDrafts(), attn = all.filter(c => ncAttn(c)).length;
  const mCount = m => all.filter(c => (m === 'all' || ncMethod(c) === m) && (!S.ncF || ncCardHit(S.ncF, c))).length;
  const cardOn = k => k === 'total' ? S.ncM === 'all' && !S.ncF : NC_M[k] ? S.ncM === k : S.ncF === k;
  return `<div class="fx-head">${phIntro()}<h1>${phTitle('Candidates')}</h1><p>Every BGV case — manual, invitation and vendor — in one list.</p></div>
   <div class="row nowr"></div></div>
  <div class="nw-cards" role="group" aria-label="Summary — click to filter">${NC_CARDS.map(([k, l, i]) => `<button class="nw-kpi ${cardOn(k) ? 'on' : ''} k-${k}" data-act="ncCard" data-k="${k}" aria-pressed="${cardOn(k)}"><span class="nw-kpi-ic">${ic(i, 'sm')}</span><span class="nw-kpi-t"><small>${l}</small><b>${n(k)}</b></span></button>`).join('')}</div>
  <div class="nw-mtabs-w"><div class="tabs nw-mtabs" role="tablist" aria-label="Entry method">${[['all', 'All Candidates', 'users'], ['manual', 'Manual Entry', 'mail'], ['invite', 'Candidate Invitations', 'send'], ['vendor', 'Vendor Entries', 'truck']].map(([k, l, i]) => `<button role="tab" aria-selected="${S.ncM === k}" class="${S.ncM === k ? 'on' : ''}" data-act="ncMTab" data-v="${k}">${ic(i, 'sm')}${l}<span class="cnt">${mCount(k)}</span></button>`).join('')}</div>
   ${attn ? `<button class="nw-attn ${S.ncF === 'attn' ? 'on' : ''}" data-act="ncCard" data-k="attn" aria-pressed="${S.ncF === 'attn'}">${ic('bell-ring', 'sm')}${ncPl(attn, 'reminder')} due</button>` : ''}
   ${S.ncF && S.ncF !== 'attn' ? `<span class="nw-fchip">${esc((NC_CARDS.find(x => x[0] === S.ncF) || [])[1] || '')}<button data-act="ncCard" data-k="total" aria-label="Clear filter">${ic('x', 'sm')}</button></span>` : ''}</div>
  <div class="cl-bar">
   <div class="cl-stages" role="tablist" aria-label="Filter by stage">${CGROUPS.map(([k, l, i]) => `<button role="tab" aria-selected="${k === grp}" class="${k === grp ? 'on' : ''}" data-act="cgrp" data-v="${k}">${ic(i, 'sm')}<span>${l}</span><em>${count(k)}</em></button>`).join('')}</div>
   <div class="cl-view" role="group" aria-label="View">${[['preview', 'Preview', 'panel-right'], ['table', 'Table', 'table-2']].map(([k, l, i]) => `<button class="${view === k ? 'on' : ''}" aria-pressed="${view === k}" data-act="clView" data-v="${k}" title="${l} view">${ic(i, 'sm')}<span>${l}</span></button>`).join('')}</div>
  </div>
  ${view === 'table' ? `<div class="nw-grid card" id="ncGrid">${ncGridHTML()}</div>` : `<div class="cl-shell ${S.clM ? 'm-read' : 'm-list'}">
   <section class="mb-listcol">
    <div class="mb-lh"><div class="mb-search">${ic('search', 'sm')}<input type="search" placeholder="Search name, ID, mobile, vendor" value="${esc(S.clQ)}" oninput="clSearch(this.value)" aria-label="Search candidates"></div>
     <div class="cl-lf">${sel([['', 'All clients'], ...clients], { v: S.clClient, c: 'sm', attr: 'onchange="clClientSet(this.value)" aria-label="Filter by client"' })}<span>${rows.length} shown</span></div></div>
    <div class="mb-list" id="clList">${ncClList()}</div>
   </section>
   ${ncPreview(picked)}
  </div>`}`;
};
/* list preview pane: the existing case summary + an intake strip */
function ncPreview(c) {
  const h = clPreview(c); if (!c) return h;
  const r = ncRec(c), st = ncIntake(c), p = ncDocPct(c);
  const strip = `<div class="nw-pstrip">${ncMTag(r.method)}<span class="nw-pstrip-s"><small>Intake</small>${ncChip(st)}</span><span class="nw-pstrip-s"><small>Documents</small>${ivBar(p, 'sm')}</span>${r.vendor ? `<span class="nw-pstrip-s"><small>Vendor</small><b>${esc(r.vendor.name)}</b></span>` : ''}<button class="btn xs" data-act="ncIntakeGo" data-id="${c.id}">${ic('badge-check', 'sm')}Intake</button></div>`;
  return h.replace('<div class="cl-facts">', strip + '<div class="cl-facts">');
}
ACT.ncCard = el => { const k = el.dataset.k; if (k === 'total') { S.ncM = 'all'; S.ncF = ''; } else if (NC_M[k]) { S.ncM = S.ncM === k ? 'all' : k; } else S.ncF = S.ncF === k ? '' : k; S.clM = false; ncGridPage(1); rerender(); };
ACT.ncMTab = el => { S.ncM = el.dataset.v; S.clM = false; ncGridPage(1); rerender(); };
{ const f = ACT.clSel; ACT.clSel = (el, e) => { f(el, e); const p = $('.cl-shell .mb-read'); if (p) p.outerHTML = ncPreview(CANDS.find(c => c.id === S.clSel)); }; }
ACT.ncIntakeGo = el => { S.cand = el.dataset.id; S.tab.case = 'intake'; closeAll(true); go('candidate'); };
{ const f = ACT.cgrp; ACT.cgrp = el => { ncGridPage(1); f(el); }; }

/* ---------- advanced table ---------- */
const NC_COLS = [
  { k: 'id', l: 'Case ID', w: 120, r: c => `<span class="mono nw-cid">${c.id}</span>`, sv: c => c.id, x: c => c.id },
  { k: 'name', l: 'Candidate Name', w: 220, r: c => `<div class="cd-who">${av(c.name, 'sm')}<div><b>${esc(c.name)}${c.priority === 'Urgent' && c.group !== 'Terminal' ? '<span class="cd-flag">Urgent</span>' : ''}</b><small>${esc(c.email)}</small></div></div>`, sv: c => c.name, x: c => c.name },
  { k: 'client', l: 'Client Name', w: 190, r: c => `<span class="nw-clamp">${esc((clientBy(c.client) || {}).name || c.client)}</span>`, sv: c => (clientBy(c.client) || {}).name || c.client, x: c => (clientBy(c.client) || {}).name || c.client },
  { k: 'pkg', l: 'BGV Package', w: 150, r: c => `<span class="nw-clamp">${esc(c.pkg)}</span>`, sv: c => c.pkg, x: c => c.pkg },
  { k: 'method', l: 'Entry Method', w: 170, r: c => ncMTag(ncMethod(c)), sv: c => ncMethod(c), x: c => NC_M[ncMethod(c)].s },
  { k: 'vendor', l: 'Assigned Vendor', w: 180, r: c => { const v = ncRec(c).vendor; return v ? `<span class="nw-clamp" title="${esc(v.name)}">${esc(v.name)}</span>` : '<span class="cd-muted">—</span>'; }, sv: c => (ncRec(c).vendor || {}).name || '', x: c => (ncRec(c).vendor || {}).name || '' },
  { k: 'doc', l: 'Document Status', w: 160, r: c => { const s = ncDocSt(c), p = ncDocPct(c); return `<span class="nw-docst"><span class="chip ${NC_DTONE[s]}">${s}</span><small>${p}%</small></span>`; }, sv: c => ncDocPct(c), x: c => `${ncDocSt(c)} (${ncDocPct(c)}%)` },
  { k: 'intake', l: 'Intake Status', w: 170, r: c => `${ncChip(ncIntake(c))}${ncAttn(c) ? `<span class="nw-attn-i" title="${esc(ncAttn(c))}" aria-label="${esc(ncAttn(c))}">${ic('bell-ring', 'sm')}</span>` : ''}`, sv: c => ncIntake(c), x: c => ncIntake(c) },
  { k: 'status', l: 'Case Status', w: 180, r: c => chip(c.status), sv: c => c.status, x: c => c.status },
  { k: 'by', l: 'Created By', w: 150, r: c => `<span class="nw-clamp">${esc(ncBy(c))}</span>`, sv: c => ncBy(c), x: c => ncBy(c) },
  { k: 'created', l: 'Created Date', w: 120, r: c => `<span class="nowrap">${fmtD(c.created)}</span>`, sv: c => +c.created, x: c => fmtD(c.created) },
  { k: 'updated', l: 'Last Updated', w: 130, r: c => `<span class="nowrap" title="${ncDT(ncUpdated(c))}">${ivAgo(ncUpdated(c))}</span>`, sv: c => ncUpdated(c), x: c => ncDT(ncUpdated(c)) },
  { k: 'priority', l: 'Priority', w: 100, hid: 1, r: c => c.priority === 'Urgent' ? tchip('Urgent', 'bad') : tchip('Normal'), sv: c => c.priority, x: c => c.priority },
  { k: 'mobile', l: 'Mobile', w: 150, hid: 1, r: c => `<span class="nowrap">${esc(c.mobile)}</span>`, sv: c => c.mobile, x: c => c.mobile },
  { k: 'tat', l: 'TAT', w: 140, hid: 1, r: c => clTat(c), sv: c => c.group === 'Terminal' ? -1 : c.pct, x: c => `${c.pct}%` },
  { k: 'due', l: 'Due', w: 130, hid: 1, r: c => clDue(c), sv: c => +c.due, x: c => fmtD(c.due) },
  { k: 'owner', l: 'Owner', w: 160, hid: 1, r: c => `<span class="nw-clamp">${esc(caseOwner(c))}</span>`, sv: c => caseOwner(c), x: c => caseOwner(c) },
  { k: 'batch', l: 'Batch', w: 190, hid: 1, r: c => c.batchId ? `<span class="mono small">${c.batchId}</span>` : '<span class="cd-muted">Not batched</span>', sv: c => c.batchId || '', x: c => c.batchId || '' },
];
const NCG_DEF = () => ({ order: NC_COLS.map(c => c.k), hid: NC_COLS.filter(c => c.hid).map(c => c.k), w: {}, dens: 'comfortable', ps: 25, sort: 'created', dir: -1 });
let NCG = { ...NCG_DEF(), ...ncJ(SQ_STORE, NC_GKEY, {}) };
NCG.order = [...NCG.order.filter(k => NC_COLS.some(c => c.k === k)), ...NC_COLS.map(c => c.k).filter(k => !NCG.order.includes(k))];
const NCGS = { page: 1, sel: new Set() };
const ncGSave = () => { try { SQ_STORE.setItem(NC_GKEY, JSON.stringify(NCG)); } catch (_) { } };
const ncGridPage = p => { NCGS.page = p; };
const ncGCols = () => NCG.order.map(k => NC_COLS.find(c => c.k === k)).filter(c => c && !NCG.hid.includes(c.k));
function ncGRows() { const rows = ncRows(), col = NC_COLS.find(c => c.k === NCG.sort); if (col) rows.sort((a, b) => { const x = col.sv(a), y = col.sv(b); return (x > y ? 1 : x < y ? -1 : 0) * NCG.dir; }); else rows.sort(ncSortDefault); return rows; }
const NC_AFL = { client: 'Client', method: 'Entry method', intake: 'Intake status', doc: 'Document status', status: 'Case status', priority: 'Priority', by: 'Created by', vendor: 'Vendor', from: 'Created from', to: 'Created to' };
function ncAFVal(k, v) { return k === 'client' ? ((clientBy(v) || {}).name || v) : k === 'method' ? NC_M[v].s : k === 'vendor' ? ((ncVendor(v) || {}).name || v) : k === 'from' || k === 'to' ? ncDay(v) : v; }
function ncGridHTML() {
  const A = S.ncAF, af = Object.entries(A).filter(([, v]) => v);
  return `<div class="nw-gt">
    <label class="nw-srch grow">${ic('search', 'sm')}<input type="search" id="ncGQ" placeholder="Search name, case ID, email, mobile, vendor…" value="${esc(S.clQ || '')}" aria-label="Search candidates"></label>
    <button class="btn sm ${af.length ? 'on' : ''}" data-act="ncAF">${ic('filter', 'sm')}Filters${af.length ? `<span class="nw-cnt">${af.length}</span>` : ''}</button>
    <div class="nw-dens" role="group" aria-label="Row density">${[['compact', 'rows-3', 'Compact'], ['comfortable', 'list', 'Comfortable']].map(([k, i, l]) => `<button class="${NCG.dens === k ? 'on' : ''}" data-act="ncDens" data-v="${k}" title="${l} rows" aria-pressed="${NCG.dens === k}">${ic(i, 'sm')}<span class="desk-only">${l}</span></button>`).join('')}</div>
    ${typeof tcNcButtons === 'function' ? tcNcButtons() : ''}<button class="btn sm" data-act="ncCols" title="Columns">${ic('columns-3', 'sm')}<span class="desk-only">Columns</span></button>${typeof tcNcButtons === 'function' ? tcNcPresetBtn() : ''}
    <button class="btn sm" data-act="ncXls" title="Export to Excel">${ic('file-spreadsheet', 'sm')}<span class="desk-only">Excel</span></button>
   </div>
   ${af.length ? `<div class="nw-afc">${af.map(([k, v]) => `<span class="nw-fchip">${esc(NC_AFL[k])}: <b>${esc(ncAFVal(k, v))}</b><button data-act="ncAFRm" data-k="${k}" aria-label="Remove filter">${ic('x', 'sm')}</button></span>`).join('')}<button class="nw-link" data-act="ncAFClear">Clear all</button></div>` : ''}
   <div id="ncGB">${ncGridBody()}</div>`;
}
function ncGridBody() {
  const rows = ncGRows(), n = rows.length, pages = Math.max(1, Math.ceil(n / NCG.ps)); NCGS.page = Math.min(NCGS.page, pages);
  const slice = rows.slice((NCGS.page - 1) * NCG.ps, NCGS.page * NCG.ps), cols = ncGCols(), allOn = slice.length && slice.every(c => NCGS.sel.has(c.id));
  NCGS.sel.forEach(id => { if (!rows.some(c => c.id === id)) NCGS.sel.delete(id); });
  const pg = []; for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - NCGS.page) <= 1) pg.push(i); else if (pg[pg.length - 1] !== '…') pg.push('…');
  const W = c => NCG.w[c.k] || c.w, total = 44 + cols.reduce((a, c) => a + W(c), 0) + 96;
  return `${NCGS.sel.size ? `<div class="bulkbar"><b>${NCGS.sel.size}</b> selected${NCGS.sel.size < n && allOn ? ` · <button class="nw-link" data-act="ncSelAll">Select all ${n} matching</button>` : ''}<div class="grow"></div><button class="btn sm" data-act="ncBulkRemind">${ic('bell', 'sm')}Send reminder</button><button class="btn sm" data-act="ncXls" data-sel="1">${ic('file-spreadsheet', 'sm')}Export selected</button><button class="btn sm" data-act="ncBulkUrgent">${ic('flag', 'sm')}Mark urgent</button><button class="btn sm ghost" data-act="ncSelClear">Clear</button></div>` : ''}
  <div class="nw-tw ${NCG.dens}" tabindex="0" aria-label="Candidate table, scroll horizontally on small screens"><table class="nw-t" style="width:${total}px"><colgroup><col style="width:44px">${cols.map(c => `<col data-col="${c.k}" style="width:${W(c)}px">`).join('')}<col style="width:96px"></colgroup>
   <thead><tr><th class="cb"><input type="checkbox" data-ncall="1" ${allOn ? 'checked' : ''} aria-label="Select all on this page"></th>${cols.map(c => `<th draggable="true" data-ncol="${c.k}" class="${NCG.sort === c.k ? 'sorted' : ''}" aria-sort="${NCG.sort === c.k ? (NCG.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button class="nw-th" data-act="ncSort" data-k="${c.k}"><span>${c.l}</span><span class="si">${NCG.sort === c.k ? (NCG.dir > 0 ? '▲' : '▼') : '↕'}</span></button><span class="nw-rs" data-ncrs="${c.k}" aria-hidden="true"></span></th>`).join('')}<th class="nw-actc">Actions</th></tr>${NCG.thOpen && typeof tcNcThRow === 'function' ? tcNcThRow(cols) : ''}</thead>
   <tbody>${slice.length ? slice.map(c => `<tr class="${NCGS.sel.has(c.id) ? 'sel' : ''}" data-act="ncOpen" data-id="${c.id}"><td class="cb"><input type="checkbox" data-ncsel="${c.id}" ${NCGS.sel.has(c.id) ? 'checked' : ''} aria-label="Select ${esc(c.name)}"></td>${cols.map(col => `<td data-l="${esc(col.l)}">${col.r(c)}</td>`).join('')}<td class="nw-actc"><div class="cd-acts"><button class="btn xs ghost icon" data-act="openCand" data-id="${c.id}" title="Open case" aria-label="Open case for ${esc(c.name)}">${ic('eye', 'sm')}</button><button class="btn xs ghost icon" data-act="ncRowMenu" data-id="${c.id}" aria-haspopup="menu" title="Actions" aria-label="Actions for ${esc(c.name)}">${ic('ellipsis', 'sm')}</button></div></td></tr>`).join('')
    : `<tr><td colspan="${cols.length + 2}" class="nw-tempty">${empty('No matching candidates', 'Try clearing a filter, changing the entry method or searching for something else.', 'search-x', `<button class="btn sm" data-act="ncAFClear">Clear filters</button>`)}</td></tr>`}</tbody></table></div>
  <div class="tfoot"><span>Showing ${n ? (NCGS.page - 1) * NCG.ps + 1 : 0}–${Math.min(NCGS.page * NCG.ps, n)} of ${n}</span><div class="row tight"><select class="select sm" style="width:auto" data-ncps="1" aria-label="Rows per page">${[10, 25, 50, 100].map(x => `<option ${x === NCG.ps ? 'selected' : ''}>${x}</option>`).join('')}</select><div class="pager"><button data-act="ncPage" data-p="${NCGS.page - 1}" ${NCGS.page <= 1 ? 'disabled' : ''} aria-label="Previous page">${ic('chevron-left', 'sm')}</button>${pg.map(p => p === '…' ? '<span class="faint">…</span>' : `<button class="${p === NCGS.page ? 'on' : ''}" data-act="ncPage" data-p="${p}" ${p === NCGS.page ? 'aria-current="page"' : ''}>${p}</button>`).join('')}<button data-act="ncPage" data-p="${NCGS.page + 1}" ${NCGS.page >= pages ? 'disabled' : ''} aria-label="Next page">${ic('chevron-right', 'sm')}</button></div></div></div>`;
}
const ncGB = () => { const b = $('#ncGB'); if (b) b.innerHTML = ncGridBody(); };
const ncGAll = () => { const g = $('#ncGrid'); if (g) g.innerHTML = ncGridHTML(); else rerender(); };
document.addEventListener('input', e => { if (e.target.id === 'ncGQ') { S.clQ = e.target.value; NCGS.page = 1; ncGB(); } });
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset) return;
  if (t.dataset.ncsel) { t.checked ? NCGS.sel.add(t.dataset.ncsel) : NCGS.sel.delete(t.dataset.ncsel); ncGB(); }
  if (t.dataset.ncall) { const rows = ncGRows().slice((NCGS.page - 1) * NCG.ps, NCGS.page * NCG.ps); rows.forEach(c => t.checked ? NCGS.sel.add(c.id) : NCGS.sel.delete(c.id)); ncGB(); }
  if (t.dataset.ncps) { NCG.ps = +t.value; NCGS.page = 1; ncGSave(); ncGB(); }
});
ACT.ncOpen = (el, e) => { if (e && e.target.closest('input,button,a,select')) return; ACT.openCand(el); };
ACT.ncSort = el => { if (S.ncResized) return; const k = el.dataset.k; if (NCG.sort === k) NCG.dir = -NCG.dir; else { NCG.sort = k; NCG.dir = 1; } ncGSave(); ncGB(); };
ACT.ncPage = el => { NCGS.page = +el.dataset.p; ncGB(); $('#ncGrid')?.scrollIntoView({ block: 'nearest' }); };
ACT.ncDens = el => { NCG.dens = el.dataset.v; ncGSave(); ncGAll(); };
ACT.ncSelAll = () => { ncGRows().forEach(c => NCGS.sel.add(c.id)); ncGB(); };
ACT.ncSelClear = () => { NCGS.sel.clear(); ncGB(); };
ACT.ncBulkRemind = () => { const L = CANDS.filter(c => NCGS.sel.has(c.id) && c.group === 'Documents'); if (!L.length) { toast('None of the selected cases are waiting for documents', 'info'); return; }
  cstConfirm(`Send reminders to ${ncPl(L.length, 'case')}?`, `Invitation cases remind the candidate; vendor cases remind the vendor SPOC; manual cases remind the client SPOC.<br><small>${NC_SIM}</small>`, 'Send reminders', () => { L.forEach(c => ncEdit(c, r => { ncLog(r, 'Reminder queued (simulated)', r.method === 'vendor' ? r.vendor.email : r.method === 'invite' ? c.email : 'Client SPOC', 'info', 'bell'); if (r.vendor) r.vendor.hist.unshift({ a: 'Reminder queued (simulated)', d: r.vendor.email, at: ncNowIso(), by: emWho() }); })); NCGS.sel.clear(); rerender(); toast(`${ncPl(L.length, 'reminder')} queued · simulated, not delivered`); }, { danger: false, icon: 'bell' }); };
ACT.ncBulkUrgent = () => { if (!['superadmin', 'manager'].includes(S.role)) { toast('Only a Manager or Super Admin can mark cases urgent', 'warn'); return; } reasonDlg('Mark as urgent', 'Manager urgent override moves these to the top of the queue.', 'Apply override', why => { CANDS.filter(c => NCGS.sel.has(c.id)).forEach(c => { c.priority = 'Urgent'; ncEdit(c, r => ncLog(r, 'Marked urgent', why, 'warn', 'flag')); }); ncAudit('case.priority.urgent', `${NCGS.sel.size} cases`, false, why); NCGS.sel.clear(); rerender(); toast('Marked urgent'); }); };
/* advanced filters */
ACT.ncAF = () => { const A = S.ncAF, by = ncUniq(scoped().map(ncBy)).sort();
  drawer('Advanced filters', `<div class="col u-gap-10px">
   ${field('Client', sel([['', 'All clients'], ...CLIENTS.map(c => [c.code, c.name])], { id: 'afClient', v: A.client || '' }))}
   ${field('Entry method', sel([['', 'All methods'], ...Object.entries(NC_M).filter(([, m]) => !m.retired).map(([k, m]) => [k, m.s])], { id: 'afMethod', v: A.method || '' }))}
   ${field('Intake status', sel([['', 'All'], ...ncUniq([...NC_ST.manual, ...NC_ST.invite, ...NC_ST.vendor])], { id: 'afIntake', v: A.intake || '' }))}
   ${field('Document status', sel([['', 'All'], 'Received', 'Partial', 'Pending'], { id: 'afDoc', v: A.doc || '' }))}
   ${field('Case status', sel([['', 'All'], ...STATUSES.map(s => s.s)], { id: 'afStatus', v: A.status || '' }))}
   ${field('Assigned vendor', sel([['', 'Any'], ...ncVendors().map(v => [v.id, v.name])], { id: 'afVendor', v: A.vendor || '' }))}
   ${field('Priority', sel([['', 'All'], 'Normal', 'Urgent'], { id: 'afPriority', v: A.priority || '' }))}
   ${field('Created by', sel([['', 'Anyone'], ...by], { id: 'afBy', v: A.by || '' }))}
   <div class="form-grid">${field('Created from', `<input class="input" type="date" id="afFrom" value="${esc(A.from || '')}">`)}${field('Created to', `<input class="input" type="date" id="afTo" value="${esc(A.to || '')}">`)}</div>
  </div>`, { sub: 'Combine filters to narrow the list', foot: '<button class="btn" data-act="ncAFClear">Reset</button><button class="btn primary" data-act="ncAFApply">Apply filters</button>' }); };
ACT.ncAFApply = () => { const v = id => ($('#' + id) || {}).value || ''; const A = { client: v('afClient'), method: v('afMethod'), intake: v('afIntake'), doc: v('afDoc'), status: v('afStatus'), vendor: v('afVendor'), priority: v('afPriority'), by: v('afBy'), from: v('afFrom'), to: v('afTo') };
  if (A.from && A.to && A.from > A.to) { cstErr($('#afTo'), 'Must be on or after the “from” date'); return; }
  S.ncAF = Object.fromEntries(Object.entries(A).filter(([, x]) => x)); NCGS.page = 1; closeAll(); rerender(); toast(`${ncRows().length} candidates match`, 'info'); };
ACT.ncAFRm = el => { delete S.ncAF[el.dataset.k]; NCGS.page = 1; rerender(); };
ACT.ncAFClear = () => { S.ncAF = {}; S.clQ = ''; NCGS.page = 1; closeAll(true); rerender(); };
/* columns: visibility, order, reset */
const ncColsBody = () => `<div class="nw-colset"><p class="small faint u-mb-2">Tick to show. Drag a column header in the table, or use the arrows, to reorder. Drag a header edge to resize.</p><ul class="nw-coll">${NCG.order.map((k, i) => { const c = NC_COLS.find(x => x.k === k); return `<li><label class="nw-cbx"><input type="checkbox" data-nccol="${k}" ${NCG.hid.includes(k) ? '' : 'checked'}>${esc(c.l)}</label><span class="row tight"><button class="btn xs ghost icon" data-act="ncColMv" data-k="${k}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Move ${esc(c.l)} up">${ic('arrow-up', 'sm')}</button><button class="btn xs ghost icon" data-act="ncColMv" data-k="${k}" data-d="1" ${i < NCG.order.length - 1 ? '' : 'disabled'} aria-label="Move ${esc(c.l)} down">${ic('arrow-down', 'sm')}</button></span></li>`; }).join('')}</ul></div>`;
ACT.ncCols = () => drawer('Table columns', ncColsBody(), { id: 'ncColsDr', sub: 'Your choices are remembered in this browser', foot: '<button class="btn" data-act="ncColReset">Reset to default</button><button class="btn primary" data-act="closeAll">Done</button>' });
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.nccol; if (!k) return; const H = new Set(NCG.hid); if (e.target.checked) H.delete(k); else { if (NC_COLS.length - H.size <= 1) { e.target.checked = true; toast('Keep at least one column', 'warn'); return; } H.add(k); } NCG.hid = [...H]; ncGSave(); ncGAll(); });
ACT.ncColMv = el => { const i = NCG.order.indexOf(el.dataset.k), j = i + +el.dataset.d; if (j < 0 || j >= NCG.order.length) return; [NCG.order[i], NCG.order[j]] = [NCG.order[j], NCG.order[i]]; ncGSave(); ncGAll(); const d = $('#ncColsDr .m-b'); if (d) d.innerHTML = ncColsBody(); };
ACT.ncColReset = () => { NCG = NCG_DEF(); ncGSave(); ncGAll(); const d = $('#ncColsDr .m-b'); if (d) d.innerHTML = ncColsBody(); toast('Table reset to default'); };
/* header drag to reorder */
let NC_DRAG = null;
document.addEventListener('dragstart', e => { const th = e.target.closest && e.target.closest('th[data-ncol]'); if (!th || S.ncResizing) return; NC_DRAG = th.dataset.ncol; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', NC_DRAG); } catch (_) { } th.classList.add('drag'); });
document.addEventListener('dragover', e => { const th = e.target.closest && e.target.closest('th[data-ncol]'); if (!th || !NC_DRAG) return; e.preventDefault(); $$('th.dropl,th.dropr').forEach(x => x.classList.remove('dropl', 'dropr')); const r = th.getBoundingClientRect(); th.classList.add(e.clientX < r.left + r.width / 2 ? 'dropl' : 'dropr'); });
document.addEventListener('drop', e => { const th = e.target.closest && e.target.closest('th[data-ncol]'); if (!th || !NC_DRAG) return; e.preventDefault(); const to = th.dataset.ncol, after = th.classList.contains('dropr'); if (to !== NC_DRAG) { const o = NCG.order.filter(k => k !== NC_DRAG); o.splice(o.indexOf(to) + (after ? 1 : 0), 0, NC_DRAG); NCG.order = o; ncGSave(); } NC_DRAG = null; ncGB(); });
document.addEventListener('dragend', () => { NC_DRAG = null; $$('th.drag,th.dropl,th.dropr').forEach(x => x.classList.remove('drag', 'dropl', 'dropr')); });
/* header edge to resize */
document.addEventListener('pointerdown', e => {
  const h = e.target.closest && e.target.closest('[data-ncrs]'); if (!h) return; e.preventDefault(); e.stopPropagation();
  const k = h.dataset.ncrs, col = $(`col[data-col="${k}"]`), tbl = h.closest('table'), x0 = e.clientX, w0 = col.getBoundingClientRect().width || parseFloat(col.style.width), t0 = tbl.getBoundingClientRect().width;
  S.ncResizing = true; h.closest('th').draggable = false; document.documentElement.classList.add('nw-resizing');
  const mv = ev => { const w = Math.max(80, Math.min(520, w0 + ev.clientX - x0)); col.style.width = w + 'px'; tbl.style.width = (t0 + w - w0) + 'px'; NCG.w[k] = Math.round(w); };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); document.documentElement.classList.remove('nw-resizing'); S.ncResizing = false; S.ncResized = true; setTimeout(() => { S.ncResized = false; }, 50); ncGSave(); const th = h.closest('th'); if (th) th.draggable = true; };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}, true);
document.addEventListener('dblclick', e => { const h = e.target.closest && e.target.closest('[data-ncrs]'); if (!h) return; delete NCG.w[h.dataset.ncrs]; ncGSave(); ncGB(); });
/* Excel (SpreadsheetML — opens in Excel with headers and the visible columns) */
ACT.ncXls = el => {
  const rows = (el.dataset.sel ? ncGRows().filter(c => NCGS.sel.has(c.id)) : ncGRows()), cols = ncGCols();
  if (!rows.length) { toast('Nothing to export', 'info'); return; }
  const x = s => esc(String(s ?? ''));
  const xml = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#1E40AF" ss:Pattern="Solid"/></Style></Styles><Worksheet ss:Name="Candidates"><Table>${cols.map(c => `<Column ss:Width="${Math.round((NCG.w[c.k] || c.w) * .75)}"/>`).join('')}<Row>${cols.map(c => `<Cell ss:StyleID="h"><Data ss:Type="String">${x(c.l)}</Data></Cell>`).join('')}</Row>${rows.map(r => `<Row>${cols.map(c => `<Cell><Data ss:Type="String">${x(c.x(r))}</Data></Cell>`).join('')}</Row>`).join('')}</Table><WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><FreezePanes/><SplitHorizontal>1</SplitHorizontal><TopRowBottomPane>1</TopRowBottomPane></WorksheetOptions></Worksheet></Workbook>`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([xml], { type: 'application/vnd.ms-excel' })); a.download = `Square_Candidates_${ncYmd(new Date())}.xls`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  ncAudit('export.candidates', `Candidate List (${rows.length} rows)`, rows.length > 50); toast(`${ncPl(rows.length, 'row')} exported to Excel`);
};

/* ---------- actions per entry method (row menu, case file) ---------- */
function ncItems(c) {
  const r = ncRec(c), st = ncIntake(c), d = `data-id="${c.id}"`, A = [], ap = ncCanApprove(), done = st === 'Approved';
  const it = (l, i, act, o = {}) => A.push({ l, ic: i, act, data: d + (o.data || ''), danger: o.danger });
  A.push({ h: `${NC_M[r.method].l} · ${esc(st)}` });
  if (r.method === 'invite') {
    const v = ivGet(c), sub = v.app === 'Submitted';
    it('Preview form', 'eye', 'ivOpen'); it('Preview email', 'mail-open', 'ncInvMail'); it('Copy form link', 'copy', 'ivCopy');
    if (!done) { if (!sub) it('Resend invitation', 'send', 'ncInvResend'); it('Extend link validity', 'timer', 'ncInvExtend'); if (!v.off) it('Revoke link', 'lock', 'ncInvRevoke', { danger: true }); else it('Restore link', 'lock-open', 'ncInvRestore'); }
    if (sub) it('View submission', 'file-text', 'ncIntakeGo');
    if (sub && !done && st !== 'Correction Required') { it('Request correction', 'pencil', 'ncCorr'); if (ap) it('Approve submission', 'badge-check', 'ncApprove'); }
  } else if (r.method === 'vendor') {
    const v = r.vendor;
    it('View assignment', 'truck', 'ncVAssign'); it('Copy vendor link', 'copy', 'ncVCopy'); it('Open vendor portal', 'external-link', 'ncVOpen');
    if (!done && v.st !== 'Cancelled') { it('Resend notification', 'send', 'ncVNotify'); it('Send reminder', 'bell', 'ncVRemind'); it('Extend due date', 'calendar', 'ncVExtend'); it('Reassign vendor', 'shuffle', 'ncVReassign'); }
    if (['Submitted', 'Under Review', 'Approved', 'Correction Required'].includes(v.st) || done) it('View submitted details', 'file-text', 'ncVView');
    if (['Submitted', 'Under Review'].includes(v.st) && !done) { it('Request correction', 'pencil', 'ncCorr'); if (ap) it('Approve submission', 'badge-check', 'ncApprove'); }
    if (!done && v.st !== 'Cancelled') { A.push('-'); it('Cancel assignment', 'circle-x', 'ncVCancel', { danger: true }); }
  } else {
    it('Upload documents', 'upload', 'ncIntakeGo');
    if (r.email) it('View original email', 'mail-open', 'ncMailView', { data: ` data-id2="${r.email.id}"` });
    if (!done && r.st === 'Internal Review') { it('Request correction', 'pencil', 'ncCorr'); if (ap) it('Approve case', 'badge-check', 'ncApprove'); }
    if (!done && r.st === 'Document Upload') it('Request missing documents', 'mail', 'ncAskDocs');
  }
  A.push('-'); it('Open case', 'arrow-right', 'openCand'); it('Activity timeline', 'history', 'ncIntakeGo');
  return A;
}
ACT.ncRowMenu = (el, e) => { e && e.stopPropagation(); menu(el, ncItems(ivCand(el.dataset.id))); };
{ const f = ACT.ncMailView; ACT.ncMailView = el => f(el.dataset.id2 ? { dataset: { id: el.dataset.id2 } } : el); }
const ncRe = () => { if (['candidate', 'candidates', 'collection'].includes(S.route)) rerender(); };

/* approve · correction (common to all methods) */
ACT.ncApprove = el => {
  const c = ivCand(el.dataset.id); if (!c) return;
  if (!ncCanApprove()) { toast('Only a Team Lead, Manager or Super Admin can approve cases', 'bad'); return; }
  const miss = ncMissing(c);
  if (miss.length) { modal('Can’t approve yet', `<div class="callout bad u-mb-3">${ic('lock')}<div>Incomplete cases can’t move to Batches & DE Allocation. No authorised exception workflow is configured.</div></div><ul class="nw-miss">${miss.map(x => `<li>${ic('circle-x', 'sm')}${esc(x)}</li>`).join('')}</ul>`, { size: 'sm', sub: `${esc(c.name)} · ${c.id}`, foot: `<button class="btn" data-act="closeAll">Close</button>${ncRec(c).method !== 'invite' ? `<button class="btn primary" data-act="ncIntakeGo" data-id="${c.id}">Open documents</button>` : ''}` }); return; }
  cstConfirm('Approve this case?', `<b>${esc(c.name)}</b> (${c.id}) becomes eligible for <b>Batches & DE Allocation</b>. TAT rules apply as configured.`, 'Approve', () => {
    const r = ncRec(c);
    if (r.method === 'invite') ivSet(c, { doc: 'Ready for Data Entry' }, 'Ready for Data Entry');
    ncEdit(c, x => { x.approved = { at: ncNowIso(), by: emWho() }; if (x.method === 'manual') x.st = 'Approved'; if (x.vendor) { x.vendor.st = 'Approved'; x.vendor.hist.unshift({ a: 'Submission approved', d: '', at: ncNowIso(), by: emWho() }); } (x.corr || []).forEach(k => { k.open = false; }); ncLog(x, 'Submission approved', 'Eligible for Batches & DE Allocation', 'ok', 'badge-check'); });
    c.status = 'Documents Received'; c.docPct = 100; if (c.nw) c.checks.forEach(k => { k.status = 'Documents Received'; });
    ncAudit('case.intake.approve', `${c.id} · ${c.name}`); ncRe(); toast(`${esc(c.name)} approved · ready for Batches & DE Allocation`);
  }, { danger: false, icon: 'badge-check' });
};
ACT.ncCorr = el => {
  const c = ivCand(el.dataset.id), r = ncRec(c), who = r.method === 'invite' ? 'candidate' : r.method === 'vendor' ? 'vendor' : 'client SPOC';
  reasonDlg('Request correction', `Tell the ${who} what to fix. The case returns to <b>Correction Required</b> until it is resubmitted. ${r.method === 'manual' ? '' : NC_SIM}`, 'Request correction', note => {
    if (!note || note.trim().length < 5) { toast('Describe the correction (at least 5 characters)', 'warn'); return; }
    if (r.method === 'invite') { const v = ivGet(c); ivSet(c, { app: 'In Progress', pct: Math.min(v.pct, 95), doc: 'Document Pending', subAt: v.subAt, off: false, exp: new Date(Math.max(+new Date(v.exp), Date.now() + IV_DAYS * IV_DAY)).toISOString() }, 'Application Reopened', note); }
    ncEdit(c, x => { (x.corr = x.corr || []).unshift({ at: ncNowIso(), by: emWho(), note: note.trim(), open: true }); if (x.method === 'manual') x.st = 'Correction Required'; if (x.vendor) { x.vendor.st = 'Correction Required'; x.vendor.hist.unshift({ a: 'Correction requested', d: note.trim(), at: ncNowIso(), by: emWho() }); } ncLog(x, 'Correction requested', note.trim(), 'bad', 'pencil'); });
    ncAudit('case.intake.correction', `${c.id} · ${c.name}`); ncRe(); toast(`Correction requested · ${who} notified (simulated)`);
  }, { label: 'What needs to be corrected?', ph: 'e.g. The relieving letter is unreadable — please upload a clear copy' });
};
ACT.ncAskDocs = el => { const c = ivCand(el.dataset.id), r = ncRec(c), miss = ncReq(c, r).filter(x => !ncHas(r, x)), cu = cstByCode(c.client), sp = r.cspoc || (cu && cu.contacts.find(x => x.primary)) || {};
  modal('Request missing documents', `${field('To', inp({ id: 'ncAskTo', v: sp.email || '' }))}<div style="height:10px"></div>${field('Message', ta({ id: 'ncAskMsg', v: `Dear ${sp.name || 'Sir / Madam'},\n\nFor ${c.name} (${c.id}) we still need:\n${miss.map(x => '• ' + x).join('\n')}\n\nPlease share them at the earliest.\n\nRegards,\nVoltech BGV Desk` }))}<p class="nw-note">${ic('info', 'sm')}${NC_SIM}</p>`, { sub: `${esc(c.name)} · ${ncPl(miss.length, 'document')} pending`, ok: 'Queue email', onOk: () => { if (!ncEmailOk($('#ncAskTo').value)) { toast('Enter a valid email address', 'warn'); return; } ncEdit(c, x => ncLog(x, 'Missing documents requested (simulated)', $('#ncAskTo').value, 'info', 'mail')); closeAll(); ncRe(); toast('Request queued · simulated, not delivered'); } }); };

/* invitation actions */
ACT.ncInvMail = el => { const c = ivCand(el.dataset.id), m = emLogFor(c.id).find(x => x.invite || x.tplId === 'tpl_invite');
  if (m) { modal(esc(m.subject), `<div class="nw-mailpv"><div class="nw-mailpv-h"><span>To: <b>${esc(m.to.join(', '))}</b>${m.cc && m.cc.length ? ` · Cc: ${esc(m.cc.join(', '))}` : ''}</span><span>${ncDT(m.at)} · ${m.status === 'Simulated' ? tchip('Simulated · not delivered', 'warn') : tchip(m.status || 'Sent', 'info')}</span></div><div class="nw-mailpv-b">${emClean(m.html)}</div></div>`, { size: 'lg', sub: 'Invitation email', foot: '<button class="btn" data-act="closeAll">Close</button>' }); return; }
  const t = emTpl('tpl_invite'), vals = emResolve(emCand(c.id), { invite: emInvite(c, ncRec(c).form ? ncRec(c).form.validity : 7) });
  modal('Invitation email preview', `<div class="nw-mailpv"><div class="nw-mailpv-h"><span>To: <b>${esc(c.email)}</b></span><span>Subject: <b>${esc(NC_SUBJ)}</b></span></div><div class="nw-mailpv-b">${t ? emRender(t.body, vals, 'final') : ''}</div></div><p class="nw-note">${ic('info', 'sm')}Not sent yet.</p>`, { size: 'lg', foot: `<button class="btn" data-act="closeAll">Close</button><button class="btn primary" data-act="ncInvResend" data-id="${c.id}">${ic('send', 'sm')}Send invitation</button>` }); };
ACT.ncInvResend = el => { const c = ivCand(el.dataset.id), v = ivGet(c);
  if (v.app === 'Submitted') { toast(`${esc(c.name)} has already submitted the form`, 'info'); return; }
  if (v.off) { toast('The link is revoked — restore it before resending', 'warn'); return; }
  closeAll(true); ACT.ivSend(el); };
ACT.ncInvExtend = el => { const c = ivCand(el.dataset.id), v = ivGet(c);
  modal('Extend link validity', `${field('Extend by', sel([['3', '3 days'], ['7', '7 days'], ['14', '14 days']], { id: 'ncExtD', v: '7' }), { hint: `Currently ${ivLink(v) === 'Expired' ? 'expired on' : 'expires'} ${ivDT(v.exp)}` })}`, { size: 'sm', sub: esc(c.name), ok: 'Extend', onOk: () => { const d = +$('#ncExtD').value, exp = new Date(Math.max(Date.now(), +new Date(v.exp)) + d * 864e5).toISOString(); ivSet(c, { exp, off: false }, 'Link Validity Extended', `until ${ivDT(exp)}`); ncEdit(c, x => ncLog(x, 'Link validity extended', `${d} days · until ${ncDT(exp)}`, 'info', 'timer')); closeAll(); ncRe(); toast(`Link valid until ${ivDT(exp)}`); } }); };
ACT.ncInvRevoke = el => { const c = ivCand(el.dataset.id); cstConfirm('Revoke the link?', `<b>${esc(c.name)}</b> won’t be able to open the form. Restore the link or resend the invitation to give access again.`, 'Revoke link', () => { ivSet(c, { off: true }, 'Link Disabled', 'Revoked'); ncEdit(c, x => ncLog(x, 'Link revoked', '', 'bad', 'lock')); ncAudit('invite.link.revoke', `${c.id} · ${c.name}`, true); ncRe(); toast('Link revoked'); }, { icon: 'lock' }); };
ACT.ncInvRestore = el => { const c = ivCand(el.dataset.id); ivSet(c, { off: false }, 'Link Enabled'); ncEdit(c, x => ncLog(x, 'Link restored', '', 'ok', 'lock-open')); ncRe(); toast('Link restored'); };

/* vendor actions */
const ncVUrl = v => `${location.origin}/vendor/${encodeURIComponent(v.tok)}`;
ACT.ncVCopy = el => { const c = ivCand(el.dataset.id), u = ncVUrl(ncRec(c).vendor); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('Vendor link copied · it opens only this case'), () => { prompt('Copy the vendor link', u); }); };
ACT.ncVOpen = el => { const c = ivCand(el.dataset.id); window.open(ncVUrl(ncRec(c).vendor), '_blank', 'noopener'); };
ACT.ncVAssign = el => { const c = ivCand(el.dataset.id), r = ncRec(c), v = r.vendor;
  modal(`Vendor assignment · ${esc(c.id)}`, `<div class="nw-rvg one"><div class="nw-rv"><dl class="nw-kv">${[['Vendor', `${esc(v.name)} <small class="faint">${esc(v.code)}</small>`], ['Vendor SPOC', esc(v.spoc)], ['Email', esc(v.email)], ['Contact', esc(v.phone)], ['Assigned', ncDT(v.assigned)], ['Due', `${ncDT(v.due)} ${ncIntake(c) === 'Overdue' ? tchip('Overdue', 'bad') : ''}`], ['Status', ncChip(ncIntake(c))], ['Acknowledged', v.ack ? ncDT(v.ack) : 'Not yet'], ['Required documents', v.docs.map(esc).join(', ')], ['Instructions', esc(v.instr || '—')], ['Internal remarks', v.internal ? `${ic('lock', 'sm')} ${esc(v.internal)}` : '—']].map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl></div></div>
   <div class="nw-link-box">${ic('link-2', 'sm')}<span class="mono">${esc(ncVUrl(v))}</span><button class="btn xs" data-act="ncVCopy" data-id="${c.id}">${ic('copy', 'sm')}Copy</button></div>`, { size: 'lg', sub: esc(c.name), foot: `<button class="btn" data-act="closeAll">Close</button><button class="btn primary" data-act="ncVOpen" data-id="${c.id}">${ic('external-link', 'sm')}Open vendor portal</button>` }); };
const ncVHist = (c, a, d = '') => ncEdit(c, x => { x.vendor.hist.unshift({ a, d, at: ncNowIso(), by: emWho() }); ncLog(x, a, d, a.includes('Cancel') ? 'bad' : 'info', 'truck'); });
ACT.ncVNotify = el => { const c = ivCand(el.dataset.id), v = ncRec(c).vendor; ncVHist(c, 'Notification resent (simulated)', `${v.spoc} <${v.email}>`); ncRe(); toast(`Notification queued for ${esc(v.email)} · simulated, not delivered`); };
ACT.ncVRemind = el => { const c = ivCand(el.dataset.id), v = ncRec(c).vendor; ncVHist(c, 'Reminder sent (simulated)', `Due ${ncDay(v.due)}`); ncRe(); toast('Reminder queued · simulated, not delivered'); };
ACT.ncVExtend = el => { const c = ivCand(el.dataset.id), v = ncRec(c).vendor;
  modal('Extend due date', `${field('New due date', `<input class="input" type="date" id="ncVD" min="${ncYmd(new Date())}" value="${ncYmd(Math.max(Date.now(), +new Date(v.due)) + 3 * 864e5)}">`, { req: true, hint: `Currently due ${ncDT(v.due)}` })}<div style="height:10px"></div>${field('Reason', ta({ id: 'ncVDWhy', ph: 'Recorded in the assignment history' }), { req: true })}`, { size: 'sm', sub: `${esc(c.name)} · ${esc(v.name)}`, ok: 'Extend due date', onOk: () => {
    const d = $('#ncVD').value, why = $('#ncVDWhy').value.trim(); if (!d || d < ncYmd(new Date())) { cstErr($('#ncVD'), 'Choose a date from today'); return; } if (why.length < 5) { cstErr($('#ncVDWhy'), 'Give a reason (at least 5 characters)'); return; }
    ncEdit(c, x => { x.vendor.due = new Date(d + 'T18:00').toISOString(); x.vendor.hist.unshift({ a: 'Due date extended', d: `${ncDay(x.vendor.due)} · ${why}`, at: ncNowIso(), by: emWho() }); ncLog(x, 'Vendor due date extended', `${ncDay(x.vendor.due)} · ${why}`, 'info', 'calendar'); });
    closeAll(); ncRe(); toast(`Due date moved to ${ncDay(d)}`); } }); };
ACT.ncVReassign = el => { const c = ivCand(el.dataset.id), v = ncRec(c).vendor;
  modal('Reassign vendor', `${field('New vendor', sel(ncVendors().filter(x => x.id !== v.id).map(x => [x.id, `${x.name} · ${x.type}`]), { id: 'ncVR', ph: 'Select vendor' }), { req: true })}<div style="height:10px"></div>${field('Reason', ta({ id: 'ncVRWhy', ph: 'Recorded in the assignment history' }), { req: true })}<div class="callout warn u-mt-14px">${ic('lock')}<div>The current vendor’s link stops working immediately. Details already entered stay on the case.</div></div>`, { sub: `${esc(c.name)} · currently ${esc(v.name)}`, ok: 'Reassign', onOk: () => {
    const nv = ncVendor($('#ncVR').value), why = $('#ncVRWhy').value.trim(); if (!nv) { cstErr($('#ncVR'), 'Select a vendor'); return; } if (why.length < 5) { cstErr($('#ncVRWhy'), 'Give a reason (at least 5 characters)'); return; }
    ncEdit(c, x => { const o = x.vendor; x.vendor = { ...o, id: nv.id, name: nv.name, code: nv.code, spoc: nv.spoc, email: nv.email, phone: nv.phone, old: [o.tok, ...(o.old || [])], tok: ncTok('VND'), st: 'Assigned', ack: '', assigned: ncNowIso(), hist: [{ a: 'Vendor reassigned', d: `${o.name} → ${nv.name} · ${why}`, at: ncNowIso(), by: emWho() }, ...o.hist] }; ncLog(x, 'Vendor reassigned', `${o.name} → ${nv.name} · ${why}`, 'warn', 'shuffle'); });
    ncAudit('vendor.reassign', `${c.id} → ${nv.name}`, false, why); closeAll(); ncRe(); toast(`Reassigned to ${esc(nv.name)} · new link generated`); } }); };
ACT.ncVCancel = el => { const c = ivCand(el.dataset.id); reasonDlg('Cancel vendor assignment', 'The vendor’s link stops working. The case stays in the Candidate List — assign another vendor or collect documents manually.', 'Cancel assignment', why => {
  if (!why || why.trim().length < 5) { toast('Give a reason (at least 5 characters)', 'warn'); return; }
  ncEdit(c, x => { x.vendor.st = 'Cancelled'; x.vendor.hist.unshift({ a: 'Assignment cancelled', d: why, at: ncNowIso(), by: emWho() }); ncLog(x, 'Vendor assignment cancelled', why, 'bad', 'circle-x'); });
  ncAudit('vendor.assignment.cancel', `${c.id} · ${c.name}`, false, why); ncRe(); toast('Assignment cancelled', 'warn'); }, { danger: true }); };
ACT.ncVView = el => { const c = ivCand(el.dataset.id), r = ncRec(c), v = r.vendor, d = v.data || {};
  const rows = [['Full name', d.name || c.name], ['Date of birth', d.dob ? ncDay(d.dob) : c.dob], ['Gender', d.gender], ['Father’s name', d.father], ['Current address', [d.addr, d.city, d.state, d.pin].filter(Boolean).join(', ')], ['PAN', d.pan ? d.pan.slice(0, 2) + 'XXXX' + d.pan.slice(-4) : ''], ['Aadhaar', d.aad ? 'XXXX XXXX ' + d.aad : ''], ['Alternate mobile', d.alt]];
  modal(`Submitted details · ${esc(c.name)}`, `<div class="nw-rvg one"><div class="nw-rv"><div class="nw-rv-h"><h4>Candidate information</h4><span class="faint small">${v.subAt ? `Submitted ${ncDT(v.subAt)} by ${esc(v.spoc)}` : 'Not submitted yet'}</span></div><dl class="nw-kv">${rows.map(([k, x]) => `<div><dt>${k}</dt><dd>${x ? esc(x) : '<span class="faint">—</span>'}</dd></div>`).join('')}</dl></div>
   <div class="nw-rv"><div class="nw-rv-h"><h4>Consent</h4></div>${v.consent ? `<p>${ic('circle-check', 'sm')} ${esc(v.consent.mode)} · ${ncDT(v.consent.at)} · recorded by ${esc(v.consent.by)}</p>` : '<p class="faint">Not recorded</p>'}</div>
   <div class="nw-rv"><div class="nw-rv-h"><h4>Documents</h4></div>${ncDocRows(r.docs, c.id, { ro: true })}</div></div>`, { size: 'lg', sub: `${esc(v.name)} · ${ncChip(ncIntake(c))}`, foot: `<button class="btn" data-act="closeAll">Close</button>${['Submitted', 'Under Review'].includes(v.st) && ncIntake(c) !== 'Approved' ? `<button class="btn" data-act="ncCorr" data-id="${c.id}">${ic('pencil', 'sm')}Request correction</button>${ncCanApprove() ? `<button class="btn primary" data-act="ncApprove" data-id="${c.id}">${ic('badge-check', 'sm')}Approve submission</button>` : ''}` : ''}` }); };

/* =====================================================================================================
   6 · CASE FILE — header facts + "Intake & documents" and "Remarks" tabs
   ===================================================================================================== */
{ const _case = VIEWS.candidate;
  VIEWS.candidate = () => {
    const t = S.tab.case, mine = t === 'intake' || t === 'remarks';
    if (mine) S.tab.case = 'overview';
    let h = _case();
    if (mine) S.tab.case = t;
    const c = CANDS.find(x => x.id === S.cand); if (!c) return h;
    const r = ncRec(c), st = ncIntake(c), p = ncDocPct(c);
    h = h.replace('<p class="cf-meta">', `<p class="cf-meta">${ncMTag(r.method)}<span class="nw-meta-s">Intake ${ncChip(st)}</span><span class="nw-meta-s">Documents <b>${p}%</b></span><span>Created ${fmtD(c.created)}</span>`);
    const tabsAt = h.indexOf('data-tabs="case"');
    if (tabsAt > -1) { const end = h.indexOf('</button>', tabsAt) + 9; const btns = `<button class="${t === 'intake' ? 'on' : ''}" data-act="tab" data-tab="intake">${ic('badge-check', 'sm')}Intake &amp; documents${st !== 'Approved' ? `<span class="cnt">!</span>` : ''}</button>`; h = h.slice(0, end) + btns + h.slice(end); const lastT = h.indexOf('</div>', h.indexOf('data-tabs="case"')); h = h.slice(0, lastT) + `<button class="${t === 'remarks' ? 'on' : ''}" data-act="tab" data-tab="remarks">${ic('message-circle', 'sm')}Remarks${(r.remarks || []).length ? `<span class="cnt">${r.remarks.length}</span>` : ''}</button>` + h.slice(lastT); }
    if (mine) {
      h = h.replace(/(data-tabs="case"[^>]*>)([\s\S]*?)(<\/div>)/, (m0, a, b, z) => a + b.replace(/class="on"/g, 'class=""').replace(`data-tab="${t}"`, `data-tab="${t}" aria-selected="true"`).replace(`class="" data-act="tab" data-tab="${t}"`, `class="on" data-act="tab" data-tab="${t}"`) + z);
      const i = h.lastIndexOf('<div class="cf-body">'); if (i > -1) h = h.slice(0, i) + `<div class="cf-body">${t === 'intake' ? ncIntakeTab(c) : ncRemarksTab(c)}</div>\n </div>`;
    }
    return h;
  };
}
function ncFlowIdx(c) {
  const r = ncRec(c), st = ncIntake(c);
  if (st === 'Approved') return NC_FLOW[r.method].length;
  if (r.method === 'manual') return { 'Email Received': 0, 'Details Review': 1, 'Candidate Entry': 2, 'Document Upload': 3, 'Correction Required': 3, 'Internal Review': 4 }[st] ?? 3;
  if (r.method === 'invite') return st === 'Invitation Pending' ? 1 : ['Submitted', 'Under Review'].includes(st) ? 3 : 2;
  return st === 'Assigned' ? 1 : ['Submitted', 'Under Review'].includes(st) ? 3 : st === 'Cancelled' ? 1 : 2;
}
function ncFlowHTML(c) {
  const r = ncRec(c), flow = NC_FLOW[r.method], cur = ncFlowIdx(c), st = ncIntake(c), ap = st === 'Approved';
  return `<div class="nw-flow"><div class="nw-flow-h"><div><small>${esc(NC_M[r.method].l)} workflow</small><b>${ncChip(st)}</b></div>${ncAttn(c) ? `<span class="nw-attn on">${ic('bell-ring', 'sm')}${esc(ncAttn(c))}</span>` : ''}</div>
   <ol class="nw-fl">${flow.map((l, k) => `<li class="${k < cur ? 'done' : k === cur ? (['Correction Required', 'Overdue', 'Link Expired', 'Link Revoked', 'Cancelled'].includes(st) ? 'cur bad' : 'cur') : ''}"><i>${k < cur ? ic('check', 'sm') : k + 1}</i><span>${esc(l)}</span></li>`).join('')}</ol>
   <div class="nw-after"><span>${ic(ap ? 'lock-open' : 'lock', 'sm')}${ap ? 'Approved — next in the BGV workflow:' : 'After approval:'}</span><ol>${NC_NEXT.map((l, k) => `<li class="${ap && k <= 1 ? 'on' : ''}">${esc(l)}</li>`).join('')}</ol></div></div>`;
}
function ncTimeline(c) {
  const r = ncRec(c);
  const L = [...(r.log || []).map(e => ({ ...e })), ...(r.method === 'invite' ? ivGet(c).log.map(e => ({ a: e.a, d: e.d, at: e.at, by: e.by, ic: (IV_IC[e.a] || ['', 'history'])[1], tone: (IV_IC[e.a] || [''])[0] })) : []), ...(r.vendor ? r.vendor.hist.map(e => ({ ...e, ic: 'truck', tone: '' })) : [])]
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const seen = new Set(), out = L.filter(e => { const k = e.a + '|' + String(e.at).slice(0, 16); if (seen.has(k)) return false; seen.add(k); return true; });
  return out.length ? `<ol class="nw-tl">${out.slice(0, 60).map(e => `<li class="${e.tone || ''}"><span class="nw-tl-ic">${ic(e.ic || 'history', 'sm')}</span><div><b>${esc(e.a)}</b>${e.d ? `<p>${esc(e.d)}</p>` : ''}<small>${ncDT(e.at)} · ${esc(e.by || 'System')}</small></div></li>`).join('')}</ol>` : empty('No activity yet', 'Changes, submissions and approvals appear here.', 'history');
}
function ncIntakeTab(c) {
  const r = ncRec(c), st = ncIntake(c), ap = st === 'Approved', its = ncItems(c).filter(x => x !== '-' && !x.h && !['openCand', 'ncIntakeGo'].includes(x.act));
  const prim = its.find(x => x.act === 'ncApprove'), rest = its.filter(x => x !== prim);
  const acts = `<div class="nw-acts">${rest.slice(0, 4).map(x => `<button class="btn sm ${x.danger ? 'danger-ghost' : ''}" data-act="${x.act}" ${x.data}>${ic(x.ic, 'sm')}${x.l}</button>`).join('')}${rest.length > 4 ? `<button class="btn sm icon" data-act="ncRowMenu" data-id="${c.id}" aria-label="More actions">${ic('ellipsis', 'sm')}</button>` : ''}${prim ? `<button class="btn sm primary" data-act="ncApprove" data-id="${c.id}">${ic('badge-check', 'sm')}${prim.l}</button>` : !ap && NC_REVIEW.includes(st) && !ncCanApprove() ? `<span class="nw-note">${ic('lock', 'sm')}Approval needs a Team Lead, Manager or Super Admin</span>` : ''}</div>`;
  const corr = (r.corr || []).find(x => x.open) && st === 'Correction Required' ? `<div class="callout bad">${ic('pencil')}<div><b>Correction requested</b> · ${ncDT(r.corr[0].at)} by ${esc(r.corr[0].by)}<br>${esc(r.corr[0].note)}</div></div>` : '';
  const cand = cfSec('Candidate information', cfKv([['Name', esc(c.name)], ['Employee / Ref ID', esc(r.empId || c.ref || '—')], ['Email', esc(c.email)], ['Mobile', esc(c.mobile)], ['Date of birth', c.dob || '—'], ['Gender', esc((r.cand || {}).gender || (r.vendor && r.vendor.data.gender) || '—')], ['Designation', esc((r.cand || {}).desig || '—')], ['Location', esc((r.cand || {}).loc || c.city || '—')], ['Client SPOC', esc((r.cspoc || {}).name || (clientBy(c.client) || {}).spoc || '—')], ['Internal SPOC', esc(r.ispoc || '—')], ['Priority', esc(r.priority || c.priority)], ['Created by', `${esc(ncBy(c))} · ${ncDT(r.at)}`]]));
  let docs;
  if (r.method === 'invite') { const v = ivGet(c), req = (r.form && r.form.reqDocs) || ncReqOfCase(c), sub = v.app === 'Submitted' || ap;
    docs = cfSec('Documents', `<p class="nw-note u-mb-2">${ic('info', 'sm')}Collected through the candidate form · ${v.dp || (sub ? 100 : 0)}% uploaded</p>${ncChecklist(req, () => sub)}`, { sub: 'From the candidate' }); }
  else { const req = ncReq(c, r), edit = !ap && (r.method === 'manual' || ['Cancelled'].includes((r.vendor || {}).st));
    docs = cfSec('Documents', `${edit ? ncDrop(c.id, 'Drag and drop documents here') : ''}<div class="nw-docgrid ${edit ? '' : 'ro'}"><div>${ncDocRows(r.docs, c.id, { ro: !edit, req, none: r.method === 'vendor' ? 'The vendor hasn’t uploaded documents yet.' : 'Upload the documents received for this case.' })}</div><aside>${ncChecklist(req, x => ncHas(r, x))}</aside></div>`, { sub: `${ncDocPct(c)}% complete${r.method === 'vendor' ? ' · uploaded by the vendor' : ''}` }); }
  let side = '';
  if (r.method === 'manual') { const m = r.email; side = cfSec('Email reference', m ? `${cfKv([['Subject', esc(m.subj)], ['Sender', esc(m.from)], ['Received', ncDT(m.at)], ['Reference no.', esc(r.refNo || '—')], ['Received date', r.recv ? ncDay(r.recv) : '—']])}<div class="row tight u-mt-2"><button class="btn sm" data-act="ncMailView" data-id="${m.id}">${ic('mail-open', 'sm')}View original email</button></div>` : `<p class="nw-muted">No email linked to this case.</p>`); }
  if (r.method === 'invite') { const v = ivGet(c), f = r.form || {};
    side = `${ivCard(c)}${cfSec('Form configuration', cfKv([['Link validity', `${f.validity || 7} days`], ['Expires', ivDT(v.exp)], ['Reminders', f.rem && f.rem.on ? `Every ${f.rem.every} days · max ${f.rem.max} · ${(f.rem.ch || []).join(', ')}` : 'Off'], ['Next reminder', f.rem && f.rem.on && v.sentAt && v.app !== 'Submitted' && !ap ? ncDT(new Date(+new Date(v.sentAt) + f.rem.every * 864e5 * Math.max(1, Math.ceil((Date.now() - new Date(v.sentAt)) / (f.rem.every * 864e5)))).toISOString()) + ' <small class="faint">(simulated)</small>' : '—']]))}
     ${cfSec('Invitation history', `<ol class="nw-tl sm">${v.log.slice(0, 12).map(e => `<li><span class="nw-tl-ic">${ic((IV_IC[e.a] || ['', 'history'])[1], 'sm')}</span><div><b>${esc(e.a)}</b>${e.d ? `<p>${esc(e.d)}</p>` : ''}<small>${ivDT(e.at)} · ${esc(e.by)}</small></div></li>`).join('')}</ol>`)}`; }
  if (r.method === 'vendor') { const v = r.vendor;
    side = `${cfSec('Vendor assignment', `${cfKv([['Vendor', `${esc(v.name)} <small class="faint">${esc(v.code)}</small>`], ['SPOC', `${esc(v.spoc)}<br><small class="faint">${esc(v.email)} · ${esc(v.phone)}</small>`], ['Assigned', ncDT(v.assigned)], ['Due', `${ncDT(v.due)}`], ['Status', ncChip(ncIntake(c))], ['Consent', v.consent ? `${esc(v.consent.mode)} · ${ncDay(v.consent.at)}` : tchip('Not recorded', 'warn')], ['Internal remarks', v.internal ? `${ic('lock', 'sm')} ${esc(v.internal)}` : '—']])}<div class="nw-link-box u-mt-2">${ic('link-2', 'sm')}<span class="mono">${esc(v.tok)}</span><button class="btn xs ghost" data-act="ncVCopy" data-id="${c.id}">${ic('copy', 'sm')}Copy</button><button class="btn xs ghost" data-act="ncVOpen" data-id="${c.id}">${ic('external-link', 'sm')}Open</button></div>`)}
     ${cfSec('Vendor assignment history', `<ol class="nw-tl sm">${v.hist.slice(0, 15).map(e => `<li><span class="nw-tl-ic">${ic('truck', 'sm')}</span><div><b>${esc(e.a)}</b>${e.d ? `<p>${esc(e.d)}</p>` : ''}<small>${ncDT(e.at)} · ${esc(e.by)}</small></div></li>`).join('')}</ol>`)}`; }
  return `<div class="nw-it">${cfSec('', `${ncFlowHTML(c)}${acts}`, { cls: 'nw-it-flow' })}${corr}
   <div class="nw-it-g"><div class="nw-it-l">${docs}${cand}</div><div class="nw-it-r">${side}${cfSec('Activity timeline', ncTimeline(c), { sub: 'Every change, submission, message and approval' })}</div></div></div>`;
}
function ncRemarksTab(c) {
  const r = ncRec(c), L = r.remarks || [];
  return cfSec('Remarks', `<form class="nw-rmk" data-form="ncRemark" data-id="${c.id}"><textarea class="textarea" id="ncRmkTx" rows="3" maxlength="500" placeholder="Add an internal remark…" aria-label="New remark"></textarea><div class="row tight"><span class="nw-note">${ic('lock', 'sm')}Internal — never shown to candidates, vendors or clients</span><button class="btn sm primary" type="submit">${ic('plus', 'sm')}Add remark</button></div></form>
   ${L.length ? `<ol class="nw-rmks">${L.map(x => `<li>${av(x.by, 'sm')}<div><b>${esc(x.by)}</b><small>${ncDT(x.at)}</small><p>${esc(x.text)}</p></div></li>`).join('')}</ol>` : empty('No remarks yet', 'Notes added here are kept on the case and in the activity timeline.', 'message-circle')}`, { sub: `${ncPl(L.length, 'remark')}` });
}
ACT.ncRemark = f => { const c = ivCand(f.dataset.id), tx = $('#ncRmkTx').value.trim(); if (tx.length < 2) { toast('Write a remark first', 'warn'); $('#ncRmkTx').focus(); return; } ncEdit(c, r => { (r.remarks = r.remarks || []).unshift({ id: 'rm' + Date.now(), at: ncNowIso(), by: emWho(), text: tx }); ncLog(r, 'Remark added', tx.slice(0, 80), '', 'message-circle'); }); rerender(); toast('Remark added'); };

/* ---------- Mailbox → "Create BGV Case" ---------- */
{ const _f1 = intakeF1; intakeF1 = () => _f1().replace('<button class="btn primary" data-act="createFromMail"', `<button class="btn" data-act="ncFromMail" data-mail="${esc(S.mail)}">${ic('plus', 'sm')}Create BGV Case</button><button class="btn primary" data-act="createFromMail"`); }
ACT.ncFromMail = el => { if (!ncCanCreate()) { toast('Your role can’t create BGV cases', 'warn'); return; } closeAll(true); ncStart('manual', { mail: el.dataset.mail }); go('newcase'); toast('Details imported from the email — review them before creating the case', 'info'); };

/* ---------- Batches: only approved cases can be batched ---------- */
{ const _cr = confirmReady; confirmReady = id => { const c = CANDS.find(x => x.id === id); if (c && !ncApproved(c)) { toast(`${esc(c.name)} hasn’t been approved in intake review yet`, 'bad'); return false; } return _cr(id); }; }
{ const _cb = ACT.createBatch; ACT.createBatch = (...a) => { _cb(...a); $$('.bf-cand').forEach(l => { const c = CANDS.find(x => x.id === l.dataset.id); if (!c || ncApproved(c)) return; l.classList.add('blocked'); l.removeAttribute('draggable'); const cb = l.querySelector('input'); if (cb) { cb.checked = false; cb.dataset.blocked = 'Intake approval'; } const s = l.querySelector('.bt-st'); if (s) { s.className = 'bt-st bad'; s.textContent = 'Intake approval pending'; } if (S.bf) S.bf.pick = S.bf.pick.filter(id => id !== c.id); }); }; }

/* ---------- other tabs: refresh when the vendor portal (another tab) changes something ---------- */
window.addEventListener('storage', e => {
  if (e.key !== NC_KEY) return; NCS = null; CANDS.forEach(c => { if (ncKept(c)) ncApply(c); });
  if (S.route === 'vendorportal') { if (VP.tok && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) ncVpRoute(VP.tok, true); return; }
  if (!$('.modal,.drawer,.menu') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) ncRe();
});

/* =====================================================================================================
   7 · VENDOR PORTAL (/vendor/<token>) — one case, only what the vendor needs
   ===================================================================================================== */
const VP = { tok: '', c: null, i: 0, e: {}, cat: '' };
const NC_VPSTEPS = [['details', 'Candidate details', 'user'], ['docs', 'Documents', 'upload'], ['consent', 'Consent', 'shield-check'], ['review', 'Review & submit', 'send']];
const NC_STATES = typeof IV_STATES !== 'undefined' ? IV_STATES : ['Tamil Nadu', 'Karnataka', 'Kerala', 'Maharashtra', 'Telangana', 'Delhi'];
function ncVpFind(tok) { for (const c of CANDS) { const r = ncRec(c); if (r.method !== 'vendor' || !r.vendor) continue; if (r.vendor.tok === tok) return { c, r }; if ((r.vendor.old || []).includes(tok)) return { c, r, old: true }; } return null; }
const ncVpShell = inner => `<div class="vp" id="vp"><header class="vp-top"><div class="vp-w"><span class="sq-logo" role="img" aria-label="Square by VHRS"></span><span class="vp-tt"><b>Vendor Portal</b><small>Background verification · Voltech HR Services</small></span>${VP.c ? `<span class="vp-who">${ic('truck', 'sm')}${esc(ncRec(VP.c).vendor.name)}</span>` : ''}</div></header><main class="vp-w vp-main" id="vpMain">${inner}</main><footer class="vp-foot"><div class="vp-w">${ic('lock', 'sm')}Secure case-specific link · only this case is visible · Prototype — notifications are simulated</div></footer></div>`;
const ncVpMsg = (i, t, p) => ncVpShell(`<section class="vp-msg"><span class="vp-msg-ic">${ic(i)}</span><h1>${t}</h1><p>${p}</p></section>`);
function ncVpRoute(tok, keep) {
  S.route = 'vendorportal'; closeAll(true); document.title = 'Vendor Portal · Square';
  const hit = ncVpFind(tok); VP.tok = tok;
  if (!hit) { VP.c = null; $('#root').innerHTML = ncVpMsg('link-2', 'This link isn’t valid', 'Check that you copied the whole link, or ask the Voltech BGV team for a new one.'); return; }
  if (hit.old) { VP.c = null; $('#root').innerHTML = ncVpMsg('lock', 'This link no longer works', 'The case has been reassigned. Contact the Voltech BGV team if you think this is a mistake.'); return; }
  VP.c = hit.c; if (!keep) { VP.i = 0; VP.e = {}; }
  const v = hit.r.vendor;
  if (v.st === 'Cancelled') { $('#root').innerHTML = ncVpMsg('circle-x', 'This assignment was cancelled', 'You no longer have access to this case. No further action is needed.'); return; }
  if (new Date(v.due) < new Date(Date.now() - 14 * 864e5) && !['Submitted', 'Under Review', 'Approved'].includes(v.st)) { $('#root').innerHTML = ncVpMsg('clock', 'This link has expired', 'The submission window closed more than 14 days ago. Ask the Voltech BGV team to extend the due date.'); return; }
  ncVpPaint();
}
function ncVpPaint() {
  const c = VP.c; if (!c) return; const r = ncRec(c), v = r.vendor, cu = cstByCode(c.client), st = ncIntake(c), d = v.data || {};
  const ro = ['Submitted', 'Under Review', 'Approved'].includes(v.st) || st === 'Approved';
  const head = `<section class="vp-case"><div class="vp-case-l">${av(c.name, 'lg')}<div><small>Case ${esc(c.id)}</small><h1>${esc(c.name)}</h1><p>${esc(cu ? cu.name : (clientBy(c.client) || {}).name || c.client)} · ${esc(c.mobile)} · ${esc(c.email)}</p></div></div>
   <dl class="vp-facts"><div><dt>Status</dt><dd>${ncChip(st === 'Approved' ? 'Approved' : v.st === 'Assigned' && st === 'Overdue' ? 'Overdue' : st)}</dd></div><div><dt>Due</dt><dd class="${st === 'Overdue' ? 'bad' : ''}">${ncDT(v.due)}</dd></div><div><dt>Documents</dt><dd>${v.docs.filter(x => ncHas(r, x)).length} of ${v.docs.length}</dd></div></dl></section>`;
  if (!v.ack) { $('#root').innerHTML = ncVpShell(`${head}<section class="vp-card"><h2>New assignment</h2><p class="faint">Review the assignment and acknowledge it to start.</p>
     <dl class="nw-kv">${[['Assigned on', ncDT(v.assigned)], ['Submit by', ncDT(v.due)], ['Documents to collect', v.docs.map(esc).join(', ')], ['Instructions', esc(v.instr || '—')]].map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl>
     <div class="vp-acts"><button class="btn primary" data-act="ncVpAck">${ic('circle-check', 'sm')}Acknowledge assignment</button></div></section>`); return; }
  if (ro) { $('#root').innerHTML = ncVpShell(`${head}<section class="vp-card vp-done"><span class="vp-msg-ic ok">${ic('circle-check')}</span><h2>${st === 'Approved' ? 'Approved by the BGV team' : 'Submitted — thank you'}</h2><p>${st === 'Approved' ? 'This case is complete. No further action is needed.' : `Submitted on ${ncDT(v.subAt)}. The BGV team is reviewing it — you’ll be notified if anything needs correcting.`}</p><p class="faint small">Reference ${esc(c.id)} · this link can’t be used to submit again.</p></section>`); return; }
  const corr = st === 'Correction Required' && (r.corr || [])[0] ? `<div class="callout bad">${ic('pencil')}<div><b>Correction requested</b> · ${ncDT(r.corr[0].at)}<br>${esc(r.corr[0].note)}</div></div>` : '';
  const S2 = NC_VPSTEPS, k = S2[VP.i][0], E = VP.e, F = (key, l, inner, o = {}) => `<div class="field ${o.full ? 'full' : ''} ${E[key] ? 'bad' : ''}"><label for="vp_${key}">${l}${o.req ? ' <span class="req">*</span>' : ''}</label>${inner}${E[key] ? `<span class="err" role="alert">${esc(E[key])}</span>` : ''}</div>`;
  const I = (key, o = {}) => `<input class="input" id="vp_${key}" data-vpf="${key}" type="${o.t || 'text'}" value="${esc(d[key] ?? (key === 'name' ? c.name : ''))}" placeholder="${esc(o.ph || '')}" ${o.attr || ''} ${E[key] ? 'aria-invalid="true"' : ''}>`;
  let body = '';
  if (k === 'details') body = `<div class="form-grid">${F('name', 'Full name (as per ID)', I('name'), { req: 1 })}${F('dob', 'Date of birth', I('dob', { t: 'date', attr: `max="${ncYmd(new Date())}"` }), { req: 1 })}
    ${F('gender', 'Gender', `<select class="select" id="vp_gender" data-vpf="gender"><option value="">Select</option>${['Female', 'Male', 'Non-binary', 'Prefer not to say'].map(x => `<option ${d.gender === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}${F('father', 'Father’s name', I('father'), { req: 1 })}
    ${F('addr', 'Current address', `<textarea class="textarea" id="vp_addr" data-vpf="addr" rows="2">${esc(d.addr || '')}</textarea>`, { req: 1, full: 1 })}${F('city', 'City', I('city'), { req: 1 })}
    ${F('state', 'State', `<select class="select" id="vp_state" data-vpf="state"><option value="">Select</option>${NC_STATES.map(x => `<option ${d.state === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`, { req: 1 })}${F('pin', 'PIN code', I('pin', { attr: 'inputmode="numeric" maxlength="6"' }), { req: 1 })}
    ${F('pan', 'PAN', I('pan', { ph: 'ABCDE1234F', attr: 'maxlength="10" style="text-transform:uppercase"' }))}${F('aad', 'Aadhaar — last 4 digits', I('aad', { attr: 'inputmode="numeric" maxlength="4"' }))}${F('alt', 'Alternate mobile', I('alt', { t: 'tel' }))}</div>`;
  if (k === 'docs' && !VP.cat) VP.cat = v.docs.find(x => !ncHas(r, x)) || v.docs[0] || 'Other';
  if (k === 'docs') body = `<div class="vp-dcat">${F('cat', 'Upload as', `<select class="select" id="vp_cat" data-vpcat="1">${v.docs.map(x => `<option ${VP.cat === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}<option ${VP.cat === 'Other' ? 'selected' : ''}>Other</option></select>`)}</div>${ncDrop('vp')}<div class="nw-docgrid"><div>${ncDocRows(r.docs, 'vp', { req: v.docs, none: 'Choose a document type, then upload.' })}</div><aside>${ncChecklist(v.docs, x => ncHas(r, x))}</aside></div>${E.docs ? `<p class="err">${esc(E.docs)}</p>` : ''}`;
  if (k === 'consent') { const cs = d.cs || {}; body = `<div class="form-grid">${F('csMode', 'How consent was taken', `<select class="select" id="vp_csMode" data-vpf="csMode"><option value="">Select</option>${['Signed consent form', 'Digital OTP confirmation', 'Email confirmation from candidate'].map(x => `<option ${d.csMode === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`, { req: 1 })}${F('csDate', 'Date consent was given', I('csDate', { t: 'date', attr: `max="${ncYmd(new Date())}"` }), { req: 1 })}</div>
    ${d.csMode === 'Signed consent form' ? `<p class="nw-note u-mt-2">${ic('info', 'sm')}Upload the signed form on the Documents step as “Consent form”. ${ncHas(r, 'Consent form') ? tchip('Uploaded', 'ok') : tchip('Not uploaded', 'warn')}</p>` : ''}
    <label class="nw-cbx big ${E.csOk ? 'bad' : ''}"><input type="checkbox" data-vpf="csOk" ${d.csOk ? 'checked' : ''}>I confirm the candidate gave informed consent for background verification, and the details and documents collected are true copies of the originals.</label>${E.csOk ? `<p class="err">${esc(E.csOk)}</p>` : ''}`; }
  if (k === 'review') body = `<div class="nw-rvg one"><div class="nw-rv"><div class="nw-rv-h"><h4>Candidate details</h4><button class="btn xs ghost" data-act="ncVpGo" data-i="0">${ic('pencil', 'sm')}Edit</button></div><dl class="nw-kv">${[['Name', d.name || c.name], ['Date of birth', d.dob ? ncDay(d.dob) : ''], ['Father’s name', d.father], ['Address', [d.addr, d.city, d.state, d.pin].filter(Boolean).join(', ')], ['PAN', d.pan], ['Aadhaar (last 4)', d.aad]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b ? esc(b) : '<span class="faint">—</span>'}</dd></div>`).join('')}</dl></div>
    <div class="nw-rv"><div class="nw-rv-h"><h4>Documents</h4><button class="btn xs ghost" data-act="ncVpGo" data-i="1">${ic('pencil', 'sm')}Edit</button></div>${ncChecklist(v.docs, x => ncHas(r, x))}</div>
    <div class="nw-rv"><div class="nw-rv-h"><h4>Consent</h4><button class="btn xs ghost" data-act="ncVpGo" data-i="2">${ic('pencil', 'sm')}Edit</button></div><p>${d.csMode ? `${esc(d.csMode)} · ${d.csDate ? ncDay(d.csDate) : ''}` : '<span class="faint">Not recorded</span>'}</p></div></div>`;
  $('#root').innerHTML = ncVpShell(`${head}${corr}
   <nav class="ncw-steps vp-steps" aria-label="Progress"><ol>${S2.map(([kk, l], i) => `<li class="${i < VP.i ? 'done' : i === VP.i ? 'cur' : ''}"><button type="button" data-act="ncVpGo" data-i="${i}" ${i === VP.i ? 'aria-current="step"' : ''}><i>${i < VP.i ? ic('check', 'sm') : i + 1}</i><span><small>Step ${i + 1}</small>${l}</span></button></li>`).join('')}</ol></nav>
   <section class="vp-card"><h2 id="vpH" tabindex="-1">${S2[VP.i][1]}</h2>${body}</section>
   ${v.instr ? `<details class="vp-instr"><summary>${ic('info', 'sm')}Assignment instructions</summary><p>${esc(v.instr)}</p></details>` : ''}
   <div class="vp-bar"><button class="btn" data-act="ncVpDraft">${ic('file-text', 'sm')}Save draft</button><span class="grow"></span>${VP.i ? `<button class="btn" data-act="ncVpGo" data-i="${VP.i - 1}">${ic('arrow-left', 'sm')}Back</button>` : ''}${k === 'review' ? `<button class="btn primary" data-act="ncVpSubmit" id="vpSubmit">${ic('send', 'sm')}Submit to BGV team</button>` : `<button class="btn primary" data-act="ncVpNext">Continue${ic('arrow-right', 'sm')}</button>`}</div>`);
}
function ncVpCheck(k) {
  const c = VP.c, r = ncRec(c), d = r.vendor.data || {}, e = {}, today = ncYmd(new Date());
  if (k === 'details') {
    if (!String(d.name ?? c.name).trim()) e.name = 'Enter the full name';
    if (!d.dob) e.dob = 'Enter the date of birth'; else if (d.dob > today) e.dob = 'Can’t be in the future';
    if (!String(d.father || '').trim()) e.father = 'Enter the father’s name';
    if (!String(d.addr || '').trim()) e.addr = 'Enter the current address';
    if (!String(d.city || '').trim()) e.city = 'Enter the city'; if (!d.state) e.state = 'Select the state';
    if (!/^\d{6}$/.test(d.pin || '')) e.pin = 'Enter a 6-digit PIN code';
    if (d.pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(String(d.pan).toUpperCase())) e.pan = 'Enter a valid PAN (e.g. ABCDE1234F)';
    if (d.aad && !/^\d{4}$/.test(d.aad)) e.aad = 'Enter the last 4 digits only';
    if (d.alt && !cstPhoneOk(d.alt)) e.alt = 'Enter a valid 10-digit mobile number';
  }
  if (k === 'docs') { const miss = r.vendor.docs.filter(x => !ncHas(r, x)); if (miss.length) e.docs = `Still needed: ${miss.join(', ')}`; }
  if (k === 'consent') { if (!d.csMode) e.csMode = 'Select how consent was taken'; if (!d.csDate) e.csDate = 'Enter the date'; else if (d.csDate > today) e.csDate = 'Can’t be in the future'; if (!d.csOk) e.csOk = 'Confirm the declaration'; if (d.csMode === 'Signed consent form' && !ncHas(r, 'Consent form')) e.csMode = 'Upload the signed consent form on the Documents step'; }
  return e;
}
const ncVpSet = (k, v) => { const c = VP.c; const r = ncStore().cases[c.id] || ncEdit(c, () => { }); r.vendor.data = { ...(r.vendor.data || {}), [k]: v }; r.upd = ncNowIso(); ncSave(); };
document.addEventListener('input', e => { const t = e.target; if (!t.dataset || !t.dataset.vpf || S.route !== 'vendorportal') return; if (t.type === 'checkbox') return; ncVpSet(t.dataset.vpf, t.dataset.vpf === 'pan' ? t.value.toUpperCase() : t.value); if (VP.e[t.dataset.vpf]) { delete VP.e[t.dataset.vpf]; const f = t.closest('.field'); f && f.classList.remove('bad'); f && f.querySelector('.err')?.remove(); } });
document.addEventListener('change', e => { const t = e.target; if (!t.dataset || S.route !== 'vendorportal') return; if (t.dataset.vpf) { ncVpSet(t.dataset.vpf, t.type === 'checkbox' ? t.checked : t.value); if (t.dataset.vpf === 'csMode' || t.type === 'checkbox') { delete VP.e[t.dataset.vpf]; ncVpPaint(); } } if (t.dataset.vpcat) VP.cat = t.value; });
/* vendor portal keeps the app's shortcuts out */
document.addEventListener('keydown', e => { if (S.route === 'vendorportal' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && (e.key.length === 1 || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'))) e.stopImmediatePropagation(); }, true);
const ncVpH = () => setTimeout(() => { $('#vpH')?.focus(); window.scrollTo({ top: 0 }); }, 0);
ACT.ncVpAck = () => { const c = VP.c; ncEdit(c, r => { r.vendor.ack = ncNowIso(); r.vendor.st = 'Acknowledged'; r.vendor.hist.unshift({ a: 'Assignment acknowledged', d: '', at: ncNowIso(), by: r.vendor.spoc }); ncLog(r, 'Vendor acknowledged the assignment', r.vendor.name, 'ok', 'circle-check', r.vendor.spoc); }); VP.i = 0; ncVpPaint(); toast('Assignment acknowledged'); };
ACT.ncVpGo = el => { const i = +el.dataset.i; if (i > VP.i) { for (let k = VP.i; k < i; k++) { const e = ncVpCheck(NC_VPSTEPS[k][0]); if (Object.keys(e).length) { VP.i = k; VP.e = e; ncVpPaint(); toast('Please complete the highlighted fields', 'warn'); return; } } } VP.i = i; VP.e = {}; ncVpPaint(); ncVpH(); };
ACT.ncVpNext = () => { const e = ncVpCheck(NC_VPSTEPS[VP.i][0]); if (Object.keys(e).length) { VP.e = e; ncVpPaint(); const t = $('#vpMain .field.bad input,#vpMain .field.bad select,#vpMain .field.bad textarea,#vpMain .nw-cbx.bad input'); t && t.focus(); toast('Please complete the highlighted fields', 'warn'); return; } ncVpProgress(); VP.i++; VP.e = {}; ncVpPaint(); ncVpH(); };
function ncVpProgress() { const c = VP.c, r = ncRec(c); if (['Acknowledged', 'Assigned', 'In Progress', 'Document Pending'].includes(r.vendor.st)) { const det = !Object.keys(ncVpCheck('details')).length, docs = !Object.keys(ncVpCheck('docs')).length; const ns = det && !docs ? 'Document Pending' : 'In Progress'; if (ns !== r.vendor.st) ncEdit(c, x => { x.vendor.st = ns; }); } }
ACT.ncVpDraft = el => { el.disabled = true; el.setAttribute('aria-busy', 'true'); setTimeout(() => { ncVpProgress(); ncEdit(VP.c, r => { r.vendor.hist.unshift({ a: 'Draft saved', d: '', at: ncNowIso(), by: r.vendor.spoc }); }); ncVpPaint(); toast('Draft saved — you can continue later with the same link'); }, 300); };
ACT.ncVpSubmit = el => {
  if (el.disabled) return; const c = VP.c, r = ncRec(c);
  if (['Submitted', 'Under Review', 'Approved'].includes(r.vendor.st)) { toast('Already submitted', 'info'); ncVpPaint(); return; }
  for (let i = 0; i < 3; i++) { const e = ncVpCheck(NC_VPSTEPS[i][0]); if (Object.keys(e).length) { VP.i = i; VP.e = e; ncVpPaint(); toast(`Complete step ${i + 1} — ${NC_VPSTEPS[i][1]}`, 'warn'); return; } }
  el.disabled = true; el.setAttribute('aria-busy', 'true');
  setTimeout(() => { const d = r.vendor.data;
    ncEdit(c, x => { x.vendor.st = 'Submitted'; x.vendor.subAt = ncNowIso(); x.vendor.consent = { mode: d.csMode, at: new Date(d.csDate + 'T10:00').toISOString(), by: x.vendor.spoc }; (x.corr || []).forEach(k => { k.open = false; }); x.vendor.hist.unshift({ a: 'Vendor submitted details', d: ncPl(x.docs.length, 'document'), at: ncNowIso(), by: x.vendor.spoc }); ncLog(x, 'Vendor submission received', `${x.vendor.name} · ${ncPl(x.docs.length, 'document')}`, 'ok', 'send', x.vendor.spoc); ncLog(x, 'Consent recorded', `${d.csMode} · ${ncDay(d.csDate)}`, 'ok', 'shield-check', x.vendor.spoc); });
    ncVpPaint(); toast('Submitted to the BGV team'); }, 500);
};
