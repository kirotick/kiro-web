# Founder portal (31 Dec 2026): Razorpay payments to KIRO on/off. Founder switches it (off needs a reason); the CEO
# sees it but cannot change it; other roles do not see the Payments tab. Stand-in database (mock.js).
import os, http.server, threading, functools, sys
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','web','site')
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT))
srv.RequestHandlerClass.log_message=lambda *a:None
threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'mock.js')).read()
res=[]
def ok(n,c,i=''): res.append((n,bool(c),i))
def calls(pg,name): return pg.evaluate(f"(window.__calls||[]).filter(c=>c[0]==='{name}')")
with sync_playwright() as p:
  b=p.chromium.launch()
  for role,w in [('founder',1280),('founder',390),('ceo',1280),('team',1280)]:
    pg=b.new_page(viewport={'width':w,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(status=200,content_type='text/javascript',body=MOCK))
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/admin/#role={role}'); pg.wait_for_timeout(600)
    tag=f'{role} {w}px'; tabs=pg.locator('#tabs .tab').all_inner_texts()
    if role=='team':
      ok(f'{tag}: no Payments tab, so no switch', 'Payments' not in tabs, tabs)
      ok(f'{tag}: no page errors', not errs, errs); pg.close(); continue
    pg.locator('[data-tab=payments]').click(); pg.wait_for_timeout(500)
    sw=pg.locator('#rzp-sw')
    ok(f'{tag}: the switch shows On to start', sw.get_attribute('aria-checked')=='true' and pg.locator('#rzp-lbl').inner_text()=='On')
    ok(f'{tag}: says shops\' own Razorpay is not changed', "not changed here" in pg.locator('#rzp-note').inner_text())
    ok(f'{tag}: the switch is at least 44 px tall', sw.bounding_box()['height']>=44, sw.bounding_box())
    if role=='ceo':
      ok(f'{tag}: the CEO sees it but cannot change it', sw.is_disabled() and 'founder' in (sw.get_attribute('title') or ''))
      ok(f'{tag}: no page errors', not errs, errs); pg.close(); continue
    ok(f'{tag}: the founder can change it', not sw.is_disabled())
    sw.click(); pg.wait_for_timeout(250)
    ok(f'{tag}: Off asks for a reason first', pg.locator('#d-rzp').is_visible())
    pg.locator('#rzp-go').click(); pg.wait_for_timeout(200)
    ok(f'{tag}: MUST REFUSE: off without a reason', 'reason' in pg.locator('#rzp-err').inner_text() and len(calls(pg,'admin_set_razorpay'))==0)
    pg.locator('#rzp-cancel').click(); pg.wait_for_timeout(200)
    ok(f'{tag}: Cancel keeps it on', sw.get_attribute('aria-checked')=='true' and len(calls(pg,'admin_set_razorpay'))==0)
    sw.click(); pg.wait_for_timeout(200); pg.fill('#rzp-reason','Razorpay account under review'); pg.locator('#rzp-go').click(); pg.wait_for_timeout(500)
    c=calls(pg,'admin_set_razorpay')
    ok(f'{tag}: Turn off sends off with the reason', len(c)==1 and c[0][1]['p_on']==False and c[0][1]['p_reason']=='Razorpay account under review', c)
    ok(f'{tag}: the switch now shows Off, with when and why', sw.get_attribute('aria-checked')=='false' and pg.locator('#rzp-lbl').inner_text()=='Off' and 'under review' in pg.locator('#rzp-state').inner_text(), pg.locator('#rzp-state').inner_text())
    sw.click(); pg.wait_for_timeout(500)
    c=calls(pg,'admin_set_razorpay')
    ok(f'{tag}: turning on needs no reason and works at once', len(c)==2 and c[1][1]['p_on']==True and sw.get_attribute('aria-checked')=='true', c)
    ok(f'{tag}: nothing spills off the side', pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    if w==1280: pg.locator('#rzp-card').screenshot(path='/tmp/rzp-card.png')
    ok(f'{tag}: no page errors', not errs, errs); pg.close()
  b.close()
f=[r for r in res if not r[1]]
for n,c,i in res: print(('PASS ' if c else 'FAIL ')+n+('' if c else '  '+str(i)))
print(f'\n{len(res)-len(f)} passed, {len(f)} failed'); srv.shutdown(); sys.exit(1 if f else 0)
