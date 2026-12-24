# Privacy policy + Delete account pages (App Store / Google Play, 24 Dec 2026). Serves web/site and fakes KIRO's server.
# Run: python3 tools/legal-tests/run.py
import json, os, sys, threading, http.server, functools
from playwright.sync_api import sync_playwright
SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'web', 'site')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=SITE))
threading.Thread(target=srv.serve_forever, daemon=True).start()
B = f'http://127.0.0.1:{srv.server_address[1]}/'
ok = bad = 0
def check(n, c, x=''):
    global ok, bad
    if c: ok += 1; print('PASS', n)
    else: bad += 1; print('FAIL', n, str(x)[:300])
API = '**/rest/v1/rpc/web_request_account_deletion'
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (320, 390, 1280):
        t = f'[{w}]'
        pg = br.new_page(viewport={'width': w, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(B + 'privacy.html'); pg.wait_for_timeout(300)
        check(t + ' privacy page opens without the country card', not pg.is_visible('[data-cpick]'))
        txt = pg.inner_text('main')
        check(t + ' privacy page: title and date', 'Last updated 24 December 2026' in txt and pg.title().startswith('Privacy policy'))
        for must in ('on your own device', 'never sell', 'Settings → Delete account', 'Supabase', 'Razorpay, PhonePe or Paytm', 'Camera', 'kirotick@gmail.com', 'Digital Personal Data Protection Act, 2023', 'not meant for children', 'within 30 days'):
            check(t + ' privacy page says: ' + must, must in txt)
        check(t + ' no sideways scroll (privacy)', pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
        check(t + ' footer links: Privacy, Delete account', pg.locator('footer a[href="privacy.html"]').count() >= 1 and pg.locator('footer a[href="delete-account.html"]').count() == 1)
        pg.add_init_script("try{sessionStorage.setItem('kiro-country','india')}catch(e){}")
        pg.goto(B + 'index.html'); pg.wait_for_timeout(300)
        check(t + ' home page footer links to the privacy policy', pg.locator('footer a[href="privacy.html"]').count() >= 1)

        calls = []; mode = {'v': 'ok'}
        def fn(route, req):
            calls.append((json.loads(req.post_data or '{}'), req.headers.get('apikey')))
            if mode['v'] == 'ok': return route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'ref': 'AB12CD34', 'due_days': 30}))
            if mode['v'] == 'many': return route.fulfill(status=400, content_type='application/json', body=json.dumps({'message': 'too_many: we already have your request; please wait a day'}))
            return route.abort()
        pg.route(API, fn)
        pg.goto(B + 'delete-account.html'); pg.wait_for_timeout(300)
        check(t + ' delete page opens without the country card', not pg.is_visible('[data-cpick]'))
        txt = pg.inner_text('main')
        check(t + ' delete page: in-app steps', 'Settings' in txt and 'Delete account' in txt and 'DELETE' in txt)
        check(t + ' delete page: says what is deleted and the 30 days', 'within 30 days' in txt and 'Team member' in txt and 'Shop owner' in txt)
        pg.click('[data-del-send]'); pg.wait_for_timeout(200)
        check(t + ' MUST REFUSE: empty contact (never sent)', not calls and '10 digit' in pg.inner_text('#e-contact'))
        pg.fill('#d-contact', '+91 98765-43210'); pg.fill('#d-shop', 'shop1'); pg.click('[data-del-send]'); pg.wait_for_timeout(200)
        check(t + ' MUST REFUSE: bad shop number (never sent)', not calls and 'KR-IN-00001' in pg.inner_text('#e-shop'))
        pg.fill('#d-shop', 'kr-in-00007'); pg.fill('#d-reason', 'closing <b>shop</b>'); pg.click('[data-del-send]'); pg.wait_for_timeout(600)
        body, key = calls[-1] if calls else ({}, '')
        check(t + ' sends 10-digit mobile, upper-case shop number, cleaned note', body == {'p_contact': '9876543210', 'p_shop_no': 'KR-IN-00007', 'p_reason': 'closing  b shop /b'} or (body.get('p_contact') == '9876543210' and body.get('p_shop_no') == 'KR-IN-00007' and '<' not in (body.get('p_reason') or '')), body)
        check(t + ' only the public key is sent', key == 'sb_publishable_5F9muO5Sx_1090cdYTC5bQ_LtVHwJzc')
        check(t + ' done: shows the reference', pg.is_visible('[data-del-done]') and 'AB12CD34' in pg.inner_text('[data-del-done]'))
        pg.goto(B + 'delete-account.html'); pg.wait_for_timeout(200)
        mode['v'] = 'many'; pg.fill('#d-contact', 'Owner@Shop.in'); pg.click('[data-del-send]'); pg.wait_for_timeout(500)
        check(t + ' email lower-cased', calls[-1][0].get('p_contact') == 'owner@shop.in', calls[-1][0])
        check(t + ' too many requests: plain words', 'already have your request' in pg.inner_text('#e-del'))
        mode['v'] = 'down'; pg.click('[data-del-send]'); pg.wait_for_timeout(500)
        href = pg.evaluate("(document.querySelector('#e-del a')||{}).href||''")
        check(t + ' server down: offers email with the request written', href.startswith('mailto:kirotick@gmail.com') and 'owner%40shop.in' in href, href)
        check(t + ' button usable again after an error', pg.is_enabled('[data-del-send]'))
        check(t + ' no sideways scroll (delete)', pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
        if w == 390: pg.screenshot(path='/tmp/del-390.png', full_page=True)
        check(t + ' no script errors', not errs, errs)
        pg.close()
    br.close()
print(f'{ok} passed, {bad} failed')
