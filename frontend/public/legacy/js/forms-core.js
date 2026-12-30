/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* =====================================================================
   Square · Master Setup → Forms  (template configuration only)
   ---------------------------------------------------------------------
   Reusable verification templates: Standard, Spreadsheet, Hybrid,
   Checklist and Document. Candidate submissions, verification work,
   approvals and report generation stay in their operational modules —
   nothing here creates a candidate or case record.

   Persistence: SQ_STORE (this build is a static front-end). The
   record shapes map 1:1 to the proposed configuration tables:
     form_templates ............ FTS.list[]  (meta, status, scope, clients)
     form_template_versions .... tpl.versions[] (v, state, data snapshot)
     form_template_sections .... data.body.sections[]
     form_template_fields ...... data.body.sections[].fields[] (props JSON)
     form_template_sheets ...... data.body.sheets[] / field.sheet
     form_template_cells ....... sheet.cells{} (typed cell JSON)
     form_template_conditions .. data.rules[]
     form_template_validations . field.val / cell.min|max|req
     form_template_mappings .... field.map / beh / layer, cell.src
     form_template_assignments . tpl.assign[]
     form_template_audit_logs .. FTS.audit[]
   Foreign keys reuse existing masters: CLIENTS (Client Master), CATALOG
   (Verification Master), PACKAGES, STATUSES, USERS, ROLES.
   ===================================================================== */

const FT_KEY = 'sq.formTemplates.v2';   // v2: check data-entry forms replaced the old sample library
const ftUid = p => p + Math.random().toString(36).slice(2, 8);
const ftClone = o => JSON.parse(JSON.stringify(o));
const ftNow = () => new Date().toISOString();
const ftWho = () => (ROLES.find(r => r.id === S.role) || ROLES[0]).person;
const ftSlug = s => String(s || 'field').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'field';
const ftDate = iso => { const d = new Date(iso); return isNaN(d) ? '—' : fmtD(d); };
const ftAgo = iso => { const d = new Date(iso), s = (Date.now() - d) / 1000; if (isNaN(d)) return '—'; if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min ago`; if (s < 86400) return `${Math.floor(s / 3600)} h ago`; if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`; return fmtD(d); };

/* ---------- formats ---------- */
const FT_FMT = {
  standard: { l: 'Standard Form', short: 'Standard', tab: 'Standard Forms', ic: 'file-text', pre: 'STD', d: 'Drag-and-drop questionnaire and verification form builder, in the style of Google Forms.' },
  sheet: { l: 'Spreadsheet Form', short: 'Spreadsheet', tab: 'Spreadsheet Forms', ic: 'file-spreadsheet', pre: 'SHT', d: 'Grid designer with formulas, data validation and protected cells, in the style of Google Sheets.' },
  hybrid: { l: 'Hybrid Form', short: 'Hybrid', tab: 'Hybrid Forms', ic: 'layers', pre: 'HYB', d: 'Form fields, verification tables, repeating sections and calculations in one template.' },
  checklist: { l: 'Checklist', short: 'Checklist', tab: 'Checklists', ic: 'list-checks', pre: 'CHK', d: 'Reusable document, field and quality-check lists with response sets and evidence rules.' },
  document: { l: 'Document Template', short: 'Document', tab: 'Document Templates', ic: 'scroll-text', pre: 'DOC', d: 'Print-ready consent forms and report layouts with dynamic placeholders.' },
};
const FT_PURPOSE = ['Candidate Information', 'Verification', 'Checklist', 'Report'];
const FT_STATE_TONE = { Active: 'ok', Draft: 'warn', Inactive: '', Superseded: 'pause', Archived: '' };

/* verification types — linked to the Verification Master (CATALOG) where a check exists */
const FT_VT = (() => {
  const by = {}; CATALOG.forEach(k => { const t = k.code === 'COURT' ? 'Court Records' : k.cat; (by[t] = by[t] || []).push(k.code); });
  const master = Object.entries(by).map(([t, codes]) => ({ t, codes, master: true }));
  const extra = ['Candidate Information', 'Consent', 'Professional', 'Compliance', 'Documentation', 'Quality', 'Reporting'].filter(t => !by[t]).map(t => ({ t, codes: [], master: false }));
  return [...master, ...extra];
})();
const ftVT = t => FT_VT.find(x => x.t === t) || { t, codes: [], master: false };
const ftVTSelect = (v, o = {}) => `<select class="select ${o.c || ''}" ${o.id ? `id="${o.id}"` : ''} ${o.attr || ''} ${o.req ? 'data-required' : ''}>${o.ph ? `<option value="">${o.ph}</option>` : ''}<optgroup label="Verification Master">${FT_VT.filter(x => x.master).map(x => `<option ${x.t === v ? 'selected' : ''}>${esc(x.t)}</option>`).join('')}</optgroup><optgroup label="Template-only types">${FT_VT.filter(x => !x.master).map(x => `<option ${x.t === v ? 'selected' : ''}>${esc(x.t)}</option>`).join('')}</optgroup></select>`;

/* ---------- field registry ---------- */
const FT_FG = [['basic', 'Basic fields'], ['selection', 'Selection fields'], ['verification', 'Verification fields'], ['document', 'Document fields'], ['advanced', 'Advanced fields'], ['layout', 'Layout elements']];
const FT_FIELDS = {
  text: ['Short Text', 'type', 'basic'], textarea: ['Long Text', 'align-left', 'basic'], number: ['Number', 'hash', 'basic'], amount: ['Amount', 'indian-rupee', 'basic', { cur: 'INR', dec: 2, words: true }], email: ['Email', 'mail', 'basic', { val: 'email' }], phone: ['Phone Number', 'phone', 'basic', { val: 'phone' }],
  date: ['Date', 'calendar', 'basic'], daterange: ['Date Range', 'calendar-range', 'basic'], address: ['Address', 'map-pin', 'basic'], url: ['URL', 'link-2', 'basic', { val: 'url' }],
  dropdown: ['Dropdown', 'chevron-down', 'selection'], radio: ['Radio Button', 'circle-dot', 'selection'], checkbox: ['Checkbox', 'square-check-big', 'selection'], mchoice: ['Multiple Choice', 'list', 'selection'], multiselect: ['Multi-select', 'list-checks', 'selection'], yna: ['Yes / No / Not Applicable', 'toggle-left', 'selection'],
  cand_name: ['Candidate Name', 'user', 'verification', { map: 'cand.name', beh: 'Auto-fetch' }], cand_id: ['Candidate ID', 'id-card', 'verification', { map: 'cand.id', beh: 'Auto-fetch' }], case_ref: ['Case Reference Number', 'hash', 'verification', { map: 'case.ref', beh: 'Auto-fetch' }],
  client_name: ['Client Name', 'building-2', 'verification', { map: 'client.name', beh: 'Auto-fetch' }], vtype: ['Verification Type', 'list-checks', 'verification', { map: 'vm.type', beh: 'Dropdown' }], agency: ['Verification Agency', 'truck', 'verification'],
  verifier: ['Verifier Name', 'user-check', 'verification', { map: 'user.name', beh: 'Auto-fetch' }], vdate: ['Verification Date', 'calendar', 'verification'], vmethod: ['Verification Method', 'phone-call', 'verification'],
  vstatus: ['Verification Status', 'badge-check', 'verification', { map: 'status.list', beh: 'Dropdown' }], disc: ['Discrepancy Status', 'badge-alert', 'verification'], vremarks: ['Verification Remarks', 'message-circle', 'verification'], vsource: ['Source of Verification', 'building', 'verification'],
  upload: ['Document Upload', 'upload', 'document', { files: 'pdf,jpg,png', maxMB: 5 }], image: ['Image Upload', 'image', 'document', { files: 'jpg,png', maxMB: 5 }], attach: ['Multiple Attachments', 'paperclip', 'document', { files: 'pdf,jpg,png,docx', maxMB: 10 }],
  signature: ['Signature', 'signature', 'document'], consent: ['Consent Checkbox', 'shield-check', 'document'], docref: ['Document Reference Number', 'hash', 'document', { sens: 'Restricted', mask: true }], evidence: ['Evidence Attachment', 'camera', 'document', { files: 'jpg,png,pdf', maxMB: 10 }],
  rating: ['Rating Scale', 'star', 'advanced', { max: 5 }], calc: ['Calculated Field', 'calculator', 'advanced', { ro: true }], cond: ['Conditional Field', 'split', 'advanced'], repeat: ['Repeating Section', 'repeat-2', 'advanced'],
  table: ['Dynamic Table', 'table', 'advanced'], location: ['Location Field', 'navigation', 'advanced'], statusind: ['Configurable Status Indicator', 'circle-dot', 'advanced'],
  heading: ['Heading', 'heading', 'layout'], para: ['Description', 'pilcrow', 'layout'], section: ['Section', 'rows-3', 'layout'], divider: ['Divider', 'minus', 'layout'], spacer: ['Spacer', 'move-vertical', 'layout'],
  col2: ['Two-column Layout', 'columns-2', 'layout'], col3: ['Three-column Layout', 'columns-3', 'layout'], pagebreak: ['Page Break', 'separator-horizontal', 'layout'],
};
const FT_LAYOUT = new Set(['heading', 'para', 'divider', 'spacer', 'pagebreak']);
const FT_CHOICE = new Set(['dropdown', 'radio', 'checkbox', 'mchoice', 'multiselect', 'yna', 'vmethod', 'disc', 'statusind', 'vtype', 'vstatus']);
const FT_FILE = new Set(['upload', 'image', 'attach', 'evidence']);
const FT_OPTS = {
  dropdown: () => ['Option 1', 'Option 2', 'Option 3'], radio: () => ['Option 1', 'Option 2'], checkbox: () => ['Option 1', 'Option 2'], mchoice: () => ['Option 1', 'Option 2', 'Option 3'], multiselect: () => ['Option 1', 'Option 2', 'Option 3'],
  yna: () => ['Yes', 'No', 'Not Applicable'], vmethod: () => ['Email', 'Phone call', 'Physical visit', 'Portal / database', 'Digital (API)'], disc: () => ['No discrepancy', 'Minor discrepancy', 'Major discrepancy'],
  statusind: () => ['Green · Clear', 'Amber · Review', 'Red · Adverse'], vtype: () => FT_VT.filter(x => x.master).map(x => x.t),
};
const FT_SENS = ['Public', 'Internal', 'Confidential', 'Restricted'];
const FT_VAL = [['', 'None'], ['email', 'Email address'], ['phone', 'Phone (10 digits)'], ['url', 'Web address'], ['alnum', 'Letters and numbers only'], ['numeric', 'Digits only'], ['nofuture', 'Date not in the future'], ['regex', 'Custom pattern (regex)']];
const FT_LIBTYPES = t => FT_FIELDS[t] || ['Field', 'circle', 'basic'];

/* verification result statuses — linked to the Status Master where an equivalent exists; colours configurable per template */
const FT_VSTAT = [
  { s: 'Pending', tone: '', link: 'Not Started' }, { s: 'In Progress', tone: 'info', link: 'In Progress' }, { s: 'Verified', tone: 'ok', link: 'Verified – Clear' }, { s: 'Clear', tone: 'ok', link: 'Verified – Clear' },
  { s: 'Minor Discrepancy', tone: 'warn', link: 'Verified – Discrepancy' }, { s: 'Major Discrepancy', tone: 'bad', link: 'Verified – Discrepancy' }, { s: 'Unable to Verify', tone: 'pause', link: 'Unable to Verify' },
  { s: 'Insufficient Information', tone: 'pause', link: 'Insufficient' }, { s: 'Not Applicable', tone: '', link: null },
];
const FT_TONES = [['', 'Grey'], ['ok', 'Green'], ['info', 'Teal'], ['warn', 'Amber'], ['bad', 'Red'], ['pause', 'Slate'], ['accent', 'Blue']];
const ftDefaultStatus = () => FT_VSTAT.map(x => ({ s: x.s, label: x.s, tone: x.tone, on: true, link: x.link }));

/* ---------- approved master-data sources (restricted identifiers cannot be mapped into reusable templates) ---------- */
const FT_SRC = [
  { k: 'cand.name', m: 'Candidate Master', l: 'Candidate name', b: 'Auto-fetch', layer: 'Declared' },
  { k: 'cand.id', m: 'Candidate Master', l: 'Candidate ID', b: 'Auto-fetch', layer: 'Declared' },
  { k: 'cand.email', m: 'Candidate Master', l: 'Email', b: 'Auto-fetch', layer: 'Declared' },
  { k: 'cand.mobile', m: 'Candidate Master', l: 'Mobile', b: 'Auto-fetch', layer: 'Declared', sens: 'Confidential' },
  { k: 'cand.dob', m: 'Candidate Master', l: 'Date of birth', b: 'Auto-fetch', layer: 'Declared', sens: 'Confidential' },
  { k: 'cand.father', m: 'Candidate Master', l: "Father's name", b: 'Auto-fetch', layer: 'Declared', sens: 'Confidential' },
  { k: 'cand.pan', m: 'Candidate Master', l: 'PAN number', restricted: true },
  { k: 'cand.aadhaar', m: 'Candidate Master', l: 'Aadhaar number', restricted: true },
  { k: 'case.ref', m: 'Case Management', l: 'Case reference', b: 'Auto-fetch' },
  { k: 'case.package', m: 'Case Management', l: 'Verification package', b: 'Auto-fetch' },
  { k: 'case.batch', m: 'Batch Management', l: 'Batch', b: 'Auto-fetch' },
  { k: 'case.assignee', m: 'Batch Management', l: 'Batch assigned to', b: 'Auto-fetch' },
  { k: 'client.name', m: 'Client Master', l: 'Client name', b: 'Auto-fetch' },
  { k: 'client.code', m: 'Client Master', l: 'Client code', b: 'Auto-fetch' },
  { k: 'vm.type', m: 'Verification Master', l: 'Verification type', b: 'Dropdown' },
  { k: 'status.list', m: 'Status Master', l: 'Verification status', b: 'Dropdown' },
  { k: 'doc.type', m: 'Document Master', l: 'Document type', b: 'Dropdown' },
  { k: 'user.name', m: 'User Master', l: 'Verifier name', b: 'Auto-fetch' },
  { k: 'geo.country', m: 'Country Master', l: 'Country', b: 'Dropdown' },
  { k: 'geo.state', m: 'State Master', l: 'State', b: 'Dependent Dropdown', parent: 'geo.country' },
  { k: 'geo.city', m: 'City Master', l: 'City', b: 'Dependent Dropdown', parent: 'geo.state' },
  { k: 'decl.employer', m: 'Candidate declaration', l: 'Declared employer', b: 'Auto-fetch', layer: 'Declared' },
  { k: 'decl.empid', m: 'Candidate declaration', l: 'Declared employee ID', b: 'Auto-fetch', layer: 'Declared' },
  { k: 'decl.designation', m: 'Candidate declaration', l: 'Declared designation', b: 'Auto-fetch', layer: 'Declared' },
  { k: 'decl.join', m: 'Candidate declaration', l: 'Declared joining date', b: 'Auto-fetch', layer: 'Declared' },
  { k: 'decl.relieve', m: 'Candidate declaration', l: 'Declared relieving date', b: 'Auto-fetch', layer: 'Declared' },
  { k: 'decl.institution', m: 'Candidate declaration', l: 'Declared institution', b: 'Auto-fetch', layer: 'Declared' },
  { k: 'decl.qualification', m: 'Candidate declaration', l: 'Declared qualification', b: 'Auto-fetch', layer: 'Declared' },
  { k: 'decl.address', m: 'Candidate declaration', l: 'Declared address', b: 'Auto-fetch', layer: 'Declared' },
];
const FT_BEH = ['Auto-fetch', 'Auto-fetch (editable)', 'Dropdown', 'Dependent Dropdown', 'Manual entry'];
const ftSrcBy = k => FT_SRC.find(s => s.k === k);
/* dummy values only — previews never touch real candidate data */
const FT_SAMPLE = {
  'cand.name': 'Sample Candidate', 'cand.id': 'CAN-DEMO-0001', 'cand.email': 'sample.candidate@example.com', 'cand.mobile': '90000 00000', 'cand.dob': '1995-01-01', 'cand.father': 'Sample Parent',
  'case.ref': 'CASE-DEMO-0001', 'case.package': 'Standard', 'case.batch': 'Batch-DEMO-0001', 'case.assignee': 'Demo Data Entry User', 'client.name': 'Demo Client Pvt Ltd', 'client.code': 'DEMO', 'vm.type': 'Employment', 'status.list': 'In Progress', 'doc.type': 'Relieving letter',
  'user.name': 'Demo Verifier', 'geo.country': 'India', 'geo.state': 'Tamil Nadu', 'geo.city': 'Chennai',
  'decl.employer': 'Acme Demo Technologies', 'decl.empid': 'EMP-0000', 'decl.designation': 'Software Engineer', 'decl.join': '2021-06-01', 'decl.relieve': '2024-03-31', 'decl.institution': 'Demo Institute of Technology', 'decl.qualification': 'B.E. Computer Science', 'decl.address': '12, Sample Street, Chennai 600001',
};
const ftSampleVal = k => FT_SAMPLE[k] ?? '';
const FT_GEO = { India: { 'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai'], Karnataka: ['Bengaluru', 'Mysuru'], Maharashtra: ['Mumbai', 'Pune'] }, 'United Arab Emirates': { Dubai: ['Dubai'], 'Abu Dhabi': ['Abu Dhabi'] } };
const FT_DOCS = ['Relieving letter', 'Experience letter', 'Payslip', 'Offer letter', 'Degree certificate', 'Marksheet', 'Address proof', 'Utility bill', 'Passport', 'PAN card', 'Police clearance'];
const FT_PH = [['candidate_name', 'Candidate name', 'cand.name'], ['candidate_id', 'Candidate ID', 'cand.id'], ['client_name', 'Client name', 'client.name'], ['case_reference', 'Case reference', 'case.ref'], ['verification_type', 'Verification type', 'vm.type'], ['verification_date', 'Verification date'], ['verification_status', 'Verification status', 'status.list'], ['verification_remarks', 'Verification remarks'], ['verified_by', 'Verified by', 'user.name'], ['report_date', 'Report date'], ['company_name', 'Company name'],
  ['candidate_dob', 'Date of birth'], ['candidate_age', 'Age'], ['candidate_gender', 'Gender'], ['candidate_contact', 'Candidate contact'], ['candidate_address', 'Candidate address'], ['received_date', 'Case received date'], ['report_remarks', 'Report remarks'],
  ['client_ref', 'Client reference'], ['client_contact', 'Client contact'], ['client_address', 'Client address'], ['contract_ref', 'Contract reference'], ['document_ref', 'Document reference']];
const FT_PH_SAMPLE = { candidate_name: 'Sample Candidate', candidate_id: 'CAN-DEMO-0001', client_name: 'Demo Client Pvt Ltd', case_reference: 'CASE-DEMO-0001', verification_type: 'Employment', verification_date: '30 Nov 2026', verification_status: 'Verified', verification_remarks: 'Details confirmed by the HR department over email.', verified_by: 'Demo Verifier', report_date: '30 Nov 2026', company_name: 'Square Background Verification',
  candidate_dob: '01 Jan 1995', candidate_age: '31', candidate_gender: 'Female', candidate_contact: '90000 00000', candidate_address: 'No. 12, Sample Street, T. Nagar, Chennai – 600017', received_date: '18 Nov 2026', report_remarks: 'None',
  client_ref: 'DEMO-001', client_contact: 'hr@democlient.example / 90000 00001', client_address: 'Demo Towers, Anna Salai, Chennai – 600002', contract_ref: 'DEMO/BVC/01', document_ref: 'HR-DEMO/0001' };

/* ---------- builders used by the library + editor ---------- */
function ftField(type, label, o = {}) {
  const d = FT_LIBTYPES(type);
  const f = { id: ftUid('f'), type, label: label ?? d[0], key: '', w: 'full', req: false, ro: false, hidden: false, ph: '', help: '', def: '', report: true, sens: 'Internal', roles: [], mask: false, ...(d[3] || {}), ...o };
  f.key = o.key || ftSlug(f.label);
  if (FT_OPTS[type] && !f.opts) f.opts = FT_OPTS[type]();
  if (type === 'table' && !f.sheet) f.sheet = { sheets: [ssTable('Table', [['Column A', 150], ['Column B', 150], ['Column C', 150]], [[{ t: 'text' }, { t: 'text' }, { t: 'text' }]], { nr: 4, nc: 3, rep: 1 })] };
  if (f.map && !f.beh) f.beh = (ftSrcBy(f.map) || {}).b || 'Auto-fetch';
  if (f.map && !f.layer) f.layer = (ftSrcBy(f.map) || {}).layer || 'Verified';
  if (f.beh === 'Auto-fetch') f.ro = true;
  if (type === 'calc' && !f.expr) f.expr = '';
  return f;
}
const fx = ftField;
const ftSec = (title, fields, o = {}) => ({ id: ftUid('s'), title, desc: o.desc || '', repeat: !!o.repeat, maxRep: o.maxRep || 5, fields });
const ftItem = (label, o = {}) => ({ id: ftUid('i'), label, desc: '', req: true, resp: 'yna', opts: [], neg: null, remarks: 'neg', evidence: 'never', cond: null, ...o });
const ftCSec = (title, items) => ({ id: ftUid('c'), title, items: items.map(x => typeof x === 'string' ? ftItem(x) : x) });
const FT_RESP = { yna: ['Yes', 'No', 'Not Applicable'], vnv: ['Verified', 'Not Verified'], ana: ['Available', 'Not Available'], ynn: ['Yes', 'No'], custom: [] };
const FT_RESP_L = [['yna', 'Yes / No / Not Applicable'], ['vnv', 'Verified / Not Verified'], ['ana', 'Available / Not Available'], ['ynn', 'Yes / No'], ['custom', 'Custom options']];
const FT_NEG = { yna: ['No'], vnv: ['Not Verified'], ana: ['Not Available'], ynn: ['No'] };
const ftRespOpts = it => it.resp === 'custom' ? (it.opts || []) : FT_RESP[it.resp] || [];
const ftNegOf = it => it.neg && it.neg.length ? it.neg : (FT_NEG[it.resp] || []);
const ftBlk = (type, o = {}) => ({ id: ftUid('b'), type, ...o });
const ftPage = (o = {}) => ({ size: 'A4', orient: 'Portrait', margin: 18, w: 210, h: 297, logo: true, clientLogo: false, header: 'Square Background Verification', footer: 'This document is confidential and intended solely for the named recipient.', pageNo: true, conf: 'CONFIDENTIAL — contains personal data processed under candidate authorisation.', watermark: '', ...o });
const ftRule = (name, conds, acts, match = 'all') => ({ id: ftUid('r'), name, on: true, match, conds, acts });
/* common building blocks */
const ftCandSec = (extra = []) => ftSec('Candidate information', [fx('cand_id', 'Candidate ID', { w: 'half' }), fx('cand_name', 'Candidate Name', { w: 'half' }), fx('client_name', 'Client Name', { w: 'half' }), fx('case_ref', 'Case Reference Number', { w: 'half' }), ...extra]);
const ftSourceSec = () => ftSec('Verification source', [fx('text', 'Verified By', { w: 'half', req: true }), fx('text', 'Source Name', { w: 'half', req: true }), fx('text', 'Source Designation', { w: 'half' }), fx('email', 'Official Email', { w: 'half' }), fx('phone', 'Contact Number', { w: 'half' }), fx('vmethod', 'Verification Method', { w: 'half', req: true }), fx('vdate', 'Verification Date', { w: 'half', req: true })]);
const ftOutcomeSec = (o = {}) => { const st = fx('vstatus', 'Verification Status', { req: true, w: 'half', key: 'verification_status' }), dd = fx('textarea', 'Discrepancy Details', { key: 'discrepancy_details', help: 'Shown when the status is a discrepancy', req: true }), att = fx('textarea', 'Attempt Details', { key: 'attempt_details', help: 'Dates, numbers and people contacted' }); return { sec: ftSec('Verification outcome', [st, fx('disc', 'Discrepancy Status', { w: 'half' }), dd, att, fx('attach', 'Supporting Documents'), fx('vremarks', 'Verifier Remarks', { req: true, ...(o.remarks || {}) })]), st, dd, att }; };
const ftOutcomeRules = o => [
  ftRule('Discrepancy needs details', [{ f: o.st.id, op: 'has', v: 'Discrepancy' }], [{ do: 'show', t: o.dd.id }, { do: 'require', t: o.dd.id }]),
  ftRule('Unable to verify needs attempt details', [{ f: o.st.id, op: 'eq', v: 'Unable to Verify' }], [{ do: 'show', t: o.att.id }, { do: 'require', t: o.att.id }]),
];
const ftCmpSheet = (name, params) => ({ sheets: [ssTable(name, [['Parameter', 170], ['Candidate Declared', 180], ['Verified Information', 180], ['Match Status', 140]], params.map(([p, src]) => [p, { t: 'master', src }, { t: 'text', req: true }, { v: `=IF(C{R}="","",IF(LOWER_EQ,"Match","Mismatch"))`.replace('LOWER_EQ', 'B{R}=C{R}'), t: 'calc', fmt: '' }]), { nc: 4, nr: params.length + 1, cf: [{ rg: `D2:D${params.length + 1}`, op: 'eq', val: 'Mismatch', tone: 'red' }, { rg: `D2:D${params.length + 1}`, op: 'eq', val: 'Match', tone: 'green' }] })] });

/* ---------- check data-entry forms (one per check in the Verification Catalogue) ----------
   Fields follow the data-entry screens of each check. Every form opens with the same Basic information
   block (Batch · Client · Candidate Name, fetched from the case). Sections that the data-entry team can
   add more of ("Add GAP", "Add Employment", …) are repeating sections. All sample values are dummy data. */
const ftH = (label, o = {}) => fx('text', label, { w: 'half', ...o });
const ftDob = (label = 'Date of Birth', o = {}) => fx('date', label, { w: 'half', sens: 'Confidential', val: 'nofuture', ...o });
const ftGender = (o = {}) => fx('dropdown', 'Gender', { w: 'half', opts: ['Male', 'Female', 'Other'], ...o });
const ftIdNo = (label, o = {}) => fx('docref', label, { w: 'half', req: true, ...o });
const ftLong = (label, o = {}) => fx('textarea', label, { w: 'half', ...o });
const ftBasicSec = () => ftSec('Basic information', [fx('text', 'Batch', { w: 'half', key: 'batch', map: 'case.batch' }), fx('client_name', 'Client', { w: 'half', key: 'customer' }), fx('cand_name', 'Candidate Name', { w: 'half', key: 'applicant_name' })]);
const ftAddrFields = (o = {}) => [
  ftH('Address Line 1', { req: true }), ftH('Address Line 2'), ftH('Address Line 3'), ftH('Taluk / District', { req: !!o.req }), ftH('Town / City', { req: !!o.req }),
  fx('dropdown', 'State', { w: 'half', req: !!o.req, map: 'geo.state', beh: 'Dependent Dropdown' }), fx('dropdown', 'Country', { w: 'half', map: 'geo.country', beh: 'Dropdown', def: 'India' }), ftH('Pincode', { req: !!o.req, val: 'numeric' })];
const ftCheck = (title, fields, o = {}) => ({ body: { sections: [ftBasicSec(), ...(Array.isArray(title) ? title : [ftSec(title, fields, o)])] } });
const FT_CHECK_LIST_OLD = ['Residence Address Check', 'Office Address Check', 'Bank Statement Check', 'Form16', 'IT Return', 'Employment Check', 'Education Check', 'Family Check', 'Criminal Police Check', 'Reference Check', 'Identity Check', 'Criminal Court Check', 'Global Check', 'CIBIL Check', 'Social Media Check', 'Integrity Assessment Check', 'SBI Employment Check', 'SBI Residence Check', 'SBI Telephonic Check', 'UAN Check', 'GAP Check', 'Medical License Check', 'Exit Enquiry Check'];   // order used before the catalogue order; saved templates are updated on load
const FT_CHECK_LIST = ['Residence Address Check', 'Office Address Check', 'SBI Residence Check', 'Global Check', 'CIBIL Check', 'Family Check', 'Integrity Assessment Check', 'Employment Check', 'SBI Employment Check', 'SBI Telephonic Check', 'Exit Enquiry Check', 'UAN Check', 'Reference Check', 'GAP Check', 'Education Check', 'Criminal Court Check', 'Criminal Police Check', 'Identity Check', 'Social Media Check', 'IT Return', 'Form16', 'Bank Statement Check', 'Medical License Check'];

const FT_REPORT_ROWS = ['Residential address | Residential details', 'Financial status | Financial status', 'Heavy drinking / drug abuse | Drinking and drug history', 'Family background | Family details', 'Employment | Employment details', 'Reference | Reference details', 'Education | Education details', 'Criminal record | Criminal record details', 'Civil record | Civil record details', 'Identification | ID details', 'Political affiliations | Political links', 'Industrial dispute | Dispute details'].join('\n');
const FT_LIB = [
  { vt: 'Candidate Information', name: 'Create Candidate', fmt: 'standard', p: 'Candidate Information', svc: [], desc: 'New candidate inside a batch: basic information, the checks to run and the candidate’s address.', mk: () => ({ body: { sections: [
    ftSec('Batch', [fx('text', 'Batch', { w: 'half', key: 'batch', map: 'case.batch' }), fx('client_name', 'Client', { w: 'half', key: 'customer' }), fx('text', 'Batch Assigned to', { w: 'half', key: 'batch_assigned_to', map: 'case.assignee' })]),
    ftSec('Basic information', [ftH('First Name', { req: true }), ftH('Last Name', { req: true }), ftH('Client Employee Code'), fx('phone', 'Contact', { w: 'half', req: true, sens: 'Confidential' }), ftDob('DOB', { req: true }), fx('number', 'Age', { w: 'half', min: 14, max: 100 }), ftGender({ req: true }), fx('email', 'Email ID', { w: 'half', req: true })]),
    ftSec('Check list', [fx('checkbox', 'Checks to run', { req: true, key: 'checks', opts: FT_CHECK_LIST.slice(), help: 'Tick every check ordered for this candidate' })]),
    ftSec('Address', ftAddrFields({ req: true })),
  ] } }) },
  { vt: 'Address', name: 'Residence Address Check', fmt: 'standard', p: 'Verification', svc: ['ADDRP', 'ADDRD'], desc: 'Residence address to verify — add one block per address.', mk: () => ftCheck('Residence address', [fx('checkbox', 'Physical Verification', { opts: ['Physical verification required'], key: 'physical_verification' }), ...ftAddrFields({ req: true }), fx('dropdown', 'Address Type', { w: 'half', req: true, opts: ['Current', 'Permanent', 'Previous'] }), fx('dropdown', 'Residence Type', { w: 'half', opts: ['Owned', 'Rented', 'Family-owned', 'Company accommodation', 'PG / Hostel'] })], { repeat: true, maxRep: 5 }) },
  { vt: 'Employment', name: 'Employment Check', fmt: 'standard', p: 'Verification', svc: ['EMP'], desc: 'Employment details to verify — add one block per employer.', mk: () => ftCheck('Employment details', [ftH('Employee Code'), ftH('Employee Name', { req: true }), ftH('Employer Name', { req: true }), fx('daterange', 'Employment (From – To)', { w: 'half', req: true, key: 'employment_period' }), ftH('Designation (at Leaving)'), ftH('Designation for Joining'), fx('dropdown', 'Employment Type', { w: 'half', opts: ['Permanent', 'Contract', 'Temporary', 'Intern', 'Consultant'] }), fx('amount', 'Remunerations', { w: 'half', sens: 'Confidential' }), ftH('Reporting Officer Name'), ftH('Reporting Officer Designation'), ftLong('Reason Leaving')], { repeat: true, maxRep: 10 }) },
  { vt: 'Education', name: 'Education Check', fmt: 'standard', p: 'Verification', svc: ['EDU10', 'EDU12', 'EDUUG', 'EDUPG'], desc: 'Qualification details to verify — add one block per qualification.', mk: () => ftCheck('Education details', [ftH('Reg. No', { req: true, key: 'reg_no' }), ftH('Student Name', { req: true }), ftH('University Name', { req: true }), ftH('Institution Name'), ftH('Course', { req: true }), fx('daterange', 'Study (From – To)', { w: 'half', key: 'study_period' }), fx('number', 'Year of Passing', { w: 'half', req: true, min: 1960, max: 2035 }), fx('dropdown', 'Education', { w: 'half', req: true, opts: ['10th', '12th', 'Diploma', 'UG', 'PG', 'Doctorate'] }), fx('dropdown', 'Education Mode', { w: 'half', opts: ['Regular', 'Distance', 'Part-time', 'Online'] })], { repeat: true, maxRep: 8 }) },
  { vt: 'Family', name: 'Family Check', fmt: 'standard', p: 'Verification', svc: ['FAM'], desc: 'Family members — add one block per member.', mk: () => ftCheck('Family member', [ftH('First Name', { req: true }), ftH('Last Name'), ftGender(), fx('dropdown', 'Relationship', { w: 'half', req: true, opts: ['Father', 'Mother', 'Spouse', 'Brother', 'Sister', 'Son', 'Daughter', 'Other'] }), fx('number', 'Age', { w: 'half', min: 0, max: 120 }), ftH('Qualification'), ftH('Occupation')], { repeat: true, maxRep: 10 }) },
  { vt: 'Criminal', name: 'Criminal Police Check', fmt: 'standard', p: 'Verification', svc: ['CRIM'], desc: 'Address for the police verification — add one block per address.', mk: () => ftCheck('Criminal police check', ftAddrFields({ req: true }), { repeat: true, maxRep: 5 }) },
  { vt: 'Reference', name: 'Reference Check', fmt: 'standard', p: 'Verification', svc: ['REF'], desc: 'Referees to contact — add one block per reference.', mk: () => ftCheck('Reference', [ftH('Reference Name', { req: true }), ftH('Company Name'), ftH('Designation'), fx('phone', 'Contact Number', { w: 'half', req: true }), ftH('Relationship With Subject'), fx('daterange', 'Employment Dates', { w: 'half' })], { repeat: true, maxRep: 5 }) },
  { vt: 'Identity', name: 'Identity Check', fmt: 'standard', p: 'Verification', svc: ['PAN', 'AAD', 'PASS'], desc: 'Identity documents — Aadhaar, PAN, driving licence, passport, ration card and voter ID.', mk: () => ftCheck([
    ftSec('Aadhaar check details', [ftH('Name', { req: true }), ftH('Father Name'), ftIdNo('Aadhaar Number'), ftH('Address 1'), ftH('Address 2'), ftH('Address 3'), ftH('Taluk / District'), ftH('Town / City'), fx('dropdown', 'State', { w: 'half', map: 'geo.state', beh: 'Dependent Dropdown' }), fx('dropdown', 'Country', { w: 'half', map: 'geo.country', beh: 'Dropdown', def: 'India' }), ftH('Pincode', { val: 'numeric' }), ftDob()]),
    ftSec('PAN check details', [ftIdNo('PAN Number'), ftH('First Name', { req: true }), ftH('Last Name'), ftDob('DOB'), ftH('Father Name')]),
    ftSec('Driving licence check details', [ftH('Name', { req: true }), ftH('Father Name'), ftIdNo('License Number'), ftLong('Address'), ftDob(), fx('date', 'Valid Till', { w: 'half' })]),
    ftSec('Passport check details', [ftIdNo('Passport Number'), ftH('Surname', { req: true }), ftH('Given Name', { req: true }), ftH('Place of Birth'), ftDob(), ftH('Place of Issue'), fx('date', 'Date of Issue', { w: 'half', val: 'nofuture' }), fx('date', 'Date of Expiry', { w: 'half' }), fx('dropdown', 'Nationality', { w: 'half', map: 'geo.country', beh: 'Dropdown', def: 'India' }), ftLong('Address')]),
    ftSec('Ration card check details', [ftIdNo('Card Number'), ftH('Ward Number'), ftH('Street Number'), ftH('Door Number'), ftH('Shop Name'), ftH('Shop Number'), ftLong('Address')]),
    ftSec('Voter ID check details', [ftIdNo('Voter ID Number'), ftH('Father Name'), ftLong('Address'), ftDob()]),
  ]) },
  { vt: 'Court Records', name: 'Criminal Court Check', fmt: 'standard', p: 'Verification', svc: ['COURT'], desc: 'Details for the court record search — add one block per address searched.', mk: () => ftCheck('Criminal court check', [ftH('Father Name', { req: true }), ftDob('Date of Birth', { req: true }), fx('number', 'Age', { w: 'half', min: 14, max: 100 }), ftLong('Present Address', { req: true })], { repeat: true, maxRep: 5 }) },
  { vt: 'Database', name: 'Global Check', fmt: 'standard', p: 'Verification', svc: ['DB'], desc: 'Candidate details for the global database search.', mk: () => ftCheck('Global check', [ftH("Father's Name", { req: true }), ftDob('DOB', { req: true }), ftGender({ def: 'Male' }), ftIdNo('PAN No'), ftIdNo('Aadhaar No', { req: false }), ftLong('Address', { req: true })]) },
  { vt: 'Financial', name: 'CIBIL Check', fmt: 'standard', p: 'Verification', svc: ['CIBIL'], desc: 'Candidate details for the CIBIL credit report — explicit credit consent required.', mk: () => ftCheck('CIBIL check', [ftH("Father's Name", { req: true }), ftDob('DOB', { req: true }), ftGender({ def: 'Male' }), ftIdNo('PAN No'), ftIdNo('Aadhaar No', { req: false }), ftLong('Address', { req: true })]) },
  { vt: 'Employment', name: 'UAN Check', fmt: 'standard', p: 'Verification', svc: ['UAN'], desc: 'EPFO / UAN employment history — add one block per employer.', mk: () => ftCheck('UAN check', [ftH('Employer Name', { req: true }), fx('daterange', 'Employment Tenure', { w: 'half' }), ftH('UAN Status'), ftLong('Remarks')], { repeat: true, maxRep: 10 }) },
  { vt: 'Gap', name: 'GAP Check', fmt: 'standard', p: 'Verification', svc: ['GAP'], desc: 'Gaps between employments — add one block per gap.', mk: () => ftCheck('GAP check', [ftH('Employer Name'), fx('daterange', 'Employment Tenure', { w: 'half' }), fx('daterange', 'GAP Period', { w: 'half', req: true }), ftLong('Reason', { req: true })], { repeat: true, maxRep: 10 }) },
  { vt: 'Professional', name: 'Medical License Check', fmt: 'standard', p: 'Verification', svc: ['MLC'], desc: 'Medical council registration details.', mk: () => ftCheck('Medical license check', [ftIdNo('License Number', { sens: 'Confidential', mask: false }), ftH('First Name', { req: true }), ftH('Last Name'), ftDob('DOB'), ftH('Father Name')]) },
  { vt: 'Reporting', name: 'Background Verification Report', fmt: 'document', p: 'Report', svc: [], desc: 'Final report for the client: case summary, overall status, result of every check, client details and the status key.', mk: ftBvReport },
];
/* the client report. Rows follow the catalogue order; the reporting module fills them from the case */
function ftBvReport() {
  return { body: {
    page: ftPage({ theme: 'report', margin: 14, header: 'Voltech HR Services Pvt. Ltd.\nDepartment of Background Verification', footer: 'Voltech HR Services Pvt. Ltd. | Background Verification Services | Domestic | Doc. ref. {{document_ref}}', conf: '' }),
    blocks: [
      ftBlk('rtitle', { text: 'Background Verification Report' }),
      ftBlk('heading', { level: 2, text: 'Case summary' }),
      ftBlk('details', { items: 'Name: {{candidate_name}}\nID: {{candidate_id}}\nDate of birth: {{candidate_dob}}\nAge: {{candidate_age}}\nContact: {{candidate_contact}}\nGender: {{candidate_gender}}\nReceived on: {{received_date}}\nShared on: {{report_date}}\n* Address: {{candidate_address}}\n* Remarks: {{report_remarks}}' }),
      ftBlk('heading', { level: 2, text: 'Verification summary' }),
      ftBlk('checks', { rows: FT_REPORT_ROWS }),
      ftBlk('heading', { level: 2, text: 'Client details' }),
      ftBlk('details', { items: 'Name: {{client_name}}\nClient ref.: {{client_ref}}\nContract ref.: {{contract_ref}}\n* Contact: {{client_contact}}\n* Address: {{client_address}}' }),
      ftBlk('heading', { level: 3, text: 'What each status means' }),
      ftBlk('legend'),
    ] } };
}
/* checklist packs offered inside the checklist editor ("Insert pack") — not seeded as templates */
const FT_CHK_PACKS = {
  edu: () => ftCSec('Education document checklist', ['Degree Certificate Received', 'Mark Sheets Received', 'University Details Available', 'Candidate Name Matched', 'Registration Number Matched', 'Certificate Authenticity Checked', 'Verification Source Recorded', ftItem('Supporting Evidence Attached', { evidence: 'always' })].map(x => typeof x === 'string' ? ftItem(x, { resp: x.includes('Received') || x.includes('Available') ? 'ana' : 'yna' }) : x)),
  qc: () => ftCSec('Quality review', ['Candidate Details Reviewed', 'Verification Details Reviewed', ftItem('Supporting Evidence Available', { evidence: 'neg' }), 'Discrepancies Documented', 'Verification Source Confirmed', 'Final Remarks Reviewed']),
};
const ftEmpty = fmt => fmt === 'sheet' ? { sheets: [ssTable('Sheet1', [['Column A', 140], ['Column B', 140], ['Column C', 140]], [], { nr: 20, nc: 8 })] }
  : fmt === 'checklist' ? { sections: [ftCSec('Checklist', [ftItem('First checklist item')])] }
    : fmt === 'document' ? { page: ftPage(), blocks: [ftBlk('heading', { level: 1, text: 'Document title' }), ftBlk('para', { text: 'Start typing, or insert placeholders such as {{candidate_name}} from the left panel.' })] }
      : { sections: [ftSec('Section 1', fmt === 'hybrid' ? [fx('cand_name', 'Candidate Name', { w: 'half' }), fx('cand_id', 'Candidate ID', { w: 'half' })] : [fx('text', 'Untitled question')])] };
const ftDedupeKeys = body => { if (!body || !body.sections || !body.sections[0] || !body.sections[0].fields) return body; const seen = new Set(); body.sections.forEach(s => s.fields.forEach(f => { if (FT_LAYOUT.has(f.type)) return; let k = f.key || ftSlug(f.label), b = k, n = 2; while (seen.has(k)) k = `${b}_${n++}`; f.key = k; seen.add(k); })); return body; };
const ftData = (fmt, mk) => { const d = mk ? mk() : { body: ftEmpty(fmt) }; ftDedupeKeys(d.body); return { body: d.body, rules: d.rules || [], statusOpts: ftDefaultStatus(), settings: { consent: true, maskSensitive: true, retention: 'Follow client retention policy', clientBranding: false, ...(d.settings || {}) } }; };

/* ---------- store ---------- */
let FTS = null;
function ftStore() {
  if (FTS) return FTS;
  try { const j = JSON.parse((SQ_STORE.getItem(FT_KEY) || 'null').split(JSON.stringify(FT_CHECK_LIST_OLD)).join(JSON.stringify(FT_CHECK_LIST))
    .split('Client ref.: {{client_ref}}\\nContact: {{client_contact}}\\nContract ref.: {{contract_ref}}\\n* Address: {{client_address}}').join('Client ref.: {{client_ref}}\\nContract ref.: {{contract_ref}}\\n* Contact: {{client_contact}}\\n* Address: {{client_address}}')); if (j && Array.isArray(j.list)) FTS = j; } catch (e) { }
  if (FTS) { ftAddReport(); return FTS; }
  FTS = ftSeed(); ftSave(); return FTS;
}
function ftSave() { try { SQ_STORE.setItem(FT_KEY, JSON.stringify(FTS)); return true; } catch (e) { toast('Could not save — this browser’s storage is full. Export templates and remove unused drafts.', 'bad'); return false; } }
function ftNextCode(fmt) { const s = ftStore(); const pre = FT_FMT[fmt].pre; s.seq[pre] = (s.seq[pre] || 0) + 1; return `${pre}-${String(s.seq[pre]).padStart(4, '0')}`; }
const ftBy = id => ftStore().list.find(t => t.id === id);
function ftLog(t, act, detail = '') { const s = ftStore(); s.audit.unshift({ id: ftUid('a'), at: ftNow(), by: ftWho(), tpl: t ? t.id : null, code: t ? t.code : '', act, detail }); if (s.audit.length > 600) s.audit.length = 600; }
const ftBump = (v, major) => { const [a, b] = String(v).split('.').map(Number); return major ? `${a + 1}.0` : `${a}.${(b || 0) + 1}`; };
const ftLatest = t => t.versions[t.versions.length - 1];
const ftLive = t => t.versions.find(v => v.state === 'Active') || null;
const ftPinned = t => t.versions.reduce((a, v) => a + (v.cases || 0), 0);
function ftMake(meta, data, o = {}) {
  const s = ftStore(), at = o.at || ftNow(), by = o.by || ftWho();
  const t = { id: ftUid('t'), code: ftNextCode(meta.fmt), name: meta.name, fmt: meta.fmt, vt: meta.vt, services: meta.services || ftVT(meta.vt).codes.slice(), purpose: meta.purpose || 'Verification', scope: meta.scope || 'Global', clients: meta.clients || [], desc: meta.desc || '', parent: meta.parent || null, status: 'Draft', version: '1.0', created: at, modified: at, by, data, versions: [{ v: '1.0', state: 'Draft', at, by, note: o.note || 'Initial version', cases: 0, data: ftClone(data) }], assign: [] };
  s.list.unshift(t); return t;
}
function ftSeed() {
  FTS = { v: 2, seq: {}, list: [], audit: [] };
  const at = new Date(Date.now() - 864e5).toISOString(), by = 'Arun Prakash';
  FTS.bvReport = true;
  FT_LIB.forEach(L => ftAddLib(L, at, by));
  FTS.list.reverse();   // ftMake adds newest first; keep STD-0001 (Create Candidate) at the top
  FTS.audit = FTS.list.map(t => ({ id: ftUid('a'), at, by, tpl: t.id, code: t.code, act: 'Created', detail: `v1.0 · ${t.name}` }));
  return FTS;
}
/* browsers with saved templates get the client report once (deleting it later keeps it deleted) */
function ftAddReport() {
  if (FTS.bvReport) return; FTS.bvReport = true;
  const L = FT_LIB.find(x => x.mk === ftBvReport);
  if (!FTS.list.some(t => t.name === L.name)) ftLog(ftAddLib(L, ftNow(), ftWho()), 'Created', `v1.0 · ${L.name}`);
  ftSave();
}
function ftAddLib(L, at, by) {
    const data = ftData(L.fmt, L.mk);
    const t = ftMake({ name: L.name, fmt: L.fmt, vt: L.vt, services: L.svc.slice(), purpose: L.p, desc: L.desc }, data, { at, by, note: L.p === 'Report' ? 'Initial version — client report' : 'Initial version — check data-entry form' });
    t.lib = true; t.status = 'Active'; t.versions[0].state = 'Active';
    L.svc.forEach((service, i) => t.assign.push({ id: ftUid('as'), client: '*', service, pkg: '', purpose: t.purpose, role: '', ver: 'live', def: true, mand: true, order: i + 1, active: true }));
    return t;
}
/* all the data fields a template exposes (for logic + mapping) */
function ftFieldsOf(data, fmt) {
  const b = data.body;
  if (fmt === 'checklist') return b.sections.flatMap(s => s.items.map(i => ({ id: i.id, label: i.label, type: 'citem', sec: s.id, opts: ftRespOpts(i) })));
  if (!b.sections) return [];
  return b.sections.flatMap(s => s.fields.filter(f => !FT_LAYOUT.has(f.type)).map(f => ({ ...f, sec: s.id, secTitle: s.title })));
}
const ftStatusNames = () => { const d = typeof PV !== 'undefined' && PV.cfg && $('#pvRoot') ? PV.cfg.data : (typeof FB !== 'undefined' && FB.open && FB.W) ? FB.W.data : null; return (d ? d.statusOpts : ftDefaultStatus()).filter(s => s.on).map(s => s.label || s.s); };
const ftClientsLabel = t => t.scope === 'Global' ? 'All clients' : t.clients.map(c => clientBy(c)?.code || c).join(', ') || '—';
const ftStatusChip = t => {
  const latest = ftLatest(t), live = ftLive(t);
  const pending = t.status === 'Active' && latest.state === 'Draft' ? `<span class="ft-pend" title="A newer draft is being edited">Draft v${latest.v}</span>` : '';
  return `${tchip(t.status, FT_STATE_TONE[t.status])}${pending}`;
};
const ftVerLabel = t => { const live = ftLive(t); return live ? `v${live.v}` : `v${t.version}`; };

/* ---------- conflict checks for default assignments ---------- */
function ftAssignConflicts(tpl, a, ignoreId) {
  if (!a.active || !a.def) return [];
  return ftStore().list.flatMap(t => t.assign.filter(x => x.id !== ignoreId && x.active && x.def && x.client === a.client && x.service === a.service && (x.pkg || '') === (a.pkg || '') && x.purpose === a.purpose && t.status !== 'Inactive').map(x => ({ t, x }))).filter(c => !(c.t.id === tpl.id && c.x.id === a.id));
}
/* which template the system would use for a client + service (client-specific default → global default) */
function ftResolve(client, service, purpose = 'Verification', pkg = '') {
  const cands = ftStore().list.filter(t => t.status === 'Active').flatMap(t => t.assign.filter(a => a.active && a.service === service && a.purpose === purpose).map(a => ({ t, a })));
  const pick = (cl) => cands.filter(c => c.a.client === cl && (!c.a.pkg || c.a.pkg === pkg)).sort((x, y) => (y.a.def - x.a.def) || ((y.a.pkg ? 1 : 0) - (x.a.pkg ? 1 : 0)) || x.a.order - y.a.order)[0];
  const own = client && client !== '*' ? pick(client) : null;
  if (own) return { ...own, via: 'Client-specific' };
  const glob = pick('*'); return glob ? { ...glob, via: 'Global default' } : null;
}

/* ================= list page ================= */
const FTV = { q: '', vt: '', fmt: '', client: '', status: '', view: 'list', sort: 'order', dir: 1, page: 1, ps: 10 };
function ftFiltered() {
  const s = ftStore(), q = FTV.q.trim().toLowerCase();
  let rows = s.list.filter(t => (!FTV.fmt || t.fmt === FTV.fmt) && (!FTV.vt || t.vt === FTV.vt) && (!FTV.status || t.status === FTV.status) && (!FTV.client || (FTV.client === '*' ? t.scope === 'Global' : (t.scope === 'Global' || t.clients.includes(FTV.client)))) && (!q || `${t.code} ${t.name} ${t.desc}`.toLowerCase().includes(q)));
  const k = FTV.sort; if (k === 'order') return ckTplSort(rows);   // catalogue order until a column is sorted
  rows.sort((a, b) => { const x = k === 'modified' ? a.modified : String(a[k] ?? '').toLowerCase(), y = k === 'modified' ? b.modified : String(b[k] ?? '').toLowerCase(); return (x > y ? 1 : x < y ? -1 : 0) * FTV.dir; });
  return rows;
}
VIEWS.forms = () => {
  const s = ftStore(), all = s.list;
  const n = st => all.filter(t => t.status === st).length;
  const stat = (l, v, icon, st, tone) => `<button class="ft-stat ${FTV.status === st && st ? 'on' : ''}" data-act="ftStat" data-v="${st}" aria-pressed="${FTV.status === st && st ? 'true' : 'false'}"><span class="ft-stat-ic ${tone}">${ic(icon, 'sm')}</span><span><b>${v}</b><small>${l}</small></span></button>`;
  const tabsHtml = tabs([['', 'All Templates', all.length], ...Object.entries(FT_FMT).map(([k, f]) => [k, f.tab, all.filter(t => t.fmt === k).length])], FTV.fmt, 'ftfmt', 'pad');
  const opt = (k, l, list) => `<select class="select sm" data-change="ftFilter" data-k="${k}" aria-label="${l}"><option value="">${l}: All</option>${list.map(([v, t]) => `<option value="${esc(v)}" ${FTV[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const anyF = FTV.q || FTV.vt || FTV.client || FTV.status || FTV.fmt;
  const toolbar = `<div class="toolbar ft-tools">
    <div class="input-ic">${ic('search', 'sm')}<input class="input" id="ftQ" placeholder="Search by template name or code" value="${esc(FTV.q)}" aria-label="Search templates"></div>
    ${opt('vt', 'Verification type', [...new Set(ckTplSort(all).map(t => t.vt))].map(v => [v, v]))}
    ${opt('fmt', 'Template type', Object.entries(FT_FMT).map(([k, f]) => [k, f.short]))}
    ${opt('client', 'Client', [['*', 'Global only'], ...CLIENTS.map(c => [c.code, c.name])])}
    ${opt('status', 'Status', [['Active', 'Active'], ['Draft', 'Draft'], ['Inactive', 'Inactive']])}
    ${anyF ? `<button class="btn sm ghost" data-act="ftClear">${ic('x', 'sm')}Clear</button>` : ''}
    <div class="grow"></div>
    <div class="seg ft-view" role="group" aria-label="View">${[['list', 'list', 'List view'], ['grid', 'layout-grid', 'Grid view']].map(([v, i, l]) => `<button class="${FTV.view === v ? 'on' : ''}" data-act="ftView" data-v="${v}" title="${l}" aria-label="${l}" aria-pressed="${FTV.view === v}">${ic(i, 'sm')}</button>`).join('')}</div>
  </div>`;
  return `${head('Form Templates', 'Create and manage reusable background verification templates.', `${btn('Template library', { ic: 'layout-template', act: 'ftLibrary' })}${btn('Import', { ic: 'upload', act: 'ftImport' })}${btn('Create Template', { c: 'primary', ic: 'plus', act: 'ftCreate' })}`)}
  <div class="ft-stats" role="group" aria-label="Template summary">${stat('Total templates', all.length, 'layout-template', '', 'accent')}${stat('Active', n('Active'), 'circle-check', 'Active', 'ok')}${stat('Draft', n('Draft'), 'pencil', 'Draft', 'warn')}${stat('Inactive', n('Inactive'), 'circle-pause', 'Inactive', 'pause')}</div>
  <div class="card u-overflow-hidden ft-listcard">${tabsHtml}${toolbar}<div id="ftBody">${ftBodyHTML()}</div></div>
  <p class="ft-scope-note">${ic('info', 'sm')}Templates here are configuration only. Candidate submissions, verification work, approvals and report generation happen in their own modules and use the version assigned to each case.</p>`;
};
function ftBodyHTML() {
  const rows = ftFiltered(), n = rows.length, pages = Math.max(1, Math.ceil(n / FTV.ps)); FTV.page = Math.min(FTV.page, pages);
  const slice = rows.slice((FTV.page - 1) * FTV.ps, FTV.page * FTV.ps);
  if (!ftStore().list.length) return empty('No templates yet', 'Create your first template, or start from the predefined verification library.', 'layout-template', `${btn('Create Template', { c: 'primary', ic: 'plus', act: 'ftCreate' })}`);
  if (!n) return empty('No templates match these filters', 'Try a different search, or clear the filters to see every template.', 'search', btn('Clear filters', { act: 'ftClear' }));
  const sortTh = (k, l, cls = '') => `<th class="sortable ${FTV.sort === k ? 'sorted' : ''} ${cls}" data-act="ftSort" data-k="${k}" aria-sort="${FTV.sort === k ? (FTV.dir > 0 ? 'ascending' : 'descending') : 'none'}">${l}<span class="si">${ic(FTV.sort === k && FTV.dir > 0 ? 'chevron-up' : 'chevron-down', 'sm')}</span></th>`;
  const fmtCell = t => `<span class="ft-fmt">${ic(FT_FMT[t.fmt].ic, 'sm')}${FT_FMT[t.fmt].short}</span>`;
  const clientCell = t => t.scope === 'Global' ? `<span class="faint small">All clients</span>` : `<span class="row tight">${t.clients.map(c => `<span class="tag" title="${esc(clientBy(c)?.name || c)}">${esc(c)}</span>`).join('')}</span>`;
  const menuBtn = t => `<button class="btn xs ghost icon" data-act="ftRowMenu" data-id="${t.id}" aria-label="Actions for ${esc(t.name)}" title="Actions">${ic('ellipsis-vertical', 'sm')}</button>`;
  const body = FTV.view === 'grid'
    ? `<div class="ft-grid">${slice.map(t => `<article class="ft-card"><div class="ft-card-h"><span class="ft-card-ic f-${t.fmt}">${ic(FT_FMT[t.fmt].ic)}</span><div class="grow"><button class="ft-name" data-act="ftEdit" data-id="${t.id}">${esc(t.name)}</button><div class="tiny faint">${ftVerLabel(t)}</div></div>${menuBtn(t)}</div><p class="small faint ft-card-d">${esc(t.desc || FT_FMT[t.fmt].d)}</p><div class="ft-card-m"><span>${esc(t.vt)}</span><span>${fmtCell(t)}</span></div><div class="ft-card-f">${ftStatusChip(t)}<span class="grow"></span>${clientCell(t)}</div><div class="tiny faint">Modified ${ftAgo(t.modified)} by ${esc(t.by)}</div></article>`).join('')}</div>`
    : `<div class="tbl-wrap"><table class="t stack-sm ft-table"><thead><tr>${sortTh('name', 'Template Name')}${sortTh('vt', 'Verification Type')}${sortTh('fmt', 'Template Format')}<th>Applicable Client</th>${sortTh('version', 'Version', 'num')}${sortTh('modified', 'Last Modified')}${sortTh('status', 'Status')}<th class="num"><span class="sr-only">Actions</span></th></tr></thead><tbody>${slice.map(t => `<tr>
      <td data-l="Template"><button class="ft-name" data-act="ftEdit" data-id="${t.id}">${esc(t.name)}</button>${t.parent && ftBy(t.parent) ? `<div class="tiny faint">${ic('git-branch-plus', 'sm')}Customised from ${esc(ftBy(t.parent).code)}</div>` : ''}</td>
      <td data-l="Verification type" class="small">${esc(t.vt)}${ftVT(t.vt).master ? '' : '<span class="tiny faint"> · template-only</span>'}</td>
      <td data-l="Format">${fmtCell(t)}</td>
      <td data-l="Client">${clientCell(t)}</td>
      <td data-l="Version" class="num mono small">${ftVerLabel(t)}</td>
      <td data-l="Modified" class="small"><span title="${ftDate(t.modified)}">${ftAgo(t.modified)}</span><div class="tiny faint">${esc(t.by)}</div></td>
      <td data-l="Status"><span class="row tight">${ftStatusChip(t)}</span></td>
      <td class="num">${menuBtn(t)}</td></tr>`).join('')}</tbody></table></div>`;
  return `${body}<div class="tfoot"><span>Showing ${(FTV.page - 1) * FTV.ps + 1}–${Math.min(FTV.page * FTV.ps, n)} of ${n}</span><div class="row tight"><select class="select sm" style="width:auto" data-change="ftPs" aria-label="Rows per page">${[10, 25, 50].map(x => `<option ${x === FTV.ps ? 'selected' : ''}>${x}</option>`).join('')}</select><div class="pager"><button data-act="ftPage" data-p="${FTV.page - 1}" ${FTV.page <= 1 ? 'disabled' : ''} aria-label="Previous page">${ic('chevron-left', 'sm')}</button><span class="small" style="padding:0 8px">${FTV.page} / ${pages}</span><button data-act="ftPage" data-p="${FTV.page + 1}" ${FTV.page >= pages ? 'disabled' : ''} aria-label="Next page">${ic('chevron-right', 'sm')}</button></div></div></div>`;
}
const ftRefresh = () => { if (S.route !== 'forms') return; const b = $('#ftBody'); if (b) { b.innerHTML = ftBodyHTML(); } };
const ftRerenderList = () => { if (S.route === 'forms') rerender(); };
TAB_HANDLERS.ftfmt = v => { FTV.fmt = v; FTV.page = 1; rerender(); };
document.addEventListener('input', e => { if (e.target.id === 'ftQ') { FTV.q = e.target.value; FTV.page = 1; ftRefresh(); } });

Object.assign(ACT, {
  ftStat: el => { FTV.status = FTV.status === el.dataset.v ? '' : el.dataset.v; FTV.page = 1; rerender(); },
  ftFilter: el => { FTV[el.dataset.k] = el.value; FTV.page = 1; if (el.dataset.k === 'fmt') S.tab.ftfmt = el.value; rerender(); },
  ftClear: () => { Object.assign(FTV, { q: '', vt: '', fmt: '', client: '', status: '', page: 1 }); rerender(); },
  ftView: el => { FTV.view = el.dataset.v; try { SQ_STORE.setItem('sq.ft.view', FTV.view); } catch (e) { } rerender(); },
  ftSort: el => { if (FTV.sort === el.dataset.k) FTV.dir *= -1; else { FTV.sort = el.dataset.k; FTV.dir = 1; } ftRefresh(); },
  ftPage: el => { FTV.page = +el.dataset.p; ftRefresh(); },
  ftPs: el => { FTV.ps = +el.value; FTV.page = 1; ftRefresh(); },
  ftRowMenu: el => {
    const t = ftBy(el.dataset.id); if (!t) return; const d = `data-id="${t.id}"`;
    menu(el, [{ h: `${esc(t.code)} · ${esc(t.name)}` }, { l: 'Preview template', ic: 'eye', act: 'ftPreview', data: d }, { l: 'Edit template', ic: 'pencil', act: 'ftEdit', data: d }, { l: 'Duplicate template', ic: 'copy', act: 'ftDup', data: d }, '-',
      { l: 'Configure client mapping', ic: 'building-2', act: 'ftEditTab', data: `${d} data-tab="clients"` }, { l: 'Assign verification type', ic: 'list-checks', act: 'ftAssignVT', data: d }, { l: 'Version history', ic: 'history', act: 'ftVersions', data: d }, { l: 'Export template', ic: 'download', act: 'ftExport', data: d }, '-',
      t.status === 'Active' ? { l: 'Deactivate', ic: 'circle-pause', act: 'ftDeactivate', data: d } : { l: 'Activate', ic: 'power', act: 'ftActivate', data: d },
      { l: 'Delete', ic: 'trash-2', act: 'ftDelete', data: d, danger: true }]);
  },
  ftEdit: el => { closeAll(true); fbOpen(el.dataset.id); },
  ftEditTab: el => { closeAll(true); fbOpen(el.dataset.id, el.dataset.tab); },
  ftPreview: el => { closeAll(true); const t = ftBy(el.dataset.id); pvOpen({ name: t.name, fmt: t.fmt, data: ftClone(t.data), code: t.code, v: t.version, clients: t.clients }); },
  ftExport: el => { $$('.menu').forEach(m => m.remove()); ftExportT(ftBy(el.dataset.id)); },
  ftActivate: el => { $$('.menu').forEach(m => m.remove()); ftActivateT(ftBy(el.dataset.id)); },
  ftDeactivate: el => { $$('.menu').forEach(m => m.remove()); ftDeactivateT(ftBy(el.dataset.id)); },
  ftDelete: el => { $$('.menu').forEach(m => m.remove()); ftDeleteT(ftBy(el.dataset.id)); },
  ftDup: el => { closeAll(true); ftCreateDetails({ method: 'duplicate', src: el.dataset.id }); },
  ftVersions: el => { closeAll(true); ftVersionsDrawer(ftBy(el.dataset.id)); },
  ftAssignVT: el => {
    closeAll(true); const t = ftBy(el.dataset.id);
    modal('Assign verification type', `<div class="form-grid">${field('Verification type', ftVTSelect(t.vt, { id: 'avVt', attr: 'data-change="ftVtPick"' }), { req: true, full: true })}<div class="full" id="avSvc">${ftSvcPick(t.vt, t.services)}</div></div>`, { sub: `${esc(t.code)} · ${esc(t.name)}`, ok: 'Save assignment', onOk: () => {
      const vt = $('#avVt').value, svcs = $$('#avSvc input:checked').map(x => x.value);
      ftCommitMeta(t, () => { t.vt = vt; t.services = svcs; }, 'Verification type assigned', `${vt}${svcs.length ? ' · ' + svcs.join(', ') : ''}`);
    } });
  },
  ftVtPick: el => { const box = $('#avSvc') || $('#cSvc'); if (box) box.innerHTML = ftSvcPick(el.value, ftVT(el.value).codes); },
  ftCreate: () => ftCreatePicker(),
  ftImport: () => ftImportDlg(),
  ftLibrary: () => ftLibraryDlg(),
});
const ftSvcPick = (vt, sel = []) => { const codes = ftVT(vt).codes; return codes.length ? `<label class="lbl-t">Verification services (Verification Master)</label><div class="ft-chips">${codes.map(c => `<label class="ft-chk"><input type="checkbox" value="${c}" ${sel.includes(c) ? 'checked' : ''}> <span class="mono tiny">${c}</span> ${esc(catBy(c).name)}</label>`).join('')}</div>` : `<p class="faint small">${esc(vt)} is a template-only type — it is not a check in the Verification Master, so there is no service to link.</p>`; };
function ftCommitMeta(t, fn, act, detail) { fn(); t.modified = ftNow(); t.by = ftWho(); ftLog(t, act, detail); ftSave(); toast(`${esc(t.name)} · ${act.toLowerCase()}`); ftRerenderList(); }

/* ---------- lifecycle ---------- */
function ftValidateForActivation(t, data) {
  const d = data || t.data, issues = [];
  if (!t.name?.trim()) issues.push('Template name is missing');
  if (t.fmt === 'sheet') { if (!d.body.sheets.some(s => Object.keys(s.cells).length)) issues.push('The spreadsheet has no cells'); }
  else if (t.fmt === 'document') { if (!d.body.blocks.length) issues.push('The document has no content'); }
  else if (t.fmt === 'checklist') { if (!d.body.sections.some(s => s.items.length)) issues.push('The checklist has no items'); }
  else if (!ftFieldsOf(d, t.fmt).length) issues.push('The form has no data fields');
  const keys = ftFieldsOf(d, t.fmt).filter(f => f.key).map(f => f.key), dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  if (dup.length) issues.push(`Field keys must be unique: ${[...new Set(dup)].join(', ')}`);
  (d.rules || []).forEach(r => { const ids = new Set(ftFieldsOf(d, t.fmt).map(f => f.id).concat(d.body.sections ? d.body.sections.map(s => s.id) : [])); if (r.on && (r.conds.some(c => !ids.has(c.f)) || r.acts.some(a => !ids.has(a.t)))) issues.push(`Rule “${r.name}” points at a field that no longer exists`); });
  return issues;
}
function ftActivateT(t, then) {
  const latest = ftLatest(t);
  if (t.status === 'Active' && latest.state === 'Active') return toast(`${esc(t.name)} v${latest.v} is already active`, 'info');
  const issues = ftValidateForActivation(t, latest.data);
  if (issues.length) return modal('Fix these before activating', `<ul class="ft-issues">${issues.map(i => `<li>${ic('triangle-alert', 'sm')}${esc(i)}</li>`).join('')}</ul>`, { size: 'sm', foot: `<button class="btn" data-act="closeAll">Close</button><button class="btn primary" data-act="ftEdit" data-id="${t.id}">Open editor</button>` });
  const prev = ftLive(t);
  modal(`Activate v${latest.v}?`, `<p class="muted">${prev ? `v${prev.v} stops being offered to new cases. <b>${prev.cases || 0} existing case${prev.cases === 1 ? '' : 's'}</b> keep using v${prev.v} — historical verification records are not changed.` : 'This version becomes available to assignments and new cases.'}</p>`, { size: 'sm', ok: `Activate v${latest.v}`, onOk: () => {
    if (prev) prev.state = 'Superseded';
    latest.state = 'Active'; latest.at = ftNow(); t.status = 'Active'; t.version = latest.v; t.modified = ftNow(); t.by = ftWho();
    t.assign.forEach(a => { if (a.ver !== 'live' && !t.versions.some(v => v.v === a.ver)) a.ver = 'live'; });
    ftLog(t, 'Activated', `v${latest.v}${prev ? ` (supersedes v${prev.v})` : ''}`); ftSave(); toast(`${esc(t.name)} v${latest.v} is active`); ftRerenderList(); then && then();
  } });
}
function ftDeactivateT(t, then) {
  const uses = t.assign.filter(a => a.active).length;
  reasonDlg(`Deactivate ${esc(t.name)}?`, `New cases stop using this template${uses ? ` and its ${uses} active assignment${uses > 1 ? 's' : ''} pause` : ''}. Cases already using it keep their assigned version.`, 'Deactivate', reason => {
    t.status = 'Inactive'; const live = ftLive(t); if (live) live.state = 'Inactive'; t.modified = ftNow(); t.by = ftWho();
    ftLog(t, 'Deactivated', reason); ftSave(); toast(`${esc(t.name)} deactivated`, 'info'); ftRerenderList(); then && then();
  }, { label: 'Reason', ph: 'Recorded in the template audit log' });
}
function ftDeleteT(t) {
  const pinned = ftPinned(t), kids = ftStore().list.filter(x => x.parent === t.id);
  if (pinned > 0) return modal('This template can’t be deleted', `<div class="callout warn">${ic('lock')}<div><b>${pinned} verification case${pinned > 1 ? 's' : ''}</b> use versions of ${esc(t.name)}. Deleting it would break their audit trail.</div></div><p class="muted small u-mt-3">Deactivate it instead — new cases stop using it and existing cases are unaffected.</p>`, { size: 'sm', foot: `<button class="btn" data-act="closeAll">Cancel</button>${t.status !== 'Inactive' ? `<button class="btn primary" data-act="ftDeactivate" data-id="${t.id}">Deactivate instead</button>` : ''}` });
  modal(`Delete ${esc(t.name)}?`, `<p class="muted">This permanently removes <b>${esc(t.code)}</b>, its ${t.versions.length} version${t.versions.length > 1 ? 's' : ''} and ${t.assign.length} assignment${t.assign.length === 1 ? '' : 's'}. No case uses it.${kids.length ? ` ${kids.length} client-specific cop${kids.length > 1 ? 'ies keep' : 'y keeps'} working on its own.` : ''}</p>${field(`Type <b class="mono">${esc(t.code)}</b> to confirm`, `<input class="input mono" id="ftDelC" autocomplete="off" aria-label="Type the template code to confirm">`)}`, { size: 'sm', danger: true, ok: 'Delete template', onOk: () => {
    if ($('#ftDelC')?.value.trim().toUpperCase() !== t.code) { toast('The code didn’t match — nothing was deleted', 'warn'); return; }
    const s = ftStore(); s.list = s.list.filter(x => x.id !== t.id); kids.forEach(k => { k.parent = null; }); ftLog(t, 'Deleted', t.name); ftSave(); toast(`${esc(t.name)} deleted`, 'info'); ftRerenderList();
  } });
}
function ftExportT(t) {
  const payload = { schema: 'square.form-template', schemaVersion: 1, exported: ftNow(), template: { code: t.code, name: t.name, format: t.fmt, verificationType: t.vt, services: t.services, purpose: t.purpose, scope: t.scope, clients: t.clients, description: t.desc, version: t.version, data: t.data } };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `${t.code}_${ftSlug(t.name)}_v${t.version}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  ftLog(t, 'Exported', `v${t.version} as JSON`); ftSave(); toast(`${esc(t.code)} exported as JSON`);
}
function ftVersionsDrawer(t) {
  drawer(`Version history · ${esc(t.name)}`, ftVersionsHTML(t, false), { sub: `${esc(t.code)} · ${ftPinned(t)} case${ftPinned(t) === 1 ? '' : 's'} pinned to versions`, foot: `<button class="btn" data-act="closeAll">Close</button><button class="btn primary" data-act="ftEditTab" data-id="${t.id}" data-tab="versions">Open in editor</button>` });
}
function ftVersionsHTML(t, inEditor) {
  return `<ol class="ft-vers">${[...t.versions].reverse().map(v => `<li class="${v.state === 'Active' ? 'live' : ''}"><span class="ft-vdot"></span><div class="grow"><div class="row between"><b>v${v.v}</b>${tchip(v.state, FT_STATE_TONE[v.state])}</div><div class="small">${esc(v.note || '')}</div><div class="tiny faint">${ftDate(v.at)} · ${esc(v.by)}${v.cases ? ` · <b>${v.cases}</b> case${v.cases > 1 ? 's' : ''} pinned` : ''}</div><div class="row tight u-mt-6px">${btn('Preview', { c: 'xs', ic: 'eye', act: 'ftVerPreview', data: `data-id="${t.id}" data-v="${v.v}"` })}${inEditor && v !== ftLatest(t) ? btn('Restore as new draft', { c: 'xs', ic: 'rotate-ccw', act: 'fbRestoreVer', data: `data-v="${v.v}"` }) : ''}</div></div></li>`).join('')}</ol>`;
}
ACT.ftVerPreview = el => { const t = ftBy(el.dataset.id) || (FB.t && FB.t.id === el.dataset.id ? FB.t : null); const v = t.versions.find(x => x.v === el.dataset.v); pvOpen({ name: `${t.name}`, fmt: t.fmt, data: ftClone(v.data), code: t.code, v: v.v, clients: t.clients, note: `Historical version v${v.v} (${v.state}) — read-only preview` }); };

/* ---------- create flow ---------- */
function ftCreatePicker() {
  const card = (k, l, d, icon, act) => `<button class="ft-pick" data-act="${act}" data-v="${k}"><span class="ft-pick-ic f-${k}">${ic(icon)}</span><span class="grow"><b>${l}</b><small>${d}</small></span>${ic('chevron-right', 'sm')}</button>`;
  modal('Create template', `<div class="ft-pick-grid">${Object.entries(FT_FMT).map(([k, f]) => card(k, f.l, f.d, f.ic, 'ftPickFmt')).join('')}</div>
  <div class="ft-pick-sep"><span>Or start from</span></div>
  <div class="ft-pick-grid two">${card('import', 'Import Template', 'Excel (.xlsx), CSV or exported JSON template files.', 'upload', 'ftPickMethod')}${card('duplicate', 'Duplicate Template', 'Copy an existing template’s configuration into a new draft.', 'copy', 'ftPickMethod')}</div>`, { size: 'lg', sub: 'Choose a format. Import and Duplicate create a new template in one of these formats.', foot: false });
}
ACT.ftPickFmt = el => ftCreateDetails({ fmt: el.dataset.v });
ACT.ftPickMethod = el => el.dataset.v === 'import' ? ftImportDlg() : ftCreateDetails({ method: 'duplicate' });
function ftCreateDetails(o = {}) {
  const src = o.src ? ftBy(o.src) : null, fmt = src ? src.fmt : o.fmt || (o.imported ? o.imported.fmt : 'standard');
  const isDup = o.method === 'duplicate', imp = o.imported;
  const libs = ckTplSort(FT_LIB.map((L, i) => ({ ...L, i }))).filter(L => L.fmt === fmt);
  const base = src || (imp ? { name: imp.name, vt: imp.vt, purpose: imp.purpose, desc: imp.desc, scope: 'Global', clients: [] } : null);
  const vt0 = base?.vt || o.vt || 'Employment';
  const nextCode = `${FT_FMT[fmt].pre}-${String((ftStore().seq[FT_FMT[fmt].pre] || 0) + 1).padStart(4, '0')}`;
  const srcSel = isDup ? field('Template to duplicate', `<select class="select" id="cSrc" data-change="ftDupSrc" data-required><option value="">Choose a template…</option>${ckTplSort(ftStore().list).map(t => `<option value="${t.id}" ${src && src.id === t.id ? 'selected' : ''}>${esc(t.code)} · ${esc(t.name)} (v${t.version})</option>`).join('')}</select>`, { req: true, full: true, hint: 'Its fields, rules, mappings and layout are copied. The original is not changed.' }) : '';
  const startSel = !isDup && !imp ? field('Start from', `<select class="select" id="cStart"><option value="">Blank ${FT_FMT[fmt].short.toLowerCase()} template</option>${libs.length ? `<optgroup label="Predefined library">${libs.map(L => `<option value="${L.i}">${esc(L.name)} (${esc(L.vt)})</option>`).join('')}</optgroup>` : ''}</select>`, { full: true, hint: 'Library templates are editable starting points and contain dummy sample data only.' }) : '';
  modal(isDup ? 'Duplicate template' : imp ? 'Import template' : `New ${FT_FMT[fmt].l.toLowerCase()}`, `<div class="form-grid">
    ${srcSel}${startSel}
    ${field('Template code', `<input class="input mono" value="${src ? 'Assigned on save' : nextCode}" readonly aria-label="Template code (auto-generated)">`, { hint: 'Auto-generated' })}
    ${field('Template format', `<input class="input" value="${FT_FMT[fmt].l}" readonly id="cFmt" data-v="${fmt}">`)}
    <div class="full">${field('Template name', inp({ id: 'cName', req: true, v: src ? `Copy of ${src.name}` : base?.name || '', ph: 'e.g. Employment Verification Form' }), { req: true })}</div>
    ${field('Verification type', ftVTSelect(vt0, { id: 'cVt', attr: 'data-change="ftVtPick"' }), { req: true })}
    ${field('Form purpose', sel(FT_PURPOSE, { id: 'cPurpose', v: base?.purpose || (fmt === 'checklist' ? 'Checklist' : fmt === 'document' ? 'Report' : 'Verification') }))}
    <div class="full" id="cSvc">${ftSvcPick(vt0, base?.services || ftVT(vt0).codes)}</div>
    ${field('Template scope', `<div class="seg" data-seg="cScope">${['Global', 'Client-specific'].map(v => `<button type="button" class="${(base?.scope === 'Client' ? 'Client-specific' : 'Global') === v ? 'on' : ''}" data-act="seg" data-v="${v}">${v}</button>`).join('')}</div>`, { hint: 'Global templates are reusable across clients' })}
    ${field('Applicable clients', `<div class="ft-chips sm" id="cClients">${CLIENTS.filter(c => c.status !== 'Prospect').map(c => `<label class="ft-chk"><input type="checkbox" value="${c.code}" ${(base?.clients || []).includes(c.code) ? 'checked' : ''}> ${esc(c.code)}</label>`).join('')}</div>`, { hint: 'Required when client-specific' })}
    <div class="full">${field('Description', ta({ id: 'cDesc', v: base?.desc || '', ph: 'Optional — what this template is for' }))}</div>
    ${field('Version', '<input class="input" value="V1.0" readonly aria-label="Version">', { hint: 'Auto-generated' })}${field('Status', '<input class="input" value="Draft" readonly aria-label="Status">', { hint: 'Activate it from the editor when ready' })}
  </div>`, { size: 'lg', sub: isDup ? 'The copy starts as a new V1.0 draft with its own code.' : imp ? `Detected: ${esc(imp.what)}` : FT_FMT[fmt].d, ok: isDup ? 'Duplicate & open editor' : 'Create & open editor', onOk: () => {
    const scope = (S.tab['seg-cScope'] || ($('[data-seg="cScope"] button.on')?.dataset.v)) === 'Client-specific' ? 'Client' : 'Global';
    const clients = $$('#cClients input:checked').map(x => x.value);
    const srcT = isDup ? ftBy($('#cSrc').value) : null;
    if (isDup && !srcT) { toast('Choose the template to duplicate', 'warn'); return; }
    if (scope === 'Client' && !clients.length) { toast('Pick at least one client for a client-specific template', 'warn'); setTimeout(() => ftCreateDetails(o), 50); return; }
    const meta = { name: $('#cName').value.trim(), fmt: srcT ? srcT.fmt : fmt, vt: $('#cVt').value, services: $$('#cSvc input:checked').map(x => x.value), purpose: $('#cPurpose').value, scope, clients: scope === 'Client' ? clients : [], desc: $('#cDesc').value.trim(), parent: srcT && scope === 'Client' && srcT.scope === 'Global' ? srcT.id : null };
    const li = $('#cStart')?.value;
    const data = srcT ? ftClone(srcT.data) : imp ? ftData(meta.fmt, () => ({ body: imp.body, rules: imp.rules })) : ftData(meta.fmt, li !== '' && li != null ? FT_LIB[+li].mk : null);
    const t = ftMake(meta, data, { note: srcT ? `Duplicated from ${srcT.code} v${srcT.version}` : imp ? `Imported from ${imp.file}` : li ? `Started from library: ${FT_LIB[+li].name}` : 'Initial version' });
    ftLog(t, srcT ? 'Duplicated' : imp ? 'Imported' : 'Created', srcT ? `from ${srcT.code}` : imp ? imp.file : meta.name); ftSave();
    S.tab['seg-cScope'] = null;
    toast(`${esc(t.code)} created as a draft`); ftRerenderList(); fbOpen(t.id);
  } });
  S.tab['seg-cScope'] = base?.scope === 'Client' ? 'Client-specific' : 'Global';
}
ACT.ftDupSrc = el => { const t = ftBy(el.value); if (!t) return; ftCreateDetails({ method: 'duplicate', src: t.id }); };
function ftLibraryDlg() {
  const s = ftStore();
  modal('Background verification template library', `<p class="muted small u-mb-3">Predefined, editable starting points. Using one creates a new draft — the library entry is never changed. All sample values are dummy data.</p>
  <div class="tbl-wrap"><table class="t stack-sm"><thead><tr><th>Verification type</th><th>Template</th><th>Recommended format</th><th>Master link</th><th></th></tr></thead><tbody>${ckTplSort(FT_LIB.map((L, i) => ({ ...L, i }))).map(L => `<tr><td data-l="Type" class="small">${esc(L.vt)}</td><td data-l="Template"><b class="small">${esc(L.name)}</b></td><td data-l="Format"><span class="ft-fmt">${ic(FT_FMT[L.fmt].ic, 'sm')}${FT_FMT[L.fmt].short}</span></td><td data-l="Master" class="small">${ftVT(L.vt).master ? ftVT(L.vt).codes.map(c => `<span class="tag mono">${c}</span>`).join(' ') : '<span class="faint">Template-only</span>'}</td><td class="num">${btn('Use', { c: 'xs', act: 'ftUseLib', data: `data-i="${L.i}"` })}</td></tr>`).join('')}</tbody></table></div>`, { size: 'xl', foot: `<span class="faint small grow">${FT_LIB.length} templates · ${s.list.filter(t => t.lib).length} already in your list</span><button class="btn" data-act="closeAll">Close</button>` });
}
ACT.ftUseLib = el => { const L = FT_LIB[+el.dataset.i]; closeAll(true); setTimeout(() => { ftCreateDetails({ fmt: L.fmt, vt: L.vt }); const s = $('#cStart'); if (s) s.value = el.dataset.i; const n = $('#cName'); if (n && !n.value) n.value = L.name; }, 30); };

/* ---------- import: JSON (exported), CSV, XLSX ---------- */
ACT.ftSample = () => sqSample('Sample - form template', { sheet: 'Employment form', cols: [['Company name', 24], ['Employee code', 18], ['Designation', 22], ['Date of joining', 18], ['Date of leaving', 18], ['HR email', 28], ['HR phone', 18]], rows: [['Example Ltd', 'EMP1001', 'Executive', '2022-04-01', '2025-03-31', 'hr@example.com', '9876543210']], help: [['First row', 'The name of each field of the form, one per column.'], ['Second row', 'An example, so that Square recognises dates, numbers, emails and phone numbers. It is not kept in a standard form.'], ['Real data', 'Do not put real candidate data into the file.']] });
function ftImportDlg() {
  modal('Import template', `<label class="ft-drop" for="ftFile" id="ftDrop">${ic('upload', 'lg')}<b>Choose a file or drop it here</b><span class="small faint">.xlsx · .csv · .json (exported from Square) · up to 5 MB</span><input type="file" id="ftFile" accept=".xlsx,.csv,.json,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>
  <div class="field u-mt-3"><label>Import spreadsheets as</label><div class="seg" data-seg="ftImpAs"><button class="on" data-act="seg" data-v="sheet">Spreadsheet form</button><button data-act="seg" data-v="standard">Standard form (one field per column)</button></div></div>
  <p class="tiny faint u-mt-3">Files are read in this browser and checked before anything is created. Only structure is imported — remove real candidate data from files before importing.</p><div id="ftImpMsg" role="status"></div>`, { size: 'lg', foot: `${sqSampleBtn('ftSample', '')}<span style="flex:1"></span><button class="btn" data-act="closeAll">Cancel</button>` });
  S.tab['seg-ftImpAs'] = 'sheet';
  const f = $('#ftFile'), drop = $('#ftDrop');
  f.addEventListener('change', () => f.files[0] && ftReadImport(f.files[0]));
  ['dragover', 'dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { const file = e.dataTransfer.files[0]; if (file) ftReadImport(file); });
}
async function ftReadImport(file) {
  const msg = $('#ftImpMsg'), say = (t, tone = 'bad') => { if (msg) msg.innerHTML = `<div class="callout ${tone === 'bad' ? 'bad' : ''} u-mt-3">${ic(tone === 'bad' ? 'circle-x' : 'info')}<div>${t}</div></div>`; };
  if (file.size > 5 * 1024 * 1024) return say('That file is larger than 5 MB. Split it or remove unused sheets, then try again.');
  const ext = (file.name.split('.').pop() || '').toLowerCase(), as = S.tab['seg-ftImpAs'] || 'sheet';
  try {
    if (ext === 'json') {
      const j = JSON.parse(await file.text()); const t = j && j.template;
      if (!j || j.schema !== 'square.form-template' || !t || !FT_FMT[t.format] || !t.data || !t.data.body) return say('This JSON isn’t a Square template export. Export a template from Form Templates and import that file.');
      closeAll(true); return ftCreateDetails({ imported: { fmt: t.format, name: `${t.name} (imported)`, vt: t.verificationType, purpose: t.purpose, desc: t.description, body: t.data.body, rules: t.data.rules || [], file: file.name, what: `Square template ${t.code} v${t.version} · ${FT_FMT[t.format].l}` } });
    }
    let sheets;
    if (ext === 'csv') sheets = [{ name: file.name.replace(/\.csv$/i, '').slice(0, 30) || 'Sheet1', rows: ftCSV(await file.text()) }];
    else if (ext === 'xlsx') sheets = await ftXLSX(await file.arrayBuffer());
    else return say('Unsupported file type. Use .xlsx, .csv or a Square .json export.');
    sheets = sheets.filter(s => s.rows.some(r => r.some(v => String(v).trim())));
    if (!sheets.length) return say('The file has no data rows.');
    const base = file.name.replace(/\.[^.]+$/, '');
    if (as === 'standard') {
      const hdr = sheets[0].rows[0].map(String).filter(h => h.trim());
      const sample = sheets[0].rows[1] || [];
      const fields = hdr.map((h, i) => { const v = String(sample[i] ?? ''); const type = /date|dob|from|to\b/i.test(h) || /^\d{4}-\d{2}-\d{2}$/.test(v) ? 'date' : /email/i.test(h) ? 'email' : /phone|mobile/i.test(h) ? 'phone' : /^\d+(\.\d+)?$/.test(v) ? 'number' : 'text'; return fx(type, h.trim(), { w: 'half' }); });
      closeAll(true); return ftCreateDetails({ imported: { fmt: 'standard', name: base, vt: 'Employment', body: { sections: [ftSec(sheets[0].name, fields)] }, file: file.name, what: `${fields.length} fields from the header row of “${sheets[0].name}”` } });
    }
    const model = sheets.slice(0, 10).map(s => {
      const nr = Math.min(500, Math.max(s.rows.length + 5, 20)), nc = Math.min(60, Math.max(...s.rows.map(r => r.length), 6) + 1), sh = ssNew(s.name.slice(0, 40), nr, nc);
      s.rows.slice(0, 500).forEach((row, r) => row.slice(0, 60).forEach((v, c) => { const val = String(v ?? ''); if (val === '') return; sh.cells[ssA(r, c)] = r === 0 ? { v: val, t: 'label', b: true, bg: 'blue', prot: true } : { v: val, t: val.startsWith('=') ? 'calc' : /^-?\d+(\.\d+)?$/.test(val) ? 'number' : /^\d{4}-\d{2}-\d{2}$/.test(val) ? 'date' : 'text' }; }));
      sh.fr = 1; return sh;
    });
    closeAll(true); ftCreateDetails({ imported: { fmt: 'sheet', name: base, vt: 'Employment', body: { sheets: model }, file: file.name, what: `${model.length} sheet${model.length > 1 ? 's' : ''}, ${model.reduce((a, s) => a + Object.keys(s.cells).length, 0)} cells` } });
  } catch (e) { console.error(e); say(`We couldn’t read ${esc(file.name)}. If it is an Excel file, re-save it as .xlsx (not .xls) or export it as CSV.`); }
}
function ftCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
    if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
/* minimal .xlsx reader: zip central directory + DecompressionStream; values only (formulas kept when present) */
async function ftXLSX(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); const files = {};
  const dec = new TextDecoder();
  for (let k = 0; k < n; k++) { const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true); const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); files[name] = { method, csize, off }; p += 46 + nl + el + cl; }
  const read = async name => { const f = files[name]; if (!f) return null; const ln = dv.getUint16(f.off + 26, true), le = dv.getUint16(f.off + 28, true), start = f.off + 30 + ln + le, data = u8.subarray(start, start + f.csize); if (f.method === 0) return dec.decode(data); if (!('DecompressionStream' in window)) throw new Error('no inflate'); const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return await new Response(ds).text(); };
  const P = new DOMParser(), xml = s => P.parseFromString(s, 'application/xml');
  const ssx = await read('xl/sharedStrings.xml'), shared = ssx ? [...xml(ssx).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  const wb = xml(await read('xl/workbook.xml')), rels = xml(await read('xl/_rels/workbook.xml.rels'));
  const relMap = {}; [...rels.getElementsByTagName('Relationship')].forEach(r => { relMap[r.getAttribute('Id')] = r.getAttribute('Target'); });
  const out = [];
  for (const s of [...wb.getElementsByTagName('sheet')].slice(0, 10)) {
    const rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    let target = relMap[rid] || ''; target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
    const sx = await read(target); if (!sx) continue;
    const rows = [];
    [...xml(sx).getElementsByTagName('c')].forEach(c => {
      const p = ssP(c.getAttribute('r') || ''); if (!p) return;
      const t = c.getAttribute('t'), f = c.getElementsByTagName('f')[0], v = c.getElementsByTagName('v')[0];
      let val = f && f.textContent ? '=' + f.textContent : t === 's' ? shared[+(v?.textContent || 0)] ?? '' : t === 'inlineStr' ? [...c.getElementsByTagName('t')].map(x => x.textContent).join('') : t === 'b' ? (v?.textContent === '1' ? 'TRUE' : 'FALSE') : v?.textContent ?? '';
      (rows[p.r] = rows[p.r] || [])[p.c] = val;
    });
    out.push({ name: s.getAttribute('name') || 'Sheet', rows: [...rows].map(r => r ? [...r].map(x => x ?? '') : []) });
  }
  return out;
}

/* ---------- route registration ---------- */
(() => {
  try { const v = SQ_STORE.getItem('sq.ft.view'); if (v === 'grid' || v === 'list') FTV.view = v; } catch (e) { }
})();
