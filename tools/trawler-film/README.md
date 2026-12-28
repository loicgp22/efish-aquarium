# Trawler film scripts (for social clips and site screenshots)

These are copied as they were from the Claude workspace on 27 Dec 2026, and they still use that workspace's paths:

- Playwright at `/opt/npm-tools/node_modules/playwright/index.mjs`
- Chrome at `/usr/bin/google-chrome`
- the repo served at `http://localhost:8765/`

Edit `lib.mjs`, `mp.mjs` and `dbg.mjs` (if present) before running elsewhere.

- `lib.mjs` opens the game at 1080×1350 (4:5 portrait) with a fixed random seed and a stepped clock (`window.__tick`). Every run is the same, and frames can be captured one by one.
- `film.mjs` drives a solo scene: finds the biggest sardinella school away from the reefs, sails in, lowers the trawl, tows and hauls. It writes JPEG frames to `fr/`. Run `node film.mjs film` for every frame at high quality; leave the argument off for a quick preview (every 15th frame).
- `story.mjs`, `zone.mjs`, `run1.mjs` and `mp.mjs` are other scenes (closed reefs and patrol; multiplayer). `scout.mjs` finds good spots.
- Join the frames into a silent clip with ffmpeg, for example:
  `ffmpeg -framerate 30 -i fr/%04d.jpg -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p clip.mp4`

Clips and stills made with these scripts are used for the site's dev log and for social posts.
