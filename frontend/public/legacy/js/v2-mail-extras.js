/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */
/* Inbox additions (December 2026)
   · Favourites   star an email or a conversation (stored as Zoho's flag); "Favourites" in the folder list shows them
   · Folders      create, rename and delete your own folders (empty ones only); they are created in Zoho Mail too
   · Move         move an email / a conversation to another folder (Zoho Mail is updated)
   · Full screen  read an email over the whole window (Esc to leave)
   · New tab      open an email in its own browser tab (/mailview?mail=<id>)
   · Formatting   reply, reply all, forward and "Edit a copy" keep the original email exactly — tables, pictures,
                  signatures, colours and alignment. The original sits in its own editable frame; when the email is
                  sent its styles are written onto each element (inline), which is how mail programs keep layout. */

/* ---------------------------------------------------------------- isolated, editable email frames */
const MX = { seq: 0 };
const mxDoc = html => `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>html,body{margin:0}body{font:14px/1.55 Inter,system-ui,sans-serif;color:#111;padding:8px 10px;word-wrap:break-word;overflow-wrap:anywhere}img{max-width:100%;height:auto}blockquote{margin:0 0 0 .8ex;border-left:2px solid #ccc;padding-left:1ex}</style></head><body>${html}</body></html>`;
/* email HTML that is safe to put in a frame: no scripts, forms or remote style sheets; layout (style) kept */
const mxSafe = html => SQ_BRIDGE.sanitizeMail ? SQ_BRIDGE.sanitizeMail(html) : SQ_BRIDGE.sanitize(html);
function mxFrame(id, html, { editable = true, min = 140, max = 520 } = {}) {
  return `<iframe class="mx-frame" id="${id}" title="Original email" sandbox="allow-same-origin allow-popups" referrerpolicy="no-referrer" data-min="${min}" data-max="${max}" data-edit="${editable ? 1 : 0}" style="width:100%;height:${min}px;border:0;background:#fff" srcdoc="${esc(mxDoc(html))}"></iframe>`;
}
/* after the frame is in the page: switch on editing, size it to its content, report changes */
function mxBind(id, onChange) {
  const f = document.getElementById(id); if (!f) return;
  const ready = () => {
    const d = f.contentDocument; if (!d || !d.body) return;
    if (f.dataset.edit === '1') { d.designMode = 'on'; d.body.spellcheck = true; }
    const fit = () => { const h = Math.min(+f.dataset.max, Math.max(+f.dataset.min, d.documentElement.scrollHeight + 4)); if (Math.abs(f.offsetHeight - h) > 2) f.style.height = h + 'px'; };
    fit(); setTimeout(fit, 250); [...d.images].forEach(im => im.addEventListener('load', fit));
    d.addEventListener('input', () => { fit(); onChange && onChange(d); });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') f.blur(); });
    onChange && onChange(d, true);
  };
  if (f.contentDocument && f.contentDocument.readyState === 'complete' && f.contentDocument.body && f.contentDocument.body.childNodes.length) ready(); else f.addEventListener('load', ready, { once: true });
}
/* the frame's content with its <style> rules written onto the elements (inline) — keeps layout in Gmail, Outlook … */
function mxInline(d) {
  const acc = new Map(), add = (el, css) => acc.set(el, (acc.get(el) || '') + css + ';');
  const rules = sh => { try { return [...sh.cssRules]; } catch (_) { return []; } };
  const walk = list => list.forEach(r => {
    if (r.type === 4) { try { if (!r.media.mediaText || /screen|all/i.test(r.media.mediaText) && !/max-width|min-width|print/i.test(r.media.mediaText)) walk([...r.cssRules]); } catch (_) { } return; }
    if (r.type !== 1 || /::?(hover|active|focus|visited|before|after|first-line|first-letter|selection|placeholder)/i.test(r.selectorText)) return;
    let els = []; try { els = [...d.querySelectorAll(r.selectorText)]; } catch (_) { return; }
    els.forEach(el => add(el, r.style.cssText));
  });
  [...d.styleSheets].forEach(sh => { if (sh.ownerNode && sh.ownerNode.parentNode === d.head && !sh.ownerNode.closest('body')) { /* the frame's own base style */ if (sh === d.styleSheets[0]) return; } walk(rules(sh)); });
  const clone = d.body.cloneNode(true), src = [...d.body.querySelectorAll('*')], dst = [...clone.querySelectorAll('*')];
  src.forEach((el, i) => { const css = acc.get(el); if (css) dst[i].setAttribute('style', css + (el.getAttribute('style') || '')); });
  clone.querySelectorAll('style,script,link,meta,title,base').forEach(x => x.remove());
  const bodyCss = acc.get(d.body) || '';
  return `<div${bodyCss ? ` style="${esc(bodyCss)}"` : ''}>${clone.innerHTML}</div>`;
}
const mxRaw = d => [...d.querySelectorAll('style')].filter((s, i) => i > 0 || s.closest('body')).map(s => s.outerHTML).join('') + d.body.innerHTML;

/* ---------------------------------------------------------------- reply / forward: the quoted original */
function mxQuoteBlock() {
  const q = EMC.quote, id = `mxq${++MX.seq}`;
  setTimeout(() => mxBind(id, d => { q.html = mxRaw(d); q.out = mxInline(d); }), 0);
  return `<div class="mx-q ${q.on ? '' : 'off'}"><div class="mx-qh"><label class="check small"><input type="checkbox" data-act="mxQuoteOn" ${q.on ? 'checked' : ''}> ${q.mode === 'fwd' ? 'Forwarded email' : 'Include the original email'}</label><span class="faint tiny">${esc(q.headText || '')} · kept exactly as received — you can edit it</span></div>
    ${q.on ? mxFrame(id, q.html, { min: 120, max: EMC.mode === 'max' ? 900 : 360 }) : ''}</div>`;
}
ACT.mxQuoteOn = el => { const ed = $('#emEd'); if (ed) EMC.body = ed.innerHTML; EMC.quote.on = el.checked; emPaint(); };
function mxQuoteOut() {
  const q = EMC.quote; if (!q || !q.on) return '';
  const body = q.out || mxSafe(q.html).replace(/<style[\s\S]*?<\/style>/gi, '');
  return q.mode === 'fwd'
    ? `<br><div class="sq-fwd">---------- Forwarded message ----------<br>${q.head}<br><br>${body}</div>`
    : `<br><div class="sq-quote"><div style="margin:0 0 6px;color:#555">${q.head}</div><blockquote style="margin:0 0 0 .8ex;border-left:2px solid #ccc;padding-left:1ex">${body}</blockquote></div>`;
}
/* keep edits made in the quote frame when the compose window repaints */
{
  const paint = emPaint;
  emPaint = function () { const f = $('#emWin .mx-frame'); if (f && EMC && EMC.quote && f.contentDocument && f.contentDocument.body) { EMC.quote.html = mxRaw(f.contentDocument); EMC.quote.out = mxInline(f.contentDocument); } return paint.apply(this, arguments); };
}
/* Inbox → Reply / Reply all / Forward */
{
  const compose = ACT.zmCompose;
  ACT.zmCompose = el => {
    const mode = el.dataset.mode || 'new', orig = el.dataset.id && ZM.read ? ZM.read.messages.find(x => x.id === +el.dataset.id) : null;
    if (!orig || mode === 'new' || typeof emCompose !== 'function') return compose(el);
    closeAll(true); zmSyncFrom();
    const me = (ZM.st?.email || '').toLowerCase(), mine = new Set([me, ...String(ZM.cfg?.config?.aliases || '').split(/[,\s]+/)].filter(Boolean));
    const plain = v => zmSplit(v).map(zmAddr).filter(Boolean);
    const whoTxt = orig.dir === 'out' ? 'you' : orig.fromName ? `${orig.fromName} <${orig.fromAddr}>` : orig.fromAddr;
    const shown = orig.edit && !ZM.showOrig.has(orig.id) ? orig.edit.body : orig.html || `<p>${esc(orig.text || '').replace(/\n/g, '<br>')}</p>`;
    const html = mxSafe(shown), subj = String(orig.subject || '');
    if (mode === 'fwd') {
      return emCompose({ subject: `Fwd: ${subj.replace(/^(fw|fwd)\s*:\s*/i, '')}`, body: '<p><br></p>',
        quote: { mode: 'fwd', html, head: `<b>From:</b> ${esc(whoTxt)}<br><b>Date:</b> ${esc(zmFull(orig.at))}<br><b>Subject:</b> ${esc(subj)}<br><b>To:</b> ${esc(orig.to || '')}${orig.cc ? `<br><b>Cc:</b> ${esc(orig.cc)}` : ''}`, headText: `From ${whoTxt}` },
        atts: orig.attachments.map(a => ({ name: a.name, size: a.size || 0, fwdId: a.id })) });
    }
    const target = orig.dir === 'out' ? orig.to : orig.replyTo || orig.fromAddr;
    const seen = new Set(), keep = a => { if (!a || mine.has(a) || seen.has(a)) return false; seen.add(a); return true; };
    const to = plain(target).filter(keep), cc = mode === 'all' ? plain(`${orig.dir === 'out' ? '' : orig.to || ''},${orig.cc || ''}`).filter(keep) : [];
    emCompose({ to, ccList: cc, replyTo: orig.id, subject: /^(re|aw)\s*:/i.test(subj) ? subj : `Re: ${subj}`, body: '<p><br></p>',
      quote: { mode: 'reply', html, head: `On ${esc(zmFull(orig.at))}, ${esc(whoTxt)} wrote:`, headText: `${whoTxt} · ${zmFull(orig.at)}` } });
  };
}

/* ---------------------------------------------------------------- "Edit a copy": edit in the email's own layout */
ACT.zmEdit = el => {
  closeAll(true);
  const m = ZM.read.messages.find(x => x.id === +el.dataset.id); if (!m) return;
  const subj = m.edit ? m.edit.subject || m.subject : m.subject, html = mxSafe(m.edit ? m.edit.body : m.html || `<p>${esc(m.text || '').replace(/\n/g, '<br>')}</p>`);
  modal('Edit email copy', `<div class="callout u-mb-14px">${ic('info')}<div class="small">You are editing a copy kept in Square. The email as received stays exactly as it is, in Zoho Mail and here. Tables, pictures and formatting are kept.</div></div>
    ${field('Subject', inp({ id: 'zmeSub', v: subj }), { full: true })}
    <div class="u-mt-3">${field('Email', `<div class="mx-tools" role="toolbar" aria-label="Formatting">${[['bold', 'B', 'Bold'], ['italic', 'I', 'Italic'], ['underline', 'U', 'Underline']].map(([c, l, t]) => `<button type="button" data-act="mxFmt" data-c="${c}" title="${t}"><${l.toLowerCase()}>${l}</${l.toLowerCase()}></button>`).join('')}<button type="button" data-act="mxFmt" data-c="removeFormat" title="Clear formatting of the selection">${ic('eraser', 'sm')}</button></div>${mxFrame('zmeFrame', html, { min: 260, max: 620 })}`, { full: true, hint: 'Correct names, numbers or details; remove signatures or disclaimers you don’t need.' })}</div>
    <div class="u-mt-3">${field('Why it was edited (optional)', inp({ id: 'zmeNote', v: m.edit ? m.edit.note || '' : '', ph: 'e.g. corrected candidate name spelling' }), { full: true })}</div><p class="small" id="zmeErr" role="alert" style="color:var(--bad)"></p>`,
    { size: 'lg', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Save edited copy', { c: 'primary', act: 'zmEditSave', data: `data-id="${m.id}"` })}` });
  mxBind('zmeFrame');
};
ACT.mxFmt = el => { const f = $('#zmeFrame'), d = f && f.contentDocument; if (!d) return; d.execCommand(el.dataset.c, false, null); f.focus(); };
ACT.zmEditSave = async el => {
  const f = $('#zmeFrame'), d = f && f.contentDocument; if (!d) return;
  if (!d.body.textContent.trim() && !d.body.querySelector('img,table')) { $('#zmeErr').textContent = 'The email can’t be empty.'; return; }
  const html = mxSafe(mxRaw(d));
  el.disabled = true;
  try { await zmApi(`/mailbox/messages/${el.dataset.id}/edit`, { method: 'PUT', body: { subject: $('#zmeSub').value.trim(), body: html, note: $('#zmeNote').value.trim() } }); closeAll(); toast('Edited copy saved · the original is unchanged'); zmLoadReader(); }
  catch (e) { el.disabled = false; $('#zmeErr').textContent = e.message; }
};

/* ---------------------------------------------------------------- favourites */
ACT.zmFav = (el, e) => {
  e && e.stopPropagation && e.stopPropagation();
  const k = el.dataset.k, m = (ZM.list?.rows || []).find(x => (ZM.view === 'threads' ? x.thread : String(x.id)) === k); if (!m) return;
  const on = !m.flagged; m.flagged = on; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on);
  if (ZM.read && ZM.sel && (ZM.view === 'threads' ? ZM.sel.thread === k : String(ZM.sel.id) === k)) { ZM.read.messages.forEach(x => { x.flagged = on; }); zmPaint('reader'); }
  zmFlags(m.ids || [m.id], { flagged: on }, on ? 'Added to Favourites' : 'Removed from Favourites');
};
document.addEventListener('keydown', e => { const s = e.target.closest && e.target.closest('.mb-star'); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); ACT.zmFav(s, e); } }, true);

/* ---------------------------------------------------------------- your folders */
const mxFolders = () => (ZM.folders || []).filter(f => f.synced && f.present !== false && f.kind !== 'drafts');
ACT.zmFolderNew = () => {
  modal('New folder', `${field('Folder name', `<input class="input" id="mxFName" maxlength="60" placeholder="e.g. Kaveri Logistics" autocomplete="off">`, { req: true, hint: 'Created in your Zoho Mail too. Up to 60 characters, no slashes.' })}<p class="small" id="mxFErr" role="alert" style="color:var(--bad)"></p>`,
    { size: 'sm', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Create folder', { c: 'primary', ic: 'folder-plus', act: 'mxFolderCreate' })}` });
};
ACT.mxFolderCreate = async el => {
  const n = ($('#mxFName').value || '').trim(), err = $('#mxFErr');
  if (!n) { err.textContent = 'Give the folder a name.'; $('#mxFName').focus(); return; }
  if (/[/\\]/.test(n)) { err.textContent = 'Folder names can’t contain slashes.'; return; }
  if ((ZM.folders || []).some(f => f.present !== false && f.name.toLowerCase() === n.toLowerCase())) { err.textContent = 'You already have a folder with this name.'; return; }
  el.disabled = true;
  try { const r = await zmApi('/mailbox/folders', { method: 'POST', body: { name: n } }); closeAll(); await zmLoadFolders(); zmPaint('rail'); toast(`Folder “${esc(r.folder.name)}” created`); }
  catch (e) { el.disabled = false; err.textContent = e.message; }
};
ACT.zmFolderMenu = el => { const f = (ZM.folders || []).find(x => x.id === +el.dataset.id); if (!f) return; menu(el, [{ h: f.name }, { l: 'Rename', ic: 'pencil', act: 'mxFolderRename', data: `data-id="${f.id}"` }, { l: 'Delete folder', ic: 'trash-2', act: 'mxFolderDel', data: `data-id="${f.id}"` }]); };
ACT.mxFolderRename = el => {
  closeAll(true); const f = (ZM.folders || []).find(x => x.id === +el.dataset.id); if (!f) return;
  modal('Rename folder', `${field('Folder name', `<input class="input" id="mxFName" maxlength="60" value="${esc(f.name)}" autocomplete="off">`, { req: true })}<p class="small" id="mxFErr" role="alert" style="color:var(--bad)"></p>`,
    { size: 'sm', foot: `<button class="btn" data-act="closeAll">Cancel</button>${btn('Rename', { c: 'primary', act: 'mxFolderRenameOk', data: `data-id="${f.id}"` })}` });
};
ACT.mxFolderRenameOk = async el => {
  const n = ($('#mxFName').value || '').trim(), err = $('#mxFErr');
  if (!n || /[/\\]/.test(n)) { err.textContent = 'Give the folder a name without slashes.'; return; }
  el.disabled = true;
  try { await zmApi(`/mailbox/folders/${el.dataset.id}`, { method: 'PUT', body: { name: n } }); closeAll(); await zmLoadFolders(); zmPaint('rail'); zmLoadList(true); toast('Folder renamed'); }
  catch (e) { el.disabled = false; err.textContent = e.message; }
};
ACT.mxFolderDel = el => {
  closeAll(true); const f = (ZM.folders || []).find(x => x.id === +el.dataset.id); if (!f) return;
  if (f.total) { toast(`“${esc(f.name)}” still has ${f.total} email${f.total === 1 ? '' : 's'} — move them to another folder first`, 'warn'); return; }
  cstConfirm(`Delete “${esc(f.name)}”?`, 'The empty folder is deleted from Square and from your Zoho Mail.', 'Delete folder', async () => {
    try { await zmApi(`/mailbox/folders/${f.id}`, { method: 'DELETE' }); if (ZM.box === String(f.id)) ZM.box = 'inbox'; await zmLoadFolders(); zmPaint('rail'); zmLoadList(true); toast('Folder deleted'); }
    catch (e) { toast(esc(e.message), 'bad'); }
  }, { icon: 'trash-2' });
};

/* ---------------------------------------------------------------- move to folder */
ACT.zmMoveMenu = el => {
  const ids = String(el.dataset.ids || '').split(',').map(Number).filter(Boolean); if (!ids.length) return;
  const cur = ZM.read && ZM.read.messages.find(m => ids.includes(m.id)), here = cur ? cur.folderId : null;
  const list = mxFolders().filter(f => f.id !== here);
  menu(el, [{ h: 'Move to' }, ...list.map(f => ({ l: f.name, ic: ZM_KIND_IC[f.kind] || 'folder', act: 'zmMoveTo', data: `data-ids="${ids.join(',')}" data-f="${f.id}"` })), '-', { l: 'New folder…', ic: 'folder-plus', act: 'zmFolderNew' }]);
};
ACT.zmMoveTo = async el => {
  closeAll(true);
  const ids = String(el.dataset.ids || '').split(',').map(Number).filter(Boolean), f = (ZM.folders || []).find(x => x.id === +el.dataset.f);
  try {
    const r = await zmApi('/mailbox/messages/move', { method: 'POST', body: { ids, folderId: +el.dataset.f } });
    toast(r.warning ? esc(r.warning) : `Moved to ${esc(r.folder || (f && f.name) || 'folder')}`, r.warning ? 'warn' : 'ok');
    if (S.route === 'mailview') { MV.data = null; rerender(); return; }
    ZM.sel = null; ZM.read = null; zmPaint('reader'); await zmLoadFolders(); zmPaint('rail'); zmLoadList(true);
  } catch (e) { toast(esc(e.message), 'bad'); }
};

/* ---------------------------------------------------------------- full screen + new tab */
ACT.zmFull = () => { ZM.full = !ZM.full; const r = $('#zmRead'); if (r) r.classList.toggle('zm-fs', ZM.full); document.body.classList.toggle('zm-fs-on', ZM.full); zmPaint('reader'); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ZM.full && !document.querySelector('.modal,.menu,#emWin')) { ACT.zmFull(); } });
addEventListener('sq:route', () => { if (ZM.full) { ZM.full = false; document.body.classList.remove('zm-fs-on'); } });
{ const paint = zmPaint; zmPaint = function (part) { const r = paint.apply(this, arguments); const el = $('#zmRead'); if (el) el.classList.toggle('zm-fs', !!ZM.full); return r; }; }
ACT.zmNewTab = el => { closeAll(true); const u = new URL('/mailview', location.origin); u.searchParams.set('mail', el.dataset.id); window.open(u.toString(), '_blank', 'noopener'); };

/* /mailview?mail=<id> — one email (and its conversation, newest first) on its own page */
const MV = { data: null, err: '', id: 0 };
TITLES.mailview = ['Email', 'Inbox'];
VIEWS.mailview = () => {
  const id = +(new URLSearchParams(location.search).get('mail') || 0);
  const top = `<div class="fx-head"><span class="ph-ic" aria-hidden="true">${ic('mail')}</span><div class="ph-tx"><span class="ph-eb">Inbox</span><h1>${MV.data ? esc(MV.data.subject || '(no subject)') : 'Email'}</h1><p>Opened in its own tab</p></div><div class="row nowr">${btn('Open Inbox', { ic: 'inbox', act: 'go', data: 'data-r="inbox"', c: 'fx-ghostbtn' })}</div></div>`;
  if (!id) return `${top}${card('', empty('No email chosen', 'Open an email from the Inbox and choose “Open in a new tab”.', 'mail'))}`;
  if (MV.id !== id) { MV.id = id; MV.data = null; MV.err = ''; }
  if (MV.err) return `${top}${card('', `<div class="card-b"><div class="callout bad">${ic('circle-x')}<div>${esc(MV.err)}</div></div></div>`)}`;
  if (!MV.data) { mvLoad(id); return `${top}${card('', '<div class="card-b faint">Loading the email…</div>')}`; }
  const ms = MV.data.messages, lastM = ms[ms.length - 1];
  setTimeout(zmFitFrames, 30);
  return `${top}<div class="card mv-card"><div class="mb-tool" style="padding:10px 14px"><div class="row nowr tight">
      ${btn('Reply', { c: 'sm primary', ic: 'reply', act: 'zmCompose', data: `data-mode="reply" data-id="${lastM.id}"` })}${btn('Reply all', { c: 'sm', ic: 'reply', act: 'zmCompose', data: `data-mode="all" data-id="${lastM.id}"` })}${btn('Forward', { c: 'sm', ic: 'forward', act: 'zmCompose', data: `data-mode="fwd" data-id="${lastM.id}"` })}
      ${btn(ms.some(m => m.flagged) ? 'Favourite' : 'Add to Favourites', { c: `sm ${ms.some(m => m.flagged) ? 'on' : ''}`, ic: 'star', act: 'mvFav' })}${btn('Move', { c: 'sm', ic: 'folder-input', act: 'zmMoveMenu', data: `data-ids="${(MV.data.ids || ms.map(m => m.id)).join(',')}"` })}</div>
      <span class="faint small">${ms.length} email${ms.length === 1 ? '' : 's'} · newest first</span></div>
    <div class="card-b" id="mvRead">${[...ms].reverse().map((m, i) => zmMsgHtml(m, i === 0)).join('')}</div></div>`;
};
async function mvLoad(id) {
  try {
    const st = await zmApi('/mailbox/status'); ZM.st = ZM.st || st;
    if (!ZM.cfg) { try { ZM.cfg = await zmApi('/mailbox/config'); } catch (_) { } }
    const m = await zmApi(`/mailbox/messages/${id}`);
    const t = m.thread ? await zmApi(`/mailbox/threads/${m.thread}`) : { subject: m.subject, ids: [m.id], messages: [m] };
    MV.data = t; ZM.read = t; ZM.sel = { id }; ZM.open = new Set(t.messages.map(x => x.id)); ZM.showOrig = new Set();
  } catch (e) { MV.err = e.message; }
  if (S.route === 'mailview') rerender();
}
ACT.mvFav = () => { const on = !MV.data.messages.some(m => m.flagged); MV.data.messages.forEach(m => { m.flagged = on; }); rerender(); zmApi('/mailbox/messages/flags', { method: 'POST', body: { ids: MV.data.ids || MV.data.messages.map(m => m.id), flagged: on } }).then(() => toast(on ? 'Added to Favourites' : 'Removed from Favourites')).catch(e => toast(esc(e.message), 'bad')); };
/* zmRepaint / toggles work on the new-tab page too */
{ const rp = zmRepaint; zmRepaint = function () { if (S.route === 'mailview') { const z = $('#mvRead'); if (z && ZM.read) { z.innerHTML = [...ZM.read.messages].reverse().map((m, i) => zmMsgHtml(m, i === 0)).join(''); zmFitFrames(); } return; } return rp.apply(this, arguments); }; }
