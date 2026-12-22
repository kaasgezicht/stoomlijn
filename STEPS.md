# Steps (work list)

The design is in `PLAN.md`. Each step names the sections it needs ("Refs"); read only those.

**Progress (22 Dec 2026):** 46 of 55 steps done (A1-A4, B1-B3, C1, C2, C2b, C3, C3b, C4, C5, C6, C6b, D1, D2, D3, D4, D5, E1, E2, E3), the whole Fast track (FT1, FT1b, FT2a, FT2b, FT3), the resources and market of PLAN §26, and with it J1 and J2 (track wear, repair train). Phases A-J are done (J1 and J2 have small leftovers), and J3. Phases U (the interface) and K are done; then the twelve new steps of phase V (the player's wishes, not in that count), then L and M.

## Next up
**V1 Faster trains, no ring** (phase V below; its question has a default in PLAN §62.7). After phase V: L1b Seasons.

Handover from L1a Day and night (22 Dec 2026, PLAN §58, §28):
- Done: light through the day, lit windows, lamps, signals and furnace, bridge shadows, the switch in Settings. No save change (still v34). Tests light; scene night. L1 was split: the seasons are L1b.
- Benchmark: end of PLAN §58; `HOUR=22 node tools/bench.js` flies by night, `HOUR=12` by day.
- Open, for the player: whether nights are light enough on their phone, and how smooth they are there (now in M1); 60 fps at 2048² on their Mac (M2).
- Next: phase V, then L1b. The benchmark may not drop by more than 10 %.

Feedback after L1a (22 Dec 2026, PLAN §59): Buy always in view on a phone, floating station signs, the DR Class 01 remade at double density. Tests fine, shed; scenes storephone, dr01. The other engines and wagons in finer detail: now V8.
Then: a testing switch in Settings (PLAN §60; test testing, scene testing). No save change.

## Fast track (PLAN §21): a playable base game first
Lean steps, in this order. After each one: check, commit, push, and you play it. What a step leaves out stays in the full step named.

**FT1 Money and passengers.** Refs: §21.1, §2.6, §1 (money), §9.1 · lean D4
- Passengers from villages near a station (village size, catchment), a waiting count at the station; a stopping train boards up to its seats and pays out at the next station: fare by distance, a bonus for speed, comfort of first class; "+£" rising from the train.
- Cash in the top bar; building, demolishing and undo spend and refund (`builder.spent`), stations cost (`stationCost`), trains cost (`data/stock.json`); running costs per train per day; one loan with interest; a plan you can't afford is red; never game over.
- Left for D4: the automatic player and the long balance test; boarding timed at the doors.
- *Done when:* tests (a train between two villages earns money; income − costs = change in cash over a long run); a picture of a station with waiting passengers and a train paying out.
- ✓ Done 21 Dec 2026 (handover above; PLAN §22).

**FT1b Wood stations.** ✓ Done 21 Dec 2026 (handover above; PLAN §23), with the New game map preview (PLAN §24.1). Took over most of H2 and H3.

**FT2a Coal, iron and factories.** ⚠ Refs: §21.2 (first point), §23, §24.2, §3 (coal mine, iron mine, factory) · lean H1, I1-I3
- ✓ Done 21 Dec 2026 together with FT2b (handover above; PLAN §25).
- Ask PLAN §24.2 first (unlock, how detailed the animations are, growth, sliders).
- Hopper wagon (coal or ore) with load stages; stations at the colliery and the iron mine that load it, and at the factory that unload it; pay on delivery by distance like wood; the factory makes iron from both into the company stock.
- Reuse the wood pattern: `data/cargo.json`, `sim/rail/industries.js` (stock, growth, plateau), `woodplan.js` (a station on an industry's track row), `gantry.js` (train held, state machine, amounts equal to what was put on), `render/gantry.js`. Clear the static yards in `models/sites/industry.js` where the machinery comes, as was done for the sawmill.
- Carried over from FT1b: a separate freight book in the Money panel (wood now lands in "Fares and freight"); show why the crane waits (strings `yardFull`, `noLogs` exist but nothing shows them); the Wood tool still shows the "New station" button, which does nothing there; `ui/stationtool.js` has the 200 written in instead of reading `data/stations.json`.
- *Done when:* tests (hoppers load and unload the right amounts; iron stock rises only when both inputs arrive; longer pays more; save round trip and migration); a frame strip of loading and of unloading.

**FT2b The fuel loop and upkeep.** ⚠ Refs: §21.2 (coal fuels, iron builds, upkeep), §1 (fuel and breakdowns) · lean J3
- ✓ Done 21 Dec 2026 (PLAN §25).
- Coal bunker per loco, burnt by work; coal stages at depots filled by deliveries; refill when stopping; "Out of coal" crawl at 10 km/h.
- New locos need iron as well as money; ageing, breakdowns, overhaul in a depot (money + iron).
- Left for J3: water, the engine shed.
- *Done when:* tests (a coal train fills a coal stage and the next train refills there; a loco runs dry and crawls; a loco can't be bought without iron); a picture of the panels showing coal and iron.

**FT3 Routes.** Refs: §21.3, §5.2 (orders), §20.2 · lean D3
- A list of stops per train (tap stations to add), A* over the track graph, switches set as the train reaches them; "Go to depot"; Sell only in a depot; a warning when two trains' routes share track.
- ✓ Done 21 Dec 2026 (PLAN §26.5), with stop modes (until full, unload only, no loading) and the "no way" status.
- Left for D3: waypoints, non-stop, preferred platform.
- *Done when:* routing tests (the shortest way through a junction, reversing at a terminus, a stop list run twice); a picture of the orders panel.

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

## Phase C: Track (6 steps, plus C2b, C3b, C6b)

**C1 Track data and pieces.** ✅ done 20 Dec 2026. Refs: §4.1, §9.1
- Track bits per tile, the track graph derived from them with incremental updates.
- Sprites for every piece (straight, diagonal, wide and tight curves, gradients, switches, diamonds, buffer stops), drawn into chunks; the wear palette hook.
- A console API to lay track for tests.
- Carried over: track may not be laid on `built` tiles (houses, industry buildings); an industry's track row (`site`, not `built`) is where its siding goes.
- Carried over (A3): workers load `render/terrain.js` stamped, but its own imports are not, so after an update a worker can run old code. Stamp the worker's imports too.
- *Done when:* 30 test layouts give the right graph (nodes, edges, lengths, grades); picture sheet of every piece in both axes.

**C2 Pieces tool and the build pipeline.** ⚠ ✅ done 20 Dec 2026. Refs: §4.2, §4.3
- Build bar; the Pieces tool (gold rings, piece palette, build head, camera follows, ends snap).
- One pipeline for all tools: ghost (green/amber/red with reasons) → cost breakdown → validate → automatic earthworks → build; demolish with refund; undo; branching from mid-line puts in a switch.
- Carried over (C1): the renderer only draws an earth bank under track above the land; track below the land is hidden by it. Automatic earthworks must cut or fill the land (height edits in the save) so track is never buried. `Track.whyNot` still allows a 90-degree kink (two halves meeting at a point at 90 degrees, which become two dead ends): the build validation should refuse it ("crossing at a bad angle").
- Carried over (B2, B3): building clears trees and rocks from its tiles; built tiles and other sites are obstacles in validation. Changes to tree, rock and site flags, and removed buildings, must go into the save's edits (today the save only holds height and ground edits).
- *Done when:* a loop with a branch is built by mouse in the scene test; validation tests (steep, water, obstacles, crossing at a bad angle).

**C2b Build pipeline: tests and polish.** ✅ done 20 Dec 2026. Refs: §4.3
- Carried over (C2): Node tests for `sim/build/` (the C2 "Done when"): validation (too steep, water, buildings, industry yard vs its track row, crossing at a bad angle, heights that don't meet, a switch on a slope), earthworks (cut, fill, slopes eased, refused next to water, buildings and other track, too much earth, amber thresholds), build then undo gives back the same world hash, demolish refunds half and undo re-lays, the undo list stops at 20, save v5 round trip with flag edits and the v4 → v5 migration.
- Carried over (C2): the ghost is drawn as straight bands over the frame, not depth tested and not smoothed like the real track; draw it with `render/track.js` curves (tinted) and hide the parts behind hills, or at least follow the curves.
- Carried over (C2): Demolish shows no refund while hovering (only after the click); the status line should show "lifts N pieces, X back" under the cursor. A drag that demolishes makes one undo entry per tile: group a drag into one entry.
- Carried over (C2): check the build bar on a phone (the `mobile` scene: it must not cover the zoom buttons or the HUD, buttons ≥ 44 px) and that touch taps place the head and pieces; keys are not yet tested in a scene.
- Carried over (C2): earthworks keep each tile's ground type; deep cuts should show rock (or earth) on their steep faces, fills earth until grass returns (ties in with L1 seasons). Undo keeps the corner and flag indices in the edited sets (values restored), so saves carry a few needless edits: drop an edit when its value is back to the generated one.
- Carried over (C2): prices sit in `sim/build/costs.js`, but content belongs in `data/*.json` (CLAUDE.md). There is no data loader yet: add one that works in the sim, the workers and Node, and move the prices there.
- Carried over (C2): `ui/build.js` takes an unused `onNotice`; messages show in the bar's status line only.
- *Done when:* the build tests above pass; the ghost follows curves in the `build` scene picture; the `mobile` scene shows the build bar usable.

**C3 Bridges and tunnels.** ✅ done 20 Dec 2026 (split, C3b follows). Refs: §4.1, §4.3, §9.4
- Bridges: girder, brick viaduct with piers down to the ground, timber trestle; ramps; over rivers, canyons and other track (clearance rule).
- Tunnels with portals; hidden track shown dotted when selected; costs per tile.
- *Done when:* pictures of a viaduct over a canyon, a girder bridge over track, a tunnel through a mountain; depth is right with a dummy train on and under a bridge.

**C3b Drawing bridges and tunnels.** ✅ done 20 Dec 2026. Refs: §9.4, §15
- Carried over (C3): draw the structures under a bridge deck (`render/track.js` draws the deck track of layer-1 pieces without banks; `v.spanAt(x, y)` gives the span): timber trestle bents every tile down to the ground with bracing; girder bridge with side girders (truss) and abutments; brick viaduct with arches and piers down to the ground; abutments where a bridge meets the land. All per tile into the chunk that owns the tile (piers reach down: check the chunk image bounds hold them).
- Carried over (C3): tunnel portals (stone arch faces set into the hill, facing out) at both ends; tunnel track is not drawn. While a build tool is on, show tunnels dotted (their centre line from end to end) over the frame; also the ghost of a planned tunnel (dotted, in the status colour).
- Carried over (C3): the ghost of a bridge should show its structure too, tinted (`render/ghosttrack.js` passes the plan's spans to `drawTrack`).
- Carried over (C3): a `bridges` scene: a viaduct over a canyon, a girder bridge over track, a timber trestle, a tunnel through a mountain, built with the Pieces tool by keys B/U/V; depth right with a dummy train (a sprite in `game.view.sprites`) on a bridge and one under it (check frame depths, picture).
- Carried over (C3): the build bar on a phone with the two new groups (Bridge/Tunnel, bridge type): check the `mobile` scene picture still leaves the zoom buttons free.
- *Done when:* pictures of a viaduct over a canyon, a girder bridge over track, a tunnel through a mountain; depth is right with a dummy train on and under a bridge.

**C4 Draw tool and height profile.** ✅ done 20 Dec 2026. Refs: §4.2, §4.3
- Stroke → valid piece sequence (curve and grade limits), extends from rings, joins on rings.
- The height-profile panel (shared with Route).
- Carried over (C2b): zoomed out (1/2, 1/4) the world view draws no sprites, so the ghost falls back to flat bands over the frame (`drawPlan` in `render/ghost.js`); draw the track ghost at those levels too (downscaled like the chunks).
- Carried over (C2): add Draw and Route to the build bar's dock (`ui/build.js`, icons in `ui/icons.js`; they were taken out while they don't work); a stroke should end as pieces for `checkPlan` / `world.builder.build` like the Pieces tool (`sim/build/pieces.js`), so the ghost, price and reasons come for free. The Pieces tool has no height profile yet: show it there too.
- *Done when:* 20 recorded strokes give sensible track (pictures); a stroke that can't be built shows red with the reason.

**C5 Route tool.** ✅ done 20 Dec 2026. ⚠ Refs: §4.2, §9.3
- A* in a worker over (tile, direction, height): costs for length, curves, grade, earthworks, bridges, tunnels; the four preferences; the grade ladder; limits for bridge and tunnel length; crossing other lines on/off.
- Progress and cancel; drag a waypoint and search again.
- *Done when:* 50 random start/end pairs on 3 seeds all give a route or a clear "no route"; the average search is under 2 s; pictures of each preference over the same mountain.

**C6 Double track, templates and terraforming.** ✅ done 20 Dec 2026. Refs: §4.3, §5.1
- Double track with the ordinary tools (tested beside a line on flat land, slopes, cuttings, banks, a bridge, a tunnel); crossovers as templates (PLAN §18).
- Junction templates: crossover, scissors, passing loop, double-track junction, station throat, flying junction, wye (`sim/build/templates.js`, the Junctions tool `ui/templates.js`).
- Terraform tool: raise, lower, level, smooth with a brush or an area, water filled and dug, with costs (`sim/build/terraform.js`, the Land tool `ui/terraform.js`).
- *Done when:* each template placed on flat and sloped ground (picture sheet); the graph tests pass for each.

**C6b Track drawing speed (the phase-C benchmark).** Refs: §6, §9.4 · done 21 Dec 2026 (stamps per piece shape; the 1/4 rest went to E3)
- Carried over (C6): the phase-C benchmark (`node tools/bench.js`, now with 5 000 tiles of track built along the flight) holds 60 fps, but a chunk with track takes about 21 ms to draw against 8.6 ms without (Node: 4.7 ms for a bare chunk, 21.7 ms with 64 track tiles; `render/track.js` samples about 2 500 points a tile, ballast, sleepers, rails and banks). Flying at 1/4 the workers fall behind: 99% of frames miss chunks (7% without track); at 1x 17% (10%). Make track drawing several times faster: e.g. stamp pre-drawn pieces (per piece, grade and wear, with depth) instead of sampling, fewer samples for the 1/2 and 1/4 images, skip banks where the earthworks already meet the track. Removing the colour closures alone gave only 10%. The baseline was not saved with these numbers: save it (`--save`) when they are fixed.
- Carried over (C5): measure the Route tool's search times on a phone (Node: about 0.2 s average, the longest about 1.5 s).
- *Done when:* the benchmark with 5 000 tiles of track misses chunks in no more frames than without track (within a few per cent) at every zoom; the track pictures (`track`, `bridges`, `templates` scenes) look the same as before.
- **End of phase C.**

## Phase D: Trains and stations (5 steps)

**D1 Stations: the core.** ✅ done 21 Dec 2026 (first version 20 Dec). Refs: §2.1, §2.2, §2.5, §19
- Station object and station tiles; placing a halt and a station on straight track; joining tiles; naming.
- Modular building (ends, bays, entrance), platforms and canopies that never hide trains; catchment preview; depots.
- Carried over (B3): villages get names in the generator (none yet); a station takes the name of its village; a station on an industry's track row belongs to that industry.
- *Done when:* stations of length 2–8 in both axes look right (picture sheet); placement tests (slope, curve, obstacles, joining).

**D2 Trains run.** ✅ done 21 Dec 2026 (first version 20 Dec). Refs: §1 (carries over), §9.4, §16, §20
- Rolling stock as data (the small tank engine, the 4-4-0, three coaches); buy at a depot with the wagon editor; clone; sell.
- Physics: pulling power, weight, gradients, curve and switch limits, braking; movement on the graph with smooth sub-pixel positions; cars placed right on curves and diagonals.
- Smoke, steam, sparks; follow camera.
- *Done when:* physics tests (a heavy train slows on a grade, stops before a buffer stop); a train runs a loop at every zoom without jitter (picture series).

**D3 Orders and routing.** ✅ done 22 Dec 2026 (PLAN §26.5, §26.5.7). Refs: §5.2 (orders), §9.1, §9.2
- Mostly done in FT3 (PLAN §26.5): stop lists, routing (A*), switches set by the train, turning round at line ends and in stations, modes, "Go to depot", "no way" status, the Route panel.
- Done in the loop: via points, drive through, a platform per stop, long trains.
- *Done when:* tests for these.

**D4 Passengers and money.** ✅ done 22 Dec 2026 (PLAN §22, §22.6). Refs: §2.6, §1 (money), §9.1
- Villages make passengers (first simple model); waiting crowds; boarding and alighting timed at the doors (from the demo); fares by distance and time.
- Money: cash, loans, interest, daily ledger, income pop-ups; never game over.
- The automatic player for balance tests (builds a line between two villages, buys a train).
- Done in FT1 (PLAN §22): passengers from villages, waiting crowds (pictured, not timed), fares by distance and time, cash, loan, interest, books, pop-ups; building, stations, depots and trains pay. Done in the loop: boarding and alighting timed at the doors, the automatic player and the long balance run with it.
- *Done when:* the A↔B line earns money in the auto-player run; the money stays balanced (income − costs = change in cash) in a long test.

**D5a Build tools: Route, via points, undo.** ✅ done 22 Dec 2026 (PLAN §29.1). Refs: §4.2, §4.3, §5.1
- Done in the loop: via points on bridges, in tunnels and on the map view; "Cross lines" on the Route bar; waypoints moved and removed; a route to a station joins at its end; undo for stations and depots. Dropped: demolishing one platform of a station (undo brings a station back).

**D5b Build tools: Draw and junction layouts.** ✅ done 22 Dec 2026 (PLAN §29.2). Refs: §4.2, §4.3, §29
- Done in the loop: strokes that cross themselves, the ghost while drawing, the sheet of 20 strokes, layouts on diagonal lines, the ghost under the mouse, longer junction branches, a smaller flying junction, search times in the debug lines.
- *Done when:* the items above are done or dropped with your answer; pictures for each.

## Phase E: Junctions, signals, many trains (3 steps)

**E1 Junctions and blocks.** ✅ done 21 Dec 2026 (PLAN §27). Refs: §5.1
- Carried over (first version): trains keep apart only by sight (they stop 0.3 tiles behind another train's pieces, and turn round after 15 s); two trains facing each other on one line can shuttle forever. Switch setting by tap is in (`Trains.flip`, refused under a train).
- Carried over (FT3, PLAN §26.5): a routed train blocked 15 s by a standing train looks for another way or goes on to its next stop; two trains head-on on a single line without a loop can still keep each other busy. The Route panel only warns that rounds share track. A repair train holds the line while it works (PLAN §26.6).
- Carried over (C5): flat crossings are 90-degree diamonds only: a 45-degree crossing comes out as switches in the track model (a point with four ends whose straight pairs both exist counts as a diamond; otherwise it is a 'junction'). The station throat's two crossovers meet at one such 'junction' point (two switches back to back): its speed and reservations must follow the way actually taken (see D2).
- Switches set by reservations and by hand; diamonds and crossovers; the block system; trains wait for free blocks and never run a red (they brake as hard as needed, as in Trein).
- *Done when:* the random test (2–10 trains, random layouts with passing loops, 1 hour of game time at high speed) never has a collision.

**E2 Signals.** ✅ done 21 Dec 2026 (PLAN §27.4-27.6). Refs: §5.2, §27
- Carried over (E1): block signals work in the simulation (`world.signals`) but can't be placed: tool, price, undo, sprites; the kind list is `SIGNALS`. A path signal should claim its whole way to the next signal and pick a free platform.
- Block, path and one-way path signals; platform signals placed automatically.
- Tools: single, drag to place every N tiles, "signal this line"; sprites with moving arms and night lamps, shapes per type; the block overlay; tap a signal to see why it's red.
- *Done when:* signal tests (path signals let crossing routes pass, one-way blocks wrong-way entry); picture of each signal type and of the block overlay.

**E3a Many trains: speed.** ⚠ Refs: §9.2, §9.3, §30 · done 22 Dec 2026
- The simulation and drawing with hundreds of trains and thousands of signals; the 1/4 chunk drawing carried over from C6b; the slowdown notice.
- *Done when:* 200 random trains run 1 game day without collisions; the benchmark with 100 trains on 2048² holds 60 fps at 1× and the target at 4×. (Both met.)

**E3b Many trains: stuck trains and the list.** ⚠ Refs: §2.4 (platform choice), §5.2, §9.2, §9.3, §31 · done 22 Dec 2026
- Carried over (E1): trains that wait on each other in a circle (badly placed signals, single lines without loops) can stand for good: name them and show the spot.
- Carried over (E2): the warning "this layout can deadlock" (§5.2). Three trains with one platform at each end and one loop between do lock (all in the loop's direction): a test case.
- Platform choice at multi-track stations: check that D3 and E2 cover §2.4; stuck and lost handling with messages that jump to the place.
- Train list (status, profit, running costs, go-to).
- Carried over (E3a): `parts()` in `sim/track/signals.js` works all blocks out again after every change: measure while building on a big network.
- *Done when:* the three-train lock is named with its spot in a test and in a scene; the list shows every train's state and profit; end of phase E: benchmark compared.

## Phase F: Stations grow (5 steps)

**F1 Lengthening and shortening.** Refs: §2.3, §32 · done 22 Dec 2026
- Drag station ends; obstacle and grade checks with reasons; costs and refunds; the modular building and canopy update.
- Warnings for trains longer than their platforms (wagon editor and orders).
- Carried over (D1): the building's tiles are not protected: track or Land work there makes the building shrink or move (it is worked out from the free tiles each time). On a bank or in a cutting the building stands at ground height, not at the platform's.
- *Done when:* tests for lengthening into obstacles, over slopes, while a train stands there; picture of a station at lengths 2, 5 and 8.

**F2a More tracks and the junction station.** Refs: §2.2, §2.4, §2.5, §33 · done 22 Dec 2026
- Upgrade and Add track (one or two tracks, side or island platform, either side), the building moving out of the way, the footbridge, the junction class.

**F2b Connect automatically.** Refs: §2.4, §5.1, §34 · done 22 Dec 2026
- New tracks led into the line by a ladder of switches with path signals; tracks laid before joined later; the automatic player uses all platforms.

**F2c Terminus and grand station.** Refs: §2.2, §2.4, §2.5, §35 · done 22 Dec 2026
- A concourse at the end of the line, the building behind it; the grand station (8 tracks, 16 tiles) with hall, clock tower, glass train shed and subway; names on the boards; buildings level with their platforms.

**F3 Station ratings and life.** Refs: §2.6, §36 · done 22 Dec 2026
- Rating from calls, waiting, speed, crowding, class and age; more or fewer passengers and goods by it. The building follows its village's level; people walk over footbridges, through subways and round concourses.

## Phase G: Villages into cities (3 steps)

**G1 Village layout and building sets.** Refs: §1 (village growth), §9.2, §37 · done 22 Dec 2026
- Streets and plots from the site plan; building sets per level as modular recipes: Hamlet cottages, Village houses and inn, Town terraces, shops and church, City blocks and town hall.
- Villages keep track, stations and their reserved space free; demolishing houses for track has a price.
- *Done when:* a picture sheet of one village at all 4 levels on the same footprint (it gets denser and taller, not wider).

**G2a Growth and news.** Refs: §1 (village growth), §9.2, §38 · done 22 Dec 2026
- Growth points from passengers (by rating) and goods → levels; demand grows with level; houses taken down set a village back; village panel, news messages and list.
- *Done when:* growth tests; a village served for 1 game year in the auto-player reaches Town.

**G2b Passenger destinations.** Refs: §9.1, §39 · done 22 Dec 2026
- Passengers with a destination village; they take trains that go there and change at shared stations, paying per ride; "Going to" in the station and train panels.
- *Done when:* tests for boarding by destination, a change at a shared station and the fare over both legs; the balance tests pass.

**G3 Money panel and balance.** Refs: §1 (money), §9.2, §40 · done 22 Dec 2026
- Ledger and graphs per train, per station and for the company; company value; loans panel; difficulty setting.
- Prices tuned with the auto-player.
- Carried over (G2b): with seed d1 and two lines the automatic player ends with a train that has no way (`play('d1', 3, { lines: 2 })`, `tr.lost`; it did before G2b too): find out why, then use lines that share a station to balance changes.
- Carried over (C2): building prices are in `sim/build/costs.js` (track 100 per tile, switch work 150, earthworks 12 per level per corner, clearing 6 per tile, refund 50 %; amber over 40 levels moved or a 4-level cut); building spends cash since FT1; tune here.
- Carried over (FT1): fares, passengers per house, crowd limit, loan and interest are in `data/money.json`, running costs in `data/stock.json`; FT1 tuned the fare (0.6 a tile) for a 5-minute payback on a 200-tile line (PLAN §22.2). Short lines (under about 100 tiles) barely pay: check that with the auto-player. A difficulty setting would scale `data/prices.json`.
- *Done when:* the auto-player's money curve (picture) rises steadily without a fast runaway on normal difficulty.

## Phase H: The wood chain (3 steps)

**H1 Cargo and wagons.** Refs: §3, §9.1 (cargo), §9.2, §41 · done 22 Dec 2026
- Station stocks per cargo, production and acceptance through catchments, loading time per wagon, full load.
- Wagon types: timber wagon, coal hopper, ore hopper, with load stages (empty → full) as sprites.
- Payment by amount × distance (wood: done in FT1b); forests feed the sawmill.
- Carried over from FT1b: load-stage sprites and forests feeding the sawmill (it now makes wood from nothing).
- Done in FT2a: hopper wagon for coal and ore with four load stages.
- *Done when:* cargo tests (stock caps, decay, partial and full loads); a picture of each wagon at each load stage.

**H2 The sawmill station.** Mostly done in FT1b (PLAN §23): the crane, piles, on = off screen, frame strip. The gantry travels to each wagon, so the train does not draw forward. Left: polish from play. Refs: §3 (sawmill), §2.1, §42 · done 22 Dec 2026
- The compact layout; the gantry crane as a state machine (travel, trolley, hoist, grab, lift, travel, lower, release); the train draws forward per wagon; log piles shrink.
- Away from the camera the same timing runs without drawing.
- *Done when:* a frame strip of one full crane cycle (picture); the loaded amount equals what the crane put on, both on and off screen.

**H3 The wood workshop station.** Unloading and the growing yard done in FT1b (PLAN §23). Left: workshop activity, growth points, the auto-player run. Refs: §3 (wood workshop), §43 · done 22 Dec 2026
- Unloading crane, timber yard stacks that grow, workshop activity; growth points to a nearby village.
- *Done when:* a full sawmill → workshop run in the auto-player earns money and grows the village; a picture of the yard filling up.

## Phase I: Coal and iron to the factory (3 steps)

**I1 The coal mine station.** Mostly done in FT2a (PLAN §25). Left: longer trains drawing forward, polish. Refs: §3 (coal mine), §44 · done 22 Dec 2026
- Carried over (§26), done: wagons behind the end of a yard station (coal, iron, wood) were never served; a longer train now draws forward.
- Headframe with turning winding wheels, tubs, tipple, bunker over the track, chute; the coal heap rising in each hopper; the train drawing forward.
- *Done when:* a frame strip of one loading cycle; the amounts match on and off screen.

**I2 The iron mine station.** Mostly done in FT2a (PLAN §25). Left: a hillside site, polish from play. Refs: §3 (iron mine), §45 · done 22 Dec 2026
- Adit in a hillside, ore tubs on a trestle, ore bins with pocket chutes, crusher house; reuses I1's loading logic.
- *Done when:* a frame strip of one loading cycle; a picture on a hillside site.

**I3 The factory station.** Mostly done in FT2a (PLAN §25). Left: the auto-player run and the balance of iron, coal and freight prices. Refs: §3 (factory), §46 · done 22 Dec 2026
- Unloading pit with opening hopper doors, conveyor, coal and ore stockpiles that grow, blast furnace with skip hoist; better output with both inputs.
- Industries grow when served and shrink when ignored; stock caps.
- *Done when:* a frame strip of unloading; production tests; the full coal + iron chain in the auto-player.

## Phase J: Maintenance and servicing (3 steps)

**J1 Track wear.** ✓ Mostly done 21 Dec 2026 (PLAN §26.6): wear by weight, three slower stages, worn looks, coloured lines in the Repair panel; it never closes (the player's choice: it slows down).
- Left: a wear overlay without a repair train, sparks, tapping the track for its health.

**J2 Maintenance crews.** ✓ Mostly done 21 Dec 2026 (PLAN §26.6): the repair train with a works wagon, track selected by dragging.
- Left: the crane and gang moving while they work; trains or the crew stepping aside; upgrades (stronger track).
- Carried over (F2b): a repair train can lock with a train that stands on the worn platform track and waits for the line; the crew should leave that piece for later. (Trains sent by the track office leave such track out and give up after a minute, §48; one sent by hand still locks.)

**J3a Water, water towers and coal stages.** Refs: §1 (fuel and breakdowns), §47 · done 22 Dec 2026
- Tanks, towers and coal stages beside the track as stops in a route; a repair train fills up before it runs dry.

**J3b The engine shed, breakdowns and the rescue.** Refs: §1 (fuel and breakdowns), §25, §47, §48 · done 22 Dec 2026
- Also done, asked for by the player: the depot's Store and the track office (automatic repairs).
- The engine shed as a depot upgrade that services engines and cuts breakdowns; a rescue for a broken-down train; breakdowns and ageing (built in FT2b, PLAN §25: they come with wear, the crew mends it, it limps to a depot).
- *Done when:* tests (a train without servicing stops and is rescued, servicing lowers breakdowns).

## Phase U: Interface overhaul (4 steps)

**U1 The interface style and its parts.** Refs: §49
- The style guide, then the shared parts in it: panel frames, buttons in every state, tabs, sliders, switches, input fields, bars, badges, close button, lettering, and a full set of pixel icons. A gallery page of all parts. Then the pieces always on screen: top bar, build bar, zoom buttons, notices.
- *Done when:* a picture sheet of every part in every state (normal, pressed, chosen, off, too dear); the top bar and build bar in the new style on desktop and phone; text sharp and readable, buttons still at least 44 px on a phone.
- ✓ Done 22 Dec 2026 (handover above; PLAN §50).

**U2 The depot and its store.** Refs: §48, §49
- The store as a place, not a list: a shop front or catalogue page, each engine, wagon and upgrade a card with its own sprite, its figures as small bars, a price tag, locked items as silhouettes with what they need; the train being put together drawn with its real sprites; before and after for upgrades; the depot panel and Automatic repairs in the same style.
- *Done when:* pictures of both tabs with affordable, too dear, locked and bought items, desktop and phone; buying by mouse and by touch.
- Carried over from U1: use the "too dear" plate (`class="dear"`) on every price; the wagon editor's chips, its ◀ ▶ × signs and the prices in small plain letters are still the old ones.
- ✓ Done 22 Dec 2026 (handover above; PLAN §51).

**U3a Menus, Money and Market. DONE 22 Dec 2026** (PLAN §52). Refs: §49
- Start and pause menu, New game and its preview, settings, saves, bug report, crash notice; Money with its graphs, Market, map legend and marks. Tests interface, books; scene menus.

**U3b The panels of the railway, and what you click in the world. DONE 22 Dec 2026** (PLAN §53). Refs: §49, §50-§52
- Trains list, train, route, wagon editor, repair; station, rating, going to, village, news, signal, water tower and coal stage; the options and status of each build tool, height profile. In the world: switch and signal marks, rings, handles, alerts, selection.
- *Done when:* a before-and-after sheet with every panel and menu, none left in the old look (scene menus has the check `old`: no rounded corners, hairlines or emoji); all scenes green on desktop and phone.
- Carried over from U1: the × in the Route list; "too dear" plates in stations and repairs; the Trains panel lies over the build bar's bottom row on a phone.
- Carried over from U2: pictures of trains (`ui/portrait.js`) in the trains list and a train's panel, cards and price tags (`ui/shopparts.js`) where something is bought.
- Carried over from U3a: "Sell this train?" still opens the browser's own dialog: ask in the panel, like Delete in the saves (`.sure`); panel headers that stay while scrolling, as in Money and Market.

## Phase K: Progression (2 steps)

**K1a The goods engines. DONE 22 Dec 2026** (PLAN §54). Refs: §1 (store, locos)
- The 0-6-0 and the 2-8-0 as data and recipes, animated, each with its own whistle and chuff pitch; engines unlocked by buying their plans in the depot's store.

**K1b The express, bigger wagons and turning previews. DONE 22 Dec 2026** (PLAN §55). Refs: §1 (store, locos), §51, §54
- The DB 01-style express (a 4-6-2) made the same way (`models/locos/motion.js`, `tender()` in `models/locos/tender.js`, `phases: 8` in `models/index.js`, `plans`, `wheel` and `chimney` in `data/stock.json`, `ENGINE` in `core/audio.js`).
- Bigger wagons: longer coaches, bogie timber wagons and hoppers; look at `maxWagons`, platform lengths, the crane, the chute and the pit (`models/bulk/layout.js`).
- Turning previews in the store from the atlas (32 headings; `ui/portrait.js` draws one heading now).
- Carried over from K1a: with 8 wagons of 20 t the 2-8-0 delivers only about 4-10 % more a year than the 0-6-0 on the flat and in hills; check it pays with the bigger wagons.
- *Done when:* every loco and wagon in the store with its preview (picture sheet); buying unlocks it in the depot.

**K2a Upgrades and milestones. DONE 22 Dec 2026** (PLAN §56). Refs: §2.2
- Upgrades for station classes, crane speed, steel bridges (automatic maintenance is the track office, PLAN §48; path signals stay free, PLAN §28); milestones (passengers carried, villages served, goods, a town, a city) that unlock and reward. The junction class needs a Town and the grand class a City.
- *Done when:* a fresh game in the auto-player reaches the first three milestones.

**K2b The guided start. DONE 22 Dec 2026** (PLAN §57). Refs: §9.2 (first minutes)
- A short, skippable guided start: build a line between two villages, stations, a depot, buy a train, see it run; hints in the build bar as in Trein. It ends by showing the milestones page.
- The end of phase K: run the benchmark and compare it with PLAN §53.
- *Done when:* the guided start can be completed and skipped, with the mouse and by touch.

## Phase V: The player's wishes (12 steps, added 22 Dec 2026; before L1b)

Refs for all: PLAN §61, §62. "Ask first" questions: while the player's loop runs, take the default in PLAN §62.7 and write it in §28.

**V1 Faster trains, no ring** (phase V below; its question has a default in PLAN §62.7). After phase V: L1b Seasons.

Handover from L1a Day and night (22 Dec 2026, PLAN §58, §28):
- Done: light through the day, lit windows, lamps, signals and furnace, bridge shadows, the switch in Settings. No save change (still v34). Tests light; scene night. L1 was split: the seasons are L1b.
- Benchmark: end of PLAN §58; `HOUR=22 node tools/bench.js` flies by night, `HOUR=12` by day.
- Open, for the player: whether nights are light enough on their phone, and how smooth they are there (now in M1); 60 fps at 2048² on their Mac (M2).
- Next: phase V, then L1b. The benchmark may not drop by more than 10 %.

Feedback after L1a (22 Dec 2026, PLAN §59): Buy always in view on a phone, floating station signs, the DR Class 01 remade at double density. Tests fine, shed; scenes storephone, dr01. The other engines and wagons in finer detail: now V8.
Then: a testing switch in Settings (PLAN §60; test testing, scene testing). No save change.

## Fast track (PLAN §21): a playable base game first
Lean steps, in this order. After each one: check, commit, push, and you play it. What a step leaves out stays in the full step named.

**FT1 Money and passengers.** Refs: §21.1, §2.6, §1 (money), §9.1 · lean D4
- Passengers from villages near a station (village size, catchment), a waiting count at the station; a stopping train boards up to its seats and pays out at the next station: fare by distance, a bonus for speed, comfort of first class; "+£" rising from the train.
- Cash in the top bar; building, demolishing and undo spend and refund (`builder.spent`), stations cost (`stationCost`), trains cost (`data/stock.json`); running costs per train per day; one loan with interest; a plan you can't afford is red; never game over.
- Left for D4: the automatic player and the long balance test; boarding timed at the doors.
- *Done when:* tests (a train between two villages earns money; income − costs = change in cash over a long run); a picture of a station with waiting passengers and a train paying out.
- ✓ Done 21 Dec 2026 (handover above; PLAN §22).

**FT1b Wood stations.** ✓ Done 21 Dec 2026 (handover above; PLAN §23), with the New game map preview (PLAN §24.1). Took over most of H2 and H3.

**FT2a Coal, iron and factories.** ⚠ Refs: §21.2 (first point), §23, §24.2, §3 (coal mine, iron mine, factory) · lean H1, I1-I3
- ✓ Done 21 Dec 2026 together with FT2b (handover above; PLAN §25).
- Ask PLAN §24.2 first (unlock, how detailed the animations are, growth, sliders).
- Hopper wagon (coal or ore) with load stages; stations at the colliery and the iron mine that load it, and at the factory that unload it; pay on delivery by distance like wood; the factory makes iron from both into the company stock.
- Reuse the wood pattern: `data/cargo.json`, `sim/rail/industries.js` (stock, growth, plateau), `woodplan.js` (a station on an industry's track row), `gantry.js` (train held, state machine, amounts equal to what was put on), `render/gantry.js`. Clear the static yards in `models/sites/industry.js` where the machinery comes, as was done for the sawmill.
- Carried over from FT1b: a separate freight book in the Money panel (wood now lands in "Fares and freight"); show why the crane waits (strings `yardFull`, `noLogs` exist but nothing shows them); the Wood tool still shows the "New station" button, which does nothing there; `ui/stationtool.js` has the 200 written in instead of reading `data/stations.json`.
- *Done when:* tests (hoppers load and unload the right amounts; iron stock rises only when both inputs arrive; longer pays more; save round trip and migration); a frame strip of loading and of unloading.

**FT2b The fuel loop and upkeep.** ⚠ Refs: §21.2 (coal fuels, iron builds, upkeep), §1 (fuel and breakdowns) · lean J3
- ✓ Done 21 Dec 2026 (PLAN §25).
- Coal bunker per loco, burnt by work; coal stages at depots filled by deliveries; refill when stopping; "Out of coal" crawl at 10 km/h.
- New locos need iron as well as money; ageing, breakdowns, overhaul in a depot (money + iron).
- Left for J3: water, the engine shed.
- *Done when:* tests (a coal train fills a coal stage and the next train refills there; a loco runs dry and crawls; a loco can't be bought without iron); a picture of the panels showing coal and iron.

**FT3 Routes.** Refs: §21.3, §5.2 (orders), §20.2 · lean D3
- A list of stops per train (tap stations to add), A* over the track graph, switches set as the train reaches them; "Go to depot"; Sell only in a depot; a warning when two trains' routes share track.
- ✓ Done 21 Dec 2026 (PLAN §26.5), with stop modes (until full, unload only, no loading) and the "no way" status.
- Left for D3: waypoints, non-stop, preferred platform.
- *Done when:* routing tests (the shortest way through a junction, reversing at a terminus, a stop list run twice); a picture of the orders panel.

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

## Phase C: Track (6 steps, plus C2b, C3b, C6b)

**C1 Track data and pieces.** ✅ done 20 Dec 2026. Refs: §4.1, §9.1
- Track bits per tile, the track graph derived from them with incremental updates.
- Sprites for every piece (straight, diagonal, wide and tight curves, gradients, switches, diamonds, buffer stops), drawn into chunks; the wear palette hook.
- A console API to lay track for tests.
- Carried over: track may not be laid on `built` tiles (houses, industry buildings); an industry's track row (`site`, not `built`) is where its siding goes.
- Carried over (A3): workers load `render/terrain.js` stamped, but its own imports are not, so after an update a worker can run old code. Stamp the worker's imports too.
- *Done when:* 30 test layouts give the right graph (nodes, edges, lengths, grades); picture sheet of every piece in both axes.

**C2 Pieces tool and the build pipeline.** ⚠ ✅ done 20 Dec 2026. Refs: §4.2, §4.3
- Build bar; the Pieces tool (gold rings, piece palette, build head, camera follows, ends snap).
- One pipeline for all tools: ghost (green/amber/red with reasons) → cost breakdown → validate → automatic earthworks → build; demolish with refund; undo; branching from mid-line puts in a switch.
- Carried over (C1): the renderer only draws an earth bank under track above the land; track below the land is hidden by it. Automatic earthworks must cut or fill the land (height edits in the save) so track is never buried. `Track.whyNot` still allows a 90-degree kink (two halves meeting at a point at 90 degrees, which become two dead ends): the build validation should refuse it ("crossing at a bad angle").
- Carried over (B2, B3): building clears trees and rocks from its tiles; built tiles and other sites are obstacles in validation. Changes to tree, rock and site flags, and removed buildings, must go into the save's edits (today the save only holds height and ground edits).
- *Done when:* a loop with a branch is built by mouse in the scene test; validation tests (steep, water, obstacles, crossing at a bad angle).

**C2b Build pipeline: tests and polish.** ✅ done 20 Dec 2026. Refs: §4.3
- Carried over (C2): Node tests for `sim/build/` (the C2 "Done when"): validation (too steep, water, buildings, industry yard vs its track row, crossing at a bad angle, heights that don't meet, a switch on a slope), earthworks (cut, fill, slopes eased, refused next to water, buildings and other track, too much earth, amber thresholds), build then undo gives back the same world hash, demolish refunds half and undo re-lays, the undo list stops at 20, save v5 round trip with flag edits and the v4 → v5 migration.
- Carried over (C2): the ghost is drawn as straight bands over the frame, not depth tested and not smoothed like the real track; draw it with `render/track.js` curves (tinted) and hide the parts behind hills, or at least follow the curves.
- Carried over (C2): Demolish shows no refund while hovering (only after the click); the status line should show "lifts N pieces, X back" under the cursor. A drag that demolishes makes one undo entry per tile: group a drag into one entry.
- Carried over (C2): check the build bar on a phone (the `mobile` scene: it must not cover the zoom buttons or the HUD, buttons ≥ 44 px) and that touch taps place the head and pieces; keys are not yet tested in a scene.
- Carried over (C2): earthworks keep each tile's ground type; deep cuts should show rock (or earth) on their steep faces, fills earth until grass returns (ties in with L1 seasons). Undo keeps the corner and flag indices in the edited sets (values restored), so saves carry a few needless edits: drop an edit when its value is back to the generated one.
- Carried over (C2): prices sit in `sim/build/costs.js`, but content belongs in `data/*.json` (CLAUDE.md). There is no data loader yet: add one that works in the sim, the workers and Node, and move the prices there.
- Carried over (C2): `ui/build.js` takes an unused `onNotice`; messages show in the bar's status line only.
- *Done when:* the build tests above pass; the ghost follows curves in the `build` scene picture; the `mobile` scene shows the build bar usable.

**C3 Bridges and tunnels.** ✅ done 20 Dec 2026 (split, C3b follows). Refs: §4.1, §4.3, §9.4
- Bridges: girder, brick viaduct with piers down to the ground, timber trestle; ramps; over rivers, canyons and other track (clearance rule).
- Tunnels with portals; hidden track shown dotted when selected; costs per tile.
- *Done when:* pictures of a viaduct over a canyon, a girder bridge over track, a tunnel through a mountain; depth is right with a dummy train on and under a bridge.

**C3b Drawing bridges and tunnels.** ✅ done 20 Dec 2026. Refs: §9.4, §15
- Carried over (C3): draw the structures under a bridge deck (`render/track.js` draws the deck track of layer-1 pieces without banks; `v.spanAt(x, y)` gives the span): timber trestle bents every tile down to the ground with bracing; girder bridge with side girders (truss) and abutments; brick viaduct with arches and piers down to the ground; abutments where a bridge meets the land. All per tile into the chunk that owns the tile (piers reach down: check the chunk image bounds hold them).
- Carried over (C3): tunnel portals (stone arch faces set into the hill, facing out) at both ends; tunnel track is not drawn. While a build tool is on, show tunnels dotted (their centre line from end to end) over the frame; also the ghost of a planned tunnel (dotted, in the status colour).
- Carried over (C3): the ghost of a bridge should show its structure too, tinted (`render/ghosttrack.js` passes the plan's spans to `drawTrack`).
- Carried over (C3): a `bridges` scene: a viaduct over a canyon, a girder bridge over track, a timber trestle, a tunnel through a mountain, built with the Pieces tool by keys B/U/V; depth right with a dummy train (a sprite in `game.view.sprites`) on a bridge and one under it (check frame depths, picture).
- Carried over (C3): the build bar on a phone with the two new groups (Bridge/Tunnel, bridge type): check the `mobile` scene picture still leaves the zoom buttons free.
- *Done when:* pictures of a viaduct over a canyon, a girder bridge over track, a tunnel through a mountain; depth is right with a dummy train on and under a bridge.

**C4 Draw tool and height profile.** ✅ done 20 Dec 2026. Refs: §4.2, §4.3
- Stroke → valid piece sequence (curve and grade limits), extends from rings, joins on rings.
- The height-profile panel (shared with Route).
- Carried over (C2b): zoomed out (1/2, 1/4) the world view draws no sprites, so the ghost falls back to flat bands over the frame (`drawPlan` in `render/ghost.js`); draw the track ghost at those levels too (downscaled like the chunks).
- Carried over (C2): add Draw and Route to the build bar's dock (`ui/build.js`, icons in `ui/icons.js`; they were taken out while they don't work); a stroke should end as pieces for `checkPlan` / `world.builder.build` like the Pieces tool (`sim/build/pieces.js`), so the ghost, price and reasons come for free. The Pieces tool has no height profile yet: show it there too.
- *Done when:* 20 recorded strokes give sensible track (pictures); a stroke that can't be built shows red with the reason.

**C5 Route tool.** ✅ done 20 Dec 2026. ⚠ Refs: §4.2, §9.3
- A* in a worker over (tile, direction, height): costs for length, curves, grade, earthworks, bridges, tunnels; the four preferences; the grade ladder; limits for bridge and tunnel length; crossing other lines on/off.
- Progress and cancel; drag a waypoint and search again.
- *Done when:* 50 random start/end pairs on 3 seeds all give a route or a clear "no route"; the average search is under 2 s; pictures of each preference over the same mountain.

**C6 Double track, templates and terraforming.** ✅ done 20 Dec 2026. Refs: §4.3, §5.1
- Double track with the ordinary tools (tested beside a line on flat land, slopes, cuttings, banks, a bridge, a tunnel); crossovers as templates (PLAN §18).
- Junction templates: crossover, scissors, passing loop, double-track junction, station throat, flying junction, wye (`sim/build/templates.js`, the Junctions tool `ui/templates.js`).
- Terraform tool: raise, lower, level, smooth with a brush or an area, water filled and dug, with costs (`sim/build/terraform.js`, the Land tool `ui/terraform.js`).
- *Done when:* each template placed on flat and sloped ground (picture sheet); the graph tests pass for each.

**C6b Track drawing speed (the phase-C benchmark).** Refs: §6, §9.4 · done 21 Dec 2026 (stamps per piece shape; the 1/4 rest went to E3)
- Carried over (C6): the phase-C benchmark (`node tools/bench.js`, now with 5 000 tiles of track built along the flight) holds 60 fps, but a chunk with track takes about 21 ms to draw against 8.6 ms without (Node: 4.7 ms for a bare chunk, 21.7 ms with 64 track tiles; `render/track.js` samples about 2 500 points a tile, ballast, sleepers, rails and banks). Flying at 1/4 the workers fall behind: 99% of frames miss chunks (7% without track); at 1x 17% (10%). Make track drawing several times faster: e.g. stamp pre-drawn pieces (per piece, grade and wear, with depth) instead of sampling, fewer samples for the 1/2 and 1/4 images, skip banks where the earthworks already meet the track. Removing the colour closures alone gave only 10%. The baseline was not saved with these numbers: save it (`--save`) when they are fixed.
- Carried over (C5): measure the Route tool's search times on a phone (Node: about 0.2 s average, the longest about 1.5 s).
- *Done when:* the benchmark with 5 000 tiles of track misses chunks in no more frames than without track (within a few per cent) at every zoom; the track pictures (`track`, `bridges`, `templates` scenes) look the same as before.
- **End of phase C.**

## Phase D: Trains and stations (5 steps)

**D1 Stations: the core.** ✅ done 21 Dec 2026 (first version 20 Dec). Refs: §2.1, §2.2, §2.5, §19
- Station object and station tiles; placing a halt and a station on straight track; joining tiles; naming.
- Modular building (ends, bays, entrance), platforms and canopies that never hide trains; catchment preview; depots.
- Carried over (B3): villages get names in the generator (none yet); a station takes the name of its village; a station on an industry's track row belongs to that industry.
- *Done when:* stations of length 2–8 in both axes look right (picture sheet); placement tests (slope, curve, obstacles, joining).

**D2 Trains run.** ✅ done 21 Dec 2026 (first version 20 Dec). Refs: §1 (carries over), §9.4, §16, §20
- Rolling stock as data (the small tank engine, the 4-4-0, three coaches); buy at a depot with the wagon editor; clone; sell.
- Physics: pulling power, weight, gradients, curve and switch limits, braking; movement on the graph with smooth sub-pixel positions; cars placed right on curves and diagonals.
- Smoke, steam, sparks; follow camera.
- *Done when:* physics tests (a heavy train slows on a grade, stops before a buffer stop); a train runs a loop at every zoom without jitter (picture series).

**D3 Orders and routing.** ✅ done 22 Dec 2026 (PLAN §26.5, §26.5.7). Refs: §5.2 (orders), §9.1, §9.2
- Mostly done in FT3 (PLAN §26.5): stop lists, routing (A*), switches set by the train, turning round at line ends and in stations, modes, "Go to depot", "no way" status, the Route panel.
- Done in the loop: via points, drive through, a platform per stop, long trains.
- *Done when:* tests for these.

**D4 Passengers and money.** ✅ done 22 Dec 2026 (PLAN §22, §22.6). Refs: §2.6, §1 (money), §9.1
- Villages make passengers (first simple model); waiting crowds; boarding and alighting timed at the doors (from the demo); fares by distance and time.
- Money: cash, loans, interest, daily ledger, income pop-ups; never game over.
- The automatic player for balance tests (builds a line between two villages, buys a train).
- Done in FT1 (PLAN §22): passengers from villages, waiting crowds (pictured, not timed), fares by distance and time, cash, loan, interest, books, pop-ups; building, stations, depots and trains pay. Done in the loop: boarding and alighting timed at the doors, the automatic player and the long balance run with it.
- *Done when:* the A↔B line earns money in the auto-player run; the money stays balanced (income − costs = change in cash) in a long test.

**D5a Build tools: Route, via points, undo.** ✅ done 22 Dec 2026 (PLAN §29.1). Refs: §4.2, §4.3, §5.1
- Done in the loop: via points on bridges, in tunnels and on the map view; "Cross lines" on the Route bar; waypoints moved and removed; a route to a station joins at its end; undo for stations and depots. Dropped: demolishing one platform of a station (undo brings a station back).

**D5b Build tools: Draw and junction layouts.** ✅ done 22 Dec 2026 (PLAN §29.2). Refs: §4.2, §4.3, §29
- Done in the loop: strokes that cross themselves, the ghost while drawing, the sheet of 20 strokes, layouts on diagonal lines, the ghost under the mouse, longer junction branches, a smaller flying junction, search times in the debug lines.
- *Done when:* the items above are done or dropped with your answer; pictures for each.

## Phase E: Junctions, signals, many trains (3 steps)

**E1 Junctions and blocks.** ✅ done 21 Dec 2026 (PLAN §27). Refs: §5.1
- Carried over (first version): trains keep apart only by sight (they stop 0.3 tiles behind another train's pieces, and turn round after 15 s); two trains facing each other on one line can shuttle forever. Switch setting by tap is in (`Trains.flip`, refused under a train).
- Carried over (FT3, PLAN §26.5): a routed train blocked 15 s by a standing train looks for another way or goes on to its next stop; two trains head-on on a single line without a loop can still keep each other busy. The Route panel only warns that rounds share track. A repair train holds the line while it works (PLAN §26.6).
- Carried over (C5): flat crossings are 90-degree diamonds only: a 45-degree crossing comes out as switches in the track model (a point with four ends whose straight pairs both exist counts as a diamond; otherwise it is a 'junction'). The station throat's two crossovers meet at one such 'junction' point (two switches back to back): its speed and reservations must follow the way actually taken (see D2).
- Switches set by reservations and by hand; diamonds and crossovers; the block system; trains wait for free blocks and never run a red (they brake as hard as needed, as in Trein).
- *Done when:* the random test (2–10 trains, random layouts with passing loops, 1 hour of game time at high speed) never has a collision.

**E2 Signals.** ✅ done 21 Dec 2026 (PLAN §27.4-27.6). Refs: §5.2, §27
- Carried over (E1): block signals work in the simulation (`world.signals`) but can't be placed: tool, price, undo, sprites; the kind list is `SIGNALS`. A path signal should claim its whole way to the next signal and pick a free platform.
- Block, path and one-way path signals; platform signals placed automatically.
- Tools: single, drag to place every N tiles, "signal this line"; sprites with moving arms and night lamps, shapes per type; the block overlay; tap a signal to see why it's red.
- *Done when:* signal tests (path signals let crossing routes pass, one-way blocks wrong-way entry); picture of each signal type and of the block overlay.

**E3a Many trains: speed.** ⚠ Refs: §9.2, §9.3, §30 · done 22 Dec 2026
- The simulation and drawing with hundreds of trains and thousands of signals; the 1/4 chunk drawing carried over from C6b; the slowdown notice.
- *Done when:* 200 random trains run 1 game day without collisions; the benchmark with 100 trains on 2048² holds 60 fps at 1× and the target at 4×. (Both met.)

**E3b Many trains: stuck trains and the list.** ⚠ Refs: §2.4 (platform choice), §5.2, §9.2, §9.3, §31 · done 22 Dec 2026
- Carried over (E1): trains that wait on each other in a circle (badly placed signals, single lines without loops) can stand for good: name them and show the spot.
- Carried over (E2): the warning "this layout can deadlock" (§5.2). Three trains with one platform at each end and one loop between do lock (all in the loop's direction): a test case.
- Platform choice at multi-track stations: check that D3 and E2 cover §2.4; stuck and lost handling with messages that jump to the place.
- Train list (status, profit, running costs, go-to).
- Carried over (E3a): `parts()` in `sim/track/signals.js` works all blocks out again after every change: measure while building on a big network.
- *Done when:* the three-train lock is named with its spot in a test and in a scene; the list shows every train's state and profit; end of phase E: benchmark compared.

## Phase F: Stations grow (5 steps)

**F1 Lengthening and shortening.** Refs: §2.3, §32 · done 22 Dec 2026
- Drag station ends; obstacle and grade checks with reasons; costs and refunds; the modular building and canopy update.
- Warnings for trains longer than their platforms (wagon editor and orders).
- Carried over (D1): the building's tiles are not protected: track or Land work there makes the building shrink or move (it is worked out from the free tiles each time). On a bank or in a cutting the building stands at ground height, not at the platform's.
- *Done when:* tests for lengthening into obstacles, over slopes, while a train stands there; picture of a station at lengths 2, 5 and 8.

**F2a More tracks and the junction station.** Refs: §2.2, §2.4, §2.5, §33 · done 22 Dec 2026
- Upgrade and Add track (one or two tracks, side or island platform, either side), the building moving out of the way, the footbridge, the junction class.

**F2b Connect automatically.** Refs: §2.4, §5.1, §34 · done 22 Dec 2026
- New tracks led into the line by a ladder of switches with path signals; tracks laid before joined later; the automatic player uses all platforms.

**F2c Terminus and grand station.** Refs: §2.2, §2.4, §2.5, §35 · done 22 Dec 2026
- A concourse at the end of the line, the building behind it; the grand station (8 tracks, 16 tiles) with hall, clock tower, glass train shed and subway; names on the boards; buildings level with their platforms.

**F3 Station ratings and life.** Refs: §2.6, §36 · done 22 Dec 2026
- Rating from calls, waiting, speed, crowding, class and age; more or fewer passengers and goods by it. The building follows its village's level; people walk over footbridges, through subways and round concourses.

## Phase G: Villages into cities (3 steps)

**G1 Village layout and building sets.** Refs: §1 (village growth), §9.2, §37 · done 22 Dec 2026
- Streets and plots from the site plan; building sets per level as modular recipes: Hamlet cottages, Village houses and inn, Town terraces, shops and church, City blocks and town hall.
- Villages keep track, stations and their reserved space free; demolishing houses for track has a price.
- *Done when:* a picture sheet of one village at all 4 levels on the same footprint (it gets denser and taller, not wider).

**G2a Growth and news.** Refs: §1 (village growth), §9.2, §38 · done 22 Dec 2026
- Growth points from passengers (by rating) and goods → levels; demand grows with level; houses taken down set a village back; village panel, news messages and list.
- *Done when:* growth tests; a village served for 1 game year in the auto-player reaches Town.

**G2b Passenger destinations.** Refs: §9.1, §39 · done 22 Dec 2026
- Passengers with a destination village; they take trains that go there and change at shared stations, paying per ride; "Going to" in the station and train panels.
- *Done when:* tests for boarding by destination, a change at a shared station and the fare over both legs; the balance tests pass.

**G3 Money panel and balance.** Refs: §1 (money), §9.2, §40 · done 22 Dec 2026
- Ledger and graphs per train, per station and for the company; company value; loans panel; difficulty setting.
- Prices tuned with the auto-player.
- Carried over (G2b): with seed d1 and two lines the automatic player ends with a train that has no way (`play('d1', 3, { lines: 2 })`, `tr.lost`; it did before G2b too): find out why, then use lines that share a station to balance changes.
- Carried over (C2): building prices are in `sim/build/costs.js` (track 100 per tile, switch work 150, earthworks 12 per level per corner, clearing 6 per tile, refund 50 %; amber over 40 levels moved or a 4-level cut); building spends cash since FT1; tune here.
- Carried over (FT1): fares, passengers per house, crowd limit, loan and interest are in `data/money.json`, running costs in `data/stock.json`; FT1 tuned the fare (0.6 a tile) for a 5-minute payback on a 200-tile line (PLAN §22.2). Short lines (under about 100 tiles) barely pay: check that with the auto-player. A difficulty setting would scale `data/prices.json`.
- *Done when:* the auto-player's money curve (picture) rises steadily without a fast runaway on normal difficulty.

## Phase H: The wood chain (3 steps)

**H1 Cargo and wagons.** Refs: §3, §9.1 (cargo), §9.2, §41 · done 22 Dec 2026
- Station stocks per cargo, production and acceptance through catchments, loading time per wagon, full load.
- Wagon types: timber wagon, coal hopper, ore hopper, with load stages (empty → full) as sprites.
- Payment by amount × distance (wood: done in FT1b); forests feed the sawmill.
- Carried over from FT1b: load-stage sprites and forests feeding the sawmill (it now makes wood from nothing).
- Done in FT2a: hopper wagon for coal and ore with four load stages.
- *Done when:* cargo tests (stock caps, decay, partial and full loads); a picture of each wagon at each load stage.

**H2 The sawmill station.** Mostly done in FT1b (PLAN §23): the crane, piles, on = off screen, frame strip. The gantry travels to each wagon, so the train does not draw forward. Left: polish from play. Refs: §3 (sawmill), §2.1, §42 · done 22 Dec 2026
- The compact layout; the gantry crane as a state machine (travel, trolley, hoist, grab, lift, travel, lower, release); the train draws forward per wagon; log piles shrink.
- Away from the camera the same timing runs without drawing.
- *Done when:* a frame strip of one full crane cycle (picture); the loaded amount equals what the crane put on, both on and off screen.

**H3 The wood workshop station.** Unloading and the growing yard done in FT1b (PLAN §23). Left: workshop activity, growth points, the auto-player run. Refs: §3 (wood workshop), §43 · done 22 Dec 2026
- Unloading crane, timber yard stacks that grow, workshop activity; growth points to a nearby village.
- *Done when:* a full sawmill → workshop run in the auto-player earns money and grows the village; a picture of the yard filling up.

## Phase I: Coal and iron to the factory (3 steps)

**I1 The coal mine station.** Mostly done in FT2a (PLAN §25). Left: longer trains drawing forward, polish. Refs: §3 (coal mine), §44 · done 22 Dec 2026
- Carried over (§26), done: wagons behind the end of a yard station (coal, iron, wood) were never served; a longer train now draws forward.
- Headframe with turning winding wheels, tubs, tipple, bunker over the track, chute; the coal heap rising in each hopper; the train drawing forward.
- *Done when:* a frame strip of one loading cycle; the amounts match on and off screen.

**I2 The iron mine station.** Mostly done in FT2a (PLAN §25). Left: a hillside site, polish from play. Refs: §3 (iron mine), §45 · done 22 Dec 2026
- Adit in a hillside, ore tubs on a trestle, ore bins with pocket chutes, crusher house; reuses I1's loading logic.
- *Done when:* a frame strip of one loading cycle; a picture on a hillside site.

**I3 The factory station.** Mostly done in FT2a (PLAN §25). Left: the auto-player run and the balance of iron, coal and freight prices. Refs: §3 (factory), §46 · done 22 Dec 2026
- Unloading pit with opening hopper doors, conveyor, coal and ore stockpiles that grow, blast furnace with skip hoist; better output with both inputs.
- Industries grow when served and shrink when ignored; stock caps.
- *Done when:* a frame strip of unloading; production tests; the full coal + iron chain in the auto-player.

## Phase J: Maintenance and servicing (3 steps)

**J1 Track wear.** ✓ Mostly done 21 Dec 2026 (PLAN §26.6): wear by weight, three slower stages, worn looks, coloured lines in the Repair panel; it never closes (the player's choice: it slows down).
- Left: a wear overlay without a repair train, sparks, tapping the track for its health.

**J2 Maintenance crews.** ✓ Mostly done 21 Dec 2026 (PLAN §26.6): the repair train with a works wagon, track selected by dragging.
- Left: the crane and gang moving while they work; trains or the crew stepping aside; upgrades (stronger track).
- Carried over (F2b): a repair train can lock with a train that stands on the worn platform track and waits for the line; the crew should leave that piece for later. (Trains sent by the track office leave such track out and give up after a minute, §48; one sent by hand still locks.)

**J3a Water, water towers and coal stages.** Refs: §1 (fuel and breakdowns), §47 · done 22 Dec 2026
- Tanks, towers and coal stages beside the track as stops in a route; a repair train fills up before it runs dry.

**J3b The engine shed, breakdowns and the rescue.** Refs: §1 (fuel and breakdowns), §25, §47, §48 · done 22 Dec 2026
- Also done, asked for by the player: the depot's Store and the track office (automatic repairs).
- The engine shed as a depot upgrade that services engines and cuts breakdowns; a rescue for a broken-down train; breakdowns and ageing (built in FT2b, PLAN §25: they come with wear, the crew mends it, it limps to a depot).
- *Done when:* tests (a train without servicing stops and is rescued, servicing lowers breakdowns).

## Phase U: Interface overhaul (4 steps)

**U1 The interface style and its parts.** Refs: §49
- The style guide, then the shared parts in it: panel frames, buttons in every state, tabs, sliders, switches, input fields, bars, badges, close button, lettering, and a full set of pixel icons. A gallery page of all parts. Then the pieces always on screen: top bar, build bar, zoom buttons, notices.
- *Done when:* a picture sheet of every part in every state (normal, pressed, chosen, off, too dear); the top bar and build bar in the new style on desktop and phone; text sharp and readable, buttons still at least 44 px on a phone.
- ✓ Done 22 Dec 2026 (handover above; PLAN §50).

**U2 The depot and its store.** Refs: §48, §49
- The store as a place, not a list: a shop front or catalogue page, each engine, wagon and upgrade a card with its own sprite, its figures as small bars, a price tag, locked items as silhouettes with what they need; the train being put together drawn with its real sprites; before and after for upgrades; the depot panel and Automatic repairs in the same style.
- *Done when:* pictures of both tabs with affordable, too dear, locked and bought items, desktop and phone; buying by mouse and by touch.
- Carried over from U1: use the "too dear" plate (`class="dear"`) on every price; the wagon editor's chips, its ◀ ▶ × signs and the prices in small plain letters are still the old ones.
- ✓ Done 22 Dec 2026 (handover above; PLAN §51).

**U3a Menus, Money and Market. DONE 22 Dec 2026** (PLAN §52). Refs: §49
- Start and pause menu, New game and its preview, settings, saves, bug report, crash notice; Money with its graphs, Market, map legend and marks. Tests interface, books; scene menus.

**U3b The panels of the railway, and what you click in the world. DONE 22 Dec 2026** (PLAN §53). Refs: §49, §50-§52
- Trains list, train, route, wagon editor, repair; station, rating, going to, village, news, signal, water tower and coal stage; the options and status of each build tool, height profile. In the world: switch and signal marks, rings, handles, alerts, selection.
- *Done when:* a before-and-after sheet with every panel and menu, none left in the old look (scene menus has the check `old`: no rounded corners, hairlines or emoji); all scenes green on desktop and phone.
- Carried over from U1: the × in the Route list; "too dear" plates in stations and repairs; the Trains panel lies over the build bar's bottom row on a phone.
- Carried over from U2: pictures of trains (`ui/portrait.js`) in the trains list and a train's panel, cards and price tags (`ui/shopparts.js`) where something is bought.
- Carried over from U3a: "Sell this train?" still opens the browser's own dialog: ask in the panel, like Delete in the saves (`.sure`); panel headers that stay while scrolling, as in Money and Market.

## Phase K: Progression (2 steps)

**K1a The goods engines. DONE 22 Dec 2026** (PLAN §54). Refs: §1 (store, locos)
- The 0-6-0 and the 2-8-0 as data and recipes, animated, each with its own whistle and chuff pitch; engines unlocked by buying their plans in the depot's store.

**K1b The express, bigger wagons and turning previews. DONE 22 Dec 2026** (PLAN §55). Refs: §1 (store, locos), §51, §54
- The DB 01-style express (a 4-6-2) made the same way (`models/locos/motion.js`, `tender()` in `models/locos/tender.js`, `phases: 8` in `models/index.js`, `plans`, `wheel` and `chimney` in `data/stock.json`, `ENGINE` in `core/audio.js`).
- Bigger wagons: longer coaches, bogie timber wagons and hoppers; look at `maxWagons`, platform lengths, the crane, the chute and the pit (`models/bulk/layout.js`).
- Turning previews in the store from the atlas (32 headings; `ui/portrait.js` draws one heading now).
- Carried over from K1a: with 8 wagons of 20 t the 2-8-0 delivers only about 4-10 % more a year than the 0-6-0 on the flat and in hills; check it pays with the bigger wagons.
- *Done when:* every loco and wagon in the store with its preview (picture sheet); buying unlocks it in the depot.

**K2a Upgrades and milestones. DONE 22 Dec 2026** (PLAN §56). Refs: §2.2
- Upgrades for station classes, crane speed, steel bridges (automatic maintenance is the track office, PLAN §48; path signals stay free, PLAN §28); milestones (passengers carried, villages served, goods, a town, a city) that unlock and reward. The junction class needs a Town and the grand class a City.
- *Done when:* a fresh game in the auto-player reaches the first three milestones.

**K2b The guided start. DONE 22 Dec 2026** (PLAN §57). Refs: §9.2 (first minutes)
- A short, skippable guided start: build a line between two villages, stations, a depot, buy a train, see it run; hints in the build bar as in Trein. It ends by showing the milestones page.
- The end of phase K: run the benchmark and compare it with PLAN §53.
- *Done when:* the guided start can be completed and skipped, with the mouse and by touch.

## Phase V: The player's wishes (6 steps, added 22 Dec 2026; before L1b)

Refs for all: PLAN §61. Questions marked "Ask first" are for the player, before the step is built.

**V1 Faster trains, no ring.** Refs: §61.1, §61.2
- Remove the yellow circle around a followed or selected train (`mark` in `render/trains.js`).
- All trains cover the ground 4 times as fast by default; speeding up and braking go along.
- Set right again what depends on it: fares and ratings by speed, running costs, coal, water and wear for the distance, how far ahead a train claims track, time at platforms, wheel turns, chuffs, smoke. Old saves keep running.
- Ask first: may the km/h shown stay as they are (only the ground covered is 4 times as much), or should they become 4 times as high too?
- *Done when:* a train crosses the same line in about a quarter of the time (test); no collisions in the random test; balance runs over six years, Normal and Long game, earn about what they did.

**V2 Installable.** Refs: §62.1
- Chrome's "Install and create shortcut" installs the game as an app: a web app manifest (name, own pixel icons in all sizes incl. maskable, full screen, start page and scope under /stoomlijn/), on phone and computer.
- Plays without a network after the first visit: a service worker that keeps the files of one version together and works with the version stamp and reload notice (`core/version.js`), so nobody stays on an old version. Saves are untouched. An Install item in the menu when the browser offers it.
- *Done when:* Chromium finds it installable without warnings (test); it starts with the network off (scene); a new version arrives after a reload (test).

**V3 Turning loops.** Refs: §61.3
- A turning loop placed in one go: tap the gold ring at a line's end, or plain straight track; the ghost shows the loop, with its side and size to choose, its price, and undo.
- The train goes in, runs round and comes out facing the other way, with its engine in front; the switch sets itself. Trains with a route use it when they have to turn. Red with the reason if there is no room.
- *Done when:* by touch on a phone, a loop at a line's end takes two taps (scene); a train turns in it and goes back at full speed (test); two trains on that line don't lock each other in (test).

**V4 Driving a train yourself.** Refs: §61.4
- "Drive" in a train's panel: regulator, brake, forwards and backwards, whistle, with a speedometer, the limit ahead and the next signal; the view follows. Touch, mouse and keys. "Hand back" lets the train go on by itself.
- Choose the way at the next switch; stop at a platform by hand and passengers get on and off.
- Ask first: should a train you drive still brake for red signals, other trains and the end of the track (safe), or may you go wrong?
- *Done when:* a train is driven by touch from one station to the next and earns its fares (scene); other trains keep clear of it (random test); a save holds it.

**V5 The style study.** Refs: §62.2, §61.6
- Research first, with sources noted: what makes pixel art look good (clusters, no stray pixels, chosen outlines, hue-shifted ramps, limited palette, contrast and silhouettes, texture where the eye rests, dither only where it helps), how well-regarded isometric games do it, and Victorian buildings, railways, colours and ornament.
- Try it: one house, one station front and one engine at 1, 2, 4 and 8 pixels a world unit in two or three styles, in the game's own scene, by day and night, at every zoom.
- Choose the resolution and the style; rewrite `docs/style.md` with do's and don'ts and examples; settle how finer sprites are stored, loaded and drawn (size, memory, speed on a phone).
- *Done when:* the picture sheet and the new style guide are there and V6 to V12 can follow them; measured cost in memory and frame time.

**V6 The DR Class 01 in full detail.** ⚠ may become two (the drawing, then the engine). Refs: §61.5, §62.2, docs/style.md
- Four times as fine as now, with everything that moves really moving: wheels, coupling and connecting rods, pistons, crossheads, the whole Walschaerts valve gear, brake gear; also rivets, pipes, lettering you can read (01 118), the crew in the cab.
- Very smooth: the moving parts are drawn for the exact position of the wheels in every frame, no longer one of 8 baked frames; more than 32 headings, so it doesn't jump in curves.
- A closer zoom step to see it all, and the same picture in the store.
- Ask first: with a sample picture, how fine, and is a closer zoom step right for it?
- *Done when:* a film strip of one wheel turn in 32 pictures without a jump; 60 fps on the test machine with several of them in view; the download grows by at most a few MB.

**V7 Four real steam engines.** ⚠ may become two (two engines each). Refs: §62.3, docs/style.md
- Four new engines after real ones, each with the care of the 01: LB&SCR "Terrier" tank engine (1872), Great Northern Stirling Single (1870), Bavarian S 3/6 (1908), LNER A4 "Mallard" (1938).
- For each: study drawings, dimensions and photos first (sources noted); right wheel arrangement, proportions, colours, lining and lettering; its own moving gear, chimney smoke, sound pitch, figures, price, plans and store text. Compare every model with photos from three sides and improve it at least twice.
- *Done when:* a sheet of the four beside the 01, side on and at an angle, recognisable without the name; each buys, runs and earns (test); the balance still holds.

**V8 All engines and wagons in the new detail.** Refs: §59, §61.5, §61.6
- The tank engine, 4-4-0, 0-6-0, 2-8-0 and every wagon in the style of V6: crisp and less round, moving parts included, so that a train looks like one piece.
- *Done when:* a picture sheet of all stock, side on and at an angle; the benchmark doesn't drop by more than 10 %.

**V9 All buildings anew.** ⚠ may become three (stations; houses and town; industries and depots). Refs: §62.4, docs/style.md
- Every building at the resolution and in the style of V5: brick bonds, stone quoins, sash windows with curtains, chimney pots, slate and tile roofs, bargeboards, ironwork, shop fronts and signs, gardens, dirt and wear; more variety, so that a street doesn't repeat.
- Stations and depots with canopies, clocks, lamps, benches and luggage; mines, sawmill, workshop and factory with their machinery visible.
- Buildings are drawn into the land's chunks: finer ones need their own way at close zoom (settled in V5). Footprints stay, so saves and track don't change.
- *Done when:* before and after sheets of every building at every zoom, by day and night; the benchmark doesn't drop by more than 10 %.

**V10 Farms at work.** Refs: §62.5; with L1b in mind
- Tractors and combines that work the land in rows: plough, sow, mow, harvest and bring in, with tracks left behind, straw, dust and steam; the field changes where they have been. They live in the farmyard and go home at night.
- Decoration only (no money, no goods), without changing the simulation's results; work follows the time of year.
- *Done when:* a field worked from start to end (picture series); it is smooth with 50 farms in view.

**V11 Improved lighting (experimental).** ⚠ may become two. Refs: §62.6, §58
- Research first, with sources noted: how lighting is improved in pixel and isometric games. To weigh: light from the depth and normals we already have, longer shadows that move with the sun, soft contact shadows, light from lamps, fireboxes and windows falling on walls and ground, reflections in water, haze and sunbeams, glow, colour grading. WebGL or not is part of it.
- Build the best ones behind a switch in Settings, "Improved lighting (experimental)", off by default; without it the picture stays exactly as it is, and without WebGL it falls back.
- *Done when:* the same six views with and without, morning, noon, evening and night; frame time on and off measured; pixels stay crisp.

**V12 The world looks better.** ⚠ may become two. Refs: §61.6
- Starts with a look at the whole game at every zoom and sample pictures of improvements for the player to choose from: land and grass, trees, water, track and ballast, steam and smoke, people.
- Then build what was chosen, finer at close zoom where it shows.
- *Done when:* before and after pictures of the same six views; the player picked the direction; the benchmark doesn't drop by more than 10 %.

## Phase L: Living world (3 steps)

**L1a Day and night. DONE 22 Dec 2026** (PLAN §58). Refs: §1 (seasons)
- Light palettes through the day; lit windows, lamps, signal lamps (from E2) and furnace glow; bridge shadows on land and water (from C3b).

**L1b Seasons.** Refs: §1 (seasons), §58
- Season palettes, snow, autumn trees, lake ice.
- Carried over (B2, B3): seasons in the terrain as well: grass, trees and fields (wheat ripens, ploughed in winter). The chunk images are cached: a season must not redraw them all at once.
- Carried over (C2b): land moved by earthworks turns to bare earth (`GROUND.earth`, saved as ground edits); grass should grow back over it in a season or two (except on the track bed).
- New season colours may not be ones that shine at night (`tests/sim/light.test.js`).
- *Done when:* one view at 4 times of day × 4 seasons (picture sheet); the benchmark doesn't drop by more than 10 %.

**L2 Weather, wildlife and sound.** Refs: §1 (seasons), §9.5
- Carried over (locos and sound): train sounds are in (`core/audio.js`, at most 6 trains heard, silent in a hidden tab); the rest of the sound engine is open: ambience (birds, water, villages), music, a volume per kind. The chuffs keep time with the drawn wheels, which are big for the model's size, so at 100 km/h it is about 4 beats a second (a real 4-4-0 is faster): change the wheel size in `data/stock.json` only together with the models.
- Rain, snow, fog, cloud shadows; more animals and village life; sound beyond trains (cranes, the saw, mines, signals, villages, birds, water) on the same engine; music and ambience.
- Carried over (B3): animals are drawn at 1x only; show them at 1/2 (and maybe 1/4).
- Carried over (D2): a puff of steam at the whistle (`render/steam.js` has smoke, drain cocks, safety valve and brake sparks; the whistle is a sound event in `core/soundmix.js`).
- *Done when:* a picture of each weather; at most N sounds at once, silence in a hidden tab.

## Phase M: Finishing (2 steps)

**M1 Usability.** Refs: §9.3, §9.5
- Carried over (L1a): on a real phone: are nights light enough to build in, and as smooth as days (lighting a frame costs 0.8 ms on the test machine)?
- Lists with go-to, message log, bookmarks, map search, keyboard shortcuts, touch polish, all text in one file, colour-blind check.
- Carried over (U, C5), for the player: do the pixel letters read well on your phone, and how long do Route searches take there (F3 shows it)?
- *Done when:* you play a 30-minute session without needing to ask how something works.

**M2 Big-map and quality pass.** Refs: §6, §9.3–9.5
- Carried over (C3b): a tunnel portal at the foot of a sheer cliff can show its dark mouth above thin land, and has no wing walls; add wing walls and a retaining face where the land beside the portal is far above or below the track.
- The benchmark on 2048² with a large network; atlas and memory audit; save migration tests over every version; 50-seed run; a long auto-player run (several game years) with nothing stuck.
- Carried over: 60 fps on your Mac at 2048² still to be confirmed by you (A3). A few dug lake basins stay dry inside a low ring (B1). A chunk worker builds each building model the first time it meets one (~70 ms for an industry): build them ahead if it shows as a hitch (B3).
- *Done when:* all checks green; a list of remaining issues, each fixed or planned.

## Later, if wanted
- Suggested by Claude, not chosen yet: engines that appear in their own year; a photo mode; turntables; a timetable; goals and contracts to choose from (scenarios); moving a save from phone to computer.
- Roads; turnable views; more cargo; scenery ships and balloons.

---

**Total:** 54 steps in 14 phases (three added on 22 Dec 2026, phase U; K2 split in two; the older count below is from the start): first planned as 45 steps in 13 phases (C2b, C3b and C6b were split off, D5 collects the build tools' rest), so about 45 sessions; 17 done. The Fast track (FT1-FT3) comes first and does lean parts of D3, D4, H1, I1-I3 and J3. The steps marked ⚠ may become two.
