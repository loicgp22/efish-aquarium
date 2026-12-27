import json, sys
from PIL import Image, ImageDraw, ImageFont
src = sys.argv[1]; view = sys.argv[2]; out = sys.argv[3]; cols = int(sys.argv[4]) if len(sys.argv) > 4 else 3
files = sys.argv[5].split(",") if len(sys.argv) > 5 else None
meta = json.load(open(f"{src}/FishModels.json"))
if files: meta = [m for m in meta if m["file"] in files]
im0 = Image.open(f"{src}/renders/{meta[0]['file']}_{view}.png"); W, H = im0.size; pad = 34
rows = (len(meta) + cols - 1) // cols
sheet = Image.new("RGB", (cols * W, rows * (H + pad)), (232, 238, 240)); d = ImageDraw.Draw(sheet)
f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 20)
f2 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf", 15)
for n, m in enumerate(meta):
    x = (n % cols) * W; y = (n // cols) * (H + pad)
    im = Image.open(f"{src}/renders/{m['file']}_{view}.png").convert("RGBA"); sheet.paste(im, (x, y + pad), im)
    d.text((x + 10, y + 6), m["name"], fill=(20, 40, 50), font=f)
    d.text((x + 16 + d.textlength(m["name"], font=f), y + 10), m["latin"], fill=(70, 90, 100), font=f2)
sheet.save(out)
