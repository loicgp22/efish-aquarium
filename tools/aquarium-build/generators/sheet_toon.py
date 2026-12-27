import json, sys
from PIL import Image, ImageDraw, ImageFont
meta=json.load(open("toon/FishModels.json"))
view=sys.argv[1]; cols=3; W,H=900,420; pad=40
rows=(len(meta)+cols-1)//cols
sheet=Image.new("RGB",(cols*W,rows*(H+pad)),(232,238,240))
try: f=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",26); f2=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf",20)
except: f=f2=ImageFont.load_default()
d=ImageDraw.Draw(sheet)
for n,m in enumerate(meta):
    x=(n%cols)*W; y=(n//cols)*(H+pad)
    im=Image.open(f"toon/renders/{m['file']}_{view}.png").convert("RGBA")
    sheet.paste(im,(x,y+pad),im)
    d.text((x+16,y+8),m["name"],fill=(20,40,50),font=f)
    d.text((x+16+d.textlength(m["name"],font=f)+12,y+12),m["latin"],fill=(70,90,100),font=f2)
sheet.save(f"toon/IDSheet_{view}.png")
sheet.resize((sheet.width//2,sheet.height//2)).save(f"/tmp/sheet_{view}_small.png")
