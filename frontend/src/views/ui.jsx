/* Shared building blocks for pages rewritten in React. They render the same markup and CSS classes
   as the original Square templates, so a React page looks exactly like the rest of the app. */
import { useState } from 'react';

export function Icon({ legacy, name, size = 'sm' }) {
  return <svg className={`i ${size}`} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: legacy.iconPaths(name) }} />;
}

/** page heading: icon, menu group, title (as in the menu) and description */
export function PageHead({ legacy, title, desc, children }) {
  const n = legacy.pageNav();
  const d = (n && legacy.navDesc(n.id)) || desc;
  return (
    <div className="fx-head">
      {n && <span className="ph-ic" aria-hidden="true"><Icon legacy={legacy} name={n.ic} size="" /></span>}
      <div className="ph-tx">
        {n && <span className="ph-eb">{n.g}</span>}
        <h1>{(n && n.t) || title}</h1>
        {d && <p>{d}</p>}
      </div>
      {children && <div className="row nowr">{children}</div>}
    </div>
  );
}

const csvCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;

/**
 * Searchable, filterable, sortable, paged table with column picker and CSV export —
 * the React twin of the template table() helper.
 * cols: [{ k, l, render?, value? (sort/export), cls?, sortable? }]
 */
export function DataTable({ legacy, id, rows, cols, rowKey, filters = [], pageSizes = [10, 25, 50], pageSize = 10, defaultSort = null }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState({});
  const [sort, setSort] = useState({ k: defaultSort, dir: 1 });
  const [ps, setPs] = useState(pageSize);
  const [page, setPage] = useState(1);
  const [hidden, setHidden] = useState(() => new Set());
  const val = (c, r) => (c.value ? c.value(r) : r[c.k]);
  let list = rows;
  if (q) { const s = q.toLowerCase(); list = list.filter(r => cols.map(c => val(c, r)).join(' ').toLowerCase().includes(s)); }
  for (const fl of filters) if (f[fl.k]) list = list.filter(r => (fl.fn ? fl.fn(r, f[fl.k]) : String(r[fl.k]) === f[fl.k]));
  if (sort.k) {
    const c = cols.find(x => x.k === sort.k);
    list = [...list].sort((a, b) => { const x = val(c, a), y = val(c, b); return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; });
  }
  const n = list.length, pages = Math.max(1, Math.ceil(n / ps)), cur = Math.min(page, pages);
  const slice = list.slice((cur - 1) * ps, cur * ps);
  const shown = cols.filter(c => !hidden.has(c.k));
  const pager = []; for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - cur) <= 1) pager.push(i); else if (pager[pager.length - 1] !== '…') pager.push('…');

  const exportCsv = () => {
    const ec = shown.filter(c => c.export !== false);
    const csv = [ec.map(c => csvCell(c.l || c.k)).join(','), ...list.map(r => ec.map(c => csvCell(val(c, r))).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${id}-export.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    legacy.toast(`${n} rows exported`);
  };
  /* column picker uses the app's own pop-up menu (opened by the shared click handler) */
  legacy.registerMenu(`${id}-cols`, () => [{ h: 'Show columns' },
    ...cols.filter(c => c.l).map(c => ({ l: c.l, on: !hidden.has(c.k), run: () => setHidden(h => { const x = new Set(h); x.has(c.k) ? x.delete(c.k) : x.add(c.k); return x; }) }))]);
  const toggleSort = k => { setSort(s => ({ k, dir: s.k === k ? -s.dir : 1 })); setPage(1); };

  return (
    <div className="card tblcard u-overflow-hidden" id={`tbl-${id}`}>
      <div className="toolbar">
        <div className="input-ic"><Icon legacy={legacy} name="search" /><input className="input" placeholder="Search…" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} aria-label="Search" /></div>
        {filters.map(fl => (
          <select key={fl.k} className="select" aria-label={fl.l} value={f[fl.k] || ''} onChange={e => { setF({ ...f, [fl.k]: e.target.value }); setPage(1); }}>
            <option value="">{fl.l}: All</option>
            {fl.opts.map(o => <option key={o}>{o}</option>)}
          </select>
        ))}
        <div className="grow" />
        <button className="btn sm icon" title="Columns" data-act="sqRvMenu" data-mid={`${id}-cols`}><Icon legacy={legacy} name="columns-3" /></button>
        <button className="btn sm" title="Export CSV" onClick={exportCsv}><Icon legacy={legacy} name="download" /><span className="desk-only">Export</span></button>
      </div>
      <div className="tbl-wrap">
        <table className="t stack-sm">
          <thead><tr>
            {shown.map(c => (
              <th key={c.k} className={`${c.sortable !== false ? 'sortable' : ''} ${sort.k === c.k ? 'sorted' : ''} ${c.cls || ''}`}
                onClick={c.sortable !== false ? () => toggleSort(c.k) : undefined}
                aria-sort={sort.k === c.k ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
                {c.l}{c.sortable !== false && <span className="si">{sort.k === c.k ? (sort.dir > 0 ? '▲' : '▼') : '↕'}</span>}
              </th>
            ))}
          </tr></thead>
          <tbody>
            {slice.length ? slice.map(r => (
              <tr key={r[rowKey]}>{shown.map(c => <td key={c.k} className={c.cls || ''} data-l={c.l}>{c.render ? c.render(r) : r[c.k]}</td>)}</tr>
            )) : <tr><td colSpan={shown.length} dangerouslySetInnerHTML={{ __html: legacy.emptyHtml('No matching records', 'Try clearing a filter or changing the search.', 'search') }} /></tr>}
          </tbody>
        </table>
      </div>
      <div className="tfoot">
        <span>Showing {n ? (cur - 1) * ps + 1 : 0}–{Math.min(cur * ps, n)} of {n}</span>
        <div className="row tight">
          <select className="select sm" style={{ width: 'auto' }} aria-label="Rows per page" value={ps} onChange={e => { setPs(+e.target.value); setPage(1); }}>
            {pageSizes.map(x => <option key={x}>{x}</option>)}
          </select>
          <div className="pager">
            <button disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label="Previous"><Icon legacy={legacy} name="chevron-left" /></button>
            {pager.map((p, i) => (p === '…' ? <span key={`e${i}`} className="faint">…</span> : <button key={p} className={p === cur ? 'on' : ''} onClick={() => setPage(p)}>{p}</button>))}
            <button disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label="Next"><Icon legacy={legacy} name="chevron-right" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
