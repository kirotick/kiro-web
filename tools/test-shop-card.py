# Shop card page (kiro-web web/site/shop/) opened from a paid bill's QR. Run with the site served on :8765.
from playwright.sync_api import sync_playwright
from urllib.parse import quote
ok=bad=0
def check(n,c,x=''):
    global ok,bad
    print(('PASS ' if c else 'FAIL ')+n, '' if c else x); ok+=c; bad+=not c
B='http://localhost:8765/shop/'
with sync_playwright() as p:
    br=p.chromium.launch()
    for cs in ['light','dark']:
        pg=br.new_page(viewport={'width':390,'height':844},color_scheme=cs,device_scale_factor=2); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.goto(B+'#n='+quote('Kiro Cafe & Bar')+'&p=%2B919876543210&g='+quote('https://maps.app.goo.gl/AbCdEf123',safe='')+'&c=Hyderabad'); pg.wait_for_timeout(300)
        check(f'[{cs}] shop name shown', pg.locator('#name').inner_text()=='Kiro Cafe & Bar')
        check(f'[{cs}] Call, WhatsApp, Google, Save contact buttons', pg.locator('#call').get_attribute('href')=='tel:+919876543210' and pg.locator('#wa').get_attribute('href')=='https://wa.me/919876543210' and pg.locator('#google').get_attribute('href')=='https://maps.app.goo.gl/AbCdEf123' and pg.locator('#save').is_visible())
        check(f'[{cs}] city shown', pg.locator('#city').inner_text()=='Hyderabad')
        pg.screenshot(path=f'/tmp/shop-{cs}.png')
        check(f'[{cs}] no errors', not errs, errs)
        pg.close()
    pg=br.new_page(viewport={'width':390,'height':844})
    pg.goto(B+'#n='+quote('<img src=x onerror=alert(1)>')+'&p='+quote('12;alert(1)')+'&g='+quote('javascript:alert(1)',safe='')); pg.wait_for_timeout(300)
    check('MUST FAIL: HTML in the name is shown as text, not run', pg.locator('#name img').count()==0)
    check('MUST FAIL: a bad phone gives no Call button', pg.locator('#call').is_hidden())
    check('MUST FAIL: a javascript: link gives no Google button', pg.locator('#google').is_hidden())
    pg.goto(B+'#g='+quote('https://google.com.evil.io/x',safe='')); pg.reload(); pg.wait_for_timeout(300)
    check('MUST FAIL: a look-alike Google site gives no button', pg.locator('#google').is_hidden())
    pg.goto('about:blank'); pg.goto(B); pg.wait_for_timeout(300)
    check('empty link: plain message, no buttons', pg.locator('#empty').is_visible() and pg.locator('.btn:visible').count()==0)
    br.close()
print(ok,'passed,',bad,'failed')
