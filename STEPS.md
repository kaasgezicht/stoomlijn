# Steps (work list)

The design is in `PLAN.md`. Each step names the sections it needs ("Refs"); read only those.

## Next up
**C1 Track data and pieces.** (Phase B is done: the benchmark baseline in `bench/` is now B3's.)

Handover from B3 (20 Dec 2026):
- Done: the generator places sites after the forests (`sim/gen/village.js`, `industry.js`, `scenery.js`, helpers in `siteutil.js`): villages (14x14 footprint kept for growth, street/cross/grid lane plans, plots facing a lane, a hamlet of 4-7 cottages, a duck pond in crossroads villages), the five industries by ground rule (sawmill by a forest, coal mine in hills, iron mine against a hillside, workshop and factory near a village; rules relax step by step so every type exists), farms (farmhouse, barn, fields in rows, fenced pasture, some ponds), rocks. Villages and Industries sliders (New game, presets, older settings get 5); generator v3. `map.objects` + `map.sites` come from the seed like the trees; flags `site`, `built`, `rowsY`, rocks; grounds lane, wheat, plough, yard. Buildings are voxel models (`models/sites/`) drawn into the chunks with every pixel owned by one footprint tile (`render/objects.js`, `props.js`), so they cross chunk edges seamlessly and show at every zoom. Animals (`render/animals.js`): the demo's sheep, rabbits and ducks, position a pure function of time, drawn at 1x only, 10 steps/s.
- Tested: `sites.test.js` (counts, no overlaps, level yards, clear track row, open track ends, ground rules, lanes and plots, farms, rocks), `objects.test.js` (pixel ownership, seams with buildings across chunk edges, height under ABOVE, animals stay in zones), 50 seeds: every industry type and >= 4 villages on the main piece of land; scene `sites` (sheet on `shots/sites.png`, animals move with the clock). 2048^2 generates in ~3 s (was 2.5).
- Open (each written into its step as "Carried over"): built tiles block track, worker imports unstamped → C1; building clears trees/rocks, flag and building edits in the save → C2; village and station names → D1; seasons in the terrain → L1; animals at 1/2 and 1/4 → L2; your 60 fps check, dry basins, model build hitch → M2. Industry track rows stay empty until H/I add the machinery.
- Next: C1 track data and pieces; track must not cross `built` tiles, and the industry track rows are where stations join (H/I).
---

## How big a step is, and how a step runs

**One step = one session = one area of the game, finished.**
- Big enough to need its context only once: the step text, 1–3 PLAN sections, and the 3–8 files it touches.
- Small enough to stay good: roughly ≤ 1 000 new lines, one hard problem at a time, everything tested before the commit.
- Steps marked ⚠ are the heaviest. If one runs over, finish at a clean point, commit, and split the rest into "b" (STEPS.md updated).
- Three to five steps make a **phase**; each phase ends with something to play and the benchmark.

**Every session:**
1. Read `CLAUDE.md`, this file's "Next up", the step, and its Refs.
2. Questions first if anything is unclear.
3. Build it, then write the tests (simulation tests, plus a scene and check picture if visual).
4. Run the checks; fix what they find.
5. Update "Next up" with a 3-line handover (done / open / next), add a line to `LOG.md`, commit and push, publish the playable page.
6. You play it and report. Feedback becomes a fix at the start of the next step, or a new step.

**"Done when"** lists what must be true before the step counts as done. The tests check it.

---

## Phase A: Foundations (4 steps)

**A1 Repository and skeleton.** ✅ done 19 Dec 2026. Refs: §7, §8, §9.1, §9.5
- Repository, folder layout, `CLAUDE.md` (≤ 3 KB, with the 9.1 decisions written in), `LOG.md`, this file.
- Seeded random generator, fixed 10 Hz game clock with pause/1×/2×/4×, main loop with interpolation.
- Test tools: `node --test` for the simulation, `tools/shot.js` (Playwright scene → picture), `tools/check.sh` (everything, prints failures only).
- Version stamp on file names; the page that GitHub Pages serves.
- *Done when:* `check.sh` passes; the page loads on GitHub Pages; the loop test proves 4× = 40 steps per real second.

**A2 Renderer core and art kit.** ✅ done 19 Dec 2026. Refs: §6, §7, §9.4
- The demo's voxel builder, voxel-to-sprite renderer, depth compositing and pixel font as modules.
- `tools/bake-atlas.js`: recipes → atlas PNG + JSON (32 angles, or 4 rotations for buildings).
- A recipe kit (walls, roofs, windows, chimneys, wheels, boilers), a palette file, `docs/style.md` (light, ramps, outlines, voxel size).
- *Done when:* the demo's station, loco and coach come from the atlas and look the same as in the demo (picture side by side); the atlas loads in under 1 s.

**A3 Map, chunks and camera.** ✅ done 19 Dec 2026. Refs: §6, §9.3, §9.4
- Tile arrays (height, ground, flags) and the tile access API; a test map of 2048² from noise.
- Chunks of 16×16 tiles drawn in a worker with depth, cached; only dirty chunks redrawn.
- Camera: drag, edge panning, keys, touch; whole-number zoom steps, half- and quarter-size chunk images, the map view (1 px per tile).
- The benchmark scene (scroll, zoom out, fly across 2048²) with numbers saved.
- *Done when:* 60 fps while scrolling on your Mac; no gaps or seams at chunk edges (picture); benchmark baseline in `bench/`.

**A4 Saves and shell.** ✅ done 20 Dec 2026. Refs: §6, §9.3, §9.5
- Save = seed + changes, versioned, with a migration chain; IndexedDB; autosave; compressed export and import.
- Main menu (new game with size and seed, load), settings, debug overlay, crash overlay, the bug button (save + camera + picture + note).
- *Done when:* round-trip test (save → load → identical state); a broken save shows a clear message instead of a blank page.

## Phase B: The world (3 steps)

**B1 World generator.** ✅ done 20 Dec 2026. Refs: §6, §9.3
- Coarse height map with mountain ranges (up to 32 levels), valleys, rivers carving canyons, lakes; fine detail per chunk.
- Runs in a worker with a progress bar; same seed = same world.
- A 50-seed check: every world has enough flat land, varied relief, and connected lowlands.
- *Done when:* a sheet of 6 seeds in map view looks varied and believable; 2048² generates in under ~20 s.

**B2 Terrain drawing.** ✅ done 20 Dec 2026. Refs: §1 (changed to fit), §9.4
- Slope tiles, cliff faces with rock layers, animated water, river tiles, one waterfall piece; ground types (grass, rock, sand, snow on peaks); forests with tree variety from the demo.
- Things behind terrain drawn as outlines through it (tested with a dummy sprite).
- *Done when:* pictures of a canyon, a mountain, a lake and a river at all zoom levels; benchmark not slower than A3 by more than 15 %.

**B3 Sites and scenery.** ✅ done 20 Dec 2026. Refs: §3, §9.2
- Village sites with a planned street layout and plots; industry sites (forest + sawmill, wood workshop, coal mine, iron mine, factory) by spacing rules on suitable ground.
- Scenery: rocks, animals from the demo, farms as scenery.
- *Done when:* the 50-seed check finds every industry type and at least N villages reachable over land on every seed; picture of a village site and each industry site.

## Phase C: Track (6 steps)

**C1 Track data and pieces.** Refs: §4.1, §9.1
- Track bits per tile, the track graph derived from them with incremental updates.
- Sprites for every piece (straight, diagonal, wide and tight curves, gradients, switches, diamonds, buffer stops), drawn into chunks; the wear palette hook.
- A console API to lay track for tests.
- Carried over: track may not be laid on `built` tiles (houses, industry buildings); an industry's track row (`site`, not `built`) is where its siding goes.
- Carried over (A3): workers load `render/terrain.js` stamped, but its own imports are not, so after an update a worker can run old code. Stamp the worker's imports too.
- *Done when:* 30 test layouts give the right graph (nodes, edges, lengths, grades); picture sheet of every piece in both axes.

**C2 Pieces tool and the build pipeline.** ⚠ Refs: §4.2, §4.3
- Build bar; the Pieces tool (gold rings, piece palette, build head, camera follows, ends snap).
- One pipeline for all tools: ghost (green/amber/red with reasons) → cost breakdown → validate → automatic earthworks → build; demolish with refund; undo; branching from mid-line puts in a switch.
- Carried over (B2, B3): building clears trees and rocks from its tiles; built tiles and other sites are obstacles in validation. Changes to tree, rock and site flags, and removed buildings, must go into the save's edits (today the save only holds height and ground edits).
- *Done when:* a loop with a branch is built by mouse in the scene test; validation tests (steep, water, obstacles, crossing at a bad angle).

**C3 Bridges and tunnels.** Refs: §4.1, §4.3, §9.4
- Bridges: girder, brick viaduct with piers down to the ground, timber trestle; ramps; over rivers, canyons and other track (clearance rule).
- Tunnels with portals; hidden track shown dotted when selected; costs per tile.
- *Done when:* pictures of a viaduct over a canyon, a girder bridge over track, a tunnel through a mountain; depth is right with a dummy train on and under a bridge.

**C4 Draw tool and height profile.** Refs: §4.2, §4.3
- Stroke → valid piece sequence (curve and grade limits), extends from rings, joins on rings.
- The height-profile panel (shared with Route).
- *Done when:* 20 recorded strokes give sensible track (pictures); a stroke that can't be built shows red with the reason.

**C5 Route tool.** ⚠ Refs: §4.2, §9.3
- A* in a worker over (tile, direction, height): costs for length, curves, grade, earthworks, bridges, tunnels; the four preferences; the grade ladder; limits for bridge and tunnel length; crossing other lines on/off.
- Progress and cancel; drag a waypoint and search again.
- *Done when:* 50 random start/end pairs on 3 seeds all give a route or a clear "no route"; the average search is under 2 s; pictures of each preference over the same mountain.

**C6 Double track, templates and terraforming.** Refs: §4.3, §5.1
- Parallel double track (with the same bridges and tunnels), crossovers.
- Junction templates: passing loop, double-track junction, station throat, flying junction, wye.
- Terraform tool: raise, lower, level an area, with costs.
- *Done when:* each template placed on flat and sloped ground (picture sheet); the graph tests pass for each.
- **End of phase C**: the benchmark with 5 000 tiles of track.

## Phase D: Trains and stations (4 steps)

**D1 Stations: the core.** ⚠ Refs: §2.1, §2.2, §2.5
- Station object and station tiles; placing a halt and a station on straight track; joining tiles; naming.
- Modular building (ends, bays, entrance), platforms and canopies that never hide trains; catchment preview; depots.
- Carried over (B3): villages get names in the generator (none yet); a station takes the name of its village; a station on an industry's track row belongs to that industry.
- *Done when:* stations of length 2–8 in both axes look right (picture sheet); placement tests (slope, curve, obstacles, joining).

**D2 Trains run.** ⚠ Refs: §1 (carries over), §9.4
- Rolling stock as data (the small tank engine, one bigger loco, a coach); buy at a depot with the wagon editor; clone; sell.
- Physics: pulling power, weight, gradients, curve and switch limits, braking; movement on the graph with smooth sub-pixel positions; cars placed right on curves and diagonals.
- Smoke, steam, sparks; follow camera.
- *Done when:* physics tests (a heavy train slows on a grade, stops before a buffer stop); a train runs a loop at every zoom without jitter (picture series).

**D3 Orders and routing.** Refs: §5.2 (orders), §9.1, §9.2
- Train routing over the graph (A*, cached, cleared per area on edits).
- Orders: stops, waypoints, non-stop, full load, preferred platform. Stopping position on platforms; reversing at termini and buffer stops (9.1); "lost" status.
- Train panel with an orders editor.
- *Done when:* tests for routing, reversing, lost trains, and too-long trains at short platforms.

**D4 Passengers and money.** Refs: §2.6, §1 (money), §9.1
- Villages make passengers (first simple model); waiting crowds; boarding and alighting timed at the doors (from the demo); fares by distance and time.
- Money: cash, loans, interest, daily ledger, income pop-ups; never game over.
- The automatic player for balance tests (builds a line between two villages, buys a train).
- *Done when:* the A↔B line earns money in the auto-player run; the money stays balanced (income − costs = change in cash) in a long test.

## Phase E: Junctions, signals, many trains (3 steps)

**E1 Junctions and blocks.** Refs: §5.1
- Switches set by reservations and by hand; diamonds and crossovers; the block system; trains wait for free blocks and never run a red (they brake as hard as needed, as in Trein).
- *Done when:* the random test (2–10 trains, random layouts with passing loops, 1 hour of game time at high speed) never has a collision.

**E2 Signals.** Refs: §5.2
- Block, path and one-way path signals; platform signals placed automatically.
- Tools: single, drag to place every N tiles, "signal this line"; sprites with moving arms and night lamps, shapes per type; the block overlay; tap a signal to see why it's red.
- *Done when:* signal tests (path signals let crossing routes pass, one-way blocks wrong-way entry); picture of each signal type and of the block overlay.

**E3 Many trains.** ⚠ Refs: §2.4 (platform choice), §5.2, §9.2, §9.3
- Platform choice at multi-track stations; deadlock detection and warnings; stuck and lost handling.
- Train list (status, profit, running costs, go-to).
- Simulation time budget with an automatic slowdown notice.
- *Done when:* 200 random trains run 1 game day without collisions; the benchmark with 100 trains on 2048² holds 60 fps at 1× and the target at 4×.

## Phase F: Stations grow (3 steps)

**F1 Lengthening and shortening.** Refs: §2.3
- Drag station ends; obstacle and grade checks with reasons; costs and refunds; the modular building and canopy update.
- Warnings for trains longer than their platforms (wagon editor and orders).
- *Done when:* tests for lengthening into obstacles, over slopes, while a train stands there; picture of a station at lengths 2, 5 and 8.

**F2 More tracks and platforms.** ⚠ Refs: §2.2, §2.4, §2.5, §5.1
- Station classes and their upgrades; "Add track" with side and island platforms; footbridge or subway; "Connect automatically" with a station throat.
- Terminus layout with a concourse; the grand station with its see-through train shed.
- *Done when:* a picture sheet of every class (through and terminus); trains use all platforms in the auto-player run.

**F3 Station ratings and life.** Refs: §2.6
- Rating from frequency, waiting, speed, crowding, class and age; its effect on passengers and cargo.
- The building follows its village's level; crowds walk over footbridges.
- *Done when:* rating tests (a well-served station rises, a neglected one drops); a picture of crowds on an island platform.

## Phase G: Villages into cities (3 steps)

**G1 Village layout and building sets.** ⚠ Refs: §1 (village growth), §9.2
- Streets and plots from the site plan; building sets per level as modular recipes: Hamlet cottages, Village houses and inn, Town terraces, shops and church, City blocks and town hall.
- Villages keep track, stations and their reserved space free; demolishing houses for track has a price.
- *Done when:* a picture sheet of one village at all 4 levels on the same footprint (it gets denser and taller, not wider).

**G2 Growth and passenger destinations.** Refs: §1 (village growth), §9.1
- Growth points from transport → levels; plots rebuilt bigger and taller; demand grows with level.
- Passengers with destination villages and changes at shared stations (the second stage of 9.1).
- News messages.
- *Done when:* growth tests; a village served for 1 game year in the auto-player reaches Town.

**G3 Money panel and balance.** Refs: §1 (money), §9.2
- Ledger and graphs per train, per station and for the company; company value; loans panel; difficulty setting.
- Prices tuned with the auto-player.
- *Done when:* the auto-player's money curve (picture) rises steadily without a fast runaway on normal difficulty.

## Phase H: The wood chain (3 steps)

**H1 Cargo and wagons.** Refs: §3, §9.1 (cargo), §9.2
- Station stocks per cargo, production and acceptance through catchments, loading time per wagon, full load.
- Wagon types: timber wagon, coal hopper, ore hopper, with load stages (empty → full) as sprites.
- Payment by amount × distance; forests feed the sawmill.
- *Done when:* cargo tests (stock caps, decay, partial and full loads); a picture of each wagon at each load stage.

**H2 The sawmill station.** ⚠ Refs: §3 (sawmill), §2.1
- The compact layout; the gantry crane as a state machine (travel, trolley, hoist, grab, lift, travel, lower, release); the train draws forward per wagon; log piles shrink.
- Away from the camera the same timing runs without drawing.
- *Done when:* a frame strip of one full crane cycle (picture); the loaded amount equals what the crane put on, both on and off screen.

**H3 The wood workshop station.** Refs: §3 (wood workshop)
- Unloading crane, timber yard stacks that grow, workshop activity; growth points to a nearby village.
- *Done when:* a full sawmill → workshop run in the auto-player earns money and grows the village; a picture of the yard filling up.

## Phase I: Coal and iron to the factory (3 steps)

**I1 The coal mine station.** ⚠ Refs: §3 (coal mine)
- Headframe with turning winding wheels, tubs, tipple, bunker over the track, chute; the coal heap rising in each hopper; the train drawing forward.
- *Done when:* a frame strip of one loading cycle; the amounts match on and off screen.

**I2 The iron mine station.** Refs: §3 (iron mine)
- Adit in a hillside, ore tubs on a trestle, ore bins with pocket chutes, crusher house; reuses I1's loading logic.
- *Done when:* a frame strip of one loading cycle; a picture on a hillside site.

**I3 The factory station.** ⚠ Refs: §3 (factory)
- Unloading pit with opening hopper doors, conveyor, coal and ore stockpiles that grow, blast furnace with skip hoist; better output with both inputs.
- Industries grow when served and shrink when ignored; stock caps.
- *Done when:* a frame strip of unloading; production tests; the full coal + iron chain in the auto-player.

## Phase J: Maintenance and servicing (3 steps)

**J1 Track wear.** Refs: §1 (track wear)
- Wear from traffic (by weight) and age; speed limits 60/40/20 km/h; broken track closes the line; worn palettes; sparks; tap the track for health with the explanation; a wear overlay.
- *Done when:* wear tests (heavy trains wear more, limits apply, trains stop before broken track); a picture of the four wear stages.

**J2 Maintenance crews.** Refs: §1 (maintenance vehicle)
- The platelayers' gang with a trolley; later the maintenance train. A job over a whole line, tile by tile; trains wait or the crew steps aside; the automatic upgrade.
- *Done when:* a worn line is repaired completely in a test while trains keep running; a picture of the crew at work.

**J3 Coal, water and the engine shed.** Refs: §1 (fuel and breakdowns)
- Coal and water use; water towers and coal stages beside the track as stops in orders; the engine shed as a depot upgrade; breakdowns and ageing.
- *Done when:* tests (a train without servicing stops and is rescued, servicing lowers breakdowns); a picture of a loco taking water.

## Phase K: Progression (2 steps)

**K1 The store and the roster.** Refs: §1 (store, locos)
- The store page with turning previews from the atlas; all locos as data and recipes: tank engine → 4-4-0 → 0-6-0 → 2-8-0 → DB 01-style express; bigger wagons.
- *Done when:* every loco and wagon in the store with its preview (picture sheet); buying unlocks it in the depot.

**K2 Upgrades, milestones and the guided start.** Refs: §2.2, §9.2
- Upgrades for station classes, crane speed, steel bridges, path signals, automatic maintenance; milestones (passengers carried, towns served) that unlock and reward; the short skippable guided start.
- *Done when:* a fresh game in the auto-player reaches the first three milestones; the guided start can be completed and skipped.

## Phase L: Living world (2 steps)

**L1 Day, night and seasons.** Refs: §1 (seasons)
- Light palettes through the day; lit windows, lamps, signal lamps, furnace glow; season palettes, snow, autumn trees, lake ice.
- Carried over (B2, B3): seasons in the terrain as well: grass, trees and fields (wheat ripens, ploughed in winter).
- *Done when:* one view at 4 times of day × 4 seasons (picture sheet); the benchmark doesn't drop by more than 10 %.

**L2 Weather, wildlife and sound.** Refs: §1 (seasons), §9.5
- Rain, snow, fog, cloud shadows; more animals and village life; sound engine with distance and a limit; music and ambience.
- Carried over (B3): animals are drawn at 1x only; show them at 1/2 (and maybe 1/4).
- *Done when:* a picture of each weather; at most N sounds at once, silence in a hidden tab.

## Phase M: Finishing (2 steps)

**M1 Usability.** Refs: §9.3, §9.5
- Lists with go-to, message log, bookmarks, map search, keyboard shortcuts, touch polish, all text in one file, colour-blind check.
- *Done when:* you play a 30-minute session without needing to ask how something works.

**M2 Big-map and quality pass.** Refs: §6, §9.3–9.5
- The benchmark on 2048² with a large network; atlas and memory audit; save migration tests over every version; 50-seed run; a long auto-player run (several game years) with nothing stuck.
- Carried over: 60 fps on your Mac at 2048² still to be confirmed by you (A3). A few dug lake basins stay dry inside a low ring (B1). A chunk worker builds each building model the first time it meets one (~70 ms for an industry): build them ahead if it shows as a hitch (B3).
- *Done when:* all checks green; a list of remaining issues, each fixed or planned.

## Later, if wanted
- Roads; turnable views; manual train control; more cargo; scenery ships and balloons.

---

**Total:** 39 steps in 13 phases, so about 39 sessions. The steps marked ⚠ may become two.
