"""
Low-poly fish generator for Blender 4.x (run: blender -b -P fishgen.py -- <outdir>)

Each species is built from an identification spec: body profile (side and top outline),
fin count / position / shape, eye position, gill opening (one gill cover for bony fish,
five slits for sharks), barbels, finlets and keels, and a color pattern painted per face.
All species share one palette texture (FishPalette.png), so they need just one material.
Models are real size in meters, nose pointing along Blender -Y (glTF/Unity +Z).
"""
import bpy, bmesh, math, random, json, os, sys
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/fish_out"
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- palette
PAL_SIZE = 64
palette = {}          # hex -> index
def pal_uv(hexcol):
    if hexcol not in palette:
        palette[hexcol] = len(palette)
    i = palette[hexcol]
    px, py = i % PAL_SIZE, i // PAL_SIZE
    return ((px + 0.5) / PAL_SIZE, (py + 0.5) / PAL_SIZE)

import colorsys
TOON = True
PLUMP = 1.0           # keep real proportions (cartoon look comes from outlines, shading and eyes)
INK = "#16181C"

def _hsv(h):
    r, g, b = hex2rgb(h); return colorsys.rgb_to_hsv(r, g, b)
def _hex(h_, s_, v_):
    r, g, b = colorsys.hsv_to_rgb(h_ % 1.0, max(0, min(1, s_)), max(0, min(1, v_)))
    return "#%02X%02X%02X" % (round(r * 255), round(g * 255), round(b * 255))
def toon_base(h):
    if h == INK: return h
    hh, ss, vv = _hsv(h); return _hex(hh, ss * 1.25 if ss > 0.08 else ss, vv * 1.06 + 0.02)
def toon_shadow(h):
    hh, ss, vv = _hsv(h); return _hex(hh + 0.02, ss * 1.1 + 0.05, vv * 0.72)
def toon_light(h):
    hh, ss, vv = _hsv(h); return _hex(hh, ss * 0.85, vv * 1.12 + 0.05)

def hex2rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]

# ---------------------------------------------------------------- organic pattern helpers
# Patterns are functions of position (t along the body, th around it), so they can be painted into the
# skin texture at full resolution instead of one colour per body panel.
AROUND_ASPECT = 0.75          # distance around the body, in body lengths, for a typical fish

def _hash(a, b, seed):
    h = (a * 374761393 + b * 668265263 + seed * 982451653) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFFFF) / 0xFFFFFFFF

def _cells(t, th, size):
    y = (th % (2 * math.pi)) / (2 * math.pi) * AROUND_ASPECT
    return t / size, y / size

def pat_spots(t, th, size, density, seed, rmin=0.32, rmax=0.5, jitter=0.7):
    """Round spots scattered on a jittered grid. size = spacing in body lengths."""
    gx, gy = _cells(t, th, size)
    ix, iy = math.floor(gx), math.floor(gy)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            cx, cy = ix + dx, iy + dy
            if _hash(cx, cy, seed) > density: continue
            px = cx + 0.5 + (_hash(cx, cy, seed + 1) - 0.5) * jitter
            py = cy + 0.5 + (_hash(cx, cy, seed + 2) - 0.5) * jitter
            r = rmin + (rmax - rmin) * _hash(cx, cy, seed + 3)
            if (gx - px) ** 2 + (gy - py) ** 2 < r * r: return True
    return False

def pat_net(t, th, size, line, seed):
    """Reticulated net: returns True on the lines between irregular patches."""
    gx, gy = _cells(t, th, size)
    ix, iy = math.floor(gx), math.floor(gy)
    d = []
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            cx, cy = ix + dx, iy + dy
            px = cx + 0.5 + (_hash(cx, cy, seed + 1) - 0.5) * 0.8
            py = cy + 0.5 + (_hash(cx, cy, seed + 2) - 0.5) * 0.8
            d.append(math.hypot(gx - px, gy - py))
    d.sort()
    return d[1] - d[0] < line

def pat_bars(t, v, count, duty, seed=0, wave=0.25):
    """Vertical bars that wave and narrow toward the back and belly."""
    ph = t * count + wave * math.sin(v * 9.0 + seed) + 0.12 * math.sin(v * 23.0 + seed * 2)
    taper = 0.65 + 0.35 * math.sin(math.pi * min(1, max(0, v)))
    return (ph % 1.0) < duty * taper

def pat_dotrow(t, v, vc, count, r, t0=0.0, t1=1.0):
    """A row of round dots along the body at height vc."""
    if not (t0 <= t <= t1): return False
    tc = (math.floor(t * count) + 0.5) / count
    return ((t - tc) * count) ** 2 + ((v - vc) / (r * 2)) ** 2 < 0.16

def wob(t, a=1.0):
    """Small organic wobble for pattern edges."""
    return a * (0.012 * math.sin(t * 29.0) + 0.006 * math.sin(t * 71.0 + 1.3))

# ---------------------------------------------------------------- helpers
def _pchip(xs, ys, x):
    """Monotone cubic interpolation (smooth, no overshoot) through (xs, ys)."""
    n = len(xs)
    if x <= xs[0]: return ys[0]
    if x >= xs[-1]: return ys[-1]
    h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    d = [(ys[i + 1] - ys[i]) / h[i] if h[i] else 0.0 for i in range(n - 1)]
    m = [0.0] * n
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, n - 1):
        if d[i - 1] * d[i] <= 0: m[i] = 0.0
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    i = max(j for j in range(n - 1) if xs[j] <= x)
    t = (x - xs[i]) / h[i]
    h00, h10, h01, h11 = 2*t**3 - 3*t**2 + 1, t**3 - 2*t**2 + t, -2*t**3 + 3*t**2, t**3 - t**2
    return h00 * ys[i] + h10 * h[i] * m[i] + h01 * ys[i + 1] + h11 * h[i] * m[i + 1]

def lerp_profile(stations, t):
    """stations: list of (t, top, bot, w). Smooth monotone interpolation of each column."""
    xs = [s_[0] for s_ in stations]
    return [_pchip(xs, [s_[c] for s_ in stations], t) for c in (1, 2, 3)]

class Builder:
    """Collects geometry for one species into a single bmesh with palette UVs."""
    def __init__(self, L):
        self.L = L
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UVMap")
        self.colors = {}
        self.final = {}        # face -> final colour (after shading)
        self.body = {}         # body face -> [(ring i, around k), ...] per corner, for the skin texture
        self.fins = []         # fin outlines (2D, L units) painted into the skin texture
        self.finvert = {}      # fin vertex -> (fin id, a, c) position in its outline

    def recolor(self, f, color):
        self.final[f] = color
        u = pal_uv(color)
        for loop in f.loops: loop[self.uv].uv = u

    def cel_shade(self):
        """Bake 3-tone cartoon shading: belly-facing faces darker, back-facing-up faces lighter."""
        self.bm.normal_update()
        for f, col in self.colors.items():
            if not f.is_valid or col in (INK, "#FFFFFF", "#F7F5EE"): continue
            nz = f.normal.z
            if nz < -0.35: self.recolor(f, toon_shadow(col))
            elif nz > 0.72: self.recolor(f, toon_light(col))

    def outline(self, width):
        """Inverted-hull ink outline: a slightly bigger copy with flipped faces (works with normal back-face culling)."""
        self.bm.normal_update()
        geom = self.bm.verts[:] + self.bm.edges[:] + self.bm.faces[:]
        dup = bmesh.ops.duplicate(self.bm, geom=geom)
        new_verts = [e for e in dup["geom"] if isinstance(e, bmesh.types.BMVert)]
        new_faces = [e for e in dup["geom"] if isinstance(e, bmesh.types.BMFace)]
        for v in new_verts:
            v.co += v.normal * width
        bmesh.ops.reverse_faces(self.bm, faces=new_faces)
        for f in new_faces: self.recolor(f, INK)

    def face(self, verts, color, shade=True):
        if TOON: color = toon_base(color)
        f = self.bm.faces.new(verts)
        self.final[f] = color
        if shade: self.colors[f] = color
        u = pal_uv(color)
        for loop in f.loops:
            loop[self.uv].uv = u
        return f

    def P(self, t, z, x=0.0):
        """Body coordinates (t along body 0 nose..1 tail, z up, x side) in L units -> world."""
        return Vector((x * self.L, (t - 0.5) * self.L, z * self.L))

# ---------------------------------------------------------------- per-fish skin texture
# Layout (image pixels, top-left origin): the body skin is unwrapped into the top SKIN_BH rows
# (x = nose..tail, y = around the body starting at the back), and every other colour (fins, eyes,
# outline) sits in 16x16 blocks in the bottom strip. paint_scales.py paints it, scale pattern included.
SKIN_W, SKIN_H, SKIN_BH, BLOCK = 1024, 1024, 432, 16
FIN_Y0, FIN_Y1 = 444, 956     # fin atlas rows; colour blocks for everything else are in the last 64 rows

def skin_layout(b, spec):
    W, H = SKIN_W, SKIN_H
    if not hasattr(b, "ts"):
        b.ts, b.around, b.circ, b.color_fn = [0.0, 1.0], 1, [0.0, 0.0], None
    def uv(px, py): return (px / W, 1.0 - py / H)
    body = []
    for f, corners in b.body.items():
        if not f.is_valid: continue
        for loop, (i, k) in zip(f.loops, corners):
            loop[b.uv].uv = uv(b.ts[i] * W, k / b.around * SKIN_BH)
        body.append([corners[0][0], int(corners[0][1]) if len(corners) == 4 else int(corners[0][1] - 0.5), b.final[f]])
    # fin atlas: every fin outline at one shared scale (shelf packing; the biggest scale that fits)
    boxes = []
    for fid, fn in enumerate(b.fins):
        xs = [p[0] for p in fn["pts"]]; ys = [p[1] for p in fn["pts"]]
        boxes.append((fid, min(xs), max(xs), min(ys), max(ys)))
    order = sorted(boxes, key=lambda bx: -(bx[4] - bx[3]))
    pad = 8
    def pack(sc):
        x = y = rowh = 0; place = {}
        for fid, x0, x1, y0, y1 in order:
            w, h = (x1 - x0) * sc + 2 * pad, (y1 - y0) * sc + 2 * pad
            if x + w > W: x, y, rowh = 0, y + rowh, 0
            if y + h > FIN_Y1 - FIN_Y0 or w > W: return None
            place[fid] = (x + pad, FIN_Y0 + y + pad, x0, y1, sc); x += w; rowh = max(rowh, h)
        return place
    lo, hi = 50.0, 6000.0
    for _ in range(30):
        mid = (lo + hi) / 2
        if pack(mid): lo = mid
        else: hi = mid
    place = pack(lo) or {}
    for fid, fn in enumerate(b.fins):
        if fid in place:
            px, py, x0, y1, sc = place[fid]
            fn.update(x=px, y=py, minx=x0, maxy=y1, scale=sc)
    strip = []
    for f in b.bm.faces:
        if f in b.body: continue
        fv = [b.finvert.get(v) for v in f.verts]
        if all(fv) and len({x[0] for x in fv}) == 1 and fv[0][0] in place:
            px, py, x0, y1, sc = place[fv[0][0]]
            for loop in f.loops:
                _, a, c = b.finvert[loop.vert]
                loop[b.uv].uv = uv(px + (a - x0) * sc, py + (y1 - c) * sc)
            continue
        col = b.final.get(f, INK)
        if col not in strip: strip.append(col)
        j = strip.index(col)
        cx, cy = (j % (W // BLOCK)) * BLOCK + BLOCK / 2, SKIN_H - 64 + (j // (W // BLOCK)) * BLOCK + BLOCK / 2   # colour block
        for loop in f.loops: loop[b.uv].uv = uv(cx, cy)
    assert len(strip) <= (W // BLOCK) * (64 // BLOCK), (spec["file"], len(strip))
    # shading class per body panel (-1 shadow, 0 base, 1 light), from the cel shading
    rings = len(b.ts)
    shade = [[0] * b.around for _ in range(rings - 1)]
    for f, corners in b.body.items():
        if not f.is_valid or f not in b.colors: continue
        i, k = corners[0][0], int(corners[0][1]) if len(corners) == 4 else int(corners[0][1] - 0.5)
        base = b.colors[f]; fin_ = b.final[f]
        shade[i][k] = -1 if fin_ == toon_shadow(base) and fin_ != base else (1 if fin_ == toon_light(base) and fin_ != base else 0)
    # fine colour map: the pattern evaluated at texture resolution (shading applied per panel)
    import numpy as np
    NU, NA = 448, 168
    if b.color_fn is None: NU, NA = 4, 2
    grid = np.zeros((NA, NU, 3), np.uint8)
    memo = {}
    rng = random.Random(spec["name"])
    for a in range(NA):
        th = 2 * math.pi * (a + 0.5) / NA
        k = min(b.around - 1, int(a * b.around / NA))
        v = (math.cos(th) + 1) / 2
        for u in range(NU):
            t = (u + 0.5) / NU
            i = min(rings - 2, int(t * (rings - 1)))
            c = b.color_fn(t, max(0.0, min(1.0, v + wob(t))), th, i, k, rng) if b.color_fn else "#808080"
            key = (c, shade[i][k])
            if key not in memo:
                cc = toon_base(c) if TOON else c
                cc = toon_shadow(cc) if key[1] < 0 else (toon_light(cc) if key[1] > 0 else cc)
                memo[key] = [round(x * 255) for x in hex2rgb(cc)]
            grid[a, u] = memo[key]
    np.save(os.path.join(OUT, spec["file"] + "_Base.npy"), grid)
    gt = GILL_T.get(spec["file"]) if spec["file"] in GILL_T else spec.get("gill_t_line")
    return dict(lateral=spec.get("lateral", True), fins=[fn for fn in b.fins if "x" in fn], fin_y0=FIN_Y0, fin_y1=FIN_Y1, fin_edge=spec.get("fin_edge"),
                base=os.path.join(OUT, spec["file"] + "_Base.npy"), file=spec["file"], L=spec["length"], scales=spec["scales"], body_plan=spec.get("body", ""),
                ts=b.ts, around=b.around, circ=b.circ, body=body, strip=strip, head_t=gt or 0.22,
                W=W, H=H, BH=SKIN_BH, BLOCK=BLOCK)

def build_body(b, spec, color_fn, rings=30, around=12):
    st = spec["stations"]
    p = spec.get("roundness", 1.0)
    ts = [i / (rings - 1) for i in range(rings)]
    ring_verts = []
    for t in ts:
        top, bot, w = lerp_profile(st, t)
        zc, hz = (top + bot) / 2, (top - bot) / 2
        if TOON: hz *= PLUMP; w *= PLUMP
        if w <= 1e-6 and hz <= 1e-6:
            ring_verts.append([b.bm.verts.new(b.P(t, zc))])
            continue
        ring = []
        for k in range(around):
            th = 2 * math.pi * k / around           # 0 = top, pi/2 = +x side
            s, c = math.sin(th), math.cos(th)
            x = w * math.copysign(abs(s) ** p, s)
            z = zc + hz * math.copysign(abs(c) ** p, c)
            ring.append(b.bm.verts.new(b.P(t, z, x)))
        ring_verts.append(ring)

    rng = random.Random(spec["name"])
    for i in range(rings - 1):
        r0, r1 = ring_verts[i], ring_verts[i + 1]
        tc = (ts[i] + ts[i + 1]) / 2
        for k in range(around):
            thc = 2 * math.pi * (k + 0.5) / around
            v = (math.cos(thc) + 1) / 2              # 1 = top, 0 = belly
            col = color_fn(tc, v, thc, i, k, rng)
            if len(r0) == 1:
                f = b.face([r0[0], r1[(k + 1) % around], r1[k]], col)
                b.body[f] = [(i, k + 0.5), (i + 1, k + 1), (i + 1, k)]
            else:
                f = b.face([r0[k], r0[(k + 1) % around], r1[(k + 1) % around], r1[k]], col)
                b.body[f] = [(i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k)]
    # ring circumferences (meters), for drawing evenly sized scales
    b.ts, b.around, b.color_fn = ts, around, color_fn
    b.circ = [sum((r[k].co - r[(k + 1) % len(r)].co).length for k in range(len(r))) if len(r) > 1 else 0.0
              for r in ring_verts]
    # close the tail end
    last = ring_verts[-1]
    if len(last) > 2:
        b.face(list(reversed(last)), color_fn(1.0, 0.5, math.pi / 2, rings - 2, 0, rng))
    return ts

def surface_x(spec, t, z):
    top, bot, w = lerp_profile(spec["stations"], t)
    zc, hz = (top + bot) / 2, max((top - bot) / 2, 1e-6)
    if TOON: hz *= PLUMP; w *= PLUMP
    q = max(0.0, 1 - ((z - zc) / hz) ** 2)
    return w * math.sqrt(q)

def _edge(spec, t, i):
    top, bot, _ = lerp_profile(spec["stations"], t)
    zc, hz = (top + bot) / 2, (top - bot) / 2
    return zc + (hz * PLUMP if TOON else hz) * (1 if i == 0 else -1)
def body_top(spec, t):  return _edge(spec, t, 0)
def body_bot(spec, t):  return _edge(spec, t, 1)
def body_mid(spec, t):
    top, bot, _ = lerp_profile(spec["stations"], t); return (top + bot) / 2

def earclip(pts):
    """Triangulate a simple (possibly concave) 2D polygon. Returns index triples, counter-clockwise."""
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    idx = list(range(n)) if area > 0 else list(reversed(range(n)))
    def cross(o, a, b): return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    def inside(p, a, b, c):
        return cross(a, b, p) >= 0 and cross(b, c, p) >= 0 and cross(c, a, p) >= 0
    tris, guard = [], 0
    while len(idx) > 3 and guard < 10000:
        guard += 1
        for j in range(len(idx)):
            i0, i1, i2 = idx[j - 1], idx[j], idx[(j + 1) % len(idx)]
            a, b, c = pts[i0], pts[i1], pts[i2]
            if cross(a, b, c) <= 1e-12: continue
            if any(inside(pts[m], a, b, c) for m in idx if m not in (i0, i1, i2)): continue
            tris.append((i0, i1, i2)); idx.pop(j); break
        else:
            break
    if len(idx) == 3: tris.append(tuple(idx))
    return tris, area > 0

def fin(b, pts, origin, u, v, color, thick=0.006, mirror=False, rays=False):
    """Flat fin from a 2D outline (in L units) placed at origin (Vector, L units) in plane (u, v)."""
    u, v = Vector(u).normalized(), Vector(v).normalized()
    n = u.cross(v).normalized() * (thick / 2)
    sides = [1, -1] if mirror else [1]
    fid = len(b.fins)
    b.fins.append(dict(pts=[[float(a), float(c)] for a, c in pts], color=toon_base(color) if TOON else color, rays=bool(rays)))
    for sx in sides:
        o = Vector((origin[0] * sx, origin[1], origin[2]))
        uu = Vector((u.x * sx, u.y, u.z)); vv = Vector((v.x * sx, v.y, v.z)); nn = Vector((n.x * sx, n.y, n.z))
        front = [b.bm.verts.new(b.P(0, 0) * 0 + (o + uu * a + vv * c + nn) * b.L) for a, c in pts]
        back = [b.bm.verts.new((o + uu * a + vv * c - nn) * b.L) for a, c in pts]
        for vf, vb, (a, c) in zip(front, back, pts):
            b.finvert[vf] = (fid, a, c); b.finvert[vb] = (fid, a, c)
        tris, ccw = earclip(pts)
        flip = (sx < 0)
        for i0, i1, i2 in tris:
            fr = [front[i0], front[i1], front[i2]]
            bk = [back[i2], back[i1], back[i0]]
            b.face(list(reversed(fr)) if flip else fr, color)
            b.face(list(reversed(bk)) if flip else bk, color)
        m = len(pts)
        for j in range(m):
            b.face([front[j], back[j], back[(j + 1) % m], front[(j + 1) % m]], color)
        if False and rays and TOON and len(pts) >= 5:     # rays are now painted into the fin texture
            ra = ((pts[0][0] + pts[-1][0]) / 2, (pts[0][1] + pts[-1][1]) / 2)
            for (ta, tc) in pts[1:-1]:
                dx, dy = ta - ra[0], tc - ra[1]
                ln = math.hypot(dx, dy)
                if ln < 0.03: continue
                px_, py_ = -dy / ln * 0.0022, dx / ln * 0.0022
                a0 = (ra[0] + dx * 0.22, ra[1] + dy * 0.22); a1 = (ra[0] + dx * 0.9, ra[1] + dy * 0.9)
                quad = [(a0[0] + px_, a0[1] + py_), (a1[0] + px_ * 0.5, a1[1] + py_ * 0.5),
                        (a1[0] - px_ * 0.5, a1[1] - py_ * 0.5), (a0[0] - px_, a0[1] - py_)]
                for side in (1, -1):
                    vs = [b.bm.verts.new((o + uu * qa + vv * qc + nn * side * 1.35) * b.L) for qa, qc in quad]
                    if (side < 0) != flip: vs.reverse()
                    b.face(vs, toon_shadow(toon_base(color)), shade=False)

def dorsal(b, spec, t0, pts, color, thick=0.006):
    """Fin on the back. pts = (distance back from t0, height above the body edge); follows the body's curve."""
    world = [(t0 + a - 0.5, body_top(spec, min(max(t0 + a, 0), 1)) + c) for a, c in pts]
    fin(b, world, Vector((0, 0, 0)), (0, 1, 0), (0, 0, 1), color, thick, rays=thick > 0.0045)

def anal(b, spec, t0, pts, color, thick=0.006):
    """Fin on the belly (anal/ventral midline). Same as dorsal, but hangs below the body edge."""
    world = [(t0 + a - 0.5, body_bot(spec, min(max(t0 + a, 0), 1)) - c) for a, c in pts]
    fin(b, list(reversed(world)), Vector((0, 0, 0)), (0, 1, 0), (0, 0, 1), color, thick, rays=thick > 0.0045)

def caudal(b, spec, pts, color, thick=0.006):
    fin(b, pts, Vector((0, 0.5, body_mid(spec, 1.0))), (0, 1, 0), (0, 0, 1), color, thick, rays=True)

def paired(b, spec, t0, z0, pts, color, u, v, thick=0.005):
    x0 = surface_x(spec, t0, z0) * 0.9
    fin(b, pts, Vector((x0, t0 - 0.5, z0)), u, v, color, thick, mirror=True)

def finlets(b, spec, t_from, t_to, count, size, color, top=True):
    for i in range(count):
        t = t_from + (t_to - t_from) * (i / max(count - 1, 1))
        pts = [(-0.004, -0.004), (size * 0.9, -0.004), (size * 1.1, size * 1.3)]
        (dorsal if top else anal)(b, spec, t, pts, color, 0.004)

def cone(b, base, tip, radius, color, segs=4):
    """Low-poly cone (barbels, teeth, spines). base/tip in L units."""
    base, tip = Vector(base), Vector(tip)
    axis = (tip - base).normalized()
    a = axis.orthogonal().normalized(); c = axis.cross(a).normalized()
    ring = [b.bm.verts.new((base + (a * math.cos(2 * math.pi * k / segs) + c * math.sin(2 * math.pi * k / segs)) * radius) * b.L)
            for k in range(segs)]
    tv = b.bm.verts.new(tip * b.L)
    for k in range(segs):
        b.face([ring[k], ring[(k + 1) % segs], tv], color)
    b.face(list(reversed(ring)), color)

def eye(b, spec, t, z, r, iris="#E8E0C8", pupil="#111111", shark=False):
    """Cartoon eye: big white eyeball, large dark pupil looking forward, white highlight."""
    R = r * (1.2 if TOON else 1.0)
    for sx in (1, -1):
        x = surface_x(spec, t, z)
        center = Vector((sx * (x - R * 0.35), t - 0.5, z))
        if TOON:
            ico(b, center, R, "#111111" if shark else "#FFFFFF", sub=2)
            if not shark:
                ico(b, center + Vector((sx * R * 0.5, -R * 0.22, 0)), R * 0.62, INK, sub=2)
            ico(b, center + Vector((sx * R * 0.82, -R * 0.3, R * 0.35)), R * (0.18 if shark else 0.2), "#FFFFFF", sub=1)
        else:
            ico(b, center, r, pupil if shark else iris)
            if not shark:
                ico(b, center + Vector((sx * r * 0.55, 0, 0)), r * 0.6, pupil)

def ico(b, center, r, color, sub=1):
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=r * b.L)
    vmap = {}
    for vv in tmp.verts:
        vmap[vv] = b.bm.verts.new(vv.co + center * b.L)
    for f in tmp.faces:
        b.face([vmap[vv] for vv in f.verts], color)
    tmp.free()

def slit(b, spec, t, z_from, z_to, color, width=0.004):
    """Thin dark strip on both sides of the head (shark gill slits)."""
    for sx in (1, -1):
        pts = []
        for z in (z_from, z_to):
            x = surface_x(spec, t, z) + 0.0015
            pts.append(Vector((sx * x, t - 0.5, z)))
        a, c = pts
        d = Vector((0, width, 0))
        verts = [b.bm.verts.new(p * b.L) for p in (a - d, a + d, c + d, c - d)]
        b.face(verts if sx > 0 else list(reversed(verts)), color)

def gill_line(b, spec, t_g, color=None, bulge=0.025, width=0.0032):
    """Thin, curved ink line along the edge of the gill cover (bony fish), drawn on both sides."""
    color = color or INK
    zs = [-0.62, -0.31, 0.0, 0.31, 0.62]
    for sx in (1, -1):
        prev = None
        for zz in zs:
            t = t_g + bulge * (1 - zz * zz)
            mid = body_mid(spec, t); half = body_top(spec, t) - mid
            z = mid + zz * half
            x = surface_x(spec, t, z) + 0.0016
            p = Vector((sx * x, t - 0.5, z))
            if prev is not None:
                d = Vector((0, width, 0))
                vs = [b.bm.verts.new(q * b.L) for q in (prev - d, prev + d, p + d, p - d)]
                b.face(vs if sx < 0 else list(reversed(vs)), color, shade=False)
            prev = p

GILL_T = {'AtlanticCod': 0.17, 'AtlanticMackerel': 0.18, 'EuropeanSardine': 0.16, 'EuropeanAnchovy': 0.175, 'GreatBarracuda': 0.155, 'MahiMahi': 0.165, 'AtlanticBluefinTuna': 0.165, 'RedMullet': 0.185, 'GiltheadBream': 0.18, 'Clownfish': 0.13, 'BlueTang': 0.13}

def keel(b, spec, t0, length, height, color):
    for sx in (1, -1):
        x0 = surface_x(spec, t0, body_mid(spec, t0)) * 0.95
        fin(b, [(0, 0), (length * 0.5, height), (length, 0), (length * 0.5, -0.002)],
            Vector((sx * x0, t0 - 0.5, body_mid(spec, t0))), (0, 1, 0), (sx, 0, 0), color, 0.004)

# ---------------------------------------------------------------- color helpers
def band(v, lo, hi): return lo <= v <= hi
def countershade(v, back, side, belly, hi=0.68, lo=0.3):
    return back if v > hi else (belly if v < lo else side)

# ================================================================= SPECIES
SPECIES = []
def species(fn): SPECIES.append(fn); return fn

@species
def atlantic_cod():
    spec = dict(name="Atlantic Cod", file="AtlanticCod", latin="Gadus morhua", length=1.0, roundness=0.95,
        stations=[(0,0.012,0.005,0),(0.03,0.05,-0.025,0.04),(0.08,0.085,-0.065,0.075),(0.15,0.11,-0.095,0.095),(0.25,0.125,-0.11,0.1),(0.38,0.122,-0.105,0.095),(0.5,0.105,-0.09,0.08),(0.62,0.085,-0.07,0.062),(0.74,0.062,-0.05,0.045),(0.86,0.04,-0.032,0.028),(1,0.03,-0.025,0.016)],
        features=["3 rounded dorsal fins", "2 anal fins", "single chin barbel", "pale curved lateral line",
                  "square (truncate) tail", "upper jaw overhangs lower", "olive-brown with spots, pale belly",
                  "one gill cover per side", "small cycloid scales"],
        scales="cycloid (small, smooth-edged)")
    def col(t, v, th, i, k, rng):
        if not TOON and (0.15 <= t <= 0.19 and 0.15 < v < 0.85): return "#4E4A2C"                   # gill cover edge
        lat = 0.62 if t < 0.35 else 0.5                                              # curved lateral line
        if abs(v - lat) < 0.07 and t > 0.17: return "#DCD5B5"
        if v > 0.35 and t > 0.08 and pat_spots(t, th, 0.028, 0.8, 11): return "#5A4628"   # spots
        return countershade(v, "#6B6A3A", "#A89A62", "#E8E2CC", 0.7, 0.32)
    def extra(b):
        fc = "#77703F"
        dorsal(b, spec, 0.28, [(0,-0.012),(0.005,0.05),(0.04,0.088),(0.09,0.082),(0.13,0.035),(0.135,-0.012)], fc)
        dorsal(b, spec, 0.46, [(0,-0.012),(0.01,0.05),(0.06,0.07),(0.14,0.055),(0.17,0.02),(0.17,-0.012)], fc)
        dorsal(b, spec, 0.68, [(0,-0.01),(0.01,0.045),(0.06,0.055),(0.13,0.04),(0.15,0.0),(0.15,-0.01)], fc)
        anal(b, spec, 0.45, [(0,-0.012),(0.01,0.045),(0.07,0.06),(0.15,0.04),(0.17,0.0),(0.17,-0.012)], fc)
        anal(b, spec, 0.68, [(0,-0.01),(0.01,0.04),(0.06,0.05),(0.13,0.035),(0.15,0.0),(0.15,-0.01)], fc)
        caudal(b, spec, [(-0.02,0.025),(0.1,0.085),(0.118,0.078),(0.118,-0.072),(0.1,-0.08),(-0.02,-0.02)], fc)
        paired(b, spec, 0.19, -0.01, [(0,0),(0.03,0.04),(0.09,0.04),(0.11,0.01),(0.08,-0.02)], fc, (0.25,1,-0.1), (0.7,0.1,0.5))
        paired(b, spec, 0.15, -0.075, [(0,0),(0.02,0.03),(0.06,0.04),(0.07,0.0)], fc, (0.1,1,0), (0.35,0,-1))
        cone(b, (0, 0.07 - 0.5, -0.03), (0, 0.06 - 0.5, -0.085), 0.006, "#C9BE97")      # chin barbel
        eye(b, spec, 0.085, 0.05, 0.02)
    return spec, col, extra

@species
def atlantic_mackerel():
    spec = dict(name="Atlantic Mackerel", file="AtlanticMackerel", latin="Scomber scombrus", length=0.35, roundness=1.0,
        stations=[(0,0,0,0),(0.04,0.035,-0.03,0.03),(0.1,0.07,-0.06,0.055),(0.2,0.09,-0.08,0.07),(0.32,0.098,-0.088,0.077),(0.45,0.092,-0.082,0.072),(0.58,0.075,-0.068,0.058),(0.7,0.052,-0.048,0.04),(0.82,0.03,-0.028,0.024),(0.92,0.016,-0.015,0.018),(1,0.013,-0.013,0.022)],
        features=["2 widely separated dorsal fins", "5 finlets above and 5 below the tail stalk", "deeply forked tail",
                  "2 small keels on the tail stalk", "20-30 wavy black bars on a blue-green back", "silver-white belly",
                  "streamlined torpedo body", "one gill cover per side", "very small cycloid scales"],
        scales="cycloid (tiny, skin feels smooth)")
    def col(t, v, th, i, k, rng):
        if not TOON and (0.16 <= t <= 0.2 and 0.2 < v < 0.8): return "#3B5A60"
        if v > 0.6 and t > 0.12:
            ph = t * 13 + 0.55 * math.sin(v * 15.0) + 0.2 * math.sin(v * 37.0)       # wavy tiger stripes
            return "#151B22" if ph % 1.0 < 0.38 else "#2E7A78"
        return countershade(v, "#2E7A78", "#C9D3D6", "#F2F4F2", 0.6, 0.3)
    def extra(b):
        fc = "#56676C"
        dorsal(b, spec, 0.27, [(0,-0.012),(0.005,0.07),(0.03,0.075),(0.12,0.012),(0.13,-0.012)], fc)
        dorsal(b, spec, 0.58, [(0,-0.01),(0.01,0.05),(0.03,0.05),(0.07,0.0),(0.07,-0.01)], fc)
        anal(b, spec, 0.6, [(0,-0.01),(0.01,0.045),(0.03,0.045),(0.07,0.0),(0.07,-0.01)], fc)
        finlets(b, spec, 0.7, 0.93, 5, 0.022, "#3D4D52", True)
        finlets(b, spec, 0.7, 0.93, 5, 0.022, "#3D4D52", False)
        caudal(b, spec, [(-0.02,0.012),(0.1,0.14),(0.135,0.14),(0.06,0.0),(0.135,-0.14),(0.1,-0.14),(-0.02,-0.012)], fc)
        paired(b, spec, 0.19, 0.015, [(0,0),(0.02,0.02),(0.09,0.005),(0.02,-0.015)], fc, (0.2,1,-0.15), (0.8,0.1,0.4))
        paired(b, spec, 0.25, -0.07, [(0,0),(0.04,0.02),(0.05,0.0)], fc, (0.1,1,0), (0.3,0,-1))
        keel(b, spec, 0.92, 0.06, 0.012, "#3D4D52")
        eye(b, spec, 0.075, 0.025, 0.02)
    return spec, col, extra

@species
def european_sardine():
    spec = dict(name="European Sardine", file="EuropeanSardine", latin="Sardina pilchardus", length=0.2, roundness=1.0,
        stations=[(0,0.005,0,0),(0.03,0.035,-0.03,0.025),(0.08,0.06,-0.06,0.04),(0.16,0.08,-0.085,0.05),(0.3,0.092,-0.1,0.055),(0.45,0.09,-0.095,0.05),(0.6,0.072,-0.072,0.04),(0.75,0.048,-0.046,0.028),(0.9,0.026,-0.025,0.015),(1,0.02,-0.02,0.012)],
        features=["single dorsal fin in the middle of the back", "pelvic fins below the dorsal fin", "forked tail",
                  "row of dark spots along the upper side", "blue-green back, bright silver sides",
                  "sharp keeled belly", "large eye", "one gill cover per side", "large, loose cycloid scales"],
        scales="cycloid (large, easily lost)")
    def col(t, v, th, i, k, rng):
        if not TOON and (0.14 <= t <= 0.18 and 0.2 < v < 0.8): return "#8A9AA5"
        if pat_dotrow(t, v, 0.67, 16, 0.05, 0.2, 0.6): return "#14202C"                   # dark spot row
        if v < 0.06: return "#C9CED2"                                                 # keeled belly
        return countershade(v, "#2B5E7B", "#D6DEE3", "#F6F7F7", 0.78, 0.3)
    def extra(b):
        fc = "#9DAAB3"
        dorsal(b, spec, 0.4, [(0,-0.012),(0.01,0.07),(0.03,0.075),(0.12,0.01),(0.12,-0.012)], fc)
        anal(b, spec, 0.7, [(0,-0.01),(0.005,0.03),(0.09,0.01),(0.09,-0.01)], fc)
        paired(b, spec, 0.45, -0.085, [(0,0),(0.03,0.025),(0.05,0.0)], fc, (0.1,1,0), (0.3,0,-1))
        paired(b, spec, 0.17, -0.06, [(0,0),(0.02,0.02),(0.08,0.005),(0.02,-0.012)], fc, (0.2,1,-0.2), (0.6,0.1,-0.6))
        caudal(b, spec, [(-0.02,0.015),(0.08,0.12),(0.11,0.12),(0.05,0.0),(0.11,-0.12),(0.08,-0.12),(-0.02,-0.015)], fc)
        eye(b, spec, 0.075, 0.02, 0.026)
    return spec, col, extra

@species
def european_anchovy():
    spec = dict(name="European Anchovy", file="EuropeanAnchovy", latin="Engraulis encrasicolus", length=0.15, roundness=1.0,
        stations=[(0,0.02,0.018,0),(0.03,0.032,-0.008,0.02),(0.08,0.05,-0.04,0.032),(0.15,0.065,-0.06,0.04),(0.3,0.075,-0.072,0.044),(0.45,0.074,-0.07,0.042),(0.6,0.062,-0.058,0.036),(0.75,0.045,-0.042,0.026),(0.9,0.026,-0.025,0.015),(1,0.02,-0.02,0.01)],
        features=["pointed snout that overhangs the lower jaw", "very long mouth reaching behind the eye",
                  "single small dorsal fin mid-body", "broad silver stripe along each side", "forked tail",
                  "slender, round body", "one gill cover per side", "large cycloid scales"],
        scales="cycloid (large, easily lost)")
    def col(t, v, th, i, k, rng):
        if t < 0.17 and 0.08 < v < 0.3: return "#2A2A2A"                               # long mouth line
        if not TOON and (0.16 <= t <= 0.19 and 0.3 < v < 0.8): return "#7F96A0"
        if band(v, 0.38, 0.62) and t > 0.12: return "#EEF3F6"                           # silver stripe
        return countershade(v, "#3B6E72", "#B7C6CB", "#F7F8F8", 0.66, 0.36)
    def extra(b):
        fc = "#A9B8BE"
        dorsal(b, spec, 0.42, [(0,-0.01),(0.01,0.06),(0.03,0.06),(0.1,0.0),(0.1,-0.01)], fc)
        anal(b, spec, 0.68, [(0,-0.008),(0.005,0.03),(0.11,0.008),(0.11,-0.008)], fc)
        paired(b, spec, 0.4, -0.06, [(0,0),(0.03,0.02),(0.045,0.0)], fc, (0.1,1,0), (0.3,0,-1))
        paired(b, spec, 0.17, -0.04, [(0,0),(0.02,0.015),(0.07,0.003),(0.02,-0.01)], fc, (0.2,1,-0.2), (0.6,0.1,-0.6))
        caudal(b, spec, [(-0.02,0.012),(0.08,0.11),(0.11,0.11),(0.05,0.0),(0.11,-0.11),(0.08,-0.11),(-0.02,-0.012)], fc)
        eye(b, spec, 0.065, 0.028, 0.02)
    return spec, col, extra

@species
def great_barracuda():
    spec = dict(name="Great Barracuda", file="GreatBarracuda", latin="Sphyraena barracuda", length=1.2, roundness=1.0,
        stations=[(0,-0.012,-0.014,0),(0.04,0.012,-0.03,0.022),(0.1,0.035,-0.042,0.038),(0.2,0.055,-0.052,0.05),(0.35,0.064,-0.058,0.056),(0.5,0.064,-0.056,0.055),(0.65,0.056,-0.048,0.047),(0.8,0.04,-0.034,0.034),(0.92,0.025,-0.022,0.02),(1,0.02,-0.02,0.015)],
        features=["long, round, torpedo body", "lower jaw sticks out past the upper jaw", "large fang-like teeth",
                  "2 small, widely separated dorsal fins", "dark bars on the upper sides", "black blotches on the lower rear side",
                  "forked tail with white tips", "one gill cover per side", "small cycloid scales"],
        scales="cycloid (small)")
    def col(t, v, th, i, k, rng):
        if not TOON and (0.14 <= t <= 0.17 and 0.2 < v < 0.8): return "#5A6466"
        if band(v, 0.6, 0.9) and 0.22 < t < 0.88 and pat_bars(t, v, 18, 0.45, 2, 0.15): return "#384446"   # dark bars
        if band(v, 0.15, 0.45) and t > 0.5 and pat_spots(t, th, 0.04, 0.45, 5): return "#111517"          # blotches
        return countershade(v, "#5C6E6A", "#C7CDCF", "#EEF0F0", 0.78, 0.2)
    def extra(b):
        fc = "#4A5458"
        dorsal(b, spec, 0.33, [(0,-0.01),(0.005,0.055),(0.02,0.055),(0.07,0.0),(0.07,-0.01)], fc)
        dorsal(b, spec, 0.64, [(0,-0.01),(0.005,0.045),(0.02,0.045),(0.07,0.005),(0.07,-0.01)], fc)
        anal(b, spec, 0.66, [(0,-0.01),(0.005,0.04),(0.02,0.04),(0.07,0.005),(0.07,-0.01)], fc)
        paired(b, spec, 0.36, -0.045, [(0,0),(0.03,0.025),(0.05,0.0)], fc, (0.1,1,0), (0.3,0,-1))
        paired(b, spec, 0.17, -0.02, [(0,0),(0.02,0.02),(0.07,0.005),(0.02,-0.012)], fc, (0.2,1,-0.2), (0.6,0.1,-0.6))
        caudal(b, spec, [(-0.02,0.015),(0.09,0.1),(0.12,0.1),(0.07,0.0),(0.12,-0.1),(0.09,-0.1),(-0.02,-0.015)], "#3A4248")
        for s in (1, -1):   # white tips on both tail lobes
            fin(b, [(0.09,0.1*s),(0.12,0.1*s),(0.105,0.075*s)], Vector((0, 0.5, body_mid(spec,1))), (0,1,0), (0,0,1), "#F2F2F0", 0.008)
        for j, t in enumerate((0.025, 0.04, 0.055)):   # fangs on the lower jaw
            for sx in (1, -1):
                cone(b, (sx*0.012, t - 0.5, -0.02), (sx*0.012, t - 0.5, 0.006 if j == 1 else -0.002), 0.004, "#F7F5EE", 3)
        eye(b, spec, 0.1, 0.028, 0.018)
    return spec, col, extra

@species
def mahi_mahi():
    spec = dict(name="Mahi Mahi", file="MahiMahi", latin="Coryphaena hippurus", length=1.0, roundness=1.0,
        stations=[(0,0,-0.005,0),(0.015,0.06,-0.02,0.025),(0.04,0.12,-0.045,0.04),(0.08,0.15,-0.07,0.055),(0.15,0.16,-0.09,0.065),(0.28,0.145,-0.1,0.066),(0.42,0.12,-0.095,0.06),(0.56,0.095,-0.08,0.05),(0.7,0.068,-0.06,0.038),(0.84,0.042,-0.038,0.026),(1,0.025,-0.022,0.015)],
        features=["steep, blunt forehead (bull males)", "one very long dorsal fin from head almost to tail",
                  "long anal fin on the rear half", "deeply forked tail", "gold-yellow sides with blue-green back",
                  "small blue spots", "flattened (compressed) body", "one gill cover per side", "tiny cycloid scales"],
        scales="cycloid (tiny)")
    def col(t, v, th, i, k, rng):
        if not TOON and (0.15 <= t <= 0.18 and 0.2 < v < 0.75): return "#A88A22"
        if band(v, 0.3, 0.78) and t > 0.15 and pat_spots(t, th, 0.03, 0.55, 7, 0.25, 0.4): return "#2F6FB0"   # blue spots
        return countershade(v, "#1F6F78", "#D9B730", "#EFE6A8", 0.78, 0.26)
    def extra(b):
        pts = [(0,-0.012),(0.0,0.05),(0.04,0.07)] + [(0.08*j, 0.07 - 0.0045*j) for j in range(1, 10)] + [(0.8,0.028),(0.82,0.0),(0.82,-0.012)]
        dorsal(b, spec, 0.07, pts, "#2A5D8F")
        anal(b, spec, 0.5, [(0,-0.012),(0.005,0.055),(0.3,0.045),(0.38,0.01),(0.38,-0.012)], "#C9A836")
        caudal(b, spec, [(-0.02,0.012),(0.11,0.19),(0.15,0.19),(0.06,0.0),(0.15,-0.19),(0.11,-0.19),(-0.02,-0.012)], "#B79A2E")
        paired(b, spec, 0.19, -0.02, [(0,0),(0.02,0.02),(0.1,0.005),(0.02,-0.012)], "#C9A836", (0.2,1,-0.2), (0.6,0.1,-0.6))
        paired(b, spec, 0.2, -0.075, [(0,0),(0.04,0.02),(0.06,0.0)], "#C9A836", (0.1,1,0), (0.3,0,-1))
        eye(b, spec, 0.065, 0.01, 0.022)
    return spec, col, extra

@species
def atlantic_bluefin_tuna():
    spec = dict(name="Atlantic Bluefin Tuna", file="AtlanticBluefinTuna", latin="Thunnus thynnus", length=2.0, roundness=1.0,
        stations=[(0,0.005,-0.002,0),(0.03,0.04,-0.035,0.035),(0.08,0.085,-0.075,0.075),(0.15,0.125,-0.11,0.11),(0.25,0.15,-0.135,0.135),(0.35,0.155,-0.14,0.14),(0.45,0.145,-0.13,0.13),(0.55,0.12,-0.11,0.11),(0.65,0.09,-0.08,0.08),(0.75,0.055,-0.05,0.05),(0.85,0.025,-0.022,0.028),(0.93,0.013,-0.012,0.025),(1,0.012,-0.012,0.035)],
        features=["2 dorsal fins close together", "8-10 yellow finlets above and 7-9 below the tail stalk",
                  "short pectoral fins", "stiff crescent-shaped tail", "keel on each side of the tail stalk",
                  "very deep, round torpedo body", "dark navy back, silver belly with pale spots", "one gill cover per side",
                  "tiny cycloid scales, bigger ones on the 'corselet' behind the head"],
        scales="cycloid (tiny; a corselet of larger scales behind the head)")
    def col(t, v, th, i, k, rng):
        if not TOON and (0.15 <= t <= 0.18 and 0.25 < v < 0.75): return "#4A5464"
        if band(v, 0.1, 0.42) and t > 0.35 and pat_spots(t, th, 0.03, 0.7, 3, 0.25, 0.4): return "#EDF0F2"   # pale spots on lower flank
        return countershade(v, "#1B2A4A", "#9FA9B6", "#E7EBEE", 0.6, 0.35)
    def extra(b):
        dorsal(b, spec, 0.3, [(0,-0.012),(0.005,0.08),(0.03,0.085),(0.14,0.02),(0.14,-0.012)], "#C9A63A")
        dorsal(b, spec, 0.46, [(0,-0.012),(0.03,0.11),(0.06,0.11),(0.08,0.0),(0.08,-0.012)], "#6E4A2E")
        anal(b, spec, 0.48, [(0,-0.012),(0.03,0.1),(0.06,0.1),(0.08,0.0),(0.08,-0.012)], "#B7BDC6")
        finlets(b, spec, 0.58, 0.93, 9, 0.022, "#E1C030", True)
        finlets(b, spec, 0.6, 0.93, 8, 0.022, "#E1C030", False)
        caudal(b, spec, [(-0.02,0.01),(0.08,0.2),(0.12,0.21),(0.05,0.0),(0.12,-0.21),(0.08,-0.2),(-0.02,-0.01)], "#2A3550")
        paired(b, spec, 0.2, 0.02, [(0,0),(0.02,0.025),(0.11,0.006),(0.02,-0.015)], "#2A3550", (0.2,1,-0.1), (0.8,0.1,0.3))
        paired(b, spec, 0.24, -0.11, [(0,0),(0.04,0.02),(0.05,0.0)], "#B7BDC6", (0.1,1,0), (0.3,0,-1))
        keel(b, spec, 0.9, 0.08, 0.018, "#26324A")
        eye(b, spec, 0.08, 0.03, 0.018)
    return spec, col, extra

@species
def great_white_shark():
    spec = dict(name="Great White Shark", file="GreatWhiteShark", latin="Carcharodon carcharias", length=4.5, roundness=1.05,
        stations=[(0,0.0,-0.005,0),(0.03,0.035,-0.02,0.03),(0.07,0.065,-0.045,0.06),(0.13,0.095,-0.075,0.09),(0.2,0.12,-0.1,0.11),(0.3,0.14,-0.12,0.125),(0.4,0.14,-0.115,0.12),(0.5,0.125,-0.1,0.105),(0.6,0.1,-0.08,0.085),(0.7,0.07,-0.055,0.06),(0.8,0.045,-0.035,0.04),(0.9,0.03,-0.022,0.03),(1,0.025,-0.02,0.04)],
        features=["5 gill slits on each side (no gill cover)", "large triangular first dorsal fin", "tiny second dorsal and anal fins",
                  "crescent tail with nearly equal lobes", "keel on each side of the tail stalk", "conical, pointed snout",
                  "mouth underneath the head", "black eye with no visible white", "grey back with a sharp line to a white belly",
                  "long pectoral fins with dark tips underneath", "placoid scales (skin teeth / denticles)"],
        scales="placoid (dermal denticles: tiny tooth-like scales)")
    def col(t, v, th, i, k, rng):
        if 0.05 <= t <= 0.12 and v < 0.14: return "#5A2E32"                            # mouth underneath
        return "#5F6B73" if v > 0.42 else "#F3F3F0"
    def extra(b):
        dorsal(b, spec, 0.32, [(0,-0.02),(0.04,0.08),(0.085,0.15),(0.115,0.142),(0.1,0.05),(0.15,0.0),(0.15,-0.02)], "#58646C")
        dorsal(b, spec, 0.8, [(0,-0.008),(0.01,0.025),(0.025,0.022),(0.035,0.0)], "#58646C")
        anal(b, spec, 0.82, [(0,-0.008),(0.01,0.022),(0.025,0.02),(0.035,0.0)], "#6E7880")
        paired(b, spec, 0.6, -0.06, [(0,0),(0.03,0.04),(0.07,0.035),(0.06,0.0)], "#6E7880", (0.1,1,0), (0.3,0,-1))
        caudal(b, spec, [(-0.02,0.02),(0.12,0.2),(0.155,0.2),(0.07,0.0),(0.13,-0.17),(0.1,-0.17),(-0.02,-0.02)], "#58646C")
        paired(b, spec, 0.25, -0.06, [(0,0),(0.04,0.035),(0.17,0.015),(0.16,-0.005),(0.04,-0.03)], "#5F6B73", (0.15,1,-0.1), (0.85,0.25,-0.45))
        paired(b, spec, 0.25, -0.064, [(0.13,0.016),(0.17,0.015),(0.16,-0.005)], "#1C2024", (0.15,1,-0.1), (0.85,0.25,-0.45), 0.007)
        keel(b, spec, 0.9, 0.1, 0.016, "#5F6B73")
        for t in (0.17, 0.19, 0.21, 0.23, 0.25):                                       # 5 gill slits
            slit(b, spec, t, -0.045 + (t - 0.17) * 0.2, 0.05 - (t - 0.17) * 0.15, "#2A3036")
        eye(b, spec, 0.075, 0.035, 0.013, shark=True)
    return spec, col, extra

@species
def red_mullet():
    spec = dict(name="Red Mullet", file="RedMullet", latin="Mullus barbatus", length=0.2, roundness=1.0,
        stations=[(0,-0.035,-0.04,0),(0.03,0.02,-0.06,0.03),(0.08,0.08,-0.08,0.055),(0.15,0.115,-0.09,0.07),(0.28,0.13,-0.095,0.08),(0.42,0.125,-0.09,0.075),(0.58,0.1,-0.072,0.06),(0.72,0.07,-0.05,0.04),(0.86,0.042,-0.032,0.024),(1,0.028,-0.025,0.012)],
        features=["2 long barbels under the chin", "steep, almost vertical head profile", "eyes set high on the head",
                  "2 separate dorsal fins", "forked tail", "pink-red body with a paler belly", "small mouth low on the head",
                  "one gill cover per side", "large ctenoid scales"],
        scales="ctenoid (large, with tiny teeth on the rear edge)")
    def col(t, v, th, i, k, rng):
        if not TOON and (0.17 <= t <= 0.2 and 0.2 < v < 0.85): return "#A8463A"
        return countershade(v, "#C0483C", "#E2806E", "#F5DCD2", 0.66, 0.28)
    def extra(b):
        fc = "#E6A68E"
        dorsal(b, spec, 0.25, [(0,-0.012),(0.005,0.1),(0.03,0.1),(0.13,0.01),(0.13,-0.012)], fc)
        dorsal(b, spec, 0.55, [(0,-0.01),(0.01,0.06),(0.11,0.045),(0.13,0.0),(0.13,-0.01)], fc)
        anal(b, spec, 0.58, [(0,-0.01),(0.01,0.05),(0.1,0.035),(0.12,0.0),(0.12,-0.01)], fc)
        caudal(b, spec, [(-0.02,0.015),(0.09,0.12),(0.12,0.12),(0.06,0.0),(0.12,-0.12),(0.09,-0.12),(-0.02,-0.015)], fc)
        paired(b, spec, 0.2, -0.03, [(0,0),(0.02,0.025),(0.09,0.01),(0.02,-0.015)], fc, (0.2,1,-0.2), (0.6,0.1,-0.6))
        paired(b, spec, 0.24, -0.08, [(0,0),(0.04,0.025),(0.06,0.0)], fc, (0.1,1,0), (0.3,0,-1))
        for sx in (1, -1):                                                                # 2 chin barbels
            cone(b, (sx*0.012, 0.035 - 0.5, -0.05), (sx*0.03, 0.17 - 0.5, -0.105), 0.011, "#F3E2B8")
        eye(b, spec, 0.1, 0.085, 0.024)
    return spec, col, extra

@species
def gilthead_bream():
    spec = dict(name="Gilthead Bream", file="GiltheadBream", latin="Sparus aurata", length=0.35, roundness=1.0,
        stations=[(0,-0.01,-0.015,0),(0.03,0.05,-0.045,0.025),(0.08,0.12,-0.09,0.045),(0.15,0.175,-0.13,0.055),(0.25,0.205,-0.155,0.06),(0.38,0.205,-0.155,0.06),(0.5,0.18,-0.135,0.055),(0.62,0.14,-0.1,0.045),(0.75,0.095,-0.065,0.033),(0.88,0.052,-0.037,0.02),(1,0.037,-0.032,0.012)],
        features=["gold band between the eyes", "dark blotch at the top of the gill cover", "deep, oval, flattened body",
                  "one long dorsal fin (spiny front, soft back)", "forked tail with a dark edge",
                  "silver-grey with faint lengthwise lines", "one gill cover per side", "ctenoid scales"],
        scales="ctenoid (rough-edged)")
    def col(t, v, th, i, k, rng):
        if 0.06 <= t <= 0.13 and v > 0.86: return "#E3B23C"                             # gold bar between eyes
        if 0.16 <= t <= 0.21 and band(v, 0.6, 0.82): return "#2E3236"                   # gill blotch
        if not TOON and (0.16 <= t <= 0.19 and 0.2 < v < 0.85): return "#6E777C"
        if abs(v - 0.6) < 0.04 or abs(v - 0.38) < 0.04: return "#97A1A6"                # faint lines
        return countershade(v, "#7F8A90", "#B4BCC0", "#E9ECEC", 0.75, 0.25)
    def extra(b):
        dorsal(b, spec, 0.22, [(0,-0.015),(0.01,0.07),(0.25,0.055),(0.3,0.045),(0.56,0.035),(0.58,0.0),(0.58,-0.015)], "#8A9398")
        anal(b, spec, 0.6, [(0,-0.012),(0.01,0.07),(0.18,0.04),(0.22,0.0),(0.22,-0.012)], "#8A9398")
        caudal(b, spec, [(-0.02,0.025),(0.1,0.15),(0.13,0.15),(0.07,0.0),(0.13,-0.15),(0.1,-0.15),(-0.02,-0.025)], "#7D868B")
        for s in (1, -1):  # dark tail edge
            fin(b, [(0.1,0.15*s),(0.13,0.15*s),(0.07,0.0),(0.064,0.012*s)], Vector((0,0.5,body_mid(spec,1))), (0,1,0), (0,0,1), "#2E3236", 0.008)
        paired(b, spec, 0.2, -0.04, [(0,0),(0.02,0.025),(0.14,0.0),(0.02,-0.015)], "#A3ACB0", (0.2,1,-0.2), (0.6,0.1,-0.6))
        paired(b, spec, 0.26, -0.14, [(0,0),(0.04,0.03),(0.06,0.0)], "#A3ACB0", (0.1,1,0), (0.3,0,-1))
        eye(b, spec, 0.1, 0.07, 0.022)
    return spec, col, extra

@species
def clownfish():
    spec = dict(name="Clownfish (Ocellaris)", file="Clownfish", latin="Amphiprion ocellaris", length=0.09, roundness=1.0,
        stations=[(0,0,-0.005,0),(0.03,0.06,-0.045,0.045),(0.1,0.13,-0.105,0.08),(0.2,0.175,-0.14,0.095),(0.35,0.19,-0.15,0.1),(0.5,0.18,-0.14,0.095),(0.65,0.14,-0.11,0.075),(0.8,0.095,-0.072,0.052),(0.92,0.07,-0.055,0.036),(1,0.062,-0.05,0.03)],
        features=["3 white bars (head, middle, tail stalk) edged in black", "bright orange body",
                  "orange fins with black edges", "rounded tail", "notched dorsal fin (spiny + soft)",
                  "short, oval body", "one gill cover per side", "small ctenoid scales"],
        scales="ctenoid (small)")
    bars = [(0.16, 0.25), (0.45, 0.56), (0.86, 0.97)]
    def col(t, v, th, i, k, rng):
        bend = 0.03 * math.cos((v - 0.5) * math.pi * 1.2)                              # bands curve like the real fish
        for a, c in bars:
            a2, c2 = a - bend, c - bend * 0.6
            if a2 <= t <= c2: return "#FAFAF5"
            if a2 - 0.03 <= t < a2 or c2 < t <= c2 + 0.03: return "#151515"
        return "#F07A1A"
    def blackedge(fn_pts, place):
        place(fn_pts, "#151515", 0.005)
        inner = [(a * 0.9, c * 0.88) for a, c in fn_pts]
        place(inner, "#F28A2A", 0.009)
    def extra(b):
        blackedge([(0,-0.012),(0.02,0.08),(0.18,0.06),(0.24,0.03),(0.32,0.09),(0.56,0.08),(0.6,0.0),(0.6,-0.012)],
                  lambda p, c, th: dorsal(b, spec, 0.2, p, c, th))
        blackedge([(0,-0.01),(0.03,0.08),(0.15,0.08),(0.2,0.0),(0.2,-0.01)], lambda p, c, th: anal(b, spec, 0.6, p, c, th))
        blackedge([(-0.02,0.04),(0.06,0.1),(0.13,0.08),(0.155,0.0),(0.13,-0.08),(0.06,-0.1),(-0.02,-0.04)], lambda p, c, th: caudal(b, spec, p, c, th))
        paired(b, spec, 0.22, -0.02, [(0,0),(0.04,0.05),(0.1,0.04),(0.11,0.0),(0.05,-0.03)], "#F28A2A", (0.25,1,-0.1), (0.7,0.1,0.5))
        paired(b, spec, 0.3, -0.13, [(0,0),(0.04,0.04),(0.08,0.02),(0.06,-0.01)], "#151515", (0.1,1,0), (0.3,0,-1))
        eye(b, spec, 0.1, 0.05, 0.032, iris="#F0A040")
    return spec, col, extra

@species
def blue_tang():
    spec = dict(name="Blue Tang", file="BlueTang", latin="Paracanthurus hepatus", length=0.25, roundness=1.0,
        stations=[(0,0,-0.005,0),(0.03,0.07,-0.04,0.022),(0.08,0.15,-0.11,0.042),(0.16,0.21,-0.17,0.055),(0.3,0.245,-0.2,0.06),(0.45,0.24,-0.195,0.058),(0.6,0.195,-0.155,0.05),(0.74,0.13,-0.1,0.036),(0.87,0.07,-0.05,0.022),(1,0.045,-0.04,0.014)],
        features=["royal blue body", "black 'palette' marking with a blue window", "bright yellow tail",
                  "sharp spine ('scalpel') on the tail stalk", "deep, flat, oval body", "long dorsal and anal fins edged in black",
                  "small mouth", "one gill cover per side", "tiny ctenoid scales"],
        scales="ctenoid (tiny)")
    def col(t, v, th, i, k, rng):
        if t > 0.9: return "#F5D13A"
        upper = 0.55 < v < 0.9 and 0.1 < t < 0.9
        window = 0.34 < t < 0.72 and 0.64 < v < 0.82
        if upper and not window: return "#101418"
        if 0.6 < t < 0.9 and 0.3 < v < 0.55: return "#101418"                          # palette sweep down to the tail
        return "#1E5FD8"
    def extra(b):
        dorsal(b, spec, 0.12, [(0,-0.015),(0.03,0.08),(0.76,0.07),(0.8,0.0),(0.8,-0.015)], "#101418", 0.005)
        dorsal(b, spec, 0.14, [(0,-0.015),(0.03,0.065),(0.72,0.055),(0.74,0.0),(0.74,-0.015)], "#1E5FD8", 0.009)
        anal(b, spec, 0.45, [(0,-0.015),(0.03,0.07),(0.42,0.06),(0.45,0.0),(0.45,-0.015)], "#101418", 0.005)
        anal(b, spec, 0.46, [(0,-0.015),(0.03,0.055),(0.4,0.05),(0.42,0.0),(0.42,-0.015)], "#1E5FD8", 0.009)
        caudal(b, spec, [(-0.02,0.03),(0.12,0.12),(0.14,0.11),(0.11,0.0),(0.14,-0.11),(0.12,-0.12),(-0.02,-0.03)], "#F5D13A")
        paired(b, spec, 0.2, -0.03, [(0,0),(0.02,0.03),(0.1,0.02),(0.09,-0.01)], "#F5D13A", (0.2,1,-0.15), (0.7,0.1,0.45))
        paired(b, spec, 0.2, -0.15, [(0,0),(0.03,0.03),(0.05,0.0)], "#1E5FD8", (0.1,1,0), (0.3,0,-1))
        for sx in (1, -1):                                                              # scalpel spine
            cone(b, (sx*0.02, 0.9 - 0.5, 0.0), (sx*0.03, 0.85 - 0.5, 0.0), 0.006, "#F7F5EE", 3)
        eye(b, spec, 0.1, 0.06, 0.028)
    return spec, col, extra

# ================================================================= GENERIC SPECIES
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "generic.py")).read())
exec(open(os.path.join(HERE, "species_table.py")).read())
HAND_REGIONS = {
    "AtlanticCod": (["north-atlantic"], "marine"), "AtlanticMackerel": (["north-atlantic", "mediterranean"], "marine"),
    "EuropeanSardine": (["mediterranean", "north-atlantic"], "marine"), "EuropeanAnchovy": (["mediterranean", "north-atlantic"], "marine"),
    "GreatBarracuda": (["caribbean", "indian-ocean", "coral-triangle"], "marine"),
    "MahiMahi": (["caribbean", "coral-triangle", "indian-ocean", "south-atlantic", "north-pacific"], "marine"),
    "AtlanticBluefinTuna": (["north-atlantic", "mediterranean"], "marine"),
    "GreatWhiteShark": (["north-atlantic", "north-pacific", "south-atlantic", "indian-ocean", "coral-triangle", "mediterranean"], "marine"),
    "RedMullet": (["mediterranean"], "marine"), "GiltheadBream": (["mediterranean"], "marine"),
    "Clownfish": (["coral-triangle", "indian-ocean"], "marine"), "BlueTang": (["coral-triangle", "indian-ocean"], "marine"),
}
for _sp in TABLE:
    SPECIES.append((lambda sp: (lambda: generic(sp)))(_sp))

# ================================================================= RIG + SWIM ANIMATION
SWIM_FRAMES = 24          # one swim cycle = 24 frames (1 s at 24 fps); loops seamlessly

def swim_style(spec):
    body = spec.get("body", "")
    if body == "ray": return "ray"
    if body == "eel": return "eel"
    if body in ("disc", "compressed", "puffer", "flatfish") or spec["file"] in ("Clownfish", "BlueTang", "GiltheadBream"):
        return "reef"
    return "fish"

def rig(ob, spec):
    if spec.get("rigmode"): return critter_rig(ob, spec)
    """Adds an armature (spine bones nose->tail, wing bones for rays), skin weights by position,
    and a looping 'Swim' action. Returns the armature object."""
    L = spec["length"]
    style = swim_style(spec)
    nb = 10 if style == "eel" else 6
    y0, y1 = -0.5 * L, 0.62 * L                      # spine runs from the nose to the tail fin
    arm_data = bpy.data.armatures.new(spec["file"] + "_Rig")
    arm = bpy.data.objects.new(spec["file"] + "_Rig", arm_data)
    bpy.context.scene.collection.objects.link(arm)
    for o in bpy.context.scene.objects: o.select_set(False)
    arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    names, prev = [], None
    for j in range(nb):
        bone = arm_data.edit_bones.new(f"Spine{j}")
        bone.head = (0, y0 + (y1 - y0) * j / nb, 0)
        bone.tail = (0, y0 + (y1 - y0) * (j + 1) / nb, 0)
        bone.roll = 0
        if prev: bone.parent = prev; bone.use_connect = True
        prev = bone; names.append(bone.name)
    wing = []
    if style == "ray":
        for side, sx in (("L", 1), ("R", -1)):
            parent = arm_data.edit_bones["Spine1"]
            b1 = arm_data.edit_bones.new(f"Wing{side}1"); b1.head = (0, -0.15 * L, 0); b1.tail = (sx * 0.15 * L, -0.15 * L, 0); b1.parent = parent
            b2 = arm_data.edit_bones.new(f"Wing{side}2"); b2.head = b1.tail; b2.tail = (sx * 0.32 * L, -0.15 * L, 0); b2.parent = b1; b2.use_connect = True
            wing += [(b1.name, sx, 1), (b2.name, sx, 2)]
    bpy.ops.object.mode_set(mode="OBJECT")

    # skin weights from vertex position
    groups = {n: ob.vertex_groups.new(name=n) for n in names + [w[0] for w in wing]}
    seg = (y1 - y0) / nb
    for v in ob.data.vertices:
        x, y = v.co.x, v.co.y
        u = (y - y0) / seg - 0.5
        ws = {}
        for j in range(nb):
            w = max(0.0, 1.0 - abs(u - j))
            if w > 0: ws[names[j]] = w
        if not ws: ws[names[0 if u < 0 else nb - 1]] = 1.0
        if wing:
            r = abs(x) / (0.5 * spec.get("width_m", L * 0.5))
            sidec = 1 if x > 0 else -1
            for wn, sx, level in wing:
                if sx != sidec: continue
                if level == 1: ws[wn] = max(0.0, min(1.0, (abs(x) / L - 0.05) / 0.12)) * 1.5
                else: ws[wn] = max(0.0, min(1.0, (abs(x) / L - 0.17) / 0.12)) * 2.5
        tot = sum(ws.values())
        for n, w in ws.items(): groups[n].add([v.index], w / tot, "REPLACE")
    mod = ob.modifiers.new("Armature", "ARMATURE"); mod.object = arm
    ob.parent = arm

    # looping swim action
    arm.animation_data_create()
    act = bpy.data.actions.new(spec["file"] + "|Swim"); arm.animation_data.action = act
    for pb in arm.pose.bones: pb.rotation_mode = "XYZ"
    amp = {"fish": [1, 2, 4, 7, 11, 15], "reef": [0, 0, 1, 3, 8, 14],
           "eel": [4, 6, 7, 8, 9, 10, 11, 12, 13, 14], "ray": [0, 1, 2, 4, 7, 10]}[style]
    phase = {"fish": 0.55, "reef": 0.5, "eel": 0.75, "ray": 0.6}[style]
    for f in range(0, SWIM_FRAMES + 1, 2):
        a = 2 * math.pi * f / SWIM_FRAMES
        for j, n in enumerate(names):
            pb = arm.pose.bones[n]
            ang = math.radians(amp[j]) * math.sin(a - j * phase)
            pb.rotation_euler = (ang, 0, 0) if spec.get("undulate") == "vertical" else (0, 0, ang)
            pb.keyframe_insert("rotation_euler", frame=f + 1)
        for wn, sx, level in wing:
            pb = arm.pose.bones[wn]
            pb.rotation_euler = (0, math.radians(18 if level == 1 else 14) * sx * math.sin(a - (level - 1) * 0.9), 0)
            pb.keyframe_insert("rotation_euler", frame=f + 1)
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, SWIM_FRAMES + 1
    return arm

# ================================================================= BUILD + EXPORT
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def make_material(img):
    mat = bpy.data.materials.new("FishPalette")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = img; tex.interpolation = "Linear"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.55
    return mat

def orient_outward(bm):
    """Make every separate part face outwards: fix its winding, then flip it if its volume is negative (inside-out)."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    seen = set()
    for f0 in bm.faces:
        if f0 in seen: continue
        stack, isl = [f0], []; seen.add(f0)
        while stack:
            f = stack.pop(); isl.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g not in seen: seen.add(g); stack.append(g)
        c = sum((v.co for f in isl for v in f.verts), Vector()) / max(1, sum(len(f.verts) for f in isl))
        vol = 0.0
        for f in isl:
            vs = [v.co - c for v in f.verts]
            for i in range(1, len(vs) - 1): vol += vs[0].dot(vs[i].cross(vs[i + 1]))
        if vol < 0: bmesh.ops.reverse_faces(bm, faces=isl)

def build_all():
    clear_scene()
    built = []
    layouts = []
    only = None
    if "--only" in sys.argv: only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    for fn in SPECIES:
        spec, col, extra = fn()
        if only and spec["file"] not in only: continue
        L = spec["length"]
        b = Builder(L)
        if spec.get("stations"): build_body(b, spec, col, rings=spec.get("rings", 30))
        extra(b)
        # make every part face outwards: mirrored tubes/legs were built inside-out and vanished with back-face culling
        keep = {f: dict(zip(f.verts, c)) for f, c in b.body.items()}      # body texture corners, by vertex
        orient_outward(b.bm)
        for f, m in keep.items():
            if f.is_valid: b.body[f] = [m[v] for v in f.verts]                  # re-order after any flip
        if TOON:
            gt = GILL_T.get(spec["file"]) if spec["file"] in GILL_T else spec.get("gill_t_line")
            if gt: gill_line(b, spec, gt)
            b.cel_shade()
            b.outline(0.007 * L)
        layouts.append(skin_layout(b, spec))
        bmesh.ops.triangulate(b.bm, faces=b.bm.faces[:])
        me = bpy.data.meshes.new(spec["file"])
        b.bm.to_mesh(me); b.bm.free()
        ob = bpy.data.objects.new(spec["file"], me)
        bpy.context.scene.collection.objects.link(ob)
        rig(ob, spec)
        built.append((spec, ob))
    # paint every fish's skin (scale pattern) with the system Python (cairo), then give each fish its own material
    json.dump(layouts, open(os.path.join(OUT, "_skins.json"), "w"))
    import subprocess
    style = sys.argv[sys.argv.index("--style"):sys.argv.index("--style") + 2] if "--style" in sys.argv else []
    subprocess.run(["python3", os.path.join(HERE, "paint_scales.py"), os.path.join(OUT, "_skins.json"), OUT] + style, check=True)
    os.remove(os.path.join(OUT, "_skins.json"))
    mat = None
    for spec, ob in built:
        img = bpy.data.images.load(os.path.join(OUT, spec["file"] + "_Skin.png"))
        m = make_material(img); m.name = spec["file"] + "_Skin"
        ob.data.materials.append(m)
    return built, mat

def export(built):
    meta = []
    coll = bpy.context.scene.collection
    for spec, ob in built:          # export each fish alone: animation baking evaluates the whole scene
        coll.objects.unlink(ob); coll.objects.unlink(ob.parent)
    for spec, ob in built:
        coll.objects.link(ob.parent); coll.objects.link(ob)
        for o in bpy.context.scene.objects: o.select_set(False)
        arm = ob.parent
        ob.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
        arm.animation_data.action = bpy.data.actions[arm.name.replace("_Rig", "") + "_Swim"] if False else arm.animation_data.action
        if "--noexport" not in sys.argv:
          bpy.ops.export_scene.fbx(filepath=os.path.join(OUT, spec["file"] + ".fbx"), use_selection=True,
                                 object_types={"ARMATURE", "MESH"}, path_mode="COPY", embed_textures=False,
                                 apply_scale_options="FBX_SCALE_UNITS", axis_forward="-Z", axis_up="Y",
                                 add_leaf_bones=False, primary_bone_axis="Y", secondary_bone_axis="X",
                                 bake_anim=True, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=False,
                                 bake_anim_force_startend_keying=True, bake_anim_simplify_factor=0.0)
          bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, spec["file"] + ".glb"), use_selection=True,
                                  export_format="GLB", export_animations=True)
        reg, hab = HAND_REGIONS.get(spec["file"], (spec.get("regions", []), spec.get("habitat", "marine")))
        meta.append(dict(name=spec["name"], file=spec["file"], latin=spec["latin"], lengthMeters=spec["length"],
                         regions=reg, habitat=hab,
                         triangles=len(ob.data.polygons), scales=spec["scales"], idFeatures=spec["features"],
                         body=spec.get("body", "")))
        coll.objects.unlink(ob); coll.objects.unlink(ob.parent)
    for spec, ob in built:
        coll.objects.link(ob.parent); coll.objects.link(ob)
    json.dump(meta, open(os.path.join(OUT, "FishModels.json"), "w"), indent=2)
    return meta

def render(built, outdir):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.samples = 16; sc.cycles.transparent_max_bounces = 16; sc.cycles.device = "CPU"; sc.cycles.use_denoising = False; sc.view_settings.view_transform = "Standard"
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = (600, 280) if '--small' in sys.argv else (900, 420)
    world = bpy.data.worlds.new("W"); sc.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.85, 0.9, 0.95, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.75
    def sun(name, direction, energy):
        o = bpy.data.objects.new(name, bpy.data.lights.new(name, "SUN")); sc.collection.objects.link(o)
        o.data.energy = energy
        o.rotation_euler = (-Vector(direction)).to_track_quat("-Z", "Y").to_euler()
    sun("Key", (1, -0.4, 1.0), 2.2)      # from the viewer's side, above
    sun("Fill", (1, 0.3, -0.7), 0.7)     # lifts the belly and lower fins
    sun("Rim", (-1, 0.5, 0.6), 0.6)
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam")); sc.collection.objects.link(cam); sc.camera = cam
    def unlit(img):
        rmat = bpy.data.materials.new("Unlit_" + img.name); rmat.use_nodes = True
        nt = rmat.node_tree; nt.nodes.clear()
        tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = img; tex.interpolation = "Linear"
        em = nt.nodes.new("ShaderNodeEmission"); out = nt.nodes.new("ShaderNodeOutputMaterial")
        geo = nt.nodes.new("ShaderNodeNewGeometry"); tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(tex.outputs["Color"], em.inputs["Color"])
        nt.links.new(geo.outputs["Backfacing"], mix.inputs[0])       # back faces see-through = engine back-face culling
        nt.links.new(em.outputs[0], mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs[0])
        rmat.use_backface_culling = True
        return rmat
    for spec, ob in built:
        ob.data.materials[0] = unlit(ob.data.materials[0].node_tree.nodes["Image Texture"].image)
    for spec, ob in built:
        ob.parent.data.pose_position = "REST"
    want = sys.argv[sys.argv.index("--views") + 1].split(",") if "--views" in sys.argv else ["side", "threequarter"]
    for spec, ob in built:
        for o in built: o[1].hide_render = (o[1] is not ob)
        L = max(spec["length"], max(ob.dimensions) * 0.92)
        if ob.dimensions.z > ob.dimensions.y * 0.8: L = max(ob.dimensions) * 1.9          # upright things: step back
        cam.data.clip_start = L * 0.01; cam.data.clip_end = L * 20
        views = {"side": ((L * 2.2, 0, 0.02 * L), (math.radians(90), 0, math.radians(90)), "ORTHO"),
                 "threequarter": ((L * 1.4, -L * 1.1, L * 0.55), None, "PERSP")}
        for vname, (loc, rot, kind) in views.items():
            if vname not in want: continue
            cam.data.type = kind
            bb = [ob.matrix_world @ Vector(cn) for cn in ob.bound_box]
            ctr = sum(bb, Vector()) / 8
            cam.location = Vector(loc) + Vector((0, ctr.y, ctr.z))
            if kind == "ORTHO":
                cam.data.ortho_scale = L * 1.35
                cam.rotation_euler = rot
            else:
                cam.data.lens = 50
                bb = [ob.matrix_world @ Vector(cn) for cn in ob.bound_box]
                ctr = sum(bb, Vector()) / 8
                cam.location = Vector(loc) + ctr
                d = ctr + Vector((0, 0.05 * L, 0)) - cam.location
                cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
            sc.render.filepath = os.path.join(outdir, f"{spec['file']}_{vname}.png")
            bpy.ops.render.render(write_still=True)

if not globals().get("FISHGEN_LIB"):
  built, mat = build_all()
  meta = export(built)
  if "--noexport" not in sys.argv:
      bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "LowPolyFish.blend"))
  if "--render" in sys.argv:
      os.makedirs(os.path.join(OUT, "renders"), exist_ok=True)
      render(built, os.path.join(OUT, "renders"))
  print("DONE", [(m["file"], m["triangles"]) for m in meta])
