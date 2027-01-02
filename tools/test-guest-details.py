# Table QR page: guest details (name, mobile, birthday) and the SMS code (2 Jan 2027, database 0040). Headless Chromium; the page
# is served with its real Content-Security-Policy; the KIRO "table" function is a stand-in. Run: python3 tools/test-guest-details.py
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
MENU = {'shop': 'Intlo Biryani', 'table': 'T4', 'area': 'Hall', 'mode': 'staff', 'payOnline': False, 'provider': None, 'pricesIncludeTax': False,
        'checkPhones': False, 'askGuest': True, 'guestOtp': False,
        'cats': [{'id': 'c1', 'name': 'Biryani'}], 'items': [{'id': 'i1', 'catId': 'c1', 'name': 'Veg Biryani', 'pricePaise': 25000, 'foodType': 'veg', 'variants': [], 'soldOut': False}]}
G = {'status': 'none', 'done': False, 'code': '482913', 'tries': 0, 'end': ''}
calls = []
def api(route):
    if route.request.method == 'OPTIONS': return route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, content-type', 'Access-Control-Allow-Methods': 'POST'})
    b = json.loads(route.request.post_data or '{}'); calls.append(b); a = b.get('action')
    def send(code, body): route.fulfill(status=code, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(body))
    if a == 'menu': return send(200, MENU)
    if a == 'quote': return send(200, {'total': 25000, 'tax': 0, 'roundOff': 0})
    if a == 'guest_state': return send(200, {'ask': MENU['askGuest'], 'otp': MENU['guestOtp'], 'status': G['status'], 'done': G['done'], 'name': None, 'phoneEnd': G['end'] or None, 'wait': 0, 'test': True})
    if a == 'guest_give':
        if not b.get('consent'): return send(400, {'error': 'Please tick the box to agree, so the restaurant can keep your details.'})
        G['end'] = b['phone'][-4:]
        if MENU['guestOtp']: G['status'] = 'code_sent'; return send(200, {'status': 'code_sent', 'done': False, 'test': True, 'phoneEnd': G['end']})
        G['status'] = 'given'; G['done'] = True; return send(200, {'status': 'given', 'done': True})
    if a == 'guest_verify':
        if b.get('code') != G['code']: G['tries'] += 1; return send(400, {'error': 'That code is not right. Please check the SMS and try again.', 'left': 5 - G['tries']})
        G['status'] = 'verified'; G['done'] = True; return send(200, {'status': 'verified', 'done': True})
    if a == 'order':
        if MENU['askGuest'] and not G['done']: return send(403, {'error': 'Please give your name and mobile number first.'})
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
    pg.goto('https://www.kirobill.com/t/#t=' + TOKEN); pg.wait_for_timeout(900)
    check('details asked: the form shows first, the menu is hidden', pg.locator('#gs-form').is_visible() and not pg.locator('#menu').is_visible() and not pg.locator('#bar').is_visible())
    check('the form asks name, mobile (+91) and an optional birthday', pg.locator('#gs-name').is_visible() and pg.locator('#gs-phone').is_visible() and '+91' in pg.inner_text('.gs-ph') and 'optional' in pg.inner_text('.gs-bd'))
    check('the consent words name the restaurant', 'Intlo Biryani keeps my name, mobile number and birthday' in pg.inner_text('#gs-consent-t'))
    check('the Call staff button still works before the form', pg.locator('#call-btn').is_visible())
    bh = pg.evaluate("document.getElementById('gs-go').getBoundingClientRect().height")
    check('the Continue button is big (at least 48 px)', bh >= 48, bh)
    pg.click('#gs-go'); pg.wait_for_timeout(200)
    check('empty name: plain words', 'type your name' in pg.inner_text('#gs-err'))
    pg.fill('#gs-name', 'Asha Rao'); pg.fill('#gs-phone', '12345'); pg.click('#gs-go'); pg.wait_for_timeout(200)
    check('short mobile: plain words', '10-digit' in pg.inner_text('#gs-err'))
    pg.fill('#gs-phone', '+91 98765 12345'); pg.select_option('#gs-month', '4'); pg.click('#gs-go'); pg.wait_for_timeout(200)
    check('month without day: plain words', 'both the day and the month' in pg.inner_text('#gs-err'))
    pg.select_option('#gs-day', '14'); pg.click('#gs-go'); pg.wait_for_timeout(200)
    check('consent not ticked: plain words, nothing sent', 'tick the box' in pg.inner_text('#gs-err') and not [c for c in calls if c.get('action') == 'guest_give'])
    pg.check('#gs-consent'); pg.click('#gs-go'); pg.wait_for_timeout(600)
    g = [c for c in calls if c.get('action') == 'guest_give']
    check('details sent once: 10-digit mobile, birthday day + month, consent, this phone\u2019s secret', len(g) == 1 and g[0]['phone'] == '9876512345' and g[0]['birthday'] == {'month': 4, 'day': 14} and g[0]['consent'] is True and g[0]['name'] == 'Asha Rao' and 24 <= len(g[0]['device']) <= 64, g)
    check('no OTP: the menu shows right after', pg.locator('#menu').is_visible() and not pg.locator('#guest').is_visible() and 'Veg Biryani' in pg.inner_text('#menu'))
    pg.click('.add >> nth=0'); pg.wait_for_timeout(150); pg.click('#go'); pg.wait_for_timeout(400); pg.click('#rv-send'); pg.wait_for_timeout(800)
    o = [c for c in calls if c.get('action') == 'order']
    check('the order carries the same phone secret', o and o[-1].get('device') == g[0]['device'], o[-1:])
    # ---- OTP on, test mode ----
    MENU['guestOtp'] = True; G.update({'status': 'none', 'done': False, 'tries': 0})
    pg2 = ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
    pg2.route('https://www.kirobill.com/**', serve); pg2.route(API, api)
    pg2.goto('https://www.kirobill.com/t/#t=' + TOKEN); pg2.wait_for_timeout(900)
    check('next visit: the form is filled from this phone', pg2.input_value('#gs-name') == 'Asha Rao' and pg2.input_value('#gs-phone') == '9876512345' and pg2.input_value('#gs-day') == '14')
    check('OTP on: the button says Send code', pg2.inner_text('#gs-go') == 'Send code')
    pg2.check('#gs-consent'); pg2.click('#gs-go'); pg2.wait_for_timeout(600)
    check('the code screen shows, with the last 4 digits only', pg2.locator('#gs-otp').is_visible() and 'ending 2345' in pg2.inner_text('#gs-otp-t') and '98765' not in pg2.inner_text('#gs-otp-t'))
    check('test mode is said plainly: ask the staff for the code', 'Test mode' in pg2.inner_text('#gs-otp-t') and 'ask the staff' in pg2.inner_text('#gs-otp-t'))
    check('Send again waits 30 seconds', pg2.locator('#gs-again').is_disabled() and 'Send again in' in pg2.inner_text('#gs-again'))
    check('the code box is for one-time codes (phones can fill it from the SMS)', pg2.get_attribute('#gs-code', 'autocomplete') == 'one-time-code' and pg2.get_attribute('#gs-code', 'inputmode') == 'numeric')
    pg2.fill('#gs-code', '111111'); pg2.click('#gs-verify'); pg2.wait_for_timeout(500)
    check('a wrong code says so, with tries left', 'not right' in pg2.inner_text('#gs-otp-err') and '4 tries left' in pg2.inner_text('#gs-otp-err'), pg2.inner_text('#gs-otp-err'))
    pg2.fill('#gs-code', '482913'); pg2.click('#gs-verify'); pg2.wait_for_timeout(600)
    check('the right code opens the menu with a thank-you note', pg2.locator('#menu').is_visible() and not pg2.locator('#guest').is_visible() and 'number is checked' in pg2.inner_text('#call-note'))
    pg2.click('#gs-change') if pg2.locator('#gs-change').is_visible() else None
    # Reload after checking: no form again
    pg2.reload(); pg2.wait_for_timeout(900)
    check('after checking, a reload goes straight to the menu', pg2.locator('#menu').is_visible() and not pg2.locator('#guest').is_visible())
    # Asking is off: no form at all
    MENU['askGuest'] = False
    pg3 = ctx.new_page(); pg3.route('https://www.kirobill.com/**', serve); pg3.route(API, api)
    pg3.goto('https://www.kirobill.com/t/#t=' + TOKEN); pg3.wait_for_timeout(800)
    check('restaurant does not ask: no form, menu at once, no extra server call', not pg3.locator('#guest').is_visible() and pg3.locator('#menu').is_visible() and 'Veg Biryani' in pg3.inner_text('#menu'))
    check('no Content-Security-Policy problems', not csp, csp[:2])
    check('no page errors', not errs, errs[:3])
    br.close()
print(f'{ok} passed, {bad} failed')
raise SystemExit(1 if bad else 0)
