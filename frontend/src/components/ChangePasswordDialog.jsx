import { useState } from 'react';
import Dialog from './Dialog.jsx';
import { api } from '../api.js';

/** forced = first sign-in with a starting / temporary password: the dialog cannot be dismissed */
export default function ChangePasswordDialog({ forced, onDone, onClose }) {
  const [v, setV] = useState({ current: '', next: '', confirm: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = k => e => { setV({ ...v, [k]: e.target.value }); if (err[k] || err.form) setErr({}); };

  const submit = async e => {
    e.preventDefault();
    const x = {};
    if (!v.current) x.current = 'Enter your current password.';
    if (v.next.length < 8 || !/[A-Za-z]/.test(v.next) || !/\d/.test(v.next)) x.next = 'Use at least 8 characters with a letter and a number.';
    else if (v.next !== v.confirm) x.confirm = 'The two new passwords don’t match.';
    if (Object.keys(x).length) { setErr(x); return; }
    setBusy(true);
    try {
      await api('/auth/change-password', { method: 'POST', body: { current: v.current, next: v.next } });
      onDone();
    } catch (ex) {
      setErr(ex.body?.field ? { [ex.body.field]: ex.message } : { form: ex.message });
    } finally { setBusy(false); }
  };

  const field = (k, label, hint, auto) => (
    <div className="field">
      <label htmlFor={`cp-${k}`}>{label}</label>
      <input id={`cp-${k}`} className="input" type="password" value={v[k]} onChange={set(k)} autoComplete={auto} aria-invalid={!!err[k]} aria-describedby={err[k] ? `cp-${k}-e` : undefined} />
      {err[k] ? <span className="hint sq-err" id={`cp-${k}-e`}>{err[k]}</span> : hint && <span className="hint">{hint}</span>}
    </div>
  );

  return (
    <Dialog
      title={forced ? 'Set your own password' : 'Change password'}
      sub={forced ? 'You signed in with a starting password. Choose a new one to continue.' : undefined}
      onClose={forced ? null : onClose}
      footer={<>
        {!forced && <button type="button" className="btn" onClick={onClose}>Cancel</button>}
        <button type="submit" form="sq-cp" className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
      </>}
    >
      <form id="sq-cp" className="col" style={{ gap: 14 }} onSubmit={submit} noValidate>
        {field('current', forced ? 'Starting password' : 'Current password', null, 'current-password')}
        {field('next', 'New password', 'At least 8 characters, with a letter and a number.', 'new-password')}
        {field('confirm', 'Confirm new password', null, 'new-password')}
        {err.form && <p className="sq-err" role="alert">{err.form}</p>}
      </form>
    </Dialog>
  );
}
