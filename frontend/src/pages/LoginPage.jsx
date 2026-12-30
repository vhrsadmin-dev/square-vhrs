import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';

/* Same layout and styles as the original Square sign-in page, now backed by real accounts. */
export default function LoginPage() {
  const { login } = useAuth();
  const [kind, setKind] = useState('Internal');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  useEffect(() => { document.title = 'Sign in · Square'; window.sqReady?.(); }, []);

  const submit = async e => {
    e.preventDefault();
    if (!email.trim() || !password) { setError(kind === 'Internal' ? 'Enter your work email and password.' : 'Enter your username and password.'); return; }
    setBusy(true); setError('');
    try {
      await login(email.trim(), password);
      let back = sessionStorage.getItem('sq.after-login') || '/';
      sessionStorage.removeItem('sq.after-login');
      if (back.startsWith('#')) back = `/${back.slice(1)}`;                 // saved by the older version (#users)
      if (!/^\/(?![/\\])/.test(back) || /^\/login\b/.test(back)) back = '/';   // only pages of this site
      window.location.replace(back);          // full load: the app starts fresh for this account
    } catch (ex) {
      setError(ex.message); setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-art">
        <div className="row"><span className="sq-logo xl" role="img" aria-label="Square by VHRS" /></div>
        <div>
          <h1>Every check, every clock, every owner — in <em>one place.</em></h1>
          <p>Intake to report for Voltech HR Services' background verification unit, with DPDP-ready consent, maker-checker reports and live SLA escalation.</p>
        </div>
        <div className="lstats">
          {[['Checks verified (YTD)', '48,210'], ['On-time rate', '93.4%'], ['Clients', '7']].map(([a, b]) => <div key={a}><b>{b}</b><span>{a}</span></div>)}
        </div>
      </div>
      <div className="login-form">
        <form style={{ width: 'min(380px,100%)' }} onSubmit={submit} noValidate>
          <h2 style={{ fontSize: 24 }}>Sign in</h2>
          <p className="muted" style={{ margin: '6px 0 22px' }}>Internal staff and client portal users</p>
          <div className="seg" role="group" aria-label="Account type">
            {['Internal', 'Client portal'].map(o => (
              <button type="button" key={o} className={o === kind ? 'on' : ''} aria-pressed={o === kind} onClick={() => setKind(o)}>{o}</button>
            ))}
          </div>
          <div className="col" style={{ marginTop: 18, gap: 14 }}>
            <div className="field">
              <label htmlFor="lg-email">{kind === 'Internal' ? 'Work email' : 'Username or email'}</label>
              <input id="lg-email" className="input" type="text" autoCapitalize="none" spellCheck={false} autoComplete="username" value={email}
                placeholder={kind === 'Internal' ? 'name@voltechhr.in' : 'Username given by Voltech'}
                onChange={e => { setEmail(e.target.value); setError(''); }} aria-invalid={!!error} />
            </div>
            <div className="field">
              <label htmlFor="lg-pw">Password</label>
              <input id="lg-pw" className="input" type="password" autoComplete="current-password" value={password}
                onChange={e => { setPassword(e.target.value); setError(''); }} aria-invalid={!!error} aria-describedby={error ? 'lg-err' : undefined} />
            </div>
            {error && <p id="lg-err" className="sq-err" role="alert">{error}</p>}
            <div className="row between">
              <span className="small faint">Signed in for up to 12 hours</span>
              <button type="button" className="small sq-link" onClick={() => setForgot(f => !f)} aria-expanded={forgot}>Forgot password?</button>
            </div>
            {forgot && (
              <div className="callout" role="note">
                <div>Ask your Super Admin or Manager to reset it from <b>Master Setup → User Management</b>. Client portal users: contact your Voltech account manager.</div>
              </div>
            )}
            <button className="btn primary" style={{ height: 44 }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          </div>
          <p className="tiny faint" style={{ marginTop: 22, textAlign: 'center' }}>Accounts lock for 15 minutes after 5 wrong passwords. Inactive and disabled users cannot sign in.</p>
        </form>
      </div>
    </div>
  );
}
