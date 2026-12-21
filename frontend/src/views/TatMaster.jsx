/* Master Setup → TAT Master, rewritten in React (was VIEWS.tat in pages.js).
   Working days come from the Check Master; "Edit" and "SLA rules" open the existing dialogs. */
import { DataTable, Icon, PageHead } from './ui.jsx';

export default function TatMaster({ legacy }) {
  const teams = legacy.CHECK_TEAMS;
  const rows = legacy.CATALOG.map(k => ({
    ...k,
    team: k.teams.map(t => legacy.catTeam(t)?.name).filter(Boolean).join(', ') || 'Not assigned',
  }));

  return (
    <>
      <PageHead legacy={legacy} title="TAT Master" desc="Working days allowed for each check. A case is due when its slowest check is due.">
        <button className="btn" data-act="slaRules"><Icon legacy={legacy} name="sliders-horizontal" />SLA rules</button>
      </PageHead>
      <DataTable
        legacy={legacy}
        id="tatm"
        rowKey="code"
        rows={rows}
        pageSize={50}
        filters={[{ k: 'team', l: 'Team', opts: teams.map(t => t.name), fn: (r, v) => r.team.includes(v) }]}
        cols={[
          { k: 'name', l: 'Check', render: k => <b>{k.name}</b> },
          { k: 'team', l: 'Team' },
          { k: 'tatd', l: 'Working days', cls: 'num', render: k => k.tat, value: k => k.tatd },
          { k: 'act', l: '', sortable: false, export: false, render: k => (
            <button className="btn xs" data-act="catEdit" data-code={k.code}><Icon legacy={legacy} name="pencil" />Edit</button>
          ) },
        ]}
      />
    </>
  );
}
