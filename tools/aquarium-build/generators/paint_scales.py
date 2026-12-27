"""Paints each fish's skin texture: flat cartoon colours per body panel, a scale pattern that matches the
species' real scale type, a lateral line, and the colour blocks for fins/eyes/outline.

Scale types (shape):
  cycloid  smooth round scales                 ctenoid  round scales with a comb of teeth on the rear edge
  ganoid   hard diamond plates (gars)          cosmoid  big thick rounded scales, pitted (coelacanth, lungfish)
  placoid  shark/ray 'sandpaper' denticles     scutes   rows of bony plates (sturgeons)
  none     smooth skin (catfish, eels, lampreys)
Scale size follows the description: large / (default) / small / tiny.

Art styles (--style):
  outline  every scale outlined (v4 look)
  shine    no outlines: each scale is a small light crescent on its front edge, like a cartoon glint
  patches  cartoon shorthand: scales drawn only in a few patches that fade out, the rest left plain
  mosaic   no outlines: scales are overlapping tiles in two or three close tones
  ink      hand-inked strokes, heavy on the back and fading toward the belly
  blend    (default) mosaic tiles + inked rear edges + shine glints

Usage: python3 paint_scales.py skins.json out_dir [--style mosaic]
"""
import json, math, sys, random
import numpy as np
import cairocffi as cairo
from PIL import Image

def rgb(h): h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

ROWS = {"fur": 70, "cycloid": 24, "ctenoid": 23, "ganoid": 20, "cosmoid": 13, "placoid": 110}
SIZE = {"large": 0.55, "small": 1.5, "tiny": 2.2}
STYLE = sys.argv[sys.argv.index("--style") + 1] if "--style" in sys.argv else "blend"

def scale_path(c, kind, x, y, rx, ry, closed):
    """Outline of one scale, centred at (x, y). The exposed (rear) edge faces +x, toward the tail."""
    if kind == "ganoid":
        c.move_to(x - rx, y); c.line_to(x, y - ry); c.line_to(x + rx, y); c.line_to(x, y + ry); c.close_path()
        return
    if kind == "ctenoid":                              # round, with a comb of points on the rear edge
        n = 7
        c.move_to(x - rx * 0.2, y - ry)
        for j in range(n + 1):
            a = -math.pi / 2 + math.pi * j / n
            r = 1.0 if j % 2 == 0 else 1.22
            c.line_to(x + rx * r * math.cos(a), y + ry * r * math.sin(a))
        c.line_to(x - rx * 0.2, y + ry)
        if closed: c.close_path()
        return
    a0, a1 = (-math.pi / 2, math.pi / 2) if not closed else (0, 2 * math.pi)
    c.save(); c.translate(x, y); c.scale(rx, ry)
    if kind == "cosmoid":                              # squarer, thick rounded scale
        c.restore(); c.save(); c.translate(x, y); c.scale(rx, ry)
    c.new_sub_path(); c.arc(0, 0, 1, a0, a1); c.restore()
    if closed and kind == "cycloid": c.close_path()


def _shade(c, f):
    return tuple(max(0, min(255, int(x * f))) for x in c)

def paint_fins(img, lay):
    """Each fin: membrane (darker at the base, lighter and see-through-looking toward the edge),
    rays (soft rays branch near the tip; spiny fins get bold spines to each point), and a dark rim."""
    y0, y1, W = lay["fin_y0"], lay["fin_y1"], lay["W"]
    Hh = y1 - y0 + 16
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, Hh)
    cx = cairo.Context(surf)
    cx.set_line_cap(cairo.LINE_CAP_ROUND); cx.set_line_join(cairo.LINE_JOIN_ROUND)
    for fn in lay["fins"]:
        P = [(fn["x"] + (a - fn["minx"]) * fn["scale"], fn["y"] - y0 + (fn["maxy"] - c) * fn["scale"]) for a, c in fn["pts"]]
        col = rgb(fn["color"]); f = lambda c_, a_=1.0: cx.set_source_rgba(c_[0] / 255, c_[1] / 255, c_[2] / 255, a_)
        xs = [p[0] for p in P]; ys = [p[1] for p in P]
        size = max(max(xs) - min(xs), max(ys) - min(ys))
        def poly():
            cx.move_to(*P[0])
            for p in P[1:]: cx.line_to(*p)
            cx.close_path()
        poly(); f(col); cx.set_line_width(10); cx.stroke_preserve(); cx.fill()     # fill + bleed margin for filtering
        if size < 14 or len(P) < 3: continue
        b0, b1 = P[0], P[-1]
        bm = ((b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2)
        far = max(P, key=lambda p: (p[0] - bm[0]) ** 2 + (p[1] - bm[1]) ** 2)
        cx.save(); poly(); cx.clip()
        g = cairo.LinearGradient(bm[0], bm[1], far[0], far[1])
        g.add_color_stop_rgba(0, 0, 0, 0, 0.18); g.add_color_stop_rgba(0.45, 0, 0, 0, 0.0); g.add_color_stop_rgba(1, 1, 1, 1, 0.28)
        cx.set_source(g); cx.paint()
        # outer edge as a polyline, measured by length
        seg = [0.0]
        for i in range(1, len(P)): seg.append(seg[-1] + math.dist(P[i - 1], P[i]))
        total = seg[-1] or 1.0
        def along(fr):
            d = fr * total
            for i in range(1, len(P)):
                if seg[i] >= d:
                    u = (d - seg[i - 1]) / max(1e-6, seg[i] - seg[i - 1])
                    return (P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u)
            return P[-1]
        # spiny fin? (3 or more points sticking out along the edge)
        def dist_from_base(p):
            bx, by = b1[0] - b0[0], b1[1] - b0[1]; L = math.hypot(bx, by) or 1
            return abs((p[0] - b0[0]) * by - (p[1] - b0[1]) * bx) / L
        dd = [dist_from_base(p) for p in P]
        peaks = [i for i in range(1, len(P) - 1) if dd[i] > dd[i - 1] * 1.08 and dd[i] > dd[i + 1] * 1.08]
        dark = _shade(col, 0.55)
        w0 = max(1.4, min(5.0, size * 0.022))
        if len(peaks) >= 3 and fn["rays"]:
            for i in peaks:
                tip = P[i]; base = (b0[0] + (b1[0] - b0[0]) * (i / (len(P) - 1)), b0[1] + (b1[1] - b0[1]) * (i / (len(P) - 1)))
                f(dark, 0.95); cx.set_line_width(w0 * 1.5); cx.move_to(*base); cx.line_to(*tip); cx.stroke()
                f((255, 255, 255), 0.35); cx.set_line_width(w0 * 0.5)
                cx.move_to(base[0] - w0, base[1]); cx.line_to(tip[0] - w0 * 0.4, tip[1]); cx.stroke()
        else:
            n = int(max(5, min(18, total / max(6.0, size * 0.07))))
            for j in range(n):
                fr = (j + 0.5) / n
                base = (b0[0] + (b1[0] - b0[0]) * fr, b0[1] + (b1[1] - b0[1]) * fr)
                tip = along(fr)
                mid = (base[0] + (tip[0] - base[0]) * 0.72, base[1] + (tip[1] - base[1]) * 0.72)
                f(dark, 0.75); cx.set_line_width(w0); cx.move_to(*base); cx.line_to(*mid); cx.stroke()
                # rays branch near the tip
                dx, dy = tip[0] - mid[0], tip[1] - mid[1]
                px_, py_ = -dy * 0.22, dx * 0.22
                cx.set_line_width(w0 * 0.7)
                cx.move_to(*mid); cx.line_to(tip[0] + px_, tip[1] + py_); cx.stroke()
                cx.move_to(*mid); cx.line_to(tip[0] - px_, tip[1] - py_); cx.stroke()
                f((255, 255, 255), 0.22); cx.set_line_width(w0 * 0.45)
                off = (b1[0] - b0[0]) / n * 0.3, (b1[1] - b0[1]) / n * 0.3
                cx.move_to(base[0] + off[0], base[1] + off[1]); cx.line_to(mid[0] + off[0], mid[1] + off[1]); cx.stroke()
        cx.restore()
        # rim along the outer edge (not the base)
        rim = rgb(lay["fin_edge"]) if lay.get("fin_edge") else _shade(col, 0.6)
        f(rim, 0.9); cx.set_line_width(max(1.5, w0 * 0.9))
        cx.move_to(*P[0])
        for p in P[1:]: cx.line_to(*p)
        cx.stroke()
    surf.flush()
    a = np.ndarray((Hh, surf.get_stride() // 4, 4), np.uint8, surf.get_data())[:, :W]
    alpha = a[..., 3:4].astype(np.float32) / 255.0
    rgbv = a[..., [2, 1, 0]].astype(np.float32)
    region = img[y0 - 8:y0 - 8 + Hh] if False else img[y0:y0 + Hh - 16]
    src = rgbv[:Hh - 16]; al = alpha[:Hh - 16]
    region[:] = np.clip(src + region.astype(np.float32) * (1 - al), 0, 255).astype(np.uint8)

def paint(lay, out_dir, style=STYLE):
    W, H, BH, BLOCK = lay["W"], lay["H"], lay["BH"], lay["BLOCK"]
    L, ts, circ, around = lay["L"], lay["ts"], lay["circ"], lay["around"]
    desc = lay["scales"].lower()
    kind = desc.split(" ")[0]
    if kind == "feathers": kind, desc = "cycloid", "cycloid (small)"       # feathers overlap like small scales
    img = np.zeros((H, W, 3), np.uint8)
    img[:] = rgb("#16181C")

    # 1) the colour pattern, painted at high resolution by fishgen (shading already applied), smoothed up to size
    base = np.load(lay["base"])
    img[:BH] = np.asarray(Image.fromarray(base).resize((W, BH), Image.LANCZOS))
    img[BH:lay["fin_y0"]] = img[BH - 1:BH]
    paint_fins(img, lay)
    # 2) colour blocks for everything else
    per_row = W // BLOCK
    for j, col in enumerate(lay["strip"]):
        x, y = (j % per_row) * BLOCK, H - 64 + (j // per_row) * BLOCK
        img[y:y + BLOCK, x:x + BLOCK] = rgb(col)

    # 3) scale pattern as dark and light masks, so markings show through
    dark = cairo.ImageSurface(cairo.FORMAT_A8, W, BH)
    light = cairo.ImageSurface(cairo.FORMAT_A8, W, BH)
    cd, cl = cairo.Context(dark), cairo.Context(light)
    for c in (cd, cl):
        c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)

    def circ_at(u):
        for i in range(len(ts) - 1):
            if ts[i] <= u <= ts[i + 1]:
                a = (u - ts[i]) / max(1e-6, ts[i + 1] - ts[i])
                return circ[i] * (1 - a) + circ[i + 1] * a
        return circ[-1]

    note = desc.split("(", 1)[1].replace(";", ",").replace(")", ",").split(",")[0] if "(" in desc else ""
    size_k = next((v for k_, v in SIZE.items() if note.strip().startswith(k_)), 1.0)
    head_t = min(0.35, lay["head_t"] + 0.01)
    tail_t = 0.985
    rng = random.Random(lay["file"])
    strength, lstrength = 0.0, 0.0

    # --- where the scales go: staggered rows, sized in meters so they look even all over the body
    cells = []
    if kind in ("cycloid", "ctenoid", "cosmoid", "placoid", "ganoid", "fur"):
        rows = ROWS[kind] * size_k
        s = L / rows
        du = s * (0.72 if kind != "ganoid" else 0.85) / L
        col, u = 0, head_t
        while u < tail_t:
            n = max(4, int(round(max(circ_at(u), 1e-4) / (s * (0.82 if kind != "ganoid" else 0.75)))))
            rx = s / L * W * (0.62 if kind != "ganoid" else 0.5)
            ry = BH / n * (0.62 if kind != "ganoid" else 0.5)
            for j in range(n):
                y = (j + 0.5 * (col % 2) + 0.5) / n * BH
                for yy in (y - BH, y, y + BH):
                    if -ry * 2 <= yy <= BH + ry * 2: cells.append((u * W, yy, rx, ry, col))
            u += du; col += 1

    def side_weight(y):
        """1 on the back, fading toward the belly (y: 0 = back, BH/2 = belly)."""
        f = (y % BH) / BH; d = min(f, 1 - f) * 2      # 0 back .. 1 belly
        return max(0.0, 1.0 - d * 1.1)

    if kind == "fur":                                  # short hair strokes pointing back along the body
        strength, lstrength = 0.4, 0.35
        for x, y, rx, ry, _ in cells:
            a = rng.uniform(-0.35, 0.35); ln = rx * rng.uniform(1.6, 2.6)
            cd.set_source_rgba(0, 0, 0, 0.5 + 0.5 * side_weight(y)); cd.set_line_width(max(1.0, ry * 0.25))
            cd.move_to(x, y); cd.line_to(x + ln * math.cos(a), y + ln * math.sin(a) * ry / rx); cd.stroke()
            cl.set_source_rgba(0, 0, 0, 0.6); cl.set_line_width(max(0.8, ry * 0.18))
            cl.move_to(x + rx * 0.4, y - ry * 0.4); cl.line_to(x + rx * 0.4 + ln * 0.6 * math.cos(a), y - ry * 0.4 + ln * 0.6 * math.sin(a) * ry / rx); cl.stroke()
    elif kind == "placoid":                            # sandpaper dots in every style
        for x, y, rx, ry, _ in cells:
            cd.arc(x + rng.uniform(-1, 1), y + rng.uniform(-1, 1), max(0.8, rx * 0.35), 0, 2 * math.pi); cd.fill()
        strength = 0.22
    elif cells and style == "outline":
        strength, lstrength = 0.45, 0.45
        for x, y, rx, ry, _ in cells:
            lw = max(1.0, min(rx, ry) * 0.2)
            cd.set_line_width(lw); scale_path(cd, kind, x, y, rx, ry, False); cd.stroke()
            cl.set_line_width(lw * 0.8)
            cl.save(); cl.translate(x - lw * 1.3, y); cl.scale(rx * 0.85, ry * 0.8); cl.new_sub_path(); cl.arc(0, 0, 1, -math.pi * 0.35, math.pi * 0.25); cl.restore(); cl.stroke()
    elif cells and style == "shine":
        lstrength, strength = 0.55, 0.25
        for x, y, rx, ry, _ in cells:
            w = 0.35 + 0.65 * side_weight(y)
            if rng.random() > 0.35 + 0.6 * w: continue
            cl.set_source_rgba(0, 0, 0, w)
            lw = max(1.4, min(rx, ry) * 0.38)
            cl.set_line_width(lw)
            if kind == "ganoid":
                cl.move_to(x - rx * 0.55, y - ry * 0.05); cl.line_to(x - rx * 0.05, y - ry * 0.55); cl.stroke()
            else:
                cl.save(); cl.translate(x - rx * 0.2, y); cl.scale(rx * 0.75, ry * 0.75); cl.new_sub_path()
                cl.arc(0, 0, 1, -math.pi * 0.55, -math.pi * 0.05); cl.restore(); cl.stroke()
            cd.set_source_rgba(0, 0, 0, 0.5 * w)         # a faint shadow under the rear edge gives the shape
            cd.set_line_width(max(1.0, lw * 0.45))
            scale_path(cd, kind, x, y, rx, ry, False); cd.stroke()
    elif cells and style == "patches":
        strength, lstrength = 0.55, 0.4
        centres = []
        for side in (0.25, 0.75):
            r2 = random.Random(lay["file"])               # same patches on both sides
            for p in range(3):
                centres.append((r2.uniform(head_t + 0.05, 0.85) * W, side * BH + r2.uniform(-0.09, 0.07) * BH * (1 if side < 0.5 else -1),
                                r2.uniform(0.08, 0.13) * W))
        for x, y, rx, ry, _ in cells:
            a = 0.0
            for cx, cy, R in centres:
                d = math.hypot((x - cx) / R, (y - cy) / (R * BH / W * 2.2))
                a = max(a, 1 - d)
            if a <= 0: continue
            a = min(1, a * 1.8)
            lw = max(1.3, min(rx, ry) * 0.26)
            cd.set_source_rgba(0, 0, 0, a); cd.set_line_width(lw)
            scale_path(cd, kind, x, y, rx, ry, False); cd.stroke()
            cl.set_source_rgba(0, 0, 0, a); cl.set_line_width(lw * 0.8)
            cl.save(); cl.translate(x - lw * 1.5, y); cl.scale(rx * 0.8, ry * 0.75); cl.new_sub_path(); cl.arc(0, 0, 1, -math.pi * 0.4, 0); cl.restore(); cl.stroke()
    elif cells and style == "mosaic":
        strength, lstrength = 0.32, 0.35
        tones = [0.0, 0.45, 0.85]
        for c in (cd, cl): c.set_operator(cairo.OPERATOR_SOURCE)
        for x, y, rx, ry, colno in sorted(cells, key=lambda c_: -c_[0]):   # tail first: front scales overlap
            t = rng.choice(tones)
            scale_path(cd, kind, x, y, rx * 1.02, ry * 1.02, True)
            cd.set_source_rgba(0, 0, 0, t); cd.fill_preserve()
            cd.set_source_rgba(0, 0, 0, 1.0); cd.set_line_width(max(0.8, min(rx, ry) * 0.09)); cd.stroke()
            scale_path(cl, kind, x, y, rx * 1.02, ry * 1.02, True)
            cl.set_source_rgba(0, 0, 0, 0); cl.fill()
            cl.set_source_rgba(0, 0, 0, 0.7 * (0.4 + 0.6 * side_weight(y)))
            cl.save(); cl.translate(x - rx * 0.15, y - ry * 0.1); cl.scale(rx * 0.45, ry * 0.4); cl.new_sub_path(); cl.arc(0, 0, 1, 0, 2 * math.pi); cl.restore(); cl.fill()
        for c in (cd, cl): c.set_operator(cairo.OPERATOR_OVER)
    elif cells and style == "blend":                  # mosaic tiles + inked rear edges + shine glints
        strength, lstrength = 0.5, 0.5
        cd.set_operator(cairo.OPERATOR_SOURCE)
        for x, y, rx, ry, colno in sorted(cells, key=lambda c_: -c_[0]):   # tail first: front scales overlap
            scale_path(cd, kind, x, y, rx * 1.02, ry * 1.02, True)
            cd.set_source_rgba(0, 0, 0, rng.choice((0.0, 0.18, 0.32))); cd.fill()
        cd.set_operator(cairo.OPERATOR_OVER)
        for x, y, rx, ry, _ in cells:
            w = side_weight(y)
            lw = max(1.1, min(rx, ry) * (0.1 + 0.16 * w))
            if rng.random() < 0.3 + 0.7 * w:             # ink: rear edge, heavy on the back
                cd.set_source_rgba(0, 0, 0, 0.3 + 0.7 * w); cd.set_line_width(lw)
                if kind == "ganoid":
                    cd.move_to(x, y - ry); cd.line_to(x + rx, y); cd.line_to(x, y + ry); cd.stroke()
                else:
                    j = rng.uniform(-0.12, 0.12)
                    cd.save(); cd.translate(x, y); cd.scale(rx, ry); cd.new_sub_path()
                    cd.arc(0, 0, 1, -math.pi * (0.38 + j), math.pi * (0.38 - j)); cd.restore(); cd.stroke()
                    if kind == "ctenoid" and rx > 5:
                        for a in (-0.4, 0.0, 0.4):
                            px, py = x + rx * math.cos(a), y + ry * math.sin(a)
                            cd.move_to(px, py); cd.line_to(px + rx * 0.25, py + ry * 0.25 * math.sin(a)); cd.stroke()
            if rng.random() < 0.25 + 0.6 * w:            # shine: glint on the front edge
                cl.set_source_rgba(0, 0, 0, 0.4 + 0.6 * w); cl.set_line_width(max(1.2, min(rx, ry) * 0.28))
                if kind == "ganoid":
                    cl.move_to(x - rx * 0.55, y - ry * 0.05); cl.line_to(x - rx * 0.05, y - ry * 0.55); cl.stroke()
                else:
                    cl.save(); cl.translate(x - rx * 0.2, y); cl.scale(rx * 0.7, ry * 0.7); cl.new_sub_path()
                    cl.arc(0, 0, 1, -math.pi * 0.55, -math.pi * 0.1); cl.restore(); cl.stroke()
    elif cells and style == "ink":
        strength = 0.7
        for x, y, rx, ry, _ in cells:
            w = side_weight(y)
            if w < 0.05 or rng.random() > 0.25 + 0.75 * w: continue
            cd.set_source_rgba(0, 0, 0, 0.35 + 0.65 * w)
            lw = max(1.2, min(rx, ry) * (0.12 + 0.2 * w))
            cd.set_line_width(lw)
            j = rng.uniform(-0.15, 0.15)
            if kind == "ganoid":
                cd.move_to(x, y - ry); cd.line_to(x + rx, y); cd.line_to(x, y + ry); cd.stroke()
            else:
                cd.save(); cd.translate(x + rx * j * 0.3, y); cd.scale(rx, ry); cd.new_sub_path()
                cd.arc(0, 0, 1, -math.pi * (0.35 + j), math.pi * (0.35 - j)); cd.restore(); cd.stroke()
                if kind == "ctenoid" and rx > 5:
                    for a in (-0.4, 0.0, 0.4):
                        px, py = x + rx * math.cos(a), y + ry * math.sin(a)
                        cd.move_to(px, py); cd.line_to(px + rx * 0.25, py + ry * 0.25 * math.sin(a)); cd.stroke()

    if cells and kind == "cosmoid":                    # pits on every cosmoid scale
        for x, y, rx, ry, _ in cells:
            for _ in range(3):
                cd.set_source_rgba(0, 0, 0, 0.7)
                cd.arc(x + rng.uniform(-rx * 0.5, rx * 0.3), y + rng.uniform(-ry * 0.4, ry * 0.4), max(0.8, min(rx, ry) * 0.08), 0, 2 * math.pi); cd.fill()

    if kind == "scutes":                               # 5 rows of bony plates: back, both sides, both belly edges
        strength, lstrength = 0.6, 0.5
        cd.set_source_rgba(0, 0, 0, 1); cl.set_source_rgba(0, 0, 0, 1)
        for frac in (0.0, 0.25, 0.75, 0.41, 0.59):
            n_u = 12 if frac == 0.0 else (34 if frac in (0.25, 0.75) else 10)
            u0, u1 = head_t, (0.8 if frac == 0.0 else 0.92)
            for a in range(n_u):
                u = u0 + (a + 0.5) * (u1 - u0) / n_u
                x, y = u * W, frac * BH
                hx = (u1 - u0) / n_u * W * 0.42
                hy = min(BH * 0.05, hx * 1.2)
                for yy in ((y, y + BH) if frac == 0.0 else (y,)):
                    cd.set_line_width(max(1.5, hx * 0.18))
                    cd.move_to(x - hx, yy); cd.line_to(x, yy - hy); cd.line_to(x + hx, yy); cd.line_to(x, yy + hy); cd.close_path(); cd.stroke()
                    cd.move_to(x - hx * 0.5, yy); cd.line_to(x + hx * 0.7, yy); cd.stroke()
                    cl.arc(x - hx * 0.25, yy - hy * 0.3, max(1, hx * 0.15), 0, 2 * math.pi); cl.fill()

    # lateral line
    if kind not in ("placoid", "scutes", "fur", "feathers", "skin", "") and lay["body_plan"] not in ("ray",) and lay.get("lateral", True):
        cd.set_source_rgba(0, 0, 0, 1)
        for frac in (0.25, 0.75):
            cd.set_line_width(2.2)
            cd.move_to(head_t * W, frac * BH - BH * 0.03)
            cd.curve_to(0.45 * W, frac * BH - BH * 0.045, 0.7 * W, frac * BH, tail_t * W, frac * BH)
            cd.stroke()
        strength = strength or 0.35

    def mask(surf):
        surf.flush()
        a = np.ndarray((BH, surf.get_stride()), np.uint8, surf.get_data())[:, :W]
        return a.astype(np.float32) / 255.0
    md, ml = mask(dark), mask(light)
    if "tiny" in desc: strength *= 0.7; lstrength *= 0.7
    body = img[:BH].astype(np.float32)
    body = body * (1 - strength * md[..., None]) + (255 - body) * (lstrength * 0.45) * ml[..., None]
    img[:BH] = np.clip(body, 0, 255).astype(np.uint8)
    Image.fromarray(img).save(f"{out_dir}/{lay['file']}_Skin.png")
    import os; os.remove(lay["base"])

if __name__ == "__main__":
    lays = json.load(open(sys.argv[1]))
    for lay in lays:
        paint(lay, sys.argv[2])
    print("painted", len(lays), "style", STYLE)
