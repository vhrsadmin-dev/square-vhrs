/* Operations → Verification team pages (Address / Employment / Education / Checks Team), candidate-wise.
   Step 1: every candidate with open checks for this team, one row per candidate.
   Step 2: open a candidate → that candidate's checks for this team on the left, the selected check's workbench on the right. */

/* the team's checks, grouped by candidate (candidates still in the Verification stage with at least one open check) */
const vCandList = team => {
  const out = [];
  CANDS.forEach(c => {
    if (c.group !== 'Verification') return;
    const ks = c.checks.filter(k => catBy(k.code)?.teams.includes(team));
    const open = ks.filter(k => stBy(k.status).g !== 'Terminal');
    if (!open.length) return;
    const worst = open.reduce((a, k) => (k.pct > a.pct ? k : a), open[0]);
    out.push({
      id: c.id, name: c.name, client: c.client, clientName: (clientBy(c.client) || {}).name || c.client, cand: c,
      checks: ks, open: open.length, done: ks.length - open.length,
      worst: worst.pct, status: worst.status, labels: open.map(k => k.label),
      due: Math.max(...open.map(k => +k.tat || 0)),
    });
  });
  return out.sort((a, b) => b.worst - a.worst);
};

VIEWS.verification = () => {
  const team = CHECK_TEAMS.find(t => t.id === S.tab.vteam) || CHECK_TEAMS[0];
  const list = vCandList(team.id);
  const cand = S.vcand && CANDS.find(c => c.id === S.vcand);
  const acts = btn('Request third-party', { ic: 'send', act: 'go', data: 'data-r="thirdparty"' });

  /* step 1 · candidates */
  if (!cand) {
    const nChecks = list.reduce((n, r) => n + r.open, 0);
    return `${head(team.name, `${team.d}. Pick a candidate to work on their checks. Results go to QC once every check on the case is complete.`, acts)}
    <div class="grid g4 u-mb-14px">${[['Candidates', list.length, 'users'], ['Open checks', nChecks, 'list-checks'], ['At risk', list.filter(r => r.worst >= 70 && r.worst < 100).length, 'triangle-alert'], ['Breached', list.filter(r => r.worst >= 100).length, 'alarm-clock']].map(([l, v, i]) => `<div class="mini-stat"><span>${ic(i, 'sm')} ${l}</span><b>${v}</b></div>`).join('')}</div>
    ${list.length ? table(`vcand-${team.id}`, { key: 'id', rows: list, open: 'vOpenCand', sort: 'worst', dir: -1, ps: 25,
      filters: [{ k: 'clientName', l: 'Client', opts: [...new Set(list.map(r => r.clientName))].sort() }, { k: 'status', l: 'Status', opts: [...new Set(list.map(r => r.status))].sort() }],
      cols: [
        { k: 'name', l: 'Candidate', r: r => person(r.name, r.clientName) },
        { k: 'open', l: 'Open checks', cls: 'num', r: r => `<b>${r.open}</b>${r.done ? `<span class="faint tiny"> · ${r.done} done</span>` : ''}` },
        { k: 'labels', l: 'Checks', sort: false, r: r => `<div class="row tight" style="flex-wrap:wrap;gap:4px">${r.labels.slice(0, 3).map(l => `<span class="tag">${esc(l)}</span>`).join('')}${r.labels.length > 3 ? `<span class="faint tiny">+${r.labels.length - 3} more</span>` : ''}</div>`, sv: r => r.labels.join(' ') },
        { k: 'status', l: 'Most urgent status', r: r => chip(r.status) },
        { k: 'worst', l: 'SLA used', r: r => `<div style="width:120px">${sla(r.worst)}</div>`, sv: r => r.worst },
        { k: 'act', l: '', sort: false, r: r => btn('Open checks', { c: 'xs', ic: 'arrow-right', act: 'vOpenCand', data: `data-id="${r.id}"` }) },
      ] }) : card('', empty('No open checks', `The ${team.name} has nothing waiting.`, 'circle-check'))}`;
  }

  /* step 2 · one candidate's checks for this team */
  if (!(S.vsel instanceof Set) || S.vselFor !== cand.id) { S.vsel = new Set(); S.vselFor = cand.id; }
  const mine = cand.checks.filter(k => catBy(k.code)?.teams.includes(team.id));
  const cur = mine.find(k => k.id === S.vt) || mine.find(k => stBy(k.status).g !== 'Terminal') || mine[0];
  const cl = clientBy(cand.client) || {};
  const m = cur && [vType(cur), `${esc(cur.label)}${cur.detail ? ` · ${esc(cur.detail)}` : ''}`, esc(cand.name), cur.pct, cur.status, cur.id, cur.tat];
  return `${head(team.name, `${team.d}.`, `${btn('All candidates', { ic: 'arrow-left', act: 'vBackCands' })}${acts}`)}
  <div class="card u-mb-14px"><div class="card-b row between" style="flex-wrap:wrap;gap:12px">
    <div class="row">${av(cand.name)}<div><h2 style="font-size:18px">${esc(cand.name)}</h2><p class="muted small">${esc(cl.name || cand.client)} · ${mine.length} ${mine.length === 1 ? 'check' : 'checks'} for the ${esc(team.name)}</p></div></div>
    <div class="row tight">${chip(cand.status)}${btn('Open case file', { c: 'sm', ic: 'folder', act: 'openCand', data: `data-id="${cand.id}"` })}</div>
  </div></div>
  ${cur ? `<div class="grid" style="grid-template-columns:minmax(250px,330px) minmax(0,1fr)" id="vgrid">
   <div class="card" style="overflow:hidden;align-self:start"><div class="card-h"><div><h3>Checks</h3><p>${mine.filter(k => stBy(k.status).g !== 'Terminal').length} open${S.vsel.size ? ` · ${S.vsel.size} selected` : ''}</p></div>${btn('Assign to vendor', { c: 'xs', ic: 'truck', act: 'vaAssign', dis: !S.vsel.size, title: S.vsel.size ? '' : 'Tick the checks to send to a vendor' })}</div>
    <div class="list vq">${mine.map(k => { const va = vaForCheck(k.id), can = !va && stBy(k.status).g !== 'Terminal';
      return `<div class="li" data-act="selCheck" data-v="${k.id}" style="cursor:pointer;${k === cur ? 'background:var(--accent-soft)' : ''}">${can ? `<input type="checkbox" class="v-pick" data-act="vSelToggle" data-v="${k.id}" ${S.vsel.has(k.id) ? 'checked' : ''} aria-label="Select ${esc(k.label)}" style="accent-color:var(--accent);width:16px;height:16px;flex:none">` : '<span style="width:16px;flex:none"></span>'}<div class="meta"><b>${esc(k.label)}</b>${k.detail ? `<small>${esc(k.detail)}</small>` : ''}<div class="u-mt-6px row tight" style="flex-wrap:wrap">${chip(k.status)}${va ? tchip(`With ${va.vendorName.split(' ')[0]} · ${va.status}`, 'teal') : ''}</div></div><div style="width:64px">${bar(Math.min(k.pct, 100), slaTone(k.pct))}<span class="tiny faint">${k.pct}%</span></div></div>`; }).join('')}</div></div>
   <div>${vaForCheck(cur.id) ? (a => `<div class="callout u-mb-14px">${ic('truck')}<div class="grow"><b>This check is with ${esc(a.vendorName)}</b> · ${esc(a.status)} · due ${vaDay(a.due)}${vaOverdue(a) ? ' · overdue' : ''}</div>${btn('Open assignment', { c: 'xs', act: 'vaOpen', data: `data-id="${a.id}"` })}</div>`)(vaForCheck(cur.id)) : ''}${({ EMP: vEmp, EMP2: vEmp, EDU: vEdu, PAN: vPan, ADDR: vAddr, COURT: vCourt, GEN: vGen }[m[0]] || vGen)(m)}</div>
  </div>` : card('', empty('No checks for this team', `${esc(cand.name)} has no ${esc(team.name)} checks.`, 'circle-check'))}`;
};
ACT.vSelToggle = el => { S.vsel.has(el.dataset.v) ? S.vsel.delete(el.dataset.v) : S.vsel.add(el.dataset.v); rerender(); };
ACT.vOpenCand = el => { S.vcand = el.dataset.id; S.vt = null; rerender(); window.scrollTo(0, 0); };
ACT.vBackCands = () => { S.vcand = null; S.vt = null; rerender(); };
/* switching team (menu) starts again at the candidate list */
(() => {
  const goPrev = ACT.go;
  ACT.go = el => { if (el && el.dataset && el.dataset.r && el.dataset.r.startsWith('vf-')) S.vcand = null; return goPrev(el); };
  window.addEventListener('hashchange', () => { if (/^#?vf-/.test(location.hash)) S.vcand = null; });
})();
