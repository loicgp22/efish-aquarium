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
PAL_SIZE = 32
palette = {}          # hex -> index
def pal_uv(hexcol):
    if hexcol not in palette:
        palette[hexcol] = len(palette)
    i = palette[hexcol]
    px, py = i % PAL_SIZE, i // PAL_SIZE
    return ((px + 0.5) / PAL_SIZE, (py + 0.5) / PAL_SIZE)

def hex2rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]

# ---------------------------------------------------------------- helpers
def lerp_profile(stations, t):
    """stations: list of (t, top, bot, w). Linear interpolation."""
    for a, b in zip(stations, stations[1:]):
        if a[0] <= t <= b[0]:
            k = 0 if b[0] == a[0] else (t - a[0]) / (b[0] - a[0])
            return [a[i] + (b[i] - a[i]) * k for i in range(1, 4)]
    return list(stations[-1][1:])

class Builder:
    """Collects geometry for one species into a single bmesh with palette UVs."""
    def __init__(self, L):
        self.L = L
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UVMap")

    def face(self, verts, color):
        f = self.bm.faces.new(verts)
        u = pal_uv(color)
        for loop in f.loops:
            loop[self.uv].uv = u
        return f

    def P(self, t, z, x=0.0):
        """Body coordinates (t along body 0 nose..1 tail, z up, x side) in L units -> world."""
        return Vector((x * self.L, (t - 0.5) * self.L, z * self.L))

def build_body(b, spec, color_fn, rings=24, around=12):
    st = spec["stations"]
    p = spec.get("roundness", 1.0)
    ts = [i / (rings - 1) for i in range(rings)]
    ring_verts = []
    for t in ts:
        top, bot, w = lerp_profile(st, t)
        zc, hz = (top + bot) / 2, (top - bot) / 2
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
                b.face([r0[0], r1[(k + 1) % around], r1[k]], col)
            else:
                b.face([r0[k], r0[(k + 1) % around], r1[(k + 1) % around], r1[k]], col)
    # close the tail end
    last = ring_verts[-1]
    if len(last) > 2:
        b.face(list(reversed(last)), color_fn(1.0, 0.5, math.pi / 2, rings - 2, 0, rng))
    return ts

def surface_x(spec, t, z):
    top, bot, w = lerp_profile(spec["stations"], t)
    zc, hz = (top + bot) / 2, max((top - bot) / 2, 1e-6)
    q = max(0.0, 1 - ((z - zc) / hz) ** 2)
    return w * math.sqrt(q)

def body_top(spec, t):  return lerp_profile(spec["stations"], t)[0]
def body_bot(spec, t):  return lerp_profile(spec["stations"], t)[1]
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

def fin(b, pts, origin, u, v, color, thick=0.006, mirror=False):
    """Flat fin from a 2D outline (in L units) placed at origin (Vector, L units) in plane (u, v)."""
    u, v = Vector(u).normalized(), Vector(v).normalized()
    n = u.cross(v).normalized() * (thick / 2)
    sides = [1, -1] if mirror else [1]
    for sx in sides:
        o = Vector((origin[0] * sx, origin[1], origin[2]))
        uu = Vector((u.x * sx, u.y, u.z)); vv = Vector((v.x * sx, v.y, v.z)); nn = Vector((n.x * sx, n.y, n.z))
        front = [b.bm.verts.new(b.P(0, 0) * 0 + (o + uu * a + vv * c + nn) * b.L) for a, c in pts]
        back = [b.bm.verts.new((o + uu * a + vv * c - nn) * b.L) for a, c in pts]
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

def dorsal(b, spec, t0, pts, color, thick=0.006):
    """Fin on the back. pts = (distance back from t0, height above the body edge); follows the body's curve."""
    world = [(t0 + a - 0.5, body_top(spec, min(max(t0 + a, 0), 1)) + c) for a, c in pts]
    fin(b, world, Vector((0, 0, 0)), (0, 1, 0), (0, 0, 1), color, thick)

def anal(b, spec, t0, pts, color, thick=0.006):
    """Fin on the belly (anal/ventral midline). Same as dorsal, but hangs below the body edge."""
    world = [(t0 + a - 0.5, body_bot(spec, min(max(t0 + a, 0), 1)) - c) for a, c in pts]
    fin(b, list(reversed(world)), Vector((0, 0, 0)), (0, 1, 0), (0, 0, 1), color, thick)

def caudal(b, spec, pts, color, thick=0.006):
    fin(b, pts, Vector((0, 0.5, body_mid(spec, 1.0))), (0, 1, 0), (0, 0, 1), color, thick)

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
    for sx in (1, -1):
        x = surface_x(spec, t, z)
        center = Vector((sx * (x - r * 0.25), t - 0.5, z))
        ico(b, center, r, pupil if shark else iris)
        if not shark:
            ico(b, center + Vector((sx * r * 0.55, 0, 0)), r * 0.6, pupil)

def ico(b, center, r, color):
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=1, radius=r * b.L)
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
        stations=[(0,0.012,0.012,0),(0.05,0.06,-0.035,0.05),(0.12,0.095,-0.08,0.085),(0.25,0.12,-0.11,0.1),
                  (0.4,0.12,-0.105,0.095),(0.55,0.1,-0.085,0.075),(0.7,0.075,-0.06,0.05),(0.85,0.045,-0.035,0.028),(1,0.03,-0.025,0.015)],
        features=["3 rounded dorsal fins", "2 anal fins", "single chin barbel", "pale curved lateral line",
                  "square (truncate) tail", "upper jaw overhangs lower", "olive-brown with spots, pale belly",
                  "one gill cover per side", "small cycloid scales"],
        scales="cycloid (small, smooth-edged)")
    def col(t, v, th, i, k, rng):
        if 0.15 <= t <= 0.19 and 0.15 < v < 0.85: return "#4E4A2C"                   # gill cover edge
        lat = 0.62 if t < 0.35 else 0.5                                              # curved lateral line
        if abs(v - lat) < 0.07 and t > 0.17: return "#DCD5B5"
        if v > 0.35 and t > 0.08 and rng.random() < 0.28: return "#5A4628"           # spots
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
        stations=[(0,0,0,0),(0.06,0.05,-0.04,0.04),(0.15,0.08,-0.07,0.065),(0.3,0.09,-0.085,0.075),(0.45,0.085,-0.08,0.07),
                  (0.6,0.065,-0.06,0.05),(0.75,0.04,-0.038,0.03),(0.9,0.02,-0.02,0.02),(1,0.015,-0.015,0.022)],
        features=["2 widely separated dorsal fins", "5 finlets above and 5 below the tail stalk", "deeply forked tail",
                  "2 small keels on the tail stalk", "20-30 wavy black bars on a blue-green back", "silver-white belly",
                  "streamlined torpedo body", "one gill cover per side", "very small cycloid scales"],
        scales="cycloid (tiny, skin feels smooth)")
    def col(t, v, th, i, k, rng):
        if 0.16 <= t <= 0.2 and 0.2 < v < 0.8: return "#3B5A60"
        if v > 0.6 and t > 0.12:
            wave = int(t * 26 + (1 if k % 3 == 0 else 0)) % 2
            return "#151B22" if wave == 0 else "#2E7A78"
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
        stations=[(0,0.005,0.005,0),(0.05,0.04,-0.035,0.03),(0.13,0.075,-0.075,0.05),(0.3,0.095,-0.1,0.055),(0.45,0.09,-0.095,0.05),
                  (0.6,0.07,-0.07,0.04),(0.78,0.04,-0.04,0.025),(1,0.02,-0.02,0.012)],
        features=["single dorsal fin in the middle of the back", "pelvic fins below the dorsal fin", "forked tail",
                  "row of dark spots along the upper side", "blue-green back, bright silver sides",
                  "sharp keeled belly", "large eye", "one gill cover per side", "large, loose cycloid scales"],
        scales="cycloid (large, easily lost)")
    def col(t, v, th, i, k, rng):
        if 0.14 <= t <= 0.18 and 0.2 < v < 0.8: return "#8A9AA5"
        if 0.6 < v < 0.74 and 0.2 < t < 0.6 and i % 2 == 0: return "#14202C"           # dark spot row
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
        stations=[(0,0.022,0.022,0),(0.04,0.035,-0.012,0.025),(0.12,0.06,-0.06,0.04),(0.3,0.075,-0.075,0.045),(0.5,0.07,-0.07,0.042),
                  (0.7,0.05,-0.05,0.03),(0.88,0.03,-0.03,0.018),(1,0.018,-0.018,0.01)],
        features=["pointed snout that overhangs the lower jaw", "very long mouth reaching behind the eye",
                  "single small dorsal fin mid-body", "broad silver stripe along each side", "forked tail",
                  "slender, round body", "one gill cover per side", "large cycloid scales"],
        scales="cycloid (large, easily lost)")
    def col(t, v, th, i, k, rng):
        if t < 0.17 and 0.08 < v < 0.3: return "#2A2A2A"                               # long mouth line
        if 0.16 <= t <= 0.19 and 0.3 < v < 0.8: return "#7F96A0"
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
        stations=[(0,-0.012,-0.012,0),(0.05,0.018,-0.032,0.028),(0.12,0.05,-0.045,0.045),(0.25,0.065,-0.055,0.055),(0.45,0.065,-0.055,0.055),
                  (0.65,0.055,-0.045,0.045),(0.82,0.035,-0.03,0.03),(1,0.02,-0.02,0.015)],
        features=["long, round, torpedo body", "lower jaw sticks out past the upper jaw", "large fang-like teeth",
                  "2 small, widely separated dorsal fins", "dark bars on the upper sides", "black blotches on the lower rear side",
                  "forked tail with white tips", "one gill cover per side", "small cycloid scales"],
        scales="cycloid (small)")
    def col(t, v, th, i, k, rng):
        if 0.14 <= t <= 0.17 and 0.2 < v < 0.8: return "#5A6466"
        if band(v, 0.6, 0.86) and 0.22 < t < 0.88 and i % 2 == 0: return "#384446"     # dark bars
        if band(v, 0.15, 0.45) and t > 0.5 and rng.random() < 0.14: return "#111517"   # blotches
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
        stations=[(0,0,0,0),(0.02,0.08,-0.03,0.03),(0.06,0.14,-0.06,0.05),(0.15,0.15,-0.09,0.065),(0.3,0.13,-0.1,0.065),
                  (0.5,0.1,-0.085,0.055),(0.7,0.07,-0.06,0.04),(0.88,0.04,-0.035,0.025),(1,0.025,-0.02,0.015)],
        features=["steep, blunt forehead (bull males)", "one very long dorsal fin from head almost to tail",
                  "long anal fin on the rear half", "deeply forked tail", "gold-yellow sides with blue-green back",
                  "small blue spots", "flattened (compressed) body", "one gill cover per side", "tiny cycloid scales"],
        scales="cycloid (tiny)")
    def col(t, v, th, i, k, rng):
        if 0.15 <= t <= 0.18 and 0.2 < v < 0.75: return "#A88A22"
        if band(v, 0.3, 0.78) and t > 0.15 and rng.random() < 0.15: return "#2F6FB0"   # blue spots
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
        stations=[(0,0,0,0),(0.05,0.05,-0.04,0.045),(0.14,0.11,-0.1,0.1),(0.3,0.135,-0.125,0.12),(0.45,0.125,-0.115,0.11),
                  (0.6,0.095,-0.09,0.085),(0.75,0.055,-0.05,0.05),(0.9,0.022,-0.02,0.025),(1,0.015,-0.015,0.03)],
        features=["2 dorsal fins close together", "8-10 yellow finlets above and 7-9 below the tail stalk",
                  "short pectoral fins", "stiff crescent-shaped tail", "keel on each side of the tail stalk",
                  "very deep, round torpedo body", "dark navy back, silver belly with pale spots", "one gill cover per side",
                  "tiny cycloid scales, bigger ones on the 'corselet' behind the head"],
        scales="cycloid (tiny; a corselet of larger scales behind the head)")
    def col(t, v, th, i, k, rng):
        if 0.15 <= t <= 0.18 and 0.25 < v < 0.75: return "#4A5464"
        if band(v, 0.1, 0.42) and t > 0.35 and (i + k) % 3 == 0: return "#EDF0F2"       # pale spots/bars on lower flank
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
        stations=[(0,0.004,0.004,0),(0.04,0.04,-0.03,0.04),(0.12,0.09,-0.075,0.09),(0.28,0.12,-0.1,0.115),(0.42,0.12,-0.1,0.11),
                  (0.58,0.09,-0.07,0.08),(0.75,0.05,-0.04,0.045),(0.9,0.025,-0.02,0.028),(1,0.02,-0.02,0.035)],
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
        stations=[(0,-0.035,-0.035,0),(0.04,0.03,-0.06,0.035),(0.12,0.11,-0.08,0.07),(0.25,0.13,-0.09,0.08),(0.4,0.125,-0.085,0.075),
                  (0.58,0.1,-0.07,0.06),(0.76,0.06,-0.045,0.035),(0.9,0.035,-0.03,0.02),(1,0.025,-0.025,0.012)],
        features=["2 long barbels under the chin", "steep, almost vertical head profile", "eyes set high on the head",
                  "2 separate dorsal fins", "forked tail", "pink-red body with a paler belly", "small mouth low on the head",
                  "one gill cover per side", "large ctenoid scales"],
        scales="ctenoid (large, with tiny teeth on the rear edge)")
    def col(t, v, th, i, k, rng):
        if 0.17 <= t <= 0.2 and 0.2 < v < 0.85: return "#A8463A"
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
        stations=[(0,-0.01,-0.01,0),(0.04,0.06,-0.05,0.03),(0.1,0.15,-0.1,0.05),(0.22,0.2,-0.15,0.06),(0.38,0.2,-0.15,0.06),
                  (0.55,0.16,-0.12,0.05),(0.72,0.1,-0.07,0.035),(0.88,0.05,-0.035,0.02),(1,0.035,-0.03,0.012)],
        features=["gold band between the eyes", "dark blotch at the top of the gill cover", "deep, oval, flattened body",
                  "one long dorsal fin (spiny front, soft back)", "forked tail with a dark edge",
                  "silver-grey with faint lengthwise lines", "one gill cover per side", "ctenoid scales"],
        scales="ctenoid (rough-edged)")
    def col(t, v, th, i, k, rng):
        if 0.06 <= t <= 0.13 and v > 0.86: return "#E3B23C"                             # gold bar between eyes
        if 0.16 <= t <= 0.21 and band(v, 0.6, 0.82): return "#2E3236"                   # gill blotch
        if 0.16 <= t <= 0.19 and 0.2 < v < 0.85: return "#6E777C"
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
        stations=[(0,0,0,0),(0.05,0.07,-0.05,0.05),(0.15,0.15,-0.12,0.09),(0.32,0.19,-0.15,0.1),(0.5,0.18,-0.14,0.095),
                  (0.68,0.13,-0.1,0.07),(0.84,0.08,-0.06,0.045),(1,0.06,-0.05,0.03)],
        features=["3 white bars (head, middle, tail stalk) edged in black", "bright orange body",
                  "orange fins with black edges", "rounded tail", "notched dorsal fin (spiny + soft)",
                  "short, oval body", "one gill cover per side", "small ctenoid scales"],
        scales="ctenoid (small)")
    bars = [(0.16, 0.25), (0.45, 0.56), (0.86, 0.97)]
    def col(t, v, th, i, k, rng):
        for a, c in bars:
            if a <= t <= c: return "#FAFAF5"
            if a - 0.045 <= t < a or c < t <= c + 0.045: return "#151515"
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
        stations=[(0,0,0,0),(0.04,0.08,-0.05,0.025),(0.12,0.18,-0.14,0.05),(0.3,0.24,-0.2,0.06),(0.5,0.23,-0.19,0.055),
                  (0.68,0.16,-0.13,0.045),(0.84,0.08,-0.06,0.025),(1,0.045,-0.04,0.014)],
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

# ================================================================= BUILD + EXPORT
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def make_material(img):
    mat = bpy.data.materials.new("FishPalette")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = img; tex.interpolation = "Closest"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.55
    return mat

def build_all():
    clear_scene()
    built = []
    for fn in SPECIES:
        spec, col, extra = fn()
        L = spec["length"]
        b = Builder(L)
        build_body(b, spec, col)
        extra(b)
        bmesh.ops.triangulate(b.bm, faces=b.bm.faces[:])
        me = bpy.data.meshes.new(spec["file"])
        b.bm.to_mesh(me); b.bm.free()
        ob = bpy.data.objects.new(spec["file"], me)
        bpy.context.scene.collection.objects.link(ob)
        built.append((spec, ob))
    # palette image (shared)
    img = bpy.data.images.new("FishPalette", PAL_SIZE, PAL_SIZE, alpha=False)
    px = [0.0] * (PAL_SIZE * PAL_SIZE * 4)
    for hexcol, i in palette.items():
        r, g, bb = hex2rgb(hexcol)
        x, y = i % PAL_SIZE, i // PAL_SIZE
        o = (y * PAL_SIZE + x) * 4
        px[o:o + 4] = [r, g, bb, 1.0]
    img.pixels = px
    img.filepath_raw = os.path.join(OUT, "FishPalette.png"); img.file_format = "PNG"; img.save()
    mat = make_material(img)
    for spec, ob in built:
        ob.data.materials.append(mat)
    return built, mat

def export(built):
    meta = []
    for spec, ob in built:
        for o in bpy.context.scene.objects: o.select_set(False)
        ob.select_set(True); bpy.context.view_layer.objects.active = ob
        ob.location = (0, 0, 0)
        bpy.ops.export_scene.fbx(filepath=os.path.join(OUT, spec["file"] + ".fbx"), use_selection=True,
                                 path_mode="COPY", embed_textures=False, apply_scale_options="FBX_SCALE_UNITS",
                                 axis_forward="-Z", axis_up="Y", bake_space_transform=True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, spec["file"] + ".glb"), use_selection=True,
                                  export_format="GLB")
        meta.append(dict(name=spec["name"], file=spec["file"], latin=spec["latin"], lengthMeters=spec["length"],
                         triangles=len(ob.data.polygons), scales=spec["scales"], idFeatures=spec["features"]))
    json.dump(meta, open(os.path.join(OUT, "FishModels.json"), "w"), indent=2)
    return meta

def render(built, outdir):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.samples = 32; sc.cycles.device = "CPU"; sc.cycles.use_denoising = False; sc.view_settings.view_transform = "Standard"
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = 900, 420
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
    for spec, ob in built:
        for o in built: o[1].hide_render = (o[1] is not ob)
        L = spec["length"]
        views = {"side": ((L * 2.2, 0, 0.02 * L), (math.radians(90), 0, math.radians(90)), "ORTHO"),
                 "threequarter": ((L * 1.4, -L * 1.1, L * 0.55), None, "PERSP")}
        for vname, (loc, rot, kind) in views.items():
            cam.data.type = kind
            cam.location = loc
            if kind == "ORTHO":
                cam.data.ortho_scale = L * 1.35
                cam.rotation_euler = rot
            else:
                cam.data.lens = 50
                d = Vector((0, 0.05 * L, 0)) - Vector(loc)
                cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
            sc.render.filepath = os.path.join(outdir, f"{spec['file']}_{vname}.png")
            bpy.ops.render.render(write_still=True)

built, mat = build_all()
meta = export(built)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "LowPolyFish.blend"))
if "--render" in sys.argv:
    os.makedirs(os.path.join(OUT, "renders"), exist_ok=True)
    render(built, os.path.join(OUT, "renders"))
print("DONE", [(m["file"], m["triangles"]) for m in meta])
