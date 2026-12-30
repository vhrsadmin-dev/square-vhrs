/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Menu order (December 2026) — the daily workflow comes first:
     Dashboard
     Inbox
     Batch Creation      one page, two tabs: Batch Creation · Batch Allocation  (/batches; /batch-allocation opens the second tab)
     Data Entry          Candidate Creation (/candidate-creation) · Document Collection (/collection)
     Case Management     Candidate List — two tabs: Candidate List · Duplicate Cases  (/candidates; /duplicates opens the second tab)
     … then Operations, Quality & Reports, Master Setup as before.
   Removed from the menu: Client Data, and Verification Checks (it still opens from a candidate: "Fill checks").
   Candidates (candidates) are created only in Data Entry → Candidate Creation.
   Loaded after every other module, because v2-zoho.js and v2-vendors.js change NAV first. */
{
  const take = id => { for (const g of NAV) { const i = g.items.findIndex(x => x[0] === id); if (i >= 0) return g.items.splice(i, 1)[0]; } return null; };
  const takeMore = id => { const g = NAV_MORE[0], i = g ? g.items.findIndex(x => x[0] === id) : -1; return i >= 0 ? g.items.splice(i, 1)[0] : null; };

  const inbox = take('inbox'), batches = take('batches'), docs = take('collection');
  take('checkforms'); take('clientdata'); take('duplicates');
  takeMore('newcase');        // the old New BGV Case wizard is retired from the menu: candidates are created in Data Entry
  for (let i = NAV.length - 1; i >= 0; i--) if (!NAV[i].items.length) NAV.splice(i, 1);   // groups left empty

  const groups = [
    inbox && { g: 'Inbox', items: [inbox] },
    batches && { g: 'Batch Creation', items: [[batches[0], 'Batch Creation', batches[2], [...new Set([...(batches[3] || INT), ...BA_ALLOC_ROLES])]]] },
    { g: 'Data Entry', items: [['candidate-creation', 'Candidate Creation', 'user-plus', BA_CREATE_ROLES], ...(docs ? [[docs[0], docs[1], docs[2], docs[3]]] : [])] },   // no fixed count badge
  ].filter(Boolean);
  const at = NAV.findIndex(g => g.g === 'Dashboard') + 1;      // right under the Dashboard
  NAV.splice(at, 0, ...groups);

  Object.assign(NAV_ICON, { Inbox: 'inbox', 'Batch Creation': 'layers', 'Data Entry': 'square-check-big' });
  Object.assign(BNAV_SHORT, { 'Batch Creation': 'Batches', 'Data Entry': 'Data Entry' });
  Object.assign(BNAV_TINY, { Batches: 'Batches', 'Data Entry': 'Entry' });
  delete NAV_PARENT.newcase;                                   // Candidate Creation is a menu entry of its own now

  TITLES.batches = ['Batch Creation', ''];
  TITLES['candidate-creation'] = ['Candidate Creation', 'Data Entry'];
  TITLES.collection = ['Document Collection', 'Data Entry'];
  TITLES.checkforms = ['Verification Checks', 'Data Entry'];
  TITLES.candidates = ['Candidate List', 'Case Management'];
  NAV_DESC.collection = 'Pick the customer and batch. Each candidate’s list of documents comes from the checks of that customer and batch.';
  NAV_DESC['candidate-creation'] = 'Batch List · open an allocated batch to create its candidates.';
  NAV_DESC.checkforms = 'Pick a client, batch and candidate, then fill each check the client has. The checks follow the client’s setup in Client Master.';

  /* tabs and pages without a menu entry of their own: who may open them (the roles they had as menu items) */
  const PAGE_ROLES = { 'batch-allocation': BA_ALLOC_ROLES, duplicates: R_MAIL, checkforms: [...R_MAIL, 'executive'] };
  window.SQ_EXTRA_PAGES = [   // for Roles & Permissions (v2-rbac.js): [page, label, group, roles]
    ['batch-allocation', 'Batch Allocation (tab)', 'Batch Creation', PAGE_ROLES['batch-allocation']],
    ['duplicates', 'Duplicate Cases (tab)', 'Case Management', PAGE_ROLES.duplicates],
    ['checkforms', 'Verification Checks (opened from a candidate)', 'Data Entry', PAGE_ROLES.checkforms],
    ['team-changes', 'Team Changes (in User Management)', 'Master Setup', [...R_TL]],
  ];
  const can = id => pageCan([id, '', '', PAGE_ROLES[id]]);
  HIDDEN_OK.checkforms = () => !isClient() && can('checkforms');
  NAV_PARENT.checkforms = 'candidate-creation';
  RT_ALIAS['batch-allocation'] = ['batches', 'bpage', 'alloc'];
  RT_ALIAS.duplicates = ['candidates', 'clMain', 'dupes'];

  /* put a tab bar right under a page's heading */
  const withTabs = (html, bar) => { const t = document.createElement('template'); t.innerHTML = html; const h = t.content.querySelector('.fx-head');
    if (h) { h.insertAdjacentHTML('afterend', bar); return t.innerHTML; } return bar + html; };

  /* Batch Creation: Batch Creation · Batch Allocation on one page */
  const bcList = VIEWS.batches, bcAlloc = VIEWS['batch-allocation'];
  delete VIEWS['batch-allocation'];
  VIEWS.batches = () => {
    const canA = baCanAlloc() && can('batch-allocation'), t = S.tab.bpage === 'alloc' && canA ? 'alloc' : 'create';
    S.tab.bpage = t;
    if (t === 'create' && S.baShow) return bcList();        // the Create batch form keeps the whole page
    const wait = BATCHES.filter(b => baIsNew(b) && !baAllocated(b)).length;
    const items = [['create', 'Batch Creation'], ...(canA ? [['alloc', 'Batch Allocation', wait || null]] : [])];
    const bar = items.length > 1 ? tabsHTML(items, t, 'bpage', 'pad bp-tabs') : '';
    const html = t === 'alloc' ? bcAlloc().replace('<h1>Batch Allocation</h1>', '<h1>Batch Creation</h1>') : bcList();
    return withTabs(html, bar);
  };
  ACT.baAllocOpen = el => { closeAll(true); S.al = { show: 'all', q: el.dataset.id }; S.tab.bpage = 'alloc'; if (S.route === 'batches') rerender(); else go('batches'); };

  /* Candidate List: Candidate List · Duplicate Cases */
  const clView = VIEWS.candidates;
  VIEWS.candidates = () => {
    const canD = !isClient() && can('duplicates'), t = canD && S.tab.clMain === 'dupes' ? 'dupes' : 'list';
    S.tab.clMain = t;
    const n = dupReview().length;
    const bar = canD ? tabsHTML([['list', 'Candidate List', null], ['dupes', 'Duplicate Cases', n || null]], t, 'clMain', 'pad cl-maintabs') : '';
    if (t === 'list') return withTabs(clView(), bar);
    return `${head('Candidate List', 'Incoming records that may already exist. Compare them and decide.')}${bar}
      <div class="mb-shell cl-dupes ${S.mbM ? 'm-read' : 'm-list'}" style="--mbw:${S.mbW}px">${intakeDupes()}</div>`;
  };
  TAB_HANDLERS.clMain = () => { S.mbM = false; rerender(); scrollTo(0, 0); };
  TAB_HANDLERS.bpage = () => { S.baShow = false; rerender(); scrollTo(0, 0); };
}

/* pages that need at least one record: with an empty database (a new install) they show what to do first
   instead of failing. A failure with data present is not hidden. */
{
  const guard = (page, hasData, title, text, icon) => {
    const v = VIEWS[page]; if (!v) return;
    VIEWS[page] = () => { try { return v(); } catch (e) { if (hasData()) throw e; console.warn(`[square] ${page}: nothing to show yet`, e); return `${head(title, '')}${card('', empty(text[0], text[1], icon))}`; } };
  };
  const anyCase = () => CANDS.length > 0;
  guard('candidate', anyCase, 'Candidate case file', ['No candidates yet', 'Candidates appear here once they are created in Data Entry → Candidate Creation.'], 'users');
  guard('qc', anyCase, 'QC Verification', ['Nothing to review yet', 'Completed cases come here for quality control.'], 'clipboard-check');
  guard('reports', anyCase, 'Final Report Submission', ['No reports yet', 'Cases that pass QC are listed here for the final report.'], 'file-check-2');
  guard('intake', () => EMAILS.length > 0, 'Client email intake', ['No client emails yet', 'Emails from clients appear here.'], 'inbox');
  guard('checkforms', () => CLIENTS.length > 0 && CANDS.length > 0, 'Verification Checks', ['No candidates to fill checks for', 'Add a client in User Management → Client Master and create candidates first.'], 'square-check-big');
}

/* the create-candidate actions (newCand, goNewCandidate …) are in v2-batch-candidate.js */
