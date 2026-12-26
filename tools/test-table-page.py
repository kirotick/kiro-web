# Table QR order page (/t/, 26 Dec 2026). Headless Chromium; the page is served at its real address with its real
# Content-Security-Policy from netlify.toml, and the KIRO "table" function is a stand-in that records every call.
# Run: python3 tools/test-table-page.py
import os, re, json
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SITE = os.path.join(ROOT, 'web', 'site')
API = 'https://smpqzjflsmtwkprrrbdw.supabase.co/functions/v1/table'
toml = open(os.path.join(ROOT, 'netlify.toml')).read()
CSP = re.search(r'for = "/t/\*"\s*\[headers.values\]\s*Content-Security-Policy = "([^"]+)"', toml).group(1)
ok = bad = 0
def check(n, c, x=''):
    global ok, bad
    if c: ok += 1; print('PASS', n)
    else: bad += 1; print('FAIL', n, x)
TOKEN = 'ABCDEFGHJKLMNPQRSTUV'
MENU = {'shop': 'Intlo Biryani', 'table': 'T4', 'area': 'Hall', 'mode': 'staff', 'payOnline': False, 'provider': None, 'pricesIncludeTax': False,
        'cats': [{'id': 'c1', 'name': 'Biryani'}, {'id': 'c2', 'name': 'Drinks'}],
        'items': [{'id': 'i1', 'catId': 'c1', 'name': 'Chicken Dum Biryani', 'pricePaise': 35000, 'foodType': 'nonveg', 'variants': [], 'soldOut': False},
                  {'id': 'i2', 'catId': 'c1', 'name': 'Veg Biryani', 'pricePaise': 25000, 'foodType': 'veg', 'variants': [{'name': 'Half', 'pricePaise': 15000}, {'name': 'Full', 'pricePaise': 25000}], 'soldOut': False},
                  {'id': 'i3', 'catId': 'c2', 'name': 'Lassi', 'pricePaise': 8000, 'foodType': 'veg', 'variants': [], 'soldOut': True}]}
OID = '7b0c3f1e-1111-4111-8111-111111111111'
def run(mode='staff', status_seq=('placed', 'accepted'), reject_reason=''):
    calls = []; state = {'i': 0}
    def api(route):
        b = json.loads(route.request.post_data or '{}'); calls.append(b)
        a = b.get('action')
        def send(code, body): route.fulfill(status=code, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(body))
        if route.request.method == 'OPTIONS': return route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, content-type', 'Access-Control-Allow-Methods': 'POST'})
        if a == 'menu':
            if b.get('token') != TOKEN: return send(404, {'error': 'This table QR is not valid any more. Please ask the staff.'})
            m = dict(MENU, mode=mode, payOnline=mode == 'pay_first', provider='razorpay' if mode == 'pay_first' else None); return send(200, m)
        if a == 'quote': return send(200, {'subtotal': 50000, 'tax': 2500, 'roundOff': 0, 'total': 52500, 'taxRows': []})
        if a == 'order':
            if mode == 'pay_first': return send(200, {'id': OID, 'status': 'awaiting_payment', 'mode': mode, 'total_paise': 52500, 'pay': {'url': 'https://rzp.io/i/test123'}})
            return send(200, {'id': OID, 'status': 'placed', 'mode': mode, 'total_paise': 52500})
        if a == 'status':
            st = status_seq[min(state['i'], len(status_seq) - 1)]; state['i'] += 1
            return send(200, {'id': OID, 'status': st, 'mode': mode, 'table': 'T4', 'total_paise': 52500, 'reject_reason': reject_reason or None,
                              'lines': [{'name': 'Chicken Dum Biryani', 'variant': '', 'qty': 1, 'unitPricePaise': 35000}, {'name': 'Veg Biryani', 'variant': 'Half', 'qty': 1, 'unitPricePaise': 15000}],
                              'pay': None, 'payFailed': False})
        return send(400, {'error': 'Unknown action.'})
    return calls, api
def serve(route):
    path = route.request.url.split('www.kirobill.com', 1)[1].split('#')[0].split('?')[0]
    if path.endswith('/'): path += 'index.html'
    f = os.path.join(SITE, path.lstrip('/'))
    if not os.path.isfile(f): return route.fulfill(status=404, body='nf')
    ct = 'text/html' if f.endswith('.html') else 'text/css' if f.endswith('.css') else 'text/javascript' if f.endswith('.js') else 'image/png'
    route.fulfill(status=200, content_type=ct, headers={'Content-Security-Policy': CSP}, body=open(f, 'rb').read())
with sync_playwright() as p:
    br = p.chromium.launch()
    # ---- staff mode, phone ----
    pg = br.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); errs = []; csp = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text or m.type == 'error' else None)
    calls, api = run()
    pg.route('https://www.kirobill.com/**', serve); pg.route(API, api)
    pg.goto('https://www.kirobill.com/t/#t=BADTOKEN'); pg.wait_for_timeout(400)
    check('a damaged QR link says to scan again (no server call)', 'not complete' in pg.inner_text('#msg') and not calls)
    pg.goto('https://www.kirobill.com/t/#t=' + TOKEN); pg.wait_for_timeout(700)
    check('shows the restaurant and the table', pg.inner_text('#shop') == 'Intlo Biryani' and pg.inner_text('#table') == 'Table T4')
    check('shows each section and dish with price', pg.locator('.item').count() == 3 and '₹350' in pg.inner_text('#menu') and pg.locator('.cats a').count() == 2)
    check('veg and non-veg marks', pg.locator('.dot.nonveg').count() == 1 and pg.locator('.dot:not(.nonveg)').count() == 2)
    check('a sold-out dish cannot be added', 'Sold out' in pg.locator('.item.out').inner_text() and pg.locator('.item.out button').count() == 0)
    check('no order bar before anything is added', pg.locator('#bar').is_hidden())
    pg.locator('.item').nth(0).locator('button.add').click()
    pg.locator('.item').nth(1).locator('select').select_option('Half'); pg.locator('.item').nth(1).locator('button.add').click()
    check('order bar shows 2 items and says tax is added on top', '2 items' in pg.inner_text('#bar-n') and '₹500' in pg.inner_text('#bar-t') and 'tax' in pg.inner_text('#bar-t'))
    pg.locator('.item').nth(0).get_by_role('button', name='One more Chicken Dum Biryani').click()
    pg.locator('.item').nth(0).get_by_role('button', name='One less Chicken Dum Biryani').click()
    check('+ and − change the count', pg.locator('.item').nth(0).locator('.qty span').inner_text() == '1')
    pg.locator('#go').click(); pg.wait_for_timeout(500)
    check('review shows the total worked out by the server, with tax', pg.inner_text('#rv-total') == '₹525' and '₹25' in pg.inner_text('#rv-tax'))
    q = [c for c in calls if c['action'] == 'quote'][-1]
    check('the quote sends only dish, size and count (no prices)', q['lines'] == [{'id': 'i1', 'qty': 1}, {'id': 'i2', 'variant': 'Half', 'qty': 1}], q['lines'])
    pg.fill('#rv-note', 'No onion please'); pg.locator('#rv-send').click(); pg.wait_for_timeout(800)
    o = [c for c in calls if c['action'] == 'order'][-1]
    check('the order sends a private key and a one-time id', len(o['key']) == 32 and 8 <= len(o['idem']) <= 64 and o['token'] == TOKEN)
    check('the order sends no prices or totals', not any(k in json.dumps(o) for k in ('Paise', 'price', 'total')))
    check('the note goes with the order', o['note'] == 'No onion please')
    check('after sending: "Order sent", waiting for the restaurant', 'Order sent' in pg.inner_text('#status'))
    check('the address now points at this order (refresh keeps it)', ('#o=' + OID) in pg.url)
    pg.wait_for_timeout(4500)
    check('then shows "Order accepted"', 'Order accepted' in pg.inner_text('#status'))
    check('the key never appears in the address', o['key'] not in pg.url)
    pg.reload(); pg.wait_for_timeout(700)
    check('after a refresh the same phone still sees its order', 'Order accepted' in pg.inner_text('#status'))
    check('no script errors or blocked requests under the real security policy', not errs and not csp, (errs, csp))
    pg.close()
    # ---- another phone opens the order link ----
    pg = br.new_page(); c2, api2 = run(); pg.route('https://www.kirobill.com/**', serve); pg.route(API, api2)
    pg.goto('https://www.kirobill.com/t/#o=' + OID); pg.wait_for_timeout(500)
    check('another phone cannot see the order (no key)', 'another phone' in pg.inner_text('#status') and not c2)
    pg.close()
    # ---- rejected, with a reason that tries to inject HTML ----
    pg = br.new_page(); c3, api3 = run(status_seq=('rejected',), reject_reason='<img src=x onerror="window.__x=1">Kitchen closed')
    pg.route('https://www.kirobill.com/**', serve); pg.route(API, api3); errs3 = []; pg.on('pageerror', lambda e: errs3.append(str(e)))
    pg.goto('https://www.kirobill.com/t/#t=' + TOKEN); pg.wait_for_timeout(600)
    pg.locator('.item').nth(0).locator('button.add').click(); pg.locator('#go').click(); pg.wait_for_timeout(400); pg.locator('#rv-send').click(); pg.wait_for_timeout(900)
    check('a rejected order shows the restaurant\'s reason', 'could not take' in pg.inner_text('#status') and 'Kitchen closed' in pg.inner_text('#status'))
    check('server text is shown as plain text (no HTML runs)', pg.locator('#status img').count() == 0 and pg.evaluate('window.__x') is None)
    pg.close()
    # ---- pay first: goes to the payment page ----
    pg = br.new_page(); c4, api4 = run(mode='pay_first'); pg.route('https://www.kirobill.com/**', serve); pg.route(API, api4)
    went = []
    pg.route('https://rzp.io/**', lambda r: (went.append(r.request.url), r.fulfill(status=200, content_type='text/html', body='<p>gateway</p>')))
    pg.goto('https://www.kirobill.com/t/#t=' + TOKEN); pg.wait_for_timeout(600)
    pg.locator('.item').nth(0).locator('button.add').click(); pg.locator('#go').click(); pg.wait_for_timeout(500)
    check('pay-first: the button says Pay with the server total', pg.inner_text('#rv-send') == 'Pay ₹525')
    pg.locator('#rv-send').click(); pg.wait_for_timeout(900)
    check('pay-first: opens the restaurant\'s payment page', went and went[0].startswith('https://rzp.io/i/test123'))
    pg.close()
    # ---- server problems are shown in plain words ----
    pg = br.new_page(); pg.route('https://www.kirobill.com/**', serve)
    pg.route(API, lambda r: r.fulfill(status=409, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps({'error': 'This restaurant is not taking orders by QR right now. Please ask the staff.', 'shop': 'Intlo Biryani'})))
    pg.goto('https://www.kirobill.com/t/#t=' + TOKEN); pg.wait_for_timeout(600)
    check('QR ordering switched off: says so in plain words, with the shop name', 'not taking orders' in pg.inner_text('#msg') and pg.inner_text('#shop') == 'Intlo Biryani')
    pg.close()
    br.close()
print(f'{ok} passed, {bad} failed')
