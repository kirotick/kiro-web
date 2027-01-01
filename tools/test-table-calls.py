# Table QR page: Call staff (Stage 2, 1 Jan 2027). Headless Chromium; the page is served with its real
# Content-Security-Policy and the KIRO "table" function is a stand-in. Run: python3 tools/test-table-calls.py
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
CID = '9c0c3f1e-2222-4222-8222-222222222222'
MENU = {'shop': 'Intlo Biryani', 'table': 'T4', 'area': 'Hall', 'mode': 'staff', 'payOnline': False, 'provider': None, 'pricesIncludeTax': False,
        'cats': [{'id': 'c1', 'name': 'Biryani'}], 'items': [{'id': 'i1', 'catId': 'c1', 'name': 'Veg Biryani', 'pricePaise': 25000, 'foodType': 'veg', 'variants': [], 'soldOut': False}]}
S = {'status': 'open', 'name': None, 'kind': 'waiter', 'detail': None, 'limit': False}
calls = []
def api(route):
    if route.request.method == 'OPTIONS': return route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, content-type', 'Access-Control-Allow-Methods': 'POST'})
    b = json.loads(route.request.post_data or '{}'); calls.append(b); a = b.get('action')
    def send(code, body): route.fulfill(status=code, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(body))
    if a == 'menu': return send(200, MENU)
    if a == 'call':
        if S['limit']: return send(429, {'error': 'You called several times just now. A waiter will come; please wait a moment.'})
        S['kind'] = b.get('kind'); S['detail'] = b.get('detail'); S['status'] = 'open'; return send(200, {'id': CID, 'kind': b.get('kind'), 'detail': b.get('detail'), 'status': 'open', 'again': False})
    if a == 'call_status': return send(200, {'id': CID, 'kind': S['kind'], 'status': S['status'], 'detail': S['detail'], 'name': S['name']})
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
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); errs = []; csp = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text or m.type == 'error' else None)
    pg.route('https://www.kirobill.com/**', serve); pg.route(API, api)
    pg.goto('https://www.kirobill.com/t/#t=BADTOKEN'); pg.wait_for_timeout(400)
    check('damaged QR: no Call staff button', pg.locator('#call-btn').is_hidden())
    pg.goto('https://www.kirobill.com/t/#t=' + TOKEN); pg.wait_for_timeout(700)
    check('Call staff button shows next to the table', pg.locator('#call-btn').is_visible() and pg.inner_text('#table') == 'Table T4')
    bb = pg.locator('#call-btn').bounding_box()
    check('Call staff is a big enough tap target', bb and bb['height'] >= 44, bb)
    pg.click('#call-btn'); pg.wait_for_timeout(200)
    vis = pg.locator('#cd-main .cd-opt')
    check('four choices', vis.count() == 4 and all(x in pg.inner_text('#cd-main') for x in ['Call a waiter', 'Water, please', 'Ask for the bill', 'Call the manager']))
    pg.click('[data-next=bill]'); pg.wait_for_timeout(150)
    check('bill asks how you will pay: UPI, card, cash', pg.locator('#cd-bill').is_visible() and pg.locator('#cd-main').is_hidden() and 'How will you pay' in pg.inner_text('#cd-h') and all(x in pg.inner_text('#cd-bill') for x in ['UPI', 'card', 'cash']))
    check('no call sent before choosing how to pay', not last('call'))
    pg.click('#cd-bill .cd-back'); pg.wait_for_timeout(150)
    check('Back returns to the four choices', pg.locator('#cd-main').is_visible() and 'What do you need' in pg.inner_text('#cd-h'))
    pg.click('[data-next=bill]'); pg.click('[data-kind=bill][data-detail=upi]'); pg.wait_for_timeout(400)
    c = last('call')
    check('sends a bill call, paying by UPI, with the table code and a key', c and c[-1]['kind'] == 'bill' and c[-1].get('detail') == 'upi' and c[-1]['token'] == TOKEN and 24 <= len(c[-1]['key']) <= 64, c[-1:] )
    check('dialog closes', not pg.locator('#call-dlg').evaluate('d=>d.open'))
    check('note: you asked for the bill (paying by UPI)', 'the bill (paying by UPI)' in pg.inner_text('#call-note'), pg.inner_text('#call-note'))
    key1 = c[-1]['key']
    # Waiter taps I'm going.
    S['status'] = 'coming'; S['name'] = 'Ravi'
    pg.wait_for_timeout(5600)
    check('note: Ravi is coming with your bill', 'Ravi is coming to your table with your bill' in pg.inner_text('#call-note'), pg.inner_text('#call-note'))
    check('status check uses the same key', last('call_status') and last('call_status')[-1]['key'] == key1 and last('call_status')[-1]['id'] == CID)
    # Reload: still remembers the call.
    pg.reload(); pg.wait_for_timeout(900)
    check('after reload: still shows Ravi is coming', 'Ravi is coming' in pg.inner_text('#call-note'))
    # Waiter taps Done.
    S['status'] = 'done'; pg.wait_for_timeout(5600)
    check('after Done: note goes away', pg.locator('#call-note').is_hidden())
    # Second call reuses the same key for this table.
    pg.click('#call-btn'); pg.wait_for_timeout(150)
    check('dialog opens on the four choices again', pg.locator('#cd-main').is_visible())
    pg.click('[data-next=water]'); pg.wait_for_timeout(150)
    check('water asks which: normal, bottled, warm', 'Which water' in pg.inner_text('#cd-h') and all(x in pg.inner_text('#cd-water') for x in ['Normal', 'Bottled', 'Warm']))
    pg.click('[data-kind=water][data-detail=bottle]'); pg.wait_for_timeout(400)
    check('bottled water call, same phone key', last('call')[-1]['kind'] == 'water' and last('call')[-1].get('detail') == 'bottle' and last('call')[-1]['key'] == key1)
    check('note: you asked for bottled water', 'You asked for bottled water' in pg.inner_text('#call-note'))
    # Timed out with no answer.
    S['status'] = 'expired'; pg.wait_for_timeout(5600)
    check('expired: says to ask again', 'ask again' in pg.inner_text('#call-note'))
    # Too many calls: plain words, dialog stays open.
    S['limit'] = True
    pg.click('#call-btn'); pg.click('[data-kind=waiter]'); pg.wait_for_timeout(400)
    check('too many calls: plain message in the dialog', 'called several times' in pg.inner_text('#cd-err') and pg.locator('#call-dlg').evaluate('d=>d.open'))
    check('choices usable again after the error', not pg.locator('.cd-opt').first.is_disabled())
    # Call the manager: no second step, no choice sent.
    S['limit'] = False; pg.click('#cd-main [data-kind=manager]'); pg.wait_for_timeout(400)
    check('manager call sent with no choice', last('call')[-1]['kind'] == 'manager' and 'detail' not in last('call')[-1])
    check('note: you asked for the manager', 'You asked for the manager' in pg.inner_text('#call-note'))
    S['status'] = 'coming'; S['name'] = None; pg.wait_for_timeout(5600)
    check('note: The manager is coming (no name on record)', 'The manager is coming to your table.' in pg.inner_text('#call-note'), pg.inner_text('#call-note'))
    check('no page errors', not errs, errs[:3])
    check('no Content-Security-Policy blocks', not [m for m in csp if 'Content Security Policy' in m], csp[:3])
    # Dark mode keeps contrast on the button.
    d = br.new_page(color_scheme='dark'); d.route('https://www.kirobill.com/**', serve); d.route(API, api)
    d.goto('https://www.kirobill.com/t/#t=' + TOKEN); d.wait_for_timeout(700)
    col = d.evaluate("(()=>{const s=getComputedStyle(document.getElementById('call-btn'));return [s.color,s.backgroundColor]})()")
    check('dark mode: light text on a dark button', col[0] != col[1] and col[0].startswith('rgb(242'), col)
    br.close()
print(f'{ok} passed, {bad} failed')
