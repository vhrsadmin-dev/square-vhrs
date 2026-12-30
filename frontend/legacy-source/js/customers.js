/* =====================================================================================================
   CLIENTS — client master with client-specific packages built from Form Templates.
   Routes: #customers (list) · #customer (details, S.custId). Add / edit client is a popup (cstForm).
   Billing type per client: 'package' (bundles of form templates at a fixed price), 'check' (individual
   checks, each with its own rate — e.g. a client who orders only a Residence Address Check) or 'both'.
   Packages combine ACTIVE verification form templates (Master Setup → Form Templates) with an amount.
   BGV case creation (ACT.newCand) picks a client → package → templates + amount + report format, and
   stores a SNAPSHOT on the case, so later package edits never change existing cases or their agreed price.
   Persistence: MySQL table client_master through /api/client-master (one row per client, agreements in client_files, up to 10 MB).
   The stand-alone HTML preview uses browser storage.
   ===================================================================================================== */
Object.assign(ICONS, {
  'handshake': '<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/>',
  'power': '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
  'file': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  'image': '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  'cloud-upload': '<path d="M12 13v8"/><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="m8 17 4-4 4 4"/>',
  'package-plus': '<path d="M16 16h6"/><path d="M19 13v6"/><path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14"/><path d="m7.5 4.27 9 5.15"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" x2="12" y1="22" y2="12"/>',
});

/* ---------- navigation: Master Setup → Client Master (menu entry: NAV in index.html) ---------- */
TITLES.customer = ['Client details', 'User Management'];
/* sub-pages are allowed for anyone who can open the Clients list (hooked into allowed() in index.html) */
const cstRouteOk = r => r === 'customer' && navFor().some(g => g.items.some(i => i[0] === 'users')) && (typeof umCan !== 'function' || umCan('clients'));   // not for people who only have Team Changes

/* ---------- store ---------- */
const CST_KEY = 'sq.customers.v1', CST_FILES = 'sq.customers.files.v1', CST_INLINE_MAX = 1.5 * 1048576;
const CST_FILE_OK = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
const CST_FILE_MAX = 10 * 1048576;
const CST_MEM = {};              // agreement key → { url, file } for this session
let CST = null;
const cstNow = () => new Date().toISOString();
const cstWho = () => (typeof ftWho === 'function' ? ftWho() : 'Arun Prakash');
const cstUid = p => p + '_' + Math.random().toString(36).slice(2, 9);
function cstStore() {
  if (CST) return CST;
  try { const j = JSON.parse(localStorage.getItem(CST_KEY) || 'null'); if (j && Array.isArray(j.list)) { CST = j; CST.list.forEach(cstSyncPrimary); cstSnap(); return CST; } } catch (_) { }
  CST = cstLive() ? { v: 1, seq: 0, cseq: 2600, list: [] } : cstSeed(); cstSave(); return CST;
}
/* ---------- saving (live app) ----------
   Every client is one row in MySQL (client_master); the server also writes the short record every other screen uses (table clients,
   the CLIENTS list). Only the clients that changed are sent. Without a server (stand-alone HTML preview) browser storage is used. */
const cstLive = () => !!(window.SQ_BRIDGE && SQ_BRIDGE.user);
const CST_SENT = new Map(), CST_BUSY = new Map(), CST_UP = new Set();      // id → what the server has · id → running save · uploaded agreement files
const cstSnap = () => { if (cstLive() && CST) CST.list.forEach(c => { if (!CST_SENT.has(c.id)) CST_SENT.set(c.id, JSON.stringify(c)); }); };
async function cstPut(c, isNew, login) {
  const r = await SQ_BRIDGE.api(`/client-master/${isNew ? 'new' : encodeURIComponent(c.id)}`, { method: 'PUT', body: { client: c, ...(login ? { login } : {}) } });
  c.id = r.client.id; c.rev = r.client.rev;
  if (r.oldCode && r.oldCode !== c.code) { const i = CLIENTS.findIndex(x => x.code === r.oldCode); if (i >= 0) CLIENTS.splice(i, 1); if (CLIENT_CHECKS[r.oldCode]) { CLIENT_CHECKS[c.code] = CLIENT_CHECKS[r.oldCode]; delete CLIENT_CHECKS[r.oldCode]; } }
  if (SQ_BRIDGE.merge) SQ_BRIDGE.merge('CLIENTS', [r.record]);              // the new client is in every list and picker at once
  CST_SENT.set(c.id, JSON.stringify(c));
  const a = c.agreement, m = a && CST_MEM[a.key];
  if (m && !CST_UP.has(a.key)) {
    const data = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => no(new Error('Could not read the agreement file')); f.readAsDataURL(m.file); });
    try { await SQ_BRIDGE.api(`/client-master/${encodeURIComponent(c.id)}/agreement`, { method: 'PUT', body: { key: a.key, name: a.name, data } }); CST_UP.add(a.key); } catch (e) { toast(`${esc(c.name)} is saved, but the agreement was not uploaded: ${esc(e.message)}`, 'bad'); }
  }
  return c;
}
/* changes made outside the client form (status, packages, price approvals, cases): sent one after another per client */
function cstPushChanged() {
  CST.list.forEach(c => {
    if (CST_SENT.get(c.id) === JSON.stringify(c)) return;
    const p = (CST_BUSY.get(c.id) || Promise.resolve()).then(async () => {
      if (CST_SENT.get(c.id) === JSON.stringify(c)) return;
      try { await cstPut(c, false); } catch (e) {
        const old = CST_SENT.get(c.id); if (old) { Object.keys(c).forEach(k => delete c[k]); Object.assign(c, JSON.parse(old)); }
        toast(`Not saved: ${esc(e.message)}`, 'bad'); if (['users', 'customer'].includes(S.route)) rerender();
      }
    });
    CST_BUSY.set(c.id, p);
  });
}
function cstSave() {
  if (cstLive()) { cstPushChanged(); return true; }
  return cstSaveLocal();
}
function cstSaveLocal() { try { localStorage.setItem(CST_KEY, JSON.stringify(CST)); return true; } catch (_) { toast('Could not save — this browser’s storage is full.', 'bad'); return false; } }
const cstAll = () => cstStore().list;
/* contacts[]: any number, exactly one SPOC (stored as primary). contact / phone / email mirror the SPOC.
   Every contact has a designation; c.ispoc is our internal SPOC (a user id from USERS). */
const CST_DEMO = { ZTX: ['HR Manager', 'U05'], MRB: ['Head – Talent Acquisition', 'U06'], BPB: ['HR Business Partner', 'U05'], KVL: ['Admin Manager', 'U03'], ORH: ['Nursing HR Lead', 'U06'], CFT: ['People Operations Manager', 'U03'], NGR: ['HR Executive', 'U05'], SLT: ['Recruitment Lead', 'U06'] };
const cstInternalUsers = () => (typeof USERS !== 'undefined' ? USERS : []).filter(u => !/client/i.test(u.role) && !/^Inactive/.test(u.status));
const cstUserBy = id => (typeof USERS !== 'undefined' ? USERS : []).find(u => u.id === id);
/* packages saved before the old sample templates were replaced: relink them to the check forms by package name;
   a report format whose template no longer exists is cleared so it can be picked again */
const CST_PKG_SETS = { 'Basic Verification': ['id', 'addr'], 'Standard Verification': ['id', 'addr', 'emp', 'edu'], 'BFSI Standard': ['id', 'addr', 'emp', 'edu'], 'Fintech Core': ['id', 'emp', 'edu'], Fresher: ['id', 'addr', 'edu'], Experienced: ['id', 'addr', 'emp', 'edu'], 'Night-shift Supervisor': ['id', 'addr', 'emp'] };
function cstRepairTpls(c) {
  if (typeof ftStore !== 'function') return;
  const live = id => { const t = cstTpl(id); return !!(t && t.status === 'Active'); };
  if (c.report && !cstTpl(c.report)) c.report = '';
  if (!c.report) { const R = cstTpls('Report') || []; if (R.length === 1) c.report = R[0].id; }   // only one report format exists: use it
  const by = n => (ftStore().list.find(t => t.name === n && t.status === 'Active') || {}).id;
  const T = { id: by('Identity Check'), addr: by('Residence Address Check'), emp: by('Employment Check'), edu: by('Education Check') };
  (c.packages || []).forEach(p => {
    if (p.tpls.length && p.tpls.every(live)) return;
    const set = /premium/i.test(p.name) ? (cstTpls() || []).filter(t => t.scope !== 'Client').map(t => t.id) : (CST_PKG_SETS[p.name] || ['id', 'addr', 'emp', 'edu']).map(k => T[k]).filter(Boolean);
    p.tpls = set.length ? set : p.tpls.filter(live);
  });
}
/* sample per-check client: orders only the Residence Address Check */
function cstDemoRates() { try { const t = ftStore().list.find(x => x.name === 'Residence Address Check' && x.status === 'Active'); return t ? [{ tpl: t.id, svc: 'ADDRP', amount: '650' }] : []; } catch (_) { return []; } }
function cstSyncPrimary(c) {
  if (!Array.isArray(c.contacts) || !c.contacts.length) c.contacts = [{ id: cstUid('ct'), name: c.contact || '', phone: c.phone || '', email: c.email || '', primary: true }];
  if (c.contacts.filter(x => x.primary).length !== 1) c.contacts.forEach((x, i) => { x.primary = i === 0; });
  c.contacts.forEach(x => { if (x.designation == null) x.designation = x.primary ? (CST_DEMO[c.code] ? CST_DEMO[c.code][0] : '') : ({ accounts: 'Finance Manager', compliance: 'Compliance Officer', ta: 'Talent Acquisition Lead' }[String(x.email || '').split('@')[0]] || ''); });   // sample data saved before designations existed
  if (c.ispoc == null) c.ispoc = CST_DEMO[c.code] ? CST_DEMO[c.code][1] : '';
  cstRepairTpls(c);
  if (!c.billing) { c.billing = c.pkgOn ? 'package' : 'check'; if (!Array.isArray(c.rates)) c.rates = c.code === 'KVL' ? cstDemoRates() : []; }   // saved before billing types existed
  if (!Array.isArray(c.rates)) c.rates = [];
  c.pkgOn = c.billing !== 'check';
  const p = c.contacts.find(x => x.primary); c.contact = p.name; c.phone = p.phone; c.email = p.email; return c;
}
const cstBy = id => cstAll().find(c => c.id === id);
const cstByCode = code => cstAll().find(c => c.code === code);
function cstLog(c, act, detail = '') { c.log.unshift({ id: cstUid('lg'), at: cstNow(), by: cstWho(), act, detail }); if (c.log.length > 300) c.log.length = 300; c.modified = cstNow(); }
const cstNextId = () => { const s = cstStore(); s.seq = (s.seq || 0) + 1; return 'CUS-' + String(s.seq).padStart(4, '0'); };
const cstNextCase = () => { const s = cstStore(); s.cseq = (s.cseq || 2600) + 1; return 'BGV-' + s.cseq; };

/* ---------- Form Templates (live, from Master Setup → Form Templates) ---------- */
function cstTpls(kind = 'Verification', code = null) {
  try {
    /* client-specific templates are offered only to that client (never to a client without a code yet) */
    return ftStore().list.filter(t => t.status === 'Active' && t.purpose === kind && (t.scope !== 'Client' || (!!code && (t.clients || []).includes(code))))
      .sort((a, b) => ckTplRank(a) - ckTplRank(b) || a.name.localeCompare(b.name));   // catalogue order
  } catch (_) { return null; }    // null = templates could not be loaded (error state)
}
const cstTpl = id => { try { return ftBy(id) || null; } catch (_) { return null; } };
/* template ids in catalogue order (checks are shown in this order everywhere) */
const cstIds = ids => { const r = new Map(ids.map(id => [id, ckTplRank(cstTpl(id))])); return [...ids].sort((a, b) => r.get(a) - r.get(b) || cstTplName(a).localeCompare(cstTplName(b))); };
const cstTplName = id => cstTpl(id)?.name || 'Removed template';
const cstTplVer = t => { try { return (ftLive(t) || {}).v || t.version; } catch (_) { return t.version; } };
const cstReportName = id => id ? (cstTpl(id)?.name || 'Removed report format') : '—';

/* ---------- seed: clients mirror the existing clients; sample packages for a few ---------- */
function cstSeed() {
  CST = { v: 1, seq: 0, cseq: 2600, list: [] };
  const by = n => { try { return ftStore().list.find(t => t.name === n && t.status === 'Active'); } catch (_) { return null; } };
  const T = { id: by('Identity Check'), addr: by('Residence Address Check'), emp: by('Employment Check'), edu: by('Education Check') };
  const ids = (...k) => k.map(x => T[x]?.id).filter(Boolean);
  const allVer = () => (cstTpls() || []).filter(t => t.scope !== 'Client').map(t => t.id);
  const rep = n => by(n)?.id || ((cstTpls('Report') || [])[0] || {}).id || '';
  const pk = (name, tpls, amount, status = 'Active') => ({ id: cstUid('pk'), name, tpls, amount: String(amount), status, created: cstNow(), modified: cstNow(), by: cstWho() });
  const plan = {
    ZTX: [true, 'Consolidated BGV Report', () => [pk('Basic Verification', ids('id', 'addr'), 750), pk('Standard Verification', ids('id', 'addr', 'emp', 'edu'), 1500), pk('Premium Verification', allVer(), 2500)], 'ZTX_Master_Services_Agreement_2025.pdf'],
    MRB: [true, 'Individual Verification Report', () => [pk('BFSI Standard', ids('id', 'addr', 'emp', 'edu'), 1800), pk('BFSI Premium', allVer(), 2900)], 'Meridian_BGV_Agreement_v3.pdf'],
    CFT: [true, 'Individual Verification Report', () => [pk('Fintech Core', ids('id', 'emp', 'edu'), 1200)], 'Coromandel_Fintech_MSA.pdf'],
    BPB: [true, 'Consolidated BGV Report', () => [pk('Fresher', ids('id', 'addr', 'edu'), 900), pk('Experienced', ids('id', 'addr', 'emp', 'edu'), 1400), pk('Night-shift Supervisor', ids('id', 'addr', 'emp'), 1100, 'Inactive')], ''],
    KVL: [false, 'Consolidated BGV Report', () => [], 'Kaveri_Logistics_Agreement.pdf'],
    ORH: [false, 'Individual Verification Report', () => [], ''],
    NGR: [false, 'Consolidated BGV Report', () => [], ''],
    VLM: [false, 'Consolidated BGV Report', () => [], ''],
  };
  const city = { Karnataka: 'Bengaluru', Maharashtra: 'Mumbai', 'Tamil Nadu': 'Chennai', Telangana: 'Hyderabad', Kerala: 'Kochi' };
  CLIENTS.forEach((cl, i) => {
    const p = plan[cl.code] || [false, 'Consolidated BGV Report', () => [], ''];
    const at = new Date(Date.now() - (90 - i * 9) * 864e5).toISOString();
    const c = {
      id: cstNextId(), name: cl.name, code: cl.code, contact: cl.spoc, phone: `+91 98${String(41000000 + i * 1357913).slice(0, 3)} ${String(10000 + i * 7919).slice(0, 5)}`,
      email: cl.email, address: `${12 + i * 7}, ${['Residency Road', 'Bandra Kurla Complex', 'Anna Salai', 'HITEC City', 'MG Road', 'OMR', 'Infopark Phase 2', 'Sipcot Industrial Estate'][i % 8]}, ${city[cl.state] || 'Chennai'}, ${cl.state}`,
      report: rep(p[1]), agreement: p[3] ? { key: cstUid('ag'), name: p[3], size: 412000 + i * 51000, type: 'application/pdf', at, by: 'Meena Raghavan', sample: true } : null,
      pkgOn: p[0], billing: p[0] ? 'package' : 'check', rates: cl.code === 'KVL' ? cstDemoRates() : [], packages: p[2](), status: cl.status === 'Active' ? 'Active' : 'Inactive', created: at, modified: at, by: 'Meena Raghavan', log: [], cases: [],
    };
    const extra = { ZTX: ['Kiran Desai', 'Finance & invoices', 'accounts'], MRB: ['Farah Siddiqui', 'Compliance', 'compliance'], BPB: ['Joel Mathews', 'Talent acquisition', 'ta'] }[cl.code];
    c.contacts = [{ id: cstUid('ct'), name: c.contact, designation: (CST_DEMO[cl.code] || ['HR Manager'])[0], phone: c.phone, email: c.email, primary: true }];
    if (extra) c.contacts.push({ id: cstUid('ct'), name: extra[0], phone: `+91 99${String(52000000 + i * 2468).slice(0, 3)} ${String(30000 + i * 611).slice(0, 5)}`, email: `${extra[2]}@${(cl.domains || ['client.example'])[0]}`, designation: { accounts: 'Finance Manager', compliance: 'Compliance Officer', ta: 'Talent Acquisition Lead' }[extra[2]] || '', primary: false });
    c.log.push({ id: cstUid('lg'), at, by: 'Meena Raghavan', act: 'Client created', detail: `${c.code} · ${p[0] ? `${c.packages.length} package${c.packages.length === 1 ? '' : 's'}` : 'billed per check'}` });
    CST.list.push(c);
  });
  return CST;
}

/* ---------- formatting & validation helpers ---------- */
const cstD = iso => { try { return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); } catch (_) { return '—'; } };
const cstDT = iso => { try { return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (_) { return '—'; } };
const cstSize = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const cstAmt = v => v === '' || v == null ? '—' : '₹' + amtFmt(v, 2).replace(/\.00$/, '');
const CST_RE = { email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, code: /^[A-Z0-9]{2,10}$/ };
/* Indian phone: 10-digit mobile (6–9…) or landline with STD code; +91 / 0 prefixes allowed */
function cstPhoneOk(v) { let d = String(v || '').replace(/\D/g, ''); if (d.length === 12 && d.startsWith('91')) d = d.slice(2); else if (d.length === 11 && d.startsWith('0')) d = d.slice(1); return d.length === 10 && /^[2-9]/.test(d); }
const cstActivePk = c => (c.packages || []).filter(p => p.status === 'Active');
/* billing type */
const CST_BILL = { package: 'Package', check: 'Per check', both: 'Package + per check' };
const cstBill = c => c.billing || (c.pkgOn ? 'package' : 'check');
const cstHasPk = c => cstBill(c) !== 'check';
const cstHasChk = c => cstBill(c) !== 'package';
const cstRtSort = L => { const o = cstIds(L.map(r => r.tpl)); return [...L].sort((a, b) => o.indexOf(a.tpl) - o.indexOf(b.tpl)); };
const cstRates = c => cstRtSort(c.rates || []);
const cstLiveRates = c => cstRates(c).filter(r => cstTpl(r.tpl)?.status === 'Active');
const cstRateOf = (c, id) => cstRates(c).find(r => r.tpl === id);
/* catalogue reference for a per-check rate: the template's services (Verification Catalogue) carry the
   company price (default), the client price (minimum) and the average cost. r.svc picks the service when a template has several. */
const cstSvcs = id => (cstTpl(id)?.services || []).map(c => (typeof catBy === 'function' ? catBy(c) : null)).filter(Boolean);
const cstSvcOf = r => { const L = cstSvcs(r.tpl); return L.find(k => k.code === r.svc) || L[0] || null; };
const cstNewRate = id => { const k = cstSvcs(id)[0]; return { tpl: id, svc: k ? k.code : '', amount: k ? String(k.price) : '' }; };
/* reference line: company price (catalogue default), client price (catalogue minimum), avg cost, live margin */
function cstRefLine(k, amount, btn, note = '') {
  const R_ = v => cstAmt(String(Math.round(v * 100) / 100)), a = amount === '' || amount == null ? null : +amount;
  let tone = '', flag = '';
  if (a != null) { if (a < k.cost) { tone = 'bad'; flag = 'Below avg cost'; } else if (a < k.min) { tone = 'warn'; flag = `Below client price ${R_(k.min)}`; } }
  const m = a != null ? a - k.cost : null;
  return `<span>Company price <b>${R_(k.price)}</b></span><span>Client price <b>${R_(k.min)}</b></span><span>Avg cost <b>${R_(k.cost)}</b></span>${m != null ? `<span class="cst-mg ${tone || 'ok'}">Margin <b>${m < 0 ? '−' : ''}${R_(Math.abs(m))}</b>${a ? ` (${m < 0 ? '−' : ''}${Math.abs(Math.round(m / a * 100))}%)` : ''}</span>` : ''}${flag ? `<span class="cst-mg ${tone}">${ic('triangle-alert', 'sm')}${flag}</span>` : ''}${note ? `<span class="faint">${note}</span>` : ''}${btn && a !== k.price ? `<button type="button" class="cst-link" ${btn}>Use company price ${R_(k.price)}</button>` : ''}`;
}
function cstRefHTML(r) {
  const k = cstSvcOf(r); if (!k) return `<span class="faint">No catalogue price is linked to this check — enter the agreed rate.</span>`;
  return cstRefLine(k, r.amount, `data-act="cstRtDef" data-t="${esc(r.tpl)}"`);
}
/* package: totals of the included checks (each template's first catalogue service) */
const cstPkSvc = (svcs, id) => { const L = cstSvcs(id); return L.find(k => k.code === (svcs || {})[id]) || L[0] || null; };
const cstPkSvcClean = (tpls, svcs) => Object.fromEntries(tpls.map(id => [id, cstPkSvc(svcs, id)?.code]).filter(x => x[1] && cstSvcs(x[0]).length > 1));
/* service pickers for the package's checks that have more than one catalogue service */
function cstPkSvcHTML(tpls, svcs, attrs) {
  const multi = cstIds(tpls).filter(id => cstSvcs(id).length > 1); if (!multi.length) return '';
  return `<div class="cst-pksv"><small>Service for each check</small>${multi.map(id => `<label class="cst-pksv-r"><span>${esc(cstTplName(id))}</span><select class="select sm" data-pksvc="${esc(id)}" ${attrs} aria-label="Service for ${esc(cstTplName(id))}">${cstSvcs(id).map(k => `<option value="${k.code}" ${cstPkSvc(svcs, id)?.code === k.code ? 'selected' : ''}>${esc(k.name)} · ${cstAmt(String(k.price))}</option>`).join('')}</select></label>`).join('')}</div>`;
}
/* read-only: which service each multi-service check uses */
const cstPkSvcText = (tpls, svcs) => cstIds(tpls).filter(id => cstSvcs(id).length > 1).map(id => `${esc(cstTplName(id))}: <b>${esc(cstPkSvc(svcs, id).name)}</b>`).join('<br>');
function cstPkSum(tpls, svcs) {
  const ks = tpls.map(id => cstPkSvc(svcs, id)).filter(Boolean);
  return { k: { price: ks.reduce((a, k) => a + k.price, 0), min: ks.reduce((a, k) => a + k.min, 0), cost: ks.reduce((a, k) => a + k.cost, 0) }, n: ks.length, miss: tpls.length - ks.length };
}
function cstPkRefHTML(tpls, amount, btn, svcs) {
  if (!tpls.length) return `<span class="faint">Select form templates to compare with the catalogue prices.</span>`;
  const { k, n, miss } = cstPkSum(tpls, svcs); if (!n) return `<span class="faint">None of these forms has a catalogue price — enter the agreed package amount.</span>`;
  return cstRefLine(k, amount, btn, `${cstPl(n, 'check')} added up${miss ? ` · ${miss} without a catalogue price` : ''}`);
}
const cstPkRefPaint = p => { const w = $(`.cst-pk[data-pk="${p.id}"] .cst-pk-ref`); if (w) w.innerHTML = cstPkRefHTML(p.tpls, p.amount, `data-act="cstPkDef" data-id="${p.id}"`, p.svcs); cstApprPaintPk(p); };
const cstPkSvcPaint = p => { const w = $(`.cst-pk[data-pk="${p.id}"] .cst-pksv-w`); if (w) w.innerHTML = cstPkSvcHTML(p.tpls, p.svcs, `data-pkid="${p.id}"`); cstPkRefPaint(p); };
const cstPkfRefPaint = () => { const w = $('#cpk_ref'); if (w && S.cstPk) w.innerHTML = cstPkRefHTML(S.cstPk.tpls, amtRaw($('#cpk_amount')?.value || ''), 'data-act="cstPkfDef"', S.cstPk.svcs); cstApprPaintPkf(); };
const cstPkfSvcPaint = () => { const w = $('#cpk_sv'); if (w && S.cstPk) w.innerHTML = cstPkSvcHTML(S.cstPk.tpls, S.cstPk.svcs, 'data-pkf="1"'); cstPkfRefPaint(); };
/* ---------- price approvals: a package or check rate below the client price needs Head Admin approval ----------
   x.appr = { st: 'pending' | 'approved', amount, floor (client price), reason, reqBy, reqAt, prev, prevAppr, decBy, decAt }.
   Pending items can't be used for new cases. Super Admin or Manager approves — never their own request.
   Rejecting restores the last approved amount (or the client price for a new item). Prices saved before
   approvals existed are left as they are until someone changes them. */
const CST_APPROVERS = ['superadmin', 'manager'];
const cstCanApprove = () => CST_APPROVERS.includes(S.role);
const cstPending = x => !!(x && x.appr && x.appr.st === 'pending');
const cstFloorPk = x => { const t = cstPkSum(x.tpls || [], x.svcs); return t.n ? t.k.min : 0; };
const cstFloorRt = r => cstSvcOf(r)?.min || 0;
const cstBelow = (amount, floor) => floor > 0 && amount !== '' && amount != null && +amount < floor;
/* none · approved · pending · legacy (unchanged, set before approvals) · new (needs a request) */
function cstApprState(x, old, floor) {
  if (!cstBelow(x.amount, floor)) return 'none';
  if (old && +old.amount === +x.amount) return cstPending(old) ? 'pending' : old.appr && old.appr.st === 'approved' ? 'approved' : 'legacy';
  return 'new';
}
/* on save: set x.appr from the previous saved item; returns the new request (or null) */
function cstApprResolve(x, old, floor, why) {
  const st = cstApprState(x, old, floor);
  if (st === 'none') { x.appr = null; return null; }
  if (st !== 'new') { x.appr = old.appr || null; return null; }
  const was = old ? (cstPending(old) ? { prev: old.appr.prev, pa: old.appr.prevAppr } : { prev: old.amount, pa: old.appr || null }) : { prev: null, pa: null };
  x.appr = { st: 'pending', amount: x.amount, floor, reason: why, reqBy: cstWho(), reqAt: cstNow(), prev: was.prev, prevAppr: was.pa };
  return x.appr;
}
function cstApprFormHTML(x, old, floor, attr) {
  const st = cstApprState(x, old, floor);
  if (st === 'none') return '';
  if (st === 'approved') return `<div class="cst-appr ok">${ic('shield-check', 'sm')}<span>Below client price — approved by <b>${esc(old.appr.decBy)}</b> on ${cstD(old.appr.decAt)}</span></div>`;
  if (st === 'pending') return `<div class="cst-appr warn">${ic('clock', 'sm')}<span><b>Pending Head Admin approval</b> · requested by ${esc(old.appr.reqBy)}. Not available for new cases until a Super Admin or Manager approves it.</span></div>`;
  if (st === 'legacy') return `<div class="cst-appr">${ic('info', 'sm')}<span>This price was set before approvals were required. Changing it to another amount below the client price will need Head Admin approval.</span></div>`;
  return `<div class="cst-appr warn">${ic('triangle-alert', 'sm')}<div><b>Below client price — needs Head Admin approval</b><span>A Super Admin or Manager must approve this price before it can be used for new cases.</span><div class="field"><input class="input sm" ${attr} value="${esc(x.why || '')}" placeholder="Reason for the lower price (required)" maxlength="200" autocomplete="off"></div></div></div>`;
}
const cstOldPk = id => { const c = S.cstDraft && S.cstDraft.forId ? cstBy(S.cstDraft.forId) : null; return c ? c.packages.find(x => x.id === id) || null : null; };
const cstOldRt = tpl => { const c = S.cstDraft && S.cstDraft.forId ? cstBy(S.cstDraft.forId) : null; return c ? cstRates(c).find(x => x.tpl === tpl) || null : null; };
const cstApprFormPk = p => cstApprFormHTML(p, cstOldPk(p.id), cstFloorPk(p), `data-pkwhy="${p.id}"`);
const cstApprFormRt = r => cstApprFormHTML(r, cstOldRt(r.tpl), cstFloorRt(r), `data-rtwhy="${esc(r.tpl)}"`);
const cstApprPaintPk = p => { const w = $(`.cst-pk[data-pk="${p.id}"] .cst-appr-w`); if (w) w.innerHTML = cstApprFormPk(p); };
const cstApprFormPkf = () => { if (!S.cstPk) return ''; const c = cstBy(S.custId), x = { ...S.cstPk, amount: amtRaw($('#cpk_amount') ? $('#cpk_amount').value : S.cstPk.amount) }; return cstApprFormHTML(x, S.cstPk.id && c ? c.packages.find(p => p.id === S.cstPk.id) : null, cstFloorPk(x), 'id="cpk_why"'); };
const cstApprPaintPkf = () => { const w = $('#cpk_appr'); if (w) w.innerHTML = cstApprFormPkf(); };
/* pending / approved box on the Pricing tab, with Approve / Reject for a Head Admin */
function cstApprBox(c, k, x) {
  const a = x.appr;
  if (!a) {
    if (!cstUnsigned(k, x)) return '';
    const d = `data-c="${c.id}" data-k="${k}" data-x="${esc(k === 'pk' ? x.id : x.tpl)}"`, fl = cstAmt(String(cstFloorOf(k, x)));
    return `<div class="cst-appr warn box">${ic('triangle-alert', 'sm')}<div><b>Needs Head Admin sign-off</b><span>${cstAmt(x.amount)} is below the client price ${fl}. It can still be used for new cases.</span>${cstCanApprove() ? `<div class="cst-appr-a">${btn(`Set to ${fl}`, { c: 'sm', act: 'cstSignNo', data: d })}${btn('Approve', { c: 'sm primary', ic: 'check', act: 'cstSignOk', data: d })}</div>` : '<small>Waiting for a Super Admin or Manager.</small>'}</div></div>`;
  }
  if (a.st === 'approved') return `<div class="cst-appr ok sm">${ic('shield-check', 'sm')}<span>Below client price · approved by <b>${esc(a.decBy)}</b> · ${cstD(a.decAt)}</span></div>`;
  const mine = a.reqBy === cstWho(), can = cstCanApprove() && !mine, data = `data-c="${c.id}" data-k="${k}" data-x="${esc(k === 'pk' ? x.id : x.tpl)}"`;
  return `<div class="cst-appr warn box">${ic('clock', 'sm')}<div><b>Pending Head Admin approval</b><span>${cstAmt(a.amount)} vs client price ${cstAmt(String(a.floor))} · requested by ${esc(a.reqBy)} · ${cstRel(a.reqAt)}</span>${a.reason ? `<q>${esc(a.reason)}</q>` : ''}<span class="faint">Not available for new cases until approved. If rejected, the price goes back to ${a.prev != null ? cstAmt(a.prev) : `the client price ${cstAmt(String(a.floor))}`}.</span>
   ${can ? `<div class="cst-appr-a">${btn('Reject', { c: 'sm', ic: 'x', act: 'cstApprNo', data })}${btn('Approve', { c: 'sm primary', ic: 'check', act: 'cstApprOk', data })}</div>` : `<small>${mine ? 'You requested this — another Super Admin or Manager must approve it.' : 'Waiting for a Super Admin or Manager to approve.'}</small>`}</div></div>`;
}
const cstApprItem = (c, k, id) => k === 'pk' ? c.packages.find(p => p.id === id) : cstRates(c).find(r => r.tpl === id);
const cstApprName = (k, x) => k === 'pk' ? x.name : cstTplName(x.tpl);
/* only what the client's billing type uses (and the Pricing tab shows) */
const cstApprItems = c => [...(cstHasPk(c) ? c.packages || [] : []).map(x => ({ c, k: 'pk', x })), ...(cstHasChk(c) ? cstRates(c) : []).map(x => ({ c, k: 'rt', x }))];
const cstFloorOf = (k, x) => k === 'pk' ? cstFloorPk(x) : cstFloorRt(x);
/* below the client price, saved before approvals existed: still usable, but a Head Admin should sign it off */
const cstUnsigned = (k, x) => !x.appr && (k !== 'pk' || x.status === 'Active') && cstBelow(x.amount, cstFloorOf(k, x));
const cstApprAll = () => cstAll().flatMap(cstApprItems).filter(n => cstPending(n.x));
const cstSignOf = c => cstApprItems(c).filter(n => cstUnsigned(n.k, n.x)).length;
const cstPendOf = c => cstApprItems(c).filter(n => cstPending(n.x)).length;
const cstApprNotifs = () => cstCanApprove() ? cstApprAll().filter(n => n.x.appr.reqBy !== cstWho()) : [];
function cstApprNotifHTML() {
  return cstApprNotifs().map(n => `<div class="li" data-act="cstApprGo" data-id="${n.c.id}" style="cursor:pointer;background:var(--accent-soft)"><span class="li-ic warn">${ic('shield-check')}</span><div class="meta"><b class="u-wrap">Price approval · ${esc(cstApprName(n.k, n.x))}</b><small class="u-wrap">${esc(n.c.name)} · ${cstAmt(n.x.appr.amount)} is below the client price ${cstAmt(String(n.x.appr.floor))} · requested by ${esc(n.x.appr.reqBy)}</small></div><span class="faint tiny nowrap">${cstRel(n.x.appr.reqAt)}</span></div>`).join('');
}
function cstBellSync() { ntSync(); }
ACT.cstApprGo = el => { closeAll(true); S.custId = el.dataset.id; S.tab.cst = 'packages'; if (S.route === 'customer') rerender(); else go('customer'); };
ACT.cstApprOk = el => {
  const c = cstBy(el.dataset.c), k = el.dataset.k, x = c && cstApprItem(c, k, el.dataset.x); if (!x || !cstPending(x)) return;
  if (!cstCanApprove() || x.appr.reqBy === cstWho()) { toast('Another Super Admin or Manager must approve this price', 'warn'); return; }
  x.appr = { ...x.appr, st: 'approved', decBy: cstWho(), decAt: cstNow() };
  cstLog(c, 'Price approved', `${cstApprName(k, x)} · ${cstAmt(x.amount)} (client price ${cstAmt(String(x.appr.floor))})`); cstSave(); rerender();
  toast(`${esc(cstApprName(k, x))} approved at ${cstAmt(x.amount)} — available for new cases`);
};
ACT.cstSignOk = el => {
  const c = cstBy(el.dataset.c), k = el.dataset.k, x = c && cstApprItem(c, k, el.dataset.x); if (!x || !cstUnsigned(k, x)) return;
  if (!cstCanApprove()) { toast('Only a Super Admin or Manager can approve this price', 'warn'); return; }
  x.appr = { st: 'approved', amount: x.amount, floor: cstFloorOf(k, x), reason: 'Existing price signed off', reqBy: '', reqAt: cstNow(), prev: null, prevAppr: null, decBy: cstWho(), decAt: cstNow() };
  cstLog(c, 'Price approved', `${cstApprName(k, x)} · ${cstAmt(x.amount)} (client price ${cstAmt(String(x.appr.floor))}) · existing price`); cstSave(); rerender(); toast(`${esc(cstApprName(k, x))} approved at ${cstAmt(x.amount)}`);
};
ACT.cstSignNo = el => {
  const c = cstBy(el.dataset.c), k = el.dataset.k, x = c && cstApprItem(c, k, el.dataset.x); if (!x || !cstUnsigned(k, x)) return;
  if (!cstCanApprove()) { toast('Only a Super Admin or Manager can change this price', 'warn'); return; }
  const to = String(cstFloorOf(k, x)), was = x.amount, name = cstApprName(k, x);
  cstConfirm('Set to the client price?', `<b>${esc(name)}</b> changes from ${cstAmt(was)} to <b>${cstAmt(to)}</b> for new cases. Existing cases keep their price.`, `Set to ${cstAmt(to)}`, () => {
    x.amount = to; cstLog(c, 'Price set to client price', `${name} · ${cstAmt(was)} → ${cstAmt(to)}`); cstSave(); rerender(); toast(`${esc(name)} is now ${cstAmt(to)}`);
  });
};
ACT.cstApprNo = el => {
  const c = cstBy(el.dataset.c), k = el.dataset.k, x = c && cstApprItem(c, k, el.dataset.x); if (!x || !cstPending(x)) return;
  if (!cstCanApprove() || x.appr.reqBy === cstWho()) { toast('Another Super Admin or Manager must review this price', 'warn'); return; }
  const back = x.appr.prev != null ? x.appr.prev : String(x.appr.floor), name = cstApprName(k, x);
  cstConfirm('Reject this price?', `<b>${esc(name)}</b> at ${cstAmt(x.amount)} will be rejected and set back to <b>${cstAmt(back)}</b>.`, 'Reject price', () => {
    const was = x.amount; x.amount = back; x.appr = x.appr.prevAppr || null;
    cstLog(c, 'Price rejected', `${name} · ${cstAmt(was)} → back to ${cstAmt(back)}`); cstSave(); rerender(); toast(`${esc(name)} rejected — price set back to ${cstAmt(back)}`, 'info');
  }, { icon: 'x' });
};

/* service changed inside a package: keep the draft and the comparison in step */
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || !t.dataset.pksvc) return;
  if (t.dataset.pkid && S.cstDraft) { const D = S.cstDraft, p = D.packages.find(x => x.id === t.dataset.pkid); if (!p) return; p.svcs = { ...(p.svcs || {}), [t.dataset.pksvc]: t.value }; D.dirty = true; cstPkRefPaint(p); }
  else if (t.dataset.pkf && S.cstPk) { S.cstPk.svcs = { ...(S.cstPk.svcs || {}), [t.dataset.pksvc]: t.value }; cstPkfRefPaint(); }
});
const cstPl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const cstBillSub = c => { const b = cstBill(c), n = cstActivePk(c).length, r = cstLiveRates(c).length; return b === 'package' ? cstPl(n, 'active package') : b === 'check' ? (r ? cstPl(r, 'priced check') : 'checks chosen per case') : `${cstPl(n, 'package')} · ${cstPl(r, 'priced check')}`; };
const cstBillChip = b => `<span class="chip ${b === 'check' ? 'ok' : 'info'}">${CST_BILL[b]}</span>`;
/* turn packages on for a client (per-check clients become 'both') */
function cstEnablePk(c) { if (cstHasPk(c)) return false; const was = cstBill(c); c.billing = was === 'check' ? 'both' : 'package'; c.pkgOn = true; cstLog(c, 'Billing type changed', `${CST_BILL[was]} → ${CST_BILL[c.billing]}`); return true; }
const cstCasesOf = c => c.cases || [];
const cstPkgUse = (c, pid) => cstCasesOf(c).filter(k => k.pkgId === pid).length;

/* ---------- shared UI pieces ---------- */
function cstConfirm(title, text, ok, then, o = {}) {
  modal(title, `<div class="cst-confirm"><span class="cst-cf-ic ${o.danger === false ? '' : 'bad'}">${ic(o.icon || 'triangle-alert')}</span><p>${text}</p></div>`,
    { size: 'sm', foot: `<button class="btn" data-act="closeAll">Cancel</button><button class="btn ${o.danger === false ? 'primary' : 'danger'}" data-act="cstConfirmOk">${esc(ok)}</button>` });
  S.cstConfirmFn = then;
}
ACT.cstConfirmOk = () => { const f = S.cstConfirmFn; S.cstConfirmFn = null; closeAll(); f && f(); };
const cstStatus = s => `<span class="chip ${s === 'Active' ? 'ok' : 'pause'}">${esc(s)}</span>`;
const cstErr = (el, msg) => { const f = el && el.closest('.field'); if (!f) return; f.classList.add('bad'); f.querySelector('.err')?.remove(); f.insertAdjacentHTML('beforeend', `<span class="err">${esc(msg)}</span>`); };
const cstErrClear = scope => { $$('.field.bad', scope).forEach(f => { f.classList.remove('bad'); f.querySelector('.err')?.remove(); }); };

/* searchable picker popover — single (report format, client) or multi (form templates) */
let CST_PICK = null;
function cstPick(anchor, o) {
  cstPickClose();
  const p = document.createElement('div'); p.className = 'cst-pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', o.title || 'Choose');
  p.innerHTML = `<div class="cst-pop-s">${ic('search', 'sm')}<input class="input sm" id="cstPickQ" placeholder="${esc(o.ph || 'Search…')}" autocomplete="off" aria-label="Search"></div><div class="cst-pop-l" role="listbox" ${o.multi ? 'aria-multiselectable="true"' : ''} id="cstPickL"></div>${o.multi ? `<div class="cst-pop-f"><span class="tiny faint" id="cstPickN"></span><button class="btn sm primary" data-act="cstPickDone">Done</button></div>` : ''}`;
  document.body.appendChild(p);
  CST_PICK = { el: p, anchor, o, q: '' };
  cstPickList();
  const r = anchor.getBoundingClientRect(), w = Math.max(300, Math.min(420, r.width));
  p.style.width = w + 'px';
  const left = Math.min(Math.max(10, r.left), innerWidth - w - 10); let top = r.bottom + 6;
  if (top + p.offsetHeight > innerHeight - 10) top = Math.max(10, r.top - p.offsetHeight - 6);
  p.style.left = left + 'px'; p.style.top = top + 'px';
  anchor.setAttribute('aria-expanded', 'true');
  setTimeout(() => $('#cstPickQ')?.focus(), 20);
}
function cstPickList() {
  const P = CST_PICK; if (!P) return; const { o } = P, q = P.q.trim().toLowerCase();
  const items = o.items.filter(x => !q || `${x.l} ${x.sub || ''}`.toLowerCase().includes(q));
  const on = v => o.multi ? o.sel.has(v) : o.sel === v;
  $('#cstPickL').innerHTML = items.length ? items.map(x => `<button class="cst-opt ${on(x.v) ? 'on' : ''}" role="option" aria-selected="${on(x.v)}" data-act="cstPickOpt" data-v="${esc(x.v)}">${o.multi ? `<span class="cst-ck">${ic('check', 'sm')}</span>` : ''}<span class="cst-opt-t"><b>${esc(x.l)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span>${!o.multi && on(x.v) ? ic('check', 'sm') : ''}</button>`).join('')
    : `<div class="cst-pop-e">${ic(o.items.length ? 'search' : 'inbox', 'sm')}<span>${o.items.length ? 'No matches' : esc(o.emptyText || 'Nothing to choose from')}</span></div>`;
  const n = $('#cstPickN'); if (n) n.textContent = `${o.sel.size} selected`;
}
function cstPickClose() { if (!CST_PICK) return; CST_PICK.anchor?.setAttribute('aria-expanded', 'false'); CST_PICK.el.remove(); CST_PICK = null; }
ACT.cstPickOpt = el => {
  const P = CST_PICK; if (!P) return; const v = el.dataset.v;
  if (P.o.multi) { P.o.sel.has(v) ? P.o.sel.delete(v) : P.o.sel.add(v); P.o.onChange && P.o.onChange([...P.o.sel]); cstPickList(); $(`.cst-opt[data-v="${CSS.escape(v)}"]`)?.focus(); }
  else { const a = P.anchor; P.o.sel = v; cstPickClose(); P.o.onChange && P.o.onChange(v); a && document.body.contains(a) && a.focus(); }
};
ACT.cstPickDone = () => { const a = CST_PICK?.anchor; cstPickClose(); a && document.body.contains(a) && a.focus(); };
document.addEventListener('input', e => { if (e.target.id === 'cstPickQ' && CST_PICK) { CST_PICK.q = e.target.value; cstPickList(); } });
document.addEventListener('mousedown', e => { if (CST_PICK && !e.target.closest('.cst-pop') && !(CST_PICK.anchor && CST_PICK.anchor.contains(e.target))) cstPickClose(); });
document.addEventListener('keydown', e => {
  if (!CST_PICK) return;
  if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); const a = CST_PICK.anchor; cstPickClose(); a && a.focus(); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const opts = $$('.cst-pop .cst-opt'); if (!opts.length) return; e.preventDefault();
    const i = opts.indexOf(document.activeElement); const n = e.key === 'ArrowDown' ? (i + 1) % opts.length : (i <= 0 ? opts.length - 1 : i - 1); opts[n].focus();
  }
}, true);
window.addEventListener('sq:route', cstPickClose);

/* template picker items for a client (active verification templates; client-specific ones only for that client) */
/* client list · Billing: type icon, what is priced, then the price range (or prices waiting for approval) */
function cstBillCell(r) {
  const c = cstBy(r.id), n = r.pend + r.sign, k = r.billK;
  const amt = [...(k !== 'check' ? c.packages.filter(p => p.status === 'Active') : []), ...(k !== 'package' ? cstRates(c) : [])].map(x => +x.amount).filter(x => x > 0), lo = Math.min(...amt), hi = Math.max(...amt);
  const t = [r.npk && k !== 'check' ? cstPl(r.npk, 'package') : '', r.nrt && k !== 'package' ? cstPl(r.nrt, 'check') : ''].filter(Boolean);
  const sub = n ? `<small class="ap">${n} to approve</small>` : amt.length ? `<small>${cstAmt(String(lo))}${hi > lo ? ` – ${cstAmt(String(hi))}` : ''}</small>` : '';
  return `<div class="cst-bc ${k} ${t.length ? '' : 'none'}" title="${{ package: 'Package', check: 'Per check', both: 'Package + per check' }[k]}"><span class="cst-bi">${ic({ package: 'package', check: 'list-checks', both: 'layers' }[k], 'sm')}</span><div>${t.length ? `<b>${t.join('<br>')}</b>` : '<span>Not priced</span>'}${sub}</div></div>`;
}

const cstTplItems = code => (cstTpls('Verification', code) || []).map(t => ({ v: t.id, l: t.name, sub: `${t.code} · v${cstTplVer(t)}${t.scope === 'Client' ? ' · client-specific' : ''}` }));
const cstTplChips = (ids, rm) => ids.length ? `<div class="cst-chips">${cstIds(ids).map(id => { const t = cstTpl(id), dead = !t || t.status !== 'Active'; return `<span class="cst-chip ${dead ? 'dead' : ''}" title="${dead ? 'This template is no longer active' : esc(t.code)}">${ic('file-text', 'sm')}<span>${esc(cstTplName(id))}</span>${rm ? `<button type="button" data-act="${rm.act}" ${rm.data} data-t="${esc(id)}" aria-label="Remove ${esc(cstTplName(id))}">${ic('x', 'sm')}</button>` : ''}</span>`; }).join('')}</div>` : '';

/* =====================================================================================================
   1 · CLIENT LIST
   ===================================================================================================== */
VIEWS.customers = () => {
  const L = cstAll(), act = L.filter(c => c.status === 'Active').length, withPk = L.filter(c => cstBill(c) === 'package').length;
  const tplsOk = cstTpls() !== null;
  const rows = L.map(c => ({ id: c.id, name: c.name, code: c.code, contact: c.contact, phone: c.phone, email: c.email, more: c.contacts.length - 1, all: c.contacts.map(x => `${x.name} ${x.phone} ${x.email}`).join(' '), report: cstReportName(c.report), bill: CST_BILL[cstBill(c)], billK: cstBill(c), pkg: c.pkgOn ? 'Yes' : 'No', npk: c.pkgOn ? cstActivePk(c).length : 0, nrt: cstHasChk(c) ? cstRates(c).length : 0, pend: cstPendOf(c), sign: cstSignOf(c), appr: cstPendOf(c) || cstSignOf(c) ? 'Needs approval' : 'None', status: c.status, modified: c.modified }));
  if (TBL.cst && TBL.cst.f.appr && !rows.some(r => r.appr === TBL.cst.f.appr)) delete TBL.cst.f.appr;   // nothing left to show for this filter
  const reports = [...new Set(rows.map(r => r.report))].filter(r => r !== '—').sort();
  return `${head('Clients', 'Client master with contacts, report format, signed agreement and pricing — client-specific packages, per-check rates, or both.', btn('Add new client', { c: 'primary', ic: 'plus', act: 'cstNew' }))}
  ${tplsOk ? '' : `<div class="callout bad u-mb-gap">${ic('circle-x')}<div>Form templates could not be loaded, so packages can’t be shown. Reload the page; if it persists, open <a href="/forms">Form Templates</a>.</div></div>`}
  <div class="grid g5 u-mb-gap">
   ${kpi({ l: 'Clients', v: L.length, ic: 'handshake', act: 'cstKpi', data: 'data-v=""', s: `${L.filter(c => Date.now() - new Date(c.created) < 30 * 864e5).length} added in 30 days`, viz: { t: 'legend', items: [['Active', act], ['Inactive', L.length - act]] }, cta: { l: 'Show all' } })}
   ${kpi({ l: 'Active', v: act, ic: 'circle-check', tone: 'ok', act: 'cstKpi', data: 'data-v="Active"', s: `${L.length ? Math.round(act / L.length * 100) : 0}% of all clients`, viz: { t: 'bar', v: act, max: L.length, label: `${act} of ${L.length}` }, cta: { l: 'Show active' } })}
   ${kpi({ l: 'Inactive', v: L.length - act, ic: 'power', tone: 'pause', act: 'cstKpi', data: 'data-v="Inactive"', s: 'Cannot receive new cases', viz: { t: 'dots', n: L.length - act, of: L.length }, cta: { l: 'Show inactive' } })}
   ${kpi({ l: 'Packages', v: withPk, ic: 'package', tone: 'info', act: 'cstKpi', data: 'data-v="pkg"', s: `${L.filter(c => cstBill(c) === 'check').length} per check · ${L.filter(c => cstBill(c) === 'both').length} package + per check`, viz: { t: 'bar', v: withPk, max: L.length, label: `${withPk} of ${L.length}` }, cta: { l: 'Show clients' } })}
   ${(() => { const pend = rows.reduce((a, r) => a + r.pend, 0), sign = rows.reduce((a, r) => a + r.sign, 0), n = pend + sign;
     return kpi({ l: 'Approvals', v: n, ic: 'shield-check', tone: n ? 'warn' : 'ok', act: 'cstKpi', data: 'data-v="appr"', s: n ? `${pend} pending · ${sign} older to sign off` : 'No prices waiting for approval', viz: { t: 'dots', n, of: Math.max(n, 6) }, cta: { l: n ? 'Show clients' : 'Nothing waiting' } }); })()}
  </div>
  ${table('cst', {
    key: 'id', rows, open: 'cstOpen', ps: 10, sort: 'name', ph: 'Search name, code, SPOC, mobile or email…',
    text: r => `${r.name} ${r.code} ${r.all} ${r.report}`,
    filters: [{ k: 'status', l: 'Status', opts: ['Active', 'Inactive'] }, { k: 'bill', l: 'Billing', opts: Object.values(CST_BILL) }, { k: 'appr', l: 'Approvals', opts: ['Needs approval', 'None'] }, { k: 'report', l: 'Report format', opts: reports }],
    cols: [
      { k: 'name', l: 'Client name', r: r => `<div class="cst-who">${cstLogo(cstBy(r.id))}<div><button class="cst-link" data-act="cstOpen" data-id="${r.id}">${esc(r.name)}</button></div></div>` },
      { k: 'code', l: 'Short code', r: r => `<span class="cst-code">${esc(r.code)}</span>` },
      { k: 'contact', l: 'SPOC name', r: r => `${esc(r.contact)}${r.more ? ` <span class="cst-more" title="${r.more} more contact${r.more > 1 ? 's' : ''}">+${r.more}</span>` : ''}` },
      { k: 'phone', l: 'Mobile no.', cls: 'nowrap', r: r => `<span class="mono small">${esc(r.phone)}</span>` },
      { k: 'email', l: 'Email', r: r => `<span class="small">${esc(r.email)}</span>` },
      { k: 'report', l: 'Report format', r: r => `<span class="small">${esc(r.report)}</span>` },
      { k: 'bill', l: 'Billing', r: cstBillCell },
      { k: 'status', l: 'Status', r: r => cstStatus(r.status) },
    ],
  })}`;
};
ACT.cstKpi = el => { const t = TBL.cst; if (!t) return; const v = el.dataset.v; t.f = {}; if (v === 'pkg') t.f.bill = CST_BILL.package; else if (v === 'appr') { if (cstAll().some(c => cstPendOf(c) || cstSignOf(c))) t.f.appr = 'Needs approval'; } else if (v) t.f.status = v; t.page = 1; rerender(); };
ACT.cstOpen = el => { S.custId = el.dataset.id; S.tab.cst = S.tab.cst || 'overview'; closeAll(true); go('customer'); };
ACT.cstToggle = el => {
  const c = cstBy(el.dataset.id); if (!c) return;
  const flip = () => { c.status = c.status === 'Active' ? 'Inactive' : 'Active'; cstLog(c, c.status === 'Active' ? 'Client activated' : 'Client deactivated'); cstSave(); rerender(); toast(`${esc(c.name)} ${c.status === 'Active' ? 'activated' : 'deactivated'}`); };
  if (c.status === 'Active') cstConfirm('Deactivate client?', `<b>${esc(c.name)}</b> won’t be available for new BGV cases. Existing cases continue unchanged. You can activate it again at any time.`, 'Deactivate', flip, { icon: 'power' });
  else flip();
};

/* =====================================================================================================
   2 · ADD / EDIT CLIENT — popup with a live draft. Nested dialogs aren't possible, so confirmations
   inside the popup use a small anchored confirm (cstAsk) and file preview opens in a new tab.
   ===================================================================================================== */
const cstBlankPk = () => ({ id: cstUid('pk'), name: '', tpls: [], svcs: {}, amount: '', status: 'Active', isNew: true });
const cstBlankCt = primary => ({ id: cstUid('ct'), name: '', designation: '', phone: '', email: '', primary: !!primary });
const CST_MAX_CONTACTS = 10;
function cstDraftFor(id) {
  const c = id ? cstBy(id) : null;
  if (!c) return { forId: null, logo: '', name: '', code: '', address: '', contacts: [cstBlankCt(true)], ispoc: '', report: '', agreement: null, billing: null, packages: [cstBlankPk()], rates: [], dirty: false, login: clBlank(true) };
  return { forId: c.id, logo: c.logo || '', name: c.name, code: c.code, address: c.address, contacts: JSON.parse(JSON.stringify(c.contacts)), ispoc: c.ispoc || '', report: c.report, agreement: c.agreement ? { ...c.agreement } : null, billing: cstBill(c), packages: c.packages.length ? JSON.parse(JSON.stringify(c.packages)) : [cstBlankPk()], rates: JSON.parse(JSON.stringify(cstRates(c))), dirty: false, login: clBlank(false) };
}
const cstDraft = () => S.cstDraft || (S.cstDraft = cstDraftFor(S.custEdit || null));

/* small anchored confirm — used inside the client popup instead of a second dialog */
let CST_ASK = null;
function cstAsk(anchor, text, ok, fn) {
  cstAskClose(); cstPickClose();
  const p = document.createElement('div'); p.className = 'cst-pop cst-ask'; p.setAttribute('role', 'alertdialog'); p.setAttribute('aria-label', 'Confirm');
  p.innerHTML = `<div class="cst-ask-b">${ic('triangle-alert', 'sm')}<p>${text}</p></div><div class="cst-pop-f"><button class="btn sm" data-act="cstAskNo">Keep</button><button class="btn sm danger" data-act="cstAskOk">${esc(ok)}</button></div>`;
  document.body.appendChild(p); CST_ASK = { el: p, fn, anchor };
  const r = anchor.getBoundingClientRect(), wdt = 300; p.style.width = wdt + 'px';
  let top = r.top - p.offsetHeight - 8; if (top < 10) top = r.bottom + 8;
  p.style.left = Math.min(Math.max(10, r.right - wdt), innerWidth - wdt - 10) + 'px'; p.style.top = top + 'px';
  setTimeout(() => p.querySelector('[data-act=cstAskOk]')?.focus(), 20);
}
function cstAskClose() { if (!CST_ASK) return; const a = CST_ASK.anchor; CST_ASK.el.remove(); CST_ASK = null; return a; }
ACT.cstAskOk = () => { const f = CST_ASK?.fn; cstAskClose(); f && f(); };
ACT.cstAskNo = () => { const a = cstAskClose(); a && document.body.contains(a) && a.focus(); };
document.addEventListener('mousedown', e => { if (CST_ASK && !e.target.closest('.cst-ask')) cstAskClose(); });
/* pickers / confirms are fixed-position: close them when anything behind them scrolls */
document.addEventListener('scroll', e => { const t = e.target; if (t && t.closest && t.closest('.cst-pop')) return; cstPickClose(); cstAskClose(); }, true);

ACT.cstNew = () => { S.custEdit = null; S.cstDraft = null; cstForm(); };
ACT.cstEdit = el => { S.custEdit = el.dataset.id; S.cstDraft = null; cstForm(); };
function cstForm() {
  const D = cstDraft(), edit = !!D.forId, c = edit ? cstBy(D.forId) : null;
  if (edit && !c) { toast('That client no longer exists', 'bad'); return; }
  const reps = cstTpls('Report') || [];
  const sec = (n, icn, t, d, body, id = '') => `<section class="cst-sec" ${id ? `id="${id}"` : ''}><div class="cst-sh"><span class="cst-sn">${n}</span><span class="cst-si">${ic(icn, 'sm')}</span><div><h3>${t}</h3><p>${d}</p></div></div><div class="cst-sb">${body}</div></section>`;
  const f = (k, l, o = {}) => field(l, `<input class="input ${o.c || ''}" id="cf_${k}" data-cf="${k}" type="${o.t || 'text'}" value="${esc(D[k] || '')}" placeholder="${esc(o.ph || '')}" ${o.attr || ''}>`, { req: o.req !== false, hint: o.hint, full: o.full });
  const repSel = D.report ? cstTpl(D.report) : null;
  const m = modal(edit ? `Edit ${esc(c.name)}` : 'Add new client', `<div class="cst-form" id="cstForm">
   ${sec(1, 'building-2', 'Client information', 'Who the client is.', `<div class="form-grid">
     ${cstLogoField()}
     ${f('name', 'Client name', { ph: 'e.g. Zentrix Software Pvt Ltd' })}
     ${f('code', 'Short code', { c: 'mono cst-up', ph: 'e.g. ZTX', attr: 'maxlength="10" autocapitalize="characters"', hint: '2–10 letters or digits, unique. Used on case IDs and reports.' })}
     ${field('Address', `<textarea class="textarea" id="cf_address" data-cf="address" rows="2" placeholder="Building, street, city, state, PIN">${esc(D.address || '')}</textarea>`, { req: true, full: true })}
   </div>`)}
   ${sec(2, 'users', 'Contacts', 'Our internal SPOC who owns this client, and everyone you deal with at the client. Their SPOC is shown in lists and receives reports by default. Mark up to two contacts as Approver — the people who give client approvals.', `<div class="cst-ispoc">${field('Internal SPOC (our team)', sel([['', 'Choose a team member'], ...cstInternalUsers().map(u => [u.id, `${u.name} · ${u.role}${u.team && u.team !== u.role ? ` · ${u.team}` : ''}`])], { id: 'cf_ispoc', v: D.ispoc || '', attr: 'data-change="cstIspoc"' }), { req: true, hint: 'Owns this client on our side — first contact for their queries, escalations and report delivery' })}</div><h4 class="cst-subh">${ic('building-2', 'sm')}Client contacts</h4><div id="cstCts">${cstContactsHTML()}</div>`, 'cstCtSec')}
   ${sec(3, 'file-text', 'Report & agreement', 'The report format delivered to this client and the signed agreement.', `<div class="form-grid">
     ${field('Report format', reps.length ? `<button type="button" class="cst-select" id="cf_report" data-act="cstRepPick" aria-haspopup="listbox" aria-expanded="false">${repSel ? `<span><b>${esc(repSel.name)}</b><small>${esc(repSel.code)} · v${esc(cstTplVer(repSel))}</small></span>` : '<span class="faint">Select a report format</span>'}${ic('chevron-down', 'sm')}</button>` : `<div class="callout warn">${ic('triangle-alert')}<div>No active report formats. Publish one in <a href="/forms">Form Templates</a>.</div></div>`, { req: true, hint: 'Active report templates from Form Templates' })}
     <div class="field"><label>Client agreement</label><div id="cstAgr">${cstAgrHTML(D.agreement, 'form')}</div><span class="hint">PDF, DOC, DOCX, PNG or JPG · up to 10 MB</span></div>
   </div>`)}
   ${sec(4, 'indian-rupee', 'Billing & pricing', 'How this client is charged — fixed-price packages, individual checks at their own rates, or both.', `
     <div class="cst-q"><span>Billing type</span><div class="cst-seg" role="radiogroup" aria-label="Billing type">${Object.entries(CST_BILL).map(([v, l]) => `<button type="button" role="radio" aria-checked="${D.billing === v}" class="${D.billing === v ? 'on' : ''}" data-act="cstBillSet" data-v="${v}">${l}</button>`).join('')}</div></div>
     <div id="cstPkgs" class="cst-pkwrap">${cstPkgsHTML()}</div>`, 'cstPkgSec')}
   ${cstLive() && clMay() ? sec(5, 'key-round', 'Client login', 'The username and password the client signs in with.', clFormHTML(D, c), 'cstLogSec') : ''}
  </div>`, {
    size: 'lg cst-modal', sub: edit ? `${esc(c.code)} · changes apply to new BGV cases only — existing cases keep the forms and price they were created with.` : 'Fields marked * are required.',
    foot: `<span class="small faint cst-foot-m">${edit ? `Last changed ${cstDT(c.modified)}` : ''}</span><button class="btn" data-act="cstCancel">Cancel</button><button class="btn primary" data-act="cstSave">${ic('check', 'sm')}${edit ? 'Save changes' : 'Create client'}</button>`,
  });
  /* the close button and the backdrop go through the unsaved-changes check too */
  m.querySelector('.m-h [data-act=closeAll]')?.setAttribute('data-act', 'cstCancel');
  const scr = $('.scrim'); if (scr) scr.dataset.act = 'cstCancel';
  setTimeout(() => $('#cf_name')?.focus(), 80);
}
/* Escape inside the popup: close pickers first, then ask about unsaved changes */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !$('.modal #cstForm')) return;
  if (CST_PICK) return;                                   // the picker's own handler closes it
  e.stopPropagation(); e.preventDefault();
  if (CST_ASK) { ACT.cstAskNo(); return; }
  ACT.cstCancel();
}, true);

/* contacts: any number, exactly one SPOC (stored as .primary) */
function cstContactsHTML() {
  const D = cstDraft(), n = D.contacts.length;
  return `<div class="cst-cts">${D.contacts.map((ct, i) => `<div class="cst-ct ${ct.primary ? 'primary' : ''}" data-ct="${ct.id}">
     <div class="cst-ct-h"><span class="cst-ct-n">${i + 1}</span><b>${esc(ct.name || `Contact ${i + 1}`)}</b>${ct.primary ? '<span class="cst-prim">SPOC</span>' : `<button type="button" class="cst-mk" data-act="cstCtPrimary" data-id="${ct.id}">Make SPOC</button>`}${(full => `<button type="button" class="cst-mk cst-apv ${ct.approver ? 'on' : ''}" data-act="cstCtApprover" data-id="${ct.id}" aria-pressed="${!!ct.approver}" ${full ? `disabled title="Up to ${CST_MAX_APPROVERS} approvers — unmark another contact first"` : `title="${ct.approver ? 'Remove as approver' : 'Mark as an approver for this client'}"`}>${ic(ct.approver ? 'check' : 'shield-check', 'sm')}Approver</button>`)(!ct.approver && D.contacts.filter(x => x.approver).length >= CST_MAX_APPROVERS)}<div class="grow"></div>${n > 1 ? `<button type="button" class="btn xs ghost icon cst-rm" data-act="cstCtRemove" data-id="${ct.id}" title="Remove contact" aria-label="Remove ${esc(ct.name || `contact ${i + 1}`)}">${ic('trash-2', 'sm')}</button>` : ''}</div>
     <div class="cst-ct-g">
      ${field(ct.primary ? 'SPOC name' : 'Contact name', `<input class="input" id="ct_${ct.id}_name" data-ct="${ct.id}" data-cf2="name" value="${esc(ct.name)}" placeholder="Full name" autocomplete="off">`, { req: true })}
      ${field('Designation', `<input class="input" id="ct_${ct.id}_designation" data-ct="${ct.id}" data-cf2="designation" value="${esc(ct.designation || '')}" placeholder="e.g. HR Manager" autocomplete="off">`, { req: true })}
      ${field('Mobile no.', `<input class="input" id="ct_${ct.id}_phone" data-ct="${ct.id}" data-cf2="phone" type="tel" inputmode="tel" value="${esc(ct.phone)}" placeholder="+91 98400 12345" autocomplete="off">`, { req: true })}
      ${field('Email', `<input class="input" id="ct_${ct.id}_email" data-ct="${ct.id}" data-cf2="email" type="email" value="${esc(ct.email)}" placeholder="name@company.com" autocomplete="off">`, { req: true })}
     </div></div>`).join('')}</div>
   ${n < CST_MAX_CONTACTS ? `<button type="button" class="cst-addpk" data-act="cstCtAdd">${ic('user-plus', 'sm')}Add another contact</button>` : `<p class="tiny faint u-mt-2">Up to ${CST_MAX_CONTACTS} contacts per client.</p>`}`;
}
const cstCtRepaint = focusSel => { const w = $('#cstCts'); if (!w) return; w.innerHTML = cstContactsHTML(); if (focusSel) $(focusSel)?.focus(); };
ACT.cstCtAdd = () => { const D = cstDraft(); if (D.contacts.length >= CST_MAX_CONTACTS) return; const ct = cstBlankCt(!D.contacts.length); D.contacts.push(ct); D.dirty = true; cstCtRepaint(`#ct_${ct.id}_name`); $(`.cst-ct[data-ct="${ct.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
ACT.cstIspoc = el => { const D = cstDraft(); D.ispoc = el.value; D.dirty = true; cstFieldOk(el); };
/* approvers: up to two client contacts who give client approvals (extra cost, holds, scope changes) */
const CST_MAX_APPROVERS = 2;
const cstApprovers = c => (c.contacts || []).filter(x => x.approver);
ACT.cstCtApprover = el => {
  const D = cstDraft(), ct = D.contacts.find(x => x.id === el.dataset.id); if (!ct) return;
  if (!ct.approver && D.contacts.filter(x => x.approver).length >= CST_MAX_APPROVERS) { toast(`Up to ${CST_MAX_APPROVERS} approvers per client — unmark another contact first`, 'warn'); return; }
  ct.approver = !ct.approver; D.dirty = true; cstCtRepaint(`.cst-ct[data-ct="${ct.id}"] .cst-apv`);
};
ACT.cstCtPrimary = el => { const D = cstDraft(); D.contacts.forEach(c => { c.primary = c.id === el.dataset.id; }); D.dirty = true; cstCtRepaint(`.cst-ct[data-ct="${el.dataset.id}"] .cst-prim`); };
ACT.cstCtRemove = el => {
  const D = cstDraft(), ct = D.contacts.find(x => x.id === el.dataset.id); if (!ct || D.contacts.length < 2) return;
  const go_ = () => { D.contacts = D.contacts.filter(x => x.id !== ct.id); if (!D.contacts.some(x => x.primary)) D.contacts[0].primary = true; D.dirty = true; cstCtRepaint(); toast(`Contact ${ct.name ? esc(ct.name) + ' ' : ''}removed${ct.primary ? ` · ${esc(D.contacts[0].name || 'the first contact')} is now the SPOC` : ''}`, 'info'); };
  if (!ct.name && !ct.phone && !ct.email) return go_();
  cstAsk(el, `Remove <b>${esc(ct.name || 'this contact')}</b> from this client?`, 'Remove', go_);
};

function cstPkgsHTML() {
  const D = cstDraft();
  if (!D.billing) return `<div class="cst-pk-hint">${ic('info', 'sm')}<span>Choose <b>Package</b> to bundle checks at a fixed price, <b>Per check</b> when the client orders individual checks (for example only a Residence Address Check), or <b>Package + per check</b> for both.</span></div>`;
  const items = cstTplItems(D.code), err = cstTpls() === null, both = D.billing === 'both';
  const pk = D.billing === 'check' ? '' : `${both ? `<h4 class="cst-subh">${ic('package', 'sm')}Packages</h4>` : ''}${cstPkListHTML(items)}`;
  const ck = D.billing === 'package' ? '' : `<h4 class="cst-subh ${both ? 'cst-subh2' : ''}">${ic('list-checks', 'sm')}Per-check rates</h4>${cstRatesHTML(items)}`;
  return `${err ? `<div class="callout bad">${ic('circle-x')}<div>Form templates could not be loaded. Reload the page and try again.</div></div>` : !items.length ? `<div class="callout warn">${ic('triangle-alert')}<div>No active verification templates are available. Activate templates in <a href="/forms">Form Templates</a> first.</div></div>` : ''}${pk}${ck}`;
}
/* per-check rates: the only checks that can be ordered for this client, each with its own price */
const cstRtListHTML = () => { const D = cstDraft(); return D.rates.length ? `<div class="cst-rts">${cstRtSort(D.rates).map(r => { const t = cstTpl(r.tpl), dead = !t || t.status !== 'Active'; return `<div class="cst-rt ${dead ? 'dead' : ''}" data-rt="${esc(r.tpl)}"><span class="cst-rt-i">${ic('file-text', 'sm')}</span><div class="cst-rt-t"><b>${esc(cstTplName(r.tpl))}</b><small>${t ? `${esc(t.code)} · v${esc(cstTplVer(t))}` : 'Template removed'}${dead ? ' · no longer active' : ''}</small></div>${(sv => sv.length > 1 ? `<select class="select sm cst-rt-svc" data-rtsvc="${esc(r.tpl)}" aria-label="Service for ${esc(cstTplName(r.tpl))}">${sv.map(k => `<option value="${k.code}" ${cstSvcOf(r)?.code === k.code ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select>` : `<span class="cst-rt-svc1">${sv[0] ? esc(sv[0].name) : ''}</span>`)(cstSvcs(r.tpl))}<div class="field">${amtInp({ v: r.amount, dec: 2, ph: '0.00', attrs: `data-rtv="${esc(r.tpl)}" aria-label="Rate for ${esc(cstTplName(r.tpl))}"` })}</div><button type="button" class="btn xs ghost icon cst-rm" data-act="cstRtRm" data-t="${esc(r.tpl)}" title="Remove check" aria-label="Remove ${esc(cstTplName(r.tpl))}">${ic('trash-2', 'sm')}</button><div class="cst-rt-ref">${cstRefHTML(r)}</div><div class="cst-rt-appr">${cstApprFormRt(r)}</div></div>`; }).join('')}</div>` : ''; };
function cstRatesHTML(items) {
  const D = cstDraft();
  return `<p class="small faint cst-rt-p">Only the checks listed here can be ordered for this client. Each is billed at its own rate per candidate, excluding taxes. Rates start at the Verification Catalogue’s company price — the client price and average cost are shown so you can see the margin.</p>
   <div class="field" id="cstRtF"><div id="cstRtList">${cstRtListHTML()}</div>
   <button type="button" class="cst-addpk" id="cstRtAdd" data-act="cstRtPick" aria-haspopup="listbox" aria-expanded="false" ${items.length ? '' : 'disabled'}>${ic('plus', 'sm')}<span>${D.rates.length ? 'Add or change checks' : 'Select checks'}</span></button></div>`;
}
const cstRatesRepaint = () => { const w = $('#cstRtList'); if (!w) return; w.innerHTML = cstRtListHTML(); const b = $('#cstRtAdd span'); if (b) b.textContent = cstDraft().rates.length ? 'Add or change checks' : 'Select checks'; const f = $('#cstRtF'); f?.classList.remove('bad'); f?.querySelector(':scope > .err')?.remove(); };
function cstPkListHTML(items) {
  const D = cstDraft();
  return `<div class="cst-pks">${D.packages.map((p, i) => `<div class="cst-pk" data-pk="${p.id}">
     <div class="cst-pk-h"><span class="cst-pk-n">${i + 1}</span><b>${esc(p.name || `Package ${i + 1}`)}</b>${p.status === 'Inactive' ? '<span class="chip pause">Inactive</span>' : ''}<div class="grow"></div>${D.packages.length > 1 ? `<button type="button" class="btn xs ghost cst-rm" data-act="cstPkRemove" data-id="${p.id}">${ic('trash-2', 'sm')}Remove</button>` : ''}</div>
     <div class="cst-pk-g">
      ${field('Package name', `<input class="input" id="pk_${p.id}_name" data-pk="${p.id}" data-pf="name" value="${esc(p.name)}" placeholder="e.g. Standard Verification" maxlength="60">`, { req: true })}
      ${field('Package amount', amtInp({ id: `pk_${p.id}_amount`, v: p.amount, dec: 2, ph: '0.00', attrs: `data-pk="${p.id}" data-pf="amount"` }), { req: true, hint: 'Per candidate, excluding taxes' })}
      ${field('Form templates', `<div class="cst-tpl" id="pk_${p.id}_tpls">${cstTplChips(p.tpls, { act: 'cstPkTplRm', data: `data-id="${p.id}"` })}<button type="button" class="cst-add" data-act="cstPkTplPick" data-id="${p.id}" aria-haspopup="listbox" aria-expanded="false" ${items.length ? '' : 'disabled'}>${ic('plus', 'sm')}${p.tpls.length ? 'Add or change templates' : 'Select form templates'}</button></div>`, { req: true, full: true, hint: `${p.tpls.length} selected · active verification templates from Form Templates` })}
      <div class="cst-pksv-w full">${cstPkSvcHTML(p.tpls, p.svcs, `data-pkid="${p.id}"`)}</div>
      <div class="cst-rt-ref cst-pk-ref full">${cstPkRefHTML(p.tpls, p.amount, `data-act="cstPkDef" data-id="${p.id}"`, p.svcs)}</div>
      <div class="cst-appr-w full">${cstApprFormPk(p)}</div>
     </div></div>`).join('')}</div>
   <button type="button" class="cst-addpk" data-act="cstPkAdd">${ic('package-plus', 'sm')}Add another package</button>`;
}
/* keep the draft in step with typing */
const cstFieldOk = t => { t.closest('.field')?.classList.remove('bad'); t.closest('.field')?.querySelector('.err')?.remove(); };
document.addEventListener('input', e => {
  const t = e.target; if (!t.closest || !t.closest('#cstForm')) return; const D = S.cstDraft; if (!D) return;
  if (t.dataset.cf === 'name' && !D.logo) { const b = $('#cstLogo .cst-lg-box'); if (b) b.innerHTML = (t.value.trim() ? `<b>${esc(initials(t.value.trim()))}</b>` : ic('image')) + '<input type="file" id="cstLogoIn" accept=".png,.jpg,.jpeg,.svg,.webp,image/png,image/jpeg,image/svg+xml,image/webp" hidden>'; }
  if (t.dataset.cf) { let v = t.value; if (t.dataset.cf === 'code') { const p = t.selectionStart; v = v.toUpperCase().replace(/[^A-Z0-9]/g, ''); t.value = v; try { t.setSelectionRange(p, p); } catch (_) { } } D[t.dataset.cf] = v; D.dirty = true; cstFieldOk(t); }
  if (t.dataset.ct) { const ct = D.contacts.find(x => x.id === t.dataset.ct); if (!ct) return; ct[t.dataset.cf2] = t.value; D.dirty = true; cstFieldOk(t); if (t.dataset.cf2 === 'name') { const h = t.closest('.cst-ct')?.querySelector('.cst-ct-h b'); if (h) h.textContent = t.value || `Contact ${D.contacts.indexOf(ct) + 1}`; } }
  if (t.dataset.rtv) { const r = D.rates.find(x => x.tpl === t.dataset.rtv); if (!r) return; r.amount = amtRaw(t.value); D.dirty = true; cstFieldOk(t); const ref = t.closest('.cst-rt')?.querySelector('.cst-rt-ref'); if (ref) ref.innerHTML = cstRefHTML(r); const ap = t.closest('.cst-rt')?.querySelector('.cst-rt-appr'); if (ap) ap.innerHTML = cstApprFormRt(r); }
  if (t.dataset.pkwhy) { const p = D.packages.find(x => x.id === t.dataset.pkwhy); if (p) { p.why = t.value; D.dirty = true; cstFieldOk(t); } }
  if (t.dataset.rtwhy) { const r = D.rates.find(x => x.tpl === t.dataset.rtwhy); if (r) { r.why = t.value; D.dirty = true; cstFieldOk(t); } }
  if (t.dataset.pk) { const p = D.packages.find(x => x.id === t.dataset.pk); if (!p) return; p[t.dataset.pf] = t.dataset.pf === 'amount' ? amtRaw(t.value) : t.value; D.dirty = true; cstFieldOk(t); if (t.dataset.pf === 'amount') cstPkRefPaint(p); if (t.dataset.pf === 'name') { const h = t.closest('.cst-pk')?.querySelector('.cst-pk-h b'); if (h) h.textContent = t.value || `Package ${D.packages.indexOf(p) + 1}`; } }
});
const cstPkgsRepaint = focusSel => { const w = $('#cstPkgs'); if (!w) return; w.innerHTML = cstPkgsHTML(); if (focusSel) $(focusSel)?.focus(); };
ACT.cstBillSet = el => {
  const D = cstDraft(), v = el.dataset.v; if (D.billing === v) return; D.billing = v; D.dirty = true;
  $$('.cst-seg [data-act=cstBillSet]').forEach(b => { const y = b.dataset.v === v; b.classList.toggle('on', y); b.setAttribute('aria-checked', y); });
  if (v !== 'check' && !D.packages.length) D.packages.push(cstBlankPk());
  const w = $('#cstPkgs'); w.classList.add('cst-swap'); cstPkgsRepaint(); requestAnimationFrame(() => w.classList.remove('cst-swap'));
  $('#cstPkgSec')?.classList.remove('bad');
};
ACT.cstPkAdd = () => { const D = cstDraft(), p = cstBlankPk(); D.packages.push(p); D.dirty = true; cstPkgsRepaint(`#pk_${p.id}_name`); $(`.cst-pk[data-pk="${p.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
ACT.cstPkRemove = el => {
  const D = cstDraft(), p = D.packages.find(x => x.id === el.dataset.id); if (!p) return;
  const c = D.forId ? cstBy(D.forId) : null, used = c ? cstPkgUse(c, p.id) : 0;
  const go_ = () => { D.packages = D.packages.filter(x => x.id !== p.id); D.dirty = true; cstPkgsRepaint(); toast(`Package ${p.name ? `“${esc(p.name)}” ` : ''}removed — save to keep this change`, 'info'); };
  if (used) { toast(`“${esc(p.name)}” is used by ${used} case${used > 1 ? 's' : ''} — deactivate it from the Packages tab instead`, 'warn'); return; }
  if (!p.name && !p.amount && !p.tpls.length) return go_();
  cstAsk(el, `Remove <b>${esc(p.name || 'this package')}</b> with ${p.tpls.length} form template${p.tpls.length === 1 ? '' : 's'}?`, 'Remove package', go_);
};
ACT.cstPkTplPick = el => {
  const D = cstDraft(), p = D.packages.find(x => x.id === el.dataset.id); if (!p) return;
  cstPick(el, { title: 'Form templates', ph: 'Search form templates…', multi: true, items: cstTplItems(D.code), sel: new Set(p.tpls), emptyText: 'No active verification templates',
    onChange: v => { p.tpls = [...new Set(v)]; D.dirty = true; const w = $(`#pk_${p.id}_tpls`); if (w) { const f = w.closest('.field'); f.classList.remove('bad'); f.querySelector('.err')?.remove(); w.querySelector('.cst-chips')?.remove(); w.insertAdjacentHTML('afterbegin', cstTplChips(p.tpls, { act: 'cstPkTplRm', data: `data-id="${p.id}"` })); const b = w.querySelector('.cst-add'); b.lastChild.textContent = p.tpls.length ? 'Add or change templates' : 'Select form templates'; const h = f.querySelector('.hint'); if (h) h.textContent = `${p.tpls.length} selected · active verification templates from Form Templates`; } cstPkSvcPaint(p); } });
};
ACT.cstRtPick = el => {
  const D = cstDraft();
  cstPick(el, { title: 'Checks for this client', ph: 'Search checks…', multi: true, items: cstTplItems(D.code), sel: new Set(D.rates.map(r => r.tpl)), emptyText: 'No active verification templates',
    onChange: v => { const keep = new Map(D.rates.map(r => [r.tpl, r])), next = [...new Set(v)]; D.rates = [...D.rates.filter(r => next.includes(r.tpl)), ...next.filter(id => !keep.has(id)).map(cstNewRate)]; D.dirty = true; cstRatesRepaint(); } });
};
/* service change: move the rate to the new default unless it was edited by hand */
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || !t.dataset.rtsvc || !S.cstDraft) return;
  const D = S.cstDraft, r = D.rates.find(x => x.tpl === t.dataset.rtsvc); if (!r) return;
  const old = cstSvcOf(r); r.svc = t.value; const nk = cstSvcOf(r);
  if (nk && (r.amount === '' || (old && +r.amount === old.price))) r.amount = String(nk.price);
  D.dirty = true; cstRatesRepaint(); $(`[data-rtsvc="${r.tpl}"]`)?.focus();
});
ACT.cstRtDef = el => { const D = cstDraft(), r = D.rates.find(x => x.tpl === el.dataset.t), k = r && cstSvcOf(r); if (!k) return; r.amount = String(k.price); D.dirty = true; cstRatesRepaint(); $(`[data-rtv="${r.tpl}"]`)?.focus(); };
ACT.cstRtRm = el => { const D = cstDraft(); D.rates = D.rates.filter(r => r.tpl !== el.dataset.t); D.dirty = true; cstRatesRepaint(); $('#cstRtAdd')?.focus(); };
ACT.cstPkDef = el => { const D = cstDraft(), p = D.packages.find(x => x.id === el.dataset.id); if (!p || !p.tpls.length) return; p.amount = String(cstPkSum(p.tpls, p.svcs).k.price); D.dirty = true; const i = $(`#pk_${p.id}_amount`); if (i) { i.value = amtFmt(p.amount, 2); cstFieldOk(i); } cstPkRefPaint(p); i?.focus(); };
ACT.cstPkTplRm = el => { const D = cstDraft(), p = D.packages.find(x => x.id === el.dataset.id); if (!p) return; p.tpls = p.tpls.filter(t => t !== el.dataset.t); D.dirty = true; cstPkgsRepaint(`[data-act=cstPkTplPick][data-id="${p.id}"]`); };
ACT.cstRepPick = el => {
  const D = cstDraft(), reps = cstTpls('Report') || [];
  cstPick(el, { title: 'Report format', ph: 'Search report formats…', items: reps.map(t => ({ v: t.id, l: t.name, sub: `${t.code} · v${cstTplVer(t)}` })), sel: D.report, emptyText: 'No active report formats',
    onChange: v => { D.report = v; D.dirty = true; const t = cstTpl(v); el.innerHTML = `<span><b>${esc(t.name)}</b><small>${esc(t.code)} · v${esc(cstTplVer(t))}</small></span>${ic('chevron-down', 'sm')}`; const f = el.closest('.field'); f.classList.remove('bad'); f.querySelector('.err')?.remove(); } });
};
const cstFormClose = () => { cstPickClose(); cstAskClose(); S.cstDraft = null; closeAll(); };
ACT.cstCancel = el => {
  const D = S.cstDraft; if (!$('.modal #cstForm')) { closeAll(); return; }
  if (D && D.dirty) { const a = el && el.closest && el.closest('.modal') ? el : $('.modal [data-act=cstCancel].btn'); cstAsk(a || $('.modal .m-f'), 'You have unsaved changes. Close without saving?', 'Discard changes', cstFormClose); }
  else cstFormClose();
};
/* validate the whole draft; returns the first invalid element (or null) */
function cstValidate() {
  const D = cstDraft(), root = $('#cstForm'); cstErrClear(root); $('#cstPkgSec')?.classList.remove('bad');
  const errs = [], E = (sel, msg) => { const el = $(sel); if (el) { cstErr(el, msg); errs.push(el); } };
  if (!D.name.trim()) E('#cf_name', 'Enter the client name'); else if (D.name.trim().length < 2) E('#cf_name', 'Use at least 2 characters');
  if (!D.code) E('#cf_code', 'Enter a short code'); else if (!CST_RE.code.test(D.code)) E('#cf_code', 'Use 2–10 letters or digits');
  else { const dup = cstAll().find(c => c.code === D.code && c.id !== D.forId); if (dup) E('#cf_code', `“${D.code}” is already used by ${dup.name}`); }
  if (!D.address.trim()) E('#cf_address', 'Enter the address');
  if (!D.ispoc) E('#cf_ispoc', 'Choose our internal SPOC for this client');
  const mails = new Map(), phones = new Map();
  D.contacts.forEach(ct => {
    const em = ct.email.trim().toLowerCase(), ph = ct.phone.replace(/\D/g, '').slice(-10);
    if (!ct.name.trim()) E(`#ct_${ct.id}_name`, ct.primary ? 'Enter the SPOC name' : 'Enter the contact name');
    if (!(ct.designation || '').trim()) E(`#ct_${ct.id}_designation`, 'Enter the designation');
    if (!ct.phone.trim()) E(`#ct_${ct.id}_phone`, 'Enter the mobile number'); else if (!cstPhoneOk(ct.phone)) E(`#ct_${ct.id}_phone`, 'Enter a valid 10-digit Indian number (mobile or landline with STD code)'); else if (phones.has(ph)) E(`#ct_${ct.id}_phone`, `Same number as ${phones.get(ph) || 'another contact'}`);
    if (!ct.email.trim()) E(`#ct_${ct.id}_email`, 'Enter an email address'); else if (!CST_RE.email.test(ct.email.trim())) E(`#ct_${ct.id}_email`, 'Enter a valid email address'); else if (mails.has(em)) E(`#ct_${ct.id}_email`, `Same email as ${mails.get(em) || 'another contact'}`);
    if (em) mails.set(em, ct.name.trim()); if (ph.length === 10) phones.set(ph, ct.name.trim());
  });
  if (D.contacts.filter(x => x.primary).length !== 1) { D.contacts.forEach((x, i) => { x.primary = i === 0; }); cstCtRepaint(); }
  if ((cstTpls('Report') || []).length && !D.report) E('#cf_report', 'Select a report format');
  else if (D.report && cstTpl(D.report)?.status !== 'Active') E('#cf_report', 'This report format is no longer active — choose another');
  if (!D.billing) { const s = $('#cstPkgSec'); s?.classList.add('bad'); toast('Choose how this client is billed', 'warn'); errs.push($('[data-act=cstBillSet]')); }
  if (D.billing && D.billing !== 'package') {
    if (!D.rates.length) E('#cstRtAdd', 'Select at least one check and enter its rate');
    D.rates.forEach(r => {
      const sel = `[data-rtv="${r.tpl}"]`, n = +r.amount;
      if (cstTpl(r.tpl)?.status !== 'Active') E(sel, 'This check is no longer active — remove it');
      else if (r.amount === '' || r.amount == null) E(sel, 'Enter the rate'); else if (!(n > 0)) E(sel, 'Rate must be more than ₹0'); else if (n > 1000000) E(sel, 'Rate can’t exceed ₹10,00,000');
    });
  }
  if (D.billing && D.billing !== 'check') {
    if (!D.packages.length) { errs.push($('[data-act=cstPkAdd]')); toast('Add at least one package, or choose Per check', 'warn'); }
    const seen = new Set();
    D.packages.forEach(p => {
      const nm = p.name.trim(), key = nm.toLowerCase();
      if (!nm) E(`#pk_${p.id}_name`, 'Enter a package name'); else if (nm.length < 2) E(`#pk_${p.id}_name`, 'Use at least 2 characters'); else if (seen.has(key)) E(`#pk_${p.id}_name`, 'Another package already has this name'); seen.add(key);
      const n = +p.amount; if (p.amount === '' || p.amount == null) E(`#pk_${p.id}_amount`, 'Enter the package amount'); else if (!(n > 0)) E(`#pk_${p.id}_amount`, 'Amount must be more than ₹0'); else if (n > 1000000) E(`#pk_${p.id}_amount`, 'Amount can’t exceed ₹10,00,000');
      if (!p.tpls.length) E(`#pk_${p.id}_tpls`, 'Select at least one form template');
      else if (new Set(p.tpls).size !== p.tpls.length) E(`#pk_${p.id}_tpls`, 'A form template is selected more than once');
      else { const dead = p.tpls.filter(t => cstTpl(t)?.status !== 'Active'); if (dead.length && p.status === 'Active') E(`#pk_${p.id}_tpls`, `${dead.length} template${dead.length > 1 ? 's are' : ' is'} no longer active — remove ${dead.length > 1 ? 'them' : 'it'}`); }
    });
  }
  /* prices below the client price need a reason for the Head Admin */
  if (D.billing && D.billing !== 'check') D.packages.forEach(p => { if (cstApprState(p, cstOldPk(p.id), cstFloorPk(p)) === 'new' && (p.why || '').trim().length < 3) E(`[data-pkwhy="${p.id}"]`, 'Give the reason for the Head Admin'); });
  if (D.billing && D.billing !== 'package') D.rates.forEach(r => { if (cstApprState(r, cstOldRt(r.tpl), cstFloorRt(r)) === 'new' && (r.why || '').trim().length < 3) E(`[data-rtwhy="${r.tpl}"]`, 'Give the reason for the Head Admin'); });
  clValidate(D, E);
  return errs.find(Boolean) || null;
}
ACT.cstSave = el => {
  if (el.getAttribute('aria-busy') === 'true') return;
  const bad = cstValidate();
  if (bad) { bad.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => bad.focus?.({ preventScroll: true }), 250); const n = $$('#cstForm .field.bad').length; if (n) toast(`Fix ${n} highlighted field${n > 1 ? 's' : ''} to continue`, 'warn'); return; }
  $$('[data-act=cstSave]').forEach(b => { b.setAttribute('aria-busy', 'true'); b.disabled = true; });
  setTimeout(async () => {
    const D = cstDraft(), now = cstNow(); let undo = () => {};
    try {
      let c = D.forId ? cstBy(D.forId) : null; const isNew = !c;
      const bill = D.billing, hasPk = bill !== 'check', hasChk = bill !== 'package';
      const pk = hasPk ? D.packages.map(p => ({ id: p.id, name: p.name.trim(), tpls: [...new Set(p.tpls)], svcs: cstPkSvcClean([...new Set(p.tpls)], p.svcs), amount: amtRaw(p.amount), status: p.status || 'Active', created: p.created || now, modified: now, by: cstWho() })) : (c ? c.packages : []);
      const rates = hasChk ? D.rates.map(r => ({ tpl: r.tpl, svc: cstSvcOf(r)?.code || '', amount: amtRaw(r.amount) })) : (c ? cstRates(c) : []);
      const reqs = [];   // prices below the client price → approval requests
      if (hasPk) pk.forEach(x => { const o = c ? c.packages.find(y => y.id === x.id) : null, src = D.packages.find(y => y.id === x.id); if (cstApprResolve(x, o, cstFloorPk(x), (src?.why || '').trim())) reqs.push([x.name, x]); });
      if (hasChk) rates.forEach(x => { const o = c ? cstRates(c).find(y => y.tpl === x.tpl) : null, src = D.rates.find(y => y.tpl === x.tpl); if (cstApprResolve(x, o, cstFloorRt(x), (src?.why || '').trim())) reqs.push([cstTplName(x.tpl), x]); });
      const cts = D.contacts.map(x => ({ id: x.id, name: x.name.trim(), designation: (x.designation || '').trim(), phone: x.phone.trim(), email: x.email.trim(), primary: !!x.primary, approver: !!x.approver }));
      if (isNew) { c = { id: cstNextId(), status: 'Active', created: now, by: cstWho(), log: [], cases: [], packages: [], contacts: [] }; cstStore().list.unshift(c); }
      const before = isNew ? null : JSON.parse(JSON.stringify(c));
      undo = () => { if (isNew) { const L = cstStore().list, i = L.indexOf(c); if (i >= 0) L.splice(i, 1); } else { Object.keys(c).forEach(k => delete c[k]); Object.assign(c, before); } };
      Object.assign(c, { logo: D.logo || '', name: D.name.trim(), code: D.code, address: D.address.trim(), contacts: cts, ispoc: D.ispoc, report: D.report, billing: bill, pkgOn: hasPk, packages: pk, rates });
      cstSyncPrimary(c);
      cstAgrCommit(c, D.agreement);
      if (isNew) cstLog(c, 'Client created', `${c.code} · ${cts.length} contact${cts.length === 1 ? '' : 's'} · ${CST_BILL[bill]}${hasPk ? ` · ${cstPl(pk.length, 'package')}` : ''}${hasChk ? ` · ${cstPl(rates.length, 'check rate')}` : ''}`);
      if (isNew) { if (cts.some(x => x.approver)) cstLog(c, 'Approvers set', cts.filter(x => x.approver).map(x => x.name).join(', ')); }
      else {
        const L = { name: 'Name', code: 'Short code', address: 'Address' }, ch = Object.keys(L).filter(k => before[k] !== c[k]).map(k => L[k]);
        if (before.report !== c.report) ch.push('Report format');
        if ((before.logo || '') !== (c.logo || '')) cstLog(c, c.logo ? (before.logo ? 'Logo replaced' : 'Logo added') : 'Logo removed');
        if (ch.length) cstLog(c, 'Client details updated', ch.join(', '));
        const ob = new Map((before.contacts || []).map(x => [x.id, x]));
        cts.forEach(x => { const o = ob.get(x.id); if (!o) cstLog(c, 'Contact added', `${x.name} · ${x.email}`); else if (o.name !== x.name || (o.designation || '') !== x.designation || o.phone !== x.phone || o.email !== x.email) cstLog(c, 'Contact updated', x.name); if (!!(o && o.approver) !== x.approver) cstLog(c, x.approver ? 'Approver added' : 'Approver removed', x.name); ob.delete(x.id); });
        ob.forEach(o => cstLog(c, 'Contact removed', o.name));
        const op = (before.contacts || []).find(x => x.primary), np = cts.find(x => x.primary);
        if (op && np && op.id !== np.id) cstLog(c, 'SPOC changed', `${op.name} → ${np.name}`);
        if ((before.ispoc || '') !== (c.ispoc || '')) cstLog(c, 'Internal SPOC changed', `${cstUserBy(before.ispoc)?.name || 'None'} → ${cstUserBy(c.ispoc)?.name || 'None'}`);
        if (cstBill(before) !== bill) cstLog(c, 'Billing type changed', `${CST_BILL[cstBill(before)]} → ${CST_BILL[bill]}`);
        if (hasChk) {
          const old = new Map(cstRates(before).map(r => [r.tpl, r]));
          rates.forEach(r => { const o = old.get(r.tpl); if (!o) cstLog(c, 'Check rate added', `${cstTplName(r.tpl)}${cstSvcOf(r) ? ` (${cstSvcOf(r).name})` : ''} · ${cstAmt(r.amount)}`); else if (o.amount !== r.amount || (o.svc || '') !== r.svc) cstLog(c, 'Check rate updated', `${cstTplName(r.tpl)}${(o.svc || '') !== r.svc ? ` · ${cstSvcOf(r)?.name || 'service changed'}` : ''} · ${cstAmt(o.amount)} → ${cstAmt(r.amount)}`); old.delete(r.tpl); });
          old.forEach(o => cstLog(c, 'Check rate removed', cstTplName(o.tpl)));
        }
        if (c.pkgOn) {
          const old = new Map((before.packages || []).map(p => [p.id, p]));
          pk.forEach(p => { const o = old.get(p.id); if (!o) cstLog(c, 'Package added', `${p.name} · ${cstAmt(p.amount)} · ${p.tpls.length} form${p.tpls.length === 1 ? '' : 's'}`); else { const d = []; if (o.name !== p.name) d.push(`renamed from “${o.name}”`); if (o.amount !== p.amount) d.push(`amount ${cstAmt(o.amount)} → ${cstAmt(p.amount)}`); if (o.tpls.join() !== p.tpls.join()) d.push(`forms ${o.tpls.length} → ${p.tpls.length}`); if (JSON.stringify(cstPkSvcClean(o.tpls, o.svcs)) !== JSON.stringify(p.svcs)) d.push('services changed'); if (d.length) cstLog(c, 'Package updated', `${p.name} · ${d.join(' · ')}`); } old.delete(p.id); });
          old.forEach(o => cstLog(c, 'Package removed', o.name));
        }
        if ((before.agreement?.key || null) !== (c.agreement?.key || null)) cstLog(c, c.agreement ? (before.agreement ? 'Agreement replaced' : 'Agreement uploaded') : 'Agreement removed', c.agreement ? c.agreement.name : before.agreement?.name || '');
      }
      reqs.forEach(([n, x]) => cstLog(c, 'Price approval requested', `${n} · ${cstAmt(x.amount)} (client price ${cstAmt(String(x.appr.floor))}) · ${x.appr.reason}`));
      const login = clOf(D); if (login) cstLog(c, 'Client login created', `${login.username} · ${CL_ROLES[login.role]}`);
      if (cstLive()) await cstPut(c, isNew, login); else if (!cstSave()) throw new Error('save');
      /* a new client starts with the check forms of the packages / checks it is billed for (Assigned checks can change them) */
      let nCk = 0; if (isNew && !(CLIENT_CHECKS[c.code] || []).length) { const codes = new Set([...rates.map(r => r.tpl), ...pk.flatMap(p => p.tpls)].flatMap(id => (cstTpl(id) || {}).services || [])); const ks = BVS_CHECKS.map(x => x[0]).filter(k => [...codes].some(cd => PKG_BVS[cd] === k)); if (ks.length) { CLIENT_CHECKS[c.code] = ks; nCk = ks.length; if (cstLive()) SQ_BRIDGE.saveNow(); } }
      cstFormClose(); rerender();
      if (reqs.length) setTimeout(() => toast(`${cstPl(reqs.length, 'price')} sent for Head Admin approval — not available for new cases until approved`, 'info'), 300);
      cstBellSync(); if (login) setTimeout(() => clShow(c, login), 250);
      toast(isNew ? `${esc(c.name)} created · ${CST_BILL[bill]} billing${nCk ? ` · ${nCk} ${nCk === 1 ? 'check' : 'checks'} assigned` : ' · assign its checks next'} · <a href="#" data-act="cstOpen" data-id="${c.id}">View client</a>` : `${esc(c.name)} saved`);
    } catch (err) {
      console.error(err); undo();
      toast(err.status ? esc(err.message) : 'Couldn’t save the client — please try again', 'bad');
      const f = err.body && err.body.field; if (/^login_/.test(f || '')) { const i = $(`#cl_${f.slice(6)}`); if (i) { cstErr(i, err.message); i.scrollIntoView({ block: 'center' }); i.focus({ preventScroll: true }); } } if (f === 'code' || f === 'name') { const i = $(`#cf_${f}`); if (i) { cstErr(i, err.message); i.scrollIntoView({ block: 'center' }); i.focus({ preventScroll: true }); } }
      $$('[data-act=cstSave]').forEach(b => { b.removeAttribute('aria-busy'); b.disabled = false; });
    }
  }, 450);
};

/* =====================================================================================================
   AGREEMENT — drag & drop upload, preview, download, replace, remove
   ===================================================================================================== */
const cstExt = n => (String(n).split('.').pop() || '').toLowerCase();
function cstAgrHTML(a, mode) {
  const can = mode === 'form' || mode === 'tab';
  if (!a) return can ? `<label class="cst-drop" data-cstdrop="${mode}" tabindex="0" role="button" aria-label="Upload agreement — drag a file here or press Enter to browse">${ic('cloud-upload')}<b>Drag & drop the signed agreement</b><span>or <u>browse files</u></span><input type="file" id="cstAgrIn" data-cstmode="${mode}" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" hidden></label>`
    : `<div class="cst-none">${ic('file', 'sm')}No agreement uploaded</div>`;
  const ext = cstExt(a.name), img = ['png', 'jpg', 'jpeg'].includes(ext), mem = CST_MEM[a.key], hasData = !!(mem || cstAgrData(a.key));
  return `<div class="cst-file"><span class="cst-fi ${ext}">${ic(img ? 'image' : 'file-text')}<em>${esc(ext.toUpperCase())}</em></span><div class="cst-fm"><b title="${esc(a.name)}">${esc(a.name)}</b><small>${cstSize(a.size)} · uploaded ${cstD(a.at)} by ${esc(a.by)}${a.sample ? ' · sample record' : ''}</small></div>
   <div class="cst-fa"><button type="button" class="btn xs ghost icon" data-act="cstAgrView" data-mode="${mode}" title="Preview" aria-label="Preview agreement">${ic('eye', 'sm')}</button><button type="button" class="btn xs ghost icon" data-act="cstAgrGet" data-mode="${mode}" title="Download" aria-label="Download agreement" ${hasData ? '' : 'disabled'}>${ic('download', 'sm')}</button>${can ? `<button type="button" class="btn xs ghost icon" data-act="cstAgrReplace" data-mode="${mode}" title="Replace" aria-label="Replace agreement">${ic('refresh-cw', 'sm')}</button><button type="button" class="btn xs ghost icon cst-del" data-act="cstAgrRemove" data-mode="${mode}" title="Remove" aria-label="Remove agreement">${ic('trash-2', 'sm')}</button>` : ''}</div>
   ${can ? `<input type="file" id="cstAgrIn" data-cstmode="${mode}" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" hidden>` : ''}</div>`;
}
/* ---------- company logo: PNG / JPG / SVG / WebP ≤ 2 MB, raster scaled to ≤ 256 px, stored as a data URL ---------- */
const CST_LOGO_OK = ['png', 'jpg', 'jpeg', 'svg', 'webp'], CST_LOGO_MAX = 2 * 1048576;
/* logo (or initials) for a client; cls: '' (list / picker) or 'lg' (details header) */
const cstLogo = (c, cls = '') => c && c.logo ? `<span class="cst-logo ${cls}"><img src="${esc(c.logo)}" alt="${esc(c.name)} logo"></span>` : av(c ? c.name : '?', cls ? 'cst-ini-' + cls : '');
function cstLogoTake(file) {
  if (!file) return;
  const ext = cstExt(file.name);
  if (!CST_LOGO_OK.includes(ext)) { toast(`“${esc(file.name)}” isn’t an image — use PNG, JPG, SVG or WebP`, 'bad'); return; }
  if (file.size > CST_LOGO_MAX) { toast(`The logo is ${cstSize(file.size)} — the limit is 2 MB`, 'bad'); return; }
  const r = new FileReader();
  r.onerror = () => toast('Couldn’t read that image — try another file', 'bad');
  r.onload = () => {
    const done = url => { const D = cstDraft(); D.logo = url; D.dirty = true; const w = $('#cstLogo'); if (w) w.outerHTML = cstLogoField(); toast('Logo added — save to keep it'); };
    if (ext === 'svg') return done(r.result);
    const img = new Image();
    img.onload = () => {
      try {
        const k = Math.min(1, 256 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
        const g = cv.getContext('2d'); if (!g) throw new Error('no canvas');
        g.drawImage(img, 0, 0, cv.width, cv.height); done(cv.toDataURL('image/png'));
      } catch (_) { file.size <= 300 * 1024 ? done(r.result) : toast('Couldn’t resize that image — use one under 300 KB', 'bad'); }
    };
    img.onerror = () => toast('That file doesn’t look like a valid image', 'bad');
    img.src = r.result;
  };
  r.readAsDataURL(file);
}
function cstLogoField() {
  const D = cstDraft(), ini = (D.name || '').trim();
  return `<div class="field full" id="cstLogo"><label>Company logo</label><div class="cst-lg">
    <label class="cst-lg-box ${D.logo ? 'has' : ''}" data-cstlogo="1" tabindex="0" role="button" aria-label="${D.logo ? 'Replace logo' : 'Upload logo'} — drag an image here or press Enter to browse">${D.logo ? `<img src="${esc(D.logo)}" alt="Logo preview">` : ini ? `<b>${esc(initials(ini))}</b>` : ic('image')}<input type="file" id="cstLogoIn" accept=".png,.jpg,.jpeg,.svg,.webp,image/png,image/jpeg,image/svg+xml,image/webp" hidden></label>
    <div class="cst-lg-t"><b>${D.logo ? 'Logo added' : 'Add the client’s logo'}</b><span>Shown in lists, on the client page and while creating cases. PNG, JPG, SVG or WebP · up to 2 MB · square works best.</span>
     <div class="cst-lg-a"><button type="button" class="btn sm" data-act="cstLogoPick">${ic('upload', 'sm')}${D.logo ? 'Replace' : 'Upload logo'}</button>${D.logo ? `<button type="button" class="btn sm ghost cst-del" data-act="cstLogoRm">${ic('trash-2', 'sm')}Remove</button>` : ''}</div></div>
   </div></div>`;
}
ACT.cstLogoPick = () => $('#cstLogoIn')?.click();
ACT.cstLogoRm = el => cstAsk(el, 'Remove the logo from this client?', 'Remove', () => { const D = cstDraft(); D.logo = ''; D.dirty = true; const w = $('#cstLogo'); if (w) w.outerHTML = cstLogoField(); });
document.addEventListener('change', e => { if (e.target.id === 'cstLogoIn' && e.target.files && e.target.files[0]) { cstLogoTake(e.target.files[0]); e.target.value = ''; } });
document.addEventListener('dragover', e => { const z = e.target.closest?.('[data-cstlogo]'); if (!z) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; z.classList.add('over'); });
document.addEventListener('dragleave', e => { const z = e.target.closest?.('[data-cstlogo]'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('over'); });
document.addEventListener('drop', e => { const z = e.target.closest?.('[data-cstlogo]'); if (!z) return; e.preventDefault(); z.classList.remove('over'); cstLogoTake(e.dataTransfer.files && e.dataTransfer.files[0]); });
document.addEventListener('keydown', e => { const z = e.target.closest?.('[data-cstlogo]'); if (z && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); z.querySelector('input[type=file]')?.click(); } });
function cstAgrData(key) { try { return (JSON.parse(localStorage.getItem(CST_FILES) || '{}'))[key] || null; } catch (_) { return null; } }
function cstAgrUrl(a) { if (!a) return null; if (CST_MEM[a.key]) return CST_MEM[a.key].url; return cstLive() ? (a.sample ? null : SQ_BRIDGE.apiUrl(`/client-master/agreement/${encodeURIComponent(a.key)}`)) : cstAgrData(a.key); }
/* which agreement object is being worked on: the form draft, or the open client (details → Agreement tab) */
const cstAgrCtx = mode => mode === 'form' ? { get: () => cstDraft().agreement, set: a => { cstDraft().agreement = a; cstDraft().dirty = true; } } : { get: () => cstBy(S.custId)?.agreement || null, set: a => { const c = cstBy(S.custId); const prev = c.agreement; cstAgrCommit(c, a); cstLog(c, a ? (prev ? 'Agreement replaced' : 'Agreement uploaded') : 'Agreement removed', a ? a.name : prev?.name || ''); cstSave(); if (S.route === 'customer') rerender(); } };
function cstAgrTake(file, mode) {
  if (!file) return;
  const ext = cstExt(file.name);
  if (!CST_FILE_OK[ext]) { toast(`“${esc(file.name)}” isn’t supported — use PDF, DOC, DOCX, PNG or JPG`, 'bad'); return; }
  if (file.size > CST_FILE_MAX) { toast(`“${esc(file.name)}” is ${cstSize(file.size)} — the limit is 10 MB`, 'bad'); return; }
  if (!file.size) { toast(`“${esc(file.name)}” is empty`, 'bad'); return; }
  const a = { key: cstUid('ag'), name: file.name, size: file.size, type: file.type || CST_FILE_OK[ext], at: cstNow(), by: cstWho() };
  CST_MEM[a.key] = { url: URL.createObjectURL(file), file };
  const ctx = cstAgrCtx(mode), had = !!ctx.get(); ctx.set(a);
  const w = mode === 'form' ? $('#cstAgr') : $('#cstAgrTab'); if (w) w.innerHTML = cstAgrHTML(a, mode);
  toast(`${had ? 'Agreement replaced' : 'Agreement attached'} · ${esc(file.name)}${mode === 'form' ? ' — save to keep it' : ''}`);
}
/* persist the file content (small files) when the client is saved; drop data that is no longer referenced */
function cstAgrCommit(c, a) {
  const prev = c.agreement; c.agreement = a ? { ...a } : null;
  if (cstLive()) return;                                      // the file goes to the server with the client (cstPut)
  let store = {}; try { store = JSON.parse(localStorage.getItem(CST_FILES) || '{}'); } catch (_) { }
  if (prev && (!a || prev.key !== a.key)) delete store[prev.key];
  const mem = a && CST_MEM[a.key];
  const write = () => { try { localStorage.setItem(CST_FILES, JSON.stringify(store)); } catch (_) { a && (c.agreement.session = true); } };
  if (mem && mem.file.size <= CST_INLINE_MAX && !store[a.key]) { const r = new FileReader(); r.onload = () => { store[a.key] = r.result; write(); }; r.readAsDataURL(mem.file); }
  else { if (mem && mem.file.size > CST_INLINE_MAX) c.agreement.session = true; write(); }
}
document.addEventListener('change', e => { const t = e.target; if (t.id === 'cstAgrIn' && t.files && t.files[0]) { cstAgrTake(t.files[0], t.dataset.cstmode); t.value = ''; } });
document.addEventListener('dragover', e => { const z = e.target.closest?.('.cst-drop'); if (!z) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; z.classList.add('over'); });
document.addEventListener('dragleave', e => { const z = e.target.closest?.('.cst-drop'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('over'); });
document.addEventListener('drop', e => { const z = e.target.closest?.('.cst-drop'); if (!z) return; e.preventDefault(); z.classList.remove('over'); const fl = e.dataTransfer.files; if (fl && fl.length > 1) toast('Drop one file — only the first was used', 'info'); cstAgrTake(fl && fl[0], z.dataset.cstdrop); });
document.addEventListener('keydown', e => { const z = e.target.closest?.('.cst-drop'); if (z && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); z.querySelector('input[type=file]')?.click(); } });
ACT.cstAgrReplace = el => { el.closest('.cst-file')?.querySelector('input[type=file]')?.click(); };
ACT.cstAgrRemove = el => {
  const mode = el.dataset.mode, ctx = cstAgrCtx(mode), a = ctx.get(); if (!a) return;
  const done = () => { ctx.set(null); const w = mode === 'form' ? $('#cstAgr') : $('#cstAgrTab'); if (w) w.innerHTML = cstAgrHTML(null, mode); toast('Agreement removed'); };
  if (mode === 'form') cstAsk(el, `Remove <b>${esc(a.name)}</b>? The change is kept when you save.`, 'Remove', done);
  else cstConfirm('Remove agreement?', `Remove <b>${esc(a.name)}</b>? It is removed immediately and recorded in the activity history.`, 'Remove', done, { icon: 'trash-2' });
};
ACT.cstAgrGet = el => {
  const a = cstAgrCtx(el.dataset.mode).get(), url = cstAgrUrl(a);
  if (!url) { toast('The file content isn’t available in this browser — upload it again to download', 'warn'); return; }
  const l = document.createElement('a'); l.href = url; l.download = a.name; document.body.appendChild(l); l.click(); l.remove();
};
ACT.cstAgrView = el => {
  const mode = el.dataset.mode, a = cstAgrCtx(mode).get(); if (!a) return; const url = cstAgrUrl(a), ext = cstExt(a.name);
  if (mode === 'form') {   /* inside the client popup: a second dialog isn't possible → open in a new tab */
    if (!url) { toast(a.sample ? 'Sample record without the actual file — replace it with the signed agreement to preview' : 'The file content isn’t available in this browser — upload it again', 'warn'); return; }
    if (['doc', 'docx'].includes(ext)) { ACT.cstAgrGet(el); return; }
    const tab = window.open(url, '_blank', 'noopener'); if (!tab) toast('Allow pop-ups to preview, or use Download', 'warn'); return;
  }
  const body = !url ? empty('Preview not available', a.sample ? 'This is a sample record without the actual file. Replace it with the signed agreement to preview it here.' : 'The file was larger than 1.5 MB, so its content was kept only for the browser session it was uploaded in. Upload it again to preview.', 'file')
    : ['png', 'jpg', 'jpeg'].includes(ext) ? `<div class="cst-pv"><img src="${url}" alt="${esc(a.name)}"></div>`
      : ext === 'pdf' ? `<iframe class="cst-pv-f" src="${url}" title="${esc(a.name)}"></iframe>`
        : empty('No in-browser preview for Word files', 'Download the file to open it in Word.', 'file-text', `<button class="btn sm" data-act="cstAgrGet" data-mode="${mode}">${ic('download', 'sm')}Download</button>`);
  modal(esc(a.name), body, { size: 'lg', sub: `${cstSize(a.size)} · uploaded ${cstDT(a.at)} by ${esc(a.by)}`, foot: `<button class="btn" data-act="closeAll">Close</button>${url ? `<button class="btn primary" data-act="cstAgrGet" data-mode="${mode}">${ic('download', 'sm')}Download</button>` : ''}` });
};

/* =====================================================================================================
   3 · CLIENT DETAILS — Overview · Packages · Agreement · Verification Cases · Activity History
   ===================================================================================================== */
VIEWS.customer = () => {
  const c = cstBy(S.custId);
  if (!c) return `${head('Client not found', 'Pick a client from the list.', btn('Back to clients', { ic: 'arrow-left', act: 'go', data: 'data-r="customers"' }))}${card('', empty('No client selected', 'Open a client from the Clients list.', 'handshake', btn('Go to Clients', { c: 'sm primary', act: 'go', data: 'data-r="customers"' })))}`;
  if (S.cstCasesFor !== c.id) { delete TBL.cstCases; S.cstCasesFor = c.id; }
  const t = S.tab.cst || 'overview', apk = cstActivePk(c), cases = cstCaseRows(c), spend = cstAgreedValue(cases);
  const tile = (icn, tone, l, v, s) => `<div class="cdx-m ${tone}"><span class="cdx-mi">${ic(icn, 'sm')}</span><div><small>${l}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div></div>`;
  return `<div class="cdx">
  <div class="fx-head">${c.logo ? `<span class="ph-ic cst-ph-logo" aria-hidden="true"><img src="${esc(c.logo)}" alt=""></span>` : `<span class="ph-ic cst-avatar" aria-hidden="true">${esc(c.code.slice(0, 3))}</span>`}<div class="ph-tx"><span class="ph-eb">Client</span><h1>${esc(c.name)}</h1><p>${esc(c.contact)} · ${esc(c.phone)} · ${esc(c.email)}</p></div>
   <div class="row nowr">${btn(c.status === 'Active' ? 'Deactivate' : 'Activate', { ic: 'power', act: 'cstToggle', data: `data-id="${c.id}"` })}${btn('Edit', { c: 'primary', ic: 'pencil', act: 'cstEdit', data: `data-id="${c.id}"` })}</div></div>
  <div class="cdx-ms">
   ${tile(c.status === 'Active' ? 'circle-check' : 'power', c.status === 'Active' ? 'ok' : 'pause', 'Status', esc(c.status), c.status === 'Active' ? 'Accepting new cases' : 'No new cases')}
   ${cstHasPk(c) ? tile('package', 'blue', 'Active packages', apk.length, cstHasChk(c) ? `+ ${cstPl(cstRates(c).length, 'per-check rate')}` : `${c.packages.length - apk.length} inactive`) : tile('list-checks', 'blue', 'Priced checks', cstRates(c).length || '—', cstRates(c).length ? 'Billed per check' : 'Checks chosen per case')}
   ${tile('list-checks', 'teal', 'Verification cases', cases.length, `${cases.filter(k => k.src === 'new').length} created here`)}
   ${tile('indian-rupee', 'orange', 'Agreed value', spend ? cstAmt(String(spend)) : '—', 'From priced cases')}
  </div>
  ${tabs([['overview', `${ic('layout-dashboard', 'sm')}Overview`], ['packages', `${ic('indian-rupee', 'sm')}Pricing`, (cstHasPk(c) ? c.packages.length : 0) + (cstHasChk(c) ? cstRates(c).length : 0) || null], ['agreement', `${ic('file-text', 'sm')}Agreement`], ['cases', `${ic('list-checks', 'sm')}Verification cases`, cases.length], ...(cstLive() && clMay() ? [['login', `${ic('key-round', 'sm')}Client login`]] : []), ['emails', `${ic('mail', 'sm')}Emails`], ['activity', `${ic('history', 'sm')}Activity history`, c.log.length]], t, 'cst', 'cf-tabs cdx-tabs')}
  <div class="cdx-body" data-tab="${t}">${t === 'packages' ? cstTabPackages(c) : t === 'agreement' ? cstTabAgreement(c) : t === 'cases' ? cstTabCases(c, cases) : t === 'activity' ? cstTabActivity(c) : t === 'login' && clMay() ? clTab(c) : t === 'emails' ? (typeof cstTabEmails === 'function' ? cstTabEmails(c) : '') : cstTabOverview(c, cases)}</div>
  </div>`;
};
const cstAgreedValue = cases => cases.filter(k => k.amount !== '').reduce((a, k) => a + (+k.amount || 0), 0);
const cstCard = (title, body, o = {}) => `<section class="cdx-c ${o.cls || ''}"><header><h3>${o.ic ? `<span class="cdx-ci">${ic(o.ic, 'sm')}</span>` : ''}${title}${o.n != null ? `<span class="cdx-n">${o.n}</span>` : ''}</h3>${o.act || ''}</header>${body}</section>`;
const cstHdrBtn = (l, act, data = '', icn = '') => `<button class="cdx-hb" data-act="${act}" ${data}>${icn ? ic(icn, 'sm') : ''}${l}</button>`;
ACT.cstCopy = el => { const v = el.dataset.v; try { navigator.clipboard.writeText(v).then(() => toast(`Copied ${esc(v)}`), () => toast('Couldn’t copy — select and copy it manually', 'warn')); } catch (_) { toast('Couldn’t copy — select and copy it manually', 'warn'); } };
const cstRel = iso => { const d = new Date(iso), days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? `${days} days ago` : cstD(iso); };
const cstTime = iso => { try { return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }); } catch (_) { return ''; } };
const cstLogIc = a => /created|added|uploaded|enabled/i.test(a) ? ['plus', 'ok'] : /removed|deactivated|turned off/i.test(a) ? ['power', 'pause'] : /case/i.test(a) ? ['user-plus', 'info'] : /activated/i.test(a) ? ['circle-check', 'ok'] : ['pencil', 'accent'];

/* ---------- Overview ---------- */
function cstTabOverview(c, cases) {
  const ag = c.agreement, info = (icn, l, v, o = {}) => `<div class="cdx-f ${o.wide ? 'wide' : ''}"><span class="cdx-fi">${ic(icn, 'sm')}</span><div><small>${l}</small><span>${v}</span></div></div>`;
  const recent = c.log.slice(0, 5);
  return `<div class="cdx-ov">
   <div class="cdx-col">
    ${cstCard('Profile', `<div class="cdx-fs">
      ${info('building-2', 'Client name', `<b>${esc(c.name)}</b>`)}
      ${info('hash', 'Short code', `<span class="cst-code">${esc(c.code)}</span>`)}
      ${info('map-pin', 'Address', esc(c.address), { wide: true })}
      ${info('user-check', 'Internal SPOC (our team)', (u => u ? `<b>${esc(u.name)}</b> <span class="faint">· ${esc(u.role)}</span>` : '<span class="faint">Not assigned</span>')(cstUserBy(c.ispoc)))}
      ${info('file-text', 'Report format', esc(cstReportName(c.report)))}
      ${info('file', 'Agreement', ag ? `<button class="cst-link" data-act="cstTab" data-v="agreement">${esc(ag.name)}</button>` : '<span class="faint">Not uploaded</span>')}
      ${info('calendar', 'Created', `${cstD(c.created)} <span class="faint">· ${esc(c.by || '—')}</span>`)}
      ${info('history', 'Last changed', `${cstD(c.modified)} <span class="faint">· ${cstTime(c.modified)}</span>`)}
     </div>`, { ic: 'building-2', act: cstHdrBtn('Edit', 'cstEdit', `data-id="${c.id}"`, 'pencil') })}
    ${cstCard('Contacts', `<div class="cdx-cts">${c.contacts.map(x => `<div class="cdx-ct ${x.primary ? 'primary' : ''}">
      <div class="cdx-ct-h">${av(x.name)}<div><b>${esc(x.name)}</b>${x.designation ? `<small class="cdx-desig">${esc(x.designation)}</small>` : ''}</div><span class="cdx-ct-tags">${x.primary ? '<span class="cst-prim">SPOC</span>' : '<span class="cdx-sec">Contact</span>'}${x.approver ? `<span class="cst-apvb">${ic('shield-check', 'sm')}Approver</span>` : ''}</span></div>
      <div class="cdx-ct-r"><a href="tel:${esc(x.phone.replace(/\s/g, ''))}">${ic('phone', 'sm')}<span>${esc(x.phone)}</span></a><button class="cdx-cp" data-act="cstCopy" data-v="${esc(x.phone)}" title="Copy number" aria-label="Copy ${esc(x.phone)}">${ic('copy', 'sm')}</button></div>
      <div class="cdx-ct-r"><a href="mailto:${esc(x.email)}">${ic('mail', 'sm')}<span>${esc(x.email)}</span></a><button class="cdx-cp" data-act="cstCopy" data-v="${esc(x.email)}" title="Copy email" aria-label="Copy ${esc(x.email)}">${ic('copy', 'sm')}</button></div>
     </div>`).join('')}</div>`, { ic: 'users', n: c.contacts.length, act: cstHdrBtn('Manage', 'cstEdit', `data-id="${c.id}"`, 'user-plus') })}
   </div>
   <div class="cdx-col">
    ${cstCard('Pricing', cstPriceSummary(c), { ic: 'indian-rupee', act: cstHdrBtn('Manage', 'cstTab', 'data-v="packages"') })}
    ${cstCard('Recent activity', recent.length ? `<ol class="cdx-ra">${recent.map(l => { const [i, tn] = cstLogIc(l.act); return `<li><span class="cdx-rai ${tn}">${ic(i, 'sm')}</span><div><b>${esc(l.act)}</b>${l.detail ? `<p>${esc(l.detail)}</p>` : ''}<small>${cstRel(l.at)} · ${esc(l.by)}</small></div></li>`; }).join('')}</ol>` : '<p class="cdx-e">No activity yet.</p>', { ic: 'history', act: c.log.length > 5 ? cstHdrBtn('View all', 'cstTab', 'data-v="activity"') : '' })}
   </div>
  </div>`;
}

/* overview card: billing type, packages and per-check rates */
function cstPriceSummary(c) {
  const b = cstBill(c), pk = c.packages, rt = cstRates(c);
  const pkH = !cstHasPk(c) ? '' : `${b === 'both' ? '<small class="cdx-pl">Packages</small>' : ''}${pk.length ? `<div class="cdx-pm">${pk.map(p => `<button class="cdx-pmi ${p.status === 'Active' ? '' : 'off'}" data-act="cstPkView" data-id="${p.id}"><span class="cdx-pmt"><b>${esc(p.name)}</b><small>${cstPl(p.tpls.length, 'form')}${p.status === 'Active' ? '' : ' · inactive'}${cstPending(p) ? ' · <span class="cst-pend">pending approval</span>' : ''}</small></span><em>${cstAmt(p.amount)}</em></button>`).join('')}</div>` : '<p class="cdx-e">No packages yet.</p>'}`;
  const rtH = !cstHasChk(c) ? '' : `${b === 'both' ? '<small class="cdx-pl">Per-check rates</small>' : ''}${rt.length ? `<div class="cdx-pm">${rt.map(r => { const t = cstTpl(r.tpl), on = t && t.status === 'Active'; return `<div class="cdx-pmi static ${on ? '' : 'off'}"><span class="cdx-pmt"><b>${esc(cstTplName(r.tpl))}</b><small>${cstSvcOf(r) ? esc(cstSvcOf(r).name) : 'per check'}${on ? '' : ' · not active'}${cstPending(r) ? ' · <span class="cst-pend">pending approval</span>' : ''}</small></span><em>${cstAmt(r.amount)}</em></div>`; }).join('')}</div>` : `<div class="cdx-e">${ic('info', 'sm')}<span>No check rates yet — forms are chosen per case and billed as per the agreement.</span></div>`}`;
  return `<div class="cdx-bt">${cstBillChip(b)}</div>${pkH}${rtH}`;
}
ACT.cstEditPricing = el => { ACT.cstEdit(el); setTimeout(() => $('#cstPkgSec')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 120); };

/* ---------- Pricing: billing type · packages (card grid) · per-check rates ---------- */
function cstTabPackages(c) {
  const b = cstBill(c), d = { package: 'Cases are created from a package — a bundle of forms at a fixed price.', check: 'Cases are created from individual checks — each check is billed at its own rate.', both: 'Cases use a package, or individual checks billed at their own rates.' }[b];
  return `<div class="cdx-bar"><p>Billing type ${cstBillChip(b)} ${d} Edits apply to <b>new</b> cases only — existing cases keep what was agreed.</p>${btn('Change billing type', { ic: 'pencil', act: 'cstEditPricing', data: `data-id="${c.id}"` })}</div>
  ${cstHasPk(c) ? cstTabPkGrid(c) : ''}${cstHasChk(c) ? cstTabRates(c) : ''}
  ${b === 'check' ? `<p class="small faint cdx-more">Need fixed-price bundles too? <button class="cst-link" data-act="cstPkEnable">Add packages for this client</button></p>` : ''}`;
}
function cstTabRates(c) {
  const rt = cstRates(c), used = id => cstCasesOf(c).filter(k => k.bill === 'check' && k.tpls.some(t => t.id === id)).length;
  return `<div class="cdx-sh"><h4>${ic('list-checks', 'sm')}Per-check rates<span>${rt.length}</span></h4>${btn(rt.length ? 'Edit rates' : 'Add check rates', { c: 'sm', ic: rt.length ? 'pencil' : 'plus', act: 'cstEditPricing', data: `data-id="${c.id}"` })}</div>
  ${rt.length ? `<div class="cdx-rtg">${rt.map(r => { const t = cstTpl(r.tpl), on = t && t.status === 'Active', n = used(r.tpl); return `<div class="cdx-rti ${on ? '' : 'off'}"><span class="cst-rt-i">${ic('file-text', 'sm')}</span><div class="cdx-pmt"><b>${esc(cstTplName(r.tpl))}</b><small>${cstSvcOf(r) ? esc(cstSvcOf(r).name) : t ? esc(t.code) : 'Template removed'} · ${cstPl(n, 'case')}${on ? '' : ' · not active'}</small><div class="cst-rt-ref ro">${cstRefHTML(r).replace(/<button[\s\S]*<\/button>/, '')}</div>${cstApprBox(c, 'rt', r)}</div><em>${cstAmt(r.amount)}<small>per check</small></em></div>`; }).join('')}</div>`
    : `<div class="cdx-c"><p class="cdx-e cdx-e-pad">${ic('info', 'sm')}<span>No check rates yet. Any verification form can be selected per case and is billed as per the agreement. Add rates to limit this client to specific checks with a fixed price each.</span></p></div>`}`;
}
function cstTabPkGrid(c) {
  return `<div class="cdx-sh"><h4>${ic('package', 'sm')}Packages<span>${c.packages.length}</span></h4>${btn('Add package', { c: 'sm primary', ic: 'plus', act: 'cstPkNew' })}</div>
  <div class="cdx-pg">${c.packages.map(p => { const used = cstPkgUse(c, p.id), on = p.status === 'Active'; return `<article class="cdx-pk ${on ? '' : 'off'}">
    <header><div><h4><button class="cst-link" data-act="cstPkView" data-id="${p.id}">${esc(p.name)}</button></h4>${cstStatus(p.status)}${cstPending(p) ? ' <span class="chip warn">Pending approval</span>' : ''}</div>
     <div class="cst-acts"><button class="btn xs ghost icon" data-act="cstPkView" data-id="${p.id}" title="View" aria-label="View ${esc(p.name)}">${ic('eye', 'sm')}</button><button class="btn xs ghost icon" data-act="cstPkEdit" data-id="${p.id}" title="Edit" aria-label="Edit ${esc(p.name)}">${ic('pencil', 'sm')}</button><button class="btn xs ghost icon ${on ? 'cst-off' : 'cst-on'}" data-act="cstPkToggle" data-id="${p.id}" title="${on ? 'Deactivate' : 'Activate'}" aria-label="${on ? 'Deactivate' : 'Activate'} ${esc(p.name)}">${ic('power', 'sm')}</button></div></header>
    <div class="cdx-pk-a"><b>${cstAmt(p.amount)}</b><span>per candidate</span></div>
    <div class="cst-rt-ref ro cdx-pk-ref">${cstPkRefHTML(p.tpls, p.amount, '', p.svcs)}</div>
    <div class="cdx-pk-f"><small>${p.tpls.length} form template${p.tpls.length === 1 ? '' : 's'}</small>${cstTplChips(p.tpls)}${cstPkSvcText(p.tpls, p.svcs) ? `<p class="cdx-pk-sv">${cstPkSvcText(p.tpls, p.svcs)}</p>` : ''}</div>
    <div class="cdx-pk-appr">${cstApprBox(c, 'pk', p)}</div>
    <footer><span>${ic('list-checks', 'sm')}${used} case${used === 1 ? '' : 's'}</span><span>${ic('history', 'sm')}Updated ${cstD(p.modified)}</span></footer>
   </article>`; }).join('')}
   <button class="cdx-pk add" data-act="cstPkNew"><span>${ic('package-plus')}</span><b>Add package</b><small>Bundle forms with a price</small></button></div>`;
}

/* ---------- Agreement ---------- */
function cstTabAgreement(c) {
  const a = c.agreement;
  if (!a) return `<div class="cdx-ag"><div class="cdx-c cdx-ag-up"><div id="cstAgrTab">${cstAgrHTML(null, 'tab')}</div><p class="tiny faint">PDF, DOC, DOCX, PNG or JPG · up to 10 MB. Uploading is recorded in the activity history.</p></div></div>`;
  const ext = cstExt(a.name), url = cstAgrUrl(a);
  return `<div class="cdx-ag">
   <section class="cdx-c cdx-doc"><div class="cdx-doc-p ${ext}"><span>${ic(['png', 'jpg', 'jpeg'].includes(ext) ? 'image' : 'file-text')}</span><em>${esc(ext.toUpperCase())}</em></div>
    <div class="cdx-doc-t"><h3 title="${esc(a.name)}">${esc(a.name)}</h3><p>${cstSize(a.size)} · uploaded ${cstD(a.at)} by ${esc(a.by)}</p>
     <div class="cdx-doc-a">${btn('Preview', { c: 'sm', ic: 'eye', act: 'cstAgrView', data: 'data-mode="tab"' })}${btn('Download', { c: 'sm', ic: 'download', act: 'cstAgrGet', data: 'data-mode="tab"', dis: !url })}${btn('Replace', { c: 'sm', ic: 'refresh-cw', act: 'cstAgrReplace', data: 'data-mode="tab"' })}${btn('Remove', { c: 'sm cdx-del', ic: 'trash-2', act: 'cstAgrRemove', data: 'data-mode="tab"' })}</div>
     <div id="cstAgrTab" hidden>${cstAgrHTML(a, 'tab')}</div></div></section>
   ${cstCard('Details', `<dl class="cdx-dl">${[['File name', esc(a.name)], ['Type', esc(ext.toUpperCase())], ['Size', cstSize(a.size)], ['Uploaded', `${cstDT(a.at)}`], ['Uploaded by', esc(a.by)], ['Storage', a.sample ? 'Sample record (no file)' : a.session ? 'This browser session only' : url ? 'Saved with the client' : 'Not available in this browser']].map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>`, { ic: 'info' })}
  </div>`;
}
/* the hidden file card inside the Agreement tab carries the file input used by Replace */
ACT.cstAgrReplace = el => { (el.closest('.cst-file') || el.closest('.cdx-doc') || document)?.querySelector('input[type=file]')?.click(); };

/* ---------- Verification cases (table engine: search, filters, sort, paging, columns) ---------- */
function cstCaseRows(c) {
  const mine = cstCasesOf(c).map(k => ({ src: 'new', srcL: 'Created here', id: k.id, cand: k.cand, pkg: k.pkgName || (k.bill === 'check' ? 'Individual checks' : 'Manual selection'), forms: k.tpls.length, amount: k.amount, amtN: k.amount === '' ? -1 : +k.amount, report: k.report?.name || '—', at: k.at, status: (CANDS.find(x => x.id === k.id) || k).status || 'Created' }));
  const old = (typeof CANDS !== 'undefined' ? CANDS : []).filter(x => x.client === c.code && !x.nw).map(x => ({ src: 'old', srcL: 'Existing', id: x.id, cand: x.name, pkg: x.pkg, forms: (x.checks || []).length, amount: '', amtN: -1, report: '—', at: x.created instanceof Date ? x.created.toISOString() : String(x.created || ''), status: x.status }));
  return [...mine, ...old];
}
function cstTabCases(c, rows) {
  if (!rows.length) return `<div class="cdx-empty">${empty('No verification cases yet', 'Cases created for this client appear here with the forms and price agreed at creation.', 'list-checks')}</div>`;
  return `<div class="cdx-bar"><p>Package or checks, forms and amount are frozen when a case is created <span class="cst-snap">${ic('lock', 'sm')}</span> — later pricing changes never alter these records.</p></div>
  ${table('cstCases', {
    key: 'id', rows, open: 'cstCaseOpen', ps: 10, sort: 'at', dir: -1, ph: 'Search case ID, candidate or package…',
    text: r => `${r.id} ${r.cand} ${r.pkg} ${r.report} ${r.status}`,
    filters: [{ k: 'srcL', l: 'Source', opts: ['Created here', 'Existing'] }, { k: 'pkg', l: 'Package', opts: [...new Set(rows.map(r => r.pkg))].sort() }],
    cols: [
      { k: 'id', l: 'Case', r: r => `<span class="mono small"><b>${esc(r.id)}</b></span>` },
      { k: 'cand', l: 'Candidate', r: r => `<div class="cst-who">${av(r.cand)}<span>${esc(r.cand)}</span></div>` },
      { k: 'pkg', l: 'Package', r: r => `${esc(r.pkg)}${r.src === 'new' ? ` <span class="cst-snap" title="Frozen at creation">${ic('lock', 'sm')}</span>` : ''}` },
      { k: 'forms', l: 'Forms', cls: 'num' },
      { k: 'amtN', l: 'Agreed amount', cls: 'num', r: r => r.amount !== '' ? `<b>${cstAmt(r.amount)}</b>` : '<span class="faint" title="Priced per check as per the agreement">Per check</span>' },
      { k: 'report', l: 'Report format', r: r => `<span class="small">${esc(r.report)}</span>` },
      { k: 'at', l: 'Created', cls: 'nowrap', r: r => `<span class="small">${r.at ? cstD(r.at) : '—'}</span>` },
      { k: 'status', l: 'Status', r: r => chip(r.status) },
    ],
  })}`;
}
ACT.cstCaseOpen = el => { const c = cstBy(S.custId); if (c && c.cases.some(k => k.id === el.dataset.id)) ACT.cstCaseView(el); else ACT.openCand(el); };

/* ---------- Activity history (grouped by day) ---------- */
function cstTabActivity(c) {
  if (!c.log.length) return `<div class="cdx-empty">${empty('No activity yet', 'Changes to this client and its packages are recorded here.', 'history')}</div>`;
  const groups = []; c.log.forEach(l => { const g = cstRel(l.at); const last = groups[groups.length - 1]; if (last && last.g === g) last.items.push(l); else groups.push({ g, items: [l] }); });
  return `<div class="cdx-act">${groups.map(g => `<section><h4>${esc(g.g)}<span>${g.items.length}</span></h4><ol>${g.items.map(l => { const [i, tn] = cstLogIc(l.act); return `<li><span class="cdx-rai ${tn}">${ic(i, 'sm')}</span><div class="cdx-ae"><div><b>${esc(l.act)}</b>${l.detail ? `<p>${esc(l.detail)}</p>` : ''}</div><span class="cdx-aw">${av(l.by)}<span class="cdx-aw-t"><b>${esc(l.by)}</b><small>${cstTime(l.at)}</small></span></span></div></li>`; }).join('')}</ol></section>`).join('')}</div>`;
}
ACT.cstTab = el => { S.tab.cst = el.dataset.v; rerender(); };
ACT.cstPkEnable = () => { const c = cstBy(S.custId); if (!c) return; if (cstEnablePk(c)) cstSave(); S.tab.cst = 'packages'; rerender(); ACT.cstPkNew(); };
ACT.cstPkView = el => {
  const c = cstBy(S.custId), p = c?.packages.find(x => x.id === el.dataset.id); if (!p) return; const used = cstPkgUse(c, p.id);
  modal(esc(p.name), `<div class="cst-pkv"><div class="cst-pkv-a"><small>Package amount</small><b>${cstAmt(p.amount)}</b><span>per candidate</span></div><div class="cst-pkv-m">${[['Status', cstStatus(p.status)], ['Cases using it', used], ['Last updated', `${cstDT(p.modified)} · ${esc(p.by || '—')}`]].map(([l, v]) => `<div><small>${l}</small><span>${v}</span></div>`).join('')}</div></div>
   <h4 class="cst-h4">Form templates (${p.tpls.length})</h4><div class="cst-tl">${cstIds(p.tpls).map((id, i) => { const t = cstTpl(id); return `<div class="cst-tli"><span class="cst-tln">${i + 1}</span><div><b>${esc(cstTplName(id))}</b><small>${t ? `${esc(t.code)} · v${esc(cstTplVer(t))} · ${esc(cstPkSvc(p.svcs, id)?.name || t.vt || '')}` : 'Template removed'}</small></div>${cstPkSvc(p.svcs, id) ? `<em class="cst-tl-a">${cstAmt(String(cstPkSvc(p.svcs, id).price))}</em>` : ''}${t && t.status === 'Active' ? '<span class="chip ok">Active</span>' : '<span class="chip bad">Not active</span>'}</div>`; }).join('')}</div>`,
    { sub: `${esc(c.name)} · client-specific package`, foot: `<button class="btn" data-act="closeAll">Close</button><button class="btn primary" data-act="cstPkEdit" data-id="${p.id}">${ic('pencil', 'sm')}Edit package</button>` });
};
ACT.cstPkToggle = el => {
  const c = cstBy(S.custId), p = c?.packages.find(x => x.id === el.dataset.id); if (!p) return;
  const flip = () => { p.status = p.status === 'Active' ? 'Inactive' : 'Active'; p.modified = cstNow(); cstLog(c, p.status === 'Active' ? 'Package activated' : 'Package deactivated', p.name); cstSave(); rerender(); toast(`“${esc(p.name)}” ${p.status === 'Active' ? 'activated' : 'deactivated'}`); };
  if (p.status === 'Active') cstConfirm('Deactivate package?', `<b>${esc(p.name)}</b> won’t be offered for new BGV cases. ${cstPkgUse(c, p.id) ? `The ${cstPkgUse(c, p.id)} existing case(s) keep their forms and agreed price.` : ''}`, 'Deactivate', flip, { icon: 'power' });
  else { const dead = p.tpls.filter(t => cstTpl(t)?.status !== 'Active'); if (dead.length) { toast(`Can’t activate — ${dead.length} form template${dead.length > 1 ? 's are' : ' is'} no longer active. Edit the package first.`, 'warn'); return; } flip(); }
};
/* package editor (modal) — add or edit one package from the Packages tab */
ACT.cstPkNew = () => cstPkForm(null);
ACT.cstPkEdit = el => cstPkForm(el.dataset.id);
function cstPkForm(pid) {
  const c = cstBy(S.custId); if (!c) return; const p = pid ? c.packages.find(x => x.id === pid) : null;
  S.cstPk = { id: p ? p.id : null, name: p ? p.name : '', amount: p ? p.amount : '', tpls: p ? [...p.tpls] : [], svcs: p ? { ...(p.svcs || {}) } : {} };
  const used = p ? cstPkgUse(c, p.id) : 0;
  modal(p ? `Edit “${esc(p.name)}”` : 'Add package', `<div class="form-grid" id="cstPkF">
    ${field('Package name', `<input class="input" id="cpk_name" value="${esc(S.cstPk.name)}" placeholder="e.g. Standard Verification" maxlength="60">`, { req: true })}
    ${field('Package amount', amtInp({ id: 'cpk_amount', v: S.cstPk.amount, dec: 2, ph: '0.00' }), { req: true, hint: 'Per candidate, excluding taxes' })}
    ${field('Form templates', `<div class="cst-tpl" id="cpk_tpls">${cstTplChips(S.cstPk.tpls, { act: 'cstPkfTplRm', data: '' })}<button type="button" class="cst-add" data-act="cstPkfPick" aria-haspopup="listbox" aria-expanded="false">${ic('plus', 'sm')}${S.cstPk.tpls.length ? 'Add or change templates' : 'Select form templates'}</button></div>`, { req: true, full: true, hint: 'Active verification templates from Form Templates' })}
    <div class="full" id="cpk_sv">${cstPkSvcHTML(S.cstPk.tpls, S.cstPk.svcs, 'data-pkf="1"')}</div>
    <div class="cst-rt-ref full" id="cpk_ref">${cstPkRefHTML(S.cstPk.tpls, S.cstPk.amount, 'data-act="cstPkfDef"', S.cstPk.svcs)}</div>
    <div class="full" id="cpk_appr">${cstApprFormPkf()}</div>
   </div>${used ? `<div class="callout u-mt-14px">${ic('lock')}<div><b>${used} existing case${used > 1 ? 's' : ''}</b> use this package. They keep the forms and price they were created with — your changes apply to new cases only.</div></div>` : ''}`,
    { sub: esc(c.name), foot: `<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="cstPkfSave">${ic('check', 'sm')}${p ? 'Save package' : 'Add package'}</button>` });
}
const cstPkfChips = () => { const w = $('#cpk_tpls'); if (!w) return; setTimeout(cstPkfSvcPaint); w.querySelector('.cst-chips')?.remove(); w.insertAdjacentHTML('afterbegin', cstTplChips(S.cstPk.tpls, { act: 'cstPkfTplRm', data: '' })); w.querySelector('.cst-add').lastChild.textContent = S.cstPk.tpls.length ? 'Add or change templates' : 'Select form templates'; const f = w.closest('.field'); f.classList.remove('bad'); f.querySelector('.err')?.remove(); };
ACT.cstPkfPick = el => { const c = cstBy(S.custId); cstPick(el, { title: 'Form templates', ph: 'Search form templates…', multi: true, items: cstTplItems(c.code), sel: new Set(S.cstPk.tpls), emptyText: 'No active verification templates', onChange: v => { S.cstPk.tpls = [...new Set(v)]; cstPkfChips(); } }); };
ACT.cstPkfDef = () => { if (!S.cstPk || !S.cstPk.tpls.length) return; const i = $('#cpk_amount'); if (!i) return; i.value = amtFmt(String(cstPkSum(S.cstPk.tpls, S.cstPk.svcs).k.price), 2); cstFieldOk(i); cstPkfRefPaint(); i.focus(); };
document.addEventListener('input', e => { if (e.target.id === 'cpk_amount') cstPkfRefPaint(); else if (e.target.id === 'cpk_why' && S.cstPk) { S.cstPk.why = e.target.value; cstFieldOk(e.target); } });
ACT.cstPkfTplRm = el => { S.cstPk.tpls = S.cstPk.tpls.filter(t => t !== el.dataset.t); cstPkfChips(); };
ACT.cstPkfSave = () => {
  const c = cstBy(S.custId), F = S.cstPk, root = $('#cstPkF'); cstErrClear(root);
  F.name = $('#cpk_name').value.trim(); F.amount = amtRaw($('#cpk_amount').value);
  let bad = null; const E = (sel, m) => { const el = $(sel); cstErr(el, m); bad = bad || el; };
  if (!F.name) E('#cpk_name', 'Enter a package name'); else if (F.name.length < 2) E('#cpk_name', 'Use at least 2 characters');
  else if (c.packages.some(p => p.id !== F.id && p.name.toLowerCase() === F.name.toLowerCase())) E('#cpk_name', 'Another package already has this name');
  const n = +F.amount; if (F.amount === '') E('#cpk_amount', 'Enter the package amount'); else if (!(n > 0)) E('#cpk_amount', 'Amount must be more than ₹0'); else if (n > 1000000) E('#cpk_amount', 'Amount can’t exceed ₹10,00,000');
  if (!F.tpls.length) E('#cpk_tpls', 'Select at least one form template');
  else { const dead = F.tpls.filter(t => cstTpl(t)?.status !== 'Active'); if (dead.length) E('#cpk_tpls', 'Remove templates that are no longer active'); }
  const oldP = F.id ? c.packages.find(x => x.id === F.id) : null, fl = cstFloorPk(F);
  if (cstApprState(F, oldP, fl) === 'new' && (F.why || '').trim().length < 3) E('#cpk_why', 'Give the reason for the Head Admin');
  if (bad) { bad.focus?.(); return; }
  const now = cstNow(); let req = null, pkNm = F.name;
  if (F.id) {
    const p = c.packages.find(x => x.id === F.id), d = [];
    if (p.name !== F.name) d.push(`renamed from “${p.name}”`); if (p.amount !== F.amount) d.push(`amount ${cstAmt(p.amount)} → ${cstAmt(F.amount)}`); if (p.tpls.join() !== F.tpls.join()) d.push(`forms ${p.tpls.length} → ${F.tpls.length}`);
    const sv = cstPkSvcClean(F.tpls, F.svcs); if (JSON.stringify(cstPkSvcClean(p.tpls, p.svcs)) !== JSON.stringify(sv)) d.push('services changed');
    const snap = { ...p };
    Object.assign(p, { name: F.name, amount: F.amount, tpls: [...F.tpls], svcs: sv, modified: now, by: cstWho() });
    req = cstApprResolve(p, snap, fl, (F.why || '').trim());
    if (d.length) cstLog(c, 'Package updated', `${p.name} · ${d.join(' · ')}`);
  } else {
    const p = { id: cstUid('pk'), name: F.name, amount: F.amount, tpls: [...F.tpls], svcs: cstPkSvcClean(F.tpls, F.svcs), status: 'Active', created: now, modified: now, by: cstWho() };
    req = cstApprResolve(p, null, fl, (F.why || '').trim());
    c.packages.push(p); cstEnablePk(c); cstLog(c, 'Package added', `${p.name} · ${cstAmt(p.amount)} · ${p.tpls.length} form${p.tpls.length === 1 ? '' : 's'}`);
  }
  if (req) cstLog(c, 'Price approval requested', `${pkNm} · ${cstAmt(req.amount)} (client price ${cstAmt(String(req.floor))}) · ${req.reason}`);
  cstSave(); closeAll(); S.tab.cst = 'packages'; rerender(); toast(`${F.id ? `“${esc(F.name)}” saved` : `“${esc(F.name)}” added`}${req ? ' · sent for Head Admin approval' : ''}`); cstBellSync();
};
/* cases = created here (frozen snapshot) + existing cases for the same client code */
ACT.cstCaseView = el => {
  const c = cstBy(S.custId), k = c?.cases.find(x => x.id === el.dataset.id); if (!k) return;
  const cur = k.pkgId ? c.packages.find(p => p.id === k.pkgId) : null, changed = cur && (cur.amount !== k.amount || cur.tpls.join() !== k.tpls.map(t => t.id).join());
  modal(`${esc(k.id)} · ${esc(k.cand)}`, `<div class="cst-pkv"><div class="cst-pkv-a"><small>Agreed amount</small><b>${k.amount !== '' ? cstAmt(k.amount) : 'Per check'}</b><span>${esc(k.pkgName || (k.bill === 'check' ? 'Individual checks' : 'Manual form selection'))}</span></div><div class="cst-pkv-m">${[['Created', `${cstDT(k.at)} · ${esc(k.by)}`], ['Report format', esc(k.report?.name || '—')], ['Candidate', `${esc(k.cand)}<br><span class="tiny faint">${esc(k.mobile || '')} · ${esc(k.email || '')}</span>`]].map(([l, v]) => `<div><small>${l}</small><span>${v}</span></div>`).join('')}</div></div>
   ${changed ? `<div class="callout u-mt-14px">${ic('lock')}<div>The <b>${esc(cur.name)}</b> package has changed since this case was created (now ${cstAmt(cur.amount)}, ${cur.tpls.length} forms). This case keeps what was agreed.</div></div>` : ''}
   <h4 class="cst-h4">Verification forms (frozen at creation)</h4><div class="cst-tl">${cstIds(k.tpls.map(t => t.id)).map(id => k.tpls.find(t => t.id === id)).map((t, i) => `<div class="cst-tli"><span class="cst-tln">${i + 1}</span><div><b>${esc(t.name)}</b><small>${esc(t.code)} · v${esc(t.v)}</small></div>${t.amount ? `<em class="cst-tl-a">${cstAmt(t.amount)}</em>` : ''}</div>`).join('')}</div>`, { size: 'lg', sub: esc(c.name), foot: '<button class="btn" data-act="closeAll">Close</button>' });
};

/* =====================================================================================================
   4 · BGV CASE CREATION — client → package → forms + amount + report format (snapshot on the case)
   ===================================================================================================== */
ACT.newCand = el => {
  const pre = el && el.dataset && el.dataset.cust ? cstBy(el.dataset.cust) : null;
  S.nc = { cust: pre && pre.status === 'Active' ? pre.id : '', pkg: '', tpls: [], mode: '' };
  if (S.nc.cust) cstNcDefaults();
  const inp = (id, lbl, attrs, o = {}) => field(lbl, `<span class="nc-in">${ic(o.ic || 'user', 'sm')}<input class="input" id="${id}" ${attrs}></span>`, o);
  modal('New BGV case', `<div class="cst-nc nc2">
    <div class="nc-main">
     <section class="nc-step" id="ncS1"><div class="cst-ncs">${cstNcNum(1)}<span><b>Client</b><small>Who is this verification for?</small></span></div>
      ${field('Client', `<button type="button" class="cst-select" id="nc_cust" data-act="cstNcCust" aria-haspopup="listbox" aria-expanded="false">${cstNcCustLabel()}${ic('chevron-down', 'sm')}</button>`, { req: true })}</section>
     <section class="nc-step" id="ncDyn">${cstNcDyn()}</section>
     <section class="nc-step" id="ncS3"><div class="cst-ncs">${cstNcNum(3)}<span><b>Candidate</b><small>The invitation is sent to this email</small></span></div>
      <div class="form-grid">
       ${inp('nc_name', 'Full name (as per ID)', 'placeholder="e.g. Aravind Raman" autocomplete="off"', { req: true, ic: 'user' })}
       ${inp('nc_mobile', 'Mobile', 'type="tel" inputmode="tel" placeholder="+91 98xxx xxxxx"', { req: true, ic: 'phone' })}
       ${inp('nc_email', 'Email', 'type="email" placeholder="name@example.com"', { req: true, ic: 'mail' })}
       ${field('Date of birth', `<input class="input" id="nc_dob" type="date">`)}
       ${inp('nc_ref', 'Employee / requisition ID', 'placeholder="Optional"', { ic: 'hash' })}
       ${field('Priority', `<div class="nc-pri" role="radiogroup" aria-label="Priority">${[['Normal', 'Normal', 'clock'], ['Urgent (Manager override)', 'Urgent', 'zap']].map(([v, l, i], n) => `<label class="nc-pri-o ${n ? 'urg' : ''}"><input type="radio" name="nc_pri" value="${v}" ${n ? '' : 'checked'}>${ic(i, 'sm')}<span>${l}</span></label>`).join('')}</div><input type="hidden" id="nc_pri" value="Normal">`)}
      </div></section>
    </div>
    <aside class="nc-side" id="ncSide">${cstNcSide()}</aside>
   </div>`, { size: 'xl', sub: 'Pick the client, then a package or individual checks — forms, price and report format are applied automatically and frozen on the case.', foot: `<span class="nc-foot-h">${ic('link-2', 'sm')}An invitation link is created, valid for 7 days</span><button class="btn" data-act="closeAll">Cancel</button><button class="btn" data-act="cstNcCreate">Save Case</button><button class="btn primary" data-act="cstNcCreate" data-send="1">${ic('send', 'sm')}Save &amp; Send Invitation</button>` });
  const m = $('.modal'); if (m) {
    m.addEventListener('input', e => { if (e.target.closest('.nc-main')) cstNcSideRepaint(); });
    m.addEventListener('change', e => { if (e.target.name === 'nc_pri') { $('#nc_pri').value = e.target.value; cstNcSideRepaint(); } });
  }
};
/* what can be ordered for the client: active packages and priced checks (by billing type).
   mode: 'pkg' (a package) · 'chk' (individual priced checks) · 'manual' (no packages or rates — any form, priced per agreement) */
const cstNcOpts = c => { const ap = c && cstHasPk(c) ? cstActivePk(c) : [], rt = c && cstHasChk(c) ? cstLiveRates(c) : []; return { apk: ap.filter(x => !cstPending(x)), rates: rt.filter(x => !cstPending(x)), held: ap.filter(cstPending).length + rt.filter(cstPending).length }; };
const cstNcTotal = (c, ids) => Math.round(ids.reduce((a, id) => a + (+(cstRateOf(c, id)?.amount) || 0), 0) * 100) / 100;
function cstNcDefaults() {
  const c = cstBy(S.nc.cust), { apk, rates, held } = cstNcOpts(c);
  S.nc.pkg = ''; S.nc.tpls = [];
  S.nc.mode = apk.length && !rates.length ? 'pkg' : rates.length && !apk.length ? 'chk' : apk.length ? '' : held ? 'held' : 'manual';
  if (S.nc.mode === 'pkg' && apk.length === 1) S.nc.pkg = apk[0].id;
  if (S.nc.mode === 'chk' && rates.length === 1) S.nc.tpls = [rates[0].tpl];
}
function cstNcCustLabel() { const c = cstBy(S.nc.cust); return c ? `<span class="cst-sel-c">${cstLogo(c)}<span><b>${esc(c.name)}</b><small>${esc(c.code)} · ${CST_BILL[cstBill(c)]} · ${cstBillSub(c)}</small></span></span>` : '<span class="faint">Search and select a client</span>'; }
function cstNcDyn() {
  const c = cstBy(S.nc.cust);
  if (!c) return `<div class="cst-ncs">${cstNcNum(2)}<span><b>Package or checks</b><small>Loaded from the client’s pricing</small></span></div><div class="cst-nc-wait">${ic('handshake', 'sm')}Select a client to load their packages and check rates.</div>`;
  const { apk, rates, held } = cstNcOpts(c), m = S.nc.mode, p = m === 'pkg' ? apk.find(x => x.id === S.nc.pkg) : null;
  if (m === 'held') return `<div class="cst-ncs">${cstNcNum(2)}<span><b>Package or checks</b><small>Waiting for price approval</small></span></div><div class="callout warn">${ic('clock')}<div><b>${esc(c.name)}’s pricing is waiting for Head Admin approval.</b> A Super Admin or Manager must approve it on the client’s Pricing tab before cases can be created.</div></div>`;
  if (m === 'manual') return `<div class="cst-ncs">${cstNcNum(2)}<span><b>Verification forms</b><small>Choose the checks for this case</small></span></div>
   <div class="callout u-mb-3">${ic('info')}<div>${cstHasPk(c) && !cstHasChk(c) ? 'This client has no active packages' : 'No check rates are set for this client'} — select the verification forms for this case; they are billed as per the agreement.</div></div>
   ${field('Verification forms', `<div class="cst-tpl" id="nc_tpls">${cstTplChips(S.nc.tpls, { act: 'cstNcTplRm', data: '' })}<button type="button" class="cst-add" data-act="cstNcTplPick" aria-haspopup="listbox" aria-expanded="false">${ic('plus', 'sm')}${S.nc.tpls.length ? 'Add or change forms' : 'Select verification forms'}</button></div>`, { req: true, full: true })}`;
  const title = apk.length && rates.length ? 'Package or checks' : apk.length ? 'Package' : 'Checks';
  const sub = apk.length && rates.length ? `${cstPl(apk.length, 'package')} or ${cstPl(rates.length, 'priced check')} for ${esc(c.name)}` : apk.length ? `${cstPl(apk.length, 'active package')} for ${esc(c.name)}` : `${esc(c.name)} orders individual checks — pick the ones for this case`;
  const cards = apk.length ? `<div class="cst-pkc" role="radiogroup" aria-label="Package or checks">${apk.map(x => `<button type="button" role="radio" aria-checked="${m === 'pkg' && x.id === S.nc.pkg}" class="cst-pkopt ${m === 'pkg' && x.id === S.nc.pkg ? 'on' : ''}" data-act="cstNcPkg" data-id="${x.id}"><span class="cst-pkopt-t"><b>${esc(x.name)}</b><small>${cstPl(x.tpls.length, 'form')}</small></span><em>${cstAmt(x.amount)}</em><span class="cst-pkopt-r"></span></button>`).join('')}${rates.length ? `<button type="button" role="radio" aria-checked="${m === 'chk'}" class="cst-pkopt chk ${m === 'chk' ? 'on' : ''}" data-act="cstNcMode" data-v="chk"><span class="cst-pkopt-t"><b>Individual checks</b><small>${cstPl(rates.length, 'priced check')} · billed per check</small></span><span class="cst-pkopt-r"></span></button>` : ''}</div>` : '';
  const total = cstNcTotal(c, S.nc.tpls);
  const checks = m !== 'chk' ? '' : `${field('Checks', `<div class="cst-cks" id="nc_cks" role="group" aria-label="Checks">${rates.map(r => { const on = S.nc.tpls.includes(r.tpl); return `<button type="button" role="checkbox" aria-checked="${on}" class="cst-chk ${on ? 'on' : ''}" data-act="cstNcChk" data-t="${esc(r.tpl)}"><span class="cst-chk-b">${on ? ic('check', 'sm') : ''}</span><span class="cst-pkopt-t"><b>${esc(cstTplName(r.tpl))}</b><small>${esc(cstSvcOf(r)?.name || cstTpl(r.tpl)?.code || '')}</small></span><em>${cstAmt(r.amount)}</em></button>`; }).join('')}</div>
     <div class="cst-cktot"><span>${S.nc.tpls.length ? `${cstPl(S.nc.tpls.length, 'check')} selected` : 'No checks selected'}</span><b>${S.nc.tpls.length ? `Total ${cstAmt(String(total))}` : '—'}</b></div>`, { req: true, full: true })}`;
  return `<div class="cst-ncs">${cstNcNum(2)}<span><b>${title}</b><small>${sub}</small></span></div>
   ${cards}${checks}${held ? `<p class="small faint u-mt-2 cst-held">${ic('clock', 'sm')}${cstPl(held, 'price')} waiting for Head Admin approval — not offered until approved.</p>` : ''}
   ${m === 'pkg' && p ? `<div class="cst-auto">${ic('sparkles', 'sm')}<span>Assigned automatically from <b>${esc(p.name)}</b></span></div>${cstTplChips(p.tpls)}` : !m || (m === 'pkg' && !p) ? `<p class="small faint u-mt-2" id="nc_pkhint">${rates.length ? 'Select a package, or choose Individual checks.' : 'Select a package to assign its forms and price.'}</p>` : ''}`;
}
/* step state + live case summary (right panel) */
function cstNcState() {
  const c = cstBy(S.nc.cust), { apk, rates } = cstNcOpts(c), m = S.nc.mode, p = m === 'pkg' ? apk.find(x => x.id === S.nc.pkg) : null;
  const v = id => ($('#' + id)?.value || '').trim();
  const name = v('nc_name'), mob = v('nc_mobile'), em = v('nc_email');
  const ids = p ? p.tpls : m === 'chk' || m === 'manual' ? S.nc.tpls : [];
  const amt = p ? p.amount : m === 'chk' && ids.length ? String(cstNcTotal(c, ids)) : '';
  const step = !c ? 'Package or checks' : m === 'manual' ? 'Verification forms' : apk.length && rates.length ? 'Package or checks' : apk.length ? 'Package' : 'Checks';
  return { c, p, apk, rates, mode: m, ids, amt, step, name, mob, em, pri: v('nc_pri') || 'Normal',
    s1: !!c, s2: !!c && (m === 'pkg' ? !!p : m === 'chk' || m === 'manual' ? S.nc.tpls.length > 0 : false), s3: !!name && cstPhoneOk(mob) && CST_RE.email.test(em) };
}
function cstNcNum(n) { const st = S.nc ? cstNcState() : {}; const done = st['s' + n]; return `<span class="cst-sn ${done ? 'done' : ''}" data-step="${n}">${done ? ic('check', 'sm') : n}</span>`; }
function cstNcSide() {
  const st = cstNcState(), { c, p, ids } = st, rep = c ? cstReportName(c.report) : '—';
  const left = [['Client', st.s1], [st.step, st.s2], ['Candidate details', st.s3]];
  const ready = left.every(x => x[1]);
  return `<div class="nc-card">
    <div class="nc-card-h"><small>Case summary</small>${ready ? `<span class="nc-ready">${ic('check', 'sm')}Ready</span>` : `<span class="nc-todo">${left.filter(x => !x[1]).length} to go</span>`}</div>
    <div class="nc-cust">${c ? `${cstLogo(c)}<span><b>${esc(c.name)}</b><small>${esc(c.code)}</small></span>` : `<span class="nc-ph">${ic('building-2', 'sm')}</span><span><b class="faint">No client yet</b><small>Step 1</small></span>`}</div>
    <div class="nc-amt"><small>${p ? esc(p.name) : st.mode === 'chk' ? 'Individual checks' : st.mode === 'manual' ? 'Pricing' : 'Amount'}</small><b>${st.amt !== '' ? cstAmt(st.amt) : st.mode === 'manual' ? 'As per agreement' : '—'}</b></div>
    <dl class="nc-kv">
     <div><dt>${ic('list-checks', 'sm')}Verification forms</dt><dd>${ids.length || '—'}</dd></div>
     <div><dt>${ic('file-text', 'sm')}Report format</dt><dd title="${esc(rep)}">${esc(rep)}</dd></div>
     <div><dt>${ic('user', 'sm')}Candidate</dt><dd>${st.name ? esc(st.name) : '—'}</dd></div>
     <div><dt>${ic('flag', 'sm')}Priority</dt><dd class="${/Urgent/.test(st.pri) ? 'urg' : ''}">${/Urgent/.test(st.pri) ? 'Urgent' : 'Normal'}</dd></div>
    </dl>
    <ul class="nc-check">${left.map(([l, ok]) => `<li class="${ok ? 'ok' : ''}">${ic(ok ? 'circle-check' : 'circle', 'sm')}${l}</li>`).join('')}</ul>
    <p class="nc-lock">${ic('lock', 'sm')}Forms and price are frozen on the case when it is created.</p>
   </div>`;
}
function cstNcSideRepaint() {
  const sd = $('#ncSide'); if (sd) sd.innerHTML = cstNcSide();
  $$('.nc2 .cst-sn[data-step]').forEach(el => { const n = el.dataset.step, done = cstNcState()['s' + n]; el.classList.toggle('done', !!done); el.innerHTML = done ? ic('check', 'sm') : n; });
}
const cstNcRepaint = () => { const w = $('#ncDyn'); if (w) w.innerHTML = cstNcDyn(); cstNcSideRepaint(); };
ACT.cstNcCust = el => {
  const L = cstAll().filter(c => c.status === 'Active');
  cstPick(el, { title: 'Client', ph: 'Search clients…', items: L.map(c => ({ v: c.id, l: c.name, sub: `${c.code} · ${CST_BILL[cstBill(c)]} · ${cstBillSub(c)}` })), sel: S.nc.cust, emptyText: 'No active clients',
    onChange: v => { S.nc.cust = v; cstNcDefaults(); el.innerHTML = cstNcCustLabel() + ic('chevron-down', 'sm'); const f = el.closest('.field'); f.classList.remove('bad'); f.querySelector('.err')?.remove(); cstNcRepaint(); } });
};
ACT.cstNcMode = el => { S.nc.mode = 'chk'; S.nc.pkg = ''; cstNcRepaint(); $('.cst-pkopt.chk')?.focus(); };
ACT.cstNcChk = el => { const c = cstBy(S.nc.cust), t = el.dataset.t, on = !S.nc.tpls.includes(t); const sel = new Set(S.nc.tpls); on ? sel.add(t) : sel.delete(t); S.nc.tpls = cstNcOpts(c).rates.map(r => r.tpl).filter(id => sel.has(id)); cstNcRepaint(); $(`.cst-chk[data-t="${t}"]`)?.focus(); };
ACT.cstNcPkg = el => { S.nc.pkg = el.dataset.id; S.nc.mode = 'pkg'; S.nc.tpls = []; cstNcRepaint(); $(`.cst-pkopt[data-id="${el.dataset.id}"]`)?.focus(); };
ACT.cstNcTplPick = el => { const c = cstBy(S.nc.cust); cstPick(el, { title: 'Verification forms', ph: 'Search forms…', multi: true, items: cstTplItems(c.code), sel: new Set(S.nc.tpls), emptyText: 'No active verification templates', onChange: v => { S.nc.tpls = [...new Set(v)]; cstNcRepaint(); } }); };
ACT.cstNcTplRm = el => { S.nc.tpls = S.nc.tpls.filter(t => t !== el.dataset.t); cstNcRepaint(); };
ACT.cstNcCreate = btnEl => {
  const m = $('.modal'); cstErrClear(m); let bad = null; const E = (sel, msg) => { const el = $(sel); if (el) { cstErr(el, msg); bad = bad || el; } else bad = bad || true; };
  const c = cstBy(S.nc.cust);
  if (!c) E('#nc_cust', 'Select a client');
  else if (c.status !== 'Active') E('#nc_cust', 'This client is inactive');
  let p = null, tplIds = [];
  const md = S.nc.mode;
  if (c) {
    const { apk } = cstNcOpts(c);
    if (md === 'pkg') { p = apk.find(x => x.id === S.nc.pkg); if (!p) { toast('Select a package', 'warn'); bad = bad || $('.cst-pkopt'); } else tplIds = p.tpls; }
    else if (md === 'chk') { tplIds = S.nc.tpls; if (!tplIds.length) E('#nc_cks', 'Select at least one check'); }
    else if (md === 'manual') { tplIds = S.nc.tpls; if (!tplIds.length) E('#nc_tpls', 'Select at least one verification form'); }
    else if (md === 'held') { toast('This client’s pricing is waiting for Head Admin approval', 'warn'); bad = bad || true; }
    else { toast('Select a package, or choose Individual checks', 'warn'); bad = bad || $('.cst-pkopt'); }
  }
  const live = tplIds.map(cstTpl).filter(t => t && t.status === 'Active');
  if (c && tplIds.length && live.length !== tplIds.length) { toast(`${tplIds.length - live.length} form template${tplIds.length - live.length > 1 ? 's are' : ' is'} no longer active — update the ${p ? 'package' : md === 'chk' ? 'client’s check rates' : 'selection'}`, 'warn'); bad = bad || true; }
  const nm = $('#nc_name').value.trim(), mob = $('#nc_mobile').value.trim(), em = $('#nc_email').value.trim();
  if (!nm) E('#nc_name', 'Enter the candidate’s full name');
  if (!mob) E('#nc_mobile', 'Enter the mobile number'); else if (!cstPhoneOk(mob)) E('#nc_mobile', 'Enter a valid 10-digit mobile number');
  if (!em) E('#nc_email', 'Enter the email address'); else if (!CST_RE.email.test(em)) E('#nc_email', 'Enter a valid email address');
  if (bad) { if (bad !== true) bad.focus?.(); return; }
  const rep = c.report ? cstTpl(c.report) : null, chk = md === 'chk', amount = p ? p.amount : chk ? String(cstNcTotal(c, live.map(t => t.id))) : '';
  const k = {
    id: cstNextCase(), cand: nm, mobile: mob, email: em, dob: $('#nc_dob').value, ref: $('#nc_ref').value.trim(), priority: $('#nc_pri').value,
    at: cstNow(), by: cstWho(), status: 'Not Started',
    bill: p ? 'package' : chk ? 'check' : 'manual',
    pkgId: p ? p.id : null, pkgName: p ? p.name : '', amount,                                            // frozen price
    tpls: live.map(t => ({ id: t.id, name: t.name, code: t.code, v: cstTplVer(t), ...(chk ? { amount: cstRateOf(c, t.id)?.amount || '', svc: cstSvcOf(cstRateOf(c, t.id) || { tpl: t.id })?.code || '' } : p ? { svc: cstPkSvc(p.svcs, t.id)?.code || '' } : {}) })),   // frozen forms + versions (+ per-check rate)
    report: rep ? { id: rep.id, name: rep.name, v: cstTplVer(rep) } : null,                               // frozen report format
  };
  c.cases.unshift(k); cstLog(c, 'BGV case created', `${k.id} · ${nm} · ${p ? `${p.name} (${cstAmt(p.amount)})` : chk ? `Individual checks · ${cstPl(k.tpls.length, 'check')} (${cstAmt(amount)})` : `${cstPl(k.tpls.length, 'form')} selected`}`); cstSave();
  const cd = ivCreate(c, k); ntFire('new', { c: cd, client: 'New verification request.' }); const send = !!(btnEl && btnEl.dataset && btnEl.dataset.send);
  closeAll(); toast(`${k.id} created for ${esc(nm)}${send ? '' : ` · <a href="#" data-act="openCand" data-id="${k.id}">View profile</a>`}`);
  if (S.route === 'customer' && S.custId === c.id) { S.tab.cst = 'cases'; rerender(); } else ivRe();
  if (send) ACT.ivSend({ dataset: { id: cd.id } });
};
