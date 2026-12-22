/*
 * Zoho Cliq — fixed at the bottom-right on every page: read and send Cliq messages without leaving Square.
 *
 * - Set-up inside the widget: Zoho Cliq has no app passwords, so it always uses Zoho OAuth ("Connect Zoho").
 *   The API client is the server's (backend/.env ZOHO_CLIENT_ID …) or the person's own (Client ID + Secret saved here,
 *   shared with the OAuth way of Mail).
 * - Chats list, open a chat, send; "New message" starts a chat with any colleague by email.
 * - New messages: count on the button, a popup (same as new email) and a desktop alert when Square is in the background.
 * - Zoho limits: chats list 20 calls / minute, messages 60 / minute. Polling: chats every 20 s (60 s in the
 *   background), the open chat every 5 s.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';

const LS = (uid, k) => `sq.cliq.${k}.${uid}`;
const loadLS = (key, d) => { try { return JSON.parse(localStorage.getItem(key)) ?? d; } catch { return d; } };
const saveLS = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } };
const hhmm = t => (t ? new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '');
const when = t => { if (!t) return ''; const d = new Date(t), now = new Date(); return d.toDateString() === now.toDateString() ? hhmm(t) : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }); };
const initials = s => String(s || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const Ic = ({ d, size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;
const I = {
  chat: '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', back: '<path d="m15 18-6-6 6-6"/>', send: '<path d="M3.714 3.048a.498.498 0 0 0-.683.627l2.843 7.627a2 2 0 0 1 0 1.396l-2.842 7.627a.498.498 0 0 0 .682.627l18-8.5a.5.5 0 0 0 0-.904z"/><path d="M6 12h16"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  min: '<path d="M5 12h14"/>', plus: '<path d="M5 12h14"/><path d="M12 5v14"/>', gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
};
const DCS = [['in', 'India (zoho.in)'], ['com', 'United States (zoho.com)'], ['eu', 'Europe (zoho.eu)'], ['com.au', 'Australia'], ['jp', 'Japan'], ['ca', 'Canada'], ['sa', 'Saudi Arabia'], ['uk', 'United Kingdom']];
/* colleagues from Square's user list (the legacy app's USERS), for "New message" */
const colleagues = () => { try { return (typeof USERS !== 'undefined' ? USERS : []).filter(u => u.email && !/client/i.test(u.role || '') && !/^Inactive/.test(u.status || '')); } catch { return []; } };   // eslint-disable-line no-undef
const isReconnect = e => e && e.body && ['reconnect', 'not_connected'].includes(e.body.code);

export default function CliqWidget({ user }) {
  const [open, setOpen] = useState(false);
  const [st, setSt] = useState(null);          // /zoho/status
  const [view, setView] = useState('list');    // list | chat | new | setup
  const [chats, setChats] = useState([]);
  const [err, setErr] = useState(null);        // { text, reconnect }
  const [cur, setCur] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState(() => loadLS(LS(user.id, 'seen'), {}));
  const [me, setMe] = useState(() => loadLS(LS(user.id, 'me'), null));   // own Cliq user id, learned from a sent message
  const [form, setForm] = useState({ clientId: '', clientSecret: '', dc: 'in', to: '', msg: '' });
  const listRef = useRef(null), first = useRef(true), known = useRef({}), sentIds = useRef(new Set());
  const ctx = useRef({}); ctx.current = { open, cur, view };

  const mine = useCallback(m => m.mine || (me && m.fromId === me) || (!me && st?.name && m.from === st.name), [me, st]);
  const unread = useMemo(() => chats.filter(c => c.last && c.last.time > (seen[c.id] || 0) && !((me && c.last.fromId === me) || (!me && st?.name && c.last.from === st.name))), [chats, seen, st, me]);

  const loadStatus = useCallback(() => api('/zoho/status').then(s => { setSt(s); setForm(f => ({ ...f, dc: s.ownClient?.dc || s.dc || 'in', clientId: f.clientId || s.ownClient?.clientId || '' })); }).catch(() => setSt({ configured: false, connected: false })), []);
  useEffect(() => { loadStatus(); }, [loadStatus]);
  const ready = !!(st && st.connected);

  const openChat = useCallback(c => { setCur(c); setMsgs([]); setView('chat'); setOpen(true); }, []);

  /* chats + new-message popups */
  const loadChats = useCallback(async () => {
    try {
      const { rows } = await api('/zoho/cliq/chats');
      const { open: isOpen, cur: c0, view: v0 } = ctx.current;
      if (!first.current) rows.forEach(c => {
        const prev = known.current[c.id];
        const fromMe = c.last && ((me && c.last.fromId === me) || (!me && st?.name && c.last.from === st.name));
        const watching = isOpen && v0 === 'chat' && c0 && c0.id === c.id && !document.hidden;
        if (c.last && prev != null && c.last.time > prev && !fromMe && !watching)
          window.sqNotify?.({ key: `cliq-${c.id}-${c.last.time}`, kind: 'cliq', eyebrow: 'Zoho Cliq', who: c.last.from || c.name, title: c.type === 'dm' ? '' : c.name, text: c.last.text, at: hhmm(c.last.time), desktopTitle: `${c.last.from || c.name} on Cliq`, open: () => openChat(c) });
      });
      rows.forEach(c => { known.current[c.id] = c.last ? c.last.time : 0; });
      if (first.current && !Object.keys(seen).length) { const s = {}; rows.forEach(c => { s[c.id] = c.last ? c.last.time : 0; }); setSeen(s); saveLS(LS(user.id, 'seen'), s); }
      first.current = false;
      setChats(rows); setErr(null);
    } catch (e) {
      setErr({ text: e.message, reconnect: isReconnect(e) });
      if (isReconnect(e)) loadStatus();
    }
  }, [st, me, seen, user.id, loadStatus, openChat]);
  useEffect(() => {
    if (!ready) return undefined;
    loadChats();
    let t;
    const tick = () => { t = setTimeout(() => { loadChats().finally(tick); }, document.hidden ? 60000 : 20000); };
    tick();
    return () => clearTimeout(t);
  }, [ready, loadChats]);

  /* the open chat */
  const loadMsgs = useCallback(async (chat, keepScroll) => {
    try {
      const { rows } = await api(`/zoho/cliq/chats/${encodeURIComponent(chat.id)}/messages?limit=50`);
      const mineMsg = rows.find(m => sentIds.current.has(m.id));
      if (mineMsg && mineMsg.fromId && mineMsg.fromId !== me) { setMe(mineMsg.fromId); saveLS(LS(user.id, 'me'), mineMsg.fromId); }
      setMsgs(rows);
      const last = rows.length ? rows[rows.length - 1].time : 0;
      setSeen(s => { const n = { ...s, [chat.id]: Math.max(last, (chat.last && chat.last.time) || 0) }; saveLS(LS(user.id, 'seen'), n); return n; });
      if (!keepScroll) requestAnimationFrame(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; });
    } catch (e) { setErr({ text: e.message, reconnect: isReconnect(e) }); }
  }, [user.id, me]);
  useEffect(() => {
    if (!open || view !== 'chat' || !cur) return undefined;
    loadMsgs(cur);
    const t = setInterval(() => { if (!document.hidden) loadMsgs(cur, true); }, 5000);
    return () => clearInterval(t);
  }, [open, view, cur, loadMsgs]);

  useEffect(() => { document.body.classList.toggle('cliq-open', open); return () => document.body.classList.remove('cliq-open'); }, [open]);
  useEffect(() => { const k = e => { if (e.key === 'Escape' && open) setOpen(false); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [open]);

  const send = async e => {
    e?.preventDefault();
    const t = text.trim(); if (!t || !cur || busy) return;
    setBusy(true);
    setMsgs(m => [...m, { id: `tmp-${Date.now()}`, from: st?.name || 'Me', time: Date.now(), text: t, mine: true, pending: true }]);
    setText('');
    requestAnimationFrame(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; });
    try {
      const r = await api(`/zoho/cliq/chats/${encodeURIComponent(cur.id)}/message`, { method: 'POST', body: { text: t } });
      if (r && r.id) sentIds.current.add(r.id);
      setTimeout(() => loadMsgs(cur), 700);
    } catch (ex) { setMsgs(m => m.filter(x => !x.pending)); setText(t); window.toast?.(esc(ex.message), 'bad'); }
    finally { setBusy(false); }
  };
  const sendNew = async e => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await api('/zoho/cliq/users/message', { method: 'POST', body: { email: form.to.trim(), text: form.msg.trim() } });
      window.toast?.('Message sent on Zoho Cliq', 'ok');
      setForm(f => ({ ...f, to: '', msg: '' }));
      const { rows } = await api('/zoho/cliq/chats'); setChats(rows);
      const target = form.to.trim().toLowerCase().split('@')[0];
      const c = rows.find(x => x.type === 'dm' && (String(x.name).toLowerCase().includes(target) || (x.last && String(x.last.from).toLowerCase().includes(target))));
      if (c) openChat(c); else setView('list');
    } catch (ex) { window.toast?.(esc(ex.message), 'bad'); }
    finally { setBusy(false); }
  };
  const connect = async () => {
    try { const { url } = await api(`/zoho/connect?back=${encodeURIComponent(window.location.pathname.replace(/^\/+/, '') || 'dashboard')}`); window.location.assign(url); }
    catch (e) { window.toast?.(esc(e.message), 'bad'); }
  };
  const saveClient = async e => {
    e.preventDefault();
    setBusy(true);
    try { await api('/zoho/client', { method: 'PUT', body: { clientId: form.clientId, clientSecret: form.clientSecret, dc: form.dc } }); setForm(f => ({ ...f, clientSecret: '' })); await loadStatus(); await connect(); }
    catch (ex) { window.toast?.(esc(ex.message), 'bad'); }
    finally { setBusy(false); }
  };

  const setupForm = () => (
    <form className="cliq-setup" onSubmit={saveClient}>
      <p className="small"><b>Zoho Cliq needs a Zoho API client</b> (Cliq has no app passwords). Create one once — or ask your administrator to add one to the server for everyone.</p>
      <ol className="small">
        <li>Open <b>api-console.zoho.{form.dc === 'com' ? 'com' : form.dc}</b> → <b>Add Client</b> → <b>Server-based Applications</b>.</li>
        <li>Homepage URL: your Square address. Authorised Redirect URI: <code>{st?.redirectUri || '(set APP_URL in backend .env)'}</code></li>
        <li>Copy the Client ID and Client Secret here, then sign in to Zoho.</li>
      </ol>
      <label className="small">Zoho data centre<select className="input" value={form.dc} onChange={e => setForm(f => ({ ...f, dc: e.target.value }))}>{DCS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="small">Client ID<input className="input" value={form.clientId} onChange={e => setForm(f => ({ ...f, clientId: e.target.value }))} placeholder="1000.XXXXXXXXXX" data-noglossary required /></label>
      <label className="small">Client Secret<input className="input" type="password" autoComplete="new-password" value={form.clientSecret} onChange={e => setForm(f => ({ ...f, clientSecret: e.target.value }))} placeholder={st?.ownClient ? 'Saved — leave empty to keep' : ''} data-noglossary required={!st?.ownClient} /></label>
      <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save and connect Zoho'}</button>
      {st?.serverClient && <button type="button" className="btn ghost sm" onClick={() => setView('list')}>Use the server’s client instead</button>}
    </form>
  );

  const body = () => {
    if (!st) return <div className="cliq-empty">Loading…</div>;
    if (view === 'setup' || (!st.configured && !st.connected)) return setupForm();
    if (!st.connected) return <div className="cliq-empty"><Ic d={I.chat} size={36} /><p><b>Connect your Zoho account</b></p><p className="small">Sign in to Zoho once to read and send your Cliq messages here.</p><button className="btn primary u-mt-3" onClick={connect}>Connect Zoho</button><p className="tiny u-mt-3"><button className="btn ghost sm" onClick={() => setView('setup')}>Use my own Zoho API client</button></p></div>;
    if (!st.cliqReady) return <div className="cliq-empty"><Ic d={I.chat} size={36} /><p><b>Allow Zoho Cliq once more</b></p><p className="small">Your Zoho connection was made without Cliq permission. Connect again and accept the Cliq access Zoho asks for.</p><button className="btn primary u-mt-3" onClick={connect}>Connect Zoho again</button></div>;
    if (err && !chats.length && view !== 'new') return <div className="cliq-empty" role="alert"><p className="small">{err.text}</p>{err.reconnect ? <button className="btn primary u-mt-3" onClick={connect}>Connect Zoho again</button> : <button className="btn u-mt-3" onClick={loadChats}>Try again</button>}</div>;
    if (view === 'new') {
      const people = colleagues();
      return (
        <form className="cliq-setup" onSubmit={sendNew}>
          <label className="small">To (Zoho email of a colleague)
            <input className="input" list="cliqPeople" value={form.to} onChange={e => setForm(f => ({ ...f, to: e.target.value }))} placeholder="name@voltechhr.in" required data-noglossary autoFocus />
            <datalist id="cliqPeople">{people.map(u => <option key={u.email} value={u.email}>{u.name}</option>)}</datalist>
          </label>
          <label className="small">Message<textarea className="input" rows={4} maxLength={5000} value={form.msg} onChange={e => setForm(f => ({ ...f, msg: e.target.value }))} required data-noglossary /></label>
          <button className="btn primary" disabled={busy || !form.to.trim() || !form.msg.trim()}>{busy ? 'Sending…' : 'Send on Cliq'}</button>
        </form>
      );
    }
    if (view === 'chat' && cur) return (
      <>
        <div className="cliq-msgs" ref={listRef} aria-live="polite">
          {msgs.length ? msgs.map(m => (
            <div key={m.id} className={`cliq-m ${mine(m) ? 'me' : ''}`}>
              {!mine(m) && cur.type !== 'dm' && <span className="who">{m.from}</span>}
              {m.text}<small>{m.pending ? 'Sending…' : hhmm(m.time)}</small>
            </div>)) : <div className="cliq-empty small">No messages yet — say hello.</div>}
        </div>
        <form className="cliq-in" onSubmit={send}>
          <textarea className="input" value={text} placeholder={`Message ${cur.name}`} aria-label={`Message ${cur.name}`} maxLength={5000} data-noglossary
            onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) send(e); }} />
          <button className="btn primary icon" disabled={!text.trim() || busy} aria-label="Send"><Ic d={I.send} /></button>
        </form>
      </>
    );
    return (
      <div className="cliq-list">
        {err && <div className="cliq-empty small" role="alert">{err.text}</div>}
        {!err && !chats.length && <div className="cliq-empty small">No chats yet. Start one with “New message”.</div>}
        {chats.map(c => {
          const n = c.last && c.last.time > (seen[c.id] || 0) && !((me && c.last.fromId === me) || (!me && st.name && c.last.from === st.name));
          return (
            <button key={c.id} className="cliq-ch" onClick={() => openChat(c)}>
              <span className="avatar sm" aria-hidden="true">{initials(c.name)}</span>
              <span className="grow"><b className="small" style={{ fontWeight: n ? 700 : 600 }}>{c.name}</b><small>{c.last ? `${c.last.from && c.type !== 'dm' ? `${c.last.from}: ` : ''}${c.last.text}` : ''}</small></span>
              <span className="tiny faint" style={{ textAlign: 'right' }}>{when(c.last && c.last.time)}{n && <><br /><span className="un">new</span></>}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const title = view === 'chat' && cur ? cur.name : view === 'new' ? 'New message' : view === 'setup' ? 'Set up Zoho Cliq' : 'Zoho Cliq';
  return (
    <div className="cliq" data-noglossary>
      {open && (
        <div className="cliq-win" role="dialog" aria-label="Zoho Cliq">
          <div className="cliq-h">
            {view !== 'list' && ready && <button onClick={() => { setView('list'); setCur(null); }} aria-label="Back to chats"><Ic d={I.back} size={16} /></button>}
            <b>{title}</b>
            {ready && view === 'list' && <button onClick={() => setView('new')} aria-label="New message" title="New message"><Ic d={I.plus} size={16} /></button>}
            {ready && (view === 'list' || view === 'chat') && <button onClick={() => (view === 'chat' && cur ? loadMsgs(cur) : loadChats())} aria-label="Refresh" title="Refresh"><Ic d={I.refresh} size={16} /></button>}
            {st && view === 'list' && <button onClick={() => setView('setup')} aria-label="Zoho API client" title="Zoho API client"><Ic d={I.gear} size={16} /></button>}
            <button onClick={() => setOpen(false)} aria-label="Minimise" title="Minimise"><Ic d={I.min} size={16} /></button>
          </div>
          {body()}
        </div>
      )}
      <button className="cliq-fab" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={`Zoho Cliq${unread.length ? `, ${unread.length} unread` : ''}`} title="Zoho Cliq">
        <Ic d={open ? I.x : I.chat} size={24} />
        {!open && unread.length > 0 && <span className="cnt">{unread.length > 9 ? '9+' : unread.length}</span>}
      </button>
    </div>
  );
}

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
