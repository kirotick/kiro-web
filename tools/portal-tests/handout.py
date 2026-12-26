# Portal: hand-out logins (26 Dec 2026). Username sign-in, the forced "set your own password", the founder making a
# username login and a new password, and demos (make, new password, end). Headless Chromium, stand-in Supabase (mock.js).
# Run: python3 tools/portal-tests/handout.py
import os, http.server, threading, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'web', 'site')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 5199), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
MOCK = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mock.js')).read()
res = []
def ok(name, cond, info=''): res.append((name, bool(cond), info))
def page(b, hashv, w=1280):
    ctx = b.new_context(viewport={'width': w, 'height': 900}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, content_type='text/javascript', body=MOCK))
    pg.goto('http://127.0.0.1:5199/admin/#' + hashv); pg.wait_for_timeout(600)
    return ctx, pg, errs
calls = lambda pg, n: [c for c in pg.evaluate('window.__calls') if c[0] == n]
with sync_playwright() as p:
    b = p.chromium.launch()
    # ---- sign in with a username ----
    ctx, pg, errs = page(b, 'role=cmo&nosession')
    ok('sign-in says Email or username', 'username' in pg.locator('#s-login').inner_text().lower())
    pg.fill('#em', 'Ravi.Sales'); pg.fill('#pw', 'K7QX-M2PA-9RTD'); pg.locator('#login').click(); pg.wait_for_timeout(500)
    si = calls(pg, 'signIn')
    ok('a username signs in as <username>@team.kirobill.com', si and si[-1][1]['email'] == 'ravi.sales@team.kirobill.com', si)
    ctx.close()
    ctx, pg, errs = page(b, 'role=cmo&nosession')
    pg.fill('#em', 'bad name!'); pg.fill('#pw', 'x'); pg.locator('#login').click(); pg.wait_for_timeout(200)
    ok('MUST REFUSE: a username with a space or sign', 'username' in pg.locator('#login-err').inner_text() and not calls(pg, 'signIn'))
    ctx.close()
    # ---- first sign-in: must set own password before anything ----
    ctx, pg, errs = page(b, 'role=cmo&mustchange')
    ok('a handed-out password must be replaced first (no portal yet)', pg.locator('#s-ownpw').is_visible() and not pg.locator('#s-portal').is_visible())
    pg.fill('#op-pw', 'short1'); pg.fill('#op-pw2', 'short1'); pg.locator('#op-go').click(); pg.wait_for_timeout(200)
    ok('MUST REFUSE: a short own password', '10' in pg.locator('#op-err').inner_text() and not calls(pg, 'fn:team'))
    pg.fill('#op-pw', 'RaviSells2026'); pg.fill('#op-pw2', 'RaviSells2027'); pg.locator('#op-go').click(); pg.wait_for_timeout(200)
    ok('MUST REFUSE: two different passwords', 'not the same' in pg.locator('#op-err').inner_text())
    pg.fill('#op-pw', 'RaviSells2026'); pg.fill('#op-pw2', 'RaviSells2026'); pg.locator('#op-go').click(); pg.wait_for_timeout(700)
    c = calls(pg, 'fn:team')
    ok('own password goes to the server, then the portal opens', c and c[-1][1] == {'action': 'own_password', 'password': 'RaviSells2026'} and pg.locator('#s-portal').is_visible(), c)
    ok('password boxes are wiped after saving', pg.input_value('#op-pw') == '' and pg.input_value('#op-pw2') == '')
    ok('no page errors (first sign-in)', not errs, errs); ctx.close()
    # ---- a demo login is not for the portal ----
    ctx, pg, errs = page(b, 'role=cmo&demologin')
    ok('a demo login is sent to the app, not the portal', pg.locator('#s-login').is_visible() and 'Try a demo' in pg.locator('#login-err').inner_text())
    ctx.close()
    # ---- founder makes a username login and a new password ----
    for w in (1280, 390):
        ctx, pg, errs = page(b, 'role=founder', w); tag = f'founder {w}px'
        pg.locator('[data-tab=team]').click(); pg.wait_for_timeout(200)
        pg.fill('#tu-user', 'ravi sales'); pg.fill('#tu-name', 'Ravi'); pg.locator('#tu-make').click(); pg.wait_for_timeout(200)
        ok(f'{tag}: MUST REFUSE: a username with a space', 'Username' in pg.locator('#p-err').inner_text() and not calls(pg, 'fn:team'))
        pg.fill('#tu-user', 'Ravi.Sales'); pg.select_option('#tu-role', 'cmo'); pg.locator('#tu-make').click(); pg.wait_for_timeout(500)
        c = calls(pg, 'fn:team')[-1]
        ok(f'{tag}: sends username, name and role', c[1] == {'action': 'team_login', 'username': 'ravi.sales', 'name': 'Ravi', 'role': 'cmo'}, c)
        ok(f'{tag}: shows the username and the one password, big', pg.locator('#pw-out').is_visible() and pg.locator('#pw-user').inner_text() == 'ravi.sales' and pg.locator('#pw-pass').inner_text() == 'K7QX-M2PA-9RTD')
        ok(f'{tag}: says where to sign in and that they set their own', 'kirobill.com/admin' in pg.locator('#pw-how').inner_text() and 'own password' in pg.locator('#pw-how').inner_text())
        ok(f'{tag}: the team list shows the username, not set yet', 'ravi.sales' in pg.locator('#team-rows').inner_text() and 'not set own password' in pg.locator('#team-rows').inner_text())
        ok(f'{tag}: the password box fits the screen', pg.evaluate("document.querySelector('#pw-out').getBoundingClientRect().right <= window.innerWidth + 1"))
        if w == 390: pg.screenshot(path='/tmp/portal-handout-phone.png', full_page=True)
        pg.locator('#pw-done').click()
        ok(f'{tag}: Done hides and wipes the password', not pg.locator('#pw-out').is_visible() and pg.locator('#pw-pass').inner_text() == '')
        pg.fill('#tu-user', 'ravi.sales'); pg.fill('#tu-name', 'Ravi 2'); pg.locator('#tu-make').click(); pg.wait_for_timeout(400)
        ok(f'{tag}: MUST REFUSE: the same username twice', 'taken' in pg.locator('#p-err').inner_text())
        pg.on('dialog', lambda d: d.accept())
        pg.locator('[data-tm-reset]').first.click(); pg.wait_for_timeout(500)
        ok(f'{tag}: New password shows a fresh one-time password', pg.locator('#pw-out').is_visible() and pg.locator('#pw-pass').inner_text() == 'R3ST-PASS-WRD9')
        ok(f'{tag}: no page errors', not errs, errs); ctx.close()
    # ---- demos (a CMO can make them) ----
    ctx, pg, errs = page(b, 'role=cmo')
    tabs = pg.locator('#tabs .tab').all_inner_texts()
    ok('CMO sees the Demos tab but not Team', 'Demos' in tabs and 'Team' not in tabs, tabs)
    pg.locator('[data-tab=demos]').click(); pg.wait_for_timeout(200)
    pg.fill('#dm-shop', 'Meena Tiffins'); pg.select_option('#dm-days', '3'); pg.fill('#dm-note', 'Meena, Kukatpally'); pg.locator('#dm-make').click(); pg.wait_for_timeout(500)
    c = calls(pg, 'fn:team')[-1]
    ok('demo request sends shop, type, days and note', c[1]['action'] == 'demo_create' and c[1]['days'] == 3 and c[1]['shop'] == 'Meena Tiffins' and c[1]['note'] == 'Meena, Kukatpally', c)
    ok('demo shows its username and password with the app steps', pg.locator('#pw-out').is_visible() and pg.locator('#pw-user').inner_text().startswith('demo') and 'Try a demo' in pg.locator('#pw-how').inner_text())
    ok('the password box sits on the Demos tab', pg.evaluate("document.querySelector('#t-demos').contains(document.querySelector('#pw-out'))"))
    ok('the demo is listed with its end date and note', 'Meena Tiffins' in pg.locator('#demo-rows').inner_text() and 'Meena, Kukatpally' in pg.locator('#demo-rows').inner_text())
    pg.on('dialog', lambda d: d.accept())
    pg.locator('[data-dm-reset]').first.click(); pg.wait_for_timeout(400)
    ok('a new password for a demo', pg.locator('#pw-pass').inner_text() == 'NEWP-ASS2-WORD')
    pg.locator('[data-dm-end]').first.click(); pg.wait_for_timeout(400)
    ok('End now ends the demo', 'Ended' in pg.locator('#demo-rows').inner_text() and pg.locator('[data-dm-end]').count() == 0)
    pg.evaluate("navigator.clipboard && (navigator.clipboard.writeText = t => { window.__copied = t; return Promise.resolve(); })")
    pg.locator('#pw-copy').click(); pg.wait_for_timeout(200)
    cp = pg.evaluate('window.__copied || ""')
    ok('Copy puts the username, password and steps on the clipboard', 'Username: demo' in cp and 'Password: NEWP-ASS2-WORD' in cp and 'kirobill.com/app' in cp, cp)
    ok('no page errors (demos)', not errs, errs); ctx.close()
    b.close()
srv.shutdown()
for n, c, i in res: print(('PASS ' if c else 'FAIL ') + n + ('' if c else f'  ({i})'))
print(sum(c for _, c, _ in res), 'passed,', sum(not c for _, c, _ in res), 'failed')
