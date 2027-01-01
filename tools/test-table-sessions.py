# Table QR page: Start ordering when the restaurant checks phones (2 Jan 2027, database 0039). Headless Chromium; the page
# is served with its real Content-Security-Policy; the KIRO "table" function is a stand-in. Run: python3 tools/test-table-sessions.py
import os, re, json
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SITE = os.path.join(ROOT, 'web', 'site')
API = 'https://smpqzjflsmtwkprrrbdw.supabase.co/functions/v1/table'
CSP = re.search(r'for = "/t/\*"\s*\[headers.values\]\s*Content-Security-Policy = "([^"]+)"', open(os.path.join(ROOT, 'netlify.toml')).read()).group(1)
ok = bad = 0
def check(n, c, x=''):
    global ok, bad
    if c: ok += 1; print('PASS', n)
    else: bad += 1; print('FAIL', n, x)
TOKEN = 'ABCDEFGHJKLMNPQRSTUV'
MENU = {'shop': 'Intlo Biryani', 'table': 'T4', 'area': 'Hall', 'mode': 'staff', 'payOnline': False, 'provider': None, 'pricesIncludeTax': False, 'checkPhones': True,
        'cats': [{'id': 'c1', 'name': 'Biryani'}], 'items': [{'id': 'i1', 'catId': 'c1', 'name': 'Veg Biryani', 'pricePaise': 25000, 'foodType': 'veg', 'variants': [], 'soldOut': False}]}
S = {'device': 'none', 'session': 'none', 'by': None}
calls = []
def api(route):
    if route.request.method == 'OPTIONS': return route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, content-type', 'Access-Control-Allow-Methods': 'POST'})
    b = json.loads(route.request.post_data or '{}'); calls.append(b); a = b.get('action')
    def send(code, body): route.fulfill(status=code, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(body))
    if a == 'menu': return send(200, MENU)
    if a == 'quote': return send(200, {'total': 25000, 'tax': 0, 'roundOff': 0})
    if a == 'join':
        if S['device'] in ('none', 'ended') or S['session'] == 'closed': S['device'], S['session'] = 'waiting', 'requested'
        return send(200, {'check': True, 'session': S['session'], 'device': S['device']})
    if a == 'join_status': return send(200, {'check': True, 'session': S['session'], 'device': S['device'], 'by': S['by']})
    if a == 'order':
        if S['device'] != 'allowed' or S['session'] != 'open': return send(403, {'error': 'The staff have not allowed this phone to order yet. Please wait, or ask the staff.'})
        return send(200, {'id': '9c0c3f1e-2222-4222-8222-222222222222', 'status': 'placed', 'mode': 'staff', 'total_paise': 25000})
    if a == 'status': return send(200, {'id': b.get('id'), 'status': 'placed', 'mode': 'staff', 'table': 'T4', 'total_paise': 25000, 'lines': [], 'pay': None})
    if a in ('call_status',): return send(200, {'status': 'done'})
    return send(400, {'error': 'Unknown action.'})
def serve(route):
    path = route.request.url.split('www.kirobill.com', 1)[1].split('#')[0].split('?')[0]
    if path.endswith('/'): path += 'index.html'
    f = os.path.join(SITE, path.lstrip('/'))
    if not os.path.isfile(f): return route.fulfill(status=404, body='nf')
    ct = 'text/html' if f.endswith('.html') else 'text/css' if f.endswith('.css') else 'text/javascript' if f.endswith('.js') else 'image/png'
    route.fulfill(status=200, content_type=ct, headers={'Content-Security-Policy': CSP}, body=open(f, 'rb').read())
def last(action): return [c for c in calls if c.get('action') == action]
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
    pg = ctx.new_page(); errs = []; csp = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text else None)
    pg.route('https://www.kirobill.com/**', serve); pg.route(API, api)
    pg.goto('https://www.kirobill.com/t/#t=' + TOKEN); pg.wait_for_timeout(800)
    check('phone check on: the page shows Start ordering', pg.locator('#gate').is_visible() and pg.locator('#gate-go').is_visible() and 'Start ordering' in pg.inner_text('#gate'))
    check('the menu still shows (guests can look before asking)', 'Veg Biryani' in pg.inner_text('#menu'))
    # Try to send before asking: the send button asks first
    pg.click('.add >> nth=0'); pg.wait_for_timeout(150); pg.click('#go'); pg.wait_for_timeout(500)
    check('the review button says Start ordering until allowed', pg.inner_text('#rv-send') == 'Start ordering', pg.inner_text('#rv-send'))
    pg.click('#rv-send'); pg.wait_for_timeout(500)
    j = last('join')
    check('tapping it asks the staff with this phone\u2019s secret and a plain phone name', j and 24 <= len(j[-1]['device']) <= 64 and j[-1]['label'] == 'iPhone', j[-1:])
    check('no order was sent yet', not last('order'))
    check('the page says it is waiting for the staff', 'Waiting for the staff to allow this phone' in pg.inner_text('#gate') and pg.inner_text('#rv-send') == 'Waiting for the staff…')
    dev1 = j[-1]['device']
    # Staff allow
    S['device'], S['session'], S['by'] = 'allowed', 'open', 'Ravi'
    pg.wait_for_timeout(4600)
    check('allowed: the bar goes away and the guest is told who allowed', pg.locator('#gate').is_hidden() and 'Ravi allowed this phone' in pg.inner_text('#call-note'), pg.inner_text('#call-note'))
    check('allowed: the send button shows the total again', 'Send order' in pg.inner_text('#rv-send'), pg.inner_text('#rv-send'))
    pg.click('#rv-send'); pg.wait_for_timeout(600)
    o = last('order')
    check('the order carries the same phone secret', o and o[-1].get('device') == dev1, o[-1:])
    check('the order is placed', 'o=' in pg.url)
    # Reload: still allowed (the secret is kept on this phone for this table)
    pg.goto('https://www.kirobill.com/t/#t=' + TOKEN); pg.wait_for_timeout(900)
    check('after a reload the phone is still allowed (no asking again)', pg.locator('#gate').is_hidden() and last('join_status')[-1]['device'] == dev1)
    # Staff close the table
    S['device'], S['session'] = 'none', 'closed'
    pg.reload(); pg.wait_for_timeout(900)
    check('table closed: the page says so and offers Start ordering again', 'This table was closed' in pg.inner_text('#gate') and pg.locator('#gate-go').is_visible())
    # Refused phone
    S['device'], S['session'] = 'denied', 'open'
    pg.reload(); pg.wait_for_timeout(900)
    check('refused: the page says ask the staff, no button to spam', 'did not allow this phone' in pg.inner_text('#gate') and pg.locator('#gate-go').is_hidden())
    # Another phone: its own secret
    p2 = br.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True).new_page()
    p2.route('https://www.kirobill.com/**', serve); p2.route(API, api)
    S['device'], S['session'] = 'none', 'open'
    p2.goto('https://www.kirobill.com/t/#t=' + TOKEN); p2.wait_for_timeout(800); p2.click('#gate-go'); p2.wait_for_timeout(500)
    check('a friend\u2019s phone uses its own secret', last('join')[-1]['device'] != dev1)
    # Phone check off: no bar at all
    MENU['checkPhones'] = False
    p3 = br.new_context(viewport={'width': 390, 'height': 844}).new_page(); p3.route('https://www.kirobill.com/**', serve); p3.route(API, api)
    n = len(calls); p3.goto('https://www.kirobill.com/t/#t=' + TOKEN); p3.wait_for_timeout(800)
    check('phone check off: no Start ordering bar and no extra calls', p3.locator('#gate').is_hidden() and not [c for c in calls[n:] if c.get('action', '').startswith('join')])
    check('no page errors', not errs, errs[:3])
    check('no Content-Security-Policy blocks', not csp, csp[:3])
    br.close()
print(f'{ok} passed, {bad} failed')
