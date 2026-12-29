/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Data Entry → Verification Checks (route #checkforms).
   - Client → Batch → Candidate pickers. The checks listed are exactly the client's checks from
     User Management → Client Master → Assigned checks (CLIENT_CHECKS), for every candidate of that client.
   - "Add candidate" opens Data Entry → Candidate Creation with the client already chosen.
   - The "Checks assigned to <client>" card is gone (checks are assigned to clients in Client Master).
   - No template / file names (…blade.php) are shown anywhere.
   - Every check form has a Documents section: upload an image or PDF, the app reads it (OCR, in the browser),
     shows what it found, and fills the form fields you accept. Files are stored on the server (documents table). */

VIEWS.checkforms = () => {
  const list = CLIENTS.filter(x => x.status !== 'Prospect');
  const code = S.cfClient && clientBy(S.cfClient) ? S.cfClient : (list.find(x => x.code === 'ZTX') || list[0]).code, cl = clientBy(code);
  S.cfClient = code;
  /* client → batch → candidate: the batch list and the candidates follow the selected client */
  const ofClient = CANDS.filter(c => c.client === code);
  const batches = [...new Set(ofClient.map(c => c.batchId).filter(Boolean))].sort().reverse();
  if (S.cfBatch && S.cfBatch !== '-' && !batches.includes(S.cfBatch)) S.cfBatch = '';
  const cands = ofClient.filter(c => !S.cfBatch ? true : S.cfBatch === '-' ? !c.batchId : c.batchId === S.cfBatch);
  if (!cands.find(c => c.id === S.cand)) { S.cand = cands[0] ? cands[0].id : null; S.tab.cform = null; }
  const c = CANDS.find(x => x.id === S.cand), n = cfKeys({ client: code }).length;
  const canAdd = typeof ncCanCreate === 'function' && ncCanCreate();
  const add = canAdd ? btn('Add candidate', { c: 'primary', ic: 'user-plus', act: 'deNewCandidate' }) : '';
  const batchSel = sel([['', `All batches (${ofClient.length})`], ...batches.map(b => [b, `${b} (${ofClient.filter(x => x.batchId === b).length})`]), ['-', `Not batched (${ofClient.filter(x => !x.batchId).length})`]], { v: S.cfBatch || '', attr: 'data-change="cfBatch" aria-label="Batch"' });
  /* Client, Batch and Candidate are shown as text; "Change" opens the same pickers as before */
  const pick = S.cfPick || !c;
  const pickers = `<div class="form-grid c3">${field('Client', sel(list.map(x => [x.code, x.name]), { v: code, attr: 'data-change="cfClient"' }))}${field('Batch', batchSel)}${field('Candidate', cands.length ? sel(cands.map(x => [x.id, `${x.name} · ${x.id}`]), { v: S.cand, attr: 'data-change="cfCand"' }) : inp({ v: 'No candidates here', ro: true }))}</div>`;
  const text = c ? `<dl class="cf-ctx"><div><dt>Client</dt><dd>${esc(cl.name)}</dd></div><div><dt>Batch</dt><dd>${esc(c.batchId || 'Not batched')}</dd></div><div><dt>Candidate</dt><dd>${esc(c.name)} <span class="faint mono small">${c.id}</span></dd></div></dl>` : '';
  const tools = c ? `<span class="row tight">${ACT.apOpenRec ? btn('Status & files', { c: 'sm', ic: 'paperclip', act: 'apOpenRec', data: `data-id="${c.id}"` }) : ''}<button type="button" class="btn sm ${pick ? 'primary' : ''}" data-act="cfPickT" aria-expanded="${pick}">${ic(pick ? 'check' : 'pencil', 'sm')}${pick ? 'Done' : 'Change'}</button></span>` : '';
  return `${head('Data Entry', 'Pick a client, batch and candidate, then fill each check’s form. Upload a document to fill the form from it.', add)}
  <div class="card u-mb-gap"><div class="card-b"><div class="row between" style="gap:12px;flex-wrap:wrap;align-items:center">${text}${tools}</div>${pick ? `<div class="${c ? 'u-mt-14px' : ''}">${pickers}</div>` : ''}</div></div>
  ${c ? checkFormsPanel(c) : card('', empty('No candidates', `${esc(cl.name)} has no candidates${S.cfBatch ? ' in this batch' : ''} yet.${canAdd ? ' Create one in Candidate Creation.' : ''}`, 'users', add))}`;
};
ACT.cfPickT = () => { S.cfPick = !S.cfPick; rerender(); };
ACT.cfBatch = el => { S.cfBatch = el.value; S.cand = null; S.tab.cform = null; rerender(); };
ACT.cfClient = el => { S.cfClient = el.value; S.cfBatch = ''; S.cand = null; S.tab.cform = null; rerender(); };
/* Data Entry → Candidate Creation, with the client chosen here already filled in */
ACT.deNewCandidate = () => { const cu = cstByCode(S.cfClient); ACT.newCand({ dataset: { cust: cu && cu.status === 'Active' ? cu.id : '' } }); };

checkFormsPanel = function (c) {
  const cl = clientBy(c.client), keys = cfKeys(c);
  if (!keys.length) return card('', empty('No checks assigned', `${esc(cl.name)} has no checks assigned yet. Assign them in User Management → Client Master → Assigned checks.`, 'list-checks', ['superadmin', 'manager'].includes(S.role) ? btn('Open Client Master', { c: 'primary', act: 'deOpenChecks' }) : ''));
  const done = k => !!FORM_DATA[c.id + ':' + k];
  /* sequential: a check opens only when every check before it is completed (its form saved) */
  const firstOpen = keys.findIndex(k => !done(k)), locked = k => firstOpen >= 0 && keys.indexOf(k) > firstOpen;
  let cur = S.tab.cform && keys.includes(S.tab.cform) ? S.tab.cform : (firstOpen >= 0 ? keys[firstOpen] : keys[0]);
  if (locked(cur)) cur = keys[firstOpen];
  S.tab.cform = cur;
  const li = (k, n) => { const [, l, i] = bvsCheck(k), on = k === cur, lk = locked(k);
    return `<div class="li cf-li ${lk ? 'cf-lock' : ''}" data-act="cformSel" data-k="${k}" role="button" tabindex="0" aria-disabled="${lk}" ${lk ? `title="Complete ${esc(bvsCheck(keys[firstOpen])[1])} first"` : ''} style="cursor:${lk ? 'not-allowed' : 'pointer'};${on ? 'background:var(--accent-soft)' : ''}"><span class="cf-n">${n + 1}</span><span class="li-ic ${on ? 'accent' : ''}">${ic(lk ? 'lock' : i, 'sm')}</span><div class="grow"><b class="small">${esc(l)}</b><div class="faint tiny">${esc(deCatOf(k))}</div></div>${done(k) ? tchip('Completed', 'ok') : lk ? tchip('Locked', '') : tchip(on ? 'In progress' : 'Pending', 'warn')}</div>`; };
  const left = card(`Checks for ${esc(cl.name)}`, `<div class="list">${keys.map(li).join('')}</div>`, { raw: true, sub: `${keys.filter(done).length} of ${keys.length} completed · complete them in order` });
  const F = CHECK_FORMS[cur], saved = FORM_DATA[c.id + ':' + cur], label = bvsCheck(cur)[1];
  const basic = `<dl class="cf-ctx cf-ctx-sm"><div><dt>Client</dt><dd>${esc(cl.name)}</dd></div><div><dt>Batch</dt><dd>${esc(c.batchId || 'Not batched')}</dd></div><div><dt>Candidate</dt><dd>${esc(c.name)}</dd></div></dl>`;
  const secs = F.sections.length ? F.sections.map(s => `<div class="fieldset u-mt-14px"><legend>${esc(s.t || label)}</legend><div class="form-grid">${s.f.map(f => formField(c, f, saved)).join('')}</div></div>`).join('')
    : `<div class="callout u-mt-14px">${ic('info')}<div>This check has only the basic information. Save to mark it complete.</div></div>`;
  const docs = `<div class="fieldset de-docs"><legend>Documents</legend>
    <label class="de-drop" data-dedrop="1"><input type="file" id="deFile" accept="image/*,application/pdf" data-change="deUpload" hidden>
      ${ic('scan-text')}<div><b>Upload a document to fill this form</b><span class="faint small">Drop a file here or click to choose · image or PDF, up to 10 MB · ${esc(deDocHint(cur))}</span></div></label>
    <div id="deDocs" class="de-list"><div class="faint small">Loading documents…</div></div></div>`;
  AFTER.push(() => deLoadDocs(c.id, cur));
  const right = card(esc(label), `<div id="cformBody">${docs}<div class="u-mt-14px">${basic}</div>${secs}</div>`, { sub: 'Data entry form', act: saved ? tchip('Saved', 'ok') : '', foot: `<div class="row between" style="width:100%"><span class="faint tiny">Fields filled from a document are outlined until you save.</span><div class="row tight">${btn('Clear', { c: 'ghost', act: 'cformClear' })}${btn('Save & continue', { c: 'primary', ic: 'check', act: 'cformSave' })}</div></div>` });
  return `<div class="grid g-side">${left}<div>${right}</div></div>`;
};

/* a locked check can't be opened, saved or skipped to */
{
  const sel_ = ACT.cformSel, save_ = ACT.cformSave;
  const lockedNow = k => { const c = CANDS.find(x => x.id === S.cand); if (!c) return null; const keys = cfKeys(c), i = keys.findIndex(x => !FORM_DATA[c.id + ':' + x]); return i >= 0 && keys.indexOf(k) > i ? keys[i] : null; };
  ACT.cformSel = el => { const first = S.route === 'checkforms' && lockedNow(el.dataset.k); if (first) { toast(`Complete ${esc(bvsCheck(first)[1])} first — checks open one after another`, 'warn'); return; } sel_(el); };
  ACT.cformSave = el => { const first = S.route === 'checkforms' && lockedNow(S.tab.cform); if (first) { toast(`Complete ${esc(bvsCheck(first)[1])} first`, 'warn'); return; } return save_(el); };
  document.addEventListener('keydown', e => { const li = e.target.closest && e.target.closest('.cf-li'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACT.cformSel(li); } });
}
ACT.deOpenChecks = () => { S.tab.um = 'clients'; S.tab.cm = 'checks'; go('users'); };

/* check category shown under each form name (instead of the template file) */
const deCatOf = k => { const code = BVS_CODE[k], ct = code && catBy(code); return ct ? ct.cat : ({ identity: 'Identity', education: 'Education' }[k] || 'Verification'); };
const deDocHint = k => ({
  identity: 'PAN, Aadhaar, passport, driving licence, voter ID or ration card', education: 'marksheet, degree or provisional certificate',
  employment: 'offer, relieving or experience letter, payslip', residence: 'utility bill, rent agreement or address proof',
  criminal: 'address proof', civil: 'address proof or ID', uan: 'UAN card or EPF passbook', cibil: 'PAN or Aadhaar', global: 'PAN or Aadhaar',
  medical_license: 'medical council registration certificate', gst: 'GST certificate', directorship: 'DIN / MCA record', '26as': 'Form 26AS',
}[k] || 'supporting document');

/* ---------- documents list ---------- */
const DE = { docs: [], busy: false };
const deSize = b => b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
async function deLoadDocs(cand, check) {
  const box = $('#deDocs'); if (!box) return;
  try { DE.docs = (await SQ_BRIDGE.api(`/documents?cand=${encodeURIComponent(cand)}&check=${encodeURIComponent(check)}`)).rows; }
  catch (e) { box.innerHTML = `<div class="small" style="color:var(--bad)">${esc(e.message)}</div>`; return; }
  deRenderDocs();
}
function deRenderDocs() {
  const box = $('#deDocs'); if (!box) return;
  box.innerHTML = DE.docs.length ? DE.docs.map(d => `<div class="de-doc" data-id="${d.id}">
    <span class="li-ic">${ic(d.type === 'application/pdf' ? 'file-text' : 'image', 'sm')}</span>
    <div class="grow"><b class="small">${esc(d.name)}</b><div class="faint tiny">${deSize(d.size)} · ${esc(fmtD(new Date(String(d.uploadedAt).replace(' ', 'T') + 'Z')))}${d.ocrDone ? ` · read${d.ocrConf != null ? `, ${Math.round(d.ocrConf)}% sure` : ''}${d.ocrFields ? ` · ${Object.keys(d.ocrFields).length} fields filled` : ''}` : ''}</div></div>
    <div class="row tight">${btn('View', { c: 'xs', ic: 'eye', act: 'deView', data: `data-id="${d.id}"` })}${btn(d.ocrDone ? 'Read again' : 'Read & fill', { c: 'xs', ic: 'scan-text', act: 'deRead', data: `data-id="${d.id}"` })}<button class="btn xs ghost icon" data-act="deDel" data-id="${d.id}" title="Remove" aria-label="Remove ${esc(d.name)}">${ic('trash-2', 'sm')}</button></div>
  </div>`).join('') : '<div class="faint small">No documents yet.</div>';
}
const deFileData = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Could not read the file')); r.readAsDataURL(f); });

async function deUploadFile(f) {
  if (!f) return;
  if (!/^(image\/|application\/pdf)/.test(f.type)) { toast('Upload an image or a PDF', 'warn'); return; }
  if (f.size > 10 * 1048576) { toast('Files can be up to 10 MB', 'warn'); return; }
  const c = CANDS.find(x => x.id === S.cand), k = S.tab.cform;
  deProgress(`Uploading ${esc(f.name)}…`, 0.05);
  try {
    const { doc } = await SQ_BRIDGE.api('/documents', { method: 'POST', body: { cand: c.id, check: k, name: f.name, type: f.type, data: await deFileData(f) } });
    DE.docs.unshift(doc); deRenderDocs();
    await deReadAndPreview(doc, f);
  } catch (e) { deProgress(); toast(esc(e.message), 'bad'); }
}
ACT.deUpload = el => { const f = el.files && el.files[0]; el.value = ''; deUploadFile(f); };
document.addEventListener('dragover', e => { const z = e.target.closest && e.target.closest('[data-dedrop]'); if (z) { e.preventDefault(); z.classList.add('over'); } });
document.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('[data-dedrop]'); if (z) z.classList.remove('over'); });
document.addEventListener('drop', e => { const z = e.target.closest && e.target.closest('[data-dedrop]'); if (!z) return; e.preventDefault(); z.classList.remove('over'); deUploadFile(e.dataTransfer.files[0]); });

ACT.deView = el => window.open(SQ_BRIDGE.apiUrl(`/documents/${el.dataset.id}/file`), '_blank', 'noopener');
ACT.deDel = el => {
  const d = DE.docs.find(x => String(x.id) === el.dataset.id); if (!d) return;
  modal('Remove document', `<p>Remove <b>${esc(d.name)}</b>? Fields already filled from it stay in the form.</p>`, { ok: 'Remove', danger: true, onOk: async () => {
    try { await SQ_BRIDGE.api(`/documents/${d.id}`, { method: 'DELETE' }); DE.docs = DE.docs.filter(x => x !== d); deRenderDocs(); toast('Document removed'); } catch (e) { toast(esc(e.message), 'bad'); }
  } });
};
ACT.deRead = async el => {
  const d = DE.docs.find(x => String(x.id) === el.dataset.id); if (!d) return;
  try {
    deProgress(`Opening ${esc(d.name)}…`, 0.02);
    const blob = await fetch(SQ_BRIDGE.apiUrl(`/documents/${d.id}/file`), { credentials: 'include' }).then(r => { if (!r.ok) throw new Error('Could not open the document'); return r.blob(); });
    await deReadAndPreview(d, new File([blob], d.name, { type: d.type }));
  } catch (e) { deProgress(); toast(esc(e.message), 'bad'); }
};

/* ---------- progress strip ---------- */
function deProgress(label, p) {
  let bx = $('#deProg');
  if (!label) { if (bx) bx.remove(); return; }
  if (!bx) { const host = $('.de-docs'); if (!host) return; host.insertAdjacentHTML('beforeend', '<div id="deProg" class="de-prog" role="status" aria-live="polite"><span></span><div class="bar"><i></i></div></div>'); bx = $('#deProg'); }
  $('span', bx).innerHTML = label; $('i', bx).style.width = `${Math.round(Math.min(1, Math.max(0.03, p || 0)) * 100)}%`;
}
const DE_STEP = { 'loading tesseract core': 'Loading the reader', 'initializing tesseract': 'Starting the reader', 'loading language traineddata': 'Loading the English model', 'initializing api': 'Starting the reader', 'recognizing text': 'Reading text' };

async function deReadAndPreview(doc, file) {
  if (DE.busy) { toast('Already reading a document — wait a moment', 'warn'); return; }
  DE.busy = true;
  try {
    deProgress(`Reading ${esc(doc.name)}…`, 0.08);
    const r = await SQ_BRIDGE.ocr(file, (s, p) => deProgress(`${esc(DE_STEP[s] || s)} · ${esc(doc.name)}`, s === 'recognizing text' ? 0.3 + p * 0.7 : 0.1 + p * 0.2));
    deProgress();
    const F = CHECK_FORMS[S.tab.cform];
    const found = deExtract(r.text, F, S.tab.cform);
    doc.ocrDone = true; doc.ocrConf = r.confidence;
    SQ_BRIDGE.api(`/documents/${doc.id}/ocr`, { method: 'PUT', body: { text: r.text, conf: r.confidence } }).catch(() => {});
    deRenderDocs();
    dePreview(doc, r, found);
  } catch (e) {
    deProgress(); console.error(e);
    toast(`Could not read ${esc(doc.name)}: ${esc(e.message || 'unknown error')}`, 'bad');
  } finally { DE.busy = false; }
}

/* ---------- extraction: label lines first, then document-number patterns ---------- */
const DE_MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec';
const DE_RX = {
  pan: /\b([A-Z]{5}[0-9]{4}[A-Z])\b/, aadhaar: /\b(\d{4}\s\d{4}\s\d{4}|\d{12})\b/, passport: /\b([A-PR-WY][0-9]{7})\b/,
  voter: /\b([A-Z]{3}[0-9]{7})\b/, dl: /\b([A-Z]{2}[-\s]?\d{2}[-\s]?(?:19|20)\d{2}[-\s]?\d{7})\b/, uan: /\b(1\d{11})\b/,
  pincode: /\b([1-9]\d{2}\s?\d{3})\b/, email: /\b([\w.+-]+@[\w-]+\.[\w.]{2,})\b/, mobile: /(?:\+91[\s-]?)?\b([6-9]\d{4}\s?\d{5})\b/,
  date: new RegExp(`\\b(\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.](?:19|20)?\\d{2}|\\d{1,2}(?:st|nd|rd|th)?[\\s-]+(?:${DE_MON})[a-z]*\\.?[\\s,-]+(?:19|20)\\d{2}|(?:${DE_MON})[a-z]*\\.?\\s+\\d{1,2},?\\s+(?:19|20)\\d{2}|(?:19|20)\\d{2}-\\d{2}-\\d{2})\\b`, 'i'),
  year: /\b((?:19[5-9]|20[0-4])\d)\b/, amount: /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i, gstin: /\b(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])\b/, din: /\b(\d{8})\b/,
};
/* field name → label words on documents (+ the pattern that must match, if any) */
const DE_FIELDS = [
  [/^(name|employee_name|student_name|applicant_name|candidate_name)$/, ['name', 'name of the candidate', 'name of the student', 'candidate name', 'employee name', 'student name']],
  [/^pan_(number|no)$|^pan_no$/, ['permanent account number', 'pan'], 'pan'], [/^aadhar_(number|no)$/, ['aadhaar', 'aadhaar no', 'aadhaar number', 'uid'], 'aadhaar'],
  [/^passport_number$/, ['passport no', 'passport number'], 'passport'], [/^voters_id_number$/, ['epic no', 'voter id', 'elector'], 'voter'],
  [/^driv_license$/, ['dl no', 'licence no', 'license no', 'driving licence'], 'dl'], [/^uan|uan_status/, ['uan', 'universal account number'], 'uan'],
  [/pincode$/, ['pin', 'pincode', 'pin code'], 'pincode'], [/^email$/, ['email', 'e-mail'], 'email'], [/^(mobileno|contact_number|telephone_no)$/, ['mobile', 'phone', 'contact', 'tel'], 'mobile'],
  [/(^|_)(dob|date_of_birth)$|^aadhar_dob$|^pan_dob$|^driv_dob$|^voter_dob$/, ['date of birth', 'dob', 'birth', 'd.o.b'], 'date'],
  [/^(father|father_name|pan_father_name|driv_father_name|voter_father_name)$/, ["father's name", 'father name', 'father', 's/o', 'son of', 'd/o', 'daughter of', 'c/o']],
  [/^employee_code$/, ['employee id', 'employee code', 'emp id', 'emp code', 'employee no', 'staff id']],
  [/^employer_name$|^company_name$/, ['company', 'employer', 'organisation', 'organization', 'company name']],
  [/^employment_from$/, ['date of joining', 'doj', 'joined on', 'joining date', 'from'], 'date'], [/^employment_to$/, ['date of relieving', 'relieving date', 'last working day', 'date of leaving', 'doe', 'to'], 'date'],
  [/^designation_(leaving|joining)$|^designation$/, ['designation', 'position', 'role', 'title']], [/^remunerations$|^salary$/, ['ctc', 'gross salary', 'salary', 'net pay', 'gross'], 'amount'],
  [/^reporting_officer_name$/, ['reporting manager', 'reporting to', 'manager']],
  [/^reg_no$/, ['register no', 'registration no', 'reg no', 'roll no', 'enrolment no', 'enrollment no', 'seat no', 'register number']],
  [/^university_name$/, ['university', 'board']], [/^institution_name$/, ['college', 'institution', 'school', 'institute']], [/^course$/, ['degree', 'course', 'programme', 'program', 'examination']],
  [/^yop$/, ['year of passing', 'passing year', 'year of pass', 'month & year of passing', 'session'], 'year'],
  [/^pass_date_of_issue$/, ['date of issue'], 'date'], [/^pass_date_of_expiry$|^driv_valid_till$/, ['date of expiry', 'valid till', 'validity', 'expiry'], 'date'],
  [/^pass_place_of_birth$/, ['place of birth']], [/^pass_place_of_issue$/, ['place of issue']], [/^pass_sur_name$/, ['surname']], [/^pass_given_name$/, ['given name', 'given names']],
  [/^gender$/, ['gender', 'sex']], [/^(address1|address_1|aadhar_address_1)$|address$|^present_address$|^permanent_address$/, ['address', 'residential address', 'permanent address']],
  [/^(town_city|aadhar_town_city)$/, ['city', 'town', 'vtc']], [/^(taluk_district|aadhar_taluk_district)$/, ['district', 'taluk', 'dist']],
  [/gst|gstin/, ['gstin', 'gst no'], 'gstin'], [/^ln$/, ['licence no', 'license no', 'registration no', 'reg no']],
];
const deLabelRx = w => new RegExp(`(?:^|\\b)${w.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&').replace(/\s+/g, '\\s*')}\\b\\s*(?:no\\.?|number)?\\s*[:\\-–.]?\\s*(.*)$`, 'i');
/* identity documents: which card is it? (fills only that card's section of the Identity form) */
const DE_IDTYPES = [
  ['pan', 'PAN card', /income\s*tax|permanent\s*account/i, DE_RX.pan], ['aadhar', 'Aadhaar', /aadhaar|aadhar|uidai|unique identification/i, DE_RX.aadhaar],
  ['driv', 'Driving licence', /driving\s*licen[cs]e|transport/i, DE_RX.dl], ['pass', 'Passport', /passport|republic of india/i, DE_RX.passport],
  ['voter', 'Voter ID', /election\s*commission|elector|epic/i, DE_RX.voter], ['ration', 'Ration card', /ration|public distribution|civil supplies/i, null],
];
const deIdTypes = flat => DE_IDTYPES.filter(([, , words, rx]) => words.test(flat) || (rx && rx !== DE_RX.aadhaar && rx.test(flat)));
function deExtract(text, F, key) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/[|_]{2,}/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const flat = lines.join('\n'), out = {};
  let fields = F.sections.flatMap(s => s.f);
  if (key === 'identity') {
    const types = deIdTypes(flat), pre = DE_IDTYPES.map(t => t[0]);
    out._types = types.map(t => t[1]);
    if (types.length) { const keep = new Set(types.map(t => t[0])); fields = fields.filter(f => { const p = pre.find(x => f.n.startsWith(x + '_') || f.n.startsWith(x === 'voter' ? 'voters_' : x + '_')); return !p || keep.has(p); }); }
  }
  const take = (n, v, how, conf) => { v = String(v || '').replace(/^[\s:;,.\-–]+|[\s:;,\-–]+$/g, ''); if (v && !out[n]) out[n] = { v, how, conf }; };
  const byRx = (rxName, s) => { const m = String(s || '').match(DE_RX[rxName]); return m ? m[1] : ''; };

  for (const f of fields) {
    if (['checkbox', 'file'].includes(f.ty)) continue;
    const rule = DE_FIELDS.find(([rx]) => rx.test(f.n)), words = [...(rule ? rule[1] : []), f.l.toLowerCase()], pat = rule && rule[2];
    /* 1 · "Label: value" on the same line, or the value on the next line */
    for (const w of words) {
      if (out[f.n]) break;
      const rx = deLabelRx(w);
      for (let i = 0; i < lines.length && !out[f.n]; i++) {
        const m = lines[i].match(rx); if (!m) continue;
        let v = m[1] || lines[i + 1] || '';
        if (pat) v = byRx(pat, v) || byRx(pat, lines[i + 1]);
        else if (/address/.test(f.n) && f.ty === 'textarea') v = [m[1], lines[i + 1], lines[i + 2]].filter(Boolean).join(', ');
        if (v && v.length < 160) take(f.n, v, `Next to “${w}”`, 'high');
      }
    }
    /* 2 · document-number patterns anywhere in the text */
    if (!out[f.n] && pat && !['date', 'year', 'amount'].includes(pat)) { const v = byRx(pat, flat); if (v) take(f.n, v, 'Number pattern', 'medium'); }
    /* 3 · choice fields: an option that appears in the document */
    if (!out[f.n] && (f.ty === 'select' || f.ty === 'radio') && f.o) {
      const opt = f.o.filter(o => o && o.length > 2 && !/^select$/i.test(o)).find(o => new RegExp(`\\b${o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(flat));
      if (opt) take(f.n, opt, 'Found in the document', 'medium');
    }
  }
  /* identity documents: number patterns decide which card it is */
  if (key === 'identity') {
    if (!out.pan_number) { const v = byRx('pan', flat); if (v) take('pan_number', v, 'PAN pattern', 'medium'); }
    if (!out.aadhar_number) { const v = byRx('aadhaar', flat); if (v) take('aadhar_number', v.replace(/\s/g, '').replace(/(\d{4})(?=\d)/g, '$1 '), 'Aadhaar pattern', 'medium'); }
    const dob = flat.match(new RegExp(`(?:dob|birth)[^\\n]{0,20}?${DE_RX.date.source}`, 'i'));
    if (dob) ['aadhar_dob', 'pan_dob'].forEach(n => { if (fields.some(f => f.n === n) && (n === 'pan_dob' ? out.pan_number : out.aadhar_number)) take(n, dob[1], 'Next to “date of birth”', 'high'); });
  }
  /* address forms: pincode line and the lines above it */
  const pinLine = lines.findIndex(l => DE_RX.pincode.test(l) && !/phone|mobile|tel/i.test(l));
  if (pinLine >= 0) {
    const pf = fields.find(f => /pincode$/.test(f.n)); if (pf) take(pf.n, byRx('pincode', lines[pinLine]).replace(/\s/g, ''), 'Address block', 'medium');
    const adr = fields.filter(f => /^(address[123]|address_[123]|aadhar_address_[123])$/.test(f.n));
    if (adr.length && !out[adr[0].n]) {
      const block = lines.slice(Math.max(0, pinLine - adr.length), pinLine + 1).map(l => l.replace(DE_RX.pincode, '').replace(/[-,\s]+$/, ''));
      adr.forEach((f, i) => block[i] && take(f.n, block[i], 'Address block', 'low'));
    }
  }
  /* dates by order for forms with "from / to" */
  if (fields.some(f => f.n === 'employment_from') && !out.employment_from) {
    const ds = [...flat.matchAll(new RegExp(DE_RX.date.source, 'gi'))].map(m => m[1]);
    if (ds.length >= 2) { take('employment_from', ds[0], 'First date in the letter', 'low'); take('employment_to', ds[ds.length - 1], 'Last date in the letter', 'low'); }
  }
  /* names: split into first / last where the form asks for it */
  if (fields.some(f => f.n === 'pan_first_name') && out.name && !out.pan_first_name) { const p = out.name.v.split(' '); take('pan_first_name', p.slice(0, -1).join(' ') || p[0], 'From the name', 'low'); if (p.length > 1) take('pan_last_name', p[p.length - 1], 'From the name', 'low'); }
  const types = out._types; delete out._types;
  Object.defineProperty(out, 'types', { value: types || [], enumerable: false });
  if (key === 'identity' && types && types.length) Object.keys(out).forEach(n => { if (!fields.some(f => f.n === n)) delete out[n]; });
  return out;
}

/* ---------- preview: what was read, choose what to fill ---------- */
function dePreview(doc, r, found) {
  const F = CHECK_FORMS[S.tab.cform], fields = F.sections.flatMap(s => s.f).filter(f => !['checkbox', 'file'].includes(f.ty));
  const rows = fields.filter(f => found[f.n]);
  const cur = n => { const el = $('#ff_' + n); return el ? el.value : ''; };
  const tone = { high: 'ok', medium: 'info', low: 'warn' }, word = { high: 'Sure', medium: 'Likely', low: 'Check' };
  const body = `<div class="row between u-mb-10px" style="flex-wrap:wrap;gap:8px"><span class="small">${ic(doc.type === 'application/pdf' ? 'file-text' : 'image', 'sm')} <b>${esc(doc.name)}</b>${r.pages > 1 ? ` · ${r.pages} pages` : ''}</span><span class="row tight">${found.types && found.types.length ? tchip(`Looks like: ${found.types.join(' + ')}`, 'info') : ''}${tchip(`Text read ${r.confidence}% clearly`, r.confidence >= 75 ? 'ok' : r.confidence >= 50 ? 'warn' : 'bad')}</span></div>
    ${rows.length ? `<p class="small muted u-mb-10px">Check each value, edit it if needed, and untick anything you don’t want. Fields that already have a value are unticked.</p>
    <div class="tbl-wrap" style="max-height:52vh;overflow:auto"><table class="t" id="deTbl"><thead><tr><th style="width:34px"><input type="checkbox" id="deAll" aria-label="Fill all" checked data-change="deAll"></th><th>Form field</th><th>Value from the document</th><th>Found</th></tr></thead><tbody>
    ${rows.map(f => { const x = found[f.n], has = !!cur(f.n) && cur(f.n) !== x.v; return `<tr><td><input type="checkbox" class="de-pick" data-n="${f.n}" ${has ? '' : 'checked'} aria-label="Fill ${esc(f.l)}"></td><td><b class="small">${esc(f.l)}</b>${has ? `<div class="faint tiny">Now: ${esc(cur(f.n))}</div>` : ''}</td><td><input class="input sm" data-dev="${f.n}" value="${esc(x.v)}" aria-label="${esc(f.l)} value"></td><td><span title="${esc(x.how)}">${tchip(word[x.conf], tone[x.conf])}</span></td></tr>`; }).join('')}
    </tbody></table></div>` : `<div class="callout warn">${ic('scan-search')}<div><b>No form fields recognised.</b> The text is below — copy what you need, or try a sharper scan (straight, well lit, 300 dpi).</div></div>`}
    <details class="u-mt-3"><summary class="small" style="cursor:pointer">Text read from the document</summary><textarea class="input" readonly style="width:100%;min-height:140px;margin-top:8px;font-family:ui-monospace,monospace;font-size:12px">${esc(r.text.trim())}</textarea></details>`;
  modal('Fill the form from the document', body, { sub: `${rows.length} of ${fields.length} fields found`, foot: `<button class="btn" data-act="closeAll">Cancel</button>${rows.length ? btn('Fill the form', { c: 'primary', ic: 'wand-sparkles', act: 'deApply', data: `data-id="${doc.id}"` }) : ''}` });
}
ACT.deAll = el => $$('.de-pick').forEach(x => { x.checked = el.checked; });
ACT.deApply = el => {
  const filled = {};
  $$('.de-pick').forEach(x => { if (!x.checked) return; const n = x.dataset.n, v = ($(`[data-dev="${n}"]`) || {}).value; if (v == null || v === '') return; if (deSetField(n, v)) filled[n] = v; });
  closeAll();
  const n = Object.keys(filled).length;
  toast(n ? `${n} ${n === 1 ? 'field' : 'fields'} filled from the document — check them, then save` : 'Nothing was filled', n ? 'ok' : 'warn');
  const d = DE.docs.find(x => String(x.id) === el.dataset.id);
  if (d && n) { d.ocrFields = filled; deRenderDocs(); SQ_BRIDGE.api(`/documents/${d.id}/ocr/fields`, { method: 'PUT', body: { fields: filled } }).catch(() => {}); }
  const first = $('.ocr-filled'); if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
};
function deSetField(n, v) {
  const el = $('#ff_' + n);
  if (el) {
    if (el.tagName === 'SELECT') {
      const o = [...el.options].find(o => o.value.toLowerCase() === v.toLowerCase() || o.text.toLowerCase() === v.toLowerCase()) || [...el.options].find(o => o.text && v.toLowerCase().includes(o.text.toLowerCase()) && o.value);
      if (!o) return false; el.value = o.value;
    } else if (el.dataset.amt != null) el.value = (+String(v).replace(/[^\d.]/g, '') || 0).toLocaleString('en-IN');
    else el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    (el.closest('.field') || el).classList.add('ocr-filled');
    return true;
  }
  const seg = $(`[data-seg="ff_${n}"]`);
  if (seg) { const b = $$('button', seg).find(b => b.dataset.v.toLowerCase() === v.toLowerCase()); if (!b) return false; $$('button', seg).forEach(x => x.classList.toggle('on', x === b)); seg.closest('.field')?.classList.add('ocr-filled'); return true; }
  return false;
}
/* saving the form clears the "filled from document" outlines */
(() => { const save = ACT.cformSave; ACT.cformSave = el => { const r = save(el); $$('.ocr-filled').forEach(x => x.classList.remove('ocr-filled')); return r; }; })();
