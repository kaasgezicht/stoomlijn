# Stoomlijn: rules for Claude

Isometric pixel-art steam railway game. Plain JS ES modules, **no build step, no dependencies**. Web only (GitHub Pages).

## Start of every session
1. Read this file and **STEPS.md → "Next up"**. "Continue" means the first open step.
2. Read only the PLAN.md sections the step names (`grep -n "^##" PLAN.md`).
3. Ask clarifying questions before long code.
4. End: `bash tools/check.sh` green → `node tools/stamp.js` → update STEPS.md handover + one line in LOG.md → commit → push.
5. Nothing open may live only in the handover (the next one replaces it): write each open item into the future step it belongs to as "Carried over: …", and say in the handover where it went.
6. Last message of a step: "Pushed (commit). Safe to clear. Next: <step>. For you to check: <list>."

## Rules
- `sim/` is deterministic: no canvas, no DOM, no `Math.random()`, no `Date`/`performance`. Randomness via `world.rng` / `rng.fork(label)` only. A test enforces this.
- `sim/` counts in steps (10 Hz game time). Real time lives in `core/loop.js` only.
- Files ≤ ~300 lines, one job each (check fails over 350).
- All player-facing text in `ui/strings.js` (money, villages, news: `ui/strings-company.js`, part of the same `T`). Panels are HTML in the interface's own style (docs/style.md "The interface"): pixel letters for titles, buttons and prices, the system font for sentences.
- Content is data (`data/*.json`) plus voxel recipes (`models/`).
- State a step adds goes into `World.toSave`/`fromSave`, with a `SAVE_VERSION` bump and a migration.
- Every feature gets Node tests (`tests/sim/`) and, if visible, a scene (`tests/scenes/`) with a check picture.
- Never edit the stamp block in index.html by hand; run `node tools/stamp.js` (also after re-baking).

## Decided (PLAN §9.1, §10–§68)
- Track bits per tile on two layers (1 = bridges/tunnels, stored as spans); the track graph is derived from them. Terrain heights at tile corners (levels 0–31, 8 px each).
- 1 tile = 16 m; lengths in tiles, speeds in km/h; trains run in `PACE` (4) times the calendar's time (`sim/clock.js`, PLAN §63). Loco ≈ 1.5 tiles, coach/wagon 1 tile.
- Trains reverse at termini/buffer stops (tender-first = lower limit); wyes and turning loops lift it.
- Passengers have a destination village and change trains at shared stations; without a route: any stop of this train.
- Cargo: stock per station per cargo, decays slowly; loading takes time per wagon; partial unless "full load".
- Time: step 0.1 s; day 300 steps (30 s at 1×); month 10 days; year 12 months (1 h); seasons 3 months. 4× = 40 steps/s, frame budget.
- Never game over. Factory and wood workshop are end points. No roads, no underground mine game.

## Code map
- `main.js` start-up, frame loop · `core/loop.js` steps from real time · `core/version.js` reload notice
- `core/session.js` the running game: save/load/autosave/export · `core/storage.js` IndexedDB · `core/compress.js` gzip
- `sim/rng.js` sfc32 · `sim/data.js` content from `data/*.json` (JSON import, frozen) · `sim/clock.js` calendar · `sim/world.js` state, step, hash, toSave/fromSave · `sim/save.js` save format + migrations
- `sim/map.js` TileMap (corner heights, ground, flags, events, `objects` + `sites` from the seed) · `sim/noise.js` · `sim/gen/testmap.js` (A3 map, tests only)
- `sim/gen/` world generator: `index.js` stages · `params.js` shapes, sliders, presets · `shape.js` heights, lake basins · `water.js` drainage, lakes · `carve.js` rivers, valleys · `lakes.js` · `forest.js` trees · sites: `siteutil.js` survey/claim, `village.js`, `industry.js`, `scenery.js` farms, ponds, rocks
- `core/worldgen.js` + `workers/gen.worker.js` generator in a worker · `ui/newgame.js` New game panel · `ui/preview.js` its map preview (exact map, flat, legend, reused by Start) · `render/places.js` the coloured marks of villages and industries (preview and map view) · `ui/maplegend.js` their legend
- `render/voxel.js` voxel models → sprites · `render/atlas.js` · `render/frame.js` depth compositor, xray outlines, see-through glass · `render/font.js`
- `render/terrain.js` chunk rasterizer · `terrainfx.js` shadows, rock layers, water codes · `water.js` water colours · `trees.js` trees, rocks · `objects.js` buildings, pixels owned per tile · `props.js` both into chunks + shadows · `animals.js` (drawn per frame) · `render/chunks.js` workers, LRU cache, compose · `workers/chunk.worker.js`
- `render/screen.js` size follows the window · `render/worldview.js` · `render/camera.js` · `render/mapview.js` · `render/gallery.js`
- `models/palette.js` · `models/kit.js` shared parts · `models/index.js` baked list (`phases`: animation frames) · `models/locos/motion.js` wheels, rods, valve gear for a phase · `tankengine.js`, `mixed.js`, `goods.js`, `heavy.js`, `express.js`, `tender.js` animated stock · `models/scenery/` trees, animal pixel art · `models/sites/` houses, industries (not baked) · `docs/style.md` art rules
- `sim/track/` track: `bits.js` pieces (layer 1 = bridges/tunnels), sides, headings, points · `spans.js` span data → layer-1 pieces · `track.js` store (bits, side heights, laying rules, save) · `graph.js` nodes and edges, incremental · `lay.js` turtle (`game.track.lay`) · `render/track.js` drawing into chunks (a stamp per piece shape) · `render/bridges.js` trestle, truss, viaduct, steel arch, portals · `workers/load.js` stamped worker imports
- `sim/build/` one build pipeline: `plan.js` check on an overlay · `earth.js` cut and fill · `costs.js` prices (from `data/prices.json`) · `bridges.js` span planner (length, type, price) · `builder.js` build, demolish, stations and depots, undo (`world.builder`) · `pieces.js` the Pieces tool's head and steps · `draw.js` a drawn stroke → pieces (A* in a band, may cross itself) · `heights.js` heights, bridges, tunnels for Draw and Route (a profile each: `prefs.js`) · `settle.js` re-plans where earthworks fail · `route.js` the Route tool's A* · `routemap.js` a cut-out of the map for it · `routesteps.js` legs, waypoints, retries · `workers/route.worker.js` · `templates.js` junction layouts as strokes in a line's frame (grid and diagonal) · `turnloop.js` turning loops with their signals (`builder.loop`, PLAN §66) · `terraform.js` raise/lower/level/smooth, water (`builder.terraform`) · `ui/build.js` build bar and tools (`game.build`) · `ui/draw.js` the stroke (mouse, one finger) · `ui/profile.js` height profile panel · `ui/route.js` the Route tool (taps, worker, waypoint drag) · `ui/templates.js` the Junctions tool · `ui/terraform.js` the Land tool · `ui/buildstatus.js` the status line · `render/ghost.js` rings, picking, flat ghost (zoomed out) · `render/ghosttrack.js` the ghost as tinted track
- `sim/rail/` stations and trains: `stations.js` stations (classes, lanes, building) + depots · `stationplan.js` where a tap or drag puts one, joining, prices · `stationsize.js` an end moved · `stationtracks.js` more tracks, the next class · `stationthroat.js` its tracks led into the line, with signals · `sim/build/stationbuild.js` all through the builder (`resize`, `addTracks`, `join`, `upgrade`, `terminus`; undo 'works') · `terminus.js` the concourse at a line's end (`s.conc`) · `footbridge.js` where the footbridge or subway stands · `stationsite.js` the building's place, its levelled ground · `stationnames.js` catchment, names, the level a station serves · `sim/gen/names.js` village names · `data/stations.json` classes · `trains.js` trains, physics, stops, switch settings (`world.trains`) · `path.js` a train's pieces, moving, reversing, lookahead · `data/stock.json` engines and coaches (`models/wagons/coach.js` three kinds) · `render/trains.js` train sprites, switch marks, zoomed-out marks · `render/stations.js` station sprites, the train shed's spans · `render/stationlabels.js` the names floating over them (PLAN §59) · `render/steam.js` smoke, steam, sparks · `ui/consist.js` the wagon editor · `ui/trains.js` trains panel (station panel, rename) and world taps · `ui/stationtool.js` the Halt, Station, Wood and Coal & iron tools · `ui/stationends.js` handles that make a station longer or shorter · `ui/stationtracks.js` Add track, Connect, Terminus, Upgrade · `models/stations/building.js` modular building, shelter, island · `models/stations/grand.js` hall, clock tower, train shed, subway, concourse · `models/stations/footbridge.js`
- money and passengers (FT1): `sim/money.js` cash, loan, books, pace, difficulty (`world.money`) · `sim/books.js` months of the company, trains, stations, company value (`world.books`, PLAN §40) · `sim/rail/passengers.js` waiting, riders, fares, the doors (`world.passengers`) · `sim/rail/journeys.js` which trains go where, changes (`passengers.journeys`, PLAN §39) · `ui/going.js` "Going to" in the panels · `sim/rail/ratings.js` station ratings (`world.ratings`) · `data/ratings.json` · `ui/rating.js` · `data/money.json` · `ui/money.js` Money panel (tabs) · `ui/graphs.js` SVG graphs · `tests/sim/autoplayer.js` automatic player for balance runs · `render/people.js` crowds on platforms, people at the doors, "+£" pop-ups · `render/walkers.js` people walking through a station · `models/scenery/people.js`
- villages (PLAN §37, §38): `sim/villages.js` buildings by level, growth points, houses taken down for track (`world.villages`) · `sim/news.js` (`world.news`) · `ui/village.js` village panel, news list · `data/villages.json` kinds, levels, prices · `models/sites/town.js` houses to town hall
- wood (FT1b, PLAN §23): `sim/rail/industries.js` stock, growth, woods, neglect, what a factory pays with both kinds (`world.industries`, PLAN §41, §46) · `sim/rail/yardplan.js` placement and unlock of all yard stations · `sim/rail/gantry.js` the crane, loads, pay (`world.gantry`) · `data/cargo.json` · `models/wood/gantry.js` · `models/wood/mill.js` the saw and log carriage (PLAN §42) · `models/wood/pit.js` the workshop's saw pit (PLAN §43) · `render/gantry.js` crane, piles · `render/woodwork.js` both works sawing
- resources (PLAN §26): `sim/stores.js` wood, iron, coal, bills, market prices (`world.stores`) · `data/stores.json` · `ui/market.js` Market panel, stores in the top bar
- routes (PLAN §26.5): `sim/rail/orders.js` stop lists, via points, platforms, Go to depot, plans (`world.orders`) · `sim/rail/wayfind.js` A* over the graph · `ui/orders.js` Route panel · `render/routeline.js`
- keeping apart (PLAN §27): `sim/rail/claims.js` track claimed ahead (`world.claims`) · `sim/rail/switches.js` switch settings (base of Trains) · `sim/track/signals.js` signals, blocks, what they show (`world.signals`) · `sim/build/signalplan.js` rows, whole lines, taps (`builder.signals`) · `ui/signaltool.js` Signals tool, signal panel · `models/signals.js` · `render/signals.js` sprites, marks, block overlay · `tests/sim/layouts.js` random layouts, `bigNetwork` (hundreds of trains), `touching`
- driving by hand (PLAN §67): `sim/rail/driving.js` levers, calls, the way chosen (`world.driving`, `tr.drive`) · `ui/cab.js` the cab (`game.cab`)
- stuck trains (PLAN §31): `sim/rail/stuck.js` circles, lost, held up (`world.stuck`) · `sim/rail/lockrisk.js` layouts that can lock · `ui/trainlist.js` the list, alerts, messages · `render/alerts.js` their marks
- track wear (PLAN §26.6): `sim/track/wear.js` (`world.wear`) · `sim/rail/repair.js` repair trains (`world.repair`) · `data/track.json` · `ui/repair.js` Repair panel, drag to select · `render/wearline.js` · `models/wagons/works.js`
- coal, iron, upkeep (FT2, PLAN §25): `sim/rail/bulk.js` chute and pit (`world.bulk`) · `sim/rail/drawup.js` longer trains draw forward at yard stations (PLAN §44) · `sim/rail/upkeep.js` fuel, engine wear, overhauls (`world.upkeep`) · `data/upkeep.json` · `sim/rail/lineside.js` water towers and coal stages beside the track (`world.lineside`, PLAN §47), `ui/linesidetool.js` (choices in the Depot tool), `render/lineside.js`, `models/lineside/` · `sim/rail/rescue.js` failed engines, the crew's trolley, `sim/rail/trackoffice.js` repair trains by themselves (`world.office`), `ui/store.js` depot panel, its store, automatic repairs (PLAN §48) · `models/bulk/` (`layout.js` shared positions) · `render/bulk.js` · `ui/goods.js` their panel texts
- `core/audio.js` train sounds (Web Audio, unlocked by the first tap) · `core/soundmix.js` loudness, pan, chuff beat, events (pure, tested) · `sounds/` CC0 recordings (sources in its README)
- `ui/hud.js` top bar (one row at every width, PLAN §64), debug (F3) · `ui/controls.js` camera input · `ui/strings.js` all text
- the look (PLAN §50): `ui/pixelart.js` strokes → grid → SVG · `ui/icons.js` 16 x 16 icons · `ui/skin.js` plates and frames as CSS variables · `ui/skin.css` how everything looks, `style.css` where it stands · `ui/parts.js` page of all parts (`?view=parts`) · `fonts/` Jersey 10 (OFL)
- the store (PLAN §51): `ui/portrait.js` pictures of sprites for panels · `ui/shopparts.js` price tags, figures, before and after, buy button · `ui/store.js` depot, counters, till · `ui/consist.js` the train on its track
- `render/marks.js` all marks over the world in square pixels: lines, rings, discs, arrows, plates (PLAN §53)
- day and night (PLAN §58): `render/light.js` colours of the hour, what shines (by exact colour: `glass`, `lamp`, `fire`, signal lamps), pools of light · `lightHour` in `sim/clock.js` · bridge shadows: `spanShadows` in `render/bridges.js`
- double-density sprites (PLAN §59): `fine` recipes in `models/index.js`, `atlas/fine.*`, `atlas.fine()`, shown at 2x (`render/worldview.js`) and in the store
- the detailed style (PLAN §68, docs/style.md): `render/detail.js` draws recipes at 1 to 8 pixels a unit with shadows · `models/study/` house, station front, their parts · `tools/study.js` one model large · scene study
- engines and their plans (PLAN §54): `sim/rail/roster.js` (`world.roster`)
- long wagons (PLAN §55): `models/wagons/bogie.js` · `sim/rail/bays.js` where the crane, chute and pit work on a wagon · `ui/turntable.js` the turning previews in the store
- milestones and upgrades (PLAN §56): `data/goals.json` · `sim/goals.js` (`world.goals`) · `sim/rail/upgrades.js` (`world.upgrades`, `map.steel`) · `ui/upgrades.js` store cards, Milestones tab
- the guided start (PLAN §57): `sim/guide.js` steps, the first line proposed (`world.guide`) · `ui/guide.js` card, rings, near taps
- `ui/menu.js` menu overlay (PLAN §52) · `ui/backdrop.js` the landscape behind the start screen · `ui/settings.js` · `ui/bug.js` bug report + crash notice
- the game as an app (PLAN §65): `manifest.json` · `sw.js` service worker, stores a version whole · `core/install.js` starts it, Install offer · `files.json` written by `tools/stamp.js` · `tools/icons.js`, `tools/appshots.js` → `icons/`
- the testing switch (PLAN §60): `sim/testing.js`
- `demo/ashby.html` original demo (the atlas scene compares against it)

## Commands
- `node tools/serve.js` → http://localhost:8080/ (`?seed=` `?map=` `?preset=` `?speed=` `?debug=1` `?guide=1` `?hour=22` `?view=gallery|parts` `?sw=1`)
- `bash tools/check.sh [--fast]` all checks, failures only · `node tools/shot.js [scene]` → `shots/`
- `node tools/bake-atlas.js` after changing `models/` · `node tools/bench.js [--save] [--no-track] [--trains 100] [--grand] [--cities]` at phase end
- Console: `game.info()`, `game.world.map`, `game.view.cam`
