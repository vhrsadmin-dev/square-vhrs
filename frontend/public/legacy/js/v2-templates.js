/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Master Setup → Templates (was "Email Templates"), with two tabs:
     Email templates     — the existing email template master (emailtpl.js)
     WhatsApp templates  — create, edit, duplicate, delete, preview, activate / deactivate
   WhatsApp templates use the same variables as email ({{Candidate_Name}} …). WhatsApp Business needs each
   template approved by Meta before it can start a conversation, so each one tracks its approval status, and the
   preview shows the numbered form ({{1}}, {{2}} …) to paste into WhatsApp Manager. Stored in MySQL (WA_TPLS). */

const WA_TPLS = [];
const WA_CATS = ['Utility', 'Marketing', 'Authentication'];
const WA_LANGS = [['en', 'English'], ['ta', 'Tamil'], ['hi', 'Hindi'], ['te', 'Telugu'], ['kn', 'Kannada'], ['ml', 'Malayalam']];
const WA_APPR = { Draft: '', Submitted: 'info', Approved: 'ok', Rejected: 'bad' };
const WA_SAMPLE = { Candidate_Name: 'Karthika Nair', Candidate_ID: 'CAN-26113', Customer_Name: 'Zentrix Software Pvt Ltd', Customer_Contact: 'Rahul Menon', Invitation_Link: 'https://square.voltechhr.in/f/8KQ2', Invitation_Button: 'Open form', Link_Expiry: '15 Dec 2026', Validity_Days: '7', Insufficiency_Details: 'Relieving letter from Wipro', Negative_Findings: '—', Institution_Name: 'Anna University', Additional_Cost: '1,200', Sender_Name: 'Priya Srinivasan', Today: '08 Dec 2026' };
const WA_SEED = [
  { name: 'Document reminder', to: 'candidate', cat: 'Utility', body: 'Hello {{Candidate_Name}}, this is Voltech HR Services on behalf of {{Customer_Name}}. We still need a few documents for your background verification. Please upload them using the link below by {{Link_Expiry}}.', footer: 'Reply STOP to opt out', buttons: [{ t: 'url', l: 'Upload documents', v: '{{Invitation_Link}}' }] },
  { name: 'BGV form invitation', to: 'candidate', cat: 'Utility', body: 'Hello {{Candidate_Name}}, {{Customer_Name}} has started your background verification with Voltech HR Services. Please fill in your details and upload documents within {{Validity_Days}} days.', footer: 'Voltech HR Services', buttons: [{ t: 'url', l: 'Open BGV form', v: '{{Invitation_Link}}' }] },
  { name: 'Insufficiency notice', to: 'candidate', cat: 'Utility', body: 'Hello {{Candidate_Name}}, we could not complete your verification because of: {{Insufficiency_Details}}. Please share the missing details or call us.', footer: 'Voltech HR Services', buttons: [{ t: 'reply', l: 'Call me back' }, { t: 'reply', l: 'I will upload today' }] },
  { name: 'Report ready (client)', to: 'client', cat: 'Utility', body: 'Dear {{Customer_Contact}}, the background verification report for {{Candidate_Name}} ({{Candidate_ID}}) is ready in the Square client portal.', footer: 'Voltech HR Services', buttons: [] },
];
const waFill = s => String(s || '').replace(/\{\{\s*([A-Za-z_]+)\s*\}\}/g, (m, k) => WA_SAMPLE[k] != null ? WA_SAMPLE[k] : m);
const waNumbered = s => { const order = []; const out = String(s || '').replace(/\{\{\s*([A-Za-z_]+)\s*\}\}/g, (m, k) => { let i = order.indexOf(k); if (i < 0) { order.push(k); i = order.length - 1; } return `{{${i + 1}}}`; }); return { text: out, order }; };
const waAll = () => { if (!WA_TPLS.length) WA_SEED.forEach((t, i) => WA_TPLS.push({ id: `WA-${i + 1}`, system: true, lang: 'en', status: 'Active', appr: 'Approved', header: '', created: new Date().toISOString(), updated: new Date().toISOString(), by: 'System', ...JSON.parse(JSON.stringify(t)) })); return WA_TPLS; };
const waCanEdit = () => typeof emCanEdit === 'function' ? emCanEdit() : ['superadmin', 'manager'].includes(S.role);

/* menu: "Email Templates" → "Templates" with both tabs */
{
  const it = NAV.flatMap(g => g.items).find(i => i[0] === 'email-templates');
  if (it) it[1] = 'Templates';
  TITLES['email-templates'] = ['Templates', 'Master Setup'];
  NAV_AT['email-templates'] = ['settings', 'set', ['emailtpl', 'watpl']];
  NAV_DESC['email-templates'] = 'Email and WhatsApp templates for messages to clients and candidates.';
  const orig = VIEWS.settings;
  VIEWS.settings = () => {
    const t = S.tab.set;
    if (t !== 'emailtpl' && t !== 'watpl') return orig();
    const add = waCanEdit() ? (t === 'watpl' ? btn('New WhatsApp template', { c: 'primary', ic: 'plus', act: 'waEdit' }) : btn('New email template', { c: 'primary', ic: 'plus', act: 'emTNew' })) : '';
    return `${head('Templates', 'Email and WhatsApp templates for messages to clients and candidates.', add)}
    <div class="card u-overflow-hidden v2-tpl">${tabs([['emailtpl', `${ic('mail', 'sm')} Email templates`, typeof emTpls === 'function' ? emTpls().length : null], ['watpl', `${ic('whatsapp', 'sm')} WhatsApp templates`, waAll().length]], t, 'set', 'pad')}
    ${t === 'emailtpl' ? emMasterView() : waView()}</div>`;
  };
}

/* ---------- WhatsApp list ---------- */
function waView() {
  const q = (S.waQ || '').trim().toLowerCase(), f = S.waF || 'All';
  const L = waAll().filter(t => (f === 'All' || t.status === f || t.appr === f) && (!q || `${t.name} ${t.body}`.toLowerCase().includes(q)));
  return `<div class="card-b">
   <p class="muted small u-mb-14px">Messages sent on WhatsApp to candidates and clients. Use the same variables as email; they are filled from the BGV records. WhatsApp only delivers templates that Meta has approved — copy the numbered version from the preview into WhatsApp Manager, then record the approval here.</p>
   <div class="row between u-mb-14px" style="flex-wrap:wrap;gap:10px"><div class="input-ic" style="max-width:320px">${ic('search', 'sm')}<input class="input" id="waQ" placeholder="Search WhatsApp templates…" value="${esc(S.waQ || '')}" aria-label="Search WhatsApp templates" data-noglossary></div>
    <div class="seg" role="group" aria-label="Filter">${['All', 'Active', 'Inactive', 'Approved', 'Draft'].map(x => `<button class="${f === x ? 'on' : ''}" data-act="waF" data-v="${x}" aria-pressed="${f === x}">${x}</button>`).join('')}</div></div>
   ${L.length ? `<div class="grid g3" style="gap:14px">${L.map(t => `<article class="check-card" style="${t.status === 'Active' ? '' : 'opacity:.65'}">
     <div class="ct"><span class="li-ic ${t.status === 'Active' ? 'ok' : ''}">${ic('whatsapp')}</span><div class="grow"><b>${esc(t.name)}</b><div class="faint tiny">${t.to === 'client' ? 'To clients' : 'To candidates'} · ${esc(t.cat)} · ${esc((WA_LANGS.find(l => l[0] === t.lang) || [, 'English'])[1])}</div></div></div>
     <p class="small u-mt-6px" style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(t.body)}</p>
     <div class="row tight u-mt-6px" style="flex-wrap:wrap">${t.system ? '<span class="chip info nodot">System</span>' : '<span class="chip nodot">Custom</span>'}${tchip(t.status, t.status === 'Active' ? 'ok' : '')}${tchip(`Meta: ${t.appr}`, WA_APPR[t.appr])}${t.buttons && t.buttons.length ? `<span class="faint tiny">${t.buttons.length} button${t.buttons.length > 1 ? 's' : ''}</span>` : ''}</div>
     <div class="row end u-mt-6px tight">${btn('Preview', { c: 'xs', ic: 'eye', act: 'waPrev', data: `data-id="${t.id}"` })}${waCanEdit() ? `${btn('Edit', { c: 'xs', ic: 'pencil', act: 'waEdit', data: `data-id="${t.id}"` })}<button class="btn xs ghost icon" data-act="waMenu" data-id="${t.id}" aria-label="More actions for ${esc(t.name)}" title="More">${ic('ellipsis-vertical', 'sm')}</button>` : ''}</div></article>`).join('')}</div>`
    : empty('No WhatsApp templates match', 'Clear the search or the filter.', 'whatsapp')}</div>`;
}
document.addEventListener('input', e => { if (e.target.id === 'waQ') { S.waQ = e.target.value; const pos = e.target.selectionStart; rerender(); const q = $('#waQ'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } } });
ACT.waF = el => { S.waF = el.dataset.v; rerender(); };
ACT.waMenu = el => { const t = WA_TPLS.find(x => x.id === el.dataset.id); if (!t) return;
  menu(el, [{ l: 'Duplicate', ic: 'copy', act: 'waDup', data: `data-id="${t.id}"` }, { l: t.status === 'Active' ? 'Deactivate' : 'Activate', ic: 'power', act: 'waToggle', data: `data-id="${t.id}"` }, { l: 'Record Meta approval…', ic: 'badge-check', act: 'waAppr', data: `data-id="${t.id}"` }, ...(t.system ? [] : ['-', { l: 'Delete', ic: 'trash-2', act: 'waDel', data: `data-id="${t.id}"`, danger: true }])]); };
const waSaved = msg => { rerender(); toast(msg); SQ_BRIDGE.saveNow(); };
ACT.waDup = el => { const t = WA_TPLS.find(x => x.id === el.dataset.id); const n = Math.max(0, ...WA_TPLS.map(x => +String(x.id).replace(/\D/g, '') || 0)) + 1;
  WA_TPLS.push({ ...JSON.parse(JSON.stringify(t)), id: `WA-${n}`, name: `${t.name} (copy)`, system: false, appr: 'Draft', created: new Date().toISOString(), updated: new Date().toISOString(), by: vaMe() }); closeAll(true); waSaved('Template duplicated · submit it to Meta before use'); };
ACT.waToggle = el => { const t = WA_TPLS.find(x => x.id === el.dataset.id); t.status = t.status === 'Active' ? 'Inactive' : 'Active'; t.updated = new Date().toISOString(); closeAll(true); waSaved(`${esc(t.name)} ${t.status === 'Active' ? 'activated' : 'deactivated'}`); };
ACT.waDel = el => { const t = WA_TPLS.find(x => x.id === el.dataset.id); closeAll(true);
  cstConfirm('Delete WhatsApp template?', `<b>${esc(t.name)}</b> is removed from Square. Delete it in WhatsApp Manager too if it was approved.`, 'Delete', () => { WA_TPLS.splice(WA_TPLS.indexOf(t), 1); waSaved('Template deleted'); }, { icon: 'trash-2' }); };
ACT.waAppr = el => { const t = WA_TPLS.find(x => x.id === el.dataset.id); closeAll(true);
  modal(`Meta approval · ${esc(t.name)}`, `<div class="form-grid">${field('Approval status', sel(Object.keys(WA_APPR), { id: 'waAp', v: t.appr }))}${field('Template name in WhatsApp Manager', inp({ id: 'waMn', v: t.metaName || t.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') }), { hint: 'Lower case and underscores' })}</div>${field('Note', inp({ id: 'waAn', v: t.apprNote || '', ph: 'e.g. rejected: add opt-out text' }), { full: true })}`,
    { ok: 'Save', onOk: () => { t.appr = $('#waAp').value; t.metaName = $('#waMn').value.trim(); t.apprNote = $('#waAn').value.trim(); t.updated = new Date().toISOString(); waSaved('Approval status saved'); } }); };

/* ---------- create / edit ---------- */
let WAD = null;
ACT.waEdit = el => {
  const t = el && el.dataset && el.dataset.id ? WA_TPLS.find(x => x.id === el.dataset.id) : null;
  WAD = t ? JSON.parse(JSON.stringify(t)) : { name: '', to: 'candidate', cat: 'Utility', lang: 'en', header: '', body: '', footer: 'Voltech HR Services', buttons: [], status: 'Active', appr: 'Draft' };
  WAD.src = t ? t.id : null;
  modal(t ? `Edit WhatsApp template · ${esc(t.name)}` : 'New WhatsApp template', `<div class="grid" style="grid-template-columns:minmax(0,1.25fr) minmax(260px,.9fr);gap:18px">
    <div class="col" style="gap:12px">
     <div class="form-grid">${field('Template name', inp({ id: 'waName', v: WAD.name }), { req: true })}${field('Send to', sel([['candidate', 'Candidates'], ['client', 'Clients']], { id: 'waTo', v: WAD.to }))}${field('Category (Meta)', sel(WA_CATS, { id: 'waCat', v: WAD.cat }))}${field('Language', sel(WA_LANGS, { id: 'waLang', v: WAD.lang }))}</div>
     ${field('Header (optional)', inp({ id: 'waHead', v: WAD.header, ph: 'Short bold line, max 60 characters' }), { full: true })}
     ${field('Message', `<textarea class="input" id="waBody" rows="6" maxlength="1024" data-noglossary>${esc(WAD.body)}</textarea>`, { full: true, req: true, hint: '<span id="waCnt"></span> · max 1,024 characters' })}
     <div><div class="lbl-t small u-mb-6px">Insert a variable</div><div class="row tight" style="flex-wrap:wrap;gap:4px">${EM_VARS.filter(v => !v.long || v.k === 'Insufficiency_Details').map(v => `<button type="button" class="tpl-var" data-act="waVar" data-k="${v.k}" title="${esc(v.l)} — ${esc(v.src)}">{{${v.k}}}</button>`).join('')}</div></div>
     ${field('Footer (optional)', inp({ id: 'waFoot', v: WAD.footer, ph: 'e.g. Reply STOP to opt out' }), { full: true })}
     <div class="fieldset"><legend>Buttons (up to 3)</legend><div id="waBtns"></div></div>
     <p class="small" id="waErr" role="alert" style="color:var(--bad)"></p>
    </div>
    <div><div class="lbl-t small u-mb-6px">Preview with sample data</div><div id="waPrevBox"></div></div></div>`,
    { size: 'xl', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn(t ? 'Save changes' : 'Create template', { c: 'primary', act: 'waSave' })}` });
  waPaintBtns(); waLive();
};
const waRead = () => { if (!$('#waName')) return; Object.assign(WAD, { name: $('#waName').value, to: $('#waTo').value, cat: $('#waCat').value, lang: $('#waLang').value, header: $('#waHead').value, body: $('#waBody').value, footer: $('#waFoot').value });
  WAD.buttons = $$('.wa-b').map(r => ({ t: $('select', r).value, l: $('[data-f=l]', r).value, v: ($('[data-f=v]', r) || {}).value || '' })); };
const waPaintBtns = () => { const box = $('#waBtns'); if (!box) return;
  box.innerHTML = `${WAD.buttons.map((b, i) => `<div class="wa-b row tight u-mb-6px" style="gap:6px"><select class="select sm" style="width:130px" data-change="waBtnType" data-i="${i}" aria-label="Button type"><option value="reply" ${b.t === 'reply' ? 'selected' : ''}>Quick reply</option><option value="url" ${b.t === 'url' ? 'selected' : ''}>Open link</option><option value="call" ${b.t === 'call' ? 'selected' : ''}>Call number</option></select><input class="input sm" data-f="l" maxlength="25" placeholder="Button text" value="${esc(b.l)}" aria-label="Button text">${b.t === 'reply' ? '' : `<input class="input sm" data-f="v" placeholder="${b.t === 'url' ? 'https://… or {{Invitation_Link}}' : '+91…'}" value="${esc(b.v)}" aria-label="${b.t === 'url' ? 'Link' : 'Phone number'}">`}<button type="button" class="btn xs ghost icon" data-act="waBtnDel" data-i="${i}" aria-label="Remove button">${ic('x', 'sm')}</button></div>`).join('')}
  ${WAD.buttons.length < 3 ? `<button type="button" class="btn xs ghost" data-act="waBtnAdd">${ic('plus', 'sm')}Add button</button>` : ''}`; };
ACT.waBtnAdd = () => { waRead(); WAD.buttons.push({ t: 'reply', l: '', v: '' }); waPaintBtns(); waLive(); };
ACT.waBtnDel = el => { waRead(); WAD.buttons.splice(+el.dataset.i, 1); waPaintBtns(); waLive(); };
ACT.waBtnType = el => { waRead(); WAD.buttons[+el.dataset.i].t = el.value; waPaintBtns(); waLive(); };
ACT.waVar = el => { const ta = $('#waBody'); if (!ta) return; const s = ta.selectionStart ?? ta.value.length, v = `{{${el.dataset.k}}}`; ta.value = ta.value.slice(0, s) + v + ta.value.slice(ta.selectionEnd ?? s); ta.focus(); ta.setSelectionRange(s + v.length, s + v.length); waLive(); };
document.addEventListener('input', e => { if (WAD && e.target.closest && e.target.closest('#waPrevBox, #waBody, #waHead, #waFoot, #waName, .wa-b')) waLive(); });
const waBubble = d => `<div class="wa-phone" data-noglossary><div class="wa-bubble">${d.header ? `<div class="wa-h">${esc(waFill(d.header))}</div>` : ''}${esc(waFill(d.body)) || '<span style="color:#999">Your message appears here</span>'}${d.footer ? `<div class="wa-f">${esc(d.footer)}</div>` : ''}<time>${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</time></div>${(d.buttons || []).filter(b => b.l).length ? `<div class="wa-btns">${d.buttons.filter(b => b.l).map(b => `<span>${b.t === 'url' ? '↗ ' : b.t === 'call' ? '☎ ' : ''}${esc(b.l)}</span>`).join('')}</div>` : ''}</div>`;
function waLive() { waRead(); const box = $('#waPrevBox'); if (!box) return; const n = waNumbered(`${WAD.header}\n${WAD.body}`);
  $('#waCnt').textContent = `${WAD.body.length} characters`;
  box.innerHTML = `${waBubble(WAD)}${n.order.length ? `<details class="u-mt-3" open><summary class="small" style="cursor:pointer">For WhatsApp Manager (numbered variables)</summary><pre class="small" style="white-space:pre-wrap;background:var(--hover);padding:10px;border-radius:8px;margin-top:6px" data-noglossary>${esc(n.text.trim())}</pre><div class="faint tiny">${n.order.map((k, i) => `{{${i + 1}}} = ${esc((emVar(k) || { l: k }).l)}`).join(' · ')}</div></details>` : ''}`; }
ACT.waSave = () => {
  waRead(); const err = $('#waErr'), d = WAD;
  const unknown = emVarsIn(`${d.header} ${d.body} ${d.buttons.map(b => b.v).join(' ')}`).filter(k => !emVar(k));
  if (!d.name.trim()) { err.textContent = 'Give the template a name.'; $('#waName').focus(); return; }
  if (WA_TPLS.some(t => t.id !== d.src && t.name.trim().toLowerCase() === d.name.trim().toLowerCase())) { err.textContent = 'Another WhatsApp template already has this name.'; return; }
  if (!d.body.trim()) { err.textContent = 'Write the message.'; $('#waBody').focus(); return; }
  if (d.header.length > 60) { err.textContent = 'The header can be up to 60 characters.'; return; }
  if (unknown.length) { err.textContent = `Unknown variable: {{${unknown[0]}}}. Use the variable buttons.`; return; }
  const b = d.buttons.find(x => !x.l.trim() || (x.t !== 'reply' && !x.v.trim())); if (b) { err.textContent = 'Each button needs its text (and link or number).'; return; }
  const now = new Date().toISOString(), src = d.src && WA_TPLS.find(t => t.id === d.src);
  const body = { name: d.name.trim(), to: d.to, cat: d.cat, lang: d.lang, header: d.header.trim(), body: d.body.trim(), footer: d.footer.trim(), buttons: d.buttons, updated: now, by: vaMe() };
  if (src) { const changed = src.body !== body.body || src.header !== body.header || JSON.stringify(src.buttons) !== JSON.stringify(body.buttons); Object.assign(src, body); if (changed && src.appr === 'Approved') src.appr = 'Draft'; }
  else { const n = Math.max(0, ...WA_TPLS.map(x => +String(x.id).replace(/\D/g, '') || 0)) + 1; WA_TPLS.push({ id: `WA-${n}`, system: false, status: 'Active', appr: 'Draft', created: now, ...body }); }
  WAD = null; closeAll(); S.tab.set = 'watpl';
  waSaved(src && src.appr === 'Draft' ? 'Saved · the wording changed, so submit it to Meta again' : 'WhatsApp template saved');
};
ACT.waPrev = el => { const t = WA_TPLS.find(x => x.id === el.dataset.id); const n = waNumbered(`${t.header}\n${t.body}`);
  modal(`Preview · ${esc(t.name)}`, `<div style="max-width:380px;margin:0 auto">${waBubble(t)}</div><div class="u-mt-3"><div class="lbl-t small u-mb-6px">For WhatsApp Manager</div><pre class="small" style="white-space:pre-wrap;background:var(--hover);padding:10px;border-radius:8px" data-noglossary>${esc(n.text.trim())}</pre>${n.order.length ? `<div class="faint tiny">${n.order.map((k, i) => `{{${i + 1}}} = ${esc((emVar(k) || { l: k }).l)}`).join(' · ')}</div>` : ''}</div>`,
    { sub: `${t.to === 'client' ? 'To clients' : 'To candidates'} · ${esc(t.cat)} · Meta: ${esc(t.appr)}`, foot: `<button class="btn" data-act="waCopy" data-id="${t.id}">${ic('copy', 'sm')}Copy for WhatsApp Manager</button><button class="btn primary" data-act="closeAll">Done</button>` }); };
ACT.waCopy = el => { const t = WA_TPLS.find(x => x.id === el.dataset.id); try { navigator.clipboard.writeText(waNumbered(`${t.header}\n${t.body}`).text.trim()).then(() => toast('Copied'), () => toast('Couldn’t copy — select the text', 'warn')); } catch (_) { toast('Couldn’t copy — select the text', 'warn'); } };
