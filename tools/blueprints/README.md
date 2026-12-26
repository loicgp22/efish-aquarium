# Bricole & Tradition blueprint PDFs

Print versions of the two blueprint artifacts ("Biltong Drying Box" and the Pine Soap Tray), in the blue blueprint style.
The scripts expect this folder at /home/claude/blueprints (paths are absolute).

- `build/biltong-print.html`: the Biltong Drying Box artifact with local fonts, the print stylesheet, and the cut-hatch and cheesecloth textures drawn as lines (SVG patterns become pictures in PDFs).
- `make_tray.py` → `build/tray-print.html`: the Pine Soap Tray sheet, measurements from the "Pine Soap Tray – Shop Sheet" artifact.
- `make_cover.py` → `build/cover.html`: cover for the combined set (`build/cover-svgs.json` holds the two 3D views it shows).
- `render.py in.html out.pdf 0.85 landscape`: Letter landscape PDF with Playwright.
- `shrink.py in.pdf out.pdf`: merges the repeated objects Chrome writes on every page.

Combined set = cover + tray + biltong, joined with pypdf, then shrink.py.
Page pictures for the website: `img/bp/` (1600 px) and `img/bp/t/` (320 px thumbnails).
