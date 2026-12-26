import asyncio, sys
from playwright.async_api import async_playwright
# render.py in.html out.pdf [scale] [landscape|portrait]
src, out = sys.argv[1], sys.argv[2]
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 0.85
orient = sys.argv[4] if len(sys.argv) > 4 else 'landscape'
W, H = ('11in', '8.5in') if orient == 'landscape' else ('8.5in', '11in')

async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch()
    pg = await b.new_page(viewport={'width': 1240, 'height': 900})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('requestfailed', lambda r: errs.append('FAIL ' + r.url[-80:]))
    await pg.goto('file://' + src, wait_until='load')
    await pg.evaluate('document.fonts.ready')
    await asyncio.sleep(1.0)
    fonts = await pg.evaluate("[...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight)")
    await pg.pdf(path=out, width=W, height=H, print_background=True, scale=scale, margin={'top': '0', 'bottom': '0', 'left': '0', 'right': '0'})
    print('fonts', sorted(set(fonts)), 'errors', errs[:5])
    await b.close()
asyncio.run(main())
