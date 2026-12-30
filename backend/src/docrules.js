/* Which documents a case can't do without.
     must   mandatory: marked with a star, asked for until it is there
     any    one of its group is enough (payslips or offer letter)
     opt    optional: taken when available, never stops a case
   The rule comes from the client's own list, then the list for all clients, then the standard below (table wf_doc_rules).
   The Team Lead can change it for one case (wf_documents.own = 1). */
export const RULES = ['must', 'any', 'opt'];
const STD = [[/reliev|experience/, 'must'], [/payslip|pay-slip|salary-slip|offer-letter|appointment/, 'any'], [/address-proof/, 'must'], [/^doc:(masked-)?(pan|aadhaar|aadhar|passport)/, 'must'], [/form-16|form-26as|itr|medical-council/, 'must']];
export const stdRule = key => (STD.find(([re]) => re.test(key)) || [, 'opt'])[1];
/* documents of the same kind replace each other */
export const groupOf = key => (/pay|salary|offer|appointment|reliev|experience|bank/.test(key) ? 'employment' : /degree|mark|certificate|provisional/.test(key) ? 'education' : /address|utility|bill|rent/.test(key) ? 'address' : /pan|aadhaar|passport|voter|driving/.test(key) ? 'identity' : 'other');

export async function rulesFor(c, client) {
  const [rows] = await c.query("SELECT client_code c, doc_key k, rule FROM wf_doc_rules WHERE client_code IN ('', ?) ORDER BY client_code = '' DESC", [client || '']);
  const M = new Map(rows.map(r => [r.k, r.rule])); return key => M.get(key) || stdRule(key);
}
/** what is there and what is missing. docs: rows of wf_documents */
export function docState(docs) {
  const need = docs.filter(d => d.status !== 'Not needed'), in_ = d => d.status === 'Received', G = new Map(), miss = [], missKeys = [];
  for (const d of need) if (d.rule === 'must' && !in_(d)) { miss.push(d.doc_name); missKeys.push(d.doc_key); } else if (d.rule === 'any') { if (!G.has(d.grp)) G.set(d.grp, []); G.get(d.grp).push(d); }
  for (const L of G.values()) if (!L.some(in_)) { miss.push(L.map(d => d.doc_name).join(' or ')); L.forEach(d => missKeys.push(d.doc_key)); }
  const received = need.filter(in_).length, optional = need.filter(d => !in_(d) && !missKeys.includes(d.doc_key)).map(d => d.doc_name);
  return { miss, missKeys, optional, received, need: need.length, ok: !miss.length, complete: !miss.length && (received > 0 || !need.length) };
}
/** the rules were changed: use them for the open cases too (not for documents the Team Lead set by hand) */
export async function applyRules(c, client) {
  const [rows] = await c.query(`SELECT d.cand_id, d.doc_key, d.rule, w.client_code FROM wf_documents d JOIN wf_candidates w ON w.cand_id = d.cand_id WHERE d.own = 0 AND w.stage IN ('crt','tl','docs','collected','entry')${client ? ' AND w.client_code = ?' : ''}`, client ? [client] : []), R = new Map(), touched = new Set();
  for (const r of rows) { if (!R.has(r.client_code)) R.set(r.client_code, await rulesFor(c, r.client_code)); const to = R.get(r.client_code)(r.doc_key); if (to !== r.rule) { await c.query('UPDATE wf_documents SET rule = ?, grp = ? WHERE cand_id = ? AND doc_key = ?', [to, groupOf(r.doc_key), r.cand_id, r.doc_key]); touched.add(r.cand_id); } }
  return [...touched];
}
