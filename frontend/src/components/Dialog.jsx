import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/* Dialog with the app's modal look. It uses its own wrapper classes so the ported screens'
   "close all pop-ups" routine never removes a React-owned element. */
export default function Dialog({ title, sub, children, footer, onClose, labelledBy = 'sq-dlg-title' }) {
  const box = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    const t = setTimeout(() => box.current?.querySelector('input,select,textarea,button.primary')?.focus(), 40);
    const key = e => {
      if (e.key === 'Escape' && onClose) { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab' && box.current) {           // keep focus inside the dialog
        const f = [...box.current.querySelectorAll('button:not([disabled]),input,select,textarea,a[href]')];
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', key, true);
    return () => { clearTimeout(t); document.removeEventListener('keydown', key, true); try { prev?.focus(); } catch { /* gone */ } };
  }, [onClose]);

  return createPortal(
    <div className="sq-rdlg-layer">
      <div className="sq-rdlg-scrim" onClick={onClose || undefined} />
      <div className="sq-rdlg" role="dialog" aria-modal="true" aria-labelledby={labelledBy} ref={box}>
        <div className="m-h">
          <div><h2 id={labelledBy}>{title}</h2>{sub && <p>{sub}</p>}</div>
          {onClose && <button className="ibtn" onClick={onClose} aria-label="Close">✕</button>}
        </div>
        <div className="m-b">{children}</div>
        {footer && <div className="m-f">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
