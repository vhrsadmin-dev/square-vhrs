/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Master Setup → User Management: one menu entry, four sections.
     Users                Internal staff
     Roles & Permissions  Roles · Permission matrix
     Team Changes         Temporary team changes (v2-teams-temp.js; was Operations → Team Changes)
     Client Master        Clients · Assigned checks · Escalation matrix · Escalations
   Team Changes has its own page permission ("team-changes"): Team Leads without User Management see only that section.
   Buttons on this page show their icon only; the name is the tooltip and is read by screen readers.
   Old links (/roles, /customers, /team-changes) open the matching section (UM_ALIAS in index.html). */

const UM_SECTIONS = [
  ['people', 'Users', 'users', 'Internal staff and their sign-in accounts.'],
  ['access', 'Roles & Permissions', 'key-round', 'What each role can open and do.'],
  ['teams', 'Team Changes', 'shuffle', 'Move a person to another team for set dates. Their own team comes back automatically.'],
  ['clients', 'Client Master', 'building-2', 'Clients, the checks assigned to each, and who is informed when something goes wrong.'],
];
const UM_USERS = ['users', 'User Management', 'user-cog', R_MGR];
/* the sections this person may open */
const umCan = sec => pageAllowed(sec === 'teams' ? RB_TEAMCH : UM_USERS);
const umSection = () => {
  if (!UM_SECTIONS.some(x => x[0] === S.tab.um)) S.tab.um = UM_ACCESS.includes(S.tab.users) ? 'access' : 'people';
  if (!umCan(S.tab.um)) S.tab.um = (UM_SECTIONS.find(x => umCan(x[0])) || UM_SECTIONS[0])[0];
  return S.tab.um;
};

/* icon-only buttons: every button with an icon loses its text; the text becomes title + aria-label */
function umIcons(root) {
  root.querySelectorAll('.btn').forEach(b => {
    const svg = b.querySelector('svg'), t = b.textContent.replace(/\s+/g, ' ').trim(); if (!svg || !t || b.classList.contains('keep-text')) return;
    const badge = b.querySelector('.tc-badge');
    b.title = b.title || t; b.setAttribute('aria-label', b.getAttribute('aria-label') || t);
    b.replaceChildren(...[svg, badge].filter(Boolean)); b.classList.add('icon', 'um-ib');
  });
}
VIEWS.users = () => {
  const sec = umSection(), meta = UM_SECTIONS.find(x => x[0] === sec), part = sec === 'clients' ? cmPart() : sec === 'teams' ? ttPart() : umUsersPart(sec);
  const openEsc = (typeof ESC !== 'undefined' && ESC.rows || []).filter(e => e.status === 'Open').length, badge = { people: USERS.length, access: null, teams: USERS.filter(u => u.tmpTeam).length || null, clients: openEsc || null };
  const bar = `<div class="um-secs" role="tablist" aria-label="User Management sections">${UM_SECTIONS.filter(x => umCan(x[0])).map(([k, l, i]) =>
    `<button type="button" role="tab" aria-selected="${k === sec}" class="${k === sec ? 'on' : ''}" data-act="umSec" data-v="${k}">${ic(i, 'sm')}<span>${l}</span>${badge[k] != null ? `<em class="${k === 'clients' && openEsc ? 'bad' : ''}">${badge[k]}</em>` : ''}</button>`).join('')}</div>`;
  const t = document.createElement('template'); t.innerHTML = `${head('User Management', meta[3], part.add)}${bar}${part.html}`;
  umIcons(t.content); return t.innerHTML;
};
NAV_DESC.users = '';   // the description follows the open section

ACT.umSec = el => { if (el.dataset.v === S.tab.um) return; S.tab.um = el.dataset.v; rerender(); };
/* parts painted later (table tools, lists loaded from the server) */
new MutationObserver(() => { if (S.route === 'users') { const m = document.getElementById('main'); if (m) umIcons(m); } }).observe(document.body, { childList: true, subtree: true });
