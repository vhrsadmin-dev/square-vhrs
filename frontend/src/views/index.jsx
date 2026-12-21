/*
 * Pages rewritten as React components.
 *
 * Add a page here and the ported shell (menu, routing, breadcrumbs) shows the React version instead
 * of the old template view with the same route name. This is how the remaining modules move to JSX
 * one at a time: write the component, register it, delete the old VIEWS.<name> code from the source.
 */
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import TatMaster from './TatMaster.jsx';

export const REACT_VIEWS = {
  tat: TatMaster,
};

const roots = new Map();   // container element → React root

export function mountViews(legacy) {
  for (const [el, root] of roots) if (!el.isConnected) { root.unmount(); roots.delete(el); }
  document.querySelectorAll('.sq-react-view[data-rview]').forEach(el => {
    if (roots.has(el)) return;
    const View = REACT_VIEWS[el.dataset.rview];
    if (!View) return;
    const root = createRoot(el);
    roots.set(el, root);
    flushSync(() => root.render(<View legacy={legacy} />));   // painted before the page's entrance animation runs
  });
}
