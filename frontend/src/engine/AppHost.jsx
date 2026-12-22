import { memo, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { bootEngine } from './boot.js';
import { useAuth } from '../auth/AuthContext.jsx';
import ChangePasswordDialog from '../components/ChangePasswordDialog.jsx';
import TempPasswordsDialog from '../components/TempPasswordsDialog.jsx';
import SaveStatus from '../components/SaveStatus.jsx';
import CliqWidget from '../components/CliqWidget.jsx';

/* The ported screens paint into #root themselves; React never re-renders this element. */
const EngineRoot = memo(() => <div id="root" />);

export default function AppHost() {
  const { user, setUser, logout } = useAuth();
  const [phase, setPhase] = useState('loading');
  const [error, setError] = useState('');
  const [pw, setPw] = useState(user.mustChangePassword ? 'forced' : null);
  const [temp, setTemp] = useState(null);       // { title?, list }
  const [ended, setEnded] = useState(false);
  const navigate = useNavigate(), location = useLocation();
  const nav = useRef(navigate); nav.current = navigate;

  useEffect(() => {
    bootEngine({
      signOut: logout,
      changePassword: () => setPw('optional'),
      provisioned: list => setTemp(t => ({ list: [...(t?.list || []), ...list] })),
      sessionEnded: () => setEnded(true),
      tempPasswords: (list, title) => setTemp({ list, title }),
      navigate: (path, opts) => nav.current(path, opts),
    }).then(() => {
      setPhase('ready');
      /* back from Zoho sign-in */
      const z = new URLSearchParams(window.location.search).get('zoho');
      if (z) {
        window.toast?.({ connected: 'Zoho connected · your Mail and Cliq are now available', denied: 'Zoho connection was cancelled', failed: 'Zoho connection failed — try again' }[z] || 'Zoho', z === 'connected' ? 'ok' : 'warn');
        nav.current(window.location.pathname, { replace: true });
      }
    }).catch(e => { setError(e.message); setPhase('error'); window.sqReady?.(); });
  }, [logout]);

  /* the address changed (a link, Back / Forward, or a page opened by the screens): show that page */
  useEffect(() => { if (phase === 'ready') window.sqRouteChanged?.(); }, [location.pathname, location.search, phase]);

  return (
    <>
      <EngineRoot />
      {phase === 'error' && (
        <div className="sq-fatal" role="alert">
          <span className="sq-logo xl" role="img" aria-label="Square" />
          <h1>Square couldn’t start</h1>
          <p>{error}</p>
          <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
            <button className="btn primary" onClick={() => window.location.reload()}>Try again</button>
            <button className="btn" onClick={logout}>Sign out</button>
          </div>
        </div>
      )}
      {phase === 'ready' && <SaveStatus />}
      {phase === 'ready' && !/^client/.test(user.role) && <CliqWidget user={user} />}
      {pw && (
        <ChangePasswordDialog
          forced={pw === 'forced'}
          onClose={() => setPw(null)}
          onDone={() => { setPw(null); setUser({ ...user, mustChangePassword: false }); window.toast?.('Password changed'); }}
        />
      )}
      {temp && !pw && <TempPasswordsDialog list={temp.list} title={temp.title} onClose={() => setTemp(null)} />}
      {ended && (
        <div className="sq-fatal sq-overlay" role="alertdialog" aria-labelledby="sq-ended">
          <h1 id="sq-ended">Your session has ended</h1>
          <p>Sign in again to keep working. Changes made in the last few seconds may need to be repeated.</p>
          <button className="btn primary" onClick={() => { sessionStorage.setItem('sq.after-login', window.location.pathname + window.location.search); window.location.replace('/login'); }}>Sign in again</button>
        </div>
      )}
    </>
  );
}
