# Stoomlijn: rules for Claude

Isometric pixel-art steam railway game. Plain JS ES modules, **no build step, no dependencies**. Web only (GitHub Pages).

## Start of every session
1. Read this file and **STEPS.md → "Next up"**. "Continue" means the first open step.
2. Read only the PLAN.md sections the step names (`grep -n "^##" PLAN.md`).
3. Ask clarifying questions before long code.
4. End: `bash tools/check.sh` green → `node tools/stamp.js` → update STEPS.md handover + one line in LOG.md → commit → push.

## Rules
- `sim/` is deterministic: no canvas, no DOM, no `Math.random()`, no `Date`/`performance`. Randomness via `world.rng` / `rng.fork(label)` only. A test enforces this.
- `sim/` counts in steps (10 Hz game time). Real time lives in `core/loop.js` only.
- Files ≤ ~300 lines, one job each (check fails over 350).
- All player-facing text in `ui/strings.js`. Panels are HTML; pixel font only in the world.
- Content is data (`data/*.json`) plus voxel recipes (`models/`).
- Every feature gets sim tests (`tests/sim/*.test.js`) and, if visible, a scene (`tests/scenes/*.js`) that saves a check picture.
- Never edit the stamp block in index.html by hand; run `node tools/stamp.js` (also after re-baking).

## Decided (PLAN §9.1, §10)
- Track bits per tile; the track graph is derived from them.
- 1 tile = 16 m; lengths in tiles, speeds in km/h. Loco ≈ 1.5 tiles, coach/wagon 1 tile.
- Trains reverse at termini/buffer stops (tender-first = lower limit); wyes/turntables lift it.
- Passengers carry a destination village in the data; first version "any stop of this train".
- Cargo: stock per station per cargo, decays slowly; loading takes time per wagon; partial unless "full load".
- Time: step 0.1 s; day 300 steps (30 s at 1×); month 10 days; year 12 months (1 h); seasons 3 months. 4× = 40 steps/s, frame budget.
- Never game over. Factory and wood workshop are end points. No roads, no underground mine game.

## Code map
- `main.js` start-up and frame loop · `core/loop.js` steps from real time · `core/version.js` reload notice
- `sim/rng.js` sfc32 · `sim/clock.js` calendar · `sim/world.js` state, step, snapshot, hash
- `render/voxel.js` primitives, build, render (Node + browser) · `render/atlas.js` loader · `render/frame.js` depth compositor · `render/font.js`
- `render/screen.js` 640×360 canvas · `render/boot.js` placeholder (until A3) · `render/gallery.js` `?view=gallery`
- `models/palette.js` materials · `models/kit.js` shared parts · `models/index.js` what is baked · `docs/style.md` art rules
- `ui/hud.js` top bar, debug (F3), notices · `ui/strings.js` all text
- `demo/ashby.html` the original demo (reference; the atlas scene compares against it)

## Commands
- `node tools/serve.js` → http://localhost:8080/ (`?seed=`, `?speed=`, `?debug=1`, `?steps=N`)
- `bash tools/check.sh [--fast]` all checks, failures only · `node tools/shot.js [scene]` → `shots/`
- `node tools/bake-atlas.js` after any change in `models/` (check fails if the atlas is stale)
- Console: `game.info()`, `game.world`, `game.setSpeed(4)`
