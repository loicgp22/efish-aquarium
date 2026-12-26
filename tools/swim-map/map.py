"""Swimming game level map: Isla de las Palomas, Tarifa.
Data: OpenStreetMap (coastline, island, buildings), EMODnet Bathymetry DTM (depths), Junta de Andalucia dive-site depths.
Run: python3 map.py  -> out/swim-map.svg, out/swim-map.png
"""
import numpy as np, math, base64, io, os
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
from skimage import measure
import shapely
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union
from geo import F, C, land, land_all, island, idx_of
import depth as DP

os.makedirs('out', exist_ok=True)
# ---------------- canvas & projection ----------------
CW, CH = 2600, 1800          # whole canvas
MW = 1950                    # map viewport width (left); side panel on the right
X0, X1 = -780, 800           # metres (east of lon -5.6080)
S = MW / (X1 - X0)           # px per metre
Y1 = 739; Y0 = Y1 - CH / S   # metres (north of lat 36.0030)
def P(x, y): return ((x - X0) * S, (Y1 - y) * S)
def fmt(v): return ('%.1f' % v).rstrip('0').rstrip('.')
def path_d(pts, close=False):
    if len(pts) == 0: return ''
    s = 'M' + ' L'.join('%s,%s' % tuple(fmt(c) for c in P(*p)) for p in pts)
    return s + (' Z' if close else '')
def geom_d(g):
    if g.is_empty: return ''
    if g.geom_type == 'Polygon':
        d = path_d(list(g.exterior.coords), True)
        for r in g.interiors: d += ' ' + path_d(list(r.coords), True)
        return d
    if g.geom_type in ('MultiPolygon', 'GeometryCollection'):
        return ' '.join(geom_d(x) for x in g.geoms if x.geom_type in ('Polygon', 'MultiPolygon'))
    if g.geom_type == 'LineString': return path_d(list(g.coords))
    if g.geom_type == 'MultiLineString': return ' '.join(path_d(list(x.coords)) for x in g.geoms)
    return ''
def smooth_pts(pts, n=12, closed=False):
    """Catmull-Rom through pts."""
    pts = [np.array(p, float) for p in pts]
    if closed: pts = [pts[-1]] + pts + [pts[0], pts[1]]
    else: pts = [pts[0]] + pts + [pts[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for t in np.linspace(0, 1, n, endpoint=False):
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(pts[-2])
    return [tuple(p) for p in out]

# ---------------- depth field ----------------
ANCHORS = [(128, 4, 10), (-3, -259, 15), (-125, -388, 15)]   # Junta de Andalucia dive-site depths
Z, Zs, landm, dist = DP.compute(anchors=ANCHORS, sigma=3.0)
BANDS = [0, 5, 10, 15, 20, 30, 40, 999]
COLS = ['#c4efe8', '#9fe2dc', '#78cdd6', '#5ab5d0', '#4699c6', '#387db5', '#2c63a0']
def hexrgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
# raster at canvas resolution (map part), 2x supersampled for soft band edges
SS = 2
W2, H2 = MW * SS, CH * SS
px = (np.arange(W2) + 0.5) / SS; py = (np.arange(H2) + 0.5) / SS
mx = X0 + px / S; my = Y1 - py / S
gi = (mx - DP.GX0) / DP.ST; gj = (my - DP.GY0) / DP.ST
GI, GJ = np.meshgrid(gi, gj)
Dz = map_coordinates(Zs, [GJ, GI], order=3, mode='nearest')
rgb = np.zeros((H2, W2, 3), np.uint8)
for k in range(len(COLS)):
    m = (Dz >= BANDS[k]) & (Dz < BANDS[k + 1])
    rgb[m] = hexrgb(COLS[k])
# gentle light-to-dark shading inside each band (keeps a painted look)
shade = np.clip(1.0 - (Dz / 60.0) * 0.10, 0.88, 1.0)[..., None]
rgb = (rgb.astype(np.float32) * shade).astype(np.uint8)
img = Image.fromarray(rgb).resize((MW, CH), Image.LANCZOS)
buf = io.BytesIO(); img.save(buf, 'PNG')
WATER_B64 = base64.b64encode(buf.getvalue()).decode()

# contours (vector), from the 5 m grid
contour_paths = {}
for lev in [5, 10, 15, 20, 30, 40]:
    cs = measure.find_contours(Zs, lev)
    ds = []
    for c in cs:
        if len(c) < 12: continue
        pts = [(DP.GX0 + q[1] * DP.ST, DP.GY0 + q[0] * DP.ST) for q in c]
        ls = LineString(pts).simplify(2.0)
        if ls.length < 120: continue
        ds.append(path_d(list(ls.coords)))
    contour_paths[lev] = ds
def contour_label_at(lev, target):
    """point on contour `lev` nearest to target, plus tangent angle (screen)."""
    best = None
    for c in measure.find_contours(Zs, lev):
        pts = np.array([(DP.GX0 + q[1] * DP.ST, DP.GY0 + q[0] * DP.ST) for q in c])
        d = np.hypot(pts[:, 0] - target[0], pts[:, 1] - target[1]); i = int(np.argmin(d))
        if best is None or d[i] < best[0]:
            j0, j1 = max(0, i - 4), min(len(pts) - 1, i + 4)
            a = math.degrees(math.atan2(-(pts[j1, 1] - pts[j0, 1]), pts[j1, 0] - pts[j0, 0]))
            if a > 90: a -= 180
            if a < -90: a += 180
            best = (d[i], tuple(pts[i]), a)
    return best

# ---------------- feature groups ----------------
def feats(code): return [p for c, p in F if c == code]
beaches = [Polygon(p) for p in feats('B') if len(p) > 3]
# Los Lances: land-side strip along the coast (chain 0..8)
ll_line = LineString(C[0:9])
lances = ll_line.buffer(38, single_sided=True).intersection(land)
rocks = [Polygon(p).buffer(0) for p in feats('r') if len(p) > 3]
reef = Polygon(feats('f')[0]).buffer(0)
scrub = [Polygon(p).buffer(0) for p in feats('s') if len(p) > 3]
breakwaters = [Polygon(p).buffer(0) for c, p in F if c == 'b' and len(p) > 3]
piers = feats('p') + [p for c, p in F if c == 'b' and len(p) <= 3]
bld_island = [Polygon(p).buffer(0) for p in feats('h') if len(p) > 3]
bld_town = [Polygon(p).buffer(0) for p in feats('t') if len(p) > 3]
paths = feats('y'); walls = feats('w')
LIGHT = (-142, -204); TIP = (-242, -316)

# ---------------- game layout ----------------
ROUTE = [('S', (125, 540)), ('1', (26, 410)), ('2', (40, 235)), ('3', (196, 150)), ('4', (158, 8)),
         ('5', (-3, -259)), ('6', (-125, -388)), ('7', (-270, -362)), ('8', (-388, -175)), ('9', (-520, 0)),
         ('10', (-432, 186)), ('11', (-192, 412)), ('F', (-100, 470))]
route_pts = smooth_pts([p for _, p in ROUTE], n=14)
# harbour no-swim zone: east of the swim corridor, inside the harbour mouth line
harbour_poly = Polygon([(157, 141), (176, 300), (170, 512), (240, 640), (300, 760), (700, 760), (690, 720),
                        (655, 640), (600, 560), (507, 461), (408, 388)])
harbour_zone = harbour_poly.difference(land_all.buffer(2))
# ferry lane (approximate): out of the harbour mouth, round the island well offshore, towards Tangier (SSW)
ferry_c = smooth_pts([(282, 268), (420, 120), (520, -120), (525, -380), (440, -600), (330, -820)], n=16)
ferry_band = LineString(ferry_c).buffer(55, cap_style=2)
# level edge
play = unary_union([island.buffer(235), LineString([(125, 545), (40, 430), (-20, 320)]).buffer(95),
                    Point(-150, 470).buffer(140)])
play = play.difference(harbour_poly.buffer(18)).difference(ferry_band.buffer(60))
play = play.buffer(30).buffer(-30)
play = play.difference(land_all)
if play.geom_type == 'MultiPolygon': play = max(play.geoms, key=lambda g: g.area)
edge_ring = Polygon(play.exterior).simplify(3)
edge_lines = LineString(list(edge_ring.exterior.coords)).difference(land_all.buffer(9))
edge_parts = [g for g in (edge_lines.geoms if hasattr(edge_lines, 'geoms') else [edge_lines]) if g.length > 25]

# ---------------- SVG ----------------
o = []
A = o.append
A(f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{CW}" height="{CH}" viewBox="0 0 {CW} {CH}">')
A('''<defs>
<style>
 .lbl{font-family:Inter,sans-serif;font-weight:600;fill:#3b2f1e;paint-order:stroke;stroke:#fffaf0;stroke-width:5px;stroke-linejoin:round}
 .lblw{font-family:Inter,sans-serif;font-weight:600;fill:#ffffff;paint-order:stroke;stroke:#1d4f7a;stroke-width:5px;stroke-linejoin:round}
 .sea{font-family:Lora,serif;font-style:italic;fill:#ffffff;fill-opacity:.78;letter-spacing:12px}
 .dep{font-family:Inter,sans-serif;font-weight:600;font-size:17px;fill:#e9fbff;paint-order:stroke;stroke:#2f6f9c;stroke-width:3.5px}
 .ttl{font-family:Lora,serif;font-weight:700;fill:#163a59}
 .tx{font-family:Inter,sans-serif;fill:#2a3d4f}
 .txb{font-family:Inter,sans-serif;font-weight:700;fill:#163a59}
 .num{font-family:Inter,sans-serif;font-weight:800;fill:#fff;text-anchor:middle;dominant-baseline:central}
</style>
<pattern id="hatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
 <rect width="16" height="16" fill="#e8574a" fill-opacity=".10"/><rect width="5" height="16" fill="#e8574a" fill-opacity=".45"/></pattern>
<pattern id="ferryhatch" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
 <rect width="18" height="18" fill="#ffffff" fill-opacity=".10"/><rect width="5" height="18" fill="#ffffff" fill-opacity=".40"/></pattern>
<pattern id="sand" width="12" height="12" patternUnits="userSpaceOnUse">
 <rect width="12" height="12" fill="#f4dea0"/><circle cx="3" cy="3" r="1.1" fill="#d9b96a"/><circle cx="9" cy="8" r="0.9" fill="#d9b96a"/></pattern>
<pattern id="rockp" width="14" height="14" patternUnits="userSpaceOnUse">
 <rect width="14" height="14" fill="#e3cf9f"/><path d="M2 4 l3 -2 l3 2 M8 11 l3 -2 l2 2" stroke="#c9b07a" stroke-width="1.2" fill="none"/></pattern>
<pattern id="reefp" width="12" height="12" patternUnits="userSpaceOnUse">
 <circle cx="3" cy="4" r="2.2" fill="#7f9c86" fill-opacity=".75"/><circle cx="9" cy="9" r="1.8" fill="#6c8a75" fill-opacity=".75"/></pattern>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="shadow" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx="2" dy="3" stdDeviation="1.5" flood-color="#5b4a2b" flood-opacity=".35"/></filter>
<filter id="panelshadow" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx="0" dy="3" stdDeviation="6" flood-color="#0b2236" flood-opacity=".18"/></filter>
<marker id="arr" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#ffffff"/></marker>
<clipPath id="mapclip"><rect x="0" y="0" width="''' + str(MW) + '''" height="''' + str(CH) + '''"/></clipPath>
<!-- icons, drawn in a 40x40 box centred on 0,0 -->
<symbol id="i-coral" viewBox="-20 -20 40 40"><path d="M0 14 V2 M0 6 L-7 -2 V-8 M-7 -2 L-12 -6 M0 2 L7 -5 V-11 M7 -5 L12 -8 M0 6 L5 1" stroke="#e8673c" stroke-width="3.2" stroke-linecap="round" fill="none"/><circle cx="-7" cy="-9" r="2.2" fill="#f28a52"/><circle cx="7" cy="-12" r="2.2" fill="#f28a52"/><circle cx="12" cy="-9" r="2" fill="#f28a52"/><circle cx="-12" cy="-7" r="2" fill="#f28a52"/></symbol>
<symbol id="i-wreck" viewBox="-20 -20 40 40"><path d="M-14 3 L14 3 L9 11 L-10 11 Z" fill="#7a5a3a"/><path d="M-6 3 V-12 M4 3 V-7 M-6 -9 L4 -5" stroke="#7a5a3a" stroke-width="2.6" stroke-linecap="round"/><path d="M-16 14 Q-8 10 0 14 T16 14" stroke="#3d86b8" stroke-width="2" fill="none"/></symbol>
<symbol id="i-fan" viewBox="-20 -20 40 40"><path d="M0 14 V4 M0 4 L-11 -8 M0 4 L-5 -12 M0 4 L3 -13 M0 4 L10 -9 M-6 -2 L5 -5 M-8 -5 L8 -7" stroke="#b5468c" stroke-width="2.4" stroke-linecap="round" fill="none"/></symbol>
<symbol id="i-kelp" viewBox="-20 -20 40 40"><path d="M-6 15 C-12 5 -1 0 -7 -14 M2 15 C-3 4 8 -1 2 -15 M9 15 C5 7 13 2 9 -9" stroke="#8a7a1e" stroke-width="3" stroke-linecap="round" fill="none"/></symbol>
<symbol id="i-eel" viewBox="-20 -20 40 40"><path d="M-14 8 C-8 -4 -2 12 4 0 C7 -6 11 -6 13 -3" stroke="#6b6e2e" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="11.5" cy="-4.5" r="1.2" fill="#fff"/></symbol>
<symbol id="i-fish" viewBox="-20 -20 40 40"><path d="M-12 0 C-6 -9 6 -9 10 0 C6 9 -6 9 -12 0 Z M10 0 L16 -6 L16 6 Z" fill="#3d86b8"/><circle cx="-6" cy="-2" r="1.6" fill="#fff"/></symbol>
<symbol id="i-dolphin" viewBox="-20 -20 40 40"><path d="M-15 6 C-8 -8 8 -10 15 -2 C10 -3 6 -2 4 2 C1 0 -2 2 -1 5 C-6 2 -10 4 -15 6 Z M2 -6 L6 -13 L8 -6 Z" fill="#4d6f8f"/></symbol>
<symbol id="i-ferry" viewBox="-20 -20 40 40"><path d="M-15 4 L15 4 L11 11 L-12 11 Z" fill="#c0392b"/><rect x="-9" y="-6" width="16" height="10" fill="#f5f5f5" stroke="#555" stroke-width="1.2"/><rect x="-4" y="-11" width="6" height="5" fill="#c0392b"/></symbol>
<symbol id="i-breath" viewBox="-20 -20 40 40"><circle cx="-4" cy="6" r="6" fill="none" stroke="#3d86b8" stroke-width="2.6"/><circle cx="6" cy="-4" r="4" fill="none" stroke="#3d86b8" stroke-width="2.4"/><circle cx="-2" cy="-11" r="2.6" fill="none" stroke="#3d86b8" stroke-width="2"/></symbol>
</defs>''')
# ======== MAP ========
A('<g clip-path="url(#mapclip)">')
A(f'<image x="0" y="0" width="{MW}" height="{CH}" xlink:href="data:image/png;base64,{WATER_B64}"/>')
# contours
for lev, ds in contour_paths.items():
    A(f'<path d="{" ".join(ds)}" fill="none" stroke="#ffffff" stroke-opacity="{0.42 if lev in (10,20,30,40) else 0.26}" stroke-width="{1.6 if lev in (10,20,30,40) else 1.1}"/>')
# reef & rocks in water
A(f'<path d="{geom_d(reef)}" fill="#86a894" fill-opacity=".55"/><path d="{geom_d(reef)}" fill="url(#reefp)"/>')
# ferry lane & harbour zone (under land)
A(f'<path d="{geom_d(ferry_band.difference(land_all))}" fill="url(#ferryhatch)" stroke="#ffffff" stroke-opacity=".7" stroke-width="2" stroke-dasharray="10 8"/>')
A(f'<path d="{geom_d(harbour_zone)}" fill="url(#hatch)" stroke="#e8574a" stroke-width="2.5" stroke-dasharray="12 8"/>')
# surf glow along the coast
A(f'<path d="{geom_d(land_all)}" fill="none" stroke="#f2fffd" stroke-width="16" stroke-opacity=".75" filter="url(#soft)"/>')
# land
A(f'<path d="{geom_d(land)}" fill="#f2e7cd" stroke="#b49a68" stroke-width="2"/>')
A(f'<path d="{geom_d(island)}" fill="url(#rockp)" stroke="#a88b55" stroke-width="2.2"/>')
for g in scrub: A(f'<path d="{geom_d(g)}" fill="#b7c78f" fill-opacity=".85"/>')
for g in beaches: A(f'<path d="{geom_d(g)}" fill="url(#sand)" stroke="#d6b866" stroke-width="1"/>')
A(f'<path d="{geom_d(lances)}" fill="url(#sand)"/>')
for g in rocks: A(f'<path d="{geom_d(g)}" fill="#bfae8c" stroke="#8f7c58" stroke-width="1"/>')
for g in breakwaters: A(f'<path d="{geom_d(g)}" fill="#d4cfc4" stroke="#8c877b" stroke-width="1.6"/>')
for p in piers: A(f'<path d="{path_d(p)}" fill="none" stroke="#6e695f" stroke-width="3" stroke-linecap="round"/>')
for p in paths: A(f'<path d="{path_d(p)}" fill="none" stroke="#c7ac74" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1 0"/>')
for p in walls: A(f'<path d="{path_d(p)}" fill="none" stroke="#7d6640" stroke-width="3"/>')
A('<g filter="url(#shadow)">')
for g in bld_town: A(f'<path d="{geom_d(g)}" fill="#fffdf8" stroke="#bdb29a" stroke-width="1.1"/>')
for g in bld_island: A(f'<path d="{geom_d(g)}" fill="#f6eedc" stroke="#a99467" stroke-width="1.2"/>')
A('</g>')
# lighthouse
lx, ly = P(*LIGHT)
A(f'<g transform="translate({fmt(lx)},{fmt(ly)})"><circle r="26" fill="#fff6b8" fill-opacity=".55"/><circle r="9" fill="#ffffff" stroke="#3b2f1e" stroke-width="2.4"/><circle r="3.5" fill="#e0b21c"/></g>')
# level edge (water side only)
for g in edge_parts:
    A(f'<path d="{path_d(list(g.coords))}" fill="none" stroke="#0e3a5c" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/>')
    A(f'<path d="{path_d(list(g.coords))}" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-dasharray="14 10" stroke-linecap="round"/>')
# two seas line
tx, ty = P(*TIP)
A(f'<path d="M{fmt(tx)},{fmt(ty + 22)} L{fmt(tx)},{CH}" stroke="#ffffff" stroke-opacity=".8" stroke-width="2.4" stroke-dasharray="3 9" stroke-linecap="round"/>')
# currents
def arrow(x0, y0, x1, y1, w=6, bend=0):
    a, b = P(x0, y0); c, d = P(x1, y1)
    mx_, my_ = (a + c) / 2, (b + d) / 2 - bend
    A(f'<path d="M{fmt(a)},{fmt(b)} Q{fmt(mx_)},{fmt(my_)} {fmt(c)},{fmt(d)}" fill="none" stroke="#0e3a5c" stroke-opacity=".35" stroke-width="{w+4}" stroke-linecap="round"/>')
    A(f'<path d="M{fmt(a)},{fmt(b)} Q{fmt(mx_)},{fmt(my_)} {fmt(c)},{fmt(d)}" fill="none" stroke="#ffffff" stroke-width="{w}" stroke-linecap="round" marker-end="url(#arr)"/>')
for (x0, y0, x1, y1, w, bd) in [(-690, -556, -560, -549, 5, 0), (-470, -520, -330, -525, 6, 6), (-200, -522, -40, -532, 7, 8),
                                 (80, -560, 230, -566, 6, 0), (-380, -642, -230, -647, 5, 0), (-90, -660, 70, -668, 6, 0),
                                 (160, -690, 300, -695, 5, 0)]:
    arrow(x0, y0, x1, y1, w, bd)
# route
A(f'<path d="{path_d(route_pts)}" fill="none" stroke="#0e3a5c" stroke-opacity=".35" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>')
A(f'<path d="{path_d(route_pts)}" fill="none" stroke="#ff7a45" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="16 10"/>')
# chevrons along the route
L = LineString(route_pts)
for k in range(1, 26):
    d0 = L.length * k / 26
    if any(abs(d0 - L.project(Point(p))) < 30 for _, p in ROUTE): continue
    p0 = L.interpolate(d0); p1 = L.interpolate(min(L.length, d0 + 4))
    (ax_, ay_), (bx_, by_) = P(p0.x, p0.y), P(p1.x, p1.y)
    ang = math.degrees(math.atan2(by_ - ay_, bx_ - ax_))
    A(f'<path d="M-7,-8 L5,0 L-7,8" transform="translate({fmt(ax_)},{fmt(ay_)}) rotate({fmt(ang)})" fill="none" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>')
# checkpoints
for name, (x, y) in ROUTE:
    cx, cy = P(x, y)
    big = name in ('S', 'F')
    r = 21 if big else 17
    A(f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{r+9}" fill="none" stroke="#ffffff" stroke-width="5"/>')
    A(f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{r+9}" fill="none" stroke="#ff7a45" stroke-width="2"/>')
    A(f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{r}" fill="{"#163a59" if big else "#ff7a45"}" stroke="#ffffff" stroke-width="2.5"/>')
    A(f'<text class="num" x="{fmt(cx)}" y="{fmt(cy + 1)}" font-size="{20 if big else (17 if len(name) > 1 else 19)}">{name}</text>')

def badge(icon, x, y, r=24):
    cx, cy = P(x, y)
    A(f'<g transform="translate({fmt(cx)},{fmt(cy)})"><circle r="{r}" fill="#ffffff" stroke="#163a59" stroke-opacity=".35" stroke-width="2"/><use href="#{icon}" xlink:href="#{icon}" x="{-r*0.8}" y="{-r*0.8}" width="{r*1.6}" height="{r*1.6}"/></g>')
def label(txt, x, y, cls='lbl', size=22, anchor='start', rot=0, dy=0):
    cx, cy = P(x, y)
    t = f' transform="rotate({fmt(rot)},{fmt(cx)},{fmt(cy)})"' if rot else ''
    A(f'<text class="{cls}" x="{fmt(cx)}" y="{fmt(cy + dy)}" font-size="{size}" text-anchor="{anchor}"{t}>{txt}</text>')
def label_lines(lines, x, y, cls='lbl', size=21, anchor='start', lh=1.22):
    cx, cy = P(x, y)
    for k, (t, extra) in enumerate(lines):
        A(f'<text class="{cls}" x="{fmt(cx)}" y="{fmt(cy + k * size * lh)}" font-size="{size}" text-anchor="{anchor}" {extra}>{t}</text>')

# things to find (badges)
badge('i-coral', 236, -18); badge('i-wreck', 70, -278); badge('i-fan', -60, -440)
badge('i-kelp', -600, 40); badge('i-eel', -455, -215); badge('i-fish', -640, -462)
badge('i-dolphin', 700, -418); badge('i-breath', 92, -228, 18)
# route labels on the map
label_lines([('Playa Chica', ''), ('start', 'font-weight="500"')], 168, 556, size=20)
label_lines([('Las Piscinas · 10 m', ''), ('orange coral walls', 'font-weight="500"')], 270, 12, cls='lblw', size=20)
label_lines([('El San Andrés wreck · 15 m', ''), ('sank in the late 1800s', 'font-weight="500"')], 106, -262, cls='lblw', size=20)
label_lines([('Marroquí Este · 15 m', ''), ('gorgonians in the current', 'font-weight="500"')], -20, -434, cls='lblw', size=20)
label_lines([('Punta de Tarifa', ''), ('the two seas meet', 'font-weight="500"')], -300, -402, cls='lblw', size=20, anchor='end')
label_lines([('Atlantic wall &amp;', ''), ('rock corridors · 0–12 m', 'font-weight="500"')], -505, -258, cls='lblw', size=20, anchor='end')
label_lines([('Kelp on the', ''), ('deep sand', 'font-weight="500"')], -640, 70, cls='lblw', size=20, anchor='end')
label_lines([('Los Lances reef', ''), ('very shallow', 'font-weight="500"')], -230, 360, cls='lblw', size=20, anchor='end')
label_lines([('Playa de Los Lances', ''), ('finish', 'font-weight="500"')], -150, 525, cls='lbl', size=20, anchor='end')
label_lines([('Harbour mouth', ''), ('wait for the ferry', 'font-weight="500"')], 236, 182, cls='lblw', size=20)
label_lines([('Sunfish &amp; rays', ''), ('open water', 'font-weight="500"')], -612, -466, cls='lblw', size=19)
label_lines([('Dolphins &amp; tuna', ''), ('rare, out past the edge', 'font-weight="500"')], 700, -460, cls='lblw', size=19, anchor='middle')
# land labels
label_lines([('ISLA DE LAS PALOMAS', 'letter-spacing="2"'), ('(Isla de Tarifa) · closed, no landing', 'font-weight="500" font-size="18"')], -150, -95, size=24, anchor='middle')
label_lines([('Faro de Tarifa', ''), ('lighthouse, 33 m', 'font-weight="500"')], -118, -196, size=19)
label('Batería de Poniente', -350, -40, size=16)
label('Batería de Levante', 0, -70, size=16, anchor='middle')
label('Batería de Guzmán el Bueno', -330, 120, size=16)
cxa = math.degrees(math.atan2(-(514 - 332), 52 + 57))
label('Causeway, 1808', -16, 395, size=18, anchor='middle', rot=cxa)
label('PUERTO DE TARIFA', 400, 520, size=20, anchor='middle')
label('harbour: no swimming', 400, 492, size=17, anchor='middle')
label('Ferry lane to Tangier (approx.)', 548, -40, cls='lblw', size=18, rot=72)
label('TARIFA', 280, 700, size=26, anchor='middle')
# sea names
label('OCÉANO ATLÁNTICO', -738, -300, cls='sea', size=46, anchor='middle', rot=-90)
label('MAR MEDITERRÁNEO', 690, 260, cls='sea', size=46, anchor='middle', rot=-90)
label('Strait current', -305, -584, cls='lblw', size=19, anchor='middle')
label('surface water flows east; the tide can turn it', -305, -606, cls='lblw', size=15, anchor='middle')
mx_, my_ = P(-242, -700)
A(f'<text class="lblw" x="{fmt(mx_ - 14)}" y="{fmt(my_)}" font-size="17" text-anchor="end">← Atlantic</text><text class="lblw" x="{fmt(mx_ + 14)}" y="{fmt(my_)}" font-size="17">Mediterranean →</text>')
mx_, my_ = P(60, -706)
A(f'<text class="lblw" x="{fmt(mx_)}" y="{fmt(my_)}" font-size="18" text-anchor="middle">↓ Morocco, about 14 km</text>')
# depth labels on contours
for lev, tgt in [(5, (-560, -40)), (10, (-650, 160)), (20, (-700, -140)), (30, (-640, -560)), (40, (420, -640)), (20, (300, 40)), (30, (430, -230)), (10, (70, 330))]:
    b = contour_label_at(lev, tgt)
    if b and b[0] < 160:
        cx, cy = P(*b[1])
        A(f'<text class="dep" x="{fmt(cx)}" y="{fmt(cy)}" text-anchor="middle" dominant-baseline="central" transform="rotate({fmt(b[2])},{fmt(cx)},{fmt(cy)})">{lev} m</text>')
# north arrow + scale bar
A('<g transform="translate(70,90)"><circle r="40" fill="#ffffff" fill-opacity=".88" stroke="#163a59" stroke-opacity=".4" stroke-width="2"/><path d="M0,-30 L12,8 L0,2 L-12,8 Z" fill="#163a59"/><text class="txb" x="0" y="27" font-size="18" text-anchor="middle">N</text></g>')
sx, sy = 40, CH - 52
seg = 100 * S
A(f'<g><rect x="{sx-14}" y="{sy-34}" width="{2*seg+92}" height="66" rx="10" fill="#ffffff" fill-opacity=".86"/>')
A(f'<rect x="{sx}" y="{sy}" width="{fmt(seg)}" height="10" fill="#163a59"/><rect x="{fmt(sx+seg)}" y="{sy}" width="{fmt(seg)}" height="10" fill="#ffffff" stroke="#163a59" stroke-width="2"/>')
A(f'<text class="tx" x="{sx}" y="{sy-10}" font-size="16" text-anchor="middle">0</text><text class="tx" x="{fmt(sx+seg)}" y="{sy-10}" font-size="16" text-anchor="middle">100</text><text class="tx" x="{fmt(sx+2*seg)}" y="{sy-10}" font-size="16" text-anchor="middle">200 m</text></g>')
A('</g>')  # end map clip
# ======== SIDE PANEL ========
PX = MW
A(f'<rect x="{PX}" y="0" width="{CW-PX}" height="{CH}" fill="#f8f2e4"/><rect x="{PX}" y="0" width="5" height="{CH}" fill="#163a59" fill-opacity=".85"/>')
x = PX + 46; y = 74
A(f'<text class="txb" x="{x}" y="{y}" font-size="19" letter-spacing="3" fill="#e8673c" style="fill:#e8673c">SWIMMING GAME · LEVEL MAP</text>'); y += 62
A(f'<text class="ttl" x="{x}" y="{y}" font-size="50">Isla de las Palomas</text>'); y += 40
A(f'<text class="tx" x="{x}" y="{y}" font-size="22">Tarifa, Spain · the southern tip of Europe</text>'); y += 36
for t in ['Start on the Mediterranean side, swim round the', 'island under the lighthouse and finish on the', 'Atlantic side. Follow the target rings.']:
    A(f'<text class="tx" x="{x}" y="{y}" font-size="19" fill-opacity=".9">{t}</text>'); y += 26
y += 22
# route list
A(f'<text class="txb" x="{x}" y="{y}" font-size="20">The route</text>'); y += 14
stops = [('S', 'Playa Chica', 'sheltered start, Mediterranean side'), ('1', 'Causeway wall', 'learn the follow-the-ring camera'),
         ('2', 'North shore', 'first rocks and fish'), ('3', 'Harbour mouth', 'wait for the ferry, hug the rocks'),
         ('4', 'Las Piscinas · 10 m', 'orange coral walls'), ('5', 'El San Andrés wreck · 15 m', 'deep dive, needs more breath'),
         ('6', 'Marroquí Este · 15 m', 'gorgonians below the lighthouse'), ('7', 'Punta de Tarifa', 'strongest current, two seas meet'),
         ('8', 'Atlantic wall', 'rock corridors, morays and octopus'), ('9', 'Kelp sand · 13 m', 'Laminaria kelp on deep sand'),
         ('10', 'Guzmán el Bueno shore', 'shallow rocks under the battery'), ('11', 'Los Lances reef', 'swim over the rocks'),
         ('F', 'Playa de Los Lances', 'finish, Atlantic side')]
for n, a, b in stops:
    y += 38
    big = n in ('S', 'F')
    A(f'<circle cx="{x+16}" cy="{y-7}" r="15" fill="{"#163a59" if big else "#ff7a45"}"/><text class="num" x="{x+16}" y="{y-6}" font-size="{14 if len(n)>1 else 16}">{n}</text>')
    A(f'<text class="tx" x="{x+44}" y="{y}" font-size="18"><tspan font-weight="700" fill="#163a59">{a}</tspan><tspan fill-opacity=".8">  {b}</tspan></text>')
y += 48
# depth legend
A(f'<text class="txb" x="{x}" y="{y}" font-size="20">Depth (approximate)</text>'); y += 16
bw_ = 70
for k, col in enumerate(COLS):
    A(f'<rect x="{x + k*bw_}" y="{y}" width="{bw_}" height="26" fill="{col}"/>')
    lab = f'{BANDS[k]}–{BANDS[k+1]}' if BANDS[k+1] < 999 else f'{BANDS[k]}+'
    A(f'<text class="tx" x="{x + k*bw_ + bw_/2}" y="{y+50}" font-size="15" text-anchor="middle">{lab}</text>')
A(f'<text class="tx" x="{x + 7*bw_ + 8}" y="{y+19}" font-size="15">m</text>')
y += 82
A(f'<text class="tx" x="{x}" y="{y}" font-size="17" fill-opacity=".9">Deeper bands open up as the swimmer’s breath-hold grows.</text>'); y += 44
# symbol legend
def leg_row(svg, text):
    global y
    A(f'<g transform="translate({x+28},{y-7})">{svg}</g><text class="tx" x="{x+66}" y="{y}" font-size="18">{text}</text>'); y += 40
leg_row('<path d="M-24,0 L24,0" stroke="#ff7a45" stroke-width="6" stroke-dasharray="12 8"/>', 'Route through the target rings')
leg_row('<path d="M-24,0 L24,0" stroke="#0e3a5c" stroke-opacity=".5" stroke-width="7"/><path d="M-24,0 L24,0" stroke="#fff" stroke-width="3.2" stroke-dasharray="12 8"/>', 'Edge of the level')
leg_row('<rect x="-24" y="-12" width="48" height="24" fill="url(#hatch)" stroke="#e8574a" stroke-width="2"/>', 'Harbour: no swimming')
leg_row('<rect x="-24" y="-12" width="48" height="24" fill="#3a7fb5"/><rect x="-24" y="-12" width="48" height="24" fill="url(#ferryhatch)" stroke="#fff" stroke-width="1.5" stroke-dasharray="6 5"/>', 'Ferry lane: stay out')
leg_row('<rect x="-24" y="-12" width="48" height="24" fill="#3a7fb5"/><path d="M-18,0 L12,0" stroke="#fff" stroke-width="5" stroke-linecap="round" marker-end="url(#arr)"/>', 'Strait current')
y += 6
A(f'<text class="txb" x="{x}" y="{y}" font-size="20">Things to find</text>'); y += 34
items = [('i-coral', 'Orange coral'), ('i-wreck', 'Shipwreck'), ('i-fan', 'Gorgonians'), ('i-kelp', 'Kelp'),
         ('i-eel', 'Morays, octopus'), ('i-fish', 'Sunfish, rays, bream'), ('i-dolphin', 'Dolphins, tuna (rare)'), ('i-breath', 'Deep dive spot')]
for k, (ic, t) in enumerate(items):
    cx_ = x + 22 + (k % 2) * 290; cy_ = y + (k // 2) * 48
    A(f'<g transform="translate({cx_},{cy_ - 6})"><circle r="19" fill="#fff" stroke="#163a59" stroke-opacity=".35" stroke-width="2"/><use href="#{ic}" xlink:href="#{ic}" x="-15" y="-15" width="30" height="30"/></g><text class="tx" x="{cx_+30}" y="{cy_}" font-size="17">{t}</text>')
y += 4 * 48 + 8
for t in ['In real life ferries use the harbour mouth and the current', 'can be strong: swim only where allowed, with a guide.']:
    A(f'<text class="tx" x="{x}" y="{y}" font-size="15" fill-opacity=".85">{t}</text>'); y += 21
# wind of the day box (Tarifa's two main winds change which side is rough)
y += 12
A(f'<rect x="{x}" y="{y}" width="{CW-PX-92}" height="186" rx="14" fill="#ffffff" stroke="#163a59" stroke-opacity=".18" stroke-width="2"/>')
yy = y + 40
A(f'<text class="txb" x="{x+22}" y="{yy}" font-size="19">Wind of the day</text>')
A(f'<text class="tx" x="{x+200}" y="{yy}" font-size="16" fill-opacity=".8">changes which side is rough</text>')
rows = [('Levante', 'from the east', 'choppy on the Mediterranean side;', 'the Atlantic side is calm'),
        ('Poniente', 'from the west', 'swell on the Atlantic side;', 'the Mediterranean side is calm')]
yy += 18
for name, frm, l1, l2 in rows:
    yy += 30
    A(f'<text class="tx" x="{x+22}" y="{yy}" font-size="17"><tspan font-weight="700" fill="#e8673c">{name}</tspan><tspan fill-opacity=".75"> {frm}:</tspan> {l1}</text>')
    yy += 24
    A(f'<text class="tx" x="{x+22}" y="{yy}" font-size="17">{l2}.</text>')
    yy += 8
y = CH - 56
for t in ['Coastline, island and buildings © OpenStreetMap contributors (ODbL).', 'Depths: EMODnet Bathymetry DTM (~100 m grid), smoothed, with dive-site', 'depths from the Junta de Andalucía. Approximate, not for navigation.']:
    A(f'<text class="tx" x="{x}" y="{y}" font-size="13.5" fill-opacity=".75">{t}</text>'); y += 18
A('</svg>')
svg = '\n'.join(o)
open('out/swim-map.svg', 'w').write(svg)
print('svg bytes', len(svg), 'S', round(S, 4), 'Y0', round(Y0, 1), 'panel end y', y)
# depths at the stops (for the doc)
for name, (xx, yy) in ROUTE:
    print(name, (xx, yy), 'depth %.1f m' % DP.at(Zs, xx, yy))
