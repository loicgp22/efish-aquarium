import sys
from playwright.sync_api import sync_playwright
src=sys.argv[1]; out=sys.argv[2]; w=int(sys.argv[3]); h=int(sys.argv[4]); scale=float(sys.argv[5]) if len(sys.argv)>5 else 1
svg=open(src).read()
html='<!doctype html><html><head><style>html,body{margin:0;padding:0;background:#fff}</style></head><body>'+svg+'</body></html>'
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':w,'height':h},device_scale_factor=scale)
    pg.set_content(html); pg.wait_for_timeout(400)
    pg.screenshot(path=out,clip={'x':0,'y':0,'width':w,'height':h}); b.close()
print('ok',out)
