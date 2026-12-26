# render.py scene.html out.jpg [w h scale]: renders a three.js scene page headless (swiftshader) and saves a downscaled JPEG
import asyncio, sys, base64, io
from playwright.async_api import async_playwright
from PIL import Image
async def main(src, out, w=1600, h=900, scale=2):
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': w, 'height': h})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        await pg.goto(f'http://127.0.0.1:8833/{src}?w={w}&h={h}&s={scale}')
        await pg.wait_for_function('window.__done === true', timeout=120000)
        data = await pg.evaluate("document.querySelector('canvas').toDataURL('image/png')")
        await b.close()
    im = Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
    im = im.resize((w, h), Image.LANCZOS)
    im.save(out, quality=88, optimize=False, progressive=True)
    print('saved', out, im.size, 'errors:', errs[:5])
a = sys.argv
asyncio.run(main(a[1], a[2], *(int(x) for x in a[3:6])))
