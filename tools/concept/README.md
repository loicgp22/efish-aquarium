# Concept art renders (not from a built game)

`surf.html` (Surf & kite) and `swim.html` (Swimming game) are three.js scenes (stylized low-poly) rendered headless:
`python3 render.py surf.html out.jpg 1600 900 2` with a local server on port 8833 serving this folder plus a copy of `vendor/three.module.js` as `three.module.js`.
The "CONCEPT ART" label is added afterwards with Pillow. Outputs live in `img/concept/` (1600 px and 800 px).
