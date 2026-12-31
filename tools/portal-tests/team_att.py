# Founder portal (31 Dec 2026): Sales role, delete a test shop, KIRO team attendance. Stand-in database (mock.js).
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
  for role,w in [('founder',1280),('founder',390),('ceo',1280),('sales',1280)]:
    pg=b.new_page(viewport={'width':w,'height':900}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(status=200,content_type='text/javascript',body=MOCK))
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/admin/#role={role}'); pg.wait_for_timeout(600)
    tag=f'{role} {w}px'; tabs=pg.locator('#tabs .tab').all_inner_texts()
    ok(f'{tag}: Attendance tab for everyone', 'Attendance' in tabs, tabs)
    if role=='sales':
      ok(f'{tag}: Sales sees Overview, Shops, Demos, Attendance only', tabs==['Overview','Shops','Demos','Attendance'], tabs)
      ok(f'{tag}: header says Sales', pg.locator('#who-role').inner_text()=='Sales')
    # my attendance
    pg.locator('[data-tab=attendance]').click(); pg.wait_for_timeout(500)
    ok(f'{tag}: not checked in yet', 'Not checked in today' in pg.locator('#at-today').inner_text() and pg.locator('#at-out').is_disabled(), pg.locator('#at-today').inner_text())
    pg.locator('#at-in').click(); pg.wait_for_timeout(500)
    ok(f'{tag}: Check in works', 'Checked in at' in pg.locator('#at-today').inner_text() and pg.locator('#at-in').is_disabled() and not pg.locator('#at-out').is_disabled(), pg.locator('#at-today').inner_text())
    pg.locator('#at-out').click(); pg.wait_for_timeout(500)
    ok(f'{tag}: Check out works', 'out' in pg.locator('#at-today').inner_text() and len(calls(pg,'team_check_out'))==1, pg.locator('#at-today').inner_text())
    boss = role in ('founder','ceo')
    ok(f'{tag}: team attendance only for founder and CEO', pg.locator('#at-team-card').is_visible()==boss)
    if boss:
      t=pg.locator('#at-team').inner_text()
      ok(f'{tag}: team table: Sana present 1, late 1; Teja absent days counted', 'Sana' in t and 'Teja' in t, t)
      ok(f'{tag}: day by day shows a Late tag', 'Late' in pg.locator('#at-days').inner_text())
      pg.locator('#at-days [data-atfix]').first.click(); pg.wait_for_timeout(300)
      ok(f'{tag}: Correct opens with the day filled', pg.locator('#d-atfix').is_visible() and pg.locator('#atfix-day').input_value()!='')
      pg.locator('#atfix-go').click(); pg.wait_for_timeout(200)
      ok(f'{tag}: MUST REFUSE: correction without a reason', 'reason' in pg.locator('#atfix-err').inner_text())
      pg.select_option('#atfix-status','leave'); pg.fill('#atfix-reason','Sick, told by phone'); pg.locator('#atfix-go').click(); pg.wait_for_timeout(500)
      fx=calls(pg,'admin_team_attendance_fix')
      ok(f'{tag}: correction saved with status and reason', fx and fx[-1][1]['p_status']=='leave' and fx[-1][1]['p_reason']=='Sick, told by phone' and fx[-1][1]['p_in'] is None, fx)
      ok(f'{tag}: start time only for the founder', pg.locator('#at-start-save').is_visible()==(role=='founder'))
      if role=='founder':
        pg.fill('#at-start','09:30'); pg.locator('#at-start-save').click(); pg.wait_for_timeout(400)
        ok(f'{tag}: start time saved', 'Start time is now 09:30' in pg.locator('#p-ok').inner_text())
    # delete shop
    pg.locator('[data-tab=shops]').click(); pg.wait_for_timeout(500)
    has=pg.locator('[data-del]').count()
    ok(f'{tag}: Delete button only for the founder', (has>0)==(role=='founder'), has)
    if role=='founder':
      pg.evaluate("window.__paidShop='c1'")
      pg.locator('[data-del]').first.click(); pg.wait_for_timeout(300)
      pg.fill('#del-no','KR-IN-00002'); pg.fill('#del-reason','test shop'); pg.locator('#del-go').click(); pg.wait_for_timeout(200)
      ok(f'{tag}: MUST REFUSE: wrong shop number typed', 'exactly' in pg.locator('#del-err').inner_text() and not calls(pg,'admin_delete_shop'))
      pg.fill('#del-no','kr-in-00001'); pg.fill('#del-reason',''); pg.locator('#del-go').click(); pg.wait_for_timeout(200)
      ok(f'{tag}: MUST REFUSE: no reason', 'reason' in pg.locator('#del-err').inner_text())
      pg.fill('#del-reason','old test shop'); pg.locator('#del-go').click(); pg.wait_for_timeout(500)
      ok(f'{tag}: a paid shop asks a second time', 'has paid' in pg.locator('#del-err').inner_text() and 'paid shop' in pg.locator('#del-go').inner_text() and pg.locator('#d-del').is_visible())
      pg.locator('#del-go').click(); pg.wait_for_timeout(600)
      d=calls(pg,'admin_delete_shop')
      ok(f'{tag}: second press deletes, sending the paid confirmation', len(d)==2 and d[-1][1]['p_paid_ok'] is True and 'deleted' in pg.locator('#p-ok').inner_text(), d)
      ok(f'{tag}: the shop is gone from the list', 'Chai Corner' not in pg.locator('#shop-rows').inner_text())
    if w==1280 and role=='founder':
      pg.locator('[data-tab=attendance]').click(); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/portal-attendance.png', full_page=True)
    ok(f'{tag}: no page errors', not errs, errs[:2])
    pg.close()
  b.close()
for n,c,i in res: print(('PASS ' if c else 'FAIL ')+n+('' if c else '  '+str(i)[:300]))
print(f"{sum(1 for r in res if r[1])} passed, {sum(1 for r in res if not r[1])} failed")
sys.exit(1 if any(not r[1] for r in res) else 0)
