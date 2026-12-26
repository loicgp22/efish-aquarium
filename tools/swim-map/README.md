# Swimming game: level 1 map (Isla de las Palomas, Tarifa)

`python3 map.py` builds `out/swim-map.svg`, then `python3 render.py out/swim-map.svg out/swim-map.png 2600 1800` renders it with headless Chromium (Playwright, fonts Lora and Inter). The web copies are `img/swim/isla-palomas-map.jpg` (2600 px) and `-1600.jpg`.

## Data
- `tarifa_osm.txt`: coastline, island, causeway, harbour walls, beaches, rocks and buildings around the island, from the OpenStreetMap API (Dec 26, 2026), projected to metres east/north of lon -5.6080, lat 36.0030 and delta-encoded. © OpenStreetMap contributors, ODbL 1.0.
- `emodnet_depth.txt`: EMODnet Bathymetry DTM depths (REST `depth_profile`), sampled every 75 m. `depth.py` interpolates them into a smooth field (land = 0 m) and adds three dive-site depths from the Junta de Andalucía guide (Las Piscinas 10 m, El San Andrés 15 m, Marroquí Este 15 m). Depths are approximate and not for navigation.
- Route, level edge, harbour and ferry zones, current arrows and labels are game design, set in `map.py`.

## Codes in tarifa_osm.txt
`C` coastline chain (Los Lances → causeway → island → Playa Chica → harbour), `b` breakwaters, `p` piers, `B` beaches, `LL` Los Lances beach points, `f` reef, `r` rocks, `s` scrub, `h` island buildings, `t` town buildings, `y` island paths, `w` walls. Each record is `code:x0,y0,dx1,dy1,...`; a token starting with `>` continues the previous record.
