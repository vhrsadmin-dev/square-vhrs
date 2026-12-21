/* Which app collection lives in which MySQL table. Names match the app's data lists. */
export const KEYED = {
  CANDS: { table: 'candidates' },
  BATCHES: { table: 'batches' },
  USERS: { table: 'staff' },
  CLIENTS: { table: 'clients' },
  EMAILS: { table: 'inbound_emails' },
  DUPES: { table: 'duplicate_matches' },
  THIRD: { table: 'third_party_checks' },
  QC_ERRORS: { table: 'qc_errors' },
  INVOICES: { table: 'invoices' },
  VENDORS: { table: 'vendors' },
  VASSIGN: { table: 'vendor_assignments' },
};
export const DOCS = ['NOTIFS', 'AUDIT', 'HOLIDAYS', 'PERMS', 'INTEGRATIONS', 'FORM_DATA', 'CLIENT_CHECKS', 'TEAMS', 'PERM_ROLES', 'PERM_PENDING', 'ACCESS_REVIEW', 'WA_TPLS'];

/* Browser-storage keys that are personal (display preferences, recent searches, own drafts).
   Every other key is shared by the whole team. */
export const PERSONAL_KEYS = new Set([
  'square-ui', 'sq.navopen', 'sq.mbw', 'sq.btview', 'sq.bfgroup', 'sq.ft.view', 'sq.cmdRecent', 'sq.candGrid.v1', 'sq.intakeDrafts.v1',
]);
export const kvScope = (key, userId) => (PERSONAL_KEYS.has(key) ? `u:${userId}` : 'global');

/* staff role label (Users page) → app role id */
export const ROLE_OF_STAFF = {
  'Super Admin': 'superadmin', Manager: 'manager', 'Team Lead': 'teamlead', CRT: 'crt',
  'Data Entry': 'dataentry', 'QC Team Lead': 'qc', QC: 'qc', Executive: 'executive',
};
export const ROLE_IDS = ['superadmin', 'manager', 'teamlead', 'crt', 'dataentry', 'qc', 'executive', 'clientadmin', 'clientuser'];
export const staffActive = status => !/^(Inactive|Disabled)/i.test(String(status || 'Active'));
