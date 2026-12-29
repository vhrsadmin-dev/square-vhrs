/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Mailbox → Zoho Mail: each signed-in person's own Zoho mailbox inside Square.
   - Every person sets up their own mailbox (Settings): Zoho email + app password (IMAP/SMTP), or Zoho OAuth with
     their own API client. Secrets are encrypted on the server and never sent back to the browser.
   - The server copies every folder (received and sent mail, attachments) into MySQL and keeps it up to date in the
     background; this page reads from MySQL, so it is fast and works with the whole history.
   - Reply, reply all, forward and new emails are sent from the person's own Zoho account.
   - "Edit copy" keeps an edited copy in Square; the stored email is never changed.
   - Email HTML is untrusted: it is cleaned (DOMPurify) and shown in a sandboxed frame without scripts; pictures from
     outside senders are not loaded. */

Object.assign(ICONS, {
  'mail-open': '<path d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6Z" /> <path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10" />',
  forward: '<polyline points="15 17 20 12 15 7" /> <path d="M4 18v-2a4 4 0 0 1 4-4h12" />',
  unplug: '<path d="m19 5 3-3" /> <path d="m2 22 3-3" /> <path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z" /> <path d="M7.5 13.5 10 11" /> <path d="M10.5 16.5 13 14" /> <path d="m12 6 6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z" />',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />',
  'bell-ring': '<path d="M10.268 21a2 2 0 0 0 3.464 0" /> <path d="M22 8c0-2.3-.8-4.3-2-6" /> <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" /> <path d="M4 2C2.8 3.7 2 5.7 2 8" />',
});

const ZM = {
  cfg: null, st: null, folders: null, removed: 0, box: 'inbox', view: 'threads', q: '', unreadOnly: false, attachOnly: false, page: 1,
  list: null, listErr: '', sel: null, read: null, readErr: '', checked: new Set(), open: new Set(), showOrig: new Set(), timer: null, rev: null, loadingList: false, contacts: new Set(),
};
const zmApi = (p, o) => SQ_BRIDGE.api(p, o);
const zmT = s => (s ? new Date(String(s).replace(' ', 'T') + 'Z') : null);
const zmWhen = s => { const d = zmT(s); if (!d) return ''; const n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : d.getFullYear() === n.getFullYear() ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }); };
const zmFull = s => { const d = zmT(s); return d ? d.toLocaleString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; };
const zmAgo = s => { const d = zmT(s); if (!d) return 'never'; const m = Math.round((Date.now() - d) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : zmWhen(s); };
const zmSize = n => (n == null ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const zmNum = n => Number(n || 0).toLocaleString('en-IN');
const zmIsRoute = () => S.route === 'inbox' || S.route === 'zohomail' || S.route === 'mailview';   // (was calling itself — crashed after sending from other pages)
const zmMounted = () => zmIsRoute() && !!$('#zmRoot');
const zmDir = d => `<span class="zm-dir ${d}" title="${d === 'out' ? 'Sent by you' : 'Received'}">${ic(d === 'out' ? 'arrow-up-right' : 'arrow-down-right')}</span>`;

/* ---------------------------------------------------------------- data */
async function zmLoadAll() {
  try {
    const [cfg, st] = await Promise.all([zmApi('/mailbox/config'), zmApi('/mailbox/status')]);
    ZM.cfg = cfg; ZM.st = st; zmSyncFrom();
    if (st.configured) { await zmLoadFolders(); await zmLoadList(); }
  } catch (e) { ZM.cfg = ZM.cfg || { error: e.message }; ZM.st = ZM.st || { configured: false }; }
  if (zmIsRoute()) rerender();
  zmPoll();
}
async function zmLoadFolders() {
  try { const r = await zmApi('/mailbox/folders'); ZM.folders = r.rows; ZM.removed = r.removed; ZM.previous = r.previous || 0; } catch (e) { ZM.folders = ZM.folders || []; }
}
function zmQuery() {
  const p = new URLSearchParams({ box: ZM.box, view: ZM.view, page: ZM.page, size: 50 });
  if (ZM.q.trim()) p.set('q', ZM.q.trim());
  if (ZM.unreadOnly) p.set('unread', '1');
  if (ZM.attachOnly) p.set('attach', '1');
  return p.toString();
}
async function zmLoadList(keep) {
  ZM.loadingList = true; if (!keep) { ZM.list = null; zmPaint('list'); }
  const q = zmQuery();
  try {
    const r = await zmApi(`/mailbox/messages?${q}`);
    if (q !== zmQuery()) return;   // a newer request is on its way
    ZM.list = r; ZM.listErr = '';
    r.rows.forEach(m => { if (m.dir === 'in' && m.fromAddr) ZM.contacts.add(m.fromName ? `${m.fromName} <${m.fromAddr}>` : m.fromAddr); });
  } catch (e) { ZM.listErr = e.message; ZM.list = ZM.list || { rows: [], total: 0, page: 1, size: 50 }; }
  finally { ZM.loadingList = false; }
  zmPaint('list');
}
async function zmLoadReader() {
  const s = ZM.sel; if (!s) return;
  try {
    const r = s.thread ? await zmApi(`/mailbox/threads/${s.thread}`) : { messages: [await zmApi(`/mailbox/messages/${s.id}`)] };
    if (ZM.sel !== s) return;
    ZM.read = r; ZM.readErr = '';
    const msgs = r.messages;
    if (!ZM.open.size || !msgs.some(m => ZM.open.has(m.id))) { ZM.open = new Set(msgs.filter(m => !m.read).map(m => m.id)); ZM.open.add(msgs[msgs.length - 1].id); }
    /* opening marks it read — here and in Zoho */
    const unread = msgs.filter(m => !m.read && !m.removed).map(m => m.id);
    if (unread.length) zmApi('/mailbox/messages/flags', { method: 'POST', body: { ids: unread, read: true } }).then(x => { if (x.warning) toast(esc(x.warning), 'warn'); zmLoadFolders().then(() => zmPaint('rail')); }).catch(() => {});
    msgs.forEach(m => { m.read = true; });
    const row = (ZM.list?.rows || []).find(x => (s.thread ? x.thread === s.thread : x.id === s.id)); if (row) { row.read = true; row.unread = 0; zmPaint('list'); }
  } catch (e) { ZM.readErr = e.message; ZM.read = null; }
  zmPaint('reader');
}

/* status polling: every 15 s (3 s while importing); new mail refreshes the list in place */
function zmPoll() {
  clearTimeout(ZM.timer);
  ZM.timer = setTimeout(async () => {
    if (!zmIsRoute()) { ZM.timer = null; return; }
    if (!document.hidden && ZM.st?.configured) {
      try {
        const st = await zmApi('/mailbox/status'), changed = st.rev !== ZM.st.rev;
        ZM.st = st; zmPaint('status');
        if (changed) { await zmLoadFolders(); zmPaint('rail'); if (ZM.page === 1 && !ZM.checked.size) await zmLoadList(true); }
      } catch (e) { /* offline for a moment: try again next time */ }
    }
    zmPoll();
  }, ZM.st?.status === 'running' ? 3000 : 15000);
}

/* ---------------------------------------------------------------- pieces of the page (repainted separately) */
function zmStatusHtml() {
  const st = ZM.st || {}, cfg = ZM.cfg?.config || {};
  const who = `${ic('mail', 'sm')} <b>${esc(st.email || cfg.email || '')}</b> <span class="faint">· ${st.mode === 'api' ? 'Zoho OAuth' : 'app password'}</span>`;
  let line;
  if (st.status === 'running') {
    const p = st.progress, pct = p && p.total ? Math.min(100, Math.round((p.done / p.total) * 100)) : null;
    line = `<div class="callout">${ic('refresh-cw')}<div class="grow small"><b>Updating from Zoho…</b> ${p ? `${esc(p.folder)}${p.total ? ` — ${zmNum(p.done)} of ${zmNum(p.total)} to fetch` : ` — ${zmNum(p.done)} checked`}${p.added ? ` · ${zmNum(p.added)} new stored` : ''}` : ''}${pct != null ? `<div class="zm-prog"><i style="width:${pct}%"></i></div>` : ''}</div></div>`;
  } else if (st.status === 'connect') {
    line = `<div class="callout warn">${ic('plug')}<div class="grow small"><b>Your Zoho account isn’t connected yet.</b> ${st.lastError ? `The last attempt didn’t work: ${esc(st.lastError)}` : 'Click Connect Zoho and sign in to Zoho once; your emails are fetched right after.'}</div>${btn('Connect Zoho', { c: 'sm primary', ic: 'plug', act: 'zsConnect' })}${btn('Settings', { c: 'sm', act: 'zmSettings' })}</div>`;
  } else if (st.status === 'auth') {
    line = `<div class="callout bad">${ic('key-round')}<div class="grow small"><b>Square couldn’t sign in to your Zoho mailbox.</b> ${esc(st.lastError || '')} Automatic sync tries again every hour.</div>${st.mode === 'api' ? btn('Connect Zoho', { c: 'sm', ic: 'plug', act: 'zsConnect' }) : ''}${btn('Update settings', { c: 'sm', act: 'zmSettings' })}</div>`;
  } else if (st.status === 'error') {
    line = `<div class="callout warn">${ic('triangle-alert')}<div class="grow small"><b>Last sync didn’t finish:</b> ${esc(st.lastError || '')} Square tries again automatically.</div>${btn('Try now', { c: 'sm', act: 'zmSync' })}${btn('Settings', { c: 'sm', act: 'zmSettings' })}</div>`;
  } else if (st.status === 'new') {
    line = `<div class="callout">${ic('clock')}<div class="small">Waiting for the first sync…</div></div>`;
  } else line = '';
  const alerts = 'Notification' in window && Notification.permission === 'default' ? ` <button class="btn sm ghost" data-act="znDesktop" style="margin-left:6px">${ic('bell-ring', 'sm')}Turn on desktop alerts</button>` : '';
  return `<div class="row between u-mb-14px" style="flex-wrap:wrap;gap:8px"><p class="small muted">${who}${alerts}</p><p class="tiny faint">${zmNum(st.total)} email${st.total === 1 ? '' : 's'} stored · ${st.syncEnabled ? `synced ${zmAgo(st.lastOkAt)}, every ${st.syncMinutes} min` : '<b>automatic sync is off</b>'}</p></div>${line ? `<div class="u-mb-14px">${line}</div>` : ''}`;
}
/* folder bar (old Inbox design: icons, counts, labels as tooltips) */
const ZM_KIND_IC = { inbox: 'inbox', sent: 'send', junk: 'shield-alert', trash: 'trash-2', archive: 'archive', other: 'folder' };
function zmRailHtml() {
  const F = ZM.folders || [], inbox = F.find(f => f.kind === 'inbox');
  const unreadAll = F.filter(f => !['junk', 'trash', 'sent'].includes(f.kind)).reduce((n, f) => n + f.unread, 0);
  const fb = (box, label, icon, n, tone = '') => { const on = ZM.box === String(box); return `<button class="mb-f ${on ? 'on' : ''}" data-act="zmBox" data-box="${box}" aria-pressed="${on}" aria-label="${esc(label)}${n ? ` (${n})` : ''}" data-tip="${esc(label)}">${ic(icon)}<span>${esc(label)}</span>${n ? `<em class="${tone}">${n > 999 ? '999+' : n}</em>` : ''}</button>`; };
  const other = F.filter(f => f.synced && !['inbox', 'sent'].includes(f.kind));
  const st = ZM.st || {}, dot = st.status === 'ok' ? '' : st.status === 'running' || st.status === 'new' ? 'run' : 'bad';
  const tip = st.status === 'running' ? 'Updating from Zoho…' : st.status === 'ok' ? `Synced ${zmAgo(st.lastOkAt)} · ${esc(st.email || '')}` : esc(st.lastError || 'Not synced');
  return `<div class="mb-g">${fb('inbox', 'Inbox', 'inbox', inbox ? inbox.unread : 0)}${fb('sent', 'Sent', 'send', 0)}${fb('all', 'All mail', 'mail', unreadAll)}${fb('unread', 'Unread', 'mail-open', 0)}${fb('flagged', 'Favourites', 'star', 0)}</div>
    <div class="mb-g">${other.map(f => f.kind === 'other' || f.kind === 'archive' ? `<div class="mb-fw">${fb(f.id, f.name, ZM_KIND_IC[f.kind] || 'folder', f.unread)}<button class="mb-fx" data-act="zmFolderMenu" data-id="${f.id}" aria-label="Folder options for ${esc(f.name)}" title="Rename or delete">${ic('ellipsis-vertical', 'sm')}</button></div>` : fb(f.id, f.name, ZM_KIND_IC[f.kind] || 'folder', f.unread, f.kind === 'junk' ? 'warn' : '')).join('')}
     <button class="mb-f mb-new" data-act="zmFolderNew" aria-label="New folder" data-tip="New folder">${ic('folder-plus')}<span>New folder</span></button></div>
    ${ZM.removed || ZM.previous ? `<div class="mb-g">${ZM.removed ? fb('removed', 'Removed from Zoho', 'history', ZM.removed, 'bad') : ''}${ZM.previous ? fb('previous', 'Previous mailbox', 'archive', ZM.previous) : ''}</div>` : ''}
    <div class="mb-sync ${dot}" data-tip="${tip}" title="${tip}"><i></i></div>`;
}
const zmWho = (m, thr) => (thr ? (m.people || []).map(p => (p === 'me' ? 'Me' : p)).join(', ') : m.dir === 'out' ? `To: ${(m.to || '').replace(/<[^>]*>/g, '').split(',')[0].trim()}` : m.fromName || m.fromAddr) || '(unknown)';
const zmAvTxt = (m, thr) => { const p = thr ? (m.people || []).find(x => x !== 'me') : m.dir === 'out' ? (m.to || '').replace(/<[^>]*>/g, '').split(',')[0] : m.fromName || m.fromAddr; return znInitials(p || 'Me'); };
function zmState(m) {
  if (m.pending) return ['Sending', 'warn'];
  if (m.removed) return ['Removed from Zoho', 'bad'];
  if (m.kind && !['inbox', 'sent'].includes(m.kind) && !/^\d+$/.test(ZM.box)) return [m.folder, 'info'];
  if ((m.hasOut && !m.hasIn) || (!m.hasIn && m.dir === 'out')) return ['Sent', 'ok'];
  if (m.hasOut || m.answered) return ['Replied', 'ok'];
  return ['Received', 'info'];
}
function zmListHtml() {
  const L = ZM.list, thr = ZM.view === 'threads';
  const flt = [['all', 'All', !ZM.unreadOnly && !ZM.attachOnly], ['unread', 'Unread', ZM.unreadOnly], ['attach', 'Attachments', ZM.attachOnly]];
  const rows = !L ? '<div class="mb-none">Loading emails…</div>'
    : ZM.listErr ? `<div class="mb-none">${ic('circle-x', 'lg')}<b>${esc(ZM.listErr)}</b></div>`
    : !L.rows.length ? `<div class="mb-none">${ic(ZM.q ? 'search' : 'inbox', 'lg')}<b>${ZM.q ? 'Nothing found' : 'No emails'}</b><span class="small faint">${ZM.q ? 'Try other words, or search All mail.' : ZM.st?.status === 'running' ? 'Emails appear here as they are fetched from Zoho.' : ''}</span></div>`
    : L.rows.map(m => {
      const key = thr ? m.thread : String(m.id), on = ZM.sel && (thr ? ZM.sel.thread === m.thread : ZM.sel.id === m.id);
      const unread = thr ? m.unread > 0 : !m.read && m.dir === 'in', [stl, tone] = zmState(m);
      return `<button class="mb-mi ${on ? 'on' : ''} ${unread ? 'unread' : ''}" data-act="zmOpen" data-k="${esc(key)}">
        <span class="mb-av ${m.dir === 'out' && !(thr && m.hasIn) ? 'zm-out' : ''}">${esc(zmAvTxt(m, thr))}</span>
        <span class="mb-mt"><span class="mb-r1"><b>${esc(zmWho(m, thr))}</b><span class="mb-r1r"><span class="mb-star ${m.flagged ? 'on' : ''}" role="button" tabindex="0" data-act="zmFav" data-k="${esc(key)}" aria-pressed="${!!m.flagged}" aria-label="${m.flagged ? 'Remove from Favourites' : 'Add to Favourites'}" title="${m.flagged ? 'Remove from Favourites' : 'Add to Favourites'}">${ic('star', 'sm')}</span><time>${zmWhen(m.at)}</time></span></span><span class="mb-subj">${esc(m.subject || '(no subject)')}</span>
         <span class="mb-snip">${m.dir === 'out' && !thr ? 'You: ' : ''}${esc(m.snippet || '')}</span>
         <span class="mb-tags"><span class="mb-st ${tone}">${esc(stl)}</span>${thr && m.count > 1 ? `<span class="mb-tg">${ic('mail', 'sm')}${m.count}</span>` : ''}${m.attach ? `<span class="mb-tg">${ic('paperclip', 'sm')}${m.attach}</span>` : ''}</span></span></button>`;
    }).join('') + (L.rows.length < L.total ? `<button class="mb-more" data-act="zmMore" ${ZM.loadingList ? 'disabled' : ''}>${ZM.loadingList ? 'Loading…' : `Show more · ${zmNum(L.total - L.rows.length)} older`}</button>` : '');
  return `<div class="mb-lh"><div class="mb-search">${ic('search', 'sm')}<input type="search" id="zmQ" placeholder="Search" value="${esc(ZM.q)}" aria-label="Search emails" data-noglossary></div>
     <div class="mb-filters">${flt.map(([k, l, on]) => `<button class="${on ? 'on' : ''}" data-act="zmFlt2" data-v="${k}">${l}</button>`).join('')}<button class="${thr ? 'on' : ''}" data-act="zmThr" title="Group replies into conversations" aria-pressed="${thr}">Threads</button></div></div>
    <div class="mb-list" id="zmItems">${rows}</div>`;
}
const zmFrame = (html, id) => {
  const body = SQ_BRIDGE.sanitizeMail(html).replace(/<img\b(?![^>]*\bsrc\s*=\s*["']?data:)[^>]*>/gi, '<span style="display:inline-block;padding:2px 6px;border:1px dashed #bbb;border-radius:4px;color:#888;font-size:12px">picture not loaded</span>');
  const doc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>body{font:14px/1.55 Inter,system-ui,sans-serif;color:#111;margin:4px 2px;word-wrap:break-word;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}blockquote{border-left:3px solid #ddd;margin:8px 0;padding-left:10px;color:#555}pre{white-space:pre-wrap}</style></head><body>${body}</body></html>`;
  return `<iframe class="zm-frame" data-fid="${id}" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" title="Email content" style="width:100%;height:120px;border:0;background:#fff;border-radius:6px" srcdoc="${esc(doc)}"></iframe>`;
};
function zmMsgHtml(m, last) {
  const open = ZM.open.has(m.id), edited = m.edit && !ZM.showOrig.has(m.id);
  const fromLine = m.dir === 'out' ? `<b>Me</b> <span class="faint small">&lt;${esc(m.fromAddr || '')}&gt;</span>` : `<b>${esc(m.fromName || m.fromAddr || '(unknown sender)')}</b>${m.fromName ? ` <span class="faint small">&lt;${esc(m.fromAddr)}&gt;</span>` : ''}`;
  const badges = `${m.kind && !['inbox', 'sent'].includes(m.kind) ? `<span class="zm-badge mute">${esc(m.folder)}</span>` : ''}${m.pending ? '<span class="zm-badge warn">Sending · not yet in Zoho Sent</span>' : ''}${m.removed ? '<span class="zm-badge mute">Removed from Zoho · kept in Square</span>' : ''}${m.edit ? '<span class="zm-badge">Edited copy</span>' : ''}${m.answered ? '<span class="zm-badge ok">Replied</span>' : ''}`;
  if (!open) return `<div class="zm-m"><div class="mh" data-act="zmToggle" data-id="${m.id}">${zmDir(m.dir)}<div class="grow"><div class="row between" style="gap:8px"><span class="small">${fromLine}</span><span class="tiny faint nowrap">${zmWhen(m.at)}</span></div><div class="snip">${esc((m.text || '').replace(/\s+/g, ' ').slice(0, 160))}</div></div></div></div>`;
  const body = edited ? zmFrame(m.edit.body, m.id) : m.html ? zmFrame(m.html, m.id) : `<pre class="zm-text">${esc(m.text || '')}</pre>`;
  return `<div class="zm-m open"><div class="mh" ${last ? '' : `data-act="zmToggle" data-id="${m.id}" style="cursor:pointer"`}>${zmDir(m.dir)}<div class="grow">
      <div class="row between" style="gap:8px;align-items:flex-start"><span class="small">${fromLine}</span><span class="tiny faint nowrap" title="${esc(zmFull(m.sentAt || m.at))}">${zmFull(m.at)}</span></div>
      <div class="tiny faint u-mt-1">To: ${esc(m.to || '—')}${m.cc ? ` · Cc: ${esc(m.cc)}` : ''}${m.bcc ? ` · Bcc: ${esc(m.bcc)}` : ''}</div>${badges ? `<div class="row tight u-mt-6px" style="flex-wrap:wrap">${badges}</div>` : ''}</div>
      <div class="row tight nowrap">${btn('', { c: 'sm icon ghost', ic: 'reply', act: 'zmCompose', data: `data-mode="reply" data-id="${m.id}"`, title: 'Reply' })}<button class="btn sm icon ghost" data-act="zmMsgMenu" data-id="${m.id}" title="More" aria-label="More actions">${ic('ellipsis-vertical', 'sm')}</button></div></div>
    <div class="mb">${m.edit ? `<div class="callout u-mb-14px">${ic('info')}<div class="small grow">${edited ? `You are viewing the <b>edited copy</b> saved ${esc(new Date(m.edit.at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }))}${m.edit.note ? ` — “${esc(m.edit.note)}”` : ''}. The email as received is kept unchanged.` : 'You are viewing the email <b>exactly as received</b>.'}</div><button class="btn sm ghost" data-act="zmOrig" data-id="${m.id}">${edited ? 'Show original' : 'Show edited copy'}</button></div>` : ''}
      ${m.note ? `<div class="callout warn u-mb-14px">${ic('info')}<div class="small">${esc(m.note)}</div></div>` : ''}${body}
      ${m.attachments.length ? `<div class="att">${m.attachments.map(a => `<a class="zm-att" href="${SQ_BRIDGE.apiUrl(`/mailbox/attachments/${a.id}`)}" download title="${esc(a.name)}${a.stored ? '' : ' — downloaded from Zoho when opened'}">${ic('paperclip', 'sm')}<span>${esc(a.name)}</span><small>${zmSize(a.size)}</small></a>`).join('')}</div>` : ''}
      ${last ? `<div class="row tight u-mt-3" style="flex-wrap:wrap">${btn('Reply', { c: 'sm', ic: 'reply', act: 'zmCompose', data: `data-mode="reply" data-id="${m.id}"` })}${btn('Reply all', { c: 'sm', ic: 'reply', act: 'zmCompose', data: `data-mode="all" data-id="${m.id}"` })}${btn('Forward', { c: 'sm', ic: 'forward', act: 'zmCompose', data: `data-mode="fwd" data-id="${m.id}"` })}</div>` : ''}</div></div>`;
}
/* reading pane (old Inbox design): toolbar, subject, each email of the conversation, attachment tiles */
const zmFileKind = (n, mime) => { const x = String(n || '').split('.').pop().toLowerCase(); return /xlsx?|csv/.test(x) ? ['xls', 'file-spreadsheet'] : /jpe?g|png|gif|webp/.test(x) || /^image\//.test(mime || '') ? ['img', 'image'] : ['pdf', 'file-text']; };
function zmMsgBlock(m, last) {
  const open = ZM.open.has(m.id), edited = m.edit && !ZM.showOrig.has(m.id);
  const name = m.dir === 'out' ? 'Me' : m.fromName || m.fromAddr || '(unknown sender)';
  if (!open) return `<button class="zm-col" data-act="zmToggle" data-id="${m.id}"><span class="mb-av ${m.dir === 'out' ? 'zm-out' : ''}">${esc(znInitials(name))}</span><span class="grow"><b>${esc(name)}</b><span class="mb-snip">${esc((m.text || '').replace(/\s+/g, ' ').slice(0, 140))}</span></span><time>${zmWhen(m.at)}</time></button>`;
  const badges = `${m.pending ? '<span class="mb-st warn">Sending · not yet in Zoho Sent</span>' : ''}${m.removed ? '<span class="mb-st bad">Removed from Zoho · kept in Square</span>' : ''}${m.edit ? '<span class="mb-st info">Edited copy</span>' : ''}${m.answered ? '<span class="mb-st ok">Replied</span>' : ''}${m.kind && !['inbox', 'sent'].includes(m.kind) ? `<span class="mb-st info">${esc(m.folder)}</span>` : ''}`;
  const body = edited ? zmFrame(m.edit.body, m.id) : m.html ? zmFrame(m.html, m.id) : `<pre class="zm-text">${esc(m.text || '')}</pre>`;
  return `<article class="zmi-msg">
    <div class="mb-from" ${last ? '' : `data-act="zmToggle" data-id="${m.id}" style="cursor:pointer"`}><span class="mb-av lg ${m.dir === 'out' ? 'zm-out' : ''}">${esc(znInitials(name))}</span>
      <div class="grow"><b>${esc(name)}</b><span>${esc(m.dir === 'out' ? m.fromAddr || '' : m.fromAddr || '')} · to ${esc((m.to || '—').replace(/<[^>]*>/g, '').trim())}${m.cc ? ` · cc ${esc(m.cc.replace(/<[^>]*>/g, ''))}` : ''}${m.bcc ? ` · bcc ${esc(m.bcc.replace(/<[^>]*>/g, ''))}` : ''}</span></div>
      <time title="${esc(zmFull(m.sentAt || m.at))}">${zmFull(m.at)}</time><button class="mb-ib" data-act="zmMsgMenu" data-id="${m.id}" title="More" aria-label="More actions">${ic('ellipsis-vertical', 'sm')}</button></div>
    ${badges ? `<div class="row tight u-mt-2" style="flex-wrap:wrap">${badges}</div>` : ''}
    ${m.edit ? `<div class="mb-match"><span>${edited ? `Showing the <b>edited copy</b>${m.edit.note ? ` — “${esc(m.edit.note)}”` : ''}. The email as received is unchanged.` : 'Showing the email <b>exactly as received</b>.'}</span><button class="btn sm ghost" data-act="zmOrig" data-id="${m.id}">${edited ? 'Show original' : 'Show edited copy'}</button></div>` : ''}
    ${m.note ? `<div class="mb-match warn">${ic('info', 'sm')}<span>${esc(m.note)}</span></div>` : ''}
    <div class="mb-body zm-bd">${body}</div>
    ${m.attachments.length ? `<div class="mb-sec"><h3 class="mb-sh">Attachments <span>${m.attachments.length}</span></h3><div class="mb-files">${m.attachments.map(a => { const [k, i] = zmFileKind(a.name, a.mime); return `<a class="mb-file" href="${SQ_BRIDGE.apiUrl(`/mailbox/attachments/${a.id}`)}" download title="${esc(a.name)}${a.stored ? '' : ' — downloaded from Zoho when opened'}"><span class="mb-ft ${k}">${ic(i, 'sm')}</span><span class="mb-fn"><b>${esc(a.name)}</b><small>${zmSize(a.size)}</small></span></a>`; }).join('')}</div></div>` : ''}
  </article>`;
}
function zmReaderHtml() {
  if (!ZM.sel) return `<div class="mb-none" style="margin:auto">${ic('mail', 'lg')}<b>Select an email</b><span class="small faint">Open an email or conversation from the list to read it.</span></div>`;
  if (ZM.readErr) return `<div class="mb-tool"><button class="mb-back" data-act="zmBack" aria-label="Back to list">${ic('arrow-left', 'sm')}<span>Back</span></button></div><div class="mb-none">${ic('circle-x', 'lg')}<b>${esc(ZM.readErr)}</b></div>`;
  if (!ZM.read) return `<div class="mb-tool"><button class="mb-back" data-act="zmBack" aria-label="Back to list">${ic('arrow-left', 'sm')}<span>Back</span></button></div><div class="mb-none">Loading…</div>`;
  const ms = ZM.read.messages, lastM = ms[ms.length - 1], flagged = ms.some(m => m.flagged);
  const [stl, tone] = zmState({ ...lastM, hasIn: ms.some(m => m.dir === 'in'), hasOut: ms.some(m => m.dir === 'out') });
  const ib = (i, l, a, d = '', x = '') => `<button class="mb-ib ${x}" title="${l}" aria-label="${l}" data-act="${a}" ${d}>${ic(i, 'sm')}</button>`;
  return `<div class="mb-tool"><div class="row nowr tight"><button class="mb-back" data-act="zmBack" aria-label="Back to list">${ic('arrow-left', 'sm')}<span>Back</span></button>
      ${ib('reply', 'Reply', 'zmCompose', `data-mode="reply" data-id="${lastM.id}"`)}${ib('reply', 'Reply all', 'zmCompose', `data-mode="all" data-id="${lastM.id}"`, 'zm-rall')}${ib('forward', 'Forward', 'zmCompose', `data-mode="fwd" data-id="${lastM.id}"`)}
      ${ib('star', flagged ? 'Remove from Favourites' : 'Add to Favourites', 'zmFlagThread', '', flagged ? 'zm-on zm-fav' : 'zm-fav')}${ib('folder-input', 'Move to folder', 'zmMoveMenu', `data-ids="${zmThreadIds().join(',')}"`)}${ib('mail', 'Mark as unread', 'zmUnreadThread')}
      <span class="mb-tsep"></span>${ib(ZM.full ? 'minimize-2' : 'maximize-2', ZM.full ? 'Exit full screen' : 'Full screen', 'zmFull', '', ZM.full ? 'zm-on' : '')}${ib('external-link', 'Open in a new tab', 'zmNewTab', `data-id="${lastM.id}"`)}</div>
     <span class="mb-st lg ${tone}">${esc(stl)}</span></div>
    <div class="mb-scroll">
     <h2 class="mb-h">${esc(lastM.subject || '(no subject)')}${ms.length > 1 ? ` <span class="faint" style="font-weight:500">(${ms.length})</span>` : ''}</h2>
     ${[...ms].reverse().map(m => zmMsgBlock(m, m === lastM)).join('')}
     <p class="tiny faint u-mt-3">Pictures from outside senders are not loaded, to protect your privacy. Open the email in Zoho Mail to see them.</p>
    </div>
    <div class="mb-foot"><span class="tiny faint">${esc(lastM.folder || '')}${lastM.attachments.length ? ` · ${lastM.attachments.length} attachment${lastM.attachments.length === 1 ? '' : 's'}` : ''}</span>
     <div class="row nowr tight">${btn('Forward', { ic: 'forward', act: 'zmCompose', data: `data-mode="fwd" data-id="${lastM.id}"` })}${btn('Reply all', { ic: 'reply', act: 'zmCompose', data: `data-mode="all" data-id="${lastM.id}"` })}${btn('Reply', { ic: 'reply', c: 'primary', act: 'zmCompose', data: `data-mode="reply" data-id="${lastM.id}"` })}</div></div>`;
}
function zmFitFrames() {
  $$('iframe.zm-frame').forEach(f => {
    const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = `${Math.min(4000, Math.max(40, d.body.scrollHeight + 16))}px`; } catch (e) { f.style.height = '480px'; } };   /* the email's own height, not the frame's */
    f.addEventListener('load', fit, { once: true }); fit(); setTimeout(fit, 400);
  });
}
function zmPaint(part) {
  if (!zmMounted()) return;
  const el = { status: '#zmStatus', rail: '#zmRail', list: '#zmList', reader: '#zmRead' }[part], html = { status: zmStatusHtml, rail: zmRailHtml, list: zmListHtml, reader: zmReaderHtml }[part];
  const box = $(el); if (!box) return;
  const y = part === 'list' ? (box.querySelector('.mb-list') || {}).scrollTop : 0;
  const q = part === 'list' && document.activeElement && document.activeElement.id === 'zmQ' ? document.activeElement.selectionStart : null;
  box.innerHTML = html();
  if (part === 'list') { const sc = box.querySelector('.mb-list'); if (sc && y) sc.scrollTop = y; if (q != null) { const x = $('#zmQ'); x.focus(); x.setSelectionRange(q, q); } }
  if (part === 'reader') { zmFitFrames(); const sh = $('#zmShell'); if (sh) { sh.classList.toggle('m-read', !!ZM.sel); sh.classList.toggle('m-list', !ZM.sel); } }
}

/* ---------------------------------------------------------------- the page: Inbox (old Inbox design, real Zoho mail) */
const ZM_DESC = 'Your own Zoho mailbox — received and sent emails, kept in sync automatically.';
const zmHead = actions => `<div class="fx-head">${phIntro()}<h1>${phTitle('Inbox')}</h1><p>${ZM_DESC}</p></div><div class="row nowr">${actions}</div></div>`;
VIEWS.inbox = () => {
  if (!ZM.cfg) { if (!ZM.loading) { ZM.loading = true; zmLoadAll().finally(() => { ZM.loading = false; }); } return `${zmHead('')}<div class="mb-shell wide"><div class="mb-none" style="grid-column:1/-1;margin:auto">Loading…</div></div>`; }
  if (ZM.cfg.error) return `${zmHead('')}${card('', `<div class="card-b"><div class="callout bad">${ic('circle-x')}<div>${esc(ZM.cfg.error)}</div></div>${btn('Try again', { c: 'u-mt-3', act: 'zmReload' })}</div>`)}`;
  if (!ZM.st?.configured) return `${zmHead('')}${card('', `<div class="card-b">${empty('Set up your Zoho Mail', 'Connect your own Zoho mailbox once. Square then keeps a copy of every email you receive and send — Inbox, Sent and your folders — and keeps it up to date. Only you can see your mailbox here.', 'mail', btn('Set up Zoho Mail', { c: 'primary', ic: 'settings', act: 'zmSettings' }))}</div>`)}`;
  setTimeout(() => { if (ZM.sel && !ZM.read && !ZM.readErr) zmLoadReader(); zmFitFrames(); zmPoll(); }, 0);
  return `<div id="zmRoot">${zmHead(`${btn('Sync now', { ic: 'refresh-cw', act: 'zmSync', c: 'fx-ghostbtn' })}${btn('', { ic: 'settings', act: 'zmSettings', c: 'fx-ghostbtn icon', title: 'Mailbox settings' })}${btn('New email', { ic: 'pencil', c: 'primary fx-cta', act: 'zmCompose', data: 'data-mode="new"' })}`)}
   <div id="zmStatus">${zmStatusHtml()}</div>
   <div class="mb-shell zm-shell ${S.mbWide ? 'listwide' : ''} ${ZM.sel ? 'm-read' : 'm-list'}" id="zmShell" style="--mbw:${S.mbW}px">
    <aside class="mb-rail" id="zmRail">${zmRailHtml()}</aside>
    <section class="mb-listcol" id="zmList" data-noglossary>${zmListHtml()}</section>
    <section class="mb-read" id="zmRead" data-noglossary>${zmReaderHtml()}</section>
    <div class="mb-split" onpointerdown="mbDrag(event)" ondblclick="mbReset()" title="Drag to resize · double-click to reset"><button class="mb-xp" onpointerdown="event.stopPropagation()" onclick="mbToggle()" aria-label="${S.mbWide ? 'Collapse list' : 'Expand list'}" title="${S.mbWide ? 'Collapse list' : 'Expand list'}">${ic(S.mbWide ? 'chevron-left' : 'chevron-right', 'sm')}</button></div>
   </div></div>`;
};
VIEWS.zohomail = VIEWS.inbox;   // older links (#zohomail) open the Inbox

/* ---------------------------------------------------------------- list actions */
let zmQT = null;
document.addEventListener('input', e => { if (e.target.id === 'zmQ') { ZM.q = e.target.value; clearTimeout(zmQT); zmQT = setTimeout(() => { ZM.page = 1; ZM.checked.clear(); zmLoadList(true); }, 350); } });
ACT.zmReload = () => { ZM.cfg = null; rerender(); };
ACT.zmFlt2 = el => { const v = el.dataset.v; ZM.unreadOnly = v === 'unread' ? !ZM.unreadOnly : v === 'all' ? false : ZM.unreadOnly; ZM.attachOnly = v === 'attach' ? !ZM.attachOnly : v === 'all' ? false : ZM.attachOnly; ZM.page = 1; zmLoadList(); };
ACT.zmThr = () => { ZM.view = ZM.view === 'threads' ? 'messages' : 'threads'; ZM.page = 1; ZM.sel = null; ZM.read = null; zmPaint('reader'); zmLoadList(); };
ACT.zmMore = async () => {
  if (ZM.loadingList || !ZM.list) return;
  ZM.loadingList = true; zmPaint('list');
  const keep = ZM.list.rows;
  ZM.page += 1;
  try { const r = await zmApi(`/mailbox/messages?${zmQuery()}`); ZM.list = { ...r, rows: [...keep, ...r.rows.filter(x => !keep.some(k => k.id === x.id))] }; }
  catch (e) { ZM.page -= 1; toast(esc(e.message), 'bad'); }
  finally { ZM.loadingList = false; zmPaint('list'); }
};
ACT.zmBox = el => { ZM.box = el.dataset.box; ZM.page = 1; ZM.checked.clear(); zmPaint('rail'); zmLoadList(); };
ACT.zmPage = el => { ZM.page = Math.max(1, +el.dataset.p); ZM.checked.clear(); zmLoadList(); };
ACT.zmFilters = el => menu(el, [{ h: 'Show as' }, { l: 'Conversations', ic: 'mail', act: 'zmView', data: 'data-v="threads"', on: ZM.view === 'threads' }, { l: 'Single emails', ic: 'list', act: 'zmView', data: 'data-v="messages"', on: ZM.view === 'messages' }, '-', { h: 'Only' },
  { l: 'Unread', ic: 'mail-open', act: 'zmFlt', data: 'data-f="unreadOnly"', on: ZM.unreadOnly }, { l: 'With attachments', ic: 'paperclip', act: 'zmFlt', data: 'data-f="attachOnly"', on: ZM.attachOnly }]);
ACT.zmView = el => { closeAll(true); ZM.view = el.dataset.v; ZM.page = 1; ZM.checked.clear(); ZM.sel = null; ZM.read = null; zmPaint('reader'); zmLoadList(); };
ACT.zmFlt = el => { closeAll(true); ZM[el.dataset.f] = !ZM[el.dataset.f]; ZM.page = 1; ZM.checked.clear(); zmLoadList(); };
ACT.zmCheck = (el, e) => { e && e.stopPropagation(); el.checked ? ZM.checked.add(el.dataset.k) : ZM.checked.delete(el.dataset.k); zmPaint('list'); };
ACT.zmCheckAll = el => { (ZM.list?.rows || []).forEach(m => { const k = ZM.view === 'threads' ? m.thread : String(m.id); el.checked ? ZM.checked.add(k) : ZM.checked.delete(k); }); zmPaint('list'); };
ACT.zmOpen = (el, e) => {
  if (e && e.target.closest('input')) return;
  const k = el.dataset.k;
  ZM.sel = ZM.view === 'threads' ? { thread: k } : { id: +k };
  ZM.read = null; ZM.readErr = ''; ZM.open = new Set(); ZM.showOrig = new Set();
  zmPaint('list'); zmPaint('reader'); zmLoadReader();
};
ACT.zmBack = () => { ZM.sel = null; ZM.read = null; zmPaint('reader'); zmPaint('list'); };
/* the reader is on the Mail page, or in the client-emails window (Client Master) */
function zmRepaint() {
  const z = $('#zcRead');
  if (z && ZM.read) { z.innerHTML = [...ZM.read.messages].reverse().map((m, i) => zmMsgHtml(m, i === 0)).join(''); zmFitFrames(); }
  else zmPaint('reader');
}
ACT.zmToggle = el => { const id = +el.dataset.id; ZM.open.has(id) ? ZM.open.delete(id) : ZM.open.add(id); zmRepaint(); };
ACT.zmOrig = el => { const id = +el.dataset.id; ZM.showOrig.has(id) ? ZM.showOrig.delete(id) : ZM.showOrig.add(id); zmRepaint(); };
ACT.zmSync = async () => { try { await zmApi('/mailbox/sync', { method: 'POST' }); ZM.st = { ...ZM.st, status: 'running', progress: null }; zmPaint('status'); zmPoll(); toast('Checking Zoho for new mail…', 'info'); } catch (e) { toast(esc(e.message), 'bad'); } };

/* ids of the stored emails behind the ticked rows / the open conversation */
const zmIdsOf = keys => (ZM.list?.rows || []).filter(m => keys.has(ZM.view === 'threads' ? m.thread : String(m.id))).flatMap(m => m.ids || [m.id]);
async function zmFlags(ids, change, msg) {
  if (!ids.length) return;
  try { const r = await zmApi('/mailbox/messages/flags', { method: 'POST', body: { ids, ...change } }); toast(r.warning ? esc(r.warning) : msg, r.warning ? 'warn' : 'ok'); }
  catch (e) { toast(esc(e.message), 'bad'); }
  await zmLoadFolders(); zmPaint('rail'); await zmLoadList(true);
}
ACT.zmBulk = el => {
  const op = el.dataset.op, ids = zmIdsOf(ZM.checked);
  if (op === 'clear') { ZM.checked.clear(); zmPaint('list'); return; }
  const done = () => { ZM.checked.clear(); };
  zmFlags(ids, op === 'read' ? { read: true } : op === 'unread' ? { read: false } : { flagged: true }, op === 'flag' ? 'Added to Favourites' : `Marked as ${op}`).then(done);
};
const zmThreadIds = () => (ZM.read ? (ZM.read.ids || ZM.read.messages.map(m => m.id)) : []);
ACT.zmFlagThread = () => { const on = !ZM.read.messages.some(m => m.flagged); ZM.read.messages.forEach(m => { m.flagged = on; }); zmPaint('reader'); zmFlags(zmThreadIds(), { flagged: on }, on ? 'Added to Favourites' : 'Removed from Favourites'); };
ACT.zmUnreadThread = () => { const ids = zmThreadIds(); ZM.sel = null; ZM.read = null; zmPaint('reader'); zmFlags(ids, { read: false }, 'Marked as unread'); };
ACT.zmMsgMenu = el => {
  const m = ZM.read.messages.find(x => x.id === +el.dataset.id); if (!m) return;
  menu(el, [{ l: 'Reply all', ic: 'reply', act: 'zmCompose', data: `data-mode="all" data-id="${m.id}"` }, { l: 'Forward', ic: 'forward', act: 'zmCompose', data: `data-mode="fwd" data-id="${m.id}"` }, '-',
    { l: 'Mark as unread', ic: 'mail', act: 'zmMsgOp', data: `data-op="unread" data-id="${m.id}"` }, { l: m.flagged ? 'Remove from Favourites' : 'Add to Favourites', ic: 'star', act: 'zmMsgOp', data: `data-op="flag" data-id="${m.id}"` }, { l: 'Move to folder…', ic: 'folder-input', act: 'zmMoveMenu', data: `data-ids="${m.id}"` }, { l: 'Open in a new tab', ic: 'external-link', act: 'zmNewTab', data: `data-id="${m.id}"` },
    { l: m.edit ? 'Edit the edited copy' : 'Edit a copy', ic: 'pencil', act: 'zmEdit', data: `data-id="${m.id}"` }, ...(m.edit ? [{ l: 'Remove edited copy', ic: 'undo-2', act: 'zmRevert', data: `data-id="${m.id}"` }] : [])]);
};
ACT.zmMsgOp = el => {
  closeAll(true);
  const m = ZM.read.messages.find(x => x.id === +el.dataset.id); if (!m) return;
  if (el.dataset.op === 'flag') { m.flagged = !m.flagged; zmRepaint(); return zmFlags([m.id], { flagged: m.flagged }, m.flagged ? 'Added to Favourites' : 'Removed from Favourites'); }
  zmFlags([m.id], { read: false }, 'Marked as unread');
};

/* ---------------------------------------------------------------- edited copies */
ACT.zmEdit = el => {
  closeAll(true);
  const m = ZM.read.messages.find(x => x.id === +el.dataset.id); if (!m) return;
  const subj = m.edit ? m.edit.subject || m.subject : m.subject, body = SQ_BRIDGE.sanitize(m.edit ? m.edit.body : m.html || `<p>${esc(m.text || '').replace(/\n/g, '<br>')}</p>`);
  modal('Edit email copy', `<div class="callout u-mb-14px">${ic('info')}<div class="small">You are editing a copy kept in Square. The email as received stays exactly as it is, in Zoho Mail and here.</div></div>
    ${field('Subject', inp({ id: 'zmeSub', v: subj }), { full: true })}
    <div class="u-mt-3">${field('Email', `<div id="zmeBody" contenteditable="true" class="input zm-ed" data-noglossary role="textbox" aria-multiline="true" aria-label="Email body">${body}</div>`, { full: true, hint: 'Correct names, numbers or details; remove signatures or disclaimers you don’t need.' })}</div>
    <div class="u-mt-3">${field('Why it was edited (optional)', inp({ id: 'zmeNote', v: m.edit ? m.edit.note || '' : '', ph: 'e.g. corrected candidate name spelling' }), { full: true })}</div><p class="small" id="zmeErr" role="alert" style="color:var(--bad)"></p>`,
    { size: 'lg', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Save edited copy', { c: 'primary', act: 'zmEditSave', data: `data-id="${m.id}"` })}` });
};
ACT.zmEditSave = async el => {
  const html = SQ_BRIDGE.sanitize($('#zmeBody').innerHTML);
  if (!$('#zmeBody').textContent.trim()) { $('#zmeErr').textContent = 'The email can’t be empty.'; return; }
  el.disabled = true;
  try { await zmApi(`/mailbox/messages/${el.dataset.id}/edit`, { method: 'PUT', body: { subject: $('#zmeSub').value.trim(), body: html, note: $('#zmeNote').value.trim() } }); closeAll(); toast('Edited copy saved · the original is unchanged'); zmLoadReader(); }
  catch (e) { el.disabled = false; $('#zmeErr').textContent = e.message; }
};
ACT.zmRevert = el => { closeAll(true); cstConfirm('Remove the edited copy?', 'The email is shown again exactly as received.', 'Remove copy', async () => { try { await zmApi(`/mailbox/messages/${el.dataset.id}/edit`, { method: 'DELETE' }); toast('Edited copy removed'); zmLoadReader(); } catch (e) { toast(esc(e.message), 'bad'); } }, { icon: 'undo-2' }); };

/* ---------------------------------------------------------------- compose: new, reply, reply all, forward */
const zmAddr = s => (/<([^>]+)>/.exec(s) || [, s])[1].trim().toLowerCase();
const zmSplit = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
let ZMC = null;   // the open draft: { mode, orig, files: [{name,type,size,data}], fwd: [attachment ids] }
/* Inbox: New email, Reply, Reply all and Forward open the original Square "New message" window (emailtpl.js),
   which now sends from the person's own Zoho mailbox. */
function zmAfterSend() { if (zmMounted()) { zmLoadFolders().then(() => zmPaint('rail')); zmLoadList(true); if (ZM.sel) zmLoadReader(); } }
function zmSyncFrom() {
  if (typeof EM_FROM === 'undefined' || !ZM.st?.configured) return;
  EM_FROM.email = ZM.st.email || EM_FROM.email;
  EM_FROM.name = ZM.cfg?.config?.displayName || (SQ_BRIDGE.user && SQ_BRIDGE.user.name) || ZM.st.email;
}
ACT.zmCompose = el => {
  closeAll(true);
  zmSyncFrom();
  const mode = el.dataset.mode || 'new', orig = el.dataset.id && ZM.read ? ZM.read.messages.find(x => x.id === +el.dataset.id) : null;
  if (typeof emCompose !== 'function') return ACT.zmComposeModal(el);
  if (!orig || mode === 'new') return emCompose({ to: el.dataset.to ? [el.dataset.to] : undefined });
  const me = (ZM.st?.email || '').toLowerCase(), mine = new Set([me, ...String(ZM.cfg?.config?.aliases || '').split(/[,\s]+/)].filter(Boolean));
  const plain = v => zmSplit(v).map(zmAddr).filter(Boolean);
  const who = orig.dir === 'out' ? 'you' : esc(orig.fromName ? `${orig.fromName} <${orig.fromAddr}>` : orig.fromAddr);
  const ob = SQ_BRIDGE.sanitize(orig.html || `<p>${esc(orig.text || '').replace(/\n/g, '<br>')}</p>`);
  const subj = String(orig.subject || '');
  if (mode === 'fwd') {
    return emCompose({ subject: `Fwd: ${subj.replace(/^(fw|fwd)\s*:\s*/i, '')}`,
      body: `<p><br></p><blockquote><b>From:</b> ${who}<br><b>Date:</b> ${esc(zmFull(orig.at))}<br><b>Subject:</b> ${esc(subj)}<br><b>To:</b> ${esc(orig.to || '')}<br><br>${ob}</blockquote>`,
      atts: orig.attachments.map(a => ({ name: a.name, size: a.size || 0, fwdId: a.id })) });
  }
  const target = orig.dir === 'out' ? orig.to : orig.replyTo || orig.fromAddr;
  const seen = new Set(), keep = a => { if (!a || mine.has(a) || seen.has(a)) return false; seen.add(a); return true; };
  const to = plain(target).filter(keep), cc = mode === 'all' ? plain(`${orig.dir === 'out' ? '' : orig.to || ''},${orig.cc || ''}`).filter(keep) : [];
  emCompose({ to, ccList: cc, replyTo: orig.id, subject: /^(re|aw)\s*:/i.test(subj) ? subj : `Re: ${subj}`,
    body: `<p><br></p><p>On ${esc(zmFull(orig.at))}, ${who} wrote:</p><blockquote>${ob}</blockquote>` });
};
ACT.zmComposeModal = el => {
  closeAll(true);
  const mode = el.dataset.mode || 'new', orig = el.dataset.id && ZM.read ? ZM.read.messages.find(x => x.id === +el.dataset.id) : null;
  const me = (ZM.st?.email || '').toLowerCase(), mine = new Set([me, ...String(ZM.cfg?.config?.aliases || '').split(/[,\s]+/)].filter(Boolean));
  let to = '', cc = '', subject = '', quote = '';
  if (orig) {
    const re = /^(re|aw|fw|fwd)\s*:/i;
    if (mode === 'fwd') subject = `Fwd: ${String(orig.subject || '').replace(/^(fw|fwd)\s*:\s*/i, '')}`;
    else subject = re.test(orig.subject || '') ? orig.subject : `Re: ${orig.subject || ''}`;
    const replyTarget = orig.dir === 'out' ? orig.to : orig.replyTo || (orig.fromName ? `${orig.fromName} <${orig.fromAddr}>` : orig.fromAddr);
    if (mode === 'reply') to = replyTarget || '';
    if (mode === 'all') {
      const seen = new Set(), keep = a => { const k = zmAddr(a); if (!k || mine.has(k) || seen.has(k)) return false; seen.add(k); return true; };
      to = zmSplit(replyTarget).filter(keep).join(', ');
      cc = zmSplit(`${orig.dir === 'out' ? '' : orig.to || ''},${orig.cc || ''}`).filter(keep).join(', ');
    }
    const who = orig.dir === 'out' ? 'you' : esc(orig.fromName ? `${orig.fromName} <${orig.fromAddr}>` : orig.fromAddr);
    const ob = SQ_BRIDGE.sanitize(orig.html || `<p>${esc(orig.text || '').replace(/\n/g, '<br>')}</p>`);
    quote = mode === 'fwd'
      ? `<p><br></p><div>---------- Forwarded message ----------<br>From: ${who}<br>Date: ${esc(zmFull(orig.at))}<br>Subject: ${esc(orig.subject || '')}<br>To: ${esc(orig.to || '')}</div><br>${ob}`
      : `<p><br></p><div>On ${esc(zmFull(orig.at))}, ${who} wrote:</div><blockquote>${ob}</blockquote>`;
  }
  ZMC = { mode, orig, files: [], fwd: mode === 'fwd' && orig ? orig.attachments.map(a => a.id) : [] };
  const contacts = [...ZM.contacts].slice(0, 300);
  modal(mode === 'new' ? 'New email' : mode === 'fwd' ? 'Forward' : mode === 'all' ? 'Reply all' : 'Reply', `
    <datalist id="zmContacts">${contacts.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    <p class="tiny faint u-mb-6px">From: ${ZM.cfg?.config?.displayName ? `<b>${esc(ZM.cfg.config.displayName)}</b> ` : ''}&lt;${esc(ZM.st?.email || '')}&gt;</p>
    <div class="form-grid">${field('To', `<input class="input" id="zmcTo" list="zmContacts" value="${esc(to)}" placeholder="name@example.com, …" data-noglossary>`, { full: true, req: true })}
    ${field('Cc', `<input class="input" id="zmcCc" list="zmContacts" value="${esc(cc)}" data-noglossary>`, { full: true })}
    ${field('Bcc', '<input class="input" id="zmcBcc" list="zmContacts" data-noglossary placeholder="Hidden from the other recipients">', { full: true })}
    ${field('Subject', inp({ id: 'zmcSub', v: subject }), { full: true })}</div>
    <div class="u-mt-3"><div class="zm-tools" role="toolbar" aria-label="Formatting"><button type="button" data-act="zmFmt" data-c="bold" title="Bold"><b>B</b></button><button type="button" data-act="zmFmt" data-c="italic" title="Italic"><i>I</i></button><button type="button" data-act="zmFmt" data-c="underline" title="Underline"><u>U</u></button><button type="button" data-act="zmFmt" data-c="insertUnorderedList" title="Bulleted list">•</button><button type="button" data-act="zmFmt" data-c="insertOrderedList" title="Numbered list">1.</button><button type="button" data-act="zmFmt" data-c="createLink" title="Link">${ic('link-2', 'sm')}</button></div>
    <div id="zmcBody" contenteditable="true" class="input zm-ed" data-noglossary role="textbox" aria-multiline="true" aria-label="Message">${quote || '<p><br></p>'}</div></div>
    <div class="row between u-mt-3" style="flex-wrap:wrap;gap:8px"><label class="btn sm">${ic('paperclip', 'sm')}Attach files<input type="file" id="zmcFile" multiple hidden data-change="zmAttach"></label><span class="tiny faint">Up to 20 MB in total${ZM.st?.mode === 'api' ? ' · attachments need the app-password connection' : ''}</span></div>
    <div class="zm-files" id="zmcFiles"></div><p class="small" id="zmcErr" role="alert" style="color:var(--bad);margin-top:8px"></p>`,
    { size: 'lg', foot: `<button class="btn" data-act="closeAll">Discard</button>${btn('Send', { c: 'primary', ic: 'send', act: 'zmSend' })}` });
  zmFiles();
  setTimeout(() => {   /* reply: cursor at the top of the message; new / forward: in To */
    if (mode === 'new' || mode === 'fwd' || !to) { $('#zmcTo').focus(); return; }
    const b = $('#zmcBody'); b.focus(); const r = document.createRange(); r.setStart(b, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, 80);
};
ACT.zmFmt = el => { const c = el.dataset.c; if (c === 'createLink') { const u = prompt('Link address (https://…)'); if (u && /^https?:\/\//i.test(u)) document.execCommand(c, false, u); } else document.execCommand(c, false, null); $('#zmcBody').focus(); };
function zmFiles() {
  const box = $('#zmcFiles'); if (!box || !ZMC) return;
  const fwd = ZMC.orig ? ZMC.orig.attachments.filter(a => ZMC.fwd.includes(a.id)) : [];
  box.innerHTML = [...fwd.map(a => `<span class="zm-att">${ic('paperclip', 'sm')}<span>${esc(a.name)}</span><small>${zmSize(a.size)}</small><button data-act="zmUnattach" data-fwd="${a.id}" aria-label="Remove ${esc(a.name)}">${ic('x', 'sm')}</button></span>`),
    ...ZMC.files.map((f, i) => `<span class="zm-att">${ic('paperclip', 'sm')}<span>${esc(f.name)}</span><small>${zmSize(f.size)}</small><button data-act="zmUnattach" data-i="${i}" aria-label="Remove ${esc(f.name)}">${ic('x', 'sm')}</button></span>`)].join('');
}
ACT.zmAttach = async el => {
  const files = [...el.files]; el.value = '';
  for (const f of files) {
    const total = ZMC.files.reduce((s, x) => s + x.size, 0) + f.size;
    if (total > 20 * 1048576) { toast(`${esc(f.name)} is too large — attachments can be up to 20 MB in total`, 'warn'); continue; }
    const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });
    ZMC.files.push({ name: f.name, type: f.type, size: f.size, data });
  }
  zmFiles();
};
ACT.zmUnattach = el => { if (el.dataset.fwd) ZMC.fwd = ZMC.fwd.filter(x => x !== +el.dataset.fwd); else ZMC.files.splice(+el.dataset.i, 1); zmFiles(); };
ACT.zmSend = async el => {
  const err = $('#zmcErr'), to = $('#zmcTo').value.trim(), cc = $('#zmcCc').value.trim(), bcc = $('#zmcBcc').value.trim();
  const bad = zmSplit(`${to},${cc},${bcc}`).find(a => !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(zmAddr(a)));
  if (!to && !cc && !bcc) { err.textContent = 'Add at least one recipient.'; $('#zmcTo').focus(); return; }
  if (bad) { err.textContent = `“${bad}” isn’t a valid email address. Separate addresses with commas.`; return; }
  const html = SQ_BRIDGE.sanitize($('#zmcBody').innerHTML), sub = $('#zmcSub').value.trim();
  if (!sub && !$('#zmcBody').textContent.trim()) { err.textContent = 'Write a subject or a message.'; return; }
  const go = async () => {
    el.disabled = true; el.setAttribute('aria-busy', 'true'); err.textContent = '';
    try {
      await zmApi('/mailbox/send', { method: 'POST', body: { to, cc, bcc, subject: sub, html, text: $('#zmcBody').innerText, replyTo: ZMC.orig && ZMC.mode !== 'fwd' ? ZMC.orig.id : undefined, attachments: ZMC.files.map(f => ({ name: f.name, type: f.type, data: f.data })), forwardAttachments: ZMC.fwd } });
      closeAll(); ZMC = null; toast('Email sent · saved in your Sent folder');
      await zmLoadFolders(); zmPaint('rail'); zmLoadList(true); if (ZM.sel) zmLoadReader();
    } catch (e) { el.disabled = false; el.removeAttribute('aria-busy'); err.textContent = e.message; }
  };
  if (!sub) { if (!confirm('Send without a subject?')) return; }
  go();
};

/* ---------------------------------------------------------------- settings: each person's own Zoho connection */
const ZS_DCS = [['in', 'India (zoho.in)'], ['com', 'United States (zoho.com)'], ['eu', 'Europe (zoho.eu)'], ['com.au', 'Australia (zoho.com.au)'], ['jp', 'Japan (zoho.jp)'], ['ca', 'Canada (zohocloud.ca)'], ['sa', 'Saudi Arabia (zoho.sa)'], ['uk', 'United Kingdom (zoho.uk)']];
ACT.zmSettings = async () => {
  closeAll(true);
  try { ZM.cfg = await zmApi('/mailbox/config'); } catch (e) { toast(esc(e.message), 'bad'); return; }
  const d = ZM.cfg, c = d.config || { mode: 'imap', email: d.defaults.email, displayName: d.defaults.displayName, accountType: 'org', dc: 'in', imapPort: 993, smtpPort: 465, syncEnabled: true, syncMinutes: 2, includeJunk: false, historyFrom: '', aliases: '', loginUser: '' };
  const mode = c.mode;
  modal('Zoho Mail settings', `
    ${c.lastError && c.status !== 'ok' ? `<div class="callout ${c.status === 'connect' ? 'warn' : 'bad'} u-mb-14px">${ic('triangle-alert')}<div class="small"><b>Last problem:</b> ${esc(c.lastError)}</div></div>` : ''}
    <p class="small muted">These settings are yours alone. Passwords and secrets are stored encrypted and are never shown again — leave a secret field empty to keep the saved one.</p>
    <div class="zs-sec"><h4>How Square connects</h4><p>Pick one. Both store all received and sent emails in Square.</p>
      <div class="zs-mode" role="radiogroup"><label class="${mode === 'imap' ? 'on' : ''}"><input type="radio" name="zsMode" value="imap" ${mode === 'imap' ? 'checked' : ''} data-change="zsMode"><div><b>Zoho email + app password</b><small>Recommended. Reads every folder over IMAP and sends with SMTP. Fastest full import.</small></div></label>
      <label class="${mode === 'api' ? 'on' : ''}"><input type="radio" name="zsMode" value="api" ${mode === 'api' ? 'checked' : ''} data-change="zsMode"><div><b>Zoho OAuth (Connect Zoho)</b><small>Sign in to Zoho once. Uses your own Zoho API client, or the one set up on the server.</small></div></label></div></div>

    <div class="zs-sec" id="zsImap" ${mode === 'imap' ? '' : 'hidden'}><h4>Mailbox sign-in</h4><p>Create an app password in Zoho, then paste it here.</p>
      <div class="form-grid">${field('Zoho email address', inp({ id: 'zsEmail', t: 'email', v: c.email || '', ph: 'name@voltechhr.in' }), { req: true })}
      ${field('App password', `<div class="input-ic" style="position:relative"><input class="input" id="zsPass" type="password" autocomplete="new-password" placeholder="${c.hasPassword ? '•••••••• saved — leave empty to keep' : 'e.g. abcd efgh ijkl mnop'}" data-noglossary><button type="button" class="btn sm icon ghost" style="position:absolute;right:4px;top:50%;transform:translateY(-50%)" data-act="zsShow" aria-label="Show password">${ic('eye', 'sm')}</button></div>`, { req: !c.hasPassword, hint: c.hasPassword ? 'An app password is saved.' : '' })}
      ${field('Account type', sel([['org', 'Organisation (paid) — e.g. @voltechhr.in'], ['personal', 'Free or personal Zoho account'], ['custom', 'Other — enter the servers']], { id: 'zsType', v: c.accountType, attr: 'data-change="zsType"' }))}
      ${field('Zoho data centre', sel(ZS_DCS, { id: 'zsDc', v: c.dc, attr: 'data-change="zsType"' }))}
      ${field('Zoho sign-in name (optional)', inp({ id: 'zsLogin', v: c.loginUser && c.loginUser !== c.email ? c.loginUser : '', ph: 'Same as the email address' }), { hint: 'Only if you sign in to Zoho with a different name.' })}
      ${field('Servers', `<div id="zsHosts" class="small muted" style="padding-top:8px"></div>`)}</div>
      <div class="form-grid u-mt-3" id="zsCustom" ${c.accountType === 'custom' ? '' : 'hidden'}>${field('IMAP server', inp({ id: 'zsImapH', v: c.imapHost || '' }))}${field('IMAP port', inp({ id: 'zsImapP', t: 'number', v: c.imapPort || 993 }))}${field('SMTP server', inp({ id: 'zsSmtpH', v: c.smtpHost || '' }))}${field('SMTP port', inp({ id: 'zsSmtpP', t: 'number', v: c.smtpPort || 465 }))}</div>
      <details class="u-mt-3"><summary class="small" style="cursor:pointer">How to create a Zoho app password</summary><ol class="zs-steps"><li>In Zoho Mail open <b>Settings → Mail Accounts → IMAP Access</b> and switch IMAP access on.</li><li>Open <b>accounts.zoho.in → Security → App Passwords</b> and choose <b>Generate New Password</b>.</li><li>Name it “Square”, copy the password Zoho shows (shown once) and paste it above.</li><li>If you change your Zoho password or delete the app password, enter a new one here.</li></ol></details>
      <div class="row tight u-mt-3">${btn('Test connection', { c: 'sm', ic: 'plug', act: 'zsTest' })}<span class="small" id="zsTestOut" role="status"></span></div></div>

    <div class="zs-sec" id="zsApi" ${mode === 'api' ? '' : 'hidden'}><h4>Zoho OAuth</h4><p>${d.serverClient ? 'An API client is already set up on the server — you can leave Client ID and Secret empty.' : 'Register a Server-based Application in the Zoho API Console and enter its keys here.'}</p>
      <div class="form-grid">${field('Client ID', inp({ id: 'zsCid', v: c.clientId || '', ph: d.serverClient ? 'Use the server’s client' : '1000.XXXXXXXX' }))}
      ${field('Client Secret', `<input class="input" id="zsCsec" type="password" autocomplete="new-password" placeholder="${c.hasClientSecret ? '•••••••• saved — leave empty to keep' : ''}" data-noglossary>`)}
      ${field('Zoho data centre', sel(ZS_DCS, { id: 'zsDc2', v: c.dc }))}
      ${field('Redirect URI to register in Zoho', `<div class="row tight"><code class="small" style="overflow-wrap:anywhere">${esc(d.redirectUri || 'Set APP_URL in backend/.env')}</code></div>`, { hint: 'Zoho API Console → your client → Authorised Redirect URIs.' })}</div>
      <p class="small u-mt-3">${d.oauthConnected ? `${ic('circle-check', 'sm')} Connected to Zoho as <b>${esc(d.oauthEmail || 'your account')}</b>. ${btn('Connect again', { c: 'sm ghost', act: 'zsConnect' })}` : `Save, then ${btn('Connect Zoho', { c: 'sm', ic: 'plug', act: 'zsConnect' })} to sign in to Zoho.`}</p></div>

    <div class="zs-sec"><h4>Keeping in sync</h4><p>Square checks Zoho in the background — also while you are signed out — and stores every new email.</p>
      <div class="form-grid">${field('Check for new mail every', sel([['1', '1 minute'], ['2', '2 minutes'], ['5', '5 minutes'], ['10', '10 minutes'], ['15', '15 minutes'], ['30', '30 minutes'], ['60', '1 hour']], { id: 'zsEvery', v: String(c.syncMinutes) }))}
      ${field('Import', sel([['all', 'The whole mailbox'], ['since', 'Only emails since a date']], { id: 'zsHist', v: c.historyFrom ? 'since' : 'all', attr: 'data-change="zsHist"' }))}
      <div class="field" id="zsSinceF" ${c.historyFrom ? '' : 'hidden'}><label>Since</label>${inp({ id: 'zsSince', t: 'date', v: c.historyFrom || '' })}</div></div>
      <div class="u-mt-3">${sw('Synchronise automatically', c.syncEnabled, 'zsAuto')}</div><div class="u-mt-2">${sw('Also store Spam and Trash', c.includeJunk, 'zsJunk')}</div></div>

    <div class="zs-sec"><h4>About you</h4><div class="form-grid">${field('Your name on sent emails', inp({ id: 'zsName', v: c.displayName || d.defaults.displayName || '' }))}
      ${field('Other addresses of yours (optional)', inp({ id: 'zsAlias', v: c.aliases || '', ph: 'alias@voltechhr.in, …' }), { hint: 'Mail from these counts as sent by you.' })}</div></div>
    <p class="small" id="zsErr" role="alert" style="color:var(--bad);margin-top:10px"></p>`,
    { size: 'lg', sub: 'Your own Zoho mailbox', foot: `${d.config ? `<button class="btn ghost" data-act="zsRemove" style="margin-right:auto">${ic('unplug', 'sm')}Disconnect</button>` : ''}<button class="btn" data-act="closeAll">Cancel</button>${btn('Save', { c: 'primary', act: 'zsSave' })}` });
  ACT.zsType();
};
const zsMode = () => ($('input[name="zsMode"]:checked') || {}).value || 'imap';
ACT.zsMode = () => { const m = zsMode(); $('#zsImap').hidden = m !== 'imap'; $('#zsApi').hidden = m !== 'api'; $$('.zs-mode label').forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); };
ACT.zsType = () => {
  const t = $('#zsType')?.value, dc = $('#zsDc')?.value || 'in', p = ZM.cfg.defaults.presets[dc] || ZM.cfg.defaults.presets.in;
  if (!t) return;
  $('#zsCustom').hidden = t !== 'custom';
  $('#zsHosts').innerHTML = t === 'custom' ? 'Enter them below.' : `IMAP <b>${esc(p[t].imap)}</b> : 993 · SMTP <b>${esc(p[t].smtp)}</b> : 465`;
  if ($('#zsDc2')) $('#zsDc2').value = dc;
};
ACT.zsHist = () => { $('#zsSinceF').hidden = $('#zsHist').value !== 'since'; };
ACT.zsShow = el => { const i = $('#zsPass'); i.type = i.type === 'password' ? 'text' : 'password'; el.innerHTML = ic(i.type === 'password' ? 'eye' : 'eye-off', 'sm'); };
function zsForm() {
  const m = zsMode();
  return {
    mode: m, email: (m === 'imap' ? $('#zsEmail').value : '').trim(), appPassword: $('#zsPass').value, accountType: $('#zsType').value, dc: m === 'api' ? $('#zsDc2').value : $('#zsDc').value, loginUser: $('#zsLogin').value.trim(),
    imapHost: $('#zsImapH').value.trim(), imapPort: +$('#zsImapP').value || 993, smtpHost: $('#zsSmtpH').value.trim(), smtpPort: +$('#zsSmtpP').value || 465,
    clientId: $('#zsCid').value.trim(), clientSecret: $('#zsCsec').value.trim(),
    syncMinutes: +$('#zsEvery').value, historyFrom: $('#zsHist').value === 'since' ? $('#zsSince').value : '', syncEnabled: $('#zsAuto').checked, includeJunk: $('#zsJunk').checked,
    displayName: $('#zsName').value.trim(), aliases: $('#zsAlias').value.trim(),
  };
}
ACT.zsTest = async el => {
  const out = $('#zsTestOut'); out.style.color = ''; out.textContent = 'Signing in to Zoho…'; el.disabled = true;
  try {
    const r = await zmApi('/mailbox/config/test', { method: 'POST', body: zsForm() });
    out.style.color = r.smtp ? 'var(--ok)' : 'var(--warn,#b26b00)';
    out.innerHTML = `${ic(r.smtp ? 'circle-check' : 'triangle-alert', 'sm')} Signed in · ${r.folders} folders${r.inbox ? ` · Inbox ${zmNum(r.inbox.messages)} emails` : ''}${r.smtp ? ' · sending works' : ` · sending refused: ${esc(r.smtpError || '')}`}`;
  } catch (e) { out.style.color = 'var(--bad)'; out.textContent = e.message; }
  finally { el.disabled = false; }
};
ACT.zsSave = async (el, ev, confirmSwitch) => {
  const f = zsForm(), err = $('#zsErr'); err.textContent = '';
  if (f.mode === 'api' && !f.clientId && !ZM.cfg.serverClient) { err.textContent = 'Zoho OAuth needs a Zoho API client: enter your Client ID and Client Secret, or use “Zoho email + app password”.'; $('#zsCid').focus(); return; }
  if (f.historyFrom === '' && $('#zsHist').value === 'since') { err.textContent = 'Choose the date to import from.'; return; }
  el.disabled = true; el.setAttribute('aria-busy', 'true'); if (f.mode === 'imap') err.innerHTML = `<span class="faint">Checking the sign-in with Zoho…</span>`;
  const needConnect = f.mode === 'api' && !ZM.cfg.oauthConnected;
  try {
    const r = await zmApi('/mailbox/config', { method: 'PUT', body: { ...f, confirmSwitch: !!confirmSwitch } });
    closeAll(); toast(r.warning ? esc(r.warning) : needConnect ? 'Saved · opening Zoho to sign in…' : 'Saved · fetching your emails from Zoho', r.warning ? 'warn' : 'ok');
    if (needConnect) {   /* straight on to Zoho's sign-in page; if that can't start, the page says why */
      try { const { url } = await zmApi('/zoho/connect?back=inbox'); location.assign(url); return; }
      catch (x) { toast(esc(x.message), 'bad'); }
    }
    Object.assign(ZM, { cfg: null, st: null, folders: null, list: null, sel: null, read: null, box: 'inbox', page: 1 }); ZM.checked.clear(); rerender();
  } catch (e) {
    el.disabled = false; el.removeAttribute('aria-busy');
    if (e.body && e.body.code === 'switch') { if (confirm(`${e.message}\n\nReplace the stored emails?`)) ACT.zsSave(el, ev, true); else err.textContent = 'Not saved. The stored emails are unchanged.'; return; }
    err.textContent = e.message;
  }
};
ACT.zsConnect = async () => { try { const { url } = await zmApi('/zoho/connect?back=inbox'); location.assign(url); } catch (e) { toast(esc(e.message), 'bad'); } };
ACT.zsRemove = () => {
  cstConfirm('Disconnect your Zoho Mail?', 'Square stops checking your Zoho mailbox and forgets the saved app password. The emails already stored stay in Square. Nothing changes in Zoho Mail.', 'Disconnect', async () => {
    try { await zmApi('/mailbox/config', { method: 'DELETE' }); closeAll(); toast('Zoho Mail disconnected · stored emails kept'); Object.assign(ZM, { cfg: null, st: null, folders: null, list: null, sel: null, read: null }); rerender(); }
    catch (e) { toast(esc(e.message), 'bad'); }
  }, { icon: 'unplug' });
};

/* back from Zoho's sign-in page */
{
  const p = new URLSearchParams(location.search), z = p.get('zoho');
  if (z) {
    setAddress(location.pathname);   // drop ?zoho= from the address
    setTimeout(() => toast({ connected: 'Zoho connected · fetching your emails', denied: 'Zoho sign-in was cancelled', client: 'Zoho did not accept the Client ID / Secret — check them and the data centre in Settings', cert: 'The connection to Zoho was blocked by a certificate problem — see the message on the Zoho Mail page', failed: 'Zoho sign-in didn’t work — the reason is shown on the Zoho Mail page' }[z] || 'Back from Zoho', z === 'connected' ? 'ok' : 'warn'), 600);
  }
}

/* menu: one "Inbox" entry for sending and receiving real Zoho mail (page /inbox; the old /zohomail address still opens it).
   The old prototype intake pages (demo client emails) leave the menu — under account menu → More pages as
   "Client email intake"; Duplicate Cases moves to Case Management. */
{
  const mi = NAV.findIndex(x => x.g === 'Mailbox');
  if (mi >= 0) {
    const old = NAV[mi].items, dup = old.find(i => i[0] === 'duplicates');
    NAV[mi] = { g: 'Inbox', items: [['inbox', 'Inbox', 'inbox', INT]] };
    const cm = NAV.find(x => x.g === 'Case Management');
    if (dup && cm && !cm.items.some(i => i[0] === 'duplicates')) cm.items.push(dup);
    /* the prototype intake page keeps working under new ids */
    NAV_AT['intake-mail'] = NAV_AT.inbox; NAV_AT['intake-sent'] = NAV_AT.sent;
    delete NAV_AT.inbox; delete NAV_AT.sent;
    const more = NAV_MORE[0];
    if (more) [['intake-mail', 'Client email intake', 'inbox'], ['intake-sent', 'Client email intake · sent', 'send']].forEach(([id, l, i]) => { if (!more.items.some(x => x[0] === id)) more.items.push([id, l, i, R_MAIL]); });
  }
  NAV_ICON.Inbox = 'inbox'; BNAV_SHORT.Inbox = 'Inbox';
  TITLES.inbox = ['Inbox', '']; TITLES.zohomail = ['Inbox', ''];
  NAV_DESC.inbox = ZM_DESC; NAV_DESC['intake-mail'] = 'Demo client emails for case intake (prototype).';
  if (pathRoute() === 'zohomail') setAddress(`/inbox${location.search}`);
  addEventListener('sq:route', () => { if (pathRoute() === 'zohomail') { setAddress('/inbox'); render(); } });
  TITLES['intake-mail'] = ['Client email intake', 'More pages']; TITLES['intake-sent'] = ['Client email intake · sent', 'More pages'];
}

/* ---------------------------------------------------------------- new-mail popups (live, on every page)
   One Server-Sent Events connection per open tab (/api/mailbox/events). The server announces each new email as soon
   as it is stored — within seconds of arriving in Zoho for app-password mailboxes (IMAP push). A popup shows the
   sender, subject and the start of the message; with desktop alerts on, a system notification too while the
   tab is in the background. Emails that arrived while the page was closed or offline are shown once on reconnect. */
const ZN = { es: null, lastId: +sessionStorage.getItem('sq.mail.last') || 0, shown: new Set(), retry: 0 };
const znBox = () => { let b = $('#znBox'); if (!b) { b = document.createElement('div'); b.id = 'znBox'; b.className = 'zn-box'; b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); } return b; };
const znInitials = s => String(s || '?').replace(/<[^>]*>/g, '').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
/* one popup card — used for new email and for new Zoho Cliq messages (window.sqNotify) */
const ZN_OPEN = new Map();
function znCard({ key, kind = 'mail', eyebrow, who, title, text, at, open, desktopTitle }) {
  if (ZN.shown.has(key)) return;
  ZN.shown.add(key);
  const el = document.createElement('div');
  el.className = `zn zn-${kind}`; el.setAttribute('role', 'status');
  ZN_OPEN.set(key, open);
  el.innerHTML = `<span class="zn-av" aria-hidden="true">${esc(znInitials(who))}</span><div class="zn-tx"><div class="zn-top"><span class="zn-eb">${ic(kind === 'cliq' ? 'message-circle' : 'mail', 'sm')}${esc(eyebrow)}</span><span class="tiny faint">${esc(at || '')}</span></div>
    <b class="zn-who">${esc(who)}</b>${title ? `<div class="zn-sub">${esc(title)}</div>` : ''}<div class="zn-snip">${esc(String(text || '').slice(0, 160))}</div>
    <div class="zn-act"><button class="btn sm primary" data-act="znOpen" data-k="${esc(key)}">Open</button><button class="btn sm ghost" data-act="znClose">Dismiss</button></div></div>
    <button class="zn-x" data-act="znClose" aria-label="Dismiss">${ic('x', 'sm')}</button>`;
  const box = znBox();
  box.prepend(el);
  while (box.children.length > 3) box.lastElementChild.remove();
  let t = setTimeout(() => znGone(el), 12000);
  el.addEventListener('mouseenter', () => clearTimeout(t));
  el.addEventListener('mouseleave', () => { t = setTimeout(() => znGone(el), 6000); });
  try {   /* desktop alert while the tab is in the background */
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      const n = new Notification(desktopTitle || who, { body: [title, String(text || '').slice(0, 120)].filter(Boolean).join('\n'), tag: `sq-${key}` });
      n.onclick = () => { window.focus(); if (open) open(); n.close(); };
    }
  } catch (e) { /* not allowed here */ }
}
function znPopup(m) {
  if (!m) return;
  const who = m.fromName || m.fromAddr || 'Unknown sender';
  znCard({ key: `mail-${m.id}`, kind: 'mail', eyebrow: 'New email', who, title: m.subject || '(no subject)', text: m.snippet, at: zmWhen(m.at), desktopTitle: `${who} — new email`, open: () => znOpenMail(m.id, m.thread) });
}
window.sqNotify = o => znCard(o);
function znGone(el) { if (!el.isConnected) return; el.classList.add('out'); setTimeout(() => el.remove(), 250); }
function znOpenMail(id, thread) {
  ZM.box = 'inbox'; ZM.page = 1; ZM.view = thread ? 'threads' : 'messages';
  ZM.sel = thread ? { thread } : { id: +id }; ZM.read = null; ZM.readErr = ''; ZM.open = new Set(); ZM.showOrig = new Set();
  if (zmIsRoute() && zmMounted()) { zmPaint('reader'); zmLoadReader(); zmLoadList(true); } else go('inbox');
}
ACT.znOpen = el => { znGone(el.closest('.zn')); const f = ZN_OPEN.get(el.dataset.k); if (f) f(); };
ACT.znClose = el => znGone(el.closest('.zn'));
function znRemember(id) { if (id > ZN.lastId) { ZN.lastId = id; try { sessionStorage.setItem('sq.mail.last', String(id)); } catch (e) { /* ignore */ } } }
async function znCatchUp() {
  try {
    const r = await zmApi(`/mailbox/new?after=${ZN.lastId}`);
    if (ZN.lastId) {
      r.rows.slice().reverse().forEach(znPopup);
      if (r.total > r.rows.length) toast(`${r.total} new emails · <a href="/inbox">open Mail</a>`, 'info');
    }
    znRemember(r.maxId);
  } catch (e) { /* not set up / offline */ }
}
function znStart() {
  if (ZN.es || isClient() || !S.role || typeof EventSource === 'undefined') return;
  const es = new EventSource(SQ_BRIDGE.apiUrl('/mailbox/events'), { withCredentials: true });
  ZN.es = es;
  es.addEventListener('hello', () => { ZN.retry = 0; znCatchUp(); });
  es.addEventListener('mail', e => {
    let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    znRemember(m.id); znPopup(m);
    if (zmMounted() && ZM.st?.configured) { zmLoadFolders().then(() => zmPaint('rail')); if (ZM.page === 1 && !ZM.checked.size) zmLoadList(true); }
  });
  es.addEventListener('changed', () => {
    if (zmMounted() && ZM.st?.configured) { zmApi('/mailbox/status').then(st => { ZM.st = st; zmPaint('status'); }).catch(() => {}); zmLoadFolders().then(() => zmPaint('rail')); if (ZM.page === 1 && !ZM.checked.size) zmLoadList(true); }
  });
  es.onerror = () => {
    /* signed out, or the server is restarting: the browser retries by itself; give up after a long run of failures */
    if (es.readyState === EventSource.CLOSED) { ZN.es = null; if (++ZN.retry < 20) setTimeout(znStart, Math.min(60000, 3000 * ZN.retry)); }
  };
}
/* start once the app has signed in, and stop on sign-out */
setInterval(() => { if (S.role && !isClient() && S.route !== 'login') znStart(); else if (ZN.es && (!S.role || S.route === 'login')) { ZN.es.close(); ZN.es = null; } }, 2000);
ACT.znDesktop = async () => {
  if (!('Notification' in window)) return toast('This browser can’t show desktop alerts', 'warn');
  const p = await Notification.requestPermission();
  toast(p === 'granted' ? 'Desktop alerts on — you’ll be told about new email even when Square is in the background' : 'Desktop alerts were not allowed. You can allow them in the browser’s site settings.', p === 'granted' ? 'ok' : 'warn');
  zmPaint('status');
};

/* ---------------------------------------------------------------- Client Master → client → Emails
   Only this person's emails sent to or received from the client's registered contact addresses. */
const ZCM = { key: '', data: null, err: '', contact: 'all', page: 1, read: null };
function cstTabEmails(c) {
  const key = `${c.id}|${ZCM.contact}|${ZCM.page}`;
  if (ZCM.key !== key) { ZCM.key = key; ZCM.data = null; ZCM.err = ''; zcLoad(c.id); }
  const d = ZCM.data;
  if (ZCM.err) return card('', `<div class="card-b"><div class="callout bad">${ic('circle-x')}<div>${esc(ZCM.err)}</div></div></div>`);
  if (!d) return card('', '<div class="card-b faint small">Loading emails…</div>');
  if (!d.configured) return card('', `<div class="card-b">${empty('Set up your Mail first', 'Emails with this client’s contacts appear here once your Zoho mailbox is connected in Mail.', 'mail', btn('Open Inbox', { c: 'sm primary', act: 'go', data: 'data-r="inbox"' }))}</div>`);
  if (!d.contacts.length) return card('', `<div class="card-b">${empty('No contact email addresses', 'Add email addresses to this client’s contacts (Edit → Contacts) to see the emails exchanged with them.', 'users')}</div>`);
  const chip = (v, l, n) => `<button class="btn sm ${ZCM.contact === v ? 'primary' : ''}" aria-pressed="${ZCM.contact === v}" data-act="zcContact" data-v="${esc(v)}">${l}${n ? ` <span style="opacity:.7;font-weight:400">${esc(n)}</span>` : ''}</button>`;
  const rows = d.rows.length ? d.rows.map(m => `<div class="zl ${!m.read && m.dir === 'in' ? 'u' : ''}" data-act="zcOpen" data-k="${esc(m.thread)}">
      ${zmDir(m.hasOut && !m.hasIn ? 'out' : m.dir)}
      <div class="grow" style="min-width:0"><div class="row between" style="gap:8px"><span class="who">${m.unread ? '<span class="dot"></span>' : ''}${esc(m.contacts.map(x => x.name || x.email).join(', '))}${m.count > 1 ? `<span class="cnt">${m.count}</span>` : ''}</span><span class="tiny faint nowrap">${zmWhen(m.at)}</span></div>
      <div class="row between" style="gap:8px"><span class="sub">${esc(m.subject || '(no subject)')}</span><span class="ico">${m.attach ? ic('paperclip', 'sm') : ''}</span></div>
      <small class="snip">${m.dir === 'out' ? 'You: ' : ''}${esc(m.snippet || '')}</small></div></div>`).join('')
    : `<div class="card-b">${empty('No emails yet', ZCM.contact === 'all' ? 'No emails between your mailbox and this client’s contacts.' : 'No emails between your mailbox and this contact.', 'mail')}</div>`;
  const pages = Math.max(1, Math.ceil(d.total / d.size));
  const target = ZCM.contact === 'all' ? d.contacts.find(x => x.primary) || d.contacts[0] : d.contacts.find(x => x.id === ZCM.contact);
  return `<section class="cdx-c"><header><h3><span class="cdx-ci">${ic('mail', 'sm')}</span>Emails with ${esc(c.name)}<span class="cdx-n">${zmNum(d.total)}</span></h3>
      <span class="row tight">${typeof baCanCreate === 'function' && baCanCreate() && c.code ? `<button class="cdx-hb" data-act="createBatch" data-client="${esc(c.code)}">${ic('layers', 'sm')}Create batch</button>` : ''}${target ? `<button class="cdx-hb" data-act="zcNew" data-to="${esc(target.name ? `${target.name} <${target.email}>` : target.email)}">${ic('pencil', 'sm')}New email</button>` : ''}</span></header>
    <p class="tiny faint" style="margin:-4px 0 10px">Only emails in your mailbox sent to or received from this client’s registered contacts. Other emails are not shown.</p>
    <div class="row tight u-mb-14px" style="flex-wrap:wrap;gap:6px">${chip('all', 'All contacts', d.contacts.length)}${d.contacts.map(x => chip(x.id, esc(x.name || x.email), x.email)).join('')}</div>
    <div class="zmx-list" data-noglossary style="border:1px solid var(--border);border-radius:10px;overflow:hidden">${rows}</div>
    ${pages > 1 ? `<div class="tfoot"><span>Page ${d.page} of ${pages}</span><div class="pager"><button data-act="zcPage" data-p="${d.page - 1}" ${d.page <= 1 ? 'disabled' : ''} aria-label="Newer">${ic('chevron-left', 'sm')}</button><button data-act="zcPage" data-p="${d.page + 1}" ${d.page >= pages ? 'disabled' : ''} aria-label="Older">${ic('chevron-right', 'sm')}</button></div></div>` : ''}</section>`;
}
async function zcLoad(clientId) {
  const key = ZCM.key;
  try { const r = await zmApi(`/mailbox/client-mail?client=${encodeURIComponent(clientId)}&contact=${encodeURIComponent(ZCM.contact)}&page=${ZCM.page}`); if (key === ZCM.key) ZCM.data = r; }
  catch (e) { if (key === ZCM.key) ZCM.err = e.message; }
  if (key === ZCM.key && S.route === 'customer' && S.tab.cst === 'emails') rerender();
}
ACT.zcContact = el => { ZCM.contact = el.dataset.v; ZCM.page = 1; rerender(); };
ACT.zcPage = el => { ZCM.page = Math.max(1, +el.dataset.p); rerender(); };
ACT.zcNew = el => {
  zmApi('/mailbox/status').then(st => { ZM.st = ZM.st || st; zmSyncFrom(); }).catch(() => {}).finally(() => {
    const to = zmAddr(el.dataset.to);
    if (typeof emCompose === 'function') emCompose({ to: [to] }); else ACT.zmComposeModal({ dataset: { mode: 'new', to } });
  });
};
ACT.zcOpen = async el => {
  const k = el.dataset.k;
  try {
    const r = await zmApi(`/mailbox/client-mail/thread/${k}?client=${encodeURIComponent(S.custId)}&contact=${encodeURIComponent(ZCM.contact)}`);
    ZM.read = r; ZM.open = new Set([r.messages[r.messages.length - 1].id, ...r.messages.filter(m => !m.read).map(m => m.id)]); ZM.showOrig = new Set();
    modal(esc(r.subject || '(no subject)'), `<div id="zcRead" data-noglossary>${[...r.messages].reverse().map((m, i) => zmMsgHtml(m, i === 0)).join('')}</div>`, { size: 'lg', sub: 'Only the emails with this client’s contacts', foot: '<button class="btn" data-act="closeAll">Close</button>' });
    setTimeout(zmFitFrames, 30);
    const unread = r.messages.filter(m => !m.read && !m.removed).map(m => m.id);
    if (unread.length) zmApi('/mailbox/messages/flags', { method: 'POST', body: { ids: unread, read: true } }).catch(() => {});
  } catch (e) { toast(esc(e.message), 'bad'); }
};
