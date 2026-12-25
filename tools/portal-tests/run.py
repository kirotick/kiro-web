# Portal screens test: headless Chromium, founder/CEO/CMO, computer and phone, light and dark, with a stand-in database (mock.js).
# Run: python3 tools/portal-tests/run.py
import os, sys, json, http.server, threading, functools
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','web','site')
srv=http.server.ThreadingHTTPServer(('127.0.0.1',5198),functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT))
srv.RequestHandlerClass.log_message=lambda *a:None
threading.Thread(target=srv.serve_forever,daemon=True).start()
import os
MOCK=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'mock.js')).read()
res=[]
def ok(name,cond,info=''): res.append((name,bool(cond),info))
with sync_playwright() as p:
  b=p.chromium.launch()
  for role,w,dark in [('founder',1280,False),('founder',390,True),('ceo',1280,False),('cmo',1280,False)]:
    ctx=b.new_context(viewport={'width':w,'height':900},color_scheme='dark' if dark else 'light')
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(status=200,content_type='text/javascript',body=MOCK))
    pg.goto(f'http://127.0.0.1:5198/admin/#role={role}'); pg.wait_for_timeout(600)
    tag=f'{role} {w}px{" dark" if dark else ""}'
    tabs=pg.locator('#tabs .tab').all_inner_texts()
    if role=='cmo':
      ok(f'{tag}: no New shop tab', 'New shop' not in tabs, tabs)
      pg.locator('[data-tab=shops]').click(); pg.wait_for_timeout(200)
      ok(f'{tag}: shop number shown', 'KR-IN-00001' in pg.locator('#shop-rows').inner_text())
      ok(f'{tag}: no People button', pg.locator('[data-people]').count()==0)
      ok(f'{tag}: no page errors', not errs, errs); ctx.close(); continue
    ok(f'{tag}: New shop tab', 'New shop' in tabs, tabs)
    pg.locator('[data-tab=shops]').click(); pg.wait_for_timeout(200)
    ok(f'{tag}: shop number column', 'KR-IN-00001' in pg.locator('#shop-rows').inner_text())
    pg.fill('#shop-q','kr-in-00001'); pg.wait_for_timeout(100)
    ok(f'{tag}: search by shop number finds it', pg.locator('#shop-rows tr').count()==1 and 'Chai Corner' in pg.locator('#shop-rows').inner_text())
    ok(f'{tag}: shops list shows the licence number', 'K7QX-M2PA-9RTD-4WZB' in pg.locator('#shop-rows').inner_text())
    pg.fill('#shop-q','k7qxm2pa'); pg.wait_for_timeout(100)
    ok(f'{tag}: search by licence (no dashes) finds it', pg.locator('#shop-rows tr').count()==1 and 'Chai Corner' in pg.locator('#shop-rows').inner_text())
    pg.fill('#shop-q','9RTD-4WZB'); pg.wait_for_timeout(100)
    ok(f'{tag}: search by part of licence finds it', 'Chai Corner' in pg.locator('#shop-rows').inner_text())
    pg.fill('#shop-q','')
    # people dialog
    pg.locator('[data-people]').first.click(); pg.wait_for_timeout(300)
    t=pg.locator('#pp-rows').inner_text()
    ok(f'{tag}: people list shows linked owner and PIN-only cashier', 'Linked' in t and 'PIN only' in t, t)
    pg.locator('#pp-add').click(); ok(f'{tag}: add person needs a name', 'name' in pg.locator('#pp-err').inner_text().lower())
    pg.fill('#pp-name','Kitchen tablet'); pg.select_option('#pp-role','kitchen'); pg.fill('#pp-mobile','12345'); pg.fill('#pp-reason','kitchen screen'); pg.locator('#pp-add').click()
    ok(f'{tag}: bad mobile refused on screen', 'mobile' in pg.locator('#pp-err').inner_text().lower())
    pg.fill('#pp-mobile','9876500003'); pg.locator('#pp-add').click(); pg.wait_for_timeout(300)
    ok(f'{tag}: person added', 'Kitchen tablet' in pg.locator('#pp-rows').inner_text())
    pg.locator('#pp-rows button[data-qr]').last.click(); pg.wait_for_timeout(500)
    ok(f'{tag}: QR dialog opens with a QR', pg.locator('#qr-box svg path').count()==1 and len(pg.locator('#qr-box svg path').get_attribute('d'))>200)
    ok(f'{tag}: QR shows the shop number', pg.locator('#qr-no').inner_text()=='KR-IN-00001')
    ok(f'{tag}: QR shows the licence number', pg.locator('#qr-lic').inner_text()=='K7QX-M2PA-9RTD-4WZB', pg.locator('#qr-lic').inner_text())
    ok(f'{tag}: licence fits on one line inside the dialog', pg.evaluate("(function(){var b=document.querySelector('#qr-lic').getBoundingClientRect(),d=document.querySelector('#d-qr').getBoundingClientRect();return b.height<30&&b.right<=d.right&&b.left>=d.left})()"))
    ok(f'{tag}: QR countdown shows 15 minutes', pg.locator('#qr-time').inner_text().startswith('Valid for 15:0') or pg.locator('#qr-time').inner_text().startswith('Valid for 14:5'), pg.locator('#qr-time').inner_text())
    if w==1280 and role=='founder': pg.screenshot(path='/tmp/portal-qr.png')
    if w==390: pg.screenshot(path='/tmp/portal-qr-phone.png')
    pg.locator('#qr-close').click(); pg.wait_for_timeout(200)
    ok(f'{tag}: closing wipes the QR', pg.locator('#qr-box svg').count()==0 and pg.locator('#qr-lic').inner_text()=='')
    t=pg.locator('#pp-rows').inner_text(); ok(f'{tag}: list shows QR open', 'QR open' in t, t)
    pg.on('dialog', lambda d: d.accept('tablet lost'))
    pg.locator('#pp-rows button[data-unlink]').first.click(); pg.wait_for_timeout(300)
    ok(f'{tag}: unlink works', 'unlinked' in pg.locator('#pp-ok').inner_text(), pg.locator('#pp-ok').inner_text())
    pg.locator('#pp-close').click()
    # new shop
    pg.locator('[data-tab=newshop]').click(); pg.wait_for_timeout(200)
    pg.locator('#ns-go').click(); ok(f'{tag}: new shop asks for a name', 'shop name' in pg.locator('#ns-err').inner_text())
    pg.fill('#ns-name','Dosa Point'); pg.fill('#ns-owner','Meena'); pg.fill('#ns-mobile','5555555555'); pg.fill('#ns-reason','demo in Pune'); pg.locator('#ns-go').click()
    ok(f'{tag}: new shop refuses a bad mobile', 'mobile' in pg.locator('#ns-err').inner_text())
    pg.fill('#ns-mobile','9123456780'); pg.locator('#ns-go').click(); pg.wait_for_timeout(600)
    ok(f'{tag}: new shop QR shows its own licence number', pg.locator('#qr-lic').inner_text().startswith('N3HB-'), pg.locator('#qr-lic').inner_text())
    ok(f'{tag}: new shop created and the owner QR opens', pg.locator('#d-qr').is_visible() and pg.locator('#qr-no').inner_text().startswith('KR-IN-') and 'Meena' in pg.locator('#qr-who').inner_text())
    if w==1280 and role=='founder': pg.screenshot(path='/tmp/portal-newshop.png')
    call=[c for c in pg.evaluate('window.__calls') if c[0]=='admin_create_shop'][-1]
    ok(f'{tag}: sends trial, India, mobile, reason', call[1]['p']['status']=='trial' and call[1]['p']['country_code']=='IN' and call[1]['p']['owner_mobile']=='9123456780' and call[1]['p_reason']=='demo in Pune', call)
    pg.locator('#qr-close').click()
    ok(f'{tag}: no page errors', not errs, errs)
    ctx.close()
  # team: add with a setup code (founder), refusals, and the first-time setup screen
  for w in (1280,390):
    ctx=b.new_context(viewport={'width':w,'height':900}); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(status=200,content_type='text/javascript',body=MOCK))
    pg.goto('http://127.0.0.1:5198/admin/#role=founder'); pg.wait_for_timeout(500)
    pg.locator('[data-tab=team]').click(); pg.wait_for_timeout(200)
    tag=f'team {w}px'
    ok(f'{tag}: button says Add to team', pg.locator('#tm-save').inner_text()=='Add to team')
    pg.locator('#tm-save').click(); ok(f'{tag}: asks for email', 'email' in pg.locator('#p-err').inner_text().lower())
    pg.fill('#tm-email','owner@shop.in'); pg.fill('#tm-name','Shop Owner'); pg.locator('#tm-save').click(); pg.wait_for_timeout(300)
    ok(f'{tag}: shop email refused in plain words', 'runs a shop' in pg.locator('#p-err').inner_text() and not pg.locator('#tm-out').is_visible(), pg.locator('#p-err').inner_text())
    pg.fill('#tm-email','asha@kirobill.com'); pg.fill('#tm-name','Asha'); pg.select_option('#tm-role','ceo'); pg.locator('#tm-save').click(); pg.wait_for_timeout(400)
    ok(f'{tag}: setup code shown big', pg.locator('#tm-out').is_visible() and pg.locator('#tm-code').inner_text()=='482913' and 'Asha' in pg.locator('#tm-who').inner_text())
    ok(f'{tag}: new person in the team list', 'asha@kirobill.com' in pg.locator('#team-rows').inner_text())
    call=[c for c in pg.evaluate('window.__calls') if c[0]=='fn:team'][-1]
    ok(f'{tag}: sends email, name, role to the team function', call[1]=={'email':'asha@kirobill.com','name':'Asha','role':'ceo'}, call)
    ok(f'{tag}: setup code box fits the screen', pg.evaluate("document.querySelector('#tm-out').getBoundingClientRect().right <= window.innerWidth"))
    if w==390: pg.screenshot(path='/tmp/portal-team-code-phone.png', full_page=True)
    else: pg.screenshot(path='/tmp/portal-team-code.png')
    pg.locator('#tm-done').click(); ok(f'{tag}: Done hides and wipes the code', not pg.locator('#tm-out').is_visible() and pg.locator('#tm-code').inner_text()=='')
    ok(f'{tag}: no page errors', not errs, errs); ctx.close()
  # a CEO never sees Team, and the function would refuse anyway
  ctx=b.new_context(viewport={'width':1280,'height':900}); pg=ctx.new_page()
  pg.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(status=200,content_type='text/javascript',body=MOCK))
  pg.goto('http://127.0.0.1:5198/admin/#role=ceo'); pg.wait_for_timeout(500)
  ok('ceo: no Team tab', 'Team' not in pg.locator('#tabs .tab').all_inner_texts()); ctx.close()
  # first-time setup screen
  for w in (1280,390):
    ctx=b.new_context(viewport={'width':w,'height':900}); pg=ctx.new_page(); errs=[]; dialogs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:(dialogs.append(d.message), d.dismiss()))
    pg.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(status=200,content_type='text/javascript',body=MOCK))
    pg.goto('http://127.0.0.1:5198/admin/#role=ceo&nosession'); pg.wait_for_timeout(500)
    tag=f'setup {w}px'
    ok(f'{tag}: sign-in shows First time button', pg.locator('#first').is_visible())
    pg.fill('#em','asha@kirobill.com'); pg.locator('#first').click(); pg.wait_for_timeout(100)
    ok(f'{tag}: setup screen opens with the email filled in', pg.locator('#s-setup').is_visible() and pg.input_value('#su-em')=='asha@kirobill.com')
    pg.fill('#su-code','12ab'); pg.locator('#su-go').click(); ok(f'{tag}: letters in code refused', 'numbers' in pg.locator('#su-err').inner_text())
    pg.fill('#su-code','482913'); pg.fill('#su-pw','short'); pg.locator('#su-go').click(); ok(f'{tag}: short password refused', '10 characters' in pg.locator('#su-err').inner_text())
    pg.fill('#su-pw','a-long-pass-123'); pg.fill('#su-pw2','different-1234'); pg.locator('#su-go').click(); ok(f'{tag}: different passwords refused', 'not the same' in pg.locator('#su-err').inner_text())
    pg.fill('#su-code','000000'); pg.fill('#su-pw2','a-long-pass-123'); pg.locator('#su-go').click(); pg.wait_for_timeout(300)
    ok(f'{tag}: wrong code refused in plain words', 'wrong, used or expired' in pg.locator('#su-err').inner_text(), pg.locator('#su-err').inner_text())
    ok(f'{tag}: password NOT changed after a wrong code', not [c for c in pg.evaluate('window.__calls') if c[0]=='updateUser'])
    pg.fill('#su-code','482913'); pg.locator('#su-go').click(); pg.wait_for_timeout(500)
    cs=pg.evaluate('window.__calls')
    ok(f'{tag}: right code → recovery verify then password set', any(c[0]=='verifyOtp' and c[1]['type']=='recovery' and c[1]['email']=='asha@kirobill.com' for c in cs) and any(c[0]=='updateUser' and c[1]['len']==15 for c in cs))
    ok(f'{tag}: goes on into the portal (no browser pop-up)', pg.locator('#s-portal').is_visible() and not dialogs, dialogs)
    ok(f'{tag}: password boxes wiped', pg.input_value('#su-pw')=='' and pg.input_value('#su-pw2')=='')
    if w==390: pg.screenshot(path='/tmp/portal-setup-phone.png')
    ok(f'{tag}: no page errors', not errs, errs); ctx.close()
  # expiry
  ctx=b.new_context(viewport={'width':1280,'height':900}); pg=ctx.new_page()
  pg.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(status=200,content_type='text/javascript',body=MOCK))
  pg.add_init_script('window.__qrSeconds=2'); pg.goto('http://127.0.0.1:5198/admin/#role=founder'); pg.wait_for_timeout(500)
  pg.locator('[data-tab=newshop]').click(); pg.wait_for_timeout(200)
  pg.fill('#ns-name','Expiry Test'); pg.fill('#ns-owner','Om'); pg.fill('#ns-mobile','9123456781'); pg.fill('#ns-reason','test'); pg.locator('#ns-go').click(); pg.wait_for_timeout(500)
  pg.wait_for_timeout(3200)
  ok('QR expires on screen after its time', 'expired' in pg.locator('#qr-time').inner_text() and 'expired' in (pg.locator('#qr-box').get_attribute('class') or ''), pg.locator('#qr-time').inner_text())
  b.close()
srv.shutdown()
for n,c,i in res: print(('PASS ' if c else 'FAIL ')+n+('' if c else f'  ({i})'))
print(sum(c for _,c,_ in res),'passed,',sum(not c for _,c,_ in res),'failed')
