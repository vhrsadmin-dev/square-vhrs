/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Pages added with the six-module menu: Client Data · Suggestion & Negative Intimation · Additional Cost · TAT Master */
const pgLoad = (k, d) => { try { return JSON.parse(SQ_STORE.getItem(k)) || d; } catch (e) { return d; } };
const pgSave = (k, v) => { try { SQ_STORE.setItem(k, JSON.stringify(v)); } catch (e) { toast('Could not save — browser storage is full', 'bad'); } };

/* ---------- Case Management → Client Data: what clients sent us, and how ---------- */
const CD_SRC = { 'F1 Email': 'Email', 'F2 Details only': 'Details only', 'F3 Client portal': 'Client portal', 'F3 Excel upload': 'Excel upload', 'F4 Internal': 'Internal entry' };
VIEWS.clientdata = () => {
  const rows = CANDS.map(c => ({ ...c, via: CD_SRC[c.source] || c.source }));
  return `${head('Client Data', 'Candidate details received from clients, how they arrived and how many documents are in. New candidates are created in Data Entry → Candidate Creation.')}
  ${table('cdata', { key: 'id', rows, open: 'openCand', sort: 'created', dir: -1,
    filters: [{ k: 'client', l: 'Client', opts: CLIENTS.map(c => c.code) }, { k: 'via', l: 'Received by', opts: [...new Set(rows.map(r => r.via))].sort() }],
    cols: [{ k: 'name', l: 'Candidate', r: c => person(c.name, c.id) }, { k: 'client', l: 'Client', r: c => `<span class="tag">${c.client}</span>` }, { k: 'via', l: 'Received by' }, { k: 'created', l: 'Received on', r: c => `<span class="nowrap">${fmtD(c.created)}</span>`, sv: c => +c.created },
      { k: 'mobile', l: 'Mobile no.', r: c => `<span class="nowrap">${esc(c.mobile)}</span>` }, { k: 'email', l: 'Email', r: c => `<span class="small">${esc(c.email)}</span>` }, { k: 'docPct', l: 'Documents', r: c => `${c.docPct}%`, cls: 'num' }, { k: 'status', l: 'Status', r: c => chip(c.status) }] })}`;
};

/* ---------- Operations → Suggestion & Negative Intimation ---------- */
const SNI_KEY = 'sq.intimation.v1', SNI = pgLoad(SNI_KEY, {});
const SNI_TYPE = { 'Verified – Discrepancy': 'Suggestion', 'Unable to Verify': 'Suggestion', Negative: 'Negative Intimation' };
const sniRows = () => CANDS.flatMap(c => c.checks.filter(k => SNI_TYPE[k.status]).map(k => ({ id: k.id, cand: c.id, name: c.name, client: c.client, check: k.label, found: k.status, type: SNI_TYPE[k.status], reply: (SNI[k.id] || {}).reply || 'Not informed', note: (SNI[k.id] || {}).note || '' })));
VIEWS.suggestion = () => `${head('Suggestion & Negative Intimation', 'Checks with a discrepancy or a negative result. Inform the client, then record their decision.')}
  ${table('sni', { key: 'id', rows: sniRows(),
    filters: [{ k: 'type', l: 'Type', opts: ['Suggestion', 'Negative Intimation'] }, { k: 'client', l: 'Client', opts: CLIENTS.map(c => c.code) }, { k: 'reply', l: 'Client reply', opts: ['Not informed', 'Awaiting reply', 'Proceed', 'Re-verify', 'Stop the case'] }],
    cols: [{ k: 'name', l: 'Candidate', r: r => person(r.name, `${r.cand} · ${r.client}`) }, { k: 'check', l: 'Check' }, { k: 'type', l: 'Type', r: r => tchip(r.type, r.type === 'Suggestion' ? 'info' : 'bad') }, { k: 'found', l: 'Result', r: r => chip(r.found) },
      { k: 'reply', l: 'Client reply', r: r => `<span ${r.note ? `title="${esc(r.note)}"` : ''}>${tchip(r.reply, r.reply === 'Not informed' ? 'warn' : r.reply === 'Awaiting reply' ? 'pause' : 'ok')}</span>` },
      { k: 'act', l: '', sort: false, r: r => r.reply === 'Not informed' ? btn('Inform client', { c: 'xs', act: 'sniInform', data: `data-id="${r.id}"` }) : btn(r.reply === 'Awaiting reply' ? 'Record reply' : 'Change reply', { c: 'xs', act: 'sniReply', data: `data-id="${r.id}"` }) }] })}`;
ACT.sniInform = el => {
  const r = sniRows().find(x => x.id === el.dataset.id), cl = clientBy(r.client);
  modal(`Inform client · ${esc(r.type)}`, `<div class="col u-gap-10px">${field('To', inp({ id: 'sniTo', v: cl.email }))}${field('Message', ta({ id: 'sniMsg', v: `Dear ${cl.spoc},\n\n${r.check} for ${r.name} (${r.cand}) has the result: ${r.found}.\n\nPlease tell us whether to proceed, re-verify or stop the case.` }))}</div>`,
    { ok: 'Mark as informed', onOk: () => { SNI[r.id] = { reply: 'Awaiting reply' }; pgSave(SNI_KEY, SNI); rerender(); toast(`${esc(r.name)} · waiting for the client’s reply`); ntSni(r, '', $('#sniMsg').value.trim()); } });
};
ACT.sniReply = el => {
  const r = sniRows().find(x => x.id === el.dataset.id);
  modal('Record client reply', `<div class="col u-gap-10px">${field('Decision', sel(['Proceed', 'Re-verify', 'Stop the case'], { id: 'sniDec', v: r.reply }))}${field('Note', ta({ id: 'sniNote', v: r.note, ph: 'e.g. Email from the client on 24 Nov' }))}</div>`,
    { sub: `${esc(r.name)} · ${esc(r.check)}`, ok: 'Save reply', onOk: () => { SNI[r.id] = { reply: $('#sniDec').value, note: $('#sniNote').value.trim() }; pgSave(SNI_KEY, SNI); rerender(); toast('Client reply saved'); ntSni(r, $('#sniDec').value, $('#sniNote').value.trim()); } });
};

/* ---------- Operations → Additional Cost (adds to the same list Billing uses) ---------- */
const AC_KEY = 'sq.addcost.v1', AC = pgLoad(AC_KEY, []);
PASS_THRU.unshift(...AC);
VIEWS.addcost = () => `${head('Additional Cost', 'Extra fees paid for a check, such as university, courier, field or lab charges. They are added to the client’s invoice.', btn('Add cost', { c: 'primary', ic: 'plus', act: 'acNew' }))}
  ${table('acost', { key: 'id', rows: PASS_THRU.map(([cand, check, payee, amount, proof, inv], i) => ({ id: 'AC' + i, cand, check, payee, amount, proof, inv, st: inv === 'Pending' ? 'Not invoiced' : 'Invoiced' })),
    filters: [{ k: 'st', l: 'Invoice', opts: ['Not invoiced', 'Invoiced'] }],
    cols: [{ k: 'cand', l: 'Candidate', r: r => `<b>${esc(r.cand)}</b>` }, { k: 'check', l: 'Check', r: r => esc(r.check) }, { k: 'payee', l: 'Paid to', r: r => esc(r.payee) }, { k: 'amount', l: 'Amount', r: r => inr(r.amount), cls: 'num' }, { k: 'proof', l: 'Proof', r: r => esc(r.proof) }, { k: 'appr', l: 'Client approval', sort: false, r: r => ntCostCell(r) }, { k: 'inv', l: 'Invoice', r: r => r.inv === 'Pending' ? tchip('Not invoiced', 'warn') : `<span class="nowrap">${esc(r.inv)}</span>` }] })}`;
ACT.acNew = () => modal('Add cost', `<div class="form-grid">${field('Candidate', sel(CANDS.map(c => [c.name, `${c.name} · ${c.id}`]), { id: 'acCand' }), { req: true })}${field('Check', sel(CATALOG.map(k => k.name), { id: 'acChk' }), { req: true })}${field('Paid to', inp({ id: 'acPayee', ph: 'e.g. Anna University' }), { req: true })}${field('Amount (₹)', inp({ id: 'acAmt', t: 'number' }), { req: true })}${field('Proof', inp({ id: 'acProof', ph: 'e.g. Fee receipt' }))}</div><p class="small" id="acErr" role="alert" style="color:var(--bad);margin-top:10px"></p>`,
  { foot: '<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="acSave">Add cost</button>' });
ACT.acSave = () => {
  const p = $('#acPayee').value.trim(), a = +$('#acAmt').value;
  if (!p || !(a > 0)) { $('#acErr').textContent = !p ? 'Enter who was paid.' : 'Enter an amount above 0.'; $(!p ? '#acPayee' : '#acAmt').focus(); return; }
  const row = [$('#acCand').value, $('#acChk').value, p, a, $('#acProof').value.trim() || '—', 'Pending'];
  AC.unshift(row); PASS_THRU.unshift(row); pgSave(AC_KEY, AC); closeAll(); rerender(); toast(`${inr(a)} added for ${esc(row[0])}`); ntCostNew(row); rerender();
};

/* ---------- Master Setup → TAT Master (working days come from each check master) ---------- */
VIEWS.tat = () => `${head('TAT Master', 'Working days allowed for each check. A case is due when its slowest check is due.', btn('SLA rules', { ic: 'sliders-horizontal', act: 'slaRules' }))}
  ${table('tatm', { key: 'code', rows: CATALOG.map(k => ({ ...k, team: k.teams.map(t => catTeam(t).name).join(', ') || 'Not assigned' })), ps: 50,
    filters: [{ k: 'team', l: 'Team', opts: CHECK_TEAMS.map(t => t.name), fn: (r, v) => r.team.includes(v) }],
    cols: [{ k: 'name', l: 'Check', r: k => `<b>${esc(k.name)}</b>` }, { k: 'team', l: 'Team' }, { k: 'tatd', l: 'Working days', r: k => esc(k.tat), cls: 'num' }, { k: 'act', l: '', sort: false, r: k => btn('Edit', { c: 'xs', ic: 'pencil', act: 'catEdit', data: `data-code="${k.code}"` }) }] })}`;
