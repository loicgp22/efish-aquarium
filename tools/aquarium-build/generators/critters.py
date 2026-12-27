"""
Keystone and other non-fish species for the Virtual Aquarium, in the same cartoon style as the fish
(cel shading, ink outline, painted skin texture, armature + looping animation).
Run: blender -b -P critters.py -- <outdir> <critters.json> [--render --views side --small --only Key1,Key2]
Uses fishgen.py as a library (Builder, build_body, fin, cone, ico, eye, export, render...).
"""
import os, sys, json, re, math
HERE = os.path.dirname(os.path.abspath(__file__))
FISHGEN_LIB = True
exec(open(os.path.join(HERE, "fishgen.py")).read())
from mathutils import Vector, Matrix

DATA = json.load(open(sys.argv[sys.argv.index("--") + 2]))["critters"]

def fname(c):
    return "".join(w.capitalize() for w in re.split(r"[^A-Za-z]+", c["name"].split("(")[0]) if w)

# ------------------------------------------------------------------ extra geometry helpers (L units)
def tube(b, pts, radii, color, segs=6, cap=True, squash=(1.0, 1.0)):
    """A bent tube through pts with a radius per point (arms, legs, stalks, roots, tentacles)."""
    pts = [Vector(p) for p in pts]
    rings = []
    ref = Vector((0, 0, 1))
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if abs(d.dot(ref)) > 0.95: ref = Vector((1, 0, 0))
        a = d.cross(ref).normalized(); c = d.cross(a).normalized()
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        rings.append([b.bm.verts.new((p + (a * math.cos(2 * math.pi * k / segs) * squash[0] + c * math.sin(2 * math.pi * k / segs) * squash[1]) * r) * b.L)
                      for k in range(segs)])
    for i in range(len(rings) - 1):
        for k in range(segs):
            b.face([rings[i][k], rings[i][(k + 1) % segs], rings[i + 1][(k + 1) % segs], rings[i + 1][k]], color)
    if cap:
        b.face(list(reversed(rings[0])), color); b.face(rings[-1], color)

def vlathe(b, prof, color, segs=12, center=(0, 0), squash=(1, 1), open_top=False, colfn=None):
    """Upright shape from a profile [(z, radius)] (sponges, anemones, jellyfish bells, shells)."""
    rings = []
    for z, r in prof:
        rings.append([b.bm.verts.new(Vector((center[0] + r * squash[0] * math.cos(2 * math.pi * k / segs),
                                              center[1] + r * squash[1] * math.sin(2 * math.pi * k / segs), z)) * b.L) for k in range(segs)])
    for i in range(len(rings) - 1):
        for k in range(segs):
            cc = colfn(i / max(1, len(rings) - 2), k / segs) if colfn else color
            b.face([rings[i][k], rings[i][(k + 1) % segs], rings[i + 1][(k + 1) % segs], rings[i + 1][k]], cc)
    b.face(list(reversed(rings[0])), color)
    if not open_top: b.face(rings[-1], colfn(1, 0) if colfn else color)
    return rings

def blob(b, center, r, color, scale=(1, 1, 1), sub=1):
    """Squashed icosphere."""
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1)
    vmap = {}
    for vv in tmp.verts:
        co = Vector((vv.co.x * scale[0], vv.co.y * scale[1], vv.co.z * scale[2])) * r + Vector(center)
        vmap[vv] = b.bm.verts.new(co * b.L)
    for f in tmp.faces: b.face([vmap[vv] for vv in f.verts], color)
    tmp.free()

def flap(b, pts, origin, color, axis="h", mirror=True, thick=0.012):
    """Flat flipper or wing: axis 'h' = lies flat (horizontal), 'v' = upright like a fish fin.
    A flipper placed on the left (origin x < 0) points left, not across the body to the right;
    a one-sided outline on the centre line (a tail or bill) runs along the body, spreading to both sides."""
    if axis == "h":
        if not mirror and origin[0] < 0:
            fin(b, pts, Vector(origin), (-1, 0, 0), (0, 1, 0), color, thick, mirror=False, rays=False); return
        if not mirror and origin[0] == 0 and min(a for a, c in pts) >= 0:
            fin(b, pts, Vector(origin), (0, 1 if origin[1] >= 0 else -1, 0), (1, 0, 0), color, thick, mirror=False, rays=False); return
        fin(b, pts, Vector(origin), (1, 0, 0), (0, 1, 0), color, thick, mirror=mirror, rays=False)
    else: fin(b, pts, Vector(origin), (0, 1, 0), (0, 0, 1), color, thick, mirror=mirror, rays=False)

def st(prof, length=1.0):
    """Stations from (t, top, bottom, half width) tuples."""
    return [(t, a, c, w) for t, a, c, w in prof]

def base_spec(c, **kw):
    spec = dict(name=c["name"], file=fname(c), latin=c["latin"], length=c["lengthMeters"], roundness=1.0,
                features=c["idFeatures"], scales=kw.pop("scales", ""), regions=c.get("regions", []),
                habitat=c.get("habitat", "marine"), body=c["plan"], lateral=False, rigmode=kw.pop("rigmode", "bob"), stations=None)
    spec.update(kw)
    return spec

# ------------------------------------------------------------------ body plans
def p_plankton(c):          # diatoms, magnified: a chain of glassy pill boxes and a few round cells
    spec = base_spec(c, rigmode="drift", scales="skin")
    def extra(b):
        for i in range(5):
            x = -0.4 + i * 0.2
            tube(b, [(0, x - 0.08, 0.0), (0, x + 0.08, 0.0)], 0.16, "#C9B24A", segs=8)
            tube(b, [(0, x - 0.09, 0.0), (0, x - 0.07, 0.0)], 0.17, "#E8E2B0", segs=8)
        for p, r in (((0.25, 0.1, 0.25), 0.13), ((-0.22, -0.2, -0.2), 0.1), ((0.2, -0.3, -0.15), 0.08)):
            blob(b, p, r, "#5F9E3A")
    return spec, None, extra

def p_copepod(c):
    spec = base_spec(c, rigmode="drift", scales="skin",
                     stations=[(0, 0.02, -0.02, 0.02), (0.1, 0.12, -0.1, 0.12), (0.35, 0.14, -0.1, 0.14), (0.6, 0.09, -0.07, 0.08), (0.8, 0.04, -0.04, 0.035), (1, 0.025, -0.02, 0.02)])
    col = lambda t, v, th, i, k, rng: "#E89A5A" if not pat_bars(t, v, 9, 0.18, 1, 0) else "#C9733C"
    def extra(b):
        for sx in (1, -1):
            tube(b, [(sx * 0.05, -0.35, 0.05), (sx * 0.4, -0.4, 0.08), (sx * 0.85, -0.25, 0.02)], [0.02, 0.012, 0.004], "#C9733C", 4)
            tube(b, [(sx * 0.02, 0.45, 0), (sx * 0.12, 0.65, -0.03)], [0.012, 0.004], "#C9733C", 4)
            for j in range(4):
                tube(b, [(sx * 0.05, -0.15 + j * 0.08, -0.08), (sx * 0.14, -0.1 + j * 0.08, -0.2)], [0.012, 0.004], "#D98A50", 4)
        blob(b, (0, -0.42, 0.06), 0.035, "#C42020")
    return spec, col, extra

def p_shrimp(c, claws=False):
    col0 = c.get("color", "#F08A7A")
    spec = base_spec(c, rigmode="fish", scales="skin",
                     stations=[(0, 0.02, -0.02, 0.02), (0.08, 0.06, -0.05, 0.05), (0.3, 0.075, -0.07, 0.07), (0.55, 0.06, -0.06, 0.055), (0.8, 0.04, -0.035, 0.035), (0.95, 0.03, -0.02, 0.025), (1, 0.02, -0.015, 0.02)])
    def col(t, v, th, i, k, rng):
        if pat_spots(t, th, 0.05, 0.6, 21, 0.2, 0.3) and v > 0.3: return "#C2303A"
        if c.get("bands") and pat_bars(t, v, 10, 0.35, 3, 0) and t > 0.2: return "#E8C84A"
        if pat_bars(t, v, 9, 0.12, 3, 0) and t > 0.3: return toon_shadow(col0)
        return col0 if v > 0.35 else "#F7D8CE"
    def extra(b):
        for sx in (1, -1):
            tube(b, [(sx * 0.03, -0.45, 0.04), (sx * 0.12, -0.55, 0.06)], 0.012, INK, 4)
            blob(b, (sx * 0.12, -0.55, 0.06), 0.035, INK)
            tube(b, [(sx * 0.02, -0.48, 0.02), (sx * 0.2, -0.9, 0.12), (sx * 0.35, -1.1, 0.05)], [0.01, 0.006, 0.003], col0, 4)
            for j in range(6 if not claws else 4):
                tube(b, [(sx * 0.04, -0.25 + j * 0.08, -0.05), (sx * 0.1, -0.22 + j * 0.08, -0.13), (sx * 0.12, -0.2 + j * 0.08, -0.2)], [0.012, 0.008, 0.004], col0, 4)
            if claws:
                tube(b, [(sx * 0.06, -0.35, -0.02), (sx * 0.15, -0.55, 0.0), (sx * 0.12, -0.75, 0.0)], [0.025, 0.03, 0.03], col0, 6)
                blob(b, (sx * 0.12, -0.82, 0.0), 0.07, col0, (0.6, 1.2, 0.45))
                blob(b, (sx * 0.12, -0.9, 0.0), 0.025, "#F0EEE6")
        fin(b, [(-0.02, 0.02), (0.12, 0.09), (0.16, 0.0), (0.12, -0.09), (-0.02, -0.02)], Vector((0, 0.48, 0)), (0, 1, 0), (1, 0, 0), col0, 0.008, rays=True)
    return spec, col, extra

def p_crayfish(c): return p_shrimp(c, claws=True)

def p_kelp(c):              # tall stipe with blades and gas floats, holdfast at the bottom
    spec = base_spec(c, rigmode="sway")
    def extra(b):
        rng = random.Random(1)
        for s_ in range(3):
            x0, y0 = (s_ - 1) * 0.04, (s_ % 2) * 0.03
            pts = [(x0 + 0.015 * math.sin(z * 9 + s_), y0 + 0.01 * math.cos(z * 7), z) for z in [j / 10 for j in range(11)]]
            pts = [(x, y, z * (0.85 + 0.15 * s_ / 2)) for x, y, z in pts]
            tube(b, pts, 0.006, "#7A5A22", 5)
            for j in range(2, 11):
                x, y, z = pts[j]
                side = 1 if j % 2 else -1
                blob(b, (x + side * 0.01, y, z), 0.012, "#A8862E")
                fin(b, [(0, -0.01), (0.03, 0.02), (0.09, 0.025), (0.14, 0.0), (0.09, -0.02), (0.03, -0.02)],
                    Vector((x + side * 0.012, y, z)), (side, 0, 0.35), (0, 0, 1), "#B08A2A", 0.003, rays=True)
        for j in range(8):
            a = 2 * math.pi * j / 8
            tube(b, [(0, 0, 0.02), (0.06 * math.cos(a), 0.06 * math.sin(a), -0.005)], [0.01, 0.004], "#5A4018", 4)
    return spec, None, extra

def p_seagrass(c):
    col0 = c.get("color", "#4E8A3A")
    spec = base_spec(c, rigmode="sway")
    def extra(b):
        rng = random.Random(c["key"])
        for j in range(14):
            x, y = rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25)
            h = rng.uniform(0.5, 1.0); lean = rng.uniform(-0.15, 0.15)
            pts = [(0, -0.008), (0.3 * h, -0.009), (0.7 * h, -0.006), (h, 0.0), (0.7 * h, 0.012), (0.3 * h, 0.011), (0, 0.008)]
            a = rng.uniform(0, math.pi)
            fin(b, pts, Vector((x, y, 0)), (lean, 0, 1), (math.cos(a), math.sin(a), 0), col0 if j % 3 else toon_light(col0), 0.002, rays=False)
    return spec, None, extra

def p_mangrove(c):
    spec = base_spec(c, rigmode="bob")
    def extra(b):
        tube(b, [(0, 0, 0.25), (0, 0, 0.75)], [0.035, 0.025], "#6A5038", 6)
        for j in range(9):
            a = 2 * math.pi * j / 9
            pts = [(0.02 * math.cos(a), 0.02 * math.sin(a), 0.4), (0.15 * math.cos(a), 0.15 * math.sin(a), 0.38),
                   (0.26 * math.cos(a), 0.26 * math.sin(a), 0.18), (0.3 * math.cos(a), 0.3 * math.sin(a), 0.0)]
            tube(b, pts, [0.015, 0.012, 0.011, 0.012], "#7A6048", 5)
        rng = random.Random(3)
        for j in range(9):
            blob(b, (rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25), rng.uniform(0.72, 0.95)), rng.uniform(0.12, 0.17), "#3E7A34" if j % 2 else "#4E8E3A", (1, 1, 0.7))
        for j in range(5):
            x, y = rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2)
            cone(b, (x, y, 0.68), (x, y, 0.5), 0.008, "#7A8A2E", 4)
    return spec, None, extra

def p_coral(c):
    spec = base_spec(c, rigmode="bob")
    def extra(b):
        rng = random.Random(5)
        def branch(p, d, r, depth):
            end = Vector(p) + Vector(d) * (0.22 - depth * 0.03)
            col = "#C98A5A" if depth < 2 else "#E8B08A"
            tube(b, [p, tuple(end)], [r, r * 0.8], col, 5)
            if depth >= 3:
                blob(b, tuple(end), r * 0.9, "#F2D0B0"); return
            for _ in range(2 if depth else 3):
                nd = (Vector(d) + Vector((rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), rng.uniform(0.1, 0.5)))).normalized()
                branch(tuple(end), tuple(nd), r * 0.75, depth + 1)
        for j in range(3):
            a = 2 * math.pi * j / 3
            branch((0.05 * math.cos(a), 0.05 * math.sin(a), 0), (0.3 * math.cos(a), 0.3 * math.sin(a), 1), 0.035, 0)
        blob(b, (0, 0, 0.0), 0.12, "#B07A4E", (1.2, 1.2, 0.35))
    return spec, None, extra

def p_algae(c):
    spec = base_spec(c, rigmode="sway")
    def extra(b):
        rng = random.Random(7)
        for j in range(22):
            x, y = rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4)
            h = rng.uniform(0.15, 0.5)
            col = rng.choice(["#6A7A2A", "#8A6A2A", "#4E7A3A", "#A87A3A"])
            cone(b, (x, y, 0), (x + rng.uniform(-0.05, 0.05), y, h), rng.uniform(0.02, 0.05), col, 4)
        blob(b, (0, 0, 0), 0.4, "#5E6A3A", (1.1, 1.1, 0.12))
    return spec, None, extra

def p_fruittree(c):
    spec = base_spec(c, rigmode="bob")
    def extra(b):
        tube(b, [(0, 0, 0), (0.02, 0, 0.45), (0, 0.02, 0.7)], [0.05, 0.04, 0.03], "#5A4632", 6)
        for a in (0.3, 2.4, 4.2):
            tube(b, [(0, 0.02, 0.6), (0.25 * math.cos(a), 0.25 * math.sin(a), 0.82)], [0.02, 0.012], "#5A4632", 5)
        rng = random.Random(9)
        for j in range(10):
            blob(b, (rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(0.75, 1.0)), rng.uniform(0.12, 0.18), "#3E7034" if j % 2 else "#58883A", (1, 1, 0.75))
        for j in range(10):
            blob(b, (rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(0.62, 0.8)), 0.025, "#D8562A")
        for j in range(4):
            blob(b, (rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25), rng.uniform(0.05, 0.4)), 0.022, "#D8562A")   # falling fruit
    return spec, None, extra

def p_sponge(c):
    spec = base_spec(c, rigmode="bob")
    def extra(b):
        prof = [(0, 0.2), (0.15, 0.32), (0.5, 0.38), (0.85, 0.4), (1.0, 0.36)]
        vlathe(b, prof, "#9A4A32", 14, open_top=True, colfn=lambda z, a: "#9A4A32" if int(a * 14) % 2 else "#B0583A")
        vlathe(b, [(1.0, 0.36), (0.98, 0.3), (0.4, 0.26)], "#5A2A20", 14)
    return spec, None, extra

def p_branchsponge(c):
    spec = base_spec(c, rigmode="bob")
    def extra(b):
        rng = random.Random(11)
        for j in range(7):
            a = rng.uniform(0, 2 * math.pi); d = rng.uniform(0, 0.18); h = rng.uniform(0.5, 1.0)
            x, y = d * math.cos(a), d * math.sin(a)
            tube(b, [(x, y, 0), (x * 1.3, y * 1.3, h * 0.5), (x * 1.5 + 0.02, y * 1.5, h)], [0.06, 0.05, 0.04], "#5E8A3A", 6)
            blob(b, (x * 1.5 + 0.02, y * 1.5, h), 0.04, "#7AA84A")
    return spec, None, extra

def p_urchin(c):
    col0 = c.get("color", "#6B3A8A")
    long_ = c.get("spines") == "long"
    spec = base_spec(c, rigmode="breathe")
    def extra(b):
        blob(b, (0, 0, 0), 0.32 if long_ else 0.4, col0, (1, 1, 0.65), 2)
        n = 60 if not long_ else 50
        for j in range(n):
            # golden-spiral spine directions over the upper part
            y = 1 - (j / (n - 1)) * 1.4
            r = math.sqrt(max(0, 1 - min(1, y * y))); a = j * 2.39996
            d = Vector((r * math.cos(a), r * math.sin(a), y)).normalized()
            if d.z < -0.35: continue
            base = Vector((d.x * 0.3, d.y * 0.3, d.z * 0.2)) if not long_ else Vector((d.x * 0.25, d.y * 0.25, d.z * 0.16))
            tip = base + d * (0.25 if not long_ else 0.7)
            cone(b, tuple(base), tuple(tip), 0.025 if not long_ else 0.015, toon_shadow(col0) if j % 3 else col0, 4)
    return spec, None, extra

def p_seastar(c):
    col0 = c.get("color", "#B4469A"); arms = c.get("arms", 5); spiny = c.get("spiny", False)
    spec = base_spec(c, rigmode="breathe")
    def extra(b):
        blob(b, (0, 0, 0.02), 0.16 if arms == 5 else 0.22, col0, (1, 1, 0.4), 2)
        for j in range(arms):
            a = 2 * math.pi * j / arms
            d = Vector((math.cos(a), math.sin(a), 0))
            pts = [tuple(d * 0.08 + Vector((0, 0, 0.03))), tuple(d * 0.25 + Vector((0, 0, 0.03))), tuple(d * 0.45 + Vector((0, 0, 0.015)))]
            tube(b, pts, [0.075, 0.055, 0.015], col0, 6, squash=(1, 0.6))
            for q in range(5 if arms == 5 else 3):
                p = d * (0.1 + q * 0.07) + Vector((0, 0, 0.065 - q * 0.008))
                if spiny: cone(b, tuple(p), tuple(p + Vector((0, 0, 0.08))), 0.01, "#D8C060", 3)
                else: blob(b, tuple(p), 0.012, "#F2EEDC")
    return spec, None, extra

def p_shell(c):
    col0 = c.get("color", "#9A9488")
    stripes = c.get("stripes", False)
    spec = base_spec(c, rigmode="bob", scales="skin",
                     stations=[(0, 0.02, -0.02, 0.05), (0.15, 0.12, -0.1, 0.2), (0.45, 0.2, -0.16, 0.26), (0.75, 0.18, -0.15, 0.24), (0.95, 0.08, -0.07, 0.12), (1, 0.02, -0.02, 0.03)],
                     rings=16)
    def col(t, v, th, i, k, rng):
        if stripes and ((t * 7 + 0.4 * math.sin(v * 12)) % 1.0) < 0.35: return "#4A3A24"
        if 0.45 < v < 0.55: return "#2A2420"                        # the gap between the two valves
        growth = (t * 9 + 0.1 * math.sin(th * 3)) % 1.0 < 0.15
        return toon_shadow(col0) if growth else col0
    return spec, col, lambda b: None

def p_clam(c):
    spec = base_spec(c, rigmode="bob", scales="skin",
                     stations=[(0, 0.05, -0.05, 0.12), (0.15, 0.3, -0.2, 0.3), (0.5, 0.42, -0.22, 0.36), (0.85, 0.3, -0.2, 0.3), (1, 0.06, -0.05, 0.1)], rings=18)
    def col(t, v, th, i, k, rng):
        if v > 0.82: return "#2E7AA8" if pat_spots(t, th, 0.04, 0.7, 31, 0.2, 0.35) else "#3EA08A"     # mantle
        ridge = (math.sin(t * 40) + 1) / 2
        return "#E8E0C8" if ridge > 0.5 else "#C8BEA0"
    return spec, col, lambda b: None

def p_anemone(c):
    spec = base_spec(c, rigmode="sway")
    def extra(b):
        vlathe(b, [(0, 0.22), (0.2, 0.2), (0.35, 0.24)], "#8A3A6A", 12)
        rng = random.Random(13)
        for j in range(40):
            a = rng.uniform(0, 2 * math.pi); r = rng.uniform(0.02, 0.23)
            x, y = r * math.cos(a), r * math.sin(a)
            h = rng.uniform(0.25, 0.45)
            tube(b, [(x, y, 0.34), (x * 1.4, y * 1.4, 0.34 + h * 0.6), (x * 1.6 + 0.02, y * 1.6, 0.34 + h)], [0.02, 0.016, 0.01], "#9AB84A", 4)
            blob(b, (x * 1.6 + 0.02, y * 1.6, 0.34 + h), 0.015, "#E8D84A")
    return spec, None, extra

def p_horseshoe(c):
    spec = base_spec(c, rigmode="breathe", scales="skin",
                     stations=[(0, 0.04, -0.02, 0.18), (0.1, 0.12, -0.03, 0.28), (0.35, 0.16, -0.03, 0.3), (0.55, 0.12, -0.03, 0.22), (0.72, 0.08, -0.02, 0.16), (0.78, 0.03, -0.01, 0.06)], rings=16)
    col = lambda t, v, th, i, k, rng: "#5E4A30" if v > 0.5 else "#8A7448"
    def extra(b):
        cone(b, (0, 0.27, 0.0), (0, 0.75, -0.02), 0.03, "#4E3A24", 4)
        for sx in (1, -1):
            blob(b, (sx * 0.15, -0.3, 0.12), 0.02, INK)
            for j in range(3): cone(b, (sx * 0.12, 0.08 + j * 0.06, 0.06), (sx * 0.15, 0.1 + j * 0.06, 0.1), 0.012, "#3E2E1C", 3)
    return spec, col, extra

def p_jelly(c):
    spec = base_spec(c, rigmode="pulse")
    def extra(b):
        vlathe(b, [(0.0, 0.42), (0.1, 0.4), (0.22, 0.32), (0.3, 0.18), (0.33, 0.02)], "#CFE3EE", 16)
        for j in range(4):
            a = 2 * math.pi * j / 4 + 0.4
            blob(b, (0.13 * math.cos(a), 0.13 * math.sin(a), 0.2), 0.07, "#E89AB8", (1, 1, 0.5))
        rng = random.Random(15)
        for j in range(24):
            a = 2 * math.pi * j / 24
            tube(b, [(0.41 * math.cos(a), 0.41 * math.sin(a), 0), (0.43 * math.cos(a), 0.43 * math.sin(a), -0.25 - rng.uniform(0, 0.15))], [0.006, 0.003], "#E0EEF4", 3)
        for j in range(4):
            a = 2 * math.pi * j / 4
            tube(b, [(0.04 * math.cos(a), 0.04 * math.sin(a), 0), (0.1 * math.cos(a), 0.1 * math.sin(a), -0.3), (0.06 * math.cos(a), 0.06 * math.sin(a), -0.55)], [0.035, 0.025, 0.01], "#F0C8D8", 5, squash=(1, 0.4))
    return spec, None, extra

def p_squid(c):
    spec = base_spec(c, rigmode="fish", scales="skin",
                     stations=[(0, 0.03, -0.03, 0.03), (0.08, 0.07, -0.07, 0.07), (0.2, 0.09, -0.09, 0.09), (0.45, 0.085, -0.085, 0.085), (0.6, 0.07, -0.07, 0.07), (0.66, 0.05, -0.05, 0.05), (0.72, 0.065, -0.065, 0.065), (0.78, 0.05, -0.05, 0.05), (0.8, 0.03, -0.03, 0.03)])
    def col(t, v, th, i, k, rng):
        if pat_spots(t, th, 0.04, 0.9, 41, 0.25, 0.45): return "#F0D0C8"
        return "#C8343A" if v > 0.3 else "#E8A0A0"
    def extra(b):
        for sx in (1, -1):
            fin(b, [(0, 0), (0.05, 0.1), (0.14, 0.12), (0.16, 0)], Vector((sx * 0.06, -0.5, 0)), (0, 1, 0), (sx, 0, 0), "#B02A30", 0.006, rays=False)
            blob(b, (sx * 0.065, 0.16, 0.02), 0.035, "#FFFFFF"); blob(b, (sx * 0.085, 0.15, 0.02), 0.02, INK)
        for j in range(8):
            a = 2 * math.pi * j / 8
            tube(b, [(0.04 * math.cos(a), 0.3, 0.04 * math.sin(a)), (0.06 * math.cos(a), 0.45, 0.06 * math.sin(a)), (0.05 * math.cos(a), 0.6, 0.05 * math.sin(a))], [0.022, 0.014, 0.004], "#C8343A", 4)
        for sx in (1, -1):
            tube(b, [(sx * 0.02, 0.3, 0), (sx * 0.04, 0.6, 0.0), (sx * 0.04, 0.78, 0.0)], [0.012, 0.008, 0.004], "#C8343A", 4)
            blob(b, (sx * 0.04, 0.8, 0), 0.02, "#C8343A", (1, 2, 1))
    return spec, col, extra

def p_octopus(c):
    spec = base_spec(c, rigmode="breathe")
    def extra(b):
        blob(b, (0, 0.05, 0.25), 0.18, "#B0663A", (1, 1.3, 1.1), 2)
        for sx in (1, -1):
            blob(b, (sx * 0.1, -0.05, 0.2), 0.04, "#F2E8D0"); blob(b, (sx * 0.12, -0.07, 0.2), 0.02, INK)
        for j in range(8):
            a = 2 * math.pi * j / 8
            pts = []
            for q in range(7):
                r = 0.1 + q * 0.07
                ang = a + q * 0.18
                pts.append((r * math.cos(ang), r * math.sin(ang) - 0.05, 0.12 - q * 0.02 + 0.03 * math.sin(q)))
            tube(b, pts, [0.05 - q * 0.0065 for q in range(7)], "#B0663A", 5)
            for q in range(1, 6, 2): blob(b, (pts[q][0], pts[q][1], pts[q][2] - 0.03), 0.012, "#F0D8C0")
    return spec, None, extra

def mammal_col(back, belly, hi=0.55, extra_fn=None):
    def col(t, v, th, i, k, rng):
        if extra_fn:
            r = extra_fn(t, v, th)
            if r: return r
        return back if v > hi else belly
    return col

def p_otter(c):
    giant = c["key"] == "giantotter"
    col0 = c.get("color", "#5A4030")
    spec = base_spec(c, rigmode="fish", undulate="vertical", scales="fur",
                     stations=[(0, 0.015, -0.01, 0.02), (0.05, 0.05, -0.04, 0.05), (0.12, 0.06, -0.05, 0.065), (0.18, 0.05, -0.05, 0.05), (0.3, 0.075, -0.07, 0.08),
                               (0.5, 0.08, -0.075, 0.085), (0.65, 0.06, -0.05, 0.06), (0.75, 0.03, -0.025, 0.035), (1, 0.008, -0.004, 0.02 if giant else 0.012)])
    pale = "#D8C8A8" if not giant else "#E8DCC0"
    def col(t, v, th, i, k, rng):
        if not giant and t < 0.16: return pale                                  # sea otter's pale face
        if giant and 0.16 < t < 0.3 and v < 0.4 and pat_spots(t, th, 0.05, 0.9, 51, 0.4, 0.6): return pale   # throat patch
        return col0 if v > 0.3 else toon_light(col0)
    def extra(b):
        eye(b, spec, 0.06, 0.03, 0.012)
        blob(b, (0, -0.505, 0.0), 0.012, INK)
        for sx in (1, -1):
            blob(b, (sx * 0.035, -0.37, 0.05), 0.012, col0)
            flap(b, [(0, 0), (0.06, -0.02), (0.08, 0.03), (0.02, 0.05)], (sx * 0.06, -0.2, -0.06), toon_shadow(col0), "h", False, 0.01)
            flap(b, [(0, 0), (0.09, 0.02), (0.1, 0.08), (0.03, 0.08)], (sx * 0.06, 0.15, -0.05), toon_shadow(col0), "h", False, 0.01)
            for q in range(3): cone(b, (sx * 0.02, -0.49, -0.005 + q * 0.005), (sx * 0.07, -0.5, -0.01 + q * 0.01), 0.002, "#F0F0F0", 3)
    return spec, col, extra

def p_beaver(c):
    spec = base_spec(c, rigmode="fish", undulate="vertical", scales="fur",
                     stations=[(0, 0.02, -0.02, 0.03), (0.06, 0.07, -0.06, 0.07), (0.14, 0.09, -0.07, 0.09), (0.2, 0.08, -0.07, 0.08), (0.4, 0.13, -0.1, 0.13), (0.6, 0.12, -0.09, 0.11), (0.7, 0.06, -0.04, 0.05), (0.72, 0.02, -0.01, 0.03)])
    col = mammal_col("#6A4628", "#8A6440")
    def extra(b):
        eye(b, spec, 0.09, 0.05, 0.012)
        flap(b, [(0, -0.05), (0.06, -0.12), (0.24, -0.11), (0.3, 0.0), (0.24, 0.11), (0.06, 0.12), (0, 0.05)], (0, 0.22, -0.01), "#2E2A2A", "h", False, 0.03)
        for sx in (1, -1):
            cone(b, (sx * 0.012, -0.49, -0.015), (sx * 0.012, -0.5, -0.06), 0.012, "#E07A1A", 4)
            blob(b, (sx * 0.05, -0.37, 0.08), 0.015, "#5A3A20")
            flap(b, [(0, 0), (0.08, 0.0), (0.12, 0.08), (0.02, 0.08)], (sx * 0.08, 0.1, -0.08), "#3A2A20", "h", False, 0.01)
    return spec, col, extra

def p_platypus(c):
    spec = base_spec(c, rigmode="fish", undulate="vertical", scales="fur",
                     stations=[(0.12, 0.02, -0.02, 0.03), (0.18, 0.07, -0.06, 0.08), (0.45, 0.09, -0.08, 0.11), (0.7, 0.07, -0.06, 0.09), (0.78, 0.03, -0.02, 0.04)])
    col = mammal_col("#5A4030", "#9A7A58")
    def extra(b):
        flap(b, [(0, -0.03), (0.02, -0.06), (0.14, -0.06), (0.16, 0.0), (0.14, 0.06), (0.02, 0.06), (0, 0.03)], (0, -0.5, 0.0), "#3A3436", "h", False, 0.02)
        flap(b, [(0, -0.05), (0.18, -0.09), (0.24, 0.0), (0.18, 0.09), (0, 0.05)], (0, 0.26, -0.01), "#4A3424", "h", False, 0.025)
        eye(b, spec, 0.2, 0.04, 0.012)
        for sx in (1, -1):
            for ty in (-0.2, 0.12):
                flap(b, [(0, 0), (0.08, -0.03), (0.12, 0.03), (0.08, 0.08), (0, 0.05)], (sx * 0.09, ty, -0.05), "#3A3436", "h", False, 0.01)
    return spec, col, extra

WHALES = {
 "orca": dict(st=[(0, 0.02, -0.03, 0.02), (0.05, 0.07, -0.08, 0.07), (0.15, 0.1, -0.1, 0.1), (0.35, 0.11, -0.11, 0.11), (0.6, 0.09, -0.09, 0.085), (0.8, 0.045, -0.04, 0.035), (0.95, 0.02, -0.015, 0.015), (1, 0.015, -0.01, 0.012)]),
 "humpback": dict(st=[(0, 0.02, -0.04, 0.03), (0.08, 0.07, -0.09, 0.09), (0.25, 0.1, -0.12, 0.11), (0.45, 0.1, -0.11, 0.1), (0.7, 0.07, -0.06, 0.06), (0.88, 0.035, -0.03, 0.025), (1, 0.015, -0.01, 0.012)]),
 "boto": dict(st=[(0, 0.008, -0.008, 0.008), (0.1, 0.015, -0.015, 0.015), (0.14, 0.06, -0.05, 0.06), (0.2, 0.09, -0.08, 0.08), (0.45, 0.1, -0.1, 0.1), (0.7, 0.07, -0.06, 0.06), (0.9, 0.03, -0.025, 0.025), (1, 0.015, -0.01, 0.012)]),
 "irrawaddy": dict(st=[(0, 0.04, -0.04, 0.04), (0.06, 0.08, -0.08, 0.08), (0.2, 0.1, -0.1, 0.1), (0.45, 0.1, -0.1, 0.1), (0.7, 0.07, -0.065, 0.065), (0.9, 0.03, -0.025, 0.025), (1, 0.015, -0.01, 0.012)]),
}
def p_whale(c):
    kind = c["kind"]; w = WHALES[kind]
    spec = base_spec(c, rigmode="fish", undulate="vertical", scales="skin", stations=w["st"])
    def col(t, v, th, i, k, rng):
        if kind == "orca":
            side = abs(math.sin(th))
            if 0.12 < t < 0.2 and 0.62 < v < 0.8 and side > 0.4: return "#F4F4F0"             # eye patch
            if v < 0.32 and t < 0.6: return "#F4F4F0"                                          # white belly
            if 0.5 < t < 0.72 and 0.3 < v < 0.5 and side > 0.5: return "#F4F4F0"             # flank patch
            if 0.38 < t < 0.5 and v > 0.85: return "#A8ACB0"                                   # saddle patch
            return "#141618"
        if kind == "humpback":
            if v < 0.3 and t < 0.45: return "#E8E8E4" if (t * 30 % 1) < 0.6 else "#3A3E44"     # throat grooves
            return "#3A3E44" if v > 0.3 else "#C8CCCC"
        if kind == "boto": return "#E8A0A8" if v < 0.6 else "#C88A90"
        return "#7A848C" if v > 0.4 else "#A8B0B4"
    def extra(b):
        flap(b, [(0, -0.03), (0.1, -0.08), (0.17, -0.1), (0.14, 0.0), (0.17, 0.1), (0.1, 0.08), (0, 0.03)], (0, 0.47, 0.0),
             "#141618" if kind == "orca" else ("#3A3E44" if kind == "humpback" else ("#C88A90" if kind == "boto" else "#7A848C")), "h", False, 0.012)
        pc = {"orca": "#141618", "humpback": "#E8E8E4", "boto": "#D898A0", "irrawaddy": "#7A848C"}[kind]
        plen = 0.3 if kind == "humpback" else 0.12
        for sx in (1, -1):
            flap(b, [(0, -0.02), (plen * 0.5, -0.025), (plen, 0.0), (plen * 0.6, 0.03), (0, 0.03)], (sx * 0.08, -0.25, -0.06), pc, "h", False, 0.012)
        if kind == "orca": dorsal(b, spec, 0.42, [(0, -0.01), (0.04, 0.12), (0.06, 0.2), (0.1, 0.04), (0.12, -0.01)], "#141618", 0.012)
        elif kind == "humpback":
            dorsal(b, spec, 0.62, [(0, -0.01), (0.03, 0.03), (0.06, 0.02), (0.07, -0.01)], "#3A3E44", 0.01)
            for q in range(10): blob(b, ((q % 3 - 1) * 0.03, -0.45 + q * 0.012, body_top(spec, 0.05 + q * 0.012)), 0.01, "#2A2E32")
        elif kind == "boto": dorsal(b, spec, 0.48, [(0, -0.01), (0.04, 0.02), (0.15, 0.015), (0.18, -0.01)], "#C88A90", 0.01)
        else: dorsal(b, spec, 0.55, [(0, -0.01), (0.03, 0.035), (0.06, 0.03), (0.08, -0.01)], "#6A747C", 0.01)
        eye(b, spec, 0.15 if kind != "boto" else 0.17, -0.01, 0.012)
    return spec, col, extra

def p_sirenian(c):
    dug = c.get("tail") == "fluke"
    spec = base_spec(c, rigmode="fish", undulate="vertical", scales="skin",
                     stations=[(0, 0.03, -0.05, 0.04), (0.08, 0.08, -0.08, 0.09), (0.25, 0.13, -0.13, 0.14), (0.5, 0.14, -0.13, 0.15), (0.72, 0.1, -0.09, 0.1), (0.85, 0.04, -0.03, 0.04)])
    col = lambda t, v, th, i, k, rng: ("#5A6266" if v > 0.4 else "#7A8286") if not pat_spots(t, th, 0.05, 0.3, 61, 0.15, 0.3) else "#4A5256"
    def extra(b):
        if dug: flap(b, [(0, -0.04), (0.08, -0.12), (0.14, -0.16), (0.1, 0.0), (0.14, 0.16), (0.08, 0.12), (0, 0.04)], (0, 0.34, 0.0), "#5A6266", "h", False, 0.02)
        else: flap(b, [(0, -0.05), (0.05, -0.12), (0.15, -0.14), (0.22, 0.0), (0.15, 0.14), (0.05, 0.12), (0, 0.05)], (0, 0.34, 0.0), "#5A6266", "h", False, 0.02)
        for sx in (1, -1): flap(b, [(0, -0.02), (0.08, -0.02), (0.12, 0.02), (0.06, 0.04), (0, 0.03)], (sx * 0.12, -0.3, -0.06), "#4A5256", "h", False, 0.012)
        eye(b, spec, 0.06, 0.03, 0.008)
        for q in range(8): blob(b, ((q % 4 - 1.5) * 0.015, -0.505, -0.02 - (q // 4) * 0.015), 0.004, "#2A2E30")
    return spec, col, extra

def p_seal(c):
    col0 = c.get("color", "#5A5E66")
    spec = base_spec(c, rigmode="fish", undulate="vertical", scales="fur",
                     stations=[(0, 0.025, -0.025, 0.03), (0.06, 0.07, -0.06, 0.07), (0.13, 0.08, -0.07, 0.08), (0.18, 0.075, -0.07, 0.07), (0.35, 0.11, -0.11, 0.12),
                               (0.55, 0.1, -0.1, 0.11), (0.75, 0.06, -0.06, 0.06), (0.88, 0.03, -0.03, 0.03)])
    key = c["key"]
    def col(t, v, th, i, k, rng):
        if key == "ringedseal" and v > 0.35 and pat_net(t, th, 0.06, 0.08, 71): return "#B8BCC4"
        if key == "leopardseal" and pat_spots(t, th, 0.04, 0.6, 72, 0.2, 0.35): return "#3A3E44"
        if key == "monkseal" and v < 0.3 and 0.35 < t < 0.6: return "#E8E0D0"
        return col0 if v > 0.4 else toon_light(col0)
    def extra(b):
        eye(b, spec, 0.06, 0.03, 0.02)
        blob(b, (0, -0.5, 0.0), 0.012, INK)
        for sx in (1, -1):
            flap(b, [(0, -0.02), (0.1, -0.03), (0.16, 0.0), (0.1, 0.05), (0, 0.04)], (sx * 0.1, -0.22, -0.06), toon_shadow(col0), "h", False, 0.012)
            fin(b, [(0, -0.03), (0.1, -0.06), (0.16, -0.02), (0.16, 0.03), (0.1, 0.06), (0, 0.03)], Vector((sx * 0.025, 0.38, 0)), (0, 1, 0), (sx, 0, 0), toon_shadow(col0), 0.01, rays=True)
            for q in range(3): cone(b, (sx * 0.02, -0.48, -0.01 + q * 0.006), (sx * 0.09, -0.5, -0.02 + q * 0.015), 0.002, "#F0F0E8", 3)
            if c.get("ears"): cone(b, (sx * 0.05, -0.38, 0.05), (sx * 0.06, -0.36, 0.08), 0.008, toon_shadow(col0), 3)
    return spec, col, extra

def p_bear(c):
    col0 = c.get("color", "#F2EFE6"); polar = c["key"] == "polarbear"
    spec = base_spec(c, rigmode="breathe", scales="fur",
                     stations=[(0, 0.01, -0.03, 0.03), (0.06, 0.05, -0.05, 0.05), (0.14, 0.09, -0.06, 0.07), (0.2, 0.08, -0.06, 0.06), (0.3, 0.14 if not polar else 0.11, -0.11, 0.11),
                               (0.55, 0.15, -0.13, 0.13), (0.8, 0.14, -0.12, 0.12), (0.92, 0.08, -0.06, 0.07), (1, 0.02, -0.01, 0.02)])
    col = lambda t, v, th, i, k, rng: "#2A2420" if t < 0.02 else (col0 if v > 0.3 else toon_shadow(col0))
    def extra(b):
        eye(b, spec, 0.08, 0.04, 0.012)
        for sx in (1, -1):
            blob(b, (sx * 0.05, -0.33, 0.1), 0.025, col0)
            for ty in (-0.15, 0.25):
                tube(b, [(sx * 0.09, ty, -0.05), (sx * 0.1, ty, -0.22), (sx * 0.1, ty - 0.03, -0.27)], [0.06, 0.05, 0.05], col0, 6)
    return spec, col, extra

def p_hippo(c):
    spec = base_spec(c, rigmode="breathe", scales="skin",
                     stations=[(0, 0.06, -0.06, 0.1), (0.06, 0.1, -0.08, 0.12), (0.15, 0.12, -0.08, 0.11), (0.22, 0.11, -0.08, 0.1), (0.3, 0.17, -0.16, 0.17),
                               (0.6, 0.19, -0.18, 0.19), (0.85, 0.15, -0.13, 0.14), (0.95, 0.06, -0.05, 0.06), (1, 0.02, -0.01, 0.02)])
    col = lambda t, v, th, i, k, rng: "#7A6A6E" if v > 0.35 else "#C8888A"
    def extra(b):
        for sx in (1, -1):
            blob(b, (sx * 0.05, -0.38, 0.13), 0.025, "#FFFFFF"); blob(b, (sx * 0.055, -0.395, 0.135), 0.014, INK)
            blob(b, (sx * 0.06, -0.32, 0.15), 0.02, "#6A5A5E")
            blob(b, (sx * 0.04, -0.5, 0.05), 0.015, "#3A2E30")
            for ty in (-0.12, 0.3):
                tube(b, [(sx * 0.12, ty, -0.1), (sx * 0.12, ty, -0.27)], [0.06, 0.06], "#6A5A5E", 6)
    return spec, col, extra

def p_bird(c):
    kind = c["kind"]
    pen = kind == "penguin"
    st = {"penguin": [(0, 0.01, -0.01, 0.01), (0.12, 0.03, -0.02, 0.02), (0.18, 0.08, -0.07, 0.08), (0.45, 0.13, -0.13, 0.13), (0.75, 0.1, -0.1, 0.1), (0.95, 0.04, -0.04, 0.04), (1, 0.01, -0.01, 0.01)],
          "puffin": [(0.1, 0.04, -0.03, 0.03), (0.2, 0.12, -0.07, 0.1), (0.3, 0.1, -0.08, 0.1), (0.55, 0.13, -0.15, 0.15), (0.85, 0.08, -0.1, 0.09), (1, 0.02, -0.02, 0.02)],
          "cormorant": [(0.05, 0.02, -0.02, 0.02), (0.15, 0.05, -0.04, 0.04), (0.3, 0.05, -0.04, 0.045), (0.5, 0.09, -0.1, 0.1), (0.8, 0.07, -0.08, 0.07), (1, 0.02, -0.02, 0.03)],
          "pelican": [(0.38, 0.05, -0.04, 0.04), (0.45, 0.06, -0.05, 0.05), (0.55, 0.14, -0.13, 0.13), (0.8, 0.12, -0.1, 0.11), (1, 0.02, -0.02, 0.03)]}[kind]
    spec = base_spec(c, rigmode="wings" if pen else "bob", scales="feathers", stations=st)
    band_ = c.get("band"); white = c.get("white")
    def col(t, v, th, i, k, rng):
        if pen:
            if band_ and 0.3 < t < 0.36 and v < 0.6: return "#141414"
            if band_ and v < 0.4 and t > 0.4 and pat_spots(t, th, 0.05, 0.2, 81, 0.2, 0.3): return "#141414"
            if not band_ and 0.17 < t < 0.24 and 0.55 < v < 0.75: return "#FFFFFF"          # Adélie eye ring area
            return "#141414" if v > 0.45 or t < 0.2 else "#F4F2EC"
        if kind == "puffin":
            if t < 0.3 and v < 0.85: return "#F2F0EA"
            return "#141414" if v > 0.42 else "#F2F0EA"
        if kind == "cormorant": return "#1E2A3A" if v > 0.35 or t < 0.35 else "#F2F0EA"
        return ("#F2F0EA" if white else "#7A7468") if v > 0.3 else ("#F2F0EA" if white else "#9A9488")
    def extra(b):
        if pen:
            cone(b, (0, -0.39, 0.0), (0, -0.5, -0.005), 0.018, "#2A2A2A" if not band_ else "#3A3030", 4)
            for sx in (1, -1):
                flap(b, [(0, -0.05), (0.16, -0.04), (0.28, 0.05), (0.14, 0.06), (0, 0.06)], (sx * 0.1, -0.1, 0.0), "#141414", "h", False, 0.012)
                flap(b, [(0, 0), (0.05, 0.06), (0.0, 0.08), (-0.04, 0.06)], (sx * 0.03, 0.46, -0.03), "#E8906A" if band_ else "#E8E0D8", "h", False, 0.008)
            eye(b, spec, 0.2, 0.05, 0.015)
            return
        if kind == "puffin":
            fin(b, [(0, -0.05), (0.14, -0.02), (0.18, 0.0), (0.0, 0.05)], Vector((0, -0.4, 0.05)), (0, -1, 0), (0, 0, 1), "#E86A2A", 0.04, rays=False)
            fin(b, [(0, 0.05), (0.08, 0.03), (0.0, 0.07)], Vector((0, -0.4, 0.05)), (0, -1, 0), (0, 0, 1), "#3A4A5A", 0.042, rays=False)
            for sx in (1, -1): flap(b, [(0, 0), (0.06, 0.06), (0.0, 0.1), (-0.06, 0.06)], (sx * 0.05, 0.3, -0.07), "#E8702A", "h", False, 0.01)   # tucked under the body, not floating
        elif kind == "cormorant":
            cone(b, (0, -0.37, 0.0), (0, -0.5, -0.01), 0.015, "#3A3A3A", 4)
        else:
            tube(b, [(0, -0.12, 0.02), (0, -0.4, -0.0), (0, -0.62, -0.02)], [0.03, 0.025, 0.012], "#E8C07A" if not white else "#F0B0A8", 6)
            blob(b, (0, -0.35, -0.06), 0.06, "#E8A898" if white else "#C8B088", (0.6, 3.0, 0.9))
        for sx in (1, -1):
            flap(b, [(0, -0.1), (0.1, 0.0), (0.14, 0.3), (0.05, 0.4), (0, 0.2)], (sx * 0.09, 0.0, 0.05), "#141414" if kind == "puffin" or (white and True) else ("#1E2A3A" if kind == "cormorant" else "#6A6458"), "h", False, 0.012)
        eye(b, spec, 0.2 if kind != "pelican" else 0.44, 0.04 if kind != "pelican" else 0.05, 0.015)
    return spec, col, extra

def p_raptor(c):
    kind = c["kind"]
    st = [(0, 0.02, -0.02, 0.02), (0.08, 0.07, -0.06, 0.06), (0.18, 0.08, -0.07, 0.07), (0.4, 0.11, -0.12, 0.11), (0.7, 0.08, -0.08, 0.08), (0.85, 0.04, -0.04, 0.05)]
    spec = base_spec(c, rigmode="wings", scales="feathers", stations=st)
    head = {"osprey": "#F2F0EA", "baldeagle": "#F4F4F0", "fisheagle": "#F4F4F0"}[kind]
    body_ = {"osprey": "#5A4632", "baldeagle": "#3A2A1E", "fisheagle": "#7A3A22"}[kind]
    def col(t, v, th, i, k, rng):
        if kind == "osprey" and 0.08 < t < 0.2 and 0.45 < v < 0.6: return "#2A2018"           # eye stripe
        if t < 0.2: return head
        if kind == "osprey": return body_ if v > 0.45 else "#F2F0EA"
        if kind == "fisheagle" and t < 0.42 and v < 0.6: return "#F4F4F0"
        return body_
    def extra(b):
        cone(b, (0, -0.47, 0.02), (0, -0.56, -0.03), 0.025, "#E8C030", 4)
        wing = [(0, -0.12), (0.3, -0.14), (0.6, -0.1), (0.85, -0.02), (0.95, 0.04), (0.88, 0.08), (0.8, 0.06), (0.75, 0.12), (0.65, 0.1), (0.55, 0.14), (0.3, 0.16), (0, 0.12)]
        wcol = body_ if kind != "osprey" else "#4A3A28"
        flap(b, wing, (0.07, -0.05, 0.05), wcol, "h", False, 0.012)
        flap(b, wing, (-0.07, -0.05, 0.05), wcol, "h", False, 0.012)   # flap() mirrors left-side flaps itself
        tc = "#F4F4F0" if kind in ("baldeagle", "fisheagle") else "#6A5440"
        flap(b, [(-0.08, 0), (0.08, 0), (0.12, 0.25), (0, 0.28), (-0.12, 0.25)], (0, 0.33, 0.02), tc, "h", False, 0.01)
        for sx in (1, -1):
            tube(b, [(sx * 0.04, 0.12, -0.08), (sx * 0.05, 0.2, -0.16)], [0.02, 0.015], "#E8C030", 4)
        eye(b, spec, 0.09, 0.03, 0.015)
    return spec, col, extra

def p_turtle(c):
    col0 = c.get("color", "#6A6A3A"); ridged = c.get("ridged")
    spec = base_spec(c, rigmode="wings", scales="skin",
                     stations=[(0.12, 0.03, -0.02, 0.1), (0.2, 0.12, -0.06, 0.3), (0.45, 0.17, -0.07, 0.36), (0.75, 0.12, -0.06, 0.28), (0.9, 0.04, -0.03, 0.12)], rings=20)
    hawk = c["key"] == "hawksbill"
    def col(t, v, th, i, k, rng):
        if v < 0.3: return "#E8D8A8"                                        # plastron (belly shell)
        if ridged: return "#5A5E62" if abs(math.sin(th * 3.5)) < 0.12 else col0
        if pat_net(t, th, 0.1, 0.06, 91): return "#E8D8A8" if not hawk else "#3A2210"
        if hawk and pat_spots(t, th, 0.04, 0.8, 92, 0.25, 0.5): return "#C88A3A"
        return col0
    def extra(b):
        blob(b, (0, -0.42, 0.0), 0.1, "#8A7A4A" if not ridged else "#3A3E42", (0.85, 1.15, 0.8), 2)
        cone(b, (0, -0.5, 0.0), (0, -0.54 if hawk else -0.52, -0.02), 0.03, "#5A4A2A", 4)
        for sx in (1, -1):
            blob(b, (sx * 0.06, -0.47, 0.03), 0.022, "#FFFFFF"); blob(b, (sx * 0.07, -0.48, 0.032), 0.013, INK)
            fl = 0.7 if ridged else 0.5
            flap(b, [(0, -0.06), (fl * 0.6, -0.08), (fl, 0.05), (fl * 0.5, 0.05), (0, 0.06)], (sx * 0.25, -0.2, -0.02), "#7A6E46" if not ridged else "#3A3E42", "h", False, 0.02)
            flap(b, [(0, -0.04), (0.18, 0.02), (0.2, 0.1), (0.05, 0.08)], (sx * 0.15, 0.3, -0.03), "#7A6E46" if not ridged else "#3A3E42", "h", False, 0.018)
        cone(b, (0, 0.38, -0.01), (0, 0.47, -0.02), 0.02, "#7A6E46", 4)
    return spec, col, extra

def p_croc(c):
    kind = c["kind"]
    snout_w = {"alligator": 0.06, "caiman": 0.05, "crocodile": 0.035}[kind]
    spec = base_spec(c, rigmode="fish", scales="ganoid",
                     stations=[(0, 0.012, -0.012, snout_w * 0.8), (0.1, 0.018, -0.015, snout_w), (0.17, 0.035, -0.025, 0.05), (0.22, 0.04, -0.03, 0.05), (0.32, 0.06, -0.05, 0.08),
                               (0.5, 0.06, -0.05, 0.08), (0.65, 0.045, -0.035, 0.05), (0.85, 0.025, -0.02, 0.025), (1, 0.008, -0.006, 0.006)], rings=30)
    base_c = {"alligator": "#2E3428", "caiman": "#1E2220", "crocodile": "#5E6A3A"}[kind]
    def col(t, v, th, i, k, rng):
        if v < 0.3: return "#D8D0A8" if kind != "caiman" else "#A8A890"
        if kind != "alligator" and t > 0.3 and pat_bars(t, v, 18, 0.25, 2, 0.1): return toon_shadow(base_c)
        if kind == "caiman" and t < 0.15 and v < 0.5: return "#A8A08A"
        return base_c
    def extra(b):
        for j in range(18):
            t = 0.28 + j * 0.035
            for sx in ((1, -1) if t < 0.7 else (0,)):
                x = sx * 0.025 if sx else 0
                cone(b, (x, t - 0.5, body_top(spec, t) - 0.005), (x, t - 0.5, body_top(spec, t) + 0.02), 0.009, toon_shadow(base_c), 3)
        for sx in (1, -1):
            blob(b, (sx * 0.025, -0.3, body_top(spec, 0.2) + 0.005), 0.016, "#D8C030"); blob(b, (sx * 0.03, -0.31, body_top(spec, 0.2) + 0.01), 0.008, INK)
            for q in range(6):
                if kind == "alligator" and q % 2: continue
                cone(b, (sx * snout_w * 0.9, -0.48 + q * 0.025, -0.01), (sx * snout_w * 0.95, -0.48 + q * 0.025, -0.03), 0.004, "#F2F0E0", 3)
            for ty in (-0.2, 0.05):
                tube(b, [(sx * 0.07, ty, -0.02), (sx * 0.13, ty + 0.02, -0.06), (sx * 0.15, ty + 0.0, -0.09)], [0.025, 0.02, 0.018], base_c, 5)
    return spec, col, extra


def p_lobster(c):
    col0 = c.get("color", "#3E4A36"); slim = c.get("slim", False)
    w = 0.6 if slim else 1.0
    spec = base_spec(c, rigmode="breathe", scales="skin",
                     stations=[(0, 0.02, -0.02, 0.02), (0.06, 0.05 * w, -0.04 * w, 0.05 * w), (0.25, 0.075 * w, -0.06 * w, 0.07 * w), (0.42, 0.06 * w, -0.05 * w, 0.06 * w),
                               (0.6, 0.05 * w, -0.04 * w, 0.055 * w), (0.8, 0.04 * w, -0.03 * w, 0.045 * w), (0.9, 0.03 * w, -0.02 * w, 0.035 * w)], rings=26)
    def col(t, v, th, i, k, rng):
        if t > 0.42 and (t * 22) % 1.0 < 0.12: return toon_shadow(col0)                 # tail segments
        if pat_spots(t, th, 0.04, 0.4, 61, 0.15, 0.3) and v > 0.4: return toon_light(col0)
        return col0 if v > 0.3 else toon_light(col0)
    def extra(b):
        for sx in (1, -1):
            tube(b, [(sx * 0.02, -0.48, 0.03), (sx * 0.15, -0.8, 0.08), (sx * 0.3, -1.05, 0.04)], [0.012 * w, 0.008, 0.004], col0, 4)
            blob(b, (sx * 0.035, -0.43, 0.05), 0.02, INK)
            # big claws: crusher (wide) and cutter (slim)
            big = 1.0 if sx > 0 else 0.75
            tube(b, [(sx * 0.05, -0.3, -0.01), (sx * 0.15, -0.42, 0.0), (sx * 0.18, -0.62, 0.0)], [0.025 * w, 0.03 * w, 0.03 * w], col0, 6)   # arm reaches into the claw
            blob(b, (sx * 0.18, -0.7, 0.0), 0.08 * w * big, col0, (0.55, 1.4, 0.45))
            cone(b, (sx * 0.16, -0.78, 0.0), (sx * 0.15, -0.95, 0.0), 0.025 * w * big, toon_shadow(col0), 4)
            cone(b, (sx * 0.21, -0.78, 0.0), (sx * 0.23, -0.92, 0.0), 0.02 * w * big, toon_shadow(col0), 4)
            for j in range(4):
                tube(b, [(sx * 0.05, -0.22 + j * 0.06, -0.04), (sx * 0.14, -0.2 + j * 0.06, -0.08), (sx * 0.17, -0.18 + j * 0.06, -0.15)], [0.012, 0.009, 0.005], col0, 4)
        fin(b, [(-0.02, 0.03), (0.1, 0.1), (0.14, 0.0), (0.1, -0.1), (-0.02, -0.03)], Vector((0, 0.4, 0)), (0, 1, 0), (1, 0, 0), toon_shadow(col0), 0.008, rays=True)
    return spec, col, extra

def p_spinylobster(c):
    col0 = c.get("color", "#9A5A3A")
    spec = base_spec(c, rigmode="breathe", scales="skin",
                     stations=[(0, 0.03, -0.02, 0.03), (0.06, 0.07, -0.05, 0.07), (0.3, 0.09, -0.06, 0.085), (0.45, 0.07, -0.05, 0.07), (0.8, 0.05, -0.035, 0.055), (0.9, 0.035, -0.02, 0.04)], rings=26)
    def col(t, v, th, i, k, rng):
        if t > 0.45 and pat_spots(t, th, 0.05, 0.6, 71, 0.25, 0.4) and v > 0.4: return "#F2E0B0"
        if t > 0.45 and (t * 20) % 1.0 < 0.1: return toon_shadow(col0)
        return col0 if v > 0.3 else "#D8B890"
    def extra(b):
        for sx in (1, -1):
            ant = [Vector((sx * 0.04, -0.46, 0.05)), Vector((sx * 0.2, -0.8, 0.12)), Vector((sx * 0.38, -1.15, 0.06))]
            tube(b, [tuple(v) for v in ant], [0.03, 0.02, 0.008], col0, 5)
            for q in range(6):          # spines sit on the antenna itself
                f_ = 0.1 + q * 0.12; seg = 0 if f_ < 0.5 else 1; s_ = (f_ - 0.5 * seg) * 2
                p_ = ant[seg].lerp(ant[seg + 1], s_)
                cone(b, tuple(p_), tuple(p_ + Vector((sx * 0.01, 0, 0.04))), 0.008, "#F2E0B0", 3)
            cone(b, (sx * 0.04, -0.4, 0.08), (sx * 0.05, -0.47, 0.16), 0.02, "#F2E0B0", 4)        # horns over the eyes
            blob(b, (sx * 0.05, -0.43, 0.07), 0.02, INK)
            for j in range(5):
                tube(b, [(sx * 0.05, -0.3 + j * 0.06, -0.04), (sx * 0.15, -0.28 + j * 0.06, -0.08), (sx * 0.18, -0.26 + j * 0.06, -0.16)], [0.012, 0.009, 0.005], col0, 4)
        fin(b, [(-0.02, 0.03), (0.1, 0.12), (0.14, 0.0), (0.1, -0.12), (-0.02, -0.03)], Vector((0, 0.4, 0)), (0, 1, 0), (1, 0, 0), toon_shadow(col0), 0.008, rays=True)
    return spec, col, extra

def p_crab(c):
    col0 = c.get("color", "#7A5A6A"); legs = c.get("legs", ""); paddles = c.get("paddles", False)
    spec = base_spec(c, rigmode="breathe")
    def extra(b):
        if legs == "spiky":
            blob(b, (0, 0, 0.12), 0.22, col0, (1.0, 0.9, 0.5), 2)
            for j in range(16):
                a = j * 2.39996; r = 0.15 * math.sqrt((j + 0.5) / 16)
                cone(b, (r * math.cos(a), r * math.sin(a) * 0.9, 0.2), (r * math.cos(a) * 1.1, r * math.sin(a), 0.26), 0.015, toon_shadow(col0), 3)
        else:
            blob(b, (0, 0, 0.1), 0.24 if not paddles else 0.2, col0, (1.35 if paddles else 1.1, 0.85, 0.4), 2)
            if paddles:
                for sx in (1, -1): cone(b, (sx * 0.24, 0.0, 0.1), (sx * 0.36, -0.02, 0.1), 0.03, toon_shadow(col0), 4)
        for sx in (1, -1):
            blob(b, (sx * 0.06, -0.2, 0.17), 0.025, INK); tube(b, [(sx * 0.05, -0.17, 0.12), (sx * 0.06, -0.2, 0.17)], 0.008, col0, 4)
            n_legs = 3 if legs == "spiky" else 4
            L_ = 0.55 if legs == "long" else (0.5 if legs == "spiky" else 0.32)
            for j in range(n_legs):
                y = -0.08 + j * 0.08
                pts = [(sx * 0.18, y, 0.08), (sx * (0.18 + L_ * 0.55), y + 0.02, 0.18), (sx * (0.18 + L_), y + 0.06, -0.02)]
                tube(b, pts, [0.03, 0.022, 0.008], col0, 5)
                if legs == "spiky":
                    for q in range(3): cone(b, pts[1], (pts[1][0] + sx * 0.0, pts[1][1], pts[1][2] + 0.05), 0.01, toon_shadow(col0), 3)
            if paddles:
                tube(b, [(sx * 0.18, 0.18, 0.08), (sx * 0.3, 0.28, 0.1)], [0.02, 0.015], col0, 4)
                flap(b, [(0, -0.03), (0.08, -0.04), (0.1, 0.0), (0.08, 0.04), (0, 0.03)], (sx * 0.3, 0.28, 0.1), "#4A7AB8", "h", False, 0.012)
            cc = "#4A7AB8" if paddles else ("#F0EEE6" if c["key"] == "DungenessCrab" else col0)
            tube(b, [(sx * 0.12, -0.18, 0.08), (sx * 0.22, -0.32, 0.1), (sx * 0.2, -0.42, 0.08)], [0.03, 0.035, 0.035], col0, 5)
            blob(b, (sx * 0.19, -0.5, 0.08), 0.07, cc, (0.6, 1.2, 0.6))
            cone(b, (sx * 0.18, -0.56, 0.08), (sx * 0.17, -0.66, 0.08), 0.022, "#2A2224" if not paddles else "#C83A2A", 4)
    return spec, None, extra

def p_scallop(c):
    col0 = c.get("color", "#C8A07A"); ribs = c.get("ribs", False)
    spec = base_spec(c, rigmode="breathe")
    def extra(b):
        blob(b, (0, 0.0, 0.06), 0.42, col0, (1.05, 0.95, 0.22 if ribs else 0.28), 2)          # top valve
        blob(b, (0, 0.0, 0.0), 0.41, toon_light(col0), (1.03, 0.93, 0.12), 2)                   # bottom valve
        n = 11 if ribs else 15
        for j in range(n):                                                                       # ribs fanning from the hinge
            a = math.pi * (0.12 + 0.76 * j / (n - 1))
            hz = 0.42 * (0.22 if ribs else 0.28)
            pts = []
            for q in range(5):                       # follow the dome of the shell from the hinge to the edge
                f = 0.15 + 0.85 * q / 4
                x, y = 0.41 * f * math.cos(a) * 1.03, 0.36 - (0.36 + 0.39 * f * math.sin(a)) * f if False else 0.38 - f * (0.38 + 0.39 * math.sin(a)) + f * 0.0
                x = 0.41 * f * math.cos(a) * 1.03
                rr = min(0.999, math.hypot(x / 1.05, y / 0.95) / 0.42)
                pts.append((x, y, 0.06 + hz * math.sqrt(1 - rr * rr) + 0.01))
            tube(b, pts, [0.012 if not ribs else 0.02] * 5, toon_shadow(col0) if j % 2 else toon_light(col0), 4)
        fin(b, [(-0.16, 0.0), (0.16, 0.0), (0.13, 0.1), (-0.13, 0.1)], Vector((0, 0.32, 0.03)), (1, 0, 0), (0, 1, 0), col0, 0.02)   # hinge 'ears'
        for j in range(20):                                                                      # the row of tiny blue eyes
            a = math.pi * (0.1 + 1.8 * j / 19)
            blob(b, (0.43 * math.cos(a) * 1.04, 0.43 * math.sin(a) * 0.93 - 0.02, 0.03), 0.014, "#2A6AD8")
    return spec, None, extra

PLANS = dict(plankton=p_plankton, copepod=p_copepod, shrimp=p_shrimp, crayfish=p_crayfish, kelp=p_kelp, seagrass=p_seagrass,
             mangrove=p_mangrove, coral=p_coral, algae=p_algae, fruittree=p_fruittree, sponge=p_sponge, branchsponge=p_branchsponge,
             urchin=p_urchin, seastar=p_seastar, shell=p_shell, clam=p_clam, anemone=p_anemone, horseshoe=p_horseshoe, jelly=p_jelly,
             squid=p_squid, octopus=p_octopus, otter=p_otter, beaver=p_beaver, platypus=p_platypus, whale=p_whale, sirenian=p_sirenian,
             seal=p_seal, bear=p_bear, lobster=p_lobster, spinylobster=p_spinylobster, crab=p_crab, scallop=p_scallop, hippo=p_hippo, bird=p_bird, raptor=p_raptor, turtle=p_turtle, croc=p_croc)

# ------------------------------------------------------------------ rigs for the non-fish movers
def critter_rig(ob, spec):
    mode = spec["rigmode"]
    if mode in ("fish", "wings"):
        spec2 = dict(spec); spec2.pop("rigmode")
        spec2["body"] = "ray" if mode == "wings" else spec.get("body_swim", "fish")
        if mode == "wings": spec2["width_m"] = spec["length"]
        return rig(ob, spec2)
    L = spec["length"]
    arm_data = bpy.data.armatures.new(spec["file"] + "_Rig")
    arm = bpy.data.objects.new(spec["file"] + "_Rig", arm_data)
    bpy.context.scene.collection.objects.link(arm)
    for o in bpy.context.scene.objects: o.select_set(False)
    arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    zs = [v.co.z for v in ob.data.vertices]; z0, z1 = min(zs), max(zs)
    names = []
    n = 5 if mode == "sway" else 1
    prev = None
    for j in range(n):
        bn = arm_data.edit_bones.new(f"Bone{j}")
        bn.head = (0, 0, z0 + (z1 - z0) * j / n); bn.tail = (0, 0, z0 + (z1 - z0) * (j + 1) / n)
        if prev: bn.parent = prev; bn.use_connect = True
        prev = bn; names.append(bn.name)
    bpy.ops.object.mode_set(mode="OBJECT")
    groups = {nm: ob.vertex_groups.new(name=nm) for nm in names}
    for v in ob.data.vertices:
        if n == 1: groups[names[0]].add([v.index], 1.0, "REPLACE"); continue
        u = (v.co.z - z0) / max(1e-6, z1 - z0) * n - 0.5
        ws = {names[j]: max(0.0, 1 - abs(u - j)) for j in range(n)}
        ws = {k_: w for k_, w in ws.items() if w > 0} or {names[0]: 1.0}
        tot = sum(ws.values())
        for k_, w in ws.items(): groups[k_].add([v.index], w / tot, "REPLACE")
    mod = ob.modifiers.new("Armature", "ARMATURE"); mod.object = arm
    ob.parent = arm
    arm.animation_data_create()
    act = bpy.data.actions.new(spec["file"] + "|Swim"); arm.animation_data.action = act
    for pb in arm.pose.bones: pb.rotation_mode = "XYZ"
    for f in range(0, SWIM_FRAMES * 2 + 1, 2):          # 2 s loop: slower movers
        a = 2 * math.pi * f / (SWIM_FRAMES * 2)
        for j, nm in enumerate(names):
            pb = arm.pose.bones[nm]
            if mode == "sway":
                pb.rotation_euler = (math.radians(4 + j * 1.5) * math.sin(a - j * 0.6), math.radians(3) * math.sin(a * 2 - j), 0)
                pb.keyframe_insert("rotation_euler", frame=f + 1)
            elif mode == "pulse":
                s_ = 1 + 0.12 * math.sin(a * 2)
                pb.scale = (s_, s_, 1 - 0.1 * math.sin(a * 2)); pb.keyframe_insert("scale", frame=f + 1)
            elif mode == "breathe":
                s_ = 1 + 0.03 * math.sin(a)
                pb.scale = (s_, s_, s_); pb.keyframe_insert("scale", frame=f + 1)
            elif mode == "drift":
                pb.rotation_euler = (math.radians(10) * math.sin(a), 0, a); pb.keyframe_insert("rotation_euler", frame=f + 1)
            else:   # bob
                pb.location = (0, 0.01 * L * math.sin(a), 0); pb.keyframe_insert("location", frame=f + 1)
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, SWIM_FRAMES * 2 + 1
    return arm

# ------------------------------------------------------------------ species list
SPECIES = []
for _c in DATA:
    if not _c.get("plan"): continue
    SPECIES.append((lambda c_: (lambda: PLANS[c_["plan"]](c_) if PLANS[c_["plan"]].__code__.co_argcount == 1 else PLANS[c_["plan"]](c_)))(_c))
if "--only" in sys.argv:
    _only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    SPECIES = [f for f, c_ in zip(SPECIES, [d for d in DATA if d.get("plan")]) if c_["key"] in _only or fname(c_) in _only]
    sys.argv[sys.argv.index("--only") + 1] = ",".join(fname(d) for d in DATA if d.get("plan"))
HAND_REGIONS = {fname(d): (d.get("regions", []), d.get("habitat", "marine")) for d in DATA if d.get("plan")}

built, mat = build_all()
meta = export(built)
by_file = {fname(d): d for d in DATA}
for m in meta:
    d = by_file[m["file"]]
    m.update(key=d["key"], group=d["group"], roles=d["roles"], move=d["move"], fact=d["fact"], body=d["plan"])
json.dump(meta, open(os.path.join(OUT, "CritterModels.json"), "w"), indent=2, ensure_ascii=False)
if os.path.exists(os.path.join(OUT, "FishModels.json")): os.remove(os.path.join(OUT, "FishModels.json"))
if "--render" in sys.argv:
    os.makedirs(os.path.join(OUT, "renders"), exist_ok=True)
    render(built, os.path.join(OUT, "renders"))
print("DONE", len(meta))
