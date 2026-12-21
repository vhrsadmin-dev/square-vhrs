/* Master Setup → User Management: one menu entry, three sections, each with its own tabs.
     Users                Internal users · Client users · Teams
     Roles & Permissions  Roles · Permission matrix · Pending changes · Access review
     Client Master        Clients · Assigned checks · Escalation matrix · Escalations
   The Add button in the page heading follows the selected section and tab.
   Old links (#roles, #customers) open the matching section (UM_ALIAS in index.html). */

const UM_SECTIONS = [
  ['people', 'Users', 'users', 'Internal staff, client portal users and teams.'],
  ['access', 'Roles & Permissions', 'key-round', 'What each role can do. Permission changes need a second person’s approval.'],
  ['clients', 'Client Master', 'building-2', 'Clients, the checks assigned to each, and who is informed when something goes wrong.'],
];
const umSection = () => {
  if (!UM_SECTIONS.some(x => x[0] === S.tab.um)) S.tab.um = UM_ACCESS.includes(S.tab.users) ? 'access' : 'people';
  return S.tab.um;
};

VIEWS.users = () => {
  const sec = umSection(), meta = UM_SECTIONS.find(x => x[0] === sec);
  const part = sec === 'clients' ? cmPart() : umUsersPart(sec);
  const pend = PERM_PENDING.filter(p => p.st === 'Pending').length, openEsc = (typeof ESC !== 'undefined' && ESC.rows || []).filter(e => e.status === 'Open').length;
  const badge = { people: USERS.length, access: pend || null, clients: openEsc || null };
  const bar = `<div class="um-secs" role="tablist" aria-label="User Management sections">${UM_SECTIONS.map(([k, l, i]) =>
    `<button type="button" role="tab" aria-selected="${k === sec}" class="${k === sec ? 'on' : ''}" data-act="umSec" data-v="${k}">${ic(i, 'sm')}<span>${l}</span>${badge[k] != null ? `<em class="${k === 'clients' && openEsc ? 'bad' : ''}">${badge[k]}</em>` : ''}</button>`).join('')}</div>`;
  return `${head('User Management', meta[3], part.add)}${bar}${part.html}`;
};
NAV_DESC.users = '';   // the description follows the open section

ACT.umSec = el => {
  const v = el.dataset.v; if (v === S.tab.um) return;
  S.tab.um = v;
  if (v === 'access' && !UM_ACCESS.includes(S.tab.users)) S.tab.users = 'roles';
  if (v === 'people' && !UM_PEOPLE.includes(S.tab.users)) S.tab.users = 'users';
  rerender();
};
