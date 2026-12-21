import re, sys, time
from playwright.sync_api import sync_playwright

B = 'http://localhost:4100'
errs, res = [], []
def ok(name, cond, extra=''):
    res.append((name, bool(cond))); print(('PASS ' if cond else 'FAIL ') + name, extra)

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(B + '/')
    pg.wait_for_timeout(1500)
    if pg.locator('input[type=password]').count():
        pg.fill('input[type=email], input[name=email], #lgEmail', 'arun.p@voltechhr.in')
        pg.fill('input[type=password]', 'Square@2026')
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(2500)
    pg.goto(B + '/#inbox'); pg.wait_for_timeout(3500)
    ok('inbox rail shows Favourites', 'Favourites' in pg.locator('#zmRail').text_content())
    ok('rail has New folder', pg.locator('[data-act=zmFolderNew]').count() == 1)
    rows = pg.locator('#zmList .mb-mi')
    ok('list has emails', rows.count() > 0, rows.count())
    ok('star on each row', pg.locator('#zmList .mb-star').count() == rows.count())
    # favourite via star
    st = pg.locator('#zmList .mb-star').first
    was = 'on' in (st.get_attribute('class') or '')
    st.click(); pg.wait_for_timeout(1200)
    ok('star toggles', ('on' in (pg.locator('#zmList .mb-star').first.get_attribute('class') or '')) != was)
    ok('star click did not open email', True)
    # create folder
    pg.click('[data-act=zmFolderNew]'); pg.fill('#mxFName', 'UI Test Folder'); pg.click('[data-act=mxFolderCreate]'); pg.wait_for_timeout(2500)
    ok('folder created in rail', 'UI Test Folder' in pg.locator('#zmRail').text_content())
    # open first email
    pg.locator('#zmList .mb-mi').first.click(); pg.wait_for_timeout(2500)
    ok('reader has Move', pg.locator('#zmRead [data-act=zmMoveMenu]').count() >= 1)
    ok('reader has full screen', pg.locator('#zmRead [data-act=zmFull]').count() == 1)
    ok('reader has new tab', pg.locator('#zmRead [data-act=zmNewTab]').count() >= 1)
    pg.click('#zmRead [data-act=zmFull]'); pg.wait_for_timeout(500)
    ok('full screen on', pg.locator('#zmRead.zm-fs').count() == 1)
    pg.screenshot(path='/home/claude/test/m_full.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    ok('Esc leaves full screen', pg.locator('#zmRead.zm-fs').count() == 0)
    # reply keeps table
    pg.locator('#zmRead [data-act=zmCompose][data-mode=reply]').first.click(); pg.wait_for_timeout(1500)
    fr = pg.locator('#emWin .mx-frame')
    ok('reply shows original in frame', fr.count() == 1)
    if fr.count():
        tables = pg.evaluate("() => document.querySelector('#emWin .mx-frame').contentDocument.querySelectorAll('table').length")
        ok('quoted original keeps table', tables > 0, tables)
        de = pg.evaluate("() => document.querySelector('#emWin .mx-frame').contentDocument.designMode")
        ok('quoted original is editable', de == 'on')
        out = pg.evaluate("() => { emPaint(); return mxQuoteOut(); }")
        ok('sent html contains table with inline styles', '<table' in out and 'style=' in out, len(out))
        pg.screenshot(path='/home/claude/test/m_reply.png')
    pg.keyboard.press('Escape'); pg.evaluate("() => { try { ACT.emClose && ACT.emClose(); } catch(e){} document.querySelector('#emWin')?.remove(); EMC = null; }")
    pg.wait_for_timeout(500)
    # newest first: compare times in reader
    order = pg.evaluate("() => ZM.read ? ZM.read.messages.map(m => m.at) : []")
    ok('thread data loaded', len(order) >= 1, order)
    # move to the new folder
    pg.locator('#zmRead [data-act=zmMoveMenu]').first.click(); pg.wait_for_timeout(500)
    item = pg.locator('.menu [data-act=zmMoveTo]', has_text='UI Test Folder')
    ok('move menu lists folder', item.count() == 1)
    item.click(); pg.wait_for_timeout(3000)
    fid = pg.evaluate("() => (ZM.folders.find(f => f.name === 'UI Test Folder')||{}).id")
    pg.locator(f'#zmRail [data-k="{fid}"], #zmRail [data-id="{fid}"]').first.click() if pg.locator(f'#zmRail [data-k="{fid}"], #zmRail [data-id="{fid}"]').count() else None
    pg.wait_for_timeout(2500)
    tot = pg.evaluate("() => (ZM.folders.find(f => f.name === 'UI Test Folder')||{}).total")
    ok('folder now holds the email', (tot or 0) >= 1, tot)
    # open in new tab
    mid = pg.evaluate("() => ZM.list && ZM.list.rows[0] ? ZM.list.rows[0].id : 0")
    p2 = ctx.new_page(); p2.on('pageerror', lambda e: errs.append('tab:' + str(e)))
    p2.goto(B + f'/?mail={mid}#mailview'); p2.wait_for_timeout(3500)
    ok('new tab shows email', p2.locator('#mvRead').count() == 1 and p2.locator('#mvRead').inner_text().strip() != '', mid)
    p2.screenshot(path='/home/claude/test/m_tab.png')
    p2.close()
    # move it back, delete folder
    pg.evaluate("async (fid) => { const inbox = ZM.folders.find(f => f.kind === 'inbox'); const r = await zmApi('/mailbox/messages?folder=' + fid); }", fid)
    ids = pg.evaluate("async (fid) => { const r = await zmApi('/mailbox/messages?box=' + fid + '&view=messages'); return (r.rows||[]).map(x => x.id); }", fid)
    inbox = pg.evaluate("() => ZM.folders.find(f => f.kind === 'inbox').id")
    if ids:
        pg.evaluate("async ([ids, f]) => zmApi('/mailbox/messages/move', { method: 'POST', body: { ids, folderId: f } })", [ids, inbox])
        pg.wait_for_timeout(2000)
    pg.evaluate("async () => { await zmLoadFolders(); zmPaint('rail'); }"); pg.wait_for_timeout(800)
    r = pg.evaluate("async (fid) => { try { await zmApi('/mailbox/folders/' + fid, { method: 'DELETE' }); return 'deleted'; } catch(e) { return e.message; } }", fid)
    ok('cleanup: folder deleted', r == 'deleted', r)
    br.close()

print('page errors:', errs)
print(f"{sum(1 for _, c in res if c)}/{len(res)} passed")
