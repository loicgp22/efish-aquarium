# Builds the cover page for the combined blueprint PDF (tray + biltong box), in the same blue blueprint style.
import json
css = open('/home/claude/blueprints/build/blueprint.css').read()
svgs = json.load(open('/home/claude/blueprints/build/cover-svgs.json'))

html = f'''<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Bricole &amp; Tradition workshop blueprints</title>
<link rel="stylesheet" href="fonts.css">
<style>{css}
html,body{{margin:0}}
.cover-grid{{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:20px}}
.cover-grid figure .sc{{display:flex;align-items:center;justify-content:center;min-height:500px;padding:18px}}
.cover-grid figure svg{{max-height:500px;width:100%}}
.cover-grid figcaption b{{font-family:var(--hand);font-weight:400;font-size:22px;color:var(--line)}}
.inside{{font-family:var(--mono);font-size:13px}}
.foot{{margin-top:16px;display:flex;justify-content:space-between;color:var(--soft);font-family:var(--mono);font-size:12px;letter-spacing:.06em;text-transform:uppercase}}
</style></head><body>
<div class="wrap">
<header class="tb">
  <div>
    <p class="brand">Bricole &amp; Tradition · workshop blueprints</p>
    <h1>Two builds from the workshop</h1>
    <p>Each plan has 3D and exploded views, drawings to scale, a cut list and the build step by step.
    All sizes are in inches. Read each plan through once before you cut anything.</p>
  </div>
  <div class="spec">
    <span>Plan 1</span><span>Pine Soap Tray · pages 2–5</span>
    <span>Plan 2</span><span>Biltong Drying Box · pages 6–20</span>
    <span>Tools</span><span>table saw, drill, hand tools</span>
    <span>Units</span><span>inches</span>
  </div>
</header>

<div class="cover-grid">
  <figure><div class="sc">{svgs['tray']}</div>
    <figcaption><span><b>Pine Soap Tray</b> · cut on the table saw from 9/16 pine, 14 or 16 trays a batch</span><span>page 2</span></figcaption></figure>
  <figure><div class="sc">{svgs['bil']}</div>
    <figcaption><span><b>Biltong Drying Box</b> · fan-only cabinet from ripped 2×4s with a sliding glass front</span><span>page 6</span></figcaption></figure>
</div>
<div class="foot"><span>Bricole &amp; Tradition · handmade soap and woodwork</span><span>Etsy: BricoleEtTradition · Instagram @bricoletradition</span></div>
</div>
<link rel="stylesheet" href="print.css">
<style>.wrap{{padding-top:.42in!important}}</style>
</body></html>'''
open('/home/claude/blueprints/build/cover.html', 'w').write(html)
print('ok', len(html))
