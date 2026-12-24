# Founder portal → App stores tab (24 Dec 2026): delete-account requests and the reviewer code. Stand-in database (mock.js).
import os, http.server, threading, functools
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','web','site')
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT))
srv.RequestHandlerClass.log_message=lambda *a:None
threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'mock.js')).read()
res=[]
def ok(n,c,i=''): res.append((n,bool(c),i))
with sync_playwright() as p:
  b=p.chromium.launch()
  for role,w in [('founder',1280),('founder',390),('ceo',1280),('cmo',1280)]:
    pg=b.new_page(viewport={'width':w,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(status=200,content_type='text/javascript',body=MOCK))
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/admin/#role={role}'); pg.wait_for_timeout(600)
    tag=f'{role} {w}px'; tabs=pg.locator('#tabs .tab').all_inner_texts()
    if role=='cmo': ok(f'{tag}: no App stores tab', 'App stores' not in tabs, tabs); pg.close(); continue
    ok(f'{tag}: App stores tab', 'App stores' in tabs, tabs)
    pg.locator('[data-tab=stores]').click(); pg.wait_for_timeout(400)
    t=pg.locator('#del-rows').inner_text()
    ok(f'{tag}: open requests listed (app + web)', 'Chai Corner' in t and 'x@y.in' in t and 'Whole shop' in t and 'Web page' in t, t)
    ok(f'{tag}: due within 5 days shown in red', pg.locator('#del-rows td.late').count()==1)
    answers=iter(['owner confirmed on phone'])
    pg.once('dialog', lambda d: d.accept(next(answers)))
    pg.locator('[data-delgo="0"]').click(); pg.wait_for_timeout(400)
    ok(f'{tag}: delete with a reason → done message', 'Deleted shop KR-IN-00001' in pg.locator('#p-ok').inner_text(), pg.locator('#p-ok').inner_text())
    seq=iter(['KR-IN-09999'])
    pg.once('dialog', lambda d: d.accept(next(seq)))
    pg.locator('[data-delgo="0"]').click(); pg.wait_for_timeout(400)
    ok(f'{tag}: MUST REFUSE: web request with an unknown shop number', 'No shop with number' in pg.locator('#p-err').inner_text())
    calls=pg.evaluate("window.__calls.filter(c=>c[0]==='admin_finish_deletion').length")
    ok(f'{tag}: refused one never reached the database', calls==1, calls)
    pg.locator('#rv-make').click(); pg.wait_for_timeout(200)
    ok(f'{tag}: MUST REFUSE: review code without a shop', 'Choose the review shop' in pg.locator('#p-err').inner_text())
    pg.select_option('#rv-shop','c1'); pg.locator('#rv-make').click(); pg.wait_for_timeout(300)
    ok(f'{tag}: review code shown with devices and date', pg.input_value('#rv-code').startswith('KIRO1:KR-IN-00001:') and '25 devices' in pg.locator('#rv-until').inner_text())
    ok(f'{tag}: no sideways scroll', pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    ok(f'{tag}: no page errors', not errs, errs)
    pg.close()
  b.close()
for n,c,i in res: print(('PASS ' if c else 'FAIL ')+n+('' if c else '  '+str(i)[:200]))
print(f"{sum(1 for r in res if r[1])} passed, {sum(1 for r in res if not r[1])} failed")
