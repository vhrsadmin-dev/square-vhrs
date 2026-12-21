import { useEffect, useState } from 'react';
import { onStatus, flush } from '../engine/sync.js';

/* Small save indicator: quiet while everything is saved, visible while saving or when a save fails. */
export default function SaveStatus() {
  const [s, setS] = useState({ state: 'saved' });
  const [show, setShow] = useState(false);
  useEffect(() => onStatus(setS), []);
  useEffect(() => {
    if (s.state === 'saving') { const t = setTimeout(() => setShow(true), 400); return () => clearTimeout(t); }
    if (s.state === 'error') { setShow(true); return undefined; }
    const t = setTimeout(() => setShow(false), 1200);
    return () => clearTimeout(t);
  }, [s.state]);

  if (!show) return null;
  return (
    <div className={`sq-save ${s.state}`} role={s.state === 'error' ? 'alert' : 'status'} aria-live="polite">
      <span className="sq-dot" aria-hidden="true" />
      {s.state === 'saving' && 'Saving…'}
      {s.state === 'saved' && 'All changes saved'}
      {s.state === 'error' && <>{s.error}<button className="btn xs" onClick={() => flush()}>Try again</button></>}
    </div>
  );
}
