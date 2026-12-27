"""
Generic species builder for fishgen.py: turns a compact species description (body plan + fins +
colors + markings) into the same kind of model as the hand-tuned species.
Loaded by fishgen.py with exec(), so it shares Builder, fin(), eye(), cone() etc.
"""

E = 0.012  # how far fins sink into the body

# ---- body plans: (t, depth multiplier, width multiplier) along the body, nose to tail
PLANS = {
    "fusiform":    dict(depth=0.26, width=0.2, prof=[(0,0,0),(0.03,.26,.26),(0.08,.55,.55),(0.15,.8,.8),(0.25,.96,.96),(0.35,1,1),(0.45,.94,.93),(0.55,.78,.78),(0.65,.58,.58),(0.75,.36,.36),(0.85,.17,.2),(0.93,.09,.17),(1,.08,.24)]),
    "streamlined": dict(depth=0.2, width=0.12, prof=[(0,0,0),(0.04,.42,.42),(0.12,.75,.75),(0.33,1,1),(0.52,.9,.88),(0.7,.62,.6),(0.86,.33,.3),(1,.22,.18)]),
    "compressed":  dict(depth=0.4, width=0.085, prof=[(0,0,0),(0.04,.38,.4),(0.12,.75,.75),(0.33,1,1),(0.52,.9,.9),(0.7,.55,.6),(0.86,.25,.3),(1,.18,.2)]),
    "disc":        dict(depth=0.75, width=0.08, prof=[(0,0,0),(0.05,.42,.45),(0.15,.82,.8),(0.38,1,1),(0.6,.85,.85),(0.78,.45,.5),(0.9,.2,.25),(1,.16,.2)]),
    "elongate":    dict(depth=0.12, width=0.1, prof=[(0,0,0),(0.06,.45,.45),(0.16,.8,.8),(0.4,1,1),(0.62,.95,.95),(0.8,.7,.7),(0.92,.4,.4),(1,.3,.3)]),
    "eel":         dict(depth=0.07, width=0.06, prof=[(0,0,0),(0.03,.6,.6),(0.08,.9,.9),(0.3,1,1),(0.6,1,.95),(0.8,.85,.75),(0.93,.5,.4),(1,.15,.12)]),
    "heavy":       dict(depth=0.3, width=0.2, prof=[(0,0,0),(0.03,.55,.55),(0.1,.85,.85),(0.3,1,1),(0.5,.92,.9),(0.68,.66,.62),(0.84,.36,.34),(1,.25,.22)]),
    "catfish":     dict(depth=0.17, width=0.2, prof=[(0,0,0),(0.03,.5,.75),(0.1,.75,1),(0.25,1,.95),(0.45,.95,.75),(0.65,.78,.55),(0.84,.48,.32),(1,.3,.18)]),
    "flatfish":    dict(depth=0.5, width=0.06, prof=[(0,0,0),(0.04,.4,.5),(0.14,.8,.85),(0.4,1,1),(0.65,.88,.85),(0.82,.5,.55),(0.93,.2,.3),(1,.15,.2)]),
    "shark":       dict(depth=0.22, width=0.2, prof=[(0,0,0),(0.03,.22,.24),(0.07,.45,.48),(0.13,.68,.72),(0.2,.86,.88),(0.3,1,1),(0.4,1,.97),(0.5,.88,.85),(0.6,.7,.68),(0.7,.5,.48),(0.8,.32,.32),(0.9,.2,.24),(1,.17,.3)]),
    "puffer":      dict(depth=0.42, width=0.38, prof=[(0,0,0),(0.04,.5,.5),(0.14,.88,.88),(0.38,1,1),(0.6,.82,.82),(0.78,.42,.42),(0.9,.2,.2),(1,.16,.14)]),
    "ray":         dict(depth=0.06, width=0.5, prof=[(0,0,0),(0.05,.7,.25),(0.2,1,.75),(0.36,1,1),(0.5,.9,.7),(0.6,.6,.25),(0.66,.35,.06),(0.8,.25,.03),(1,.12,.015)]),
}

def stations_for(sp):
    plan = PLANS[sp["body"]]
    depth = sp.get("depth", plan["depth"]); width = sp.get("width", plan["width"])
    hump = sp.get("hump", 1.0)          # >1 = taller back than belly
    snout = sp.get("snout_z", 0.0)      # nose tip height (fraction of half depth): + overhanging, - underslung
    st = []
    for t, md, mw in plan["prof"]:
        hd = depth / 2 * md
        tilt = snout * depth / 2 * max(0, 1 - t / 0.16) if t < 0.16 else 0
        st.append((t, hd * (2 * hump / (1 + hump)) + tilt, -hd * (2 / (1 + hump)) + tilt, width * mw / 2))
    return st

# ---- fin outlines (length L along body, height h), base sunk into the body by E
def dorsal_pts(shape, L, h):
    return {
        "tri":      [(0,-E),(0.1*L,h),(0.35*L,0.9*h),(L,0.05*h),(L,-E)],
        "round":    [(0,-E),(0.05*L,0.6*h),(0.3*L,h),(0.7*L,0.95*h),(L,0.3*h),(L,-E)],
        "spiny":    [(0,-E),(0.05*L,h),(0.18*L,0.62*h),(0.32*L,0.95*h),(0.46*L,0.6*h),(0.6*L,0.88*h),(0.74*L,0.55*h),(0.88*L,0.7*h),(L,0.25*h),(L,-E)],
        "sail":     [(0,-E),(0.05*L,h),(0.5*L,1.05*h),(0.9*L,0.6*h),(L,0.1*h),(L,-E)],
        "long":     [(0,-E),(0.02*L,0.8*h),(0.15*L,h),(0.85*L,0.85*h),(L,0.3*h),(L,-E)],
        "low":      [(0,-E),(0.05*L,0.5*h),(0.9*L,0.45*h),(L,0.1*h),(L,-E)],
        "adipose":  [(0,-E),(0.2*L,0.7*h),(0.6*L,h),(L,0.25*h),(L,-E)],
        "sickle":   [(0,-E),(0.12*L,h),(0.3*L,h),(0.38*L,0.25*h),(L,0.05*h),(L,-E)],
        "filament": [(0,-E),(0.05*L,0.9*h),(0.12*L,2.6*h),(0.2*L,0.8*h),(L,0.2*h),(L,-E)],
    }[shape]

def caudal_pts(shape, s):
    return {
        "forked":     [(-0.02,0.012),(0.7*s,s),(0.9*s,s),(0.4*s,0),(0.9*s,-s),(0.7*s,-s),(-0.02,-0.012)],
        "deepfork":   [(-0.02,0.012),(0.8*s,1.2*s),(1.05*s,1.2*s),(0.35*s,0),(1.05*s,-1.2*s),(0.8*s,-1.2*s),(-0.02,-0.012)],
        "lunate":     [(-0.02,0.01),(0.55*s,1.4*s),(0.8*s,1.45*s),(0.35*s,0),(0.8*s,-1.45*s),(0.55*s,-1.4*s),(-0.02,-0.01)],
        "truncate":   [(-0.02,0.4*s),(0.8*s,0.9*s),(0.92*s,0.85*s),(0.92*s,-0.85*s),(0.8*s,-0.9*s),(-0.02,-0.4*s)],
        "emarginate": [(-0.02,0.4*s),(0.8*s,0.9*s),(0.95*s,0.88*s),(0.75*s,0),(0.95*s,-0.88*s),(0.8*s,-0.9*s),(-0.02,-0.4*s)],
        "rounded":    [(-0.02,0.4*s),(0.5*s,0.85*s),(0.9*s,0.6*s),(1.0*s,0),(0.9*s,-0.6*s),(0.5*s,-0.85*s),(-0.02,-0.4*s)],
        "pointed":    [(-0.02,0.35*s),(1.0*s,0),(-0.02,-0.35*s)],
        "heterocercal":[(-0.02,0.02),(0.9*s,1.2*s),(1.1*s,1.15*s),(0.45*s,0),(0.7*s,-0.6*s),(0.5*s,-0.65*s),(-0.02,-0.02)],
        "tri3":       [(-0.02,0.4*s),(0.5*s,0.9*s),(0.85*s,0.3*s),(1.3*s,0.14*s),(1.35*s,-0.14*s),(0.85*s,-0.3*s),(0.5*s,-0.9*s),(-0.02,-0.4*s)],
        "lyre":       [(-0.02,0.012),(0.6*s,0.9*s),(1.2*s,1.3*s),(0.9*s,0.75*s),(0.45*s,0),(0.9*s,-0.75*s),(1.2*s,-1.3*s),(0.6*s,-0.9*s),(-0.02,-0.012)],
        "none":       None,
    }[shape]

def make_color_fn(sp):
    back, side, belly = sp["colors"]
    marks = sp.get("marks", [])
    rng0 = random.Random(sp["file"])
    spots = {}
    seed = int(_hash(len(sp["file"]), sum(map(ord, sp["file"])), 1) * 1000)
    def col(t, v, th, i, k, rng):
        if sp.get("blind_white") and math.sin(th) < -0.15:
            return "#F2F0EA"                                          # flatfish blind side
        c = back if v > sp.get("hi", 0.68) else (belly if v < sp.get("lo", 0.3) else side)
        for n_, m in enumerate(marks):
            kind = m[0]
            if kind == "bars":       # ("bars", every_nth_ring, color, v0, v1, t0, t1): wavy, tapered bars
                _, n, mc, v0, v1, t0, t1 = m
                if v0 <= v <= v1 and t0 <= t <= t1 and pat_bars(t, (v - v0) / max(1e-3, v1 - v0), 29.0 / n * 0.6, max(0.4, 1.0 / n), seed + n_, 0.22): c = mc
            elif kind == "spots":    # ("spots", amount, color, v0, v1, t0, t1): round scattered spots
                _, p, mc, v0, v1, t0, t1 = m
                if v0 <= v <= v1 and t0 <= t <= t1 and pat_spots(t, th, 0.034, min(1.0, p * 1.7), seed + n_): c = mc
            elif kind == "stripe":   # ("stripe", v_center, half_width, color, t0, t1): wavy-edged stripe
                _, vc, hw, mc, t0, t1 = m
                if abs(v - vc + wob(t * 1.7, 0.6)) <= hw and t0 <= t <= t1: c = mc
            elif kind == "band":     # ("band", t0, t1, color, v0, v1): curved band
                _, t0, t1, mc, v0, v1 = m
                bend = 0.015 * math.cos((v - 0.5) * math.pi)
                if t0 - bend <= t <= t1 - bend and v0 <= v <= v1: c = mc
            elif kind == "dotrow":   # ("dotrow", v_center, count, color, t0, t1): a row of round spots
                _, vc, cnt, mc, t0, t1 = m
                if pat_dotrow(t, v, vc, cnt, 0.05, t0, t1): c = mc
            elif kind == "check":    # reticulated: dark patches inside a pale net
                _, mc, v0, v1, t0, t1 = m
                if v0 <= v <= v1 and t0 <= t <= t1 and not pat_net(t, th, 0.04, 0.16, seed + n_): c = mc
        return c
    return col

def generic(sp):
    sp = dict(sp)
    sp.setdefault("roundness", 1.0)
    sp["stations"] = stations_for(sp)
    spec = dict(name=sp["name"], file=sp["file"], latin=sp["latin"], length=sp["length"], roundness=sp["roundness"],
                stations=sp["stations"], features=sp["features"], scales=sp.get("scales", ""),
                regions=sp.get("regions", []), habitat=sp.get("habitat", "marine"), body=sp["body"],
                gill_t_line=(sp.get("gill_t", 0.17) if sp.get("gill", "cover") == "cover" and sp["body"] != "ray" else None))
    col = make_color_fn(sp)
    finc = sp.get("fin", None)
    def fc(default_index=1): return finc or sp["colors"][default_index]

    def extra(b):
        ray = sp["body"] == "ray"
        for n, (t0, L, h, shape, *c) in enumerate(sp.get("dorsal", [])):
            dorsal(b, spec, t0, dorsal_pts(shape, L, h), c[0] if c else fc(0))
            if sp.get("tips") and n == 0:     # black-tipped fin
                dorsal(b, spec, t0, [(0.05*L, 0.62*h), (0.1*L, h * 1.01), (0.35*L, 0.91*h), (0.42*L, 0.6*h)], INK, 0.009)
            if sp.get("dorsal_spines") and shape != "adipose":
                z = body_top(spec, t0)
                cone(b, (0, t0 - 0.5, z - 0.005), (0, t0 + 0.02 - 0.5, z + h * 0.85), 0.006, "#E8E2D0", 3)
        for (t0, L, h, shape, *c) in sp.get("anal", []):
            anal(b, spec, t0, dorsal_pts(shape, L, h), c[0] if c else fc(1))
        if "caudal" in sp:
            shape, s, *c = sp["caudal"]
            pts = caudal_pts(shape, s)
            if pts: caudal(b, spec, pts, c[0] if c else sp.get("tailc", fc(0)))
        if "pectoral" in sp and not ray:
            size, zrel, *opt = sp["pectoral"]
            shape = opt[0] if opt else "pointed"
            z0 = body_mid(spec, 0.2) + zrel * (body_top(spec, 0.2) - body_mid(spec, 0.2))
            pts = {"pointed": [(0,0),(0.2*size,0.2*size),(size,0.05*size),(0.2*size,-0.15*size)],
                   "round": [(0,0),(0.3*size,0.4*size),(0.9*size,0.35*size),(size,0),(0.4*size,-0.3*size)],
                   "wing": [(0,0),(0.15*size,0.25*size),(1.6*size,0.35*size),(1.7*size,0.1*size),(0.3*size,-0.15*size)]}[shape]
            paired(b, spec, sp.get("pect_t", 0.2), z0, pts, opt[1] if len(opt) > 1 else fc(1), (0.25,1,-0.15), (0.75,0.1,0.3) if shape != "wing" else (0.9,0.1,0.35))
        if "pelvic" in sp:
            t0, size, *c = sp["pelvic"]
            z0 = body_bot(spec, t0) * 0.85
            paired(b, spec, t0, z0, [(0,0),(0.6*size,0.5*size),(size,0)], c[0] if c else fc(1), (0.1,1,0), (0.3,0,-1))
        n_top, n_bot = sp.get("finlets", (0, 0))
        if n_top: finlets(b, spec, 0.68, 0.93, n_top, 0.02, sp.get("finletc", "#E1C030"), True)
        if n_bot: finlets(b, spec, 0.7, 0.93, n_bot, 0.02, sp.get("finletc", "#E1C030"), False)
        if sp.get("keel"): keel(b, spec, 0.9, 0.08, 0.015, fc(0))
        # barbels
        for kind, n, ln in sp.get("barbels", []):
            for j in range(n):
                side = 1 if j % 2 == 0 else -1
                if kind == "chin":
                    cone(b, (side * 0.006 * (n > 1), 0.06 - 0.5, body_bot(spec, 0.06) * 0.6), (side * 0.015 * (n > 1), 0.08 - 0.5, body_bot(spec, 0.06) - ln), 0.006, "#E6D7AA")
                elif kind == "whisker":   # catfish: long, from the mouth corners, sweeping back
                    pair = j // 2
                    z = body_mid(spec, 0.03) - 0.01 * pair
                    cone(b, (side * 0.02, 0.025 - 0.5, z), (side * (0.05 + ln * 0.6), 0.025 + ln * 0.8 - 0.5, z - 0.02 - pair * 0.03), 0.005, sp.get("barbelc", "#3A3328"))
                elif kind == "snout":     # sturgeon: in front of the mouth, under the snout
                    x = side * (0.006 + 0.01 * (j // 2))
                    cone(b, (x, 0.04 - 0.5, body_bot(spec, 0.04) * 0.6), (x, 0.045 - 0.5, body_bot(spec, 0.04) - ln), 0.005, "#E6D7AA")
        # long snout / bill / paddle
        if "snout" in sp:
            kind, ln = sp["snout"][:2]
            zc = body_mid(spec, 0.0)
            if kind == "bill":
                cone(b, (0, 0.02 - 0.5, zc), (0, -ln - 0.5, zc), 0.012, sp["colors"][0], 4)
            elif kind == "paddle":
                fin(b, [(0.03, 0.0), (-ln * 0.2, 0.05), (-ln, 0.06), (-ln * 1.02, 0.0), (-ln, -0.06), (-ln * 0.2, -0.05)],
                    Vector((0, -0.5, zc)), (0, 1, 0), (1, 0, 0), sp["colors"][0], 0.008)
            elif kind == "rostrum":   # sturgeon / gar: pointed, slightly flattened
                cone(b, (0, 0.03 - 0.5, zc), (0, -ln - 0.5, zc - 0.005), 0.02, sp["colors"][0], 4)
        if sp.get("beak"):        # parrotfish / puffer beak of fused teeth
            zc0 = body_mid(spec, 0.0)
            for dz in (0.012, -0.012):
                cone(b, (0, 0.025 - 0.5, zc0 + dz), (0, -0.012 - 0.5, zc0 + dz * 0.4), 0.014, "#F2F0E6", 4)
        if sp.get("trunk"):       # elephantnose 'trunk' chin
            zb = body_bot(spec, 0.03)
            cone(b, (0, 0.04 - 0.5, zb * 0.6), (0, -0.09 - 0.5, zb - 0.05), 0.016, sp["colors"][1], 4)
        if sp.get("lamprey"):     # round sucking disc instead of jaws
            ico(b, Vector((0, -0.5 + 0.004, body_mid(spec, 0.0))), 0.03, INK, sub=1)
            ico(b, Vector((0, -0.5 - 0.012, body_mid(spec, 0.0))), 0.018, "#C88A7A", sub=1)
        if sp.get("threadfins"):  # lungfish thread-like paired fins
            for t0 in (0.12, 0.42):
                for sx in (1, -1):
                    z = body_mid(spec, t0) - 0.02
                    x0 = surface_x(spec, t0, z) * 0.9
                    cone(b, (sx * x0, t0 - 0.5, z), (sx * (x0 + 0.04), t0 + 0.16 - 0.5, z - 0.06), 0.005, sp["colors"][1], 3)
        if sp.get("teeth"):
            for t in (0.015, 0.03, 0.045):
                for sx in (1, -1):
                    cone(b, (sx * 0.012, t - 0.5, body_mid(spec, t) - 0.012), (sx * 0.012, t - 0.5, body_mid(spec, t) + 0.01), 0.004, "#F7F5EE", 3)
        if ray:   # thin whip tail, and manta 'horns'
            if sp.get("horns"):
                for sx in (1, -1):
                    cone(b, (sx * 0.08, 0.04 - 0.5, 0.0), (sx * 0.07, -0.06 - 0.5, -0.005), 0.018, sp["colors"][0], 4)
            if sp.get("stinger"):
                cone(b, (0, 0.72 - 0.5, 0.012), (0, 0.8 - 0.5, 0.02), 0.006, "#D8D0B8", 3)
        n_slits = sp.get("slits", 0); sh = sp.get("slit_h", 0.35)
        for j in range(n_slits):
            t = sp.get("slit_t", 0.17) + 0.02 * j
            half = body_top(spec, t) - body_mid(spec, t)
            slit(b, spec, t, body_mid(spec, t) - sh * half, body_mid(spec, t) + sh * half, INK)
        et, ez, er = sp.get("eye", (0.08, 0.35, 0.02))
        z_eye = body_mid(spec, et) + ez * (body_top(spec, et) - body_mid(spec, et))
        if sp.get("eyes_one_side"):     # flatfish: both eyes on the upper (+x) side
            for dz in (0.35, -0.05):
                zz = body_mid(spec, et) + dz * (body_top(spec, et) - body_mid(spec, et))
                x = surface_x(spec, et, zz); R = er * 1.55
                c = Vector((x - R * 0.35, et - 0.5 + (0.03 if dz < 0 else 0), zz))
                ico(b, c, R, "#FFFFFF", sub=2); ico(b, c + Vector((R * 0.5, -R * 0.2, 0)), R * 0.62, INK, sub=2)
                ico(b, c + Vector((R * 0.82, -R * 0.3, R * 0.35)), R * 0.2, "#FFFFFF", sub=1)
        elif ray:
            for sx in (1, -1):
                x = sx * 0.05; z = body_top(spec, 0.12)
                c = Vector((x, 0.12 - 0.5, z)); R = er * 1.55
                ico(b, c, R, "#FFFFFF", sub=2); ico(b, c + Vector((0, -R * 0.2, R * 0.5)), R * 0.62, INK, sub=2)
        else:
            eye(b, spec, et, z_eye, er, shark=sp.get("shark_eye", False))
    return spec, col, extra
