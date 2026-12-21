/* Menu order (December 2026) — the daily workflow comes first:
     Dashboard
     Inbox
     Batch Creation  →  Batch Creation · Batch Allocation (#batch-allocation)
     Data Entry  →  Candidate Creation (#candidate-creation) · Verification Checks (#checkforms)
     Document Collection
     … then Case Management, Operations, Quality & Reports, Master Setup as before.
   Candidates (candidates) are created only in Data Entry → Candidate Creation. The other "New candidate" buttons
   (Dashboard, Candidate List, Client Data, Inbox header, quick-add, command palette, N shortcut) are gone.
   Loaded after every other module, because v2-zoho.js and v2-vendors.js change NAV first. */
{
  const take = id => { for (const g of NAV) { const i = g.items.findIndex(x => x[0] === id); if (i >= 0) return g.items.splice(i, 1)[0]; } return null; };
  const takeMore = id => { const g = NAV_MORE[0], i = g ? g.items.findIndex(x => x[0] === id) : -1; return i >= 0 ? g.items.splice(i, 1)[0] : null; };

  const inbox = take('inbox'), batches = take('batches'), forms = take('checkforms'), docs = take('collection');
  takeMore('newcase');        // the old New BGV Case wizard is retired from the menu: candidates are created in Data Entry
  for (let i = NAV.length - 1; i >= 0; i--) if (!NAV[i].items.length) NAV.splice(i, 1);   // the old "Inbox" group is now empty

  const groups = [
    inbox && { g: 'Inbox', items: [inbox] },
    batches && { g: 'Batch Creation', items: [[batches[0], 'Batch Creation', batches[2], batches[3]], ['batch-allocation', 'Batch Allocation', 'git-branch-plus', BA_ALLOC_ROLES]] },
    { g: 'Data Entry', items: [['candidate-creation', 'Candidate Creation', 'user-plus', BA_CREATE_ROLES], ...(forms ? [['checkforms', 'Verification Checks', forms[2], forms[3]]] : [])] },
    docs && { g: 'Document Collection', items: [[docs[0], docs[1], docs[2], docs[3]]] },   // no fixed count badge
  ].filter(Boolean);
  const at = NAV.findIndex(g => g.g === 'Dashboard') + 1;      // right under the Dashboard
  NAV.splice(at, 0, ...groups);

  Object.assign(NAV_ICON, { Inbox: 'inbox', 'Batch Creation': 'layers', 'Data Entry': 'square-check-big', 'Document Collection': 'folder-kanban' });
  Object.assign(BNAV_SHORT, { 'Batch Creation': 'Batches', 'Data Entry': 'Data Entry', 'Document Collection': 'Documents' });
  Object.assign(BNAV_TINY, { Batches: 'Batches', 'Data Entry': 'Entry', Documents: 'Docs' });
  delete NAV_PARENT.newcase;                                   // Candidate Creation is a menu entry of its own now

  TITLES.batches = ['Batch Creation', ''];
  TITLES['candidate-creation'] = ['Candidate Creation', 'Data Entry'];
  TITLES.checkforms = ['Verification Checks', 'Data Entry'];
  TITLES.collection = ['Document Collection', ''];
  TITLES['batch-allocation'] = ['Batch Allocation', 'Batch Creation'];
  NAV_DESC['batch-allocation'] = 'Allocate each batch to the person who creates its candidates and collects the documents.';
  NAV_DESC.collection = 'Pick the customer and batch. Each candidate’s list of documents comes from the checks of that customer and batch.';
  NAV_DESC['candidate-creation'] = 'Batch List · open an allocated batch to create its candidates.';
  NAV_DESC.checkforms = 'Pick a client, batch and candidate, then fill each check the client has. The checks follow the client’s setup in Client Master.';
}

/* the create-candidate actions (newCand, goNewCandidate …) are in v2-batch-candidate.js */
