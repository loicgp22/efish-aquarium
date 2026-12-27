"""Printable Fish ID Cards (US Letter): a labeled 'parts of a fish' page, then 2 species cards per page."""
import json, os
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

OUT = "/home/claude/fishmodels/out"
meta = json.load(open(f"{OUT}/FishModels.json"))
REGIONS = {
    "AtlanticCod": "North Atlantic", "AtlanticMackerel": "North Atlantic, Mediterranean",
    "EuropeanSardine": "Mediterranean, NE Atlantic", "EuropeanAnchovy": "Mediterranean, NE Atlantic",
    "GreatBarracuda": "Warm seas: Caribbean, Indian Ocean, Indo-Pacific", "MahiMahi": "Warm open ocean worldwide",
    "AtlanticBluefinTuna": "North Atlantic, Mediterranean", "GreatWhiteShark": "Cool coastal seas worldwide",
    "RedMullet": "Mediterranean, NE Atlantic", "GiltheadBream": "Mediterranean, NE Atlantic",
    "Clownfish": "Indo-Pacific coral reefs", "BlueTang": "Indo-Pacific coral reefs",
}
INK, SEA, MUTED = HexColor("#14323F"), HexColor("#E6F0F3"), HexColor("#5B7380")

def trimmed(path):
    im = Image.open(path).convert("RGBA")
    bbox = im.getbbox()
    return im.crop(bbox) if bbox else im

def anatomy_image():
    """Label the parts of a fish on the Atlantic cod side render."""
    im = Image.open(f"{OUT}/renders/AtlanticCod_side.png").convert("RGBA")
    W, H = im.size
    pad = 150
    canvas_im = Image.new("RGBA", (W + 2 * pad, H + 2 * pad), (255, 255, 255, 255))
    canvas_im.paste(im, (pad, pad), im)
    d = ImageDraw.Draw(canvas_im)
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
    s = 900 / 1.35
    def px(t, z): return (pad + 450 + (t - 0.5) * s, pad + 210 - (z - 0.02) * s)
    labels = [  # (t, z, label, label offset dx, dy)
        (0.34, 0.19, "1st dorsal fin", -60, -120), (0.55, 0.16, "2nd dorsal fin", 0, -110), (0.76, 0.115, "3rd dorsal fin", 40, -100),
        (1.06, 0.03, "tail (caudal) fin", 50, -90), (0.52, -0.14, "1st anal fin", -40, 110), (0.76, -0.1, "2nd anal fin", 40, 100),
        (0.26, -0.02, "pectoral fin", -10, 140), (0.16, -0.1, "pelvic fin", -120, 110), (0.065, -0.085, "chin barbel", -170, 60),
        (0.175, 0.04, "gill cover", -150, -120), (0.45, 0.07, "lateral line", -30, -240), (0.085, 0.05, "eye", -170, -60),
    ]
    for t, z, text, dx, dy in labels:
        x, y = px(t, z)
        tx, ty = x + dx, y + dy
        d.line([(x, y), (tx, ty)], fill=(20, 50, 63, 255), width=3)
        d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(240, 160, 40, 255))
        w = d.textlength(text, font=f)
        d.rectangle([tx - w / 2 - 6, ty - 16, tx + w / 2 + 6, ty + 16], fill=(255, 255, 255, 235), outline=(20, 50, 63, 255), width=2)
        d.text((tx - w / 2, ty - 13), text, fill=(20, 50, 63, 255), font=f)
    path = f"{OUT}/anatomy_cod.png"
    canvas_im.save(path)
    return path

def wrap(c, text, font, size, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if c.stringWidth(trial, font, size) <= width: cur = trial
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def card(c, m, x, y, w, h):
    c.setFillColor(SEA); c.roundRect(x, y, w, h, 14, fill=1, stroke=0)
    c.setFillColor(INK); c.setFont("Helvetica-Bold", 20); c.drawString(x + 18, y + h - 32, m["name"])
    c.setFont("Helvetica-Oblique", 12); c.setFillColor(MUTED)
    c.drawString(x + 18, y + h - 50, f"{m['latin']}   |   up to about {m['lengthMeters']:g} m   |   {REGIONS.get(m['file'], '')}")
    img = trimmed(f"{OUT}/renders/{m['file']}_side.png")
    iw, ih = img.size
    box_w, box_h = w * 0.5, h - 80
    sc = min(box_w / iw, box_h / ih)
    c.drawImage(ImageReader(img), x + 14, y + 16 + (box_h - ih * sc) / 2, iw * sc, ih * sc, mask="auto")
    tx = x + w * 0.54; tw = w * 0.44
    c.setFillColor(INK); c.setFont("Helvetica-Bold", 12); c.drawString(tx, y + h - 78, "How to spot it")
    yy = y + h - 96
    c.setFont("Helvetica", 10.5)
    for feat in m["idFeatures"]:
        lines = wrap(c, feat, "Helvetica", 10.5, tw - 12)
        c.drawString(tx, yy, "•");
        for ln in lines:
            c.drawString(tx + 10, yy, ln); yy -= 13.5
        yy -= 1.5
    c.setFont("Helvetica-Bold", 10.5); c.drawString(tx, y + 24, "Scales: ")
    c.setFont("Helvetica", 10.5); c.drawString(tx + c.stringWidth("Scales: ", "Helvetica-Bold", 10.5), y + 24, m["scales"])

def build():
    path = f"{OUT}/Fish-ID-Cards.pdf"
    c = canvas.Canvas(path, pagesize=letter)
    W, H = letter
    c.setTitle("Fish ID Cards - E-Fish In Sea / Virtual Aquarium")
    # page 1: parts of a fish
    c.setFillColor(INK); c.setFont("Helvetica-Bold", 26); c.drawString(48, H - 64, "Fish ID Cards")
    c.setFont("Helvetica", 12); c.setFillColor(MUTED)
    c.drawString(48, H - 84, "E-Fish In Sea  |  Use with the Virtual Aquarium, the quiz and the Fish Index")
    c.setFillColor(INK); c.setFont("Helvetica-Bold", 16); c.drawString(48, H - 124, "Parts of a fish (Atlantic cod)")
    img = Image.open(anatomy_image())
    iw, ih = img.size; sc = (W - 96) / iw
    c.drawImage(ImageReader(img), 48, H - 140 - ih * sc, iw * sc, ih * sc)
    yy = H - 160 - ih * sc
    c.setFont("Helvetica-Bold", 13); c.drawString(48, yy, "How scientists tell fish apart"); yy -= 20
    tips = ["Count the fins on the back (dorsal) and belly (anal). Cod have 3 and 2; sardines have just 1 dorsal fin.",
            "Look at the tail: forked, crescent (moon-shaped), square or rounded.",
            "Check the body shape: torpedo (fast swimmers), deep and flat (reef turners), long and thin (ambush hunters).",
            "Find the gills: bony fish have one gill cover on each side; sharks have 5 open gill slits.",
            "Look for special parts: barbels (chin 'whiskers'), finlets, keels, spines.",
            "Notice colors and markings: bars, spots, stripes, and dark-on-top, pale-below countershading.",
            "Scales: placoid (shark 'skin teeth'), ctenoid (rough back edge) or cycloid (smooth and round)."]
    c.setFont("Helvetica", 11)
    for tip in tips:
        for i, ln in enumerate(wrap(c, tip, "Helvetica", 11, W - 120)):
            if i == 0: c.drawString(52, yy, "•")
            c.drawString(64, yy, ln); yy -= 15
        yy -= 3
    c.setFont("Helvetica-Bold", 12); c.drawString(48, yy - 10, "Your turn:"); c.setFont("Helvetica", 11)
    c.drawString(120, yy - 10, "Pick a card, cover the name, and ask a partner to identify the fish from its clues.")
    c.showPage()
    # cards: 2 per page
    margin, gap = 36, 18
    ch = (H - 2 * margin - gap) / 2
    for n, m in enumerate(meta):
        slot = n % 2
        y = H - margin - ch - slot * (ch + gap)
        card(c, m, margin, y, W - 2 * margin, ch)
        if slot == 1 or n == len(meta) - 1:
            c.setFont("Helvetica", 8); c.setFillColor(MUTED)
            c.drawCentredString(W / 2, 18, "Fish Friendly Food  |  E-Fish In Sea  |  Models are simplified low-poly versions; colors vary in real life.")
            c.showPage()
    c.save()
    return path

print(build())
