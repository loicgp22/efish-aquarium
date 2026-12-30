# bots/ (the 3D robots on the Draw a Demo Bot page)

- `bots/index.html` + `bots/viewer.js`: three.js r170 from `vendor/`, orbit controls, no build step.
- **Unit 0**: `bots/u0.bin` + `u0.json` (his pieces and rig numbers) + `skin.jpg`. `viewer.js` poses him live (a port of `u0pose.pieces()`): breathing, look-at, blinks, wave/drawing/proud/scared poses, mouth from `voice/lines.json`.
  His KEEP tag hangs from just under the antenna knob on a 3.6 cm string, in head space, card reaching outward; it stays 1.3 cm or more off his body at every swing (checked against every head vertex).
- **Demo Bots**: `bots_export.py` turns the lab's `bots336/bots.zip` (bots.bin + bots.json) into `bot-<name>.bin` + `botsweb.json` (three.js axes, cm, colours baked, head/upper-body weights for the idle sway). Lab build v336 only: nothing from v340 on.
- Voice lines: Kokoro am_michael + the lab's speaker filter (not the newer in-game voice).
- **Favorite-bot vote** (`?set=bots` only): one vote per visit (kept in the tab's sessionStorage `ddvote`), with Undo and "Switch my vote to X". Counts live on Abacus (https://abacus.jasoncameron.dev, free, no sign-up), which only counts up, so each bot has two counters in namespace `copostudio-demobots-v2`: `up-<bot>` and `down-<bot>`; the score is up minus down. Bots: `rookie`, `brick`, `hopper`, `sparky`, `slim`. Counts refresh every 30 s. Nothing personal is sent. Anyone determined could push a count up or down by calling the counter directly; to start over, change `VNS` in `viewer.js`.
