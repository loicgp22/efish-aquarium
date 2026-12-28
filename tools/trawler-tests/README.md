# Trawler test suite (Playwright, headless Chrome)

These scripts drive the real game page and check what a player, a teacher or a student would see. Two hooks make them deterministic:

- `tlib.mjs` replaces `Math.random`, `performance.now` and `requestAnimationFrame` before the page loads.
- Tests then call `window.__tick(ms)` to step the game; nothing runs on its own clock.

The game exposes `window.__tr` for the checks: `S` (current boat's state), `B` (boat), `PLAYERS`, `FISH`, `REEFS`, `NPCS`, `VIL`, `CFG`, `ecoDay`, `temp`, `snapshot`, `step`, …

## Run
1. Serve the repo root on port 8765: `cd efish-aquarium && python3 -m http.server 8765`.
2. Install Playwright for Node: `npm i playwright`, plus a Chrome or Chromium. Rendering is software WebGL (SwiftShader), so a GPU isn't needed.
3. Run one script at a time from a scratch folder; they write screenshots into the current folder:
   `node /path/to/efish-aquarium/tools/trawler-tests/solo.mjs`
4. Environment variables:
   - `PLAYWRIGHT_MJS`: path to Playwright's `index.mjs` if `import('playwright')` can't find it.
   - `CHROME`: path to a Chrome binary.
   - `TRAWLER_ROOT`: the server address, default `http://localhost:8765/`.

Class-mode tests use `net=bc`, the game's BroadcastChannel transport (every device is a tab in the same browser). They don't touch PeerJS or the internet.

## Scripts and last results

All results below were run on 27 Dec 2026 against main (`trawler.js?v=20261224c`), except `classB.mjs` (21 Dec).

| Script | What it checks | Result |
|---|---|---|
| `solo.mjs` | The whole solo loop: start screen, all three gears, dock/unload/switch, pause, ×4 speed, heat-wave event, keyboard and click steering, season end and report contents, no script errors | 23/23 |
| `weed.mjs` | The 4 weed mats have their labels | 2/2 |
| `lost.mjs` | A student is told when the teacher screen stops, and the message clears when it comes back | 4/4 |
| `noteach.mjs` | No teacher screen open: a clear message. Plus: join from the start screen, a teacher starting with nobody joined, an empty class still gets a report, a student who arrives after the end | 8/8 |
| `face.mjs` | `seat=face` (tablet lying flat): pads on both edges, flipped joystick and buttons for 2, 3 and 4 boats, landscape and portrait | 16/16 |
| `phone.mjs` | The season report fits 360, 390 and 768 px screens with no sideways scroll | 3/3 |
| `classA.mjs` | Teacher plus 3 students: lobby, roles and vote, start, steering, trawl state in sync, patrol action, pause/resume, late joiner, reload keeps your boat, class and student reports | 20/20 |
| `classB.mjs [N]` | N students (default 30): 3 real student pages plus N−3 simulated clients in one helper page. Checks the lobby, updates every device gets, traffic per student, host frame time, reports, the report at 390 px | 7/7 on 21 Dec (about 27–31 KB/s per student, 6.4–7.3 Mbit/s out of the teacher's machine) |
| `shared.mjs` | 2, 3 and 4 boats on one screen: each boat's keys, pad buttons and stick move only that boat; season end; the report compares boats | 51/51. Boats glide for 1–2 s after you let go, so the script now waits for every boat to stop before measuring. Without that wait, the boat tested just before was still moving, and the "keyboard moves only boat N" checks failed falsely |
| `comp.mjs` | Helper: snapshot message sizes | n/a |

Slow scripts (`shared`, `classA`, `classB`) play whole seasons in software rendering. Give them 15 to 20 minutes each, and don't run two at once on a small machine.
