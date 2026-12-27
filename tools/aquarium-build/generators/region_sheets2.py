"""Printable worksheets (US Letter), one PDF per region plus an all-regions PDF.
Each region: a cover page with the place, a checklist of its fish, and activities; then ID cards (4 per page);
then a 'which fish am I?' page with answers upside-down at the bottom."""
import json, os, random, re, sys
from PIL import Image
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
meta = json.load(open(f"{SRC}/FishModels.json"))
for m in meta: m["_src"] = SRC
CRIT = sys.argv[3] if len(sys.argv) > 3 else None
COMMERCIAL = {}
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "commercial.py")).read().replace("C = {", "COMMERCIAL = {", 1))
ECO = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else None
if CRIT:
    for m in json.load(open(f"{CRIT}/CritterModels.json")):
        m["_src"] = CRIT; m["_critter"] = True; meta.append(m)
# places and who lives where come from the web app (48 places)
WEB = "/home/claude/webaq/site"
idx = open(f"{WEB}/index.html").read()
REG = [(k, n, d, f == "1") for k, n, d, f in re.findall(r"\['([a-z-]+)', '([^']+)', (?:'|\")(.*?)(?:'|\"), [-\d.]+, [-\d.]+(?:, (1))?\]", idx[idx.index("const REGIONS"):idx.index("const PARENT")])]
_rj = open(f"{WEB}/regions.js").read(); _extra = json.loads(_rj[_rj.index("["):_rj.rindex("]") + 1])
REG += [(r["key"], r["name"], r["desc"], bool(r["fresh"])) for r in _extra]
_ws = {s["file"]: s for s in json.load(open(f"{WEB}/data/species.json")) if "file" in s}
for m in meta:
    w = _ws.get(m["file"])
    m["regions"] = w["regions"] if w else []
ONLY = set(os.environ.get("ONLY", "").split(",")) - {""}
INK, SEA, MUTED, ACC, FRESH = HexColor("#14323F"), HexColor("#E6F0F3"), HexColor("#5B7380"), HexColor("#F2A541"), HexColor("#E3F2E6")
W, H = letter
HAB = {"marine": "Salt water", "freshwater": "Fresh water", "both": "Fresh & salt water"}
def size_txt(m):
    L = m["lengthMeters"]
    return f"{L:g} m" if L >= 0.1 else f"{L * 1000:g} mm"
_cache = {}

def img(m):
    if m["file"] not in _cache:
        im = Image.open(f"{m['_src']}/renders/{m['file']}_threequarter.png").convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im)
        px = bg.convert("RGB"); bb = Image.eval(px, lambda v: 255 - v).getbbox()
        im2 = px.crop(bb) if bb else px
        im2.thumbnail((520, 520)); import io; buf = io.BytesIO(); im2.save(buf, "JPEG", quality=82); buf.seek(0)
        _cache[m["file"]] = ImageReader(buf)
    return _cache[m["file"]]

def wrap(c, text, font, size, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if c.stringWidth(t, font, size) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def fit_image(c, ir, x, y, w, h):
    iw, ih = ir.getSize(); s = min(w / iw, h / ih)
    c.drawImage(ir, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s)

def header(c, title, sub, fresh):
    c.setFillColor(FRESH if fresh else SEA); c.rect(0, H - 80, W, 80, stroke=0, fill=1)
    c.setFillColor(INK); c.setFont("Helvetica-Bold", 22); c.drawString(40, H - 45, title)
    c.setFont("Helvetica", 11); c.setFillColor(MUTED); c.drawString(40, H - 64, sub)
    c.setFont("Helvetica", 8); c.drawRightString(W - 40, 24, "E-Fish In Sea  |  Fish ID worksheets")

def cover(c, key, name, desc, fresh, fish):
    header(c, name, "Fish ID worksheet" + ("  -  lakes and rivers" if fresh else ""), fresh)
    y = H - 110
    c.setFillColor(INK); c.setFont("Helvetica", 11)
    for line in wrap(c, desc, "Helvetica", 11, W - 80): c.drawString(40, y, line); y -= 15
    y -= 10
    c.setFont("Helvetica-Bold", 13); c.drawString(40, y, "Name: ______________________________     Date: ____________"); y -= 30
    c.drawString(40, y, f"Species of this place ({len(fish)})  -  tick each one you identify in the aquarium"); y -= 18
    c.setFont("Helvetica", 10)
    cols = 2; per = (len(fish) + 1) // cols
    for i, m in enumerate(fish):
        cx = 48 + (i // per) * (W - 80) / cols; cy = y - (i % per) * 16
        c.rect(cx, cy - 2, 9, 9); c.drawString(cx + 15, cy, f"{m['name']}  ")
        c.setFillColor(MUTED); c.setFont("Helvetica-Oblique", 9)
        c.drawString(cx + 18 + c.stringWidth(m['name'] + "  ", "Helvetica", 10), cy, m["latin"])
        c.setFillColor(INK); c.setFont("Helvetica", 10)
    y -= per * 16 + 18
    c.setFont("Helvetica-Bold", 13); c.drawString(40, y, "Activities"); y -= 18
    big = max(fish, key=lambda m: m["lengthMeters"]); small = min(fish, key=lambda m: m["lengthMeters"])
    acts = [
        "1. Pick 3 fish from the cards. For each, write the TWO features that help you tell it apart from the others.",
        f"2. The {big['name']} grows to about {big['lengthMeters']:g} m and the {small['name']} to about {small['lengthMeters']:g} m. "
        "Measure those lengths on the floor or in the hallway. How many of the small fish would fit along the big one?",
        "3. Sort the fish on your checklist into groups of your choice (tail shape, body shape, where they live...). Explain your groups.",
        "4. Choose one fish. Draw it and label: dorsal fin, tail fin, pectoral fin, gill cover (or gill slits), eye, and its markings.",
        "5. Find out: is any fish on this list overfished or protected? What is being done to help it?",
        "6. Circle the fish on the list that are caught or farmed to sell (the ID cards say 'Fishing'). Pick one: how is it caught, and is that fishery sustainable?",
    ]
    c.setFont("Helvetica", 10.5)
    for a in acts:
        for line in wrap(c, a, "Helvetica", 10.5, W - 90): c.drawString(48, y, line); y -= 14
        y -= 6
    c.showPage()

def card(c, m, x, y, w, h):
    c.setStrokeColor(INK); c.setLineWidth(1.2); c.roundRect(x, y, w, h, 10)
    fit_image(c, img(m), x + 10, y + h - 118, w - 20, 108)
    ty = y + h - 135
    c.setFillColor(INK); c.setFont("Helvetica-Bold", 13); c.drawString(x + 12, ty, m["name"]); ty -= 13
    c.setFont("Helvetica-Oblique", 9); c.setFillColor(MUTED); c.drawString(x + 12, ty, m["latin"]); ty -= 14
    c.setFont("Helvetica", 9); c.drawString(x + 12, ty, f"Up to ~{size_txt(m)}   |   {HAB[m['habitat']]}"); ty -= 16
    c.setFillColor(INK); c.setFont("Helvetica-Bold", 9.5); c.drawString(x + 12, ty, "How to spot it"); ty -= 12
    c.setFont("Helvetica", 9)
    for f in m["idFeatures"]:
        for i, line in enumerate(wrap(c, f, "Helvetica", 9, w - 34)):
            if ty < y + 24: break
            c.drawString(x + 14, ty, ("- " if i == 0 else "  ") + (line[0].upper() + line[1:] if i == 0 else line)); ty -= 11
    cm = COMMERCIAL.get(m["file"])
    if cm and "banned" not in cm[0] and ty > y + 40:
        c.setFillColor(HexColor("#1F5C7A")); c.setFont("Helvetica-Bold", 8.5)
        for i, line in enumerate(wrap(c, "Fishing: caught with " + cm[0] + ".", "Helvetica-Bold", 8.5, w - 24)[:2]):
            ty -= 2; c.drawString(x + 12, ty, line); ty -= 10
        c.setFont("Helvetica", 8.5); c.setFillColor(MUTED)
        for line in wrap(c, cm[2], "Helvetica", 8.5, w - 24)[:2]:
            if ty < y + 24: break
            c.drawString(x + 12, ty, line); ty -= 10
    if m.get("_critter") and m.get("fact"):
        c.setFillColor(MUTED); c.setFont("Helvetica-Oblique", 8.5)
        for line in wrap(c, m["fact"], "Helvetica-Oblique", 8.5, w - 24)[:3]:
            if ty < y + 14: break
            ty -= 2; c.drawString(x + 12, ty, line); ty -= 10
    elif m.get("scales") and ty > y + 14:
        c.setFillColor(MUTED); c.drawString(x + 12, y + 12, "Scales: " + m["scales"][:60])

def cards(c, name, fresh, fish):
    pw, ph = (W - 100) / 2, (H - 150) / 2
    for k in range(0, len(fish), 4):
        header(c, name + "  -  ID cards", f"Cards {k + 1}-{min(k + 4, len(fish))} of {len(fish)}", fresh)
        for j, m in enumerate(fish[k:k + 4]):
            card(c, m, 40 + (j % 2) * (pw + 20), H - 100 - ph - (j // 2) * (ph + 14), pw, ph)
        c.showPage()

def mystery(c, key, name, fresh, fish):
    rng = random.Random(key)
    pick = rng.sample(fish, min(6, len(fish)))
    header(c, name + "  -  Which fish am I?", "Read the clues, then write the fish's name. Use the ID cards to help.", fresh)
    y = H - 115
    for i, m in enumerate(pick):
        clues = [f[0].upper() + f[1:] for f in m["idFeatures"][:2]] + [f"I live in {HAB[m['habitat']].lower()} and grow to about {size_txt(m)}."]
        c.setFillColor(INK); c.setFont("Helvetica-Bold", 11); c.drawString(40, y, f"{i + 1}."); c.setFont("Helvetica", 10)
        for cl in clues:
            for line in wrap(c, cl, "Helvetica", 10, W - 110): c.drawString(60, y, line); y -= 13
        y -= 4; c.drawString(60, y, "I am: _______________________________"); y -= 26
    c.saveState(); c.translate(W - 40, 50); c.rotate(180)
    c.setFont("Helvetica", 8); c.setFillColor(MUTED)
    c.drawString(0, 0, "Answers: " + "   ".join(f"{i + 1}. {m['name']}" for i, m in enumerate(pick)))
    c.restoreState(); c.showPage()

def foodweb_page(c, key, name, fresh):
    if not ECO or key not in ECO["places"]: return
    p = ECO["places"][key]
    inv = p["event"]["target"] if p["event"]["kind"] == "invader" else None
    nodes = [n for n in p["nodes"] if n not in ("decomp",) and n != inv]
    food = {n: [f for f, e in p["eats"] if e == n and f != inv and f != "decomp"] for n in nodes}
    prod = {"phyto", "kelp", "seagrass", "reefalgae", "floodforest", "waterweed", "grass", "mangrove", "seaice"}
    lvl = {n: 1.0 for n in nodes}
    for _ in range(25):
        for n in nodes:
            fd = [f for f in food[n] if f in lvl]
            if fd and n not in prod: lvl[n] = 1 + sum(lvl[f] for f in fd) / len(fd)
    rows = {}
    for n in nodes: rows.setdefault(min(5, round(lvl[n])), []).append(n)
    names = {m["file"]: m["name"] for m in meta}
    names.update({m.get("key", m["file"]): m["name"] for m in meta if m.get("_critter")})
    names.update(ECO.get("abstract", {}))
    header(c, name + "  -  Draw the food web", "Draw an arrow from each food to the animal that eats it. Arrows show which way the energy flows.", fresh)
    ks = sorted(rows); top, bot = H - 130, 120
    for ri, k in enumerate(ks):
        row = rows[k]; y = bot + (top - bot) * (ri / max(1, len(ks) - 1)) if len(ks) > 1 else (top + bot) / 2
        for j, n in enumerate(row):
            x = 40 + (W - 80) * (j + 0.5) / len(row)
            crowded = (W - 80) / len(row) < 100
            yy = y + (24 if j % 2 else -24) if crowded else y
            bw = min(92, (W - 80) / len(row) * (1.85 if crowded else 0.92))
            label = names.get(n, n)
            c.setFont("Helvetica-Bold", 8.5)
            lines = wrap(c, label, "Helvetica-Bold", 8.5, bw - 8)
            bh = 14 + 10 * len(lines)
            c.setFillColor(FRESH if k == 1 else HexColor("#FFFFFF")); c.setStrokeColor(INK); c.setLineWidth(1)
            c.roundRect(x - bw / 2, yy - bh / 2, bw, bh, 6, stroke=1, fill=1)
            c.setFillColor(INK)
            for li, ln in enumerate(lines): c.drawCentredString(x, yy + bh / 2 - 12 - li * 10, ln)
    c.setFont("Helvetica", 9.5); c.setFillColor(MUTED)
    c.drawString(40, 92, "Green boxes are producers (they make food from sunlight). Higher rows eat lower rows.")
    c.drawString(40, 78, "Then: circle a keystone species. What would happen to the others if it disappeared? Test your idea in the Food Web Lab.")
    c.drawString(40, 64, f"Fishery here: {names.get(p['fishery'], p['fishery'])}.  {p['event']['title']}: {p['event']['text'][:95]}")
    c.showPage()

def region_pages(c, key, name, desc, fresh):
    fish = sorted([m for m in meta if key in m["regions"]], key=lambda m: m["name"])
    cover(c, key, name, desc, fresh, fish); cards(c, name, fresh, fish); mystery(c, key, name, fresh, fish); foodweb_page(c, key, name, fresh)
    return len(fish)

all_c = canvas.Canvas(f"{OUT}/Fish-ID-Worksheets-All-Regions.pdf", pagesize=letter)
all_c.setTitle("Fish ID Worksheets - All Regions")
print(len(REG), "places")
for key, name, desc, fresh in REG:
    if ONLY and key not in ONLY: continue
    c = canvas.Canvas(f"{OUT}/Fish-ID-{key}.pdf", pagesize=letter); c.setTitle(f"Fish ID Worksheet - {name}")
    n = region_pages(c, key, name, desc, fresh); c.save()
    region_pages(all_c, key, name, desc, fresh)
    print(key, n)
all_c.save()
