/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Shared additions: extra icons, and hover / focus explanations for abbreviations and technical terms. */
Object.assign(ICONS, {
  'scan-text': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8h8"/><path d="M7 12h10"/><path d="M7 16h6"/>',
  'scan-search': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/><path d="m16 16-1.9-1.9"/>',
  'wand-sparkles': '<path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72"/><path d="m14 7 3 3"/><path d="M5 6v4"/><path d="M19 14v4"/><path d="M10 2v2"/><path d="M7 8H3"/><path d="M21 16h-4"/><path d="M11 3H9"/>',
  'alarm-clock': '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/><path d="M6.38 18.7 4 21"/><path d="M17.64 18.67 20 21"/>',
  'message-square': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  'messages-square': '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',
  'git-branch': '<line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
  'whatsapp': '<path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"/><path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/>',
  'plug': '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
  'unplug': '<path d="m19 5 3-3"/><path d="m2 22 3-3"/><path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z"/><path d="M7.5 13.5 10 11"/><path d="M10.5 16.5 13 14"/><path d="m12 6 6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z"/>',
  'minus': '<path d="M5 12h14"/>',
  'undo-2': '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
  'chevrons-up': '<path d="m17 11-5-5-5 5"/><path d="m17 18-5-5-5 5"/>',
});

/* ---------- glossary: hover (or keyboard-focus) any of these terms to see what it means ---------- */
const GLOSSARY = {
  TAT: ['Turnaround Time', 'Working days allowed to complete a check, counted from the day the case is received. A case is due when its slowest check is due.'],
  SLA: ['Service Level Agreement', 'The turnaround and quality commitments agreed with the client. “SLA used” shows how much of the allowed time has gone.'],
  BGV: ['Background Verification', 'Checking a candidate’s address, education, employment, identity and records before hiring.'],
  QC: ['Quality Check', 'A second person reviews the verification before the report goes to the client.'],
  CRT: ['Client Relationship Team', 'Talks to clients and candidates: missing documents, insufficiencies and client replies.'],
  DE: ['Data Entry', 'Typing candidate details and documents into the check forms.'],
  OCR: ['Optical Character Recognition', 'Reading text from a scanned document or photo so the form can be filled automatically.'],
  PAN: ['Permanent Account Number', '10-character income-tax ID issued by the Income Tax Department (e.g. ABCDE1234F).'],
  UAN: ['Universal Account Number', '12-digit EPF number that follows an employee across employers.'],
  EPFO: ['Employees’ Provident Fund Organisation', 'Holds PF records used to confirm employment dates.'],
  EPF: ['Employees’ Provident Fund', 'Retirement savings scheme; its records confirm employment.'],
  CIBIL: ['Credit Information Bureau (India) Ltd', 'Credit bureau. A CIBIL check reviews the candidate’s credit history.'],
  DIN: ['Director Identification Number', 'ID for company directors, issued by the Ministry of Corporate Affairs.'],
  GSTIN: ['GST Identification Number', '15-character GST registration number of a business.'],
  GST: ['Goods and Services Tax', 'Indian indirect tax; GST registration can be verified for businesses.'],
  MFA: ['Multi-Factor Authentication', 'Signing in with a password plus a second step such as a one-time code.'],
  DPDP: ['Digital Personal Data Protection Act, 2023', 'India’s data-protection law: consent, purpose limits and the right to erasure.'],
  CTC: ['Cost to Company', 'Total yearly pay including benefits, as stated by the employer.'],
  DOJ: ['Date of Joining', 'First working day with the employer.'], DOE: ['Date of Exit', 'Last working day with the employer.'],
  DOB: ['Date of Birth', ''], YOP: ['Year of Passing', 'Year the qualification was awarded.'],
  AWB: ['Air Waybill number', 'Courier tracking number for documents sent by post.'],
  SPOC: ['Single Point of Contact', 'The client’s main contact person for verification matters.'],
  MIS: ['Management Information System report', 'Periodic summary report of cases, status and TAT for clients and management.'],
  KYC: ['Know Your Customer', 'Identity and address checks using official documents.'],
  NOC: ['No Objection Certificate', ''], CoE: ['Controller of Examinations', 'University office that confirms degrees and marks.'],
  UGC: ['University Grants Commission', 'Publishes the list of recognised and fake universities.'],
  NAD: ['National Academic Depository', 'Government store of academic records (DigiLocker).'],
  'L1': ['Escalation level 1', 'First person informed when a case is at risk.'], 'L2': ['Escalation level 2', 'Next level up when level 1 does not resolve it in time.'],
  'L3': ['Escalation level 3', 'Senior management level of the escalation matrix.'],
};
const GL_RX = new RegExp(`\\b(${Object.keys(GLOSSARY).sort((a, b) => b.length - a.length).join('|')})\\b`, 'g');
const GL_SKIP = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'OPTION', 'SCRIPT', 'STYLE', 'CODE', 'PRE', 'ABBR', 'TITLE', 'svg', 'SVG', 'BUTTON', 'A']);
function glWrap(root) {
  if (!root || root.nodeType !== 1 || root.closest('[data-noglossary],.tt-pop,.sq-rdlg,.cliq,[contenteditable="true"]')) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => {
    if (!n.nodeValue || n.nodeValue.length < 2 || !GL_RX.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
    GL_RX.lastIndex = 0;
    for (let p = n.parentNode; p && p !== root.parentNode; p = p.parentNode) if (p.nodeType === 1 && (GL_SKIP.has(p.tagName) || p.isContentEditable || p.hasAttribute('data-noglossary') || p.classList.contains('mono'))) return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT;
  } });
  const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(n => {
    const frag = document.createDocumentFragment(); let last = 0; const s = n.nodeValue;
    s.replace(GL_RX, (m, t, i) => {
      if (i > last) frag.appendChild(document.createTextNode(s.slice(last, i)));
      const a = document.createElement('abbr'); const [full, d] = GLOSSARY[t];
      a.className = 'sq-abbr'; if (!n.parentNode.closest('label')) a.tabIndex = 0; a.textContent = m; a.dataset.tt = d ? `${t} — ${full}|${d}` : `${t} — ${full}`; a.setAttribute('aria-label', `${t}: ${full}`);
      frag.appendChild(a); last = i + m.length; return m;
    });
    if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
    n.parentNode.replaceChild(frag, n);
  });
}
(() => {
  let pend = new Set(), raf = 0;
  const run = () => { raf = 0; const list = [...pend]; pend = new Set(); list.forEach(el => { if (el.isConnected) glWrap(el); }); };
  new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) pend.add(n); else if (n.nodeType === 3 && n.parentNode) pend.add(n.parentNode); })); if (!raf && pend.size) raf = requestAnimationFrame(run); })
    .observe(document.body, { childList: true, subtree: true });
  /* keyboard users: show the explanation on focus too */
  document.addEventListener('focusin', e => { if (e.target.classList && e.target.classList.contains('sq-abbr')) e.target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); });
  document.addEventListener('focusout', e => { if (e.target.classList && e.target.classList.contains('sq-abbr')) document.body.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); });
})();
