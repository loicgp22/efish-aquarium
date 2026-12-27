"""Classic web Virtual Aquarium: open the map picker at several screen sizes, tap an edge pin, and report whether
the panel fits without scrolling (scrollH vs clientH; 1 px over is the HUD corner bracket), whether the continent chips
overflow, and whether the open pin's name label stays inside the map. Saves one screenshot per case.
Serve the repo first:  cd efish-aquarium && python3 -m http.server 8844   (needs: pip install playwright; playwright install chromium)
"""
import sys, json
from playwright.sync_api import sync_playwright
# usage: python3 phone-sizes.py <base url, e.g. http://localhost:8844/> 
url=sys.argv[1].rstrip("/")+"/index.html?nc=1"
cases=[('land568',568,320,'all','mediterranean'),('land667',667,375,'all','arctic'),('land667eu',667,375,'eu','gibraltar'),('land812',812,375,'all','fiji'),('port375',375,667,'all','mediterranean'),('desk',1280,800,'all','hawaii'),('land667oc',667,375,'oc','hawaii')]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    for name,w,h,cont,pin in cases:
        mobile = w<900
        ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if mobile else 1,is_mobile=mobile,has_touch=mobile)
        pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(url, wait_until='domcontentloaded'); pg.wait_for_timeout(2000)
        pg.evaluate("document.getElementById('hAq').click()"); pg.wait_for_timeout(500)
        if cont!='all': pg.evaluate(f"document.querySelector('#contChips button[data-c=\"{cont}\"]').click()"); pg.wait_for_timeout(600)
        ok=pg.evaluate(f"(()=>{{const b=document.querySelector('#mapInner .pin[data-k=\"{pin}\"]'); if(!b) return 'nopin'; b.click(); return b.className}})()"); pg.wait_for_timeout(500)
        info=pg.evaluate("""()=>{const p=document.querySelector('#map .panel'), c=document.getElementById('contChips'); const sp=document.querySelector('#mapInner .pin.sel span'); const W=document.getElementById('mapWrap').getBoundingClientRect(); const S=sp?sp.getBoundingClientRect():null;
          return {scrollH:p.scrollHeight, clientH:p.clientHeight, chipsW:c.scrollWidth, chipsVis:c.clientWidth, tipInside: S? (S.left>=W.left-1 && S.right<=W.right+1 && S.top>=W.top-1 && S.bottom<=W.bottom+1):null}}""")
        pg.screenshot(path=f'{name}.png'); print(name, ok, info, errs[:2]); ctx.close()
    b.close()
