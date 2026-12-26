# Fish Friendly Food renders (Blender 5, EEVEE, run headless)

- `hero_fff.py` → img/fff-hero-sea.jpg (FFF landing hero, 2400x1500): pirogue on the surface, sardine school, mackerel, bream, sand bank. Orthographic camera so every depth lines up with the waterline.
- `hero_village.py` → img/fff-hero-village.jpg (Support for Communities hero, 2400x1500): fishing village beach, pirogues, people, huts, palms.
- `dish.py` → img/fff-dish-sardines.jpg (home page FFF card, 1600x1200): grilled sardines on a plate.
- Fish models come from `models/*.txt` (base64 GLB with meshopt + quantization). `dec.mjs` (node, @gltf-transform) decodes them to /tmp/<name>.glb first; fish get a procedural countershading material (`fishmat` in lib.py) because their texture UVs don't survive the import.
- Run: `python hero_fff.py -- 1.5708 2400 1500 out.png` (first number = yaw that turns a model's head to +X), `python hero_village.py -- 2400 1500 out.png`, `python dish.py -- 1600 1200 out.png` with the bpy 5.0 wheel.
