"""End-to-end check of the IMS change list (Dec 2026) on the legacy app with a stubbed backend.
usage: python3 -I e2e2.py /abs/path/to/legacy-source/index.html"""
import sys, json
from playwright.sync_api import sync_playwright
src = sys.argv[1]
STUB = """
window.__docs = []; window.__id = 1; window.__links = [];
window.SQ_BRIDGE = { user: null, apiUrl: u => u, saveNow(){}, ocr: async()=>({text:'',confidence:0}),
  sanitize: h => h, sanitizeMail: h => h,
  api: async (u, o = {}) => {
    const url = new URL(u, 'http://x');
    if (url.pathname === '/documents' && (!o.method || o.method === 'GET')) { const c = url.searchParams.get('cand'); return { rows: window.__docs.filter(d => d.candId === c) }; }
    if (url.pathname === '/upload-links' && o.method === 'POST') { const l = { id: window.__id++, cand: o.body.cand, batch: o.body.batch, status: 'Created', expiresAt: new Date(Date.now()+7*864e5).toISOString(), docs: o.body.docs }; window.__links.push(l); return { link: l, url: 'http://localhost/u/tok' + l.id }; }
    if (url.pathname === '/upload-links') return { rows: window.__links };
    if (url.pathname === '/documents-summary') return { rows: [] };
    return { rows: [], doc: {} };
  } };
"""
res = []
def ok(c, m): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m)

def verhoeff_digit(num):
    d = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]]
    p = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]]
    inv = [0,4,3,2,1,5,6,7,8,9]; c = 0
    for i, ch in enumerate(reversed(num)): c = d[c][p[(i + 1) % 8][int(ch)]]
    return str(inv[c])
AAD = '23456789012'; AAD += verhoeff_digit(AAD)

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 1000}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script(STUB)
    pg.goto('file://' + src + '#dashboard'); pg.wait_for_timeout(1800)
    ev = pg.evaluate
    toast = lambda: ev("() => [...document.querySelectorAll('.toast')].map(t=>t.innerText).join(' | ')")

    # 1 · Candidate wording · 11 · no Vendor Verification
    navtxt = ev("() => document.querySelector('#nav').textContent")
    ok('Candidate Creation' in navtxt and 'Applicant' not in navtxt, '1 · menu says Candidate Creation, no "Applicant"')
    ok('Vendor Verification' not in navtxt, '11 · no "Vendor Verification" in the menu')
    leftover = ev("""async () => { const hits = []; for (const r of ['candidate-creation','batches','collection','checkforms','candidates','vendors']) { location.hash = r; await new Promise(z=>setTimeout(z,350)); const t = document.querySelector('#main').innerText; if (/applicant/i.test(t)) hits.push(r); if (/vendor verification/i.test(t)) hits.push(r+':vv'); } return hits; }""")
    ok(leftover == [], f'1/11 · no "Applicant" / "Vendor Verification" text on the main pages {leftover}')

    # 6 · batch form has no checklist
    pg.goto('file://' + src + '#batches'); pg.wait_for_timeout(600)
    ev("() => ACT.createBatch({ dataset: { client: 'KVL' } })"); pg.wait_for_timeout(400)
    ok(pg.locator('.ba-ck').count() == 0, '6 · Batch Creation form has no Checklist section')
    pg.fill('#baCases', '3'); pg.dispatch_event('#baCases', 'change'); pg.wait_for_timeout(150)
    pg.click('[data-act=baRowAdd]'); pg.fill('#baN0', '2'); pg.dispatch_event('#baN0', 'change'); pg.fill('#baN1', '1'); pg.dispatch_event('#baN1', 'change')
    pg.click('[data-act=baCreate]'); pg.wait_for_timeout(500)
    nb = ev("() => BATCHES.filter(b=>b.kind==='de').map(b=>({id:b.id, checks:b.checks, cases:b.cases}))")
    B1, B2 = sorted([x['id'] for x in nb])
    cks = ev(f"() => baChecksOf(BATCHES.find(b=>b.id==='{B1}'))")
    ok(len(nb) == 2 and cks == ev("() => CLIENT_CHECKS.KVL"), f'6 · batches follow the client checks ({len(cks)} checks)')
    # 5 · batch view checklist grid
    for bid in (B1, B2):
        pg.goto('file://' + src + '#batch-allocation'); pg.wait_for_timeout(300)
        pg.click('[data-act=alShow][data-v=all]') if pg.locator('[data-act=alShow][data-v=all]').count() else None
        pg.select_option(f'#al_{bid}', 'U07'); pg.click(f'[data-act=alDo][data-id="{bid}"]'); pg.wait_for_timeout(300)
        if pg.locator('.modal:has-text("Reallocate")').count(): pg.fill('#reasonTxt', 'x'); pg.click('.modal [data-act=modalOk]')

    # 8 / 15 · candidate creation
    ev("() => { S.role = 'dataentry'; }"); pg.goto('file://' + src + '#candidate-creation'); pg.wait_for_timeout(500)
    pg.click(f'tr.ap-row[data-id="{B1}"]'); pg.wait_for_timeout(300)
    ok(pg.locator('ul.ck-grid').count() >= 1, '5 · batch view shows the checklist as an aligned grid')
    pg.click('.fx-head [data-act=apCreate]'); pg.wait_for_timeout(300)
    def fill(first, last, mob, email='', emp=''):
        pg.fill('#apFirst', first); pg.fill('#apLast', last); pg.fill('#apContact', mob); pg.fill('#apEmail', email); pg.fill('#apEmp', emp)
    fill('Kabil', 'Raj', '9876543210', 'kabil@example.com', 'V0674')
    pg.click('[data-act=apNext]'); pg.wait_for_timeout(400)
    c1 = ev("() => CANDS[CANDS.length-1]")
    ok(c1['batchId'] == B1, f"candidate {c1['id']} created in {B1}")
    body = pg.inner_text('#main')
    ok(pg.locator('[data-act=apMore]').count() == 0 and 'Next candidate' not in body, '8 · candidate record has no "Next Candidate Creation" button')
    pg.click('[data-act=apRecBack]'); pg.wait_for_timeout(300)
    ok(pg.locator('.fx-head [data-act=apCreate]').count() == 0 and pg.locator('.fx-head button[disabled]:has-text("Create candidate")').count() == 1, '8 · Create candidate is locked while the first candidate has checks pending')
    ev(f"() => apOpenForm('{B1}')"); pg.wait_for_timeout(300)
    ok(pg.locator('#apForm').count() == 0 and 'Finish the verification checks' in toast(), '8 · opening the form directly is refused too')

    # 2 / 7 · Verification Checks: context as text, sequential lock
    ev(f"() => {{ S.cfClient = 'KVL'; S.cfBatch = '{B1}'; S.cand = '{c1['id']}'; S.tab.cform = null; S.cfPick = false; }}"); pg.goto('file://' + src + '#checkforms'); pg.wait_for_timeout(600)
    ctx = pg.inner_text('.cf-ctx') if pg.locator('.cf-ctx').count() else ''
    ok(all(x in ctx for x in ['Client', 'Batch', 'Candidate', B1]) and pg.locator('select[data-change=cfClient]').count() == 0, f'2 · Client / Batch / Candidate shown as text ({ctx.replace(chr(10), " | ")[:90]})')
    keys = ev(f"() => cfKeys(CANDS.find(c=>c.id==='{c1['id']}'))")
    locked = pg.locator('.cf-li[aria-disabled=true]').count()
    ok(locked == len(keys) - 1, f'7 · only the first of {len(keys)} checks is open ({locked} locked)')
    ev(f"() => ACT.cformSel({{ dataset: {{ k: '{keys[2]}' }} }})"); pg.wait_for_timeout(300)
    ok(ev("() => S.tab.cform") != keys[2] and 'first' in toast(), '7 · a later check cannot be opened before the earlier ones')
    # complete the checks one at a time
    for i, k in enumerate(keys):
        ev(f"() => {{ FORM_DATA['{c1['id']}:{k}'] = {{ savedAt: Date.now() }}; rerender(); }}"); pg.wait_for_timeout(120)
        if i == 0:
            ok(pg.locator('.cf-li[aria-disabled=true]').count() == len(keys) - 2, '7 · saving the current check unlocks the next one')
    ok(pg.locator('.cf-li[aria-disabled=true]').count() == 0, '7 · all checks open once completed')

    # 8 · now the next candidate is allowed; 15 · mobile duplicate only within the batch
    pg.goto('file://' + src + '#candidate-creation'); pg.wait_for_timeout(300)
    pg.click(f'tr.ap-row[data-id="{B1}"]'); pg.wait_for_timeout(300)
    ok(pg.locator('.fx-head [data-act=apCreate]').count() == 1, '8 · Create candidate is available after all checks are complete')
    pg.click('.fx-head [data-act=apCreate]'); pg.wait_for_timeout(300)
    n0 = ev("() => CANDS.length")
    fill('Someone', 'Else', '9876543210', 'someone@example.com', 'V1111')
    pg.click('[data-act=apNext]'); pg.wait_for_timeout(300)
    e1 = ev("() => $$('#apForm .err').map(x=>x.innerText).join(' ')")
    ok(ev("() => CANDS.length") == n0 and 'already used in ' + B1 in e1, f'15 · same mobile in the same batch is blocked ("{e1[:70]}")')
    ev("() => { S.apForm = false; S.apOpen = null; S.apBatch = null; rerender(); }"); pg.wait_for_timeout(300)
    pg.click(f'tr.ap-row[data-id="{B2}"]'); pg.wait_for_timeout(300); pg.click('.fx-head [data-act=apCreate]'); pg.wait_for_timeout(300)
    fill('Someone', 'Else', '9876543210', 'someone@example.com', 'V1111')
    pg.click('[data-act=apNext]'); pg.wait_for_timeout(400)
    if pg.locator('.modal:has-text("Possible duplicate")').count(): pg.fill('#apDupWhy', 'other batch'); pg.click('[data-act=apDupGo]'); pg.wait_for_timeout(400)
    ok(ev("() => CANDS.length") == n0 + 1 and ev("() => CANDS[CANDS.length-1].batchId") == B2, f'15 · same mobile is allowed in a different batch ({B2})')

    # 14 · Excel upload in Document Collection
    ev("() => { S.role = 'superadmin'; }")
    pg.goto('file://' + src + '#collection'); pg.wait_for_timeout(500)
    pg.select_option('select[data-change=dcClient]', 'KVL'); pg.wait_for_timeout(200)
    pg.select_option('select[data-change=dcBatch]', B1); pg.wait_for_timeout(400)
    ok(pg.locator('[data-act=xiPick]').count() == 1 and pg.locator('[data-act=xiTemplate]').count() == 1, '14 · Excel template and Excel upload buttons on the batch')
    head = 'EMPLOYEE ID,NAME OF EMPLOYEE,STATE,PAN,AADHAR,MOBILE'
    bad_head = ev(f"""async () => {{ await xiRead(new File(['EMPLOYEE ID,NAME,STATE,PAN,AADHAR,MOBILE,EMAIL\\nV1,A,TN,ABCPK1234F,{AAD},9876543210'], 'wrong.csv', {{ type: 'text/csv' }}), '{B1}'); await new Promise(z=>setTimeout(z,200)); return document.querySelector('.modal') ? document.querySelector('.modal').innerText : ''; }}""")
    ok('can’t be imported' in bad_head and 'EMAIL' in bad_head and 'NAME OF EMPLOYEE' in bad_head, '14 · wrong / extra columns are rejected with a clear message')
    ev("() => closeAll(true)")
    csv = '\\n'.join([head,
        f'V0674,Kabil Raj,Tamil Nadu,ABCPK1234F,{AAD},9876543210',     # valid -> update c1
        'V7777,Repeat Person,Kerala,ABCPR7777Q,,9000000001',           # repeated row (twice)
        'V7777,Repeat Person,Kerala,ABCPR7777Q,,9000000001',
        'V9999,Nobody Here,TN,ABCPK12,1111,12345',                        # invalid everything / unmatched
    ])
    st = ev(f"""async () => {{ await xiRead(new File(['{csv}'], 'kvl.csv', {{ type: 'text/csv' }}), '{B1}'); await new Promise(z=>setTimeout(z,200)); return S.xi.rows.map(r => [r.line, r.status, r.errors]); }}""")
    print('   import rows:', json.dumps(st)[:400])
    ok(st[0][1] == 'ok', '14 · valid row is matched to its candidate and ready to import')
    ok(st[1][1] == 'error' and any('repeats' in e for e in st[1][2]), '14 · repeated row in the file is refused')
    ok(st[2][1] == 'error' and any('repeats' in e for e in st[2][2]), '14 · both copies of a repeated row are refused')
    ok(st[3][1] == 'error' and len(st[3][2]) >= 3, f'14 · invalid PAN / Aadhaar / mobile / unknown employee are refused ({len(st[2][2])} errors)')
    ok(pg.locator('.modal:has-text("Ready to import")').count() == 1, '14 · preview shows ready / error counts before importing')
    pg.click('.modal [data-act=xiImport]'); pg.wait_for_timeout(400)
    c = ev(f"() => {{ const c = CANDS.find(x=>x.id==='{c1['id']}'); return [c.pan, c.aad, c.state, c.empCode]; }}")
    ok(c[0] == 'ABCPK1234F' and c[1].startswith('XXXX') and c[1].endswith(AAD[-4:]) and c[2] == 'Tamil Nadu', f'14 · candidate updated, Aadhaar stored masked {c}')
    ok('imported' in toast().lower() or 'updated' in toast().lower(), f'14 · success message shown ("{toast()[:60]}")')

    # 9 · upload link
    pg.click('#main tr.ap-row >> nth=0'); pg.wait_for_timeout(500)
    ok(pg.locator('#dcLinkCard').count() == 1, '9 · candidate view has the upload link card')
    if pg.locator('#dcLinkCard [data-act=dcLinkNew]').count():
        pg.click('#dcLinkCard [data-act=dcLinkNew]'); pg.wait_for_timeout(600)
        ok(len(ev("() => window.__links")) == 1 and 'localhost/u/tok' in pg.inner_text('#dcLinkCard') + str(ev("() => [...document.querySelectorAll('#dcLinkCard input')].map(i=>i.value)")), '9 · link generated for the candidate and shown to copy / send')
        ok(pg.locator('#dcLinkCard [data-act=dcLinkSend]').count() == 1, '9 · link can be emailed to the candidate')
    else:
        ok(False, '9 · Create link button present')

    # 10 · standard table tools
    for r in ['batches', 'collection', 'candidate-creation']:
        pg.goto('file://' + src + '#' + r); pg.wait_for_timeout(500)
        has = pg.locator('.tc-tools, .tc-bar').count() > 0
        ok(has, f'10 · {r}: table tools (column filters, columns, presets)')

    print('ERRORS:', errs)
    b.close()
print(f"{sum(res)}/{len(res)} passed")
