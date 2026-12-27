# Virtual Aquarium 2.0: build sources that used to live only in a Claude workspace

Copied here on 27 Dec 2026 so another session can rebuild the data. Scripts still have the original workspace paths
(`/home/claude/webaq`, `/home/claude/webaq/site` = a copy of this repo, `/home/claude/fishgen2`); change them to your checkout before running.

- `web-data/`: the 48 places and the place quiz questions of the classic web version.
  - `regions_new.py` (the 28 places added on 13 Dec) + `build_regions.py` → `regions.js`; `eco_ws.json` is its food-web input.
  - `place_facts.py` (5 hand-written facts per newer place) + `build_place_questions.py` → the `gen: "places2"` questions in `data/bank.json` (343 of them).
- `generators/`: procedural fish/critter models, scale paint, species tables, ecosystems and food webs (`ecosystems.py/json`, `ecosim.py`),
  question generators, worksheet sheets (`region_sheets2.py` → `worksheets/Fish-ID-<key>.pdf` and `worksheets/pages/`), ID cards and reef shots.
  The renders they made (`crit8`, 113 MB) are not copied; the worksheets in this repo are the output.
- `tests/phone-sizes.py`: Playwright check of the map picker at phone and desktop sizes (see the docstring).
