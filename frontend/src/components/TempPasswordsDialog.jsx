import { useState } from 'react';
import Dialog from './Dialog.jsx';

/** shows temporary passwords once — for new users (Users page → Invite) and password resets */
export default function TempPasswordsDialog({ list, title, onClose }) {
  const [copied, setCopied] = useState('');
  const copy = async (p) => {
    try { await navigator.clipboard.writeText(`${p.email}\n${p.tempPassword}`); setCopied(p.email); } catch { setCopied(''); }
  };
  return (
    <Dialog
      title={title || (list.length === 1 ? 'Sign-in account created' : `${list.length} sign-in accounts created`)}
      sub="Share each temporary password privately. It is shown only now, and the person must change it at first sign-in."
      onClose={onClose}
      footer={<button className="btn primary" onClick={onClose}>Done</button>}
    >
      <div className="tbl-wrap">
        <table className="t">
          <thead><tr><th>Person</th><th>Work email</th><th>Temporary password</th><th /></tr></thead>
          <tbody>
            {list.map(p => (
              <tr key={p.email}>
                <td><b>{p.name}</b></td>
                <td className="small">{p.email}</td>
                <td><code className="sq-pw">{p.tempPassword}</code></td>
                <td><button className="btn xs" onClick={() => copy(p)}>{copied === p.email ? 'Copied' : 'Copy'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Dialog>
  );
}
