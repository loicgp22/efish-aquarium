# Concept art renders (not from a built game)

`surf.html` (Surf & kite: longboard, kitesurf and jet ski on one wave) and `swim.html` (Swimming game, level 1 at Isla de las Palomas, Tarifa: over/under view with the island and lighthouse above the waterline and the swimmer following the target ring below) are three.js scenes (stylized low-poly) rendered headless:
`python3 render.py surf.html out.jpg 1600 900 2` with a local server on port 8833 serving this folder plus a copy of `vendor/three.module.js` as `three.module.js`.
The "CONCEPT ART" label is added afterwards with Pillow (DejaVuSans-Bold 22 px, pill at x 104, y 828). Outputs live in `img/concept/` (1600 px and 800 px).
