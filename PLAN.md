# Steam railway game: design plan (19 Dec 2026, rev. 4)

An isometric pixel-art railway game, grown from the Ashby & Mere Vale demo (`index.html`). Its gameplay is taken from
the earlier **Trein** game (`kaasgezicht/oefening`, branch `claude/trein-village-growth-texture-lhhj3b`: web version in `js/`,
Godot port in `game/`), trimmed and adapted to isometric pixel art.

Step A1 (skeleton) is built; the demo now lives in `demo/ashby.html`.

**How to use the two files.** This file is the *design reference*. Read only the sections a step names (`grep -n "^##"` finds them).
**`STEPS.md`** is the *work list*: the steps in order, each one session long, with "Next up" at the top. Read it at the start of every session.

## Decisions (19 Dec 2026)
- **Web only.**
- **Era:** not strictly Victorian. Everything in the Trein web game fits, from the small tank engine up to the DB class 01.
- **Very large maps:** designed in from the start (section 6).
- **Open sandbox.** Money comes from transport and is spent on track, trains, stations and upgrades.
- **Cargo is kept small:**
  - **Passengers** between villages, which slowly grow into cities. They grow **upwards and denser, not much wider**.
  - **Wood**: sawmill → wood workshop.
  - **Coal and iron**: mines → factory.
- **Detailed loading stations** at every industry: the loading and unloading can be seen happening, and the design is compact, simple and believable.
- **Mountains and canyons**, with bridges and tunnels as in Trein, in the pixel isometric style.
- **Stations**: built from station tiles. They can be lengthened, and given more tracks and platforms after an upgrade (section 2).
- **No roads for now.**
- **Factory and wood workshop are end points** for now: they pay on delivery and give growth points to a nearby village; nothing is made to carry onwards.
- **Repository**: `stoomlijn`, public, played on GitHub Pages.
- **No underground mine game.**
- **Track building**: three tools (pieces, drawing, automatic routing), several kinds of junction and signal (sections 4 and 5).

---

## 1. From Trein: what carries over, what changes, what is left out

### Carries over (the rules, adapted)
| From Trein | In this game |
|---|---|
| **Money**: start cash, loans up to a maximum, interest, building costs (track per metre, bridges and tunnels extra), station and train prices | Same rules with costs per tile. A ledger per day, per train and for the company |
| **Fares** by distance and travel time (`Money.fare`) | Same: fast, direct lines pay best |
| **Village growth**: transport gives growth points → Hamlet → Village → Town | Extended to **Hamlet → Village → Town → City**. Growth replaces buildings on the same plots with bigger ones (cottages → terraces → shops and inns → 3–4 storey blocks, church, town hall). The footprint grows only a little. More people means more passengers |
| **Station growth**: a small station becomes the grand one at town size; a second track and platforms; stations kept out of the village core | Same, on the grid. The station reserves the space it will need when grown |
| **Goods delivery pays by amount × distance** (`Goods` rates) | Same for wood, coal and iron |
| **Sawmill with the travelling gantry crane** loading timber wagons; wood workshops as the destination | Kept, and the centrepiece of the wood chain (section 3) |
| **Mines** (coal, iron) and processing factories (`js/harbor.js`, the 4.57 "Victorian set" factories) | Coal and iron mines → a factory (steelworks), each with its own detailed loading station (section 3) |
| **Track wear** (`js/upkeep.js`): wear from traffic (heavier trains wear it more) and age. 50 % → 60 km/h, 70 % → 40, 85 % → 20, 100 % → broken and closed. Sparks; tap the track to see its health and an explanation | Same rules. Worn tiles look dirty, weedy and rusty: a palette swap per wear band |
| **Rail maintenance vehicle** (rail Unimog): sent onto a line, repairs piece by piece, trains wait or it steps aside, then an "automatic maintenance" upgrade | A platelayers' gang with a trolley first, a maintenance train later, then automatic maintenance |
| **Fuel and breakdowns**: coal and water run down with distance and throttle; random breakdowns; the planned water tower, coal stage and engine shed | Built: water towers and coal stages on the line, engine sheds that service locos and cut breakdowns |
| **Store** with cards and a rotating 3D preview; locked items (the DB 01) | Same. The voxel sprites are already drawn at 32 angles, so the preview turns for free |
| **Locos and wagons**: the green loco, the DB 01 118, pulling power (`te`), the wagon editor | Locos unlocked by buying them: small tank engine → mixed-traffic 4-4-0 → 0-6-0 goods engine → heavy 2-8-0 freight → DB 01-style express. Wagons: coaches, timber wagons, coal hoppers, ore hoppers |
| **Passengers on foot**: crowds that board and alight; people on village streets | Already in the demo; extended to villages and cities |
| **Signals and routing** (`Signals`, `Route`, `Planner`) and the planned OpenTTD features: orders (full load / unload / non-stop), path signals, passing loops, station ratings, profit per train, depots, clone train, minimap, terraforming | All part of the core, spread over the phases |
| **Seasons, weather, day and night, lake ice, wildlife** | Pixel versions: seasonal palettes, rain and snow, lit windows and lamps, ice, animal sprites |
| **Working method**: "Next up", one or two items per session, a self-test per feature, check pictures, the bug button with a save | Same from day one (section 8) |

### Changed to fit isometric 2D
| In Trein | Here |
|---|---|
| Track drawn freely at any angle and radius | **Grid track**: 8 directions, fixed 45° and 90° curves, switches and crossings as tile pieces. Drag to draw, with automatic pathing around obstacles (like Trein's route tool), a ghost, then confirm |
| Smooth terrain at any height | **Height levels** (8 px each, up to about 32 levels for mountains) with slope and cliff tiles. Track climbs at most one level per 3 tiles, more slowly for steep lines. Grades slow heavy trains, so stronger locos are worth buying |
| Bridges and tunnels as spans on a free line | **Bridge pieces**: girder spans, brick viaducts with tall piers that reach the canyon floor, timber trestles. **Tunnels**: a portal at each end, the train vanishes and reappears; the hidden route can be shown as a dotted line |
| Free 3D camera, follow and cab cameras | Pan, integer zoom, and a zoomed-out map view; "follow this train" |
| Big 3D models with valve gear | Voxel models → pixel sprites at 32 angles (as in the demo), animated: 8 frames a wheel turn with rods and valve gear (§16) |

### Left out (for now)
- **Roads and road vehicles.**
- **Aircraft, helicopter and water bomber missions, and boats you steer.** They aren't railway gameplay and need free 3D movement. Balloons or ships could come back later as scenery.
- **Other goods**: grain, produce, mail and precious ores. Farms are scenery only.
- **The 3D graphics work**: FFT ocean, volumetric clouds, god rays, CDLOD terrain, phone and Steam Deck tuning.
- **The underground mine game** (`js/minegame.js`): dropped (decided 19 Dec 2026).

---

## 2. Stations: how they're built, lengthened and upgraded

### 2.1 The model
- A **station** is one object: an id, a name (from its village, can be renamed), a class, a rating, a stock per cargo, and the **station tiles** that belong to it.
- **Station tiles** lie on the map like any other tile, in a rectangle along one grid axis. Each holds one of:
  - **track lane**: straight, level track with a platform edge on one side, both sides or neither;
  - **platform lane**: a wide platform between tracks, for crowds, lamps and benches;
  - **building lane**: the station building, behind the outermost platform;
  - **end tile**: platform ramp, buffer stops (terminus), or the throat where the tracks leave.
- **Station tracks are ordinary track bits** flagged as platform. The track graph and signals treat them like other track, so trains route through stations without special cases.
- **Through or terminus**:
  - through stations have track leaving at both ends;
  - a terminus has buffer stops at one end and its main building across that end (a concourse).
- **Joining**: tiles built next to a station (or within one tile) join it; a modifier key starts a separate station instead.
- **Industry stations** (section 3) use the same system. Their machinery is a fixed part placed at one loading tile, and the rest of their lanes are ordinary station tiles.
- **Depots** are a separate small building on a track end, not station tiles.

### 2.2 Classes and upgrades
| Class | Tracks | Length | Building | Unlocked by |
|---|---|---|---|---|
| **Halt** | 1 | 2–4 tiles | A shelter and a nameboard | From the start |
| **Station** | 1–2 | up to 8 | Small building, canopy, lamps | From the start |
| **Junction station** | up to 4 | up to 12 | Bigger building, footbridge or subway, more canopy | Store upgrade + the village a Town |
| **Grand station** | up to 8 | up to 16 | Main hall, clock tower, overall train-shed roof, terminus concourse | Store upgrade + the village a City |

- **The building follows the village**: the same class looks grander as its village grows (Trein's rule that a town gets the grand station), but tracks and length are bought by the player.
- **Catchment** grows with the class (halt 3 tiles, grand 7), shown while placing and when selected.

### 2.3 Lengthening and shortening
- **Drag either end** of a selected station.
  - Extra tiles are added along the axis if the track ahead is straight and level (or can be made level with earthworks) and nothing stands in the way.
  - Otherwise the drag stops at the obstacle and says what it is.
- **Cost per tile**; the class limit caps the length.
- **The building, canopy and platforms are modular** (two end pieces, repeating middle bays, a centre entrance), so any length looks right without new art.
- Shortening refunds part of the cost. It's refused while a train stands on the tiles that would go.
- **Train length checks**: the wagon editor and the orders panel warn when a train is longer than one of its platforms.
  - A train that is too long still stops, with its front at the platform end, but only the doors along the platform are used, so loading is slower.

### 2.4 Adding tracks and platforms (after an upgrade)
- **"Add track"** on a selected station: choose the side (away from the building by default) and the layout:
  - **side platform**: a new track with a platform against the next new lane;
  - **island platform**: two new tracks with one platform between them.
- The new lanes take the station's full length. The ground is levelled and obstacles must be cleared first (the ghost shows them, red with reasons).
- **The tracks leaving the station**:
  - the new tracks' ends are left as gold rings for the player to join, as in Trein's second track;
  - or **"Connect automatically"** builds a station throat from the junction templates (5.1): switches fanning back into the line, with path signals.
- **Getting to the platforms**: a footbridge (or a subway for grand stations) is added when a platform can't be reached from the building side. Crowds walk over it (Trein had the railing and stair rules, `art/models/footbridge.py`).
- **Platform choice**: path signals at the station entrance pick a free platform (5.2). Orders can ask for a platform. Terminus stations need path signals so trains can enter while another leaves.

### 2.5 Drawing stations
- Canopies and building are drawn so they never hide trains standing at the platform: canopies are narrow (as in the demo), the building stands behind the outermost platform.
- **The grand train-shed roof** is drawn see-through (iron ribs and glass) or cut away while the camera is close, so trains under it stay visible.
- Station tiles are baked into chunks (section 6); tall parts (clock tower, footbridge, train-shed ribs, crane machinery) are drawn as separate objects with depth (9.4).
- **People**: waiting spots per platform tile; boarding at the coach doors (as in the demo); flows from the building over the footbridge.

### 2.6 Ratings and passengers
- **Rating** (0–100 %): how often trains call, how long people wait, train speed, crowding, and the station's class and age. A good rating brings more passengers and more cargo from industries.
- Passengers appear at stations from the villages in the catchment (9.1). Each platform has a crowd limit, and overflow leaves (rating drops).

---

## 3. The industries and their stations (the showpieces)

Each industry comes with **its own station** (built with the station system of section 2): a fixed, compact layout with a loading or unloading track and its machinery. You build your line to its ends. It can be lengthened for longer trains (they draw forward under the machinery wagon by wagon), and a second loading track can be added with an upgrade.
- Animations are driven by the simulation: a wagon fills only when the machinery has put the load in.
- Loads show on the wagons: a heap that grows in a hopper, logs stacked on a timber wagon.
- Each station has a self-test (the loaded amount matches what the animation delivered) and a check picture of each stage.

**Sawmill (loading wood)**
- A log yard with stacked log piles.
- A **travelling gantry crane** on rails, spanning the loading track and the yard. The sequence:
  1. it travels to a pile;
  2. the trolley moves across, the hoist lowers and the grab closes on a bundle of logs;
  3. it lifts and travels over the wagon;
  4. it lowers the bundle onto the timber wagon's bolsters and releases it.
- After each wagon the train draws forward one wagon (as in Trein, where the train draws up its wagons).
- The mill shed behind it with a log carriage, sawdust and steam; the piles shrink as the crane loads.

**Wood workshop (unloading wood)**
- A smaller crane lifts the logs off into a timber yard.
- The stacks grow, and the workshop (sheds, a saw pit, a chimney) works faster when stocked.

**Coal mine (loading coal)**
- The headframe with turning winding wheels over the shaft.
- Mine tubs come up and run along a short narrow-gauge track to a **tipple**, where they tip into a **loading bunker** that stands over the main track.
- A **chute** fills one hopper wagon at a time, and the coal heap visibly rises in it. Then the train draws forward one wagon.
- Spoil heap, lamp room and boiler house with a smoking chimney.

**Iron ore mine (loading iron)**
- Same idea in rust colours: an adit in a hillside, ore tubs on a trestle, ore bins with pocket chutes over the track.
- Ore pours into ore hoppers. A crusher house beside the bins.

**Factory / steelworks (unloading coal and iron)**
- An **unloading track over a grated pit**: the hopper doors open and coal or ore drops through.
- A conveyor carries it to two stockpiles that visibly grow (coal black, ore rust-red).
- A blast furnace with a skip hoist taking from the piles; chimneys and a glow at night.
- It works best with both coal and iron, which gives a reason to serve both mines.

**Design rules for all of them:** about 6–10 tiles long and 3–4 tiles deep; the track straight along one axis; the machinery on the side away from the camera, so it hides nothing.

---

## 4. Building track: pieces, drawing and automatic routing

Trein had all three tools (`js/build.js`, `js/route.js`, `game/src/rail/Planner.cs`). Here they work on the tile grid.

### 4.1 The track model (decided in step A1; it shapes everything)
- **Track bits per tile**, as in OpenTTD:
  - each tile can hold track along the two grid axes and the four diagonal halves;
  - so two diagonal lines can run side by side on one tile, and crossings and switches are combinations of bits.
- A **track graph** is built from the tiles and kept up to date with each edit. Nodes are switches, stations, signals and line ends; edges are runs of track with length, grade and speed limit. Trains and routing use only the graph.
- **Piece set** (the sprites and the rules):

| Piece | Notes |
|---|---|
| Straight along an axis, straight diagonal | Basic pieces |
| Curve 45° (axis ↔ diagonal) | Wide (over 2–3 tiles) for speed; tight (1 tile) cheaper but with a speed limit |
| Gradient up/down | Only on straight axis pieces; one height level over 2 tiles (steep) or 3–4 tiles (easy) |
| Switch left/right | Not on gradients, bridges or in tunnels |
| Crossing (diamond) | 90° and 45° |
| Bridge span, bridge ramp | Spans straight or diagonal; ramps at both ends |
| Tunnel portal | Straight only; the tunnel runs straight, at one level or a steady grade |
| Buffer stop | Line end |

- **Speed limits** come from the pieces: tight curves, switches taken on the turnout side, steep gradients for heavy trains, and track wear.

### 4.2 The three building tools (switchable at the top of the build bar, as in Trein)
1. **Pieces** (like RollerCoaster Tycoon):
   - pick a track end (gold ring), then a piece from the palette (straight, curve left/right wide or tight, up, down, bridge, tunnel) and place it;
   - the build head moves on and the camera follows;
   - ends snap together when they meet.
   - For precise work: stations, yards, junctions.
2. **Draw** (finger or mouse):
   - drag a line over the map; it is turned into the shortest valid sequence of pieces along the stroke, respecting curve radii and gradients;
   - starting on a gold ring extends that track, and ending on track joins it.
   - For quick lines across open country.
3. **Route** (automatic, like Factorio's rail planner and Trein's `planRoute`):
   - tap a start (a track end, a point on a line to branch from, or open ground) and a destination (a station, track, or ground);
   - an A* search over (tile, direction, height) finds the line.
   - **What a route costs in the search:** length, curves, gradient, earthworks (cuttings, embankments), bridges and tunnels.
   - **Four preferences** (from Trein): *Cheapest*, *Direct* (short, earthworks don't matter), *Tunnels* (straight through mountains on an easy grade), *Follow the ground* (winds around hills, short tunnels and bridges only).
   - **Grade ladder** (from Trein): try easy grades first, so the line winds or spirals up a mountain; then steeper grades; then tunnels. Never steeper than the maximum.
   - Limits for the longest bridge and tunnel; a "may cross other lines" switch (on a bridge or a diamond).
   - Runs in a Web Worker with a progress bar. It can be cancelled and never freezes the game.
   - The result can be edited: drag a waypoint to pull the line, then search again.

### 4.3 Shared by all three tools
- **Ghost first, then Build**:
  - **green** fine, **amber** heavy earthworks or a long bridge or tunnel, **red** impossible (with the reason shown);
  - the cost and its breakdown (track, earthworks, bridges, tunnels) shown before building;
  - a height profile of the line (Trein's Profile button).
- **Automatic earthworks**: the ground along the track is cut or filled with slope tiles, so a line doesn't need hand terraforming.
- **Branching from mid-line**: start on an existing line and a switch is put in automatically, as in Trein.
- **Double track**: a second line is built beside the first with the ordinary tools (decided in C6, §18: no separate "parallel" option). Crossovers and other layouts come as junction templates.
- **Demolish** with a partial refund; **undo** of the last builds, only while no train has used them.
- **Rules that protect the game**:
  - no building or demolishing on track a train occupies;
  - stations and industry sites are protected;
  - village houses can be demolished for a price.

## 5. Junctions and signals

### 5.1 Junctions
| Option | What it does |
|---|---|
| **Switch** (left/right) | Put in automatically when branching. Set by the route a train has reserved; can be set by hand when no train has reserved it |
| **Diamond crossing** | Lines cross at the same level, at 90° or 45°; one train at a time |
| **Crossover** (single, double scissors) | Between parallel tracks; as a ready-made piece group |
| **Flying junction** | Ready-made: one branch crosses the other line on a bridge, so the junction needs no crossing at all |
| **Wye / turning loop** | For turning a train round (see 9.1) |
| **Junction templates** | A short menu of common layouts placed in one go: passing loop, double-track junction, station throat, yard fan |

### 5.2 Signals
Like Trein and Factorio, signals cut the network into **blocks**. A train enters a block only when it's free, and never runs a red: it brakes as hard as it takes.

| Signal | Use |
|---|---|
| **Block signal** (semaphore) | Plain line: one train per block |
| **Path signal** | Before junctions and stations: the train reserves only its own path through the block, so trains on routes that don't cross can pass at the same time. Picks a free platform at multi-platform stations |
| **One-way path signal** | Trains can't enter from behind: for double track |
| **Distant signal** | For looks: shows the state of the next signal; no rule of its own (on the menu only if wanted) |
| **Platform signals** | Placed automatically at the ends of every platform |

- **Signal tools**:
  - place or remove one signal;
  - **drag along a line** to place signals every N tiles (the spacing chosen in the bar);
  - "signal this line" on a selected stretch;
  - signals on the correct side for the direction.
- **Shown clearly**:
  - arms move and lamps light at night;
  - a block overlay colours each block free or occupied;
  - shapes differ by type, not only colour (colour-blind friendly);
  - tap a signal to see why it's red ("block occupied by train 4").
- **Deadlock help**: when trains wait on each other in a circle for more than a minute, a message names them and shows the spot. A "this layout can deadlock" warning appears when single track with passing loops has no path signals.
- **Orders interact with routing**: waypoints in orders ("via this track"), a preferred platform, "non-stop".

## 6. Very large maps (designed in from the start)

**Targets**: map sizes from 256×256 up to **2048×2048 tiles** (4 million tiles; many hours of building). No waiting while scrolling or zooming. One loading bar while a new world is generated is fine.

- **World data is compact.** About 4 bytes per tile (height, ground type, flags) in typed arrays: 16 MB at 2048². Track, stations, industries and villages are stored sparsely: lists plus a spatial index by chunk, not per tile.
- **Generated by seed, in a Web Worker**:
  - a coarse height map of the whole world: mountain ranges, valleys, rivers carving canyons;
  - fine detail per chunk;
  - village and industry sites placed on the coarse map.
  - Saves store the seed plus only what the player changed (track, terraforming, built things, village state), so saves stay small for huge maps.
- **Drawing per chunk** (16×16 tiles; decided in A3, a 32×32 image would be about 6 MB with depth):
  - each chunk is drawn once into an image with its depth, made in a worker (OffscreenCanvas), and kept in a cache;
  - only chunks on or near the screen exist;
  - edits redraw only the chunks they touch.
- **Zoom levels**:
  - normal and close views at full pixel detail;
  - further out, chunk images at half and quarter size;
  - fully out, a **map view**: one pixel per tile, coloured by height and ground, with lines, stations, villages and moving train dots. It's built from the coarse map and is always available.
- **The simulation runs everywhere but cheaply.**
  - Trains move along a **track graph**: nodes at junctions and stations, edges are runs of track. Routing uses A* on that graph, never on tiles.
  - Villages and industries update once every few seconds of game time.
  - Away from the camera nothing is animated: loading takes its time without drawing the crane.
- **Hiding behind mountains**: tall mountains hide what lies behind them in isometric view. Trains and stations hidden behind terrain are drawn as an **outline through the mountain**. This is cheap with the depth buffer the renderer already has. Later, optionally, mountains near the cursor are cut away.
- **Measured from the start**: a benchmark scene on a 2048² map (scroll, zoom out, 100 trains) gates every phase, as Trein's `bench.sh` did.

---

## 7. Architecture (low token cost per feature)

- **A repository of its own** (for example `kaasgezicht/stoomlijn`), played on GitHub Pages, as Trein's web version was.
- **Plain JavaScript in ES modules, no build step.** Files of at most about 300 lines, each with one job; a feature touches 2–4 files.
- **Simulation separate from drawing.** `sim/` has no canvas, is deterministic from a seed and runs a fixed 10 Hz step. It's tested in Node in seconds.
- **Content as data.** `data/*.json` holds locos, wagons, cargo, industries, prices and unlocks; `models/` holds the voxel recipes. A new loco is a data entry plus a recipe.
- **Rendering** grows out of the demo: voxel models → sprite atlases, baked offline by a Node script so start-up stays fast; per-pixel depth compositing; chunk cache; a fixed internal resolution, scaled up crisply.
- **Save**: versioned JSON (seed + changes); autosave in the browser; export and import as a file.
- **Folder layout:**
```
index.html  main.js  style.css  version.json (stamped)
core/     loop.js version.js   (real time, frame loop, release checks)
sim/      world.js gen/ (coarse.js detail.js rivers.js sites.js) map.js trackbits.js graph.js reserve.js signals.js trains.js
          build/ (pieces.js draw.js route.js earthworks.js validate.js) passengers.js
          stations.js villages.js industries.js cargo.js economy.js upkeep.js store.js clock.js save.js
render/   voxel.js atlas.js chunks.js terrain.js trackview.js trainview.js industryview.js villageview.js fx.js mapview.js
ui/       hud.js buildtool.js panels.js store.js stats.js
data/     locos.json wagons.json cargo.json industries.json buildings.json prices.json
models/   locos/ wagons/ stations/ industries/ village/ scenery/   (voxel recipes, one per file)
workers/  gen.worker.js chunk.worker.js
tests/    sim/*.test.js  scenes/*.js  bench/
tools/    bake-atlas.js check.sh shot.js bench.js
CLAUDE.md (≤ 3 KB)  PLAN.md (this file)  STEPS.md (work list, Next up)  LOG.md (one line per commit)
```

## 8. Working method (from Trein)
- `CLAUDE.md` is short: rules, the code map, commands.
- **`STEPS.md`** holds the steps and "Next up"; "continue" means the first open step. Every commit updates it and adds a line to `LOG.md`.
- **One step per session** (STEPS.md explains how big a step is), then commit and start a fresh conversation.
- **Every step ends with:**
  - simulation tests for what it added;
  - a check picture for what it shows;
  - the benchmark at the end of each phase.
- The in-game bug button saves the game, the camera, a screenshot and a note, so the exact moment can be reloaded.
- Clarifying questions before long code.

---

## 9. Things we would otherwise run into (decide or plan for them early)

### 9.1 Decisions for step A1 (hard to change later)
| Question | Proposal |
|---|---|
| **Track model** | Track bits per tile (4.1), with the graph derived from them |
| **Terrain heights** | Decided in A3: heights at tile corners (as in OpenTTD), levels 0–31 of 8 px, so ramps and slopes are smooth; tiles whose corners differ by 2+ levels are steep (rock, cliffs in B2) |
| **Units** | A tile is 16 m; train lengths, platforms and speeds count in tiles and km/h. A loco is about 1.5 tiles, a coach or wagon 1 tile |
| **Reversing** | Trains may reverse at terminus stations and buffer stops: a tank engine runs bunker first, a tender loco runs tender first at a lower speed limit. Wyes, turning loops and turntables are optional and remove that limit |
| **Passenger model** | Passengers have a destination village. They board any train whose orders reach it, and change trains at shared stations. A simple version first ("to any of this train's stops"), the destinations later, but the data has room for them from the start |
| **Cargo model** | Each station keeps a stock per cargo that grows from the industry and slowly drops when nobody collects it. Loading takes time per wagon (the crane's work). Partial loads unless "full load" |
| **Time** | Decided in A1: the simulation steps at a fixed 10 Hz of game time (one step = 0.1 s, used for train physics). Calendar: 1 day = 300 steps = 30 s at 1×; 1 month = 10 days; 1 year = 12 months = 1 hour at 1×; seasons are 3 months each. 4× speed = 40 steps per real second, within a time budget |
| **Money in a sandbox** | Never game over: when cash and loan run out, you can't build or buy, but trains keep earning. A difficulty setting scales costs |

### 9.2 Gameplay traps
- **Platform length**: trains longer than the platform. Placing a station shows its length in wagons; the wagon editor warns when a train won't fit its stops.
- **Building where trains run**: no demolishing under a train; when track is removed, trains reroute or stop with a message. Undo only for track no train has used.
- **Lost and stuck trains**: no route to the next order → "lost" status with a message and a "go to" button; waiting at a red signal for very long → a deadlock warning (5.2).
- **Villages growing into the railway**: villages keep track, stations and their reserved space free; track through a village needs houses demolished (with a price and the village's displeasure).
- **Stations next to two villages or industries**: catchments can overlap; the catchment preview shows which places a station serves.
- **Industries running out or overflowing**: stock caps, production rising when served well and falling when ignored, never closing in the first version (a setting later).
- **Balance**: income versus costs over hours of play. A simulated playthrough in the test suite (an automatic player building a few lines) shows the money curve, so price changes can be checked in seconds.
- **Vehicle ageing**: old locos break down more often; an engine shed visit lowers it; "replace when old" as a later option.
- **First minutes**: a short guided start (build a line between two villages, buy a train), skippable, and hints in the build bar as in Trein.

### 9.3 Large-map traps
- **Finding things**: lists of trains, stations and villages with "go to"; clickable messages that jump to the place; the map view with search; bookmarks.
- **Route search on long lines**: the Route tool's A* can run for a long time across 2048 tiles; it runs in the worker with a node limit and a progress bar, and a waypoint helps it.
- **Graph updates**: an edit rebuilds only the graph edges it touches, never the whole network; routing results are cached and cleared per area.
- **Many trains at 4×**: the simulation has a time budget per frame. When it can't keep up, the game slows itself down and says so, rather than stuttering.
- **Background tab**: browsers pause animation in hidden tabs. On return, catch up at most a few seconds, or pause automatically.
- **Storage**: browser `localStorage` holds only about 5 MB, so saves go to IndexedDB. Export as a compressed file (built-in `CompressionStream`).
- **Generator failures**: some seeds give worlds without room for industries or with unreachable villages. The generator checks its result, moves sites, and the 50-seed test catches regressions.

### 9.4 Drawing traps
- **Depth around bridges and tunnels**: a train under a bridge, a train on a bridge over another train, track going into a hillside. The per-pixel depth handles these, but each gets a check picture.
- **Sprites across chunk borders**: tall things (furnace chimneys, viaduct piers, the gantry crane) reach over chunk edges. They're drawn as moving objects, not baked into chunks.
- **Train cars on curves and diagonals**: cars are placed along the track with the right spacing; diagonal tiles are longer on screen than axis tiles, so speeds are measured along the track, not in pixels.
- **Jitter at low speed**: positions are smoothed between simulation steps and snapped to whole pixels only when drawn.
- **Rotations of fixed layouts**: stations and industry stations stand along either grid axis, and can be mirrored. That's 4 variants per model, baked automatically from the voxel recipe.
- **Atlas size**: about 30 models × 32 angles × variants, plus building sets per level. Baked offline into a few atlas images; checked for memory.
- **Zoom**: whole-number zoom steps only, otherwise the pixels blur. The map view replaces zooming out further.
- **Consistent art**: a small style guide (palette ramps, light direction, outline rule, voxel size) and a shared recipe library (walls, roofs, windows, chimneys), like Trein's `art/lib/kit.py`, so new models match the old ones.

### 9.5 Practical traps
- **Updates on GitHub Pages**: browsers keep old files. Each release gets a version stamp on its file names, with a "new version, reload" note.
- **Old saves after updates**: every save has a version number and the game converts old saves step by step. A test loads saves from earlier versions.
- **Many sounds at once**: sound only for things near the camera, a limit on simultaneous sounds, and silence in a hidden tab.
- **Touch and mouse**: no hover on touch screens (tap to show info), long press instead of right click, big targets. Keyboard shortcuts for desktop.
- **Text**: all UI text in one file, so a Dutch version can follow. Panels in HTML at sharp resolution, the pixel font only in the world.
- **Determinism**: one seeded random generator for the simulation (never `Math.random()` there), so bugs replay and tests are stable.

## 10. Answered questions (19 Dec 2026)
1. **Track and station model**: accepted as proposed (9.1 and section 2).
2. **Repository**: `stoomlijn`, public.
3. **Factory and workshop**: end points only for now (they pay on delivery and give village growth points).
4. **Underground mine game**: dropped.

## 11. Answered questions (20 Dec 2026, steps B1-B2)
1. **World generator**: map shape is a New game choice (Continent with ocean, islands and canyons = default; Islands; Inland); default size 2048². Seven sliders (water, mountains, hills, rivers, lakes, canyons, forests) plus presets (Continent, Archipelago, Alpine, Lowlands, Lake district, Canyonlands).
2. **Rivers**: narrow, widening downstream.
3. **Saves from an older generator**: warn and load on today's land.
4. **Forests**: a Forests slider; real forest patches plus scattered trees and bushes; pines high, broadleaf low. Trees are tile flags (count + kind), drawn inside the chunks.
5. **Shadows**: mountains and trees cast shadows (land from a low 25° sun, so ridges show).
6. **Water**: shimmer on still water, flow on rivers, foam on shores, rapids and waterfalls (colour tables in the compositor).
7. **Seasons** in the terrain: later.

## 12. Answered questions (20 Dec 2026, step B3)
1. **What a site shows in B3**: simple first buildings: villages start as hamlets (cottages on plots, lanes); each industry has its main building as a static model and its reserved track strip. Machinery and animation come in H/I.
2. **How many sites**: Villages and Industries sliders in New game (also set by the presets). Middle value on 2048²: about 40 villages and 6 of each industry; counts scale with map size, with a minimum of 4 villages and 1 of each industry; 0 means none.
3. **Village streets**: dirt lanes as scenery (no roads, nothing drives on them); they set out the plots and the room to grow.
4. **Animals**: gentle idle motion (sheep graze and wander, rabbits hop, ducks paddle); drawing only, not in the simulation.

## 13. Answered questions (20 Dec 2026, step C1)
1. **Curves**: smoothed bends: pieces meet at side midpoints; the drawn line is a smooth curve through them, so a 45-degree turn reads as a bend, not a kink.
2. **Speeds (country branch line)**: straight = the loco's own top speed; wide curve 80 km/h; tight curve 40 (two bends within one tile); switch taken to the side 40; buffer-stop approach 15.
3. **Look**: timber sleepers on grey ballast, steel rails; wear later shows as rust and weeds (the palette hook exists).
4. **Grades** (decided in C1): heights in quarter levels at side midpoints; easy = 1 level per 4 tiles, steep = 1 level per 2 tiles; halves, switches and crossings lie level.

## 14. Answered questions (20 Dec 2026, step C2)
1. **Money while there is none**: every ghost shows its price and breakdown (track, switch work, earthworks, clearing); nothing is spent until money arrives in D4.
2. **Earthworks**: real cut and fill: the land's corners under new track go to the track bed and the slopes around are eased (saved as height edits). Amber when a lot of earth moves, red when it would reach water, buildings or other track.
3. **Palette**: straight, 45° curve left/right, tight 90° left/right, and a grade switch (level, easy up, steep up, easy down, steep down) for the straights. Keys W, A, D (Shift for tight), G for the grade, Backspace removes the last piece.
4. **Demolish**: one tile's track per click (drag with the mouse for several), half the track price back; undo for builds and demolitions.

## 15. Answered questions (20 Dec 2026, step C3)
1. **Model**: a bridge or tunnel is one straight span (axis or diagonal; diagonals lie level) at a steady grade, between two points where it joins ordinary track. Its pieces lie on a second track layer of the tile, so the ground under a bridge or over a tunnel stays free for rivers, land and other track. Spans are saved as a list; the layer is rebuilt from them.
2. **Placing**: Bridge and Tunnel on the Pieces palette; the length is found automatically: a bridge runs on at the current grade until it meets land at deck height, a tunnel until it comes out of the hill. Red when there is no end within the longest span.
3. **Bridge type**: chosen automatically (trestle low and short, girder over track and water, brick viaduct high or long), with a type switch on the palette to override it; each type has its own price and limits.
4. **Clearance**: 2 levels (16 px) between track and a bridge deck over it; a tunnel needs 2 levels of land (or track) above it.

## 16. Answered questions (20 Dec 2026, stations, trains, locos and sound, asked for before C4)
1. **Zoom**: pinch zoom is free over the whole range (2x to the whole map), no snapping; buttons, keys and the wheel still step. The map picture uses the same iso projection as the world, so gliding into it shifts nothing.
2. **Junctions first version**: a switch is set by tapping it; trains take the way it is set. Reservations and routes take over in D3/E1.
3. **Trains first version** (D1 + D2 together): Station and Depot tools, buy a tank engine or 4-4-0 with coaches, physics, calls at every station passed, turning round at track ends.
4. **Build**: the Build button repeats the last pieces from the new end instead of greying out.
5. **Locos**: detailed and animated, 8 frames a driving-wheel turn × 32 headings (wheels, rods, crosshead, Walschaerts gear); the wheels turn with the distance run. Every new loco (K1) is made the same way with `models/locos/motion.js`.
6. **Zoomed out**: trains, stations and depots stay sprites down to 1/4; lines only on the map.
7. **Sound**: real recordings only, CC0 or CC-BY (CC-BY credited in Settings); loudness by distance from the middle of the screen and by zoom; Sound on/off and Volume in Settings. Chuffs keep time with the drawn wheels.

## 17. Answered questions (20 Dec 2026, step C5)
1. **Route ends**: tap a start (a gold ring, a line to branch off, or open ground), then an end; drag the ghost to add a waypoint and search again.
2. **Preferences**: all four (Cheapest by default, Direct, Tunnels, Follow ground), as buttons on the bar like Draw's Level / Follow land.
3. **Crossing other lines**: on a bridge, in a tunnel, or flat on a diamond (90 degrees).
4. **Reach**: about 400 tiles from one point to the next; further needs a waypoint or part of the line built first.
5. **How it searches** (decided in C5): first the way over the tiles (A* over tile, side, heading, last turn, with the climb the land asks for as a cost), then the heights over that way (bridges, tunnels, cut and fill), the same planner as Draw's, with a weight profile per preference. Cheaper than an A* with height in the state, and the two tools behave alike.

## 18. Answered questions (20 Dec 2026, step C6)
1. **Double track**: no Parallel option; the Pieces, Draw and Route tools already build a second line on the tile beside the first, also on slopes, in cuttings, on banks, over a bridge and through a tunnel (tested). Crossovers are templates.
2. **Templates** (the Junctions tool, key J): crossover, scissors, passing loop, double-track junction, station throat, flying junction, wye. Pick one, tap plain straight track along the grid, Turn (Q / E) points it the other way or mirrors it; a double-line layout lies on the side of the other track by itself. The ghost, price, checks and undo are the other tools' own.
3. **Terraform** (the Land tool, key L): Raise, Lower, Level (to the height where you start), Smooth; brushes 1, 3, 5 tiles or a dragged area (up to 32 by 32); raising water fills it, lowering land beside water digs it out; costs shown first. Land with track, buildings, stations, industries or village and farm plots on it keeps its height.


## 19. Answered questions (21 Dec 2026, step D1)
1. **Halt or station**: two tools on the build bar, Halt and Station. A halt is 1 track, 2–4 tiles, a shelter and a nameboard; a station is 1–2 tracks, up to 8 tiles, a small modular building, canopy and lamps. Each has its own price, length cap and look.
2. **Placing**: press on straight level track and drag along it; the ghost grows with the finger or mouse and shows the price and the catchment. A plain tap gives the default length (halt 2, station 4).
3. **Joining**: a halt or station placed next to (or within 1 tile of) an existing one joins it. Placed end to end it lengthens that track (up to the class cap). On a parallel track beside a station it becomes that station's second track, with its own platform: one name, one building. A halt stays at 1 track. More than 2 tracks waits for the upgrades (F2). "New station" on the bar (Shift with a mouse) starts a separate one instead.
4. **Names**: villages get names in the generator. A station takes the name of the village whose catchment it is in; a second one in the same village gets a direction ("Ashby North"). With no village in reach it takes the nearest village's name with a word for the place ("Fenton Road", "Coldridge Summit" on high ground). A station on an industry's track row belongs to that industry ("Ashby Colliery"). Any station can be renamed.

## 20. Answered questions (21 Dec 2026, step D2)
1. **Wagon editor**: in the depot panel the train shows as a row of cars: add, remove and move cars. Three coaches to choose from: the plain third-class coach, a brake third (a guard's compartment at one end) and a first-class coach (fewer seats, more comfort, dearer). The same editor changes a train standing in a depot (the difference in price is paid or refunded).
2. **Selling**: Sell stays as it is (anywhere, full resale price) until D3 brings orders and "Go to depot"; then selling only in a depot.
3. **Tender first**: a loco with a tender runs at most 45 km/h tender first (after reversing at a track end); tank engines run both ways at full speed. A wye or turntable (later) turns the loco round.
4. **Switch speed** (decided in D2): 40 km/h applies where a train turns off the straight at a switch or junction (the way actually taken, any node), not along the whole branch edge as in C1. Past the switch the branch has its own bend limits only.

## 21. Fast track to a playable base game (21 Dec 2026, asked after D2)
Usage is limited, so three lean steps come first (STEPS "Fast track"): each makes the game more fun to play on its own, and later steps finish what they leave out. Order: money first (a goal), then goods and the fuel loop (the resource game), then routes (real networks).
1. **Money and passengers (FT1)**: a lean D4. Villages near a station make passengers, a waiting count shows at the station, a train loads up to its seats and pays out at the next station by distance and speed ("+£24" rises from the train). Building, stations and trains cost cash (C2 prices, `stationCost`); every train costs a little each day; one loan with interest; you can't build when broke, and the game never ends.
2. **Goods and the fuel loop (FT2, split into FT2a coal, iron and factories, and FT2b fuel and upkeep)**: a lean H1 + I + J3, with simple industry stations (no crane or headframe animation yet).
   - A hopper wagon in the editor (coal or ore, a heap that grows as it loads). The colliery and the ironstone pits make coal and ore at their station; the ironworks takes both and pays; with both delivered it also makes **iron**, which goes into the company's stock.
   - **Coal fuels the trains**: every loco has a coal bunker that empties as it works (more when pulling hard, uphill). Coal delivered to a station with a depot fills that depot's **coal stage**; a train that stops there or stands in the depot refills from it (bought coal at a high price if the stage is empty). A loco with an empty bunker crawls at 10 km/h with the status "Out of coal".
   - **Iron builds trains**: a new loco needs iron from the stock (tank engine 20 t, 4-4-0 40 t) as well as money; coaches and wagons need a little. At the start the company has enough iron for the first loco or two.
   - **Upkeep**: locos age; an old loco breaks down now and then and limps to the next depot. An overhaul in a depot costs money and iron and makes it like new.
3. **Routes (FT3)**: a lean D3. Each train gets a list of stops (tap stations to add), finds its way over the track (A*), and sets the switches as it reaches them; "Go to depot"; Sell only in a depot (§20.2). No signals yet: one train per line section is the player's job (warnings when two trains' routes share track).

**Not reached in this round** (stays in the full plan): signals and blocks (E1, E2), track wear and the maintenance gang (J1, J2), seasons and night (L1), weather and sound (L2), growing villages (G), the sawmill chain (H2, H3), more locos (K1).

**More ideas for fun** (to place in later steps):
- **Requests**: a village or industry asks for something with a deadline ("Ashby wants 200 t of coal before winter"), for a bonus and growth (K2).
- **Express fares**: first-class passengers pay much more for a fast, punctual run; a slow train makes them angry (F3).
- **Winter**: snow slows trains and blocks cuttings until a plough clears them; frozen water towers (L1).
- **Named locos**: name your engines; each keeps a record (miles, years, breakdowns) (K1).
- **Coal quality**: colliery coal is cheaper but dirtier than bought coal (more smoke, a little less power) (J3).
- **Newspaper**: front-page news when a line opens, a record run, a breakdown on the main line (G2).

## 22. Answered questions (21 Dec 2026, step FT1)
1. **Starting money**: plenty for a first line between two villages (about 200 tiles apart on a default map) with two stations and a train: £100,000 cash, and a loan of up to £100,000 in £10,000 steps at 5 % a year, paid monthly.
2. **Pace**: New game has a Pace choice. Normal: a tank engine with two coaches between two villages pays for itself in about 5 minutes of play (measured in FT1: a full run of about 200 tiles earns about £8,000; a new station starts empty, so the first payback comes at the second arrival, about 8 minutes in, then the train earns its price every 4 minutes or so). Long game: fares and running costs halved, about 10 minutes.
3. **Waiting passengers**: little pixel people on the platforms (the demo's passengers, up to 4 a platform tile) and the count in the station panel. Timed boarding at the doors stays in D4.
4. **Where they get off** (first version, before routes): half at the next station, half one station later. The fare goes by the distance as the crow flies from where they got on, with a speed factor and double in first class, so riding back home pays nothing, and nobody gets off where they got on. When the track ends before another station (the train will turn round), everyone gets off.
5. **Money rules** (decided in FT1): building and buying need the cash in hand (red ghost, "Not enough money"); running costs and interest can take cash below zero, and then nothing can be built until fares bring it back; never game over. Stations and depots give half their price back when taken away; a train sells for its full price (until D3). Villages make 2.5 passengers per house a day, shared by the stations that reach them; a platform holds 15 people per tile.
6. **At the doors** (22 Dec 2026, step D4): people get off first, then on, ten a second through every coach that stands along the platform (at least one coach). A stop lasts 8 s or as long as that takes, so a full train at a short platform stands longer. The panels count it down and people walk between the doors and the platform. Fares are settled when the train stops.
   **Automatic player** (`tests/sim/autoplayer.js`): joins two villages on a generated world, buys a train, repairs its track, pays off its loan and adds lines. Measured on default 256 maps at 1×: a line of about 115 tiles with its train costs about £27,000 and earns £26,000-30,000 a year (an hour), after running costs, coal, overhauls and track repairs; the Long game half. The train alone (£7,400 with a works wagon) is paid back in about 15 minutes on such a short line. By the Costs slider a first line can be built up to 8 on the three maps tried, at 9 on two of them with a loan, at 10 on none.

## 23. Wood stations (21 Dec 2026, step FT1b)
- Unlock after 200 passengers carried (`data/stations.json` wood.unlock). One wood station per sawmill or wood workshop, over its whole track row (a drag may run it on, up to 10 tiles).
- A travelling gantry spans the track and the yard; it moves along to each timber wagon (no draw-forward). Same gantry loads at the sawmill and unloads at the workshop. Bundles of 10 t, timber wagon 20 t.
- Pay when a bundle lands at the workshop: `cargo.json` wood.pay × t × crow-flies tiles × speed factor × pace. Longer distances earn more.
- Growth while served: +0.25× a served month up to 3×, then plateau; −0.1× a month when not served. Yard caps; a full workshop yard stops unloading; a train waits at most `wait` steps.
- New game slider "Wood workshops" (0..10; each preset has it equal to its Industries value; older saves without it use theirs, so their maps stay the same).
- Settled with the user: 200 passengers, the same gantry for unloading, "grows while served".

## 24. Map preview, and what to ask before FT2a (21 Dec 2026)
1. **New game map preview** (done): the user chose the exact map, redrawn about 0.5 s after a change (a 2048 map took about 2.6 s to generate in Node here), flat and from above, a colour per kind of place with a legend and counts, tap to enlarge. Start reuses the previewed map. The game's map view shows the same marks and legend. A new kind of place needs a colour in `PLACES` (`render/places.js`) and a name in `T.preview.places`.
2. **Questions for FT2a** (answered, see §25; the user had said "afterwards we'll add the iron and coal and factories"):
   - Do coal and iron unlock too, and after what (tonnes of wood, money, passengers)?
   - How detailed is the loading? §21.2 planned simple stations without animation, but for wood the user called the animation "very important" and "very detailed". Same level for the headframe, tipple, chutes and unloading pit, or simple first?
   - Do the mines and factory grow and level off like the sawmill (up to 3× while served)?
   - Own New game sliders for mines and factories, as for the workshops?
   - Is the split into FT2a and FT2b fine, with fuel and upkeep after the factories?

## 25. Coal, iron, fuel and upkeep (21 Dec 2026, steps FT2a and FT2b)
- Settled with the user: unlock after a set amount of wood brought to workshops; animation as detailed as the wood crane; growth like the sawmill (to 3× while served, back when neglected); a New game slider each for coal mines, iron mines and factories; fuel, iron and breakdowns in the same go.
- **Unlock:** 200 t of logs delivered (`data/stations.json` bulk.unlock). One "Coal & iron" station class for all three places, over the industry's track row.
- **Mines:** a tub of 5 t × level comes up every 75 steps (`prog`) into a bunker of 200 t × level; a full bunker stops the winding. A chute carriage on a gallery travels to each hopper wagon (20 t of coal or ore), lowers its spout and pours 0.2 t a step. A train longer than the station draws forward (§44).
- **Factory:** hoppers empty over a pit, one after another, into a yard of each kind (120 t × level); a heat takes 5 t coal + 10 t ore × level and gives 2.5 t of iron to the company. Freight is paid as it lands (`cargo.json` coal, ore), like wood.
- **Coal as fuel:** engines burn by work done. They fill from a depot's coal stage (hoppers of coal standing in the depot fill it, 60 t), else buy there when under half; at a colliery from the bunker; at a Station they buy when under a third (not at a halt). Empty = a crawl at 10 km/h, never stuck.
- **Iron:** the company starts with 80 t; engines take 20 or 40 t, wagons and coaches 2 t; selling gives it back; 10 t lots can be bought dear (£300 a t).
- **Wear:** grows with distance; past half worn an engine breaks down now and then (20 s of repairs, then 25 km/h for a while or until a depot). An overhaul in a depot costs a quarter of its price and iron, by itself at 60 % wear unless switched off. A worn engine sells for less. Numbers in `data/upkeep.json`.
- **Drawing** only reads the simulation (`render/bulk.js`): positions shared with the static buildings in `models/bulk/layout.js`.

## 26. Four resources, the market, routes and worn track (21 Dec 2026, asked after FT2)
Settled with the user. This replaces §25's iron ore, smelting, depot coal stages and iron lots.
1. **Resources:** money, wood, iron and coal, nothing else. Wood comes from a sawmill to a wood workshop, iron and coal from their mines to a factory (which takes either, each by itself). A delivery gives the goods to the company's stores (`sim/stores.js`, 1 t for 1 t) **and** pays freight. Building takes wood and iron besides money, trains and overhauls iron, engines coal (from the stores, in a depot or at any station but a halt).
2. **Market:** a button under the legend in the map view. Buying pushes a price up (3 % per 10 t), selling pushes it down, and it goes 5 % of the way back each day; selling pays 55 % of the buying price. When the store has no coal, engines buy theirs at the market price unless that is switched off there.
3. **New game sliders** Income and Costs: 0..10, 5 is normal, each 2.5 steps doubles or halves (×0.25 to ×4). Income: fares, freight and goods delivered. Costs: money and goods for building, trains, overhauls, coal burnt, running costs. The Long game halves income (goods too) on top. Saved with the game (v12).
4. **Balance** (measured on flat lines at 1×, held by `tests/sim/stores.test.js`; numbers in `data/stores.json`): the start stores hold a first line of 200 tiles with two stations and a train, not a second. One tank engine with four wagons brings about 12 t of iron or 9 t of wood a minute over 100 tiles: 100 tiles of track (80 t wood, 60 t iron) take about 9 minutes, a tank engine (40 t) under 4; the Long game doubles that. A goods wagon and a coach earn about the same once the goods are counted at market price; one coal train feeds about fifteen engines.
5. **Routes** (FT3): a train's Route is a list of stops, added by tapping stations in the world or on the map view; it repeats. It finds the shortest way (A* over the track graph, `sim/rail/wayfind.js`), sets the switches as it comes to them, passes stations not on the list, and turns round at a line's end or in the station it stands at. Per stop: load and unload what fits (automatic), wait until full, only unload, or neither. "Go to depot" sends it to the nearest free depot, where it stays; trains are sold only there, and a worn engine goes there by itself and carries on. Blocked for 15 s by a train that isn't moving on, it looks for another way, else goes on to its next stop. No way: it waits, "No way to …". Without stops a train runs as before (end to end, calling everywhere, switches set by hand). The panel warns when rounds share track.
6. **Track wear and the repair train** (J1, J2; numbers in `data/track.json`): every train wears each piece it runs over by its weight (6 000 t wear it out; half as fast in the Long game). From 50 / 70 / 85 % worn, trains may do 45 / 30 / 15 km/h there; worn track never closes. Rails rust and weeds grow in three stages. A repair train is any train with a **works wagon**: its Repair track panel shows the wear in colours, and dragging over track selects it (a tap adds or takes off one piece). It sets out at once, stops with the work under it, takes 2 s a piece and iron by wear (0.4 t a tile when worn out, times the Costs slider), then goes on with its route or home to a depot. Without iron it stands and waits. The line is taken meanwhile: passing loops and, later, signals keep the rest running. Measured: one train on a 60-tile line reaches the first slow-down in about 45 minutes at 1×, four trains in 10-15.

### 26.5.7 Routes: via points, platforms, long trains (22 Dec 2026, step D3)
- **Via point**: between two stops, a piece of track the train must go over without stopping; "Via point" in the Route panel, then tap the track. If that track is lifted the train leaves it out and the panel shows it red.
- **Drive through** (non-stop): a fifth mode for a stop; the way leads through that station without a call. Stations not on the list are passed anyway. At least one real stop stays.
- **Platform**: a stop at a station with two tracks can name Platform 1 or 2, or any. The train waits for its own; when it stays blocked for 15 s it takes another, once.
- **Long trains**: the front stops at the platform's end. When the wagons are longer than the platform (the engine doesn't count) it stands longer, in proportion, up to 3 times. The Route panel and the wagon editor name the stations that are too short.

## 27. Junctions and signals (21 Dec 2026, steps E1 and E2)
1. **Claims** (E1, `sim/rail/claims.js`): a train only runs over track it has claimed, as far ahead as it needs to stop plus 3 tiles. A piece can't be claimed while another train stands on or has claimed it, or a piece it crosses or splits from. Switches and crossings are claimed all the way across, or the train waits before them. A standing train claims nothing ahead. Claims set the switches; a claimed switch can't be set by hand. Held by `collide1-3.test.js`: 2-10 trains on random layouts for an hour each, no two ever touch.
2. **Blocks** (E1, `sim/track/signals.js`): signals stand between two pieces of plain track, for one direction, and cut the track into blocks for both. A block signal is passed only when no other train is in the block behind it. From behind a signal is not seen: the train goes by sight.
3. **Choosing the track:** coming to a switch a routed train plans again, steering clear of track where another comes the other way, so two trains use both sides of a passing loop.
4. **Path signals** (E2): a train passes one only when it can claim its whole way to the next signal, or to its stop; else it claims nothing and waits. Trains whose ways don't touch go through one junction together, and a train is planned to a free platform. A **one-way** signal is a path signal that nothing passes from behind; routes go round it.
5. **The Signals tool** (E2, `ui/signaltool.js`, `sim/build/signalplan.js`): tap for one signal (its direction, the other, both, none), drag for a row every 4-24 tiles, or Whole line from switch to switch with Turn round. A row puts path signals before switches and crossings and at the end of platforms by itself. Prices: block £150, path and one-way £250, half back; Undo. The tool colours the blocks; red with white dashes is a block with a train.
6. **Looks:** semaphores on the left of the way they are for; one arm = block, two arms = path, two arms and a round plate = one-way; level = stop, up = go. Tapping one says why it is red.
- **E3: one step split in two.** a: speed with many trains (the "Done when" of the step); b: stuck trains, warnings and the train list.
- **E3a: the benchmark with trains runs on level land**, with a network of 512×512 tiles in the 2048² map, because a random network can't be laid over hills. The other benchmark still flies over real land.
- **E3a: "Too much to simulate" shows only when the game keeps falling behind** (half a second in total), not after one slow step.
- **E3b: the layout warning counts trains** instead of only looking for missing path signals (§5.2), because tests showed path signals don't prevent it: a line with one loop runs with 2 trains and locks with 3, with one-way signals on the loop it runs with 3 and locks with 4.
- **E3b: the game doesn't solve a lock by itself.** It names the trains, shows the spot and says which train can still reach a depot. Turning one round never helped in the tests.
- **E3b: messages after one minute** (a circle) and **three minutes** (held up by a train that stands still); lost trains at once. Each trouble is told once; the red number on the Trains button stays.
- **E3b: trains without a route aren't counted in the warning**, since they run to the end of the line and back by sight.
- **F1: a dragged end is a plan first**: the price stands in the panel, Build does it. A finger slips easily, and it costs money.
- **F1: past the end of a line the drag lays track too**, with earthworks, at the platform's height (§2.3 "can be made level"). Track that already slopes isn't rebuilt: the drag stops there and says so.
- **F1: shortening gives back half**, like demolishing, and leaves the track. The end stops at a standing train; the other end can still move.
- **F1: the building keeps its place** and nothing else can be built there (it used to shrink or jump aside). Its ground is levelled to the platform, and that is part of the station's price, so prices don't change; where levelling would take too much it stands on the land as before.
- **F1: wood, coal and iron stations keep the length of their yard**, because the crane and the chute need the whole row.

## 29. Build tools: the rest (22 Dec 2026, step D5)
### 29.1 Route tool, via points, undo (D5a)
- **Route**: "Cross lines" on the bar (on: over other lines, flat or on a bridge; off: round them). Drag the ghost to add a waypoint, drag a waypoint to move it, tap it to remove it. A tap on a station leads the line to the nearest end of its platform. Stations and depots are never in the way of a found line.
- **Via points** can be tapped on any track: ground, bridges, tunnels, in the world and on the map view.
- **Undo** covers stations and depots: placed, lengthened, second track, halt made a station, demolished. Money and goods come back exactly; a demolished station returns with its name and the trains get their stops back unless their route was changed since. The people waiting there are gone.

### 29.2 Draw and junction layouts (D5b)
- **Draw**: the ghost and its price follow the finger or mouse while it draws (a stroke that takes long to plan waits until the finger rests). A stroke that crosses itself crosses its own track level on a diamond, in one go; it never runs along itself or makes a switch with itself.
- **Junction layouts** also go on diagonal lines, on both sides and both ways. The mouse shows the layout on the track under it before the click; a tap right beside a line snaps to it. The status line says when a double-line layout also lays the second track.
- The junction's two branches now end side by side along the grid (a station can follow). The flying junction is 13 by 17 tiles and cheaper, on a diagonal 5 by 22.
- The debug lines (Settings, or F3) show how long Route searches took: last, average, longest.

## 28. Decided in the loop, to confirm
Choices made without asking while the player's loop runs. Each can still be changed.
- **E1: signals exist in the simulation but can't be placed yet.** Placing, looks and the other kinds are E2, so E1 could be tested by itself.
- **E1: without signals trains keep running by sight**, as before, not one train per whole network. Old saves and simple lines keep working; signals make lines with loops flow better (24 calls an hour per train against 11-27 in the test).
- **E1: nose to nose on one line** the younger train goes back after 15 s, the older after 45 s. Without this both kept turning at the same moment.
- **E1: at a red signal** a train waits as long as it takes and never turns round; every 15 s a train with a route looks for a free way round.
- **E2: platform signals come with a drag or Whole line, not with every new station.** Measured: with path signals at every platform and nowhere else, trains on random layouts moved 45 % of the time instead of 70 %, because each departing train then holds the whole line to the next signal.
- **E2: a path signal stays red until a train asks**, as the real ones do; only block signals show clear on an empty line.
- **E2: distant signals left out** (looks only, "if wanted" in §5.2). Say so if you want them.
- **E2: signals cost money only**, no iron, so they stay cheap to use around repair trains.
- **E2: no signals on bridges or in tunnels**: one can stand right before or after.
- **E2: at a joint the side you tap picks the direction**: signals stand on the left of their track.
- **D3: "non-stop" is a mode of a stop ("Drive through")**, because trains already pass every station that is not on their list.
- **D3: a platform is a wish, not a must**: a train that can't get its own for 15 s takes another, so one stopped train doesn't lock a station.
- **D3: only the wagons are measured against the platform**, not the engine. The standard engine with two coaches is 5.6 tiles and a normal station 4, so counting the engine would slow almost every train.
- **D4: fares are paid when the train stops**, not one by one at the doors, so a sum stays one "+£" over the train and a save half way can't lose money.
- **D4: ten people a second per coach.** Slower would make every normal stop longer: the standard train has only one of its two coaches along a normal 4-tile platform, and a full exchange there now takes 13 s instead of 8.
- **D4: Costs 10** made any first line unaffordable; solved in G3 (below).
- **G3: the prices stay as they were.** Measured with the automatic player: a company grows steadily and never runs away (PLAN §40), and a flat line of only 30 tiles earns itself back in about half a year.
- **G3: with Costs above normal the bank lends more and the stores start fuller**, in step with the prices (×4 at Costs 10). A first line is then possible at Costs 10, but it stays very hard. Lower costs change neither.
- **G3: difficulty is a name for the two sliders**: Relaxed (Income 6, Costs 4), Normal (5, 5), Hard (4, 6); anything else is Custom. The sliders already did the work, so no third factor.
- **G3: a trip's pay is split in half between the station where it began and the one where it ended**, so a station at the far end doesn't look worthless.
- **G3: the company value counts what you would get back** (track and stations at half price, trains by age, stores at the market's buying price), not what you paid.
- **G3: Route avoids joining a line just before its end when that leads away from it**, on a stub too short for a train. That is what stranded the train of seed d1.
- **H1: woods aren't used up.** A sawmill counts the trees within 12 tiles and makes more or fewer logs by them; the trees stay standing unless you build there. Visible felling and regrowth would keep redrawing the land around every sawmill and fill the saves.
- **H1: without any trees a sawmill still makes a quarter**, brought by cart, so a line never dies because of track laid through the woods.
- **H1: stock drops only after 30 days without a train**, by 3 % of the room a day, down to what the industry began with. A single train on a 340-tile line needs about 20 days for a round trip, so slow lines aren't punished.
- **H1: coal and iron share one hopper wagon**; what is in it shows which it is. A second wagon with the same job would only make the wagon editor longer.
- **H2: the crane keeps going to each wagon; the train does not draw forward per wagon.** That is what FT1b settled, and the runway serves four wagons without the train moving. Drawing forward for longer trains comes in I1, for all yard stations at once.
- **H2: the mill saws a trunk in a third of a day, whatever its level.** It shows that the mill works; the tonnes still come from §41. A trunk begun is finished, then the saw stops if the yard is full.
- **H3: "faster when stocked" is for the eye only.** With a yard at least half full the pit saws two trunks where it sawed one, but it uses up the same tonnes a day (§23), so a full yard doesn't suddenly raise what one line can deliver.
- **H3: growth points stay as G2a set them** (0.2 a tonne, nearest village within 120 tiles); the station panel now says that goods help a village grow.
- **D5a: one step split in two.** a: the Route tool, via points and undo for stations; b: Draw and the junction layouts.
- **D5a: "Cross lines" is on by default**, as you answered before; off means neither flat nor on a bridge.
- **D5a: undo gives a placed station's full price back**, like track; Demolish still gives half. A depot that trains belong to can't be undone.
- **D5a: Demolish still takes a whole station at once.** Undo brings it back now, with its name and the trains' stops, so taking away one platform is not a separate tool.
- **D5a: a route to a station joins at the nearest end of its platform** and never runs through a station or depot.
- **D5b: a stroke crosses itself level, never on a bridge.** A bridge over your own line needs ramps a hand-drawn loop rarely has room for; draw two strokes for that.
- **D5b: a double-line layout on a single line still lays its second track**, because the layout needs it; the status line now says so.
- **D5b: diagonal double lines lie as close as the grid's diagonals allow** (0.7 tile), as they already did when two parallel lines turn.
- **D5b: Route search times on a phone aren't measured.** Only a real phone can tell, so the debug lines show them.
- **F2a: a junction station unlocks after 1,000 passengers carried.** §2.2 asks for a Store upgrade and a Town; neither exists yet, and the wood station already unlocks by passengers. To be replaced when villages have levels.
- **F2a: junction prices** £500 a tile per track, £6,000 building, 40 t wood and 25 t iron; an upgrade costs the difference with the class it replaces.
- **F2a: a new track shares an island when the outer track has its platform on that side, else it gets its own side platform.** So every track always has a platform, and one or two tracks is the only choice to make.
- **F2a: a footbridge comes by itself, free, at every station with more than one platform**; no subway, since nothing of it would be seen. It is only drawn: passengers don't need it to reach a train.
- **F2a: F2 is split.** Joining the new tracks to the line by itself, the terminus and the grand station are F2b.
- **F2b: "Connect automatically" is on by default**, as most players want tracks that work at once; one tap turns it off.
- **F2b: the ladder is made for the station, not taken from the station throat template**, because that needs a double line and gives exactly four tracks.
- **F2b: no signal before the switches on single track.** §2.4 asks for one at the entrance, but a train waiting there shuts in the trains at the platforms. Without it a train sets off only when a platform is free. Where two or more tracks run on, it does come.
- **F2b: the switches start past the longest train that calls there**, at least one tile from the platform. If there is no room for that, the panel says so.
- **F2b: a train too long for its platform asks for its whole way before it leaves**, as it stands past its signal already.
- **F2c: the concourse is a button, not automatic.** A station at the end of a line is often one that will grow on; the concourse closes that end, so the player decides. Taking it away gives half its price back.
- **F2c: the building stands across the tracks** behind the concourse at junction and grand stations 3 tiles wide or more; smaller ones keep it beside the platform.
- **F2c: a grand station unlocks after 6,000 passengers and costs £25,000 plus £700 a tile of platform track.** §2.2 also asks for a City; villages don't grow yet, so that waits for the growth step, as with the junction station.
- **F2c: a grand station has a subway instead of a footbridge**, as the roof is in the way (§2.4 allows both).
- **F2c: the roof is always see-through glass**, not cut away when close: trains stay in view at every zoom.
- **F2c: one nameboard a platform**, two on long ones; a name too long for the platform is shortened by whole words.
- **F3: ratings start at 50 % and wait for the first train.** At 50 % as many passengers come as before, so a normal single line (measured: 55-60 %) earns about the same as it did.
- **F3: the effect is ±50 % on passengers and ±25 % on what a sawmill or mine makes.** Industries already grow when served, so there it is smaller.
- **F3: "age" counts in favour**: a station is better known the longer it is served (full after 2 years, 5 % of the rating). Counting it against a station would need a renovation button.
- **F3: a rating moves at most 2 points a day**, so one late train does no harm.
- **F3: a small station's building follows its village** in three looks (hamlet, village, town and city); junction and grand stations keep their own. Villages don't grow until G2, so today all are hamlets.
- **F3: people who walk through a station are only drawn**; they don't count as passengers.
- **G1: villages don't grow yet.** The four levels exist and are tested; what makes a village grow is G2. So in play today only taking houses down is new.
- **G1: a house costs £1,500 per home** (a cottage £1,500, a terrace £3,000, a city block £6,000; × the Costs slider): much more than the track on its tile (£100), so going round is usually cheaper. Undo pays it back.
- **G1: displeasure = 3 rating points off** every rated station that serves the village, per building taken down. A village without stations doesn't mind yet; in G2 it can slow its growth.
- **G1: a church and a town hall can't be taken down.** They are the middle of the place and stay as it grows.
- **G1: only the Track tool and Junctions offer it.** Draw and Route keep going round houses, so a long line never flattens half a village unseen. Stations, depots and Land work still need free land.
- **G1: houses stand level on sloping plots, on a foundation**, instead of flattening the land, so growth never moves ground under or beside track.
- **G1: growth clears the undo list**, because an undo could otherwise put land or track back under a new house.
- **G1: a town's and a city's lanes become cobbled streets.** Only looks.
- **G2a: G2 is split.** Growth, news and balance first (G2a); passengers with a destination and changes at shared stations are a new way of keeping passengers, so a step of their own (G2b).
- **G2a: levels take 250, 800 and 5,000 points; one passenger on or off is one point, times the station's rating factor.** With one simple train both villages are a Town at the end of the first year and a City after five to six years.
- **G2a: bigger places travel less per home** (1, 0.8, 0.6 and 0.5 times). Homes grow up to about 50 times; this keeps a city at 150-350 passengers a day, so more trains pay, without flooding one line.
- **G2a: a village never shrinks.** Taking a house down costs 5 % of the next level's points; not serving it only stops its growth.
- **G2a: goods brought to a wood workshop or factory give 0.2 point a tonne** to the nearest village within 120 tiles.
- **G2a: news is a message with a list under the date** in the top bar, not a panel of its own.
- **G2a: the junction and grand station still unlock by passengers**, not by a Town or City (§2.2): that belongs with the store upgrades in K2.
- **G2b: people only turn up for villages they can get to.** The station panel names the places no train goes to, but nobody waits in vain for them, so platforms don't fill up with people you can't help and income stays the same.
- **G2b: how many people travel doesn't depend on how many places they can reach**, only where they go does (big places more, far ones less). More lines pay by longer trips and changes.
- **G2b: everyone pays for each ride when getting off**, so each train earns its own part. A change counts as 40 tiles of detour: a direct train is preferred if it isn't much further.
- **G2b: a train without a route takes everybody, as before**; so do stations where no route leads to another village.
- **G2b: a train the player has stopped doesn't count**: nobody waits for it.
- **I1: a train draws forward only when it is longer than the station**, and then for as many wagons as fit at once, not wagon by wagon as §3 had it: the machinery travels already (H2), and one move is quicker.
- **I1: no track beyond the station, no drawing forward.** The train serves the wagons in reach and goes on, as before; the panels say that track beyond is needed. Held up by a red signal or another train it waits 15 seconds (as anywhere before turning back), then leaves with what it has, also with "Until full": waiting longer could lock a line.
- **I1: it draws forward at 20 km/h at most**, the way it will leave by, claiming its track and obeying signals like any move.
- **I1: longer goods trains now earn more, prices unchanged.** Eight wagons used to earn less than four; see §44 for the numbers. The market and the works' size keep a long train from running away with it.
- **I2: the hillside is part of the mine's picture, not of the land.** The rock cutting around the adit stands on the mine's own tiles. Raising the land itself would change the maps of saves already made.
- **I2: iron mines keep their places.** They already look for rising ground behind them; on flat maps the rock bank makes the hill.
- **I3: "works best with both" is money, not iron.** §3 wants a reason to serve both mines; §26 says a delivery gives 1 t for 1 t. So the factory pays 20 % more freight for a kind while the other lies in its yard, and the stores get what was brought.
- **I3: coal and iron freight up, to about what wood pays** (coal £0.70 → 0.85, iron 0.80 → 0.95; wood stays 0.90). It is a small step: the same automatic player ends £17,000 to £47,000 richer after six (long game: eight) years. The two lines remain a big investment that pays off late. Iron still pays more than coal.
- **I3: the two lines share one factory track, a signal at each end.** That is what the automatic player builds: without signals the trains meet head-on in the station and are stuck. The game doesn't place them for the player; the message about stuck trains does its work (§31).
- **J3 split into a and b.** J3a: water, water towers, coal stages, the repair train that ran dry. J3b: the engine shed, breakdowns, the rescue.
- **J3a: trains stop at a water tower or coal stage by themselves** when their tank is under half, or their bunker under 40 %. A via point on that track in the Route makes a train call each round (when under 90 %). That follows your earlier answer "automatic, can be changed", and needs no new kind of stop.
- **J3a: water is free, and every station but a halt has it**, like coal. So existing lines with a station keep running; towers matter on lines of halts and long, hilly ones.
- **J3a: out of water is a crawl at 10 km/h**, the same as out of coal: a train is never stuck for good.
- **J3a: the coal stage beside the track takes from the company's stores** (§26 replaced the depots' own heaps) and buys when they are empty, if buying coal by itself is on.
- **J3a: towers and stages are choices in the Depot tool**, not two more buttons: the bar is already full on a phone.
- **J3a: a train sent to a depot doesn't mend track on the way**, also when you send it there yourself.

**J3b and the depot store (22 Dec 2026, §48):**
- *Track repairs stay by hand at first:* the player picks the track and the train, as it was. The automatic way is a late upgrade, the track office, for the whole company: it unlocks after 300 pieces mended by hand (the automatic player gets there in year 4) and costs £20,000, 30 t of wood and 40 t of iron.
- *Its conditions:* how worn (trains slowed to 45, 30 or 15 km/h), how many such pieces together (1, 5, 10, 20), iron to keep (0, 20, 50, 100 t), on or off, and per train whether it may be sent. These are what decides whether a repair is worth blocking the line for.
- *Engines' own service and overhaul stay automatic* (the button is now "Auto service"): the request was about the track.
- *The depot opens on a small panel with a Store button;* the store has Trains and Upgrades. The engine shed is per depot, the track office for all.
- *Two kinds of breakdown:* the first since a depot the train's own crew mends, as before; the next one is a failure that needs the rescue. So a serviced or visited engine is never rescued, a neglected one is.
- *The rescue comes by itself* on a pump trolley, not by a rescue train: a second train could lock with the failed one on single track. It costs 10 % of the engine's price, or what cash there is: never stuck for good.

**Interface overhaul (22 Dec 2026, §49):**
- *Before K1:* K1 adds engines and previews to the store, so the store's new look comes first and nothing is made twice.
- *Three steps:* the parts and the bars, the store, then everything else.

**The interface's look (22 Dec 2026, U1, §50):**
- *Navy enamel on dark walnut, brass for what is chosen, green for "go ahead":* navy enamel is what station signs were made of, and it stands apart from the green world; brass and walnut are already in the coaches and engines.
- *A pixel font from outside, kept in the repo:* Jersey 10 (SIL Open Font License, 13 kB). A home-made alphabet with lower case would have been worse to read. It is a file, not a dependency.
- *One interface pixel is 2 px on every screen,* about twice a world pixel at 1x on a phone. Smaller, and the icons can't be read; bigger, and the build bar doesn't fit a phone.
- *Coloured icons instead of white lines:* they show the thing itself (a crane, a hopper, a signal), as the world does.
- *Messages stand above the build bar,* no longer on top of it.

**The store as a shop (22 Dec 2026, U2, §51):**
- *A shop front with paper catalogue cards:* it sets what is for sale apart from the dark panels, and the sprites stand out on it.
- *The pictures are the world's own sprites, broadside:* what you buy is what drives off, and new engines get a picture by themselves.
- *Too dear switches the button off and says what is short:* the player sees it before clicking. Wagons that are too dear can still be put on the train, to plan ahead.
- *On a phone the shop takes the whole height* and lies over the build bar while it is open: there is no other way to show the train and the wagons. On a bigger screen it stops above the build bar, so tools stay in reach.
- *The track office shows as a silhouette with a progress bar* until 300 pieces are mended.

U3a, menus, Money and Market:
- *A painted landscape behind the start screen* instead of a flat colour, and a train under the name board: the first thing you see should look like the game. The top bar is hidden there, because it does nothing yet.
- *Delete asks inside the menu*, with Delete in red and Keep it beside it: the browser's own dialog doesn't fit the look.
- *Start stays in view at the foot of New game,* and the settings are in groups (Company, Landscape, Villages and industries): the list is long, most players change little.
- *Graph lines go in steps of art pixels* and bars are square: the values and the readout stay exact.
- *The Market gets the shop's awning, but keeps dark boards:* it is a list of figures, paper cards are for things to pick.
- *Phase U has four steps now:* U3 was split into a (menus, Money, Market) and b (trains, stations, tools, marks in the world).

- U3b: the store and the wagon editor keep the full height of a phone, over the build bar; every other panel stops above it. Reason: the till with the price and Buy has to stay in view, and you don't build while shopping.
- U3b: "Sell this train?" is asked at the bottom of the train's panel, with "Keep it" beside it. Reason: the same as deleting a save, and no browser window over the game.
- U3b: marks in the world are drawn on a grid of 2 screen pixels with a dark edge, at every zoom. Reason: they match the interface and stay readable on grass, snow and rock; following the zoom would make them blocky close up.
- U3b: the handles of a station are a little bigger (32 px across). Reason: easier for a finger, and the two-way arrow needs the room.

- **K1 split into a and b.** K1a: the 0-6-0 and the 2-8-0, plans. K1b: the express, bigger wagons, turning previews. Reason: two animated engines and the unlocking are one job, wagons touch the loading machinery.
- K1a: an engine is unlocked by buying its plans once for the whole company (0-6-0 £5,000, 2-8-0 £15,000); the tank engine and the 4-4-0 stay free of plans. Reason: §1 says "unlocked by buying them", and trains in older saves must stay buildable.
- K1a: the plans need only money, no milestone. Reason: milestones are step K2, which can add one.
- K1a: colours: 0-6-0 dark blue with cream lines, 2-8-0 black with red wheels. Reason: four engines you can tell apart when zoomed out, and the black and red leads to the DB 01.

- K1b: the express is called "01 express", after the DB class 01 (black, red wheels, smoke deflectors): £26,000, plans £30,000. Reason: §1 names it; it is the last engine, so the dearest.
- K1b: the long wagons need no plans. Reason: their price, their weight and the length of platforms already keep them for later, and the engines that can pull them are locked.
- K1b: still at most 8 wagons a train. Reason: eight long ones already are 21 tiles, longer than the longest station (16).
- K1b: a big hopper is filled and emptied 2.5 times as fast as a small one. Reason: at the old pace a train of eight stood still half its time and brought in less than small ones.
- K1b: the engine cards lost their figures; those stand beside the turntable, for the engine you chose. Reason: five cards with figures were a long scroll on a phone.

- K2: split into K2a (upgrades, milestones) and K2b (guided start). Reason: too much for one step.
- K2a: junction plans open once any village you serve is a Town, grand plans once one is a City; after that any station can be upgraded, also one in the country. Reason: §2.2 asks for the village itself, but a junction where lines meet often has no village.
- K2a: the plans cost £8,000 and £25,000, faster machinery £15,000, steel bridges £12,000 with 40 t iron. Reason: about one good train or line each.
- K2a: path signals are not an upgrade. Reason: the signal tool and new station tracks already place them, and older games use them.
- K2a: rewards are small (£1,000 to £12,000, or 40 to 60 t of goods). Reason: with double the money one test game ended half as rich again.
- K2a: an older game counts what it has reached without the reward, and keeps the right to junction (1,000 passengers) and grand stations (6,000).
- K2b: the guided start is a switch in New game, on until you finished or skipped it once; then off, and you can switch it on again. Reason: skippable, and never in the way of someone who knows the game.
- K2b: the game picks the two villages and marks where the line begins and ends, after trying that very line itself. Reason: villages stand about 200 tiles apart, so a first line of your own choice can turn out too dear or leave no room for a station.
- K2b: it ends when the first passengers get on, not when they arrive. Reason: arriving can take a quarter of an hour at 1x.
- K2b: no step for a train's route. Reason: without one it stops at every station, which is right for a first line.
- K2b: on a small map with no easy pair of villages it only tells what to do, without rings. Reason: better than a proposal you can't pay for.
- L1a: one day and night lasts a month (5 minutes at 1x, 75 seconds at 4x), and the clock at the top shows that hour. Reason: following the calendar day of 30 seconds, it would be dark for 7 seconds every half minute, and every 7 seconds at 4x: flicker. A game starts at eight in the morning.
- L1a: a night is dark blue at about a third of the brightness, never black. Reason: you must be able to build in it.
- L1a: Settings has a switch "Day and night" (on). Reason: some players will want steady daylight.
- L1a: the map view and a planned line stay as bright as by day. Reason: they are there to be read.
- L1a: homes put their lights out one by one between ten and one, some wake at five; works, the inn, stations and trains stay lit. Reason: a town that goes to sleep looks alive.
- L1a: shadows keep one direction all day. Reason: turning them would mean drawing all the land again every few seconds.
- V1: the km/h shown stay as they were; only the ground covered is 4 times as much. Reason: the default you were offered, and 60 km/h is right for a small tank engine.
- V1: a fare is 0.16 a tile instead of 0.6, freight pays 11 to 24 % less, and half of the coal and iron brought goes into your stores instead of all. Reason: a train carries nearly 4 times as many people a year, so it would have earned three times as much; now it earns what it did.
- V1: coal, water and wear go by running time, not by distance. Reason: otherwise trains would fill up and break down 4 times as often.
- V1: trains stand half as long at a platform (4 s) and people get in twice as fast. Reason: standing would have become most of the trip.
- V1: the green line of claimed track shows only with the train's panel open, no longer while just following it. Reason: you asked for a clear view when following.
- V1b: a narrow phone has two speed buttons instead of four: pause or play, and one that steps through 1×, 2× and 4×. Reason: four took a second row; every speed is still at most two taps away.
- V1b: the date and the time stand above each other, and from a million on a narrow phone shows £98.76M; the Money panel has the whole amount. Reason: room for one row.
- V1b: the Trains button stands in the top bar, with its name only on a wide screen. Reason: it hung in the world and pushed every panel down.
- V1b: on a phone on its side a train's panel shows its buttons first and leaves out its picture. Reason: only 240 pixels are free there, and the train itself is on the map.
- V2: a stored game starts from what is on the device, and the notice "A new version is available" comes once the new one is stored whole; Reload brings it. Reason: it starts at once, also on a bad connection, and never runs half a version.
- V2: the app runs full screen, on a phone without the status bar. Reason: the plan says full screen, and the map gains the room.
- V2: "Install as an app" stands in the menu only while the browser offers it; Chrome's own menu always works. Reason: other browsers can't be asked.
- V3: the turning loop is in the Junctions tool, not a tool of its own; there a tap on a gold ring takes it at once. Reason: the build bar is full on a phone on its side, and it is still two taps.
- V3: a loop comes with two one-way signals (£500). Reason: a second train can wait in it, so two trains on a single line don't lock each other in.
- V3: a train with a route makes a detour of up to some 60 tiles for a loop. Reason: you build a loop to see trains use it, and tender first they are slow.
- V3: a train too long for a loop backs out again; the tool warns of it. Reason: otherwise it would run through its own tail.
- V4: a driven train also keeps to speed limits by itself, besides signals, trains and track ends (§62.7). Reason: there are no derailments, so going too fast would have no meaning.
- V4: steam lets the brake off and the brake shuts the steam. Reason: one thumb is enough on a phone.
- V4: a stop counts when any car, the engine too, stands at the platform. Reason: stopping to the metre by touch is no fun.
- V4: at a station that is not on the train's route people only get off. Reason: nobody waits there for this train; a train without a route takes everyone.
- V4: one train at a time is driven; taking another hands the first back. Reason: there is one cab and one view.
- V5: 4 pixels a world unit, with one closer zoom step (4x) in which they fit. Reason: wheels, windows and rods become clear; 8 looks like a small photo, not pixel art, and costs six times as much. It is four times the pixels of the fine 01, as asked.
- V5: the style "rich": shadows a thing casts on itself, darker corners, a soft outline, no dither. Reason: buildings looked flat, and that is what gives them depth (docs/style/styles.png).
- V5: fine sprites are made on the device, not downloaded. Reason: as files, all engines and wagons in 64 headings would be tens of MB.
- V6: split in two: V6a the closest zoom with everything that moves drawn live, V6b the 01's own details. Reason: the step said it may, and each half works by itself.
- V6: 4x is the closest zoom, with four pixels a unit. Reason: settled in the style study (§68).
- V6: 128 headings, not 32. Reason: the ends of an engine then move two pixels at most from one to the next.
- V6: smoke is now clouds of square pixels from 2x on. Reason: at 4x the old blur did not fit the engine.
- V6b: the store shows the 2x picture with turning wheels, not the 4x one. Reason: turning needs a new heading every tenth of a second, which the worker can't make in time and which would fill its cache.
- V6b: the 2x sprites are now baked from the new recipe. Reason: they look better, are the same engine, and the download shrinks by half a megabyte.
- V6b: the cab carries a driver and a fireman, both in blue. Reason: at this size other colours were lost against the cab.
- V7: split in two: V7a the Terrier and the Stirling Single, V7b the S 3/6 and Mallard. Reason: the step said it may, and each engine needs its own study and rounds of looking.
- V7a: the Terrier costs £2,400, needs no plans and is weaker and slower (50 km/h) than the tank engine. Reason: a first engine for a thin purse; at 60 km/h it beat the tank engine on every short line.
- V7a: the Single costs £13,000, its plans £8,000; 120 km/h but only 70 kN. Reason: between the 4-4-0 and the 01 in speed, and one driving axle slips on hills, as the real one did.
- V7a: the Terrier is Boxhill, the Single carries only a large 1 on its cab, not "No 1". Reason: the small "No" could not be read from an angle.
- V7a: Boxhill's roof is light grey. Reason: Stroudley's roofs were white when new, but white glared in the picture.
- V7b: the S 3/6 costs £21,000 and its plans £20,000 (120 km/h, 150 kN, 1,350 kW); Mallard £32,000 and £45,000 (160 km/h, 160 kN, 2,150 kW). Reason: the S 3/6 stands between the Single and the 01; Mallard is the last and dearest engine, and on a long line with a full train it earns the most.
- V7b: engines have a new figure, thrift: the S 3/6 burns 0.85 and Mallard 0.7 of the coal and water for the same work. Reason: compound cylinders and a smooth shape did save coal, and the game has no air drag to show it otherwise.
- V7b: the S 3/6 is green 3673 with green wheels, as it runs today; Mallard is 4468 in garter blue with its side skirts, as in York. Reason: these are the ones people know.
- V7b: the number plate and the name plate are larger than the real ones. Reason: at their true size they cannot be read.
- V8a: V8 is split: engines first, wagons in V8b. Reason: twelve kinds of wagon need the same three rounds of looking.
- V8a: the pictures for 2x and the store are made on the device; the finer atlas (2.8 MB) is gone. Reason: a file would have grown to 6 MB or more with all stock; making one picture takes about a hundredth of a second. For the first moment an engine at 2x shows its coarser picture.
- V8a: the four engines now follow real ones: a Great Western 2-4-2 tank (G W R, 36), a Midland compound in crimson lake (1000), a Caledonian 812 class in blue (828), a Prussian G 8.2 (56 20). Reason: they stand beside five real engines and should have as much character. Names, prices and figures in the game stay.
- V8a: the tank engine and the 0-6-0 keep their cylinders and valve gear outside; the real ones had them between the frames. Reason: you asked to see the pistons and rods move. The 4-4-0 has outside cylinders and hidden valves, as the real one.
- V8a: the tank engine's cylinders now drive its rear coupled axle. Reason: its crosshead ran into the cylinder before.
- V8a: at 1x the paints are a step brighter than close by. Reason: the small pictures are shaded more heavily and turned almost black.
- V8b: the coaches follow the Great Western's four-wheelers and bogie coaches: chocolate and cream, red window frames, THIRD, FIRST and GUARD in gold-lined panels. Reason: they keep the colours they had and go with the G W R tank engine.
- V8b: the hopper is a boarded wooden one in red-brown, the big one of grey steel, both lettered G W R; the timber wagons are bolster wagons. Reason: old and new are told apart at a glance.
- V8b: first class differs by fewer, wider windows with green curtains, and its name. Reason: a lined waist alone could not be seen.
- V8b: the short wagons' wheels are drawn a little smaller. Reason: they were too large beside the coach bodies. Nothing changes in how they run.
- V8b: the crew's trolley carries a red flag. Reason: it needed a mark that shows from far off, and gangs did carry one.
- V9a: V9 is split in three: houses, town and farm; stations and depots (V9b); industries (V9c). Reason: about forty looks needed the rounds of looking, and the way of drawing had to be built first.
- V9a: every building has three dresses (other walls, roof, paint, shop), chosen by its tile, so that two neighbours are never the same. Reason: streets repeated; nothing has to be saved. Houses in existing games change their look.
- V9a: shops carry their trade (GROCER, DRAPER, TOOLS …), inns a name, bare end walls a painted advertisement, all in English. Reason: the villages and the engines are English too.
- V9a: at 2x and 4x the old, coarser look shows for a moment until a whole chunk's sprites are ready. Reason: a street that changes house by house looks restless.
- V9b: a grand station's tower stands at the outer end of its hall, with a gable wall only on the hall's side. Reason: it is where the tower already stood, and its face stays clear.
- V9b: names are on boards on the platforms, in English capitals, in at most two lines; the floating names stay. Reason: a real station has them, and the floating ones are needed further out.
- V9b: the faces of station clocks shine at night. Reason: they were lit from behind, and the tower is a landmark after dark.
- V9b: water towers and coal stages move to V9c. Reason: there was no room, and they go with the machinery there.
- V9c: split; the five works' buildings now, all that moves and the water towers and coal stages in V9d. Reason: there are some thirty moving parts, and each needs its own rounds of looking.
- V9c: the works carry names on boards (COLLIERY, SAW MILL, JOINERS, IRONWORKS; COAL and IRON on the bunkers). Reason: real ones did, and it tells them apart from afar.
- V9c: the ironworks got a blowing engine's house on the empty ground beside the furnace. Reason: a furnace needs one, and the gap looked unfinished.
- V9d: the water tower is a square iron tank on stone with brick corners, no longer a wooden tub. Reason: that is what British and Irish lines had; the tub was American.
- V9d: the wood crane is maroon with a yellow grab, a green cab and STOOMLIJN on its girder; the coal chute the same maroon. Reason: they are the company's own machines and should look like a family.
- V9d: the sawyers at the pit are now part of the machine and always the same two. Reason: their arms can follow the saw.
- V9d: at the closest zoom machines get sharp in the order you need them, so a moving part may skip steps for a second or two. Reason: better than showing the coarse one longer.
- V10: farms work with a traction engine that pulls its tools over the field, not with a plough on a cable between two engines as was usual in 1870. Reason: you asked for tractors that work the land in rows.
- V10: the combine is an American one of the 1880s, a little early for the game's first years. Reason: you asked for combines, and this was the first that drove itself.
- V10: every farm has machines from the start and grows both corn and grass, changing places each year. Reason: so there is always something to see on a farm.
- V10: on farms with room for only one stand the engine and the combine take turns there; the other is taken to be in the barn. The change is made at night.
- Trees: a step of their own (V12a) between the lighting and V12, with about ten kinds of tree and the undergrowth. Reason: you asked for it on 23 Dec 2026, and it is too much for V12 to carry as well.
- V10: the download grew by 0.56 MB, for machines at 1x in 32 headings. Reason: they turn in every direction.
- V11: "Improved lighting" looks north, as it were: the sun rises on the right, stands in front at noon and sets on the left. Reason: so both sides of buildings get their turn, and shadows are seen all day. The usual light keeps its sun on the left.
- V11: it needs a graphics card with WebGL 2; without one the usual light stays, with a message. Reason: in software it is some twenty times too slow.
- V11: clouds throw thin moving shadows by day, and there is mist in valleys in the morning. Reason: they make the land look less flat; easy to take out if you don't like them.
- V11: on a slow device it does with fewer steps by itself. Reason: smooth goes first.
- V12a: what kind a tree is follows from the land around it, also in games already running; its place and number stay. Reason: old maps get the new woods, and the sawmill notices nothing.
- V12a: bushes, reeds, hedges, stumps and orchards are only for the look: they are not timber, cost nothing to clear and give way to track. Reason: the number of trees feeds the sawmill and must not change.
- V12a: apple trees show apples or blossom, and chestnuts their candles, all year until the seasons come (L1b). Reason: they are known by it.
- V12a: crowns don't move in the wind. Reason: a wood would have to be drawn anew each frame at 2x and 4x; moved to L2.
- 23 Dec 2026, the player's report: faults in building rails (phase R) come before the jump in size (V12b) and the rest of V12. Reason: they stop you from playing.
- (No longer so since §129.) R1: a station on a slanting straight counts as rightly refused; R3 lights up the tiles where one can go and gives the true reason. Reason: slanting platforms would need new models for every class.
- R1: known faults are tests that must fail, and the counts may only go down. Reason: the check stays green, and it tells when a fault is gone or a new one comes.
- R2: switches and crossings may lie on a slope; the step said they stay level. Reason: real railways do it, and on a hill every branch would otherwise need a level shelf in a line that is there. The heights still have to agree: at a switch the far ends lie at most half a level apart.
- R2: a slanting piece or a turn climbs a quarter level at most, a straight along the grid two. Reason: a slanting piece is 0.7 tile long, so this is already steeper than an easy slope on a straight.
- R2: "Land" (follow the land) is the slope a new line starts with. Reason: it is what one expects of a railway laid by hand; Level is one tap away.
- R2: the four slopes are always in view; a second tap on Up or Down makes it steep. Reason: six slope buttons don't fit a phone, and the menu they were in was hard to find.
- R2: a line that comes slanting onto another at right angles goes on over it by itself. Reason: half-way the crossing isn't whole and would be red.
- R2: beside other track the land may sink up to two levels below its bed, which gets a bank; not beside a station. Reason: otherwise no sloping line can run beside another.
- R2: the guided start no longer pulls the view to its line once you have moved the view yourself; "Show" on its card does. Reason: it looks for the line in the background and came in the way.
- R2: the junction with a fly-over and the turning loop still need level track, and say so. Reason: their own ramps need the full slope.
- R2: the test of a first line's income looks at four worlds instead of two, and the growth and goals tests at another world. Reason: "Land" and the new slopes move the lines a little, and one world says little: over eight worlds and three years the average is the same as before (0.69 against 0.68 hours of play before a first line has earned itself back).
- R3a: step R3 is split: a is water, bridges and banks (with Draw and Route), b is stations and yards. Reason: together too much for one round, and water was by far the most frequent fault.
- R3a: straight on at water lays a bridge by itself; its price and type show before anything is built. Reason: the step asks for it, and Back takes it away in one tap.
- R3a: water wider than the longest bridge gets up to three spans with piers between them; wider than that is refused with the reason. Reason: most lakes can be crossed so, and a bridge without end would cost more than a line round.
- R3a: a slope you chose is kept over water unless it ends deep in the land or costs far more; then the bridge takes another and says so. Reason: your choice counts, but not into a hillside.
- R3a: where earth can't lie (water, buildings, other track) a stone retaining wall stands, up to 8, 4 and 2 levels high. Beside water only a line above the water. Reason: a cutting below a lake would flood.
- R3a: Draw and Route take a village house down for its price, as Pieces does, but go round where they can; churches and the like stay. Reason: one set of rules for all tools.
- R3a: a stroke that ends in water stops at the bank; a level stroke that can't stay level follows the land and says so. Reason: something that can be built is better than a red line.
- R3b: a station may stand on any straight track along the grid: a sloping line is laid level for it, too short a straight made longer. The price is in the station's price and named in the status line. Reason: the step asks for it; one Build and one Undo for the whole.
- R3b: moving a piece of track up or down costs half of laying it, plus the earthworks, and takes no iron. Its signals and wear stay. Reason: the rails are there already.
- R3b: switches, bridges, other stations and trains keep their height; where the line can't be back at its own height before them, the tool says so. Reason: moving a junction would move every line at it.
- R3b: a tap on a stretch that is level already still gives the short station that fits there; a drag gets its whole length, also over a slope. Reason: a tap should cost nothing extra where it needn't.
- R3b: a loose end of a line close by a curve moves along when the straight is made longer. Reason: with so little track there is nothing to come back to.
- (No longer so since §129.) R3b: tracks that slant still take no station; the sentence says why. Reason: platforms lie along the grid.
- R3b: beside a yard the track keeps to the yard's height whatever slope is chosen, and says so. Reason: next to its buildings the land can't move.
- R4: the lines also show rails behind a hill or a bridge's girder, not only behind trees and buildings. Reason: the wish is to see where the rails run; one rule for all that hides them.
- R4: not with the Land tool, and not over a train or a crane in front. Reason: Land is no rail tool; what moves should stay whole.
- V12b: at 1x the wheels of tenders and wagons get a light glint on two opposite ends of the rim, in four steps. Reason: made smaller from the detailed wheels, a coach's four pictures were the same to the pixel; with the glint 6 or more pixels change each step and it reads as turning.
- V12b: buildings, trees and station parts may be up to 1.75 units off at 1x against 4x, trains 1.25. Reason: the dark line round them is one pixel, which is a whole unit at 1x; without it they would fade into the land. At half and quarter size the pixel itself is larger than the unit.
- V12b: sprites made ahead fill at most 60 % of their memory, and only while the view rests or follows a train. Reason: what you look at now goes first.
- V12c: of three samples for the land (as it was; flat shades with few marks; soft shades with a texture for each ground) the third. Reason: flat shades left large plain stains that looked unfinished beside the trees, and it is the only one in which hills read as hills and rock as rock.
- V12c: light bends over the corners of the land and is 1.3 times as strong as the real slope gives; a height of one level throws no shadow, more fades in. Reason: with one shade a triangle and hard shadows, gentle hills were a chequerboard. It is only how the land looks: heights, slopes and what can be built are the same.
- V12c: borders between grounds wander up to a third of a tile, so a tile's edge may show grass where the map says rock or water. Water never comes onto a tile that slopes; lanes, yards, streets and fields keep their tile. Reason: rivers and shores had teeth of a tile; what you build on is still told by the building tools.
- V12c: flowers grow in groups in open grass at 2x and 4x only. Reason: at 1x they would be lone pixels, which docs/style.md forbids.
- V12d: passengers keep their number, clothes and height, but now look about: nearly half of them at the track, now and then one turns round. Reason: at 4x a platform where all look the same way looks like a shop window.
- V12d: a signal's lamp also shows its colour at the back and side of the post, and the back of its arm is red too. Real ones show a small white light and a white arm there. Reason: from half of all sides you couldn't have told stop from go.
- V12d: rabbits look for another side of the village if there is a field, farm, water, yard or street where they would sit, and stay away if there is none. Reason: they sat in standing corn.
- V12d: the "+£" is 3 screen pixels a dot at 1x and 2x and 4 at 4x, where it was 5 and 10. Reason: it is a message, not part of the world.
- V12d: people and animals at 1x stay their pixel art; only 2x and 4x have the new figures, of the same size and colours. Reason: with ten pixels a hand-drawn figure reads better than a small copy.
- V12e: on a bridge the ballast lies between kerbs and no longer hangs over the edge, at every zoom. Reason: it hid the deck, the parapets and the foot of the trusses.
- V12e: an embankment is rough grass, darker and drier than the meadow, instead of bare olive earth; its end is round. A line that ends high up gets an end wall or a rounded bank. Reason: that is how old banks look, and the end stood open.
- V12e: the mouth of a tunnel shows the track running on into the dark (it showed grass). Reason: the hill lay in front of the black.
- V12e: at 2x the track is now the finer track too. Reason: it was the coarsest thing left at that zoom and costs about 1 ms a frame.
- V12e: a farm's dirt track stays light in a hill's shadow; left for M2. Reason: marking all shaded land for it would make the edge of every shadow in the game harder.
- L1b: split in two: the year's colours now, snow and ice in L1c. Reason: snow is a ground, roofs, trees and water at once; the colours stand by themselves.
- L1b: month 0 of a company's year is now called March (it was January), so spring is March to May; the year's number changes in January. Reason: "1 Jan, spring" was wrong. Nothing in the rules moved: a game's first year is still twelve months from its start, and the Money panel's years are those.
- L1b: winter grass is dull green, not brown. Reason: that is what it is in England, and a brown map is dreary to build on for a quarter of the game.
- L1b: some trees keep dead or evergreen leaves (bramble, reed, bracken, conifers), and a wood turns over a few weeks, not in a day. Reason: it looks like a wood.
- L1b: grass comes back over moved earth from the edges in, March to November, in a season or two; not under track or on stone-faced slopes. It costs nothing and says nothing.
- L1b: the map view and gardens stay in summer colours until L1c.
- The player, 24 Dec 2026: a clear Reverse button when driving, and passing red signals by hand to solve jams. Done as V13 (§92).
- V13: "Pass this signal" passes one signal and gives the first notch of steam by itself. Reason: one tap in a jam is enough, and at 15 km/h it is safe.
- V13: on sight ends at the next signal that lets the train by, or as soon as no other train is in the block. Reason: without the second, a train on a line with no further signal would crawl for ever.
- V13: a one-way signal may be passed from behind in the same way. Reason: some jams have no other way out.
- V13: Reverse on the move brakes fully; a second tap, or steam, calls it off. Direction is shown as "Going forwards" or "Going backwards" on the button.
- V13: "Drive it out" takes the train that can reach a depot, or else the first of the jam; not offered for a failed engine, which cannot move.
- L1c: snow lies from December to February: patches at first, everything white in January, thawing in February; lakes freeze from the middle of December. The same every year. Reason: L2 brings weather; this is the calendar's part.
- L1c: track, platforms and moving things stay clear; lanes, streets and yards are half trodden bare. Reason: rails must stay readable, and trains and feet keep them clear.
- L1c: rivers and the sea stay open, lakes and village ponds freeze (the animals on them stay as they are). Snow and ice only look different: they change no speed, cost or load. Reason: no rules asked for, and saves stay the same.
- L1c: coal, ore, chimneys and glass carry no snow. Reason: they are warm or always being moved, and a white heap no longer reads as coal.
- L1c: steam engines go on ploughing in January where the farm's plan says so, through the snow. Reason: the farm's year (§79) stays as it is.
- L2 is split: L2a the weather and what it does to the picture, L2b animals, village life and all sound. Reason: together too much for one step, and each can be looked at or listened to by itself.
- L2a: weather only changes the picture (and in L2b the sound): no effect on trains, farms or money. Reason: seasons were asked for as looks, and the balance stays as it is.
- L2a: weather follows from the map's seed and the clock, so saves don't change and the same map always has the same weather. A spell takes a third of a month (100 seconds at 1x), and a game begins with a fair month. Reason: a new player first sees the land clearly.
- L2a: it always snows around the moments the land turns whiter in December, never after the thaw; fog only by night and in the morning. Reason: what falls then fits what lies.
- L2a: a switch "Weather" in Settings, on from the start. Reason: some want a clear view while building, and it saves a slow phone work.
- L2a: no lightning. Reason: flashes can harm people who are sensitive to them; thunder may come as a sound.
- L2a: trees stir in the wind at 2x and 4x only. Reason: at 1x and further out they are part of the land's images.
- L2b is split again: L2b animals and village life, L2c all sound. Reason: each needs its own rounds of looking or listening.
- L2b: animals, birds, villagers and smoke are only drawn: they follow from the map and the clock, cost nothing, earn nothing and are not in a save. Reason: they are there to be looked at, and a train never has to wait for one.
- L2b: a pasture has cows (a little under half of them) or sheep; cows stay in while snow lies, hens go in by night, deer leave ground a railway crosses. Reason: as on real farms, and no animal stands on the rails.
- L2b: ducks stay on a frozen pond and walk on the ice. Reason: of the two ways in the step this is the one to look at.
- L2b: deer only where they can be seen: open grass before a wood, away from villages.
- L2c: all sounds besides the trains' are made by the game with arithmetic; no recordings were added. Reason: the loop says never to copy files into the game, which is newer than the answer in §16 (7) "real recordings only". The two disagree, so this one is for the player to decide: a recording can take the place of any sound by its name.
- L2c: music is on from the start at half volume, one piano, a piece of one or two minutes and then a rest of one or two. Reason: it should not tire, and it has its own slider.
- L2c: four volumes: all, trains, surroundings (with the weather), music. Reason: these are what one wants louder or softer apart.
- (M1) Find and Messages are tabs beside the list of trains, not buttons of their own: a phone's screen has no room for more buttons.
- (M1) Of the messages only the news is saved: the others are about the moment ("not enough money") and would be out of date in the next session.
- (M1) Track lightly worn is now nearly white instead of green, and worn out is dark red: green and yellow look the same to the most common colour-blind eyes.
- (M1) Escape closes an open panel first, and opens the menu only when none is open.
- (M2a) A chunk worker makes the map's buildings ahead only when no land was asked for in 1.2 seconds. Reason: made at once, they took time from the land in the first flight.
- (M2a) No detail was lowered for speed: every speed-up gives the same picture. Reason: 60 frames a second hold without it.
- (M2a) A farm's track finds out for itself where a hill's shadow falls, with a dithered edge. Reason: marking all shaded land for it would have hardened every shadow in the game (V12e).
- M2b: world generator 4: shallow lake basins are dug one level deeper and hold water. A world begun before keeps its land, also when saved again. Reason: a third of the planned lakes were missing and rivers began at nothing; nobody's railway may end up under water.
- M2b: a platform with any train on it counts as taken for the choice of platform, and a moving train that plans anew keeps the way it has claimed. Reason: two trains stood nose to nose for years in a long test game.
- M2b: a tunnel mouth gets earth over it and wing walls by itself, at no price. Reason: it is only how it looks; nothing may be built on or refused because of it.
- M2b: a real save of every version is kept with the tests (188 KB, not part of the download). Reason: made by the game as it then was, not by hand.
- N1: turning on the spot costs a train with a route the same as before; what is new is that arriving backwards has a price, worked out over all the rounds to come. Reason: with a cheap turn trains left a loop at one end unused.
- N1: a train without a route takes a loop beside the line rather than run on to the end of the line or the depot there, but not when a station lies further on. This turns round the wish of V3 that such trains pass a loop by.
- N1: a train without a route goes to a depot by itself when an overhaul is due. Reason: with loops at both ends it would never come to one again.
- N1: a drawn line that ends on itself becomes a loop, at one height. Reason: before, its end stopped beside its own track without a word.
- N1: the guided start takes two villages with room for a loop at both ends if it finds them, else the best it has with one loop or none.
- N1: loops cost time: on short lines one train alone earns up to about a quarter less with two loops than when it turns on the spot. Left so: the player wants the engine in front, and loops let two trains share the line.
- N2: a tap in the Route tool means track up to 3 tiles away, at the start and at the end; a new button "Join track" (on) turns that off for a line that has to end beside another. Reason: joining is nearly always meant, but not always.
- N2: beside track an open end within 3 tiles goes before the line itself; a tap exactly on a piece of track means that piece.
- N2: when nothing can join, the line ends beside the track, and the status line says so in red with the reason; it can still be built.
- N2: a tap on the world: first small things as drawn (switch, signal, train, water tower), then the pictures of depots and stations, then the nearest within 44 px across (a mouse: 28). A train inside a depot doesn't take the depot's taps.
- N3: the sliders for single sounds run from off to 150 %, 100 % as made. Reason: with "softer only" a player who wants more birds would have to turn everything else down.
- N3: "As it was" sets back the four volumes as well as all sliders, not the switch Sound itself.
- N3: letting go of a slider plays the sample too, at the new loudness; at 0 a sample is silent as well.
- N3: talking is 30 % at 1x. Dogs, hammers and church bells of villages still sound further out: the wish was about people talking.
- N3: crickets go with the birds, barking dogs with the farm animals, mines and pouring coal with the cranes. Reason: few sliders, each with a name one understands.
- N3: traction engines and combines on the fields are heard now. Their sound was made in L2c but never played.
- N4: 14 pieces: 8 in the public domain (CC0, OpenGameArt) and 6 by Kevin MacLeod (CC BY 4.0). Calm lute, harp, flute and small medieval bands; lively battle and epic pieces left out. Chosen by the makers' descriptions, nobody has listened yet.
- N4: the music starts with the first tap, on the start screen too, in the order of the list, and goes on where it was last time. Reason: "start with music" is what a player expects of a game; Pause is remembered.
- N4: a piece is fetched when it is played (1.4 to 3.8 MB). Only with "Keep the music for playing offline" are all ticked ones fetched and kept.
- N4: the button is in the menu, not in the top bar itself: that is full on a phone. While the game is paused the music is softer, on its own page at full.
- N4: the player's own files are in, kept on the device, not in saves.
- O1: yellow means "free, waiting for a train". Factorio uses yellow for "reserved"; ours answers the question a player has here: is something wrong?
- O2: the lesson uses one-way signals, not block signals, because with those a loop can't fill up from one side (§31).
- O2: the lesson comes with the second train only, once, not in every new game.

- P1: only trains without a route changed; those with one already chose the free track. Reason: the player's fault could not be made with a route.
- P1: a train leaves the set track only when another comes towards it there (or, without a signal in front, stands in the way), and only for a track that comes out at the same line or calls at the same station. Reason: the switches the player set stay the rule, and nobody runs into a siding.
- P1: at a red signal behind another train it waits. Reason: otherwise it would run onto the other line of a double track.

- P2: only the depths of what stands outside are looked at, on the side of the sun, as far as a ray goes. Reason: a larger picture all round would cost a phone half as much again at 1x and three times as much at 4x.
- P2: lamps and mirrored things outside the picture still don't reach into it. Reason: the player saw shadows; those two are small at the edge.
- P3: the finer picture is kept down to 0.62 of its size, not further. Reason: the pixels to draw grow with the square, 2.6 times at 0.62; at half the size it would be four times, too much for a phone.
- P3: where a picture takes over 24 ms time after time, the coarser one takes over sooner. Reason: smooth goes before sharp.
- P3: the whole picture fades (a quarter of a second), not each thing by itself. Reason: land, trains and houses change together, and one copy costs almost nothing.
- P3: while the view zooms, a picture is scaled and shown again for at least 50 ms before the next is made. Reason: the movement stays smooth; smoke and wheels go slower for that moment, which one doesn't see.
- P4: what stands in for missing land is a rough image of the same place, not the picture from before or a plain colour. Reason: coast, woods and fields are where they belong at once, and it only gets sharper.
- P4: land passed through while zooming out isn't drawn any more at the finer size, the next size is asked for instead. Reason: by the time it is ready one has gone past it, and it kept the workers from what is needed.
- P5: the shadows of clouds are soft now instead of dotted. Reason: dots can't be scaled to every zoom without stripes, and a cloud's edge is soft.
- P5: `bay` stays for the land and the sprites. Reason: there it only roughens a little, and changing it would redraw everything.
- Q1: a train sets back on the open line (runs past a loop, stops, goes back into it), but only on its way from a station, once a leg. Reason: a loop before a station can't be used otherwise; more often would hinder other trains.
- Q1: a tile with the engine at the back counts as five, for a tank engine as two. Reason: on short lines (some 100 tiles) the loops are then used too, as the player asked. It costs calls: 2.0 instead of 2.6 in 1000 steps on such a line with one train. With several trains on one line there were 8 % more calls in all.
- Q1: a way with the engine in front may be at most 2.5 times as long as the plain way, plus 130 tiles. Reason: not half the map round for it.
- Q1: at a loop at one end a train turns on the spot when it comes with its engine at the back. Reason: round the loop it would leave backwards as well.
- Q1: without a route a train follows the switches and doesn't set back. Reason: it has nowhere to go to; the player works the switches.
- Q1: the hint comes once a game, not once a train, and not during the guided start or the signals lesson. Reason: with twenty trains it would be a nuisance; the panel of each train says it always.
- Q1: How to play still names the turning loop. Reason: who opens it asks for an explanation.
- Q2: all stations look the same on the map, also those for wood, coal and iron (they were brown and grey bands). Reason: two more marks in the legend, and they stand beside their works anyway.
- Q2: trains are light blue arrows the way they go, instead of dark strokes. Reason: a stroke of three pixels can't be seen on a line; black and brown vanish on its edge.
- Q2: a station's plate steps aside for the mark of its village or works. Reason: on a phone they lie on top of each other otherwise.
- Q2: a tap on a depot's plate goes to that place, as before. Reason: only stations were asked for, and they lie close together.
- Q3: a works within 40 tiles of a village has that village's name, if no other of its kind has it; else it is named after the land around it (lake, coast, river, hill, wood), else after the side of the village. Reason: names then say where a place is, and each stays short.
- Q3: the words are Colliery, Ironstone Pits, Sawmill, Wood Yard and Ironworks. Reason: stations at the works already had these.
- Q3: a new station at a works takes the name of the works; those already there keep theirs. Reason: one place, one name; and nothing the player knows changes.
- Q3: the names also show at the 1/4 zoom, and fade where the stations' own signs begin. Reason: the map view has one size, so what has no room there needs a place to appear.
- Q3: stations aren't named on the map. Reason: they were not asked for, and mostly have the name of the village or works beside them.
- Q3: a tap on a name goes to that place. Reason: the name lies beside the mark, and a tap would else lead to the land under it.
- Q4: a one-way signal can't be turned while a train has claimed its way past it; the panel says which train. Reason: no train may pass a one-way signal from behind, and that train may not be able to stop. Every other signal can always be turned.
- Q4: a turned signal stands on the other side of the same joint, and Undo takes the turn back. Reason: so it is the same spot, and a slip of the finger costs nothing.
- Q4: while a signal's panel is open, its arrow shows over it. Reason: without it the turn is hard to see on a phone.
- Q4: the text on what a kind of signal does moved from the panel into the i button. Reason: the panel stays small; who knows it needn't read it again.
- Q5: an opened card takes the whole width of the shelf, with its text under it on the same paper; more than one can be open. Reason: half a phone is too narrow to read in, and two cards can so be compared.
- Q5: a card's price stands at its left, the i button at its right; "Plans" stands above the price of an engine whose plans aren't bought. Reason: both fit then in a card half a phone wide.
- Q5: the i button says how many tonnes an engine pulls up the steepest slope, not its tractive effort. Reason: that is what a player wants to know; the bars above the shelf show the rest.
- Q5: a line of history only for the five engines after real ones. Reason: the other four are of no particular make.
- Q6: wood, iron and coal are one button, wide enough for a finger; the good nearest to the tap opens, and tabs in its panel lead to the other two. Reason: three buttons of 44 px don't fit in one row on a phone.
- Q6: on a phone each amount stands under its picture. Reason: beside it there is no room next to the cash.
- Q6: an amount turns red below 10 t, one lot on the market. Reason: that is less than most things to build take.
- Q6: "came in" counts what was bought and "went out" what was sold. Reason: so the two graphs agree with each other.
- Q6: the date stands at the foot of the first page of the Money panel; "News and messages" is in the menu, and stays a tab beside the list of trains. Reason: the menu is where the player looks for what isn't in the bar.

## 30. Many trains (22 Dec 2026, step E3)
- **The simulation** looks things up instead of searching: the points of the track, each piece's place on its edge, where the trains are (noted once per step) and who is in a block. Results are exactly the same as before.
- **Drawing** skips what is off the screen before working out its parts.
- **Chunks at 1/2 and 1/4** are shaded only where the small picture keeps the pixel (the same picture, about twice as fast); every chunk also brings the next smaller size, so zooming out finds the middle of the view ready; chunks the view moves towards come first.
- **When it is too much** a frame stops stepping after 8 ms; the game slows down and says so.

## 31. Stuck trains and the train list (22 Dec 2026, step E3b)
- **Stuck** (`sim/rail/stuck.js`): trains that wait on each other in a circle, a train without a way to its next stop, a train that stands still and holds up others. A message says so (a tap goes there); the trains get a red "!" in the world and on the map, with dashed arrows from each to the one it waits for.
- **"Can lock each other in"** (`sim/rail/lockrisk.js`): two places where trains can pass (a loop, the platforms at the end of a line) with single track between them can lock once there are as many trains as the two have tracks together. A loop with one-way signals can't fill up in one direction, so its tracks count extra. Shown in the list, in the Route panel and once as a message.
- **The list of trains**: trouble and warnings on top, then every train with its state, speed, profit this year and running costs; sorted by number, profit or trouble; a button beside each goes to it. On a phone the list closes when it shows a place.

## 32. Longer and shorter stations (22 Dec 2026, step F1)
- **Handles**: while a station's panel is open, a gold double arrow stands at each end. Drag it along the track (mouse or finger): green tiles come, red tiles go, a red outline marks what stops it. The panel shows the new length, the price (or what comes back), the reason and the trains that would be too long, with Build and Cancel.
- **What stops an end**: the class's length (halt 4, station 8), at least 2 tiles, a switch, crossing, bridge or tunnel, a slope, another station or depot, a building, water, the island platform's tile, earthworks that can't be done, a train on tiles that would go.
- **Every lane** grows together, with the island; a lane that lacks track gets it.
- **Undo** takes the platforms and the track laid for them back in one go, unless a train is on that track or has run over it.
- **The building** (`stationsite.js`) is chosen when the station is built or changed: centred, smaller or on the other side if tiles are taken.

## 33. More tracks and bigger classes (22 Dec 2026, step F2a)
- **Add track** in the station panel: one or two tracks, on either side (away from the building to begin with), over the whole length. Green tiles are track, light tiles an island platform, brown the building's new place; every tile in the way is red, with the first reason in the panel. Track that already lies there is used, the rest is laid level with its earthworks in the price.
- **Upgrade**: halt → station → junction station (up to 4 tracks and 12 tiles, serves villages 5 tiles away).
- **Platforms**: tracks two tiles apart share the island between them; the outer tracks else have theirs outside. Three tracks side by side don't join: the middle one would have no platform.
- **Footbridge** (`footbridge.js`): joins all platforms near one end; stairs down beside the building when the track there has its platform on the far side (the building leaves room for them if it can).
- **Undo** takes a change back in one go: track, platforms, building and its ground.

## 34. Connected station tracks (22 Dec 2026, step F2b)
- **Connect automatically** (in Add track, on by default): at each end where a line runs on, every new track slants over into the nearest track of that line, each a bit further out than the one before, so they never cross. An end where nothing runs on (a terminus) stays as it is.
- **Connect tracks** in the station panel does the same for tracks laid without it, or before there was a line.
- **Signals**: a path signal where each track leaves the station; where two or more tracks run on, also one before the first switch for trains that come. When a ladder grows, that one moves out with it.
- **What it needs**: straight, level line past the platforms, and free land for the slanting tracks. An end that can't be joined is named with its reason; the other end is still built.
- **Undo** takes tracks, switches, signals and platforms back in one go.

## 35. Terminus and grand station (22 Dec 2026, step F2c)
- **Terminus** in the station panel, where no track goes on at one end: a paved concourse one tile deep across the ends of the tracks. People walk round by it, so there is no footbridge. It costs £300-600 a tile by class. That end can't move and no track goes on there until **Remove concourse**.
- It says what stops it: track that goes on past the platforms, something in the way, ground that can't be levelled. New tracks make it wider.
- **Grand station**: up to 8 tracks and 16 tiles, serves villages 7 tiles away. A tall hall with arched windows, a clock tower at its end, arches of iron and glass over every platform and the concourse, columns on the islands, a subway.
- **Nameboards** carry the station's name in the pixel font; zoomed out they are blank. (Replaced in §59 by signs over the stations.)
- **Height**: a station a few quarter levels above its ground has its building and concourse level with the platform, on brickwork.

## 36. Ratings and life at the station (22 Dec 2026, step F3)
- **Rating** (0-100 %, in the station panel; tap it for the parts): how often trains call (30 % of it; full marks up to 6 days apart, none from 30), how long people wait (20; 5 to 30 days), average speed as the crow flies (15; 45 to 10 km/h), how full the platforms or a yard are (15), the class (15), how long it has been served (5). Numbers in `data/ratings.json`.
- Works stations have one too, without the waiting; it changes what a sawmill or mine makes, not what a workshop or factory takes.
- The panel names what costs most ("People wait long: 12 days") and shows whether it is rising or falling.
- **People** walk from the building over the footbridge, down the subway or round by the concourse to a place on a platform, stand a while and walk back; the more passengers a day, the more of them (at most 36). The waiting crowd stands over the whole width of an island platform, clear of the stairs.
- **Building**: a small station in a hamlet is of buff brick, in a village of red brick with a clock, in a town two floors high.

## 37. Village levels (22 Dec 2026, step G1)
- **Levels** (`data/villages.json`): hamlet, village, town, city. Always the same square of 14 by 14 tiles and the same lanes; a higher level builds on more of the plots and replaces what stood there: a hamlet about 12 %, a village 40 %, a town 75 %, a city all of them.
- **Buildings**: cottages; houses with gardens and an inn; terraces, shops with awnings and a church; city blocks of three and four storeys and a town hall with a clock. Bigger ones stand in the middle, a terrace has one look all along its street.
- **Homes** are what passengers are counted by (a cottage 1, a terrace 2, a city block 4). In the test worlds a crossroads village went 6, 20, 53, 108 homes; one with a full grid of lanes reached about 290 as a city.
- **What stays free**: track, water, stations with one tile round them.
- **Taking houses down**: plan track through them with the Track tool; the plan turns amber, says how many houses go and what they cost. The village then likes its stations less.
- **Saves** (v23) keep the buildings of every village that differs from the generated one.

## 38. Growth and news (22 Dec 2026, step G2a)
- **Growth points** (`data/villages.json`): every passenger who gets on or off at a village's station is a point, more with a good rating, fewer with a bad one; a station that serves two villages shares them. Goods brought to a works help the nearest village.
- **Growing**: once a day a village with enough points (250, 800, 5,000) goes up one level: its buildings are replaced (§37) and its station building follows. More homes bring more passengers.
- **Village panel**: tap a village: its level, homes, how far it is on the way to the next level, what makes it grow, and its stations.
- **News**: the first train to serve a village and every level reached; a tap on the message shows the place. The last 30 are under the date in the top bar.
- **Map view**: a village's dot gets bigger as it grows.
- **Setback**: houses taken down for track cost points; undo gives them back.
- **Saves** (v24) keep points and news.

## 39. Where passengers go (22 Dec 2026, step G2b)
- **Destination**: every passenger wants to go to a village: one that trains with a route can bring them to, big ones more often and far ones less. They wait for a train that is good for it.
- **Which train**: one that goes there, or to a station where they can change. On a route there and back (A, B, C, B) people at B wait for the train in their direction.
- **Changing**: they get off at a station both trains call at, wait on the platform and take the next one. They pay for each ride; as a passenger carried they count once.
- **When routes change**: people on the way look again at the next stop; if no train goes on, their trip ends there. People waiting for a train that no longer goes there take any train.
- **Panels**: a station and a train show "Going to" with numbers per village, where people change, and which places no train takes people to.
- **Saves** (v25) keep everyone's destination; people in older games go anywhere, new ones choose.

## 40. Money panel, books and balance (22 Dec 2026, step G3)
- **Tabs** in the Money panel: Money (cash, company value, loan with Repay all and the interest a month, pace, difficulty), Books (by kind: this month, last month, the last three years, all time), Graphs, Trains, Stations.
- **Graphs**: company value and cash by month (20 years kept); what was earned by month, or by year after three years. Point, tap or use the arrow keys for the numbers.
- **Trains and stations**: what each earned in the last 12 months with a small line; a tap opens its own panel.
- **Company value**: cash less the loan, plus what trains, stations, depots, track and stores would bring in.
- **Balance** (automatic player, normal difficulty, cash less loan from £100k): one or two lines on a small map £213-332k after 4-8 years; two or three lines on a 1024 map £271-647k after 8 years, with dips while it pays for a new line; the same world ended at £314k in a normal game (company value £387k) and at £102k in a Long game (£175k), both with two lines. Two lines that share a station earned about 45 % more in fares than two apart. A year in which a train mends its own line earns about half.
- **Saves** (v26) keep the books over time; in older games they begin now.

## 41. Goods: woods, stock, load stages (22 Dec 2026, step H1)
- **Woods feed the sawmill**: 2,000 trees within 12 tiles (about what sawmills have on generated maps) give the full 15 t a day × level; more trees up to ×1.4, fewer down to ×0.25. Bushes don't count. The station panel says how many there are.
- **Stock**: sawmills and mines fill up to their room (160 t, 200 t, × level). After 30 days without a train taking goods the stock is sold nearby and drops slowly to what there was at the start; the panel says so. The next train that loads ends that.
- **Loading**: per wagon by the machinery (§23, §25). "Load/unload" goes on with what there was after a wait, "Until full" stays until every wagon the station reaches, drawing forward too (§44), is full. The panel shows the tonnes on the train.
- **Load stages**: timber wagon empty, one bundle, two; hopper empty and four heights of coal or iron.
- **Balance**: a train of four wagons on a 130-tile line earns the same as before in normal and long games, also with no trees at all. The woods decide how many trains a sawmill can fill: 45 t a day at the top level with full woods, 11 t without.
- **Saves** (v27) keep the days since a train last took goods.

## 42. The sawmill at work (22 Dec 2026, step H2)
- **The mill**: the shed is open at one end, where the saw stands. A trunk rolls from the stack onto the log carriage, goes through the saw into the shed, and the carriage comes back for the next: three trunks a day. Sawdust flies while it cuts and white steam rises from the pipe.
- **It stands still** when the yard is full (or, after 30 days without a train, when the stock is being sold off); the station panel says "The yard is full: the saws stand still."
- **The crane** (§23): to the pile, down, grab, up, across, down on the wagon, let go, up. A train carries exactly the bundles the crane put on it, at the same step whether you look or not.
- Drawing only, read from the clock and the stock: nothing new in the save, income unchanged.

## 43. The wood workshop at work (22 Dec 2026, step H3)
- **The saw pit**: a trunk goes up on the trestles, one sawyer stands on it and one in the pit, the long saw goes from end to end, and the boards go to the stack. The stack grows through the day and is gone the next morning. The chimney smokes and sawdust falls while they work.
- **Pace**: three trunks a day, six with a yard at least half full. Without logs it stands still and the panel says "No logs: the workshop stands still."
- **A whole run** (automatic player, small maps, one train of three timber wagons): the wood line opens after about four months, when 200 passengers have been carried. It has paid for itself in 2½ to 3 years and then adds about £20k a year to the £30k of the passenger line (normal pace); in a long game that takes about four years. The village by the workshop grows to the next level in the third year on goods alone.
- A wood line led over a passenger line's single track makes both trains wait for each other and can earn less than nothing: passing places and signals (§27) are the answer.
- Drawing only: nothing new in the save, income unchanged.

## 44. Drawing forward at the coal, iron and wood stations (22 Dec 2026, step I1)
- **What happens**: when the chute, pit or crane has done every wagon it reaches, a longer train goes on along its way until the next wagons are in reach (as many as fit), and the work goes on. It works in both directions, at mines, factory, sawmill and workshop. A train that fits stands still as before.
- **Room**: it needs track beyond the station, about as long as the part of the train that sticks out behind. Without that, or when held up for 15 seconds, it leaves with what it has. The train panel says "Drawing forward at …"; the depot and Route panels say which stations are shorter than the train.
- **Balance** (one goods train, 3 years, stations of 8 tiles, woods all round, freight a year before → after): four hoppers £73k/71k/43k, unchanged; eight hoppers £58k/36k/13k → £81k/67k/39k (long game £29k/27k/26k → £41k/41k/34k); eight timber wagons £57k/43k/19k → £64k/65k/53k. These runs had full-grown industries, so they are an upper bound.
- **The colliery** also has its boiler house and lamp room now (§3).
- Save v28: each train's `pull` (tiles still to go, -1: given up at this station).

## 45. The iron mine in its hillside (22 Dec 2026, step I2)
- **The adit** goes into a cutting: a bank of bare rock in ledges along the back of the site, highest over the adit, joining the hill that rises behind. The crusher house stands in front of it, under the tub trestle.
- **Pocket chutes** hang on the front of the ore bin.
- **The cycle**: a tub climbs out of the adit, tips into the bin and goes back; the chute carriage goes to a hopper, comes down, pours, and the iron rises in the wagon. Longer trains draw forward (§44). The same tonnes at the same moment whether you look or not.
- Drawing only: nothing new in the save, income unchanged.

## 46. The factory and the whole chain (22 Dec 2026, step I3)
- **Unloading**: the wagon over the pit opens its side doors, the coal or iron runs out over them, the conveyor of that kind runs, its pile grows and the furnace works it up. One wagon after another.
- **Both kinds**: a factory pays 20 % more for coal while it has iron in its yard, and the other way round. The station panel says so, or what to bring.
- **Freight** (`data/cargo.json`, £ per tonne): wood 0.90, coal 0.85, iron 0.95.
- **A whole run** (automatic player, small maps, seed d1): wood after 4 months; the coal line in the second year, the iron line in the third. Cash less the loan at the end of each year, with the chain: £65k, 44k, 48k, 133k, 228k, 373k; passengers and wood alone: £65k, 121k, 169k, 224k, 254k, 318k. So the chain costs about £150k, has caught up in the sixth year and then brings over £100k a year against about £60k. In a long game the lines come in the third and sixth year and the yearly gain goes from about £25k to £50k; after eight years it has not caught up yet (£123k against £220k).
- **Other maps** (normal game, sixth year, with the chain against without): b2 gains £92k against £39k a year, with £237k in hand against £287k; g7 £106k against £82k, £215k against £425k (its iron line came only in the fourth year).
- **What went wrong on the way**: both trains head-on in the factory without signals; an engine that ran dry while mending track, because stopping and starting for every piece burns a lot of coal (carried to J3).
- Nothing new in the save (v28).

## 47. Water, water towers and coal stages (22 Dec 2026, step J3a)
- **Water**: every engine has a tank (tank engine 5.5 m³, 4-4-0 express 14 m³) that empties with the work it does, faster than the bunker. Full tanks last, on the flat: with a halt every 60 tiles about 150-240 tiles, without stops 800-1,800. It is filled in a depot and at each call at a station that isn't a halt, without extra time. Without water: a crawl at 10 km/h, "Out of water".
- **Water tower** (£600, 8 t wood, 4 t iron) and **coal stage** (£900, 12 t wood, 3 t iron): on a free tile beside plain, straight, level track, on either side. The land there is levelled if that takes little earth. Half back when demolished; both can be undone. `sim/rail/lineside.js`, `world.lineside`.
- **Calling**: §28. The train stops with its tender (or tanks) at the spout, whichever way round it runs, 3 s plus 0.6 s a tonne. It doesn't stop when it is too late to brake, or for coal that nobody can pay.
- **To see**: the arm or chute swings out, water or coal runs, it swings back (`models/lineside/places.js`, `render/lineside.js`). A tap opens a panel that explains it; the train's panel shows its water.
- **Repair trains** with less than 30 % coal or water go to a depot first, then on with the job.
- **Balance** (automatic player with the whole chain, £k after six years, long: eight): d1 388 (was 373), b2 222 (237), g7 175 (215; its iron line came half a year later), d1 long 124 (123). Two up, two down. Which part is water and which part is lines being built at other moments was not measured; no change to prices was made.
- Save v29: `rail.lineside`, trains `water`, `served`; older saves start with full tanks.

## 48. The engine shed, the rescue, the depot store and the track office (22 Dec 2026, step J3b)
- **Depot panel** (`ui/store.js`): what the depot is, the train in it, **Store** and, once bought, **Automatic repairs**. Store tabs: Trains (engine picker, wagon editor) and Upgrades. Both upgrades are undone like a build.
- **Engine shed** (`depot.shed`, `data/upkeep.json` shed): £4,000, 25 t wood, 15 t iron. A service costs 1 % of the engine's price and 10 s, and lasts 1,500 tiles: breakdowns to a quarter, wear to three quarters. Overhauls there cost 30 % less and take half the time. With "Auto service" on, a train past 20 % wear goes there after a call when its service has run out; without a way to a shed it goes to any depot for an overhaul only. Half its price comes back with the depot.
- **Failure and rescue** (`sim/rail/rescue.js`): a second breakdown without a depot in between. Once the train stands, the shortest way over the track from a depot is worked out, whatever stands on it; the crew sets out after 5 s at 30 km/h, works 30 s, sends the bill, and the train limps to a depot. The trolley takes no track from anyone (it is lifted aside). Without a way over the track it comes over land at 12 km/h, without a depot from the next town. An alert names the train.
- **Track office** (`sim/rail/trackoffice.js`, `world.office`, `data/track.json` office): every 5 s it looks for stretches of worn track that meet the conditions, worst first, adds the lighter wear beside them (from 20 %, at most 40 pieces), takes as much as the iron allows, and sends the nearest free repair train that has a way. It leaves out track a train stands on, trains stopped by the player on the line, and trains switched off in their Repair panel. A train it sent that waits a minute behind another gives up; that stretch waits 5 minutes. The panel says why nobody goes.
- **Save v30:** depots add shed; trains care, hurt, rescue, gang, sent; `rail.office`.
- **Balance** (automatic player, whole chain, cash less loan after six years, eight in a long game): d1 £388k, b2 £229k, g7 £195k, d1 long £124k; before this step 388, 222, 175 and 124. It buys neither upgrade.
- **Tests** `tests/sim/engineshed.test.js`, `tests/sim/trackoffice.test.js`; **scene** `engineshed`.

## 49. Interface overhaul (asked for by the player, 22 Dec 2026; phase U)
The request: "I want all the buttons to fit into the pixel style, look aesthetic. Also put great care into how the upgrade store looks and every menu and thing you can click. Right now it all looks very generic."
- **Aim:** the interface looks made for this game: the same pixels, palette and light as the world (`docs/style.md`, `models/palette.js`), with the feel of a steam railway: enamel signs, brass, painted wood, cast plates, paper timetables and tickets.
- **Pixel rules:** frames and icons are drawn on a pixel grid and scaled by whole steps without smoothing; light from the same side as in the world; no rounded corners, blur or thin lines that belong to a web page.
- **Buttons feel like things:** each has a normal, hover, pressed, chosen, disabled and "too dear" look, and moves a pixel when pressed. State is never shown by colour alone.
- **Lettering:** pixel lettering for titles, buttons and prices; long text stays easy to read. This changes the rule "pixel font only in the world" (CLAUDE.md); U1 tries it out on a phone first.
- **Care goes first to the store** (U2), then to everything else that can be clicked (U3).
- **Stays as it is:** panels remain HTML (touch, scrolling, screen readers), what every button does, all text in `ui/strings*.js`, no dependencies and no build step, the frame rate.

## 50. The interface's parts (22 Dec 2026, step U1)
- **Look:** panels are dark walnut boards in a brass frame with a rivet in each corner; trays (build bar, cards) a thin brass frame; values sit in sunken black windows; messages on a navy enamel sign. Buttons are enamel plates with light on the upper left and a lip below.
- **States:** pressed sinks 2 px and loses the lip; chosen is brass and stays down; off is dull wood with grey lettering; too dear is dull red without a lip, with a struck-out coin in the corner. A button never changes size, and lettering has a contrast of at least 4.5 (off: 3). The build bar's Build button shows "too dear" when the plan costs more than the cash.
- **How it is made:** `ui/pixelart.js` paints strokes on a grid and writes SVG; `ui/icons.js` holds 85 icons of 16 x 16 as strokes; `ui/skin.js` paints the plates and frames and hands them to `ui/skin.css` as CSS variables, used as nine-part borders. No picture files, sharp at every density. `style.css` keeps places and sizes only.
- **Lettering:** Jersey 10 at 18.7 px (one font pixel is 1 px), 15 px under icons, 37.4 px for titles. Running text stays in the system font.
- **Room:** `ui/hud.js` measures the top bar and the build bar (`--hud`, `--bar`), and panels, messages and the legend hang from those instead of fixed distances.
- **Checks:** `tests/sim/interface.test.js` (icons, plates, contrast, every name used exists); scene `interface` (`?view=parts`, bars on desktop and phone); scene `mobile` checks 44 px for the top bar and zoom buttons too.

## 51. The depot and its store (22 Dec 2026, step U2)
- **Pictures** (`ui/portrait.js`): parts of the atlas put together with the world's compositor, cropped, kept as one CSS class each. Trains face left, so they read from the engine on. `stockArt(kind)` makes any engine or wagon of `data/stock.json`; `shade` makes a silhouette.
- **Parts** (`ui/shopparts.js`): price tags (money and goods), figures as bars (measured against the best engine on sale), before and after, what is short, the buy button. Plates, tags, awning, sky, grass and track are painted in `ui/skin.js`.
- **Trains counter:** a card per engine (speed, pull, power, coal), "Your train" on its track (tap a car to move it or take it off; the picture scrolls and keeps its place), a card per kind of wagon with its price, and the till with the total and the iron. Change wagons uses the same editor, with the difference on the tag.
- **Upgrades counter:** engine shed (breakdowns, wear, overhaul bill and time, before and after) and track office (now, with it).
- **Depot panel and Automatic repairs:** a picture of the depot or the office, and the train standing in it.
- **Checks:** `tests/sim/shop.test.js` (a card for everything in the data; "too dear" exactly when buying is refused), scene `shop` (both counters: affordable, too dear, locked, bought; mouse and touch).

## 52. Menus, Money and Market (22 Dec 2026, step U3a)
- **Start screen:** `ui/backdrop.js` paints hills, trees and clouds once on a canvas (repeats sideways, stands on the lower edge, 2 px an art pixel) when no game runs; the name on a station board with a train of the world's sprites (`menu.stock()` draws it once the atlas is there). In a game the world shows through, darker.
- **Menus:** one icon a button, the likely choice in brass; saves are paper cards with their picture; making a world shows a train that leaves as the bar fills. The Delete question is `.sure`.
- **New game:** groups as fieldsets, the preview in a sunken window (on a phone it stays on top), a foot with Back and Start that stays in view.
- **Money:** the purse, the loan as a bar, tables in pixel figures, graphs on a sunken window with level steps (`steps` in `ui/graphs.js`; colours checked on the dark ground for colour-blind eyes). **Market:** wares in windows, an arrow for the price, `.dear` on what can't be paid. Both keep their header with the × in view and stop above the build bar.
- **Map marks:** square pixels in the map, the preview and the legend (`drawPlace`).
- **Drop-downs** have an arrow: `border-image` hides the browser's own.
- **Checks:** scene `menus` goes through all of them by touch and looks for leftovers of the old look (rounded corners, hairlines, emoji, browser dialogs).

## 53. The panels of the railway and the marks in the world (22 Dec 2026, step U3b)
- `render/marks.js`: `pxLine` (runs of 2 px, optional dashes), `pxEdge` (what goes under a line as its rim, a pixel longer so that it closes on a slope), `pxRimmed`, `pxDisc`, `pxRing`, `pxPoly`, `pxArrow`, `pxBothWays`, `pxPlate`, `pxText`. Everything drawn over the finished frame uses them: no `stroke()`, `arc()` or `setLineDash` elsewhere. Rims first for all lines, then all colours, so that joints stay clean.
- Panels: `show()` in `ui/trains.js` puts the title (h3 or the rename form) and the × in a `<header>` that sticks. `act()` in `ui/shopparts.js` is a button with an icon, dull (`dear`) with the shortage as its tip; `gauge()` in `ui/goods.js` a figure with a bar, red when it needs care.
- A train: its picture (`.scene.strip`), state in a sunken window, gauges for goods, seats, coal, water, condition. Rows of the list show the engine. Station and village names stand on an enamel sign. A signal has a lamp.
- Phone: `#trains` ends above the build bar (`--hud`, `--bar`; more room taken while a tool's options are open).
- Checks: scene panels, every panel and every tool by finger and by mouse: no rounded corners, hairlines or text signs, inside the screen, × reachable after scrolling, buttons of 40 px or more on a phone.
- Benchmark at the end of phase U (draw p95 at 1x, ½, ¼): 60 fps, map 44, 3.0/3.2/5.5 ms (end of phase J: 5.0/4.0/8.1); 100 trains 59-60 at 1x and ½, 58 at ¼ (was 54), map 43 (was 31-38), a step 1.8-2.5 ms; grand 59-60, map 43; cities 60, map 43. Part of the gain may be the machine: the sim did not change in this phase.

## 54. The goods engines (22 Dec 2026, step K1a)
- **0-6-0** (`models/locos/goods.js`): 150 kN, 520 kW, 70 km/h, £8,000, 75 t iron, £100 a day. **2-8-0** (`models/locos/heavy.js`): 240 kN, 1,000 kW, 80 km/h, £18,000, 150 t iron, £190 a day, an eight-wheeled tender. Both 45 km/h tender first. `tender()` in `models/locos/tender.js` makes every tender; `motion()` takes any number of coupled axles, the driven one first.
- **Plans** (`sim/rail/roster.js`, `world.roster`): `plans` in `data/stock.json` is the price; `builder.plans(kind)` buys them (undone like a build, not while such a train exists); `trains.buy` answers `plans` without them. Booked as building.
- **Store:** a locked engine is a silhouette with a lock and "Plans £…"; choosing it puts its plans in the till instead of a train.
- **Sound:** `tone` in `ENGINE` pitches the whistle itself.
- **Save v31:** `rail.roster`, the kinds bought; older saves have none.
- **Measured** (coal to a factory 175 tiles away, freight of one year, 8 hoppers; flat / over a hill of 60 tiles up and down): tank £83k / £43k, 4-4-0 £140k / £146k, 0-6-0 £155k / £141k, 2-8-0 £161k / £158k; coal burnt on the hill 31, 87, 73, 114 t. With 3 hoppers all bring the same, so the tank engine is then the cheapest.

## 55. The express, the long wagons and the turntable (22 Dec 2026, step K1b)
- **01 express** (`models/locos/express.js`, 4-6-2): 170 kN, 1,650 kW, 130 km/h, £26,000, 190 t iron, £240 a day, 50 km/h tender first, plans £30,000. On a line of 370 tiles it moves 8 long coaches a third faster than the 4-4-0; on short lines the difference is small.
- **Long wagons** (`models/wagons/bogie.js`, two bogies): long third (62 seats) and long first (36), 2.7 tiles, `doors: 2` (two streams of people); long timber, 40 t, 2.55 tiles; big hopper, 40 t, 2.05 tiles, `flow: 2.5`.
- **Bays** (`sim/rail/bays.js`): `bays` in `data/stock.json` are the places along a wagon (tiles from its middle, towards its front) where the machinery works. What lies where follows from the tonnes alone, so loads are saved as before. Hoppers: front one first, emptied from the back one. Bundles: a layer at a time. `gantry.spots()` gives the place of every bay and only counts wagons whose bays are all inside the station; `drawup.js` draws forward that much further.
- **Turntable** (`ui/turntable.js`): a canvas a panel holds (`turnHtml`), drawn from the atlas's 32 headings when the heading changes (`turnTick`); drag to turn. Not by itself when the system asks for less motion.
- **Save v32:** a mine's or factory's machine has `bay`.
- **Measured** (as in §54, but the factory always has room; 8 big hoppers, flat / hill): 0-6-0 £187k / £58k, 2-8-0 £216k / £184k. With 8 small ones on the hill: £141k and £158k. With 4 big ones on the flat both bring £200k, so there the 0-6-0 is the better buy. The automatic player's games are unchanged (£388k, £229k, £195k).
- **Atlas:** 5,044 frames, 1024 x 6421, 1.0 MB + 2.2 MB depth.

## 56. Milestones and upgrades (22 Dec 2026, step K2a)
- **Milestones** (`data/goals.json`, `sim/goals.js`): 50, 200, 2,000 and 10,000 passengers; 4 and 8 villages served; 200 t of logs; 500 t of coal and iron; a served village a Town, a City. Looked at every second; each pays once (books: Milestones, times the Income slider and the pace) and is news (`goal`). 200 passengers and 200 t of logs still open the wood and the coal and iron stations (`unlockOf`), at the moment itself.
- **Served** is a village a passenger got on or off for (`goals.places`); before, goods nearby could hide the "first train" news.
- **Upgrades** (`sim/rail/upgrades.js`, `builder.upgrades`): junction (a Town), grand (a City), machines (8 villages: cranes, chutes and pits 1.5 times as fast), steel (500 t of coal and iron). Undone like a build, not while something needs it.
- **Steel arch** (`render/bridges.js`): up to 40 tiles, £750 and 4 t iron a tile, arches of at most 10 tiles over the deck, piers only between them. Auto takes it only where a viaduct is too short. `map.steel` tells the planners and the route worker; without it the heights search is as big as before.
- **Interface** (`ui/upgrades.js`): cards in the store (locked ones as silhouettes with their milestone), the Milestones tab of the Money panel.
- **Save v33:** `goals`, `upgrades`, and `rewards` in the books.
- **Balance** (automatic player, six years, cash less loan): d1 £423k, b2 £230k, g7 £208k; before £388k, £229k, £195k. d1 in a long game £158k after eight years, before £124k.

## 57. The guided start (22 Dec 2026, step K2b)
- **Five steps** (`sim/guide.js`, `world.guide`): the line, two stations, a depot, a train, the first passengers on board; then the card opens the milestones. The step is read from the world (track that hangs together, what its stations serve), so another order, another place or an undo is fine. It changes nothing in the simulation and is not in the hash.
- **The proposal:** pairs of villages 20 to 330 tiles apart, nearest first, at most 8. For each the Route tool's own search from a straight row past one village to one past the other (two waypoints keep both ends straight). Taken if it costs no house, leaves £25,000 and iron for the rest, and has a level platform length at both ends. `search()` is a generator that hands out the searches, so the page runs them in the Route worker (0.2 to 4 s); `find()` does it at once for tests.
- **Interface** (`ui/guide.js`): a sign on top of the build bar with pips, Show me and Skip; the next button shines (`body[data-guide]`); rings and name plates in the world. A tap within 30 px of a ring counts as on it (`near` in the Route and Station tools). On a phone Show me centres the place in what the bars leave free.
- **Save v34:** `guide` { on, plan }; older games: off. The switch is a player setting (`guide`).
- Checked: 15 of the 18 worlds tried (all 6 of 2048²) give a line that can be built without a loan, with £46,000 to £74,000 left after the train.
- **Benchmark at the end of phase K** (draw p95 at 1x, ½, ¼): 60 fps, 3.7-4.9/3.9-4.2/7.1-8.3 ms, map 37-39 fps. Higher than in §53 (3.0/3.2/5.5, map 44), but that version run again on the same machine gives 3.6-5.3/3.6-4.1/7.2-7.6, map 37-40: the machine, not the game. 100 trains: 58-60 fps, 57 at ¼, a step 2.1-3.2 ms, map 34; grand 59-60, map 37; cities 60, map 37. Compare later steps with a run of the older version on the same day.

## 58. Day and night (22 Dec 2026, step L1a)
- **The hour** (`lightHour`, `sim/clock.js`): 24 hours in a month of 3000 steps, from eight in the morning. Only light and the clock use it; the calendar, the simulation and saves are unchanged.
- **Grading** (`render/light.js`): the finished frame goes through colour tables for the hour (30 steps an hour) before it is shown. Full daylight (8:00 to 16:36) does nothing at all, so days cost nothing. The land is not drawn again.
- **What shines** is found by its exact colour: glass, lamps, fire and signal lamps have ramps nothing else in the world may use (a test reads every colour in `render/` and `models/`). So passing trains, stations, the furnace and new models light up by themselves: give them `glass`, `lamp` or `fire`. Their light is added up in cells of 8 pixels fixed to the world, blurred, and makes the ground around warmer in 12 dithered steps. A signal lamp gets a small halo.
- **Windows of buildings** (`windows` in `render/objects.js`): each clump of glass gets its own hours, kept in the last bit of its colour, which nobody can see by day.
- **Bridge shadows** (`spanShadows` in `render/bridges.js`): deck, posts, piers and the viaduct's walls are cast on the same ground grid as trees and buildings, on land and water; the bridge itself is not darkened by them. Trusses and arches above the deck cast none.
- Scenes: night (`shots/night*.png`). URL: `?hour=22`; console: `game.hour = 22`.
- **Benchmark** (same day, same machine; draw p95 at 1x, ½, ¼): version of phase K 3.7-5.2/4.1-5.1/8.2 ms, now by day 3.5/6.0/8.8, by night 5.6/8.1/12.1; typical frames (p50) 2.2-2.4/2.5/3.1-3.4, by day the same, by night 2.8/3.9/5.9. 60 fps at every zoom in all of them, map 38-40. Lighting itself: 0.8 ms for a frame of the night scene.

## 59. Feedback: first train, station signs, a finer 01 (22 Dec 2026)
- **The till on a phone:** heights in the interface came from `100vh`, which on a phone runs on behind the browser's own bars, so Buy could lie below the screen. Now `--vh` (set in `render/screen.js`) is what really shows. The store says "New train (not bought yet)"; after buying: "It leaves the depot by itself and stops at every station."
- **Station names** float over the station as a small sign (`render/stationlabels.js`), from 1/2 zoom up, fading out just below it. The boards on the platforms (§35) are gone: they hid the station. A tap on a sign opens the station.
- **Double density** (`fine` in `models/index.js`, `FINE` in `render/voxel.js`, `atlas/fine.*`): at 2x zoom a world pixel is 2 x 2 pixels of the screen, so a sprite with 2 pixels a world unit fits the screen's own grid. The frame is doubled, fine sprites are put in with depth, then glass and light. At 1x and further out the plain sprites. Also in the store. The files (1.2 MB) are fetched when the first fine sprite is asked for; until then the plain ones show.
- **The DR Class 01** (`models/locos/express.js`) is made anew after a photo of 01 118 and is the first engine at double density. Data, price and saves are unchanged (still `express`).
- Open, for the player: the other four engines and the wagons at double density too?

## 60. Testing switch (feedback, 22 Dec 2026)
- **Settings, "Testing: unlimited money and resources, everything unlocked"** (`sim/testing.js`): off by default; cash is kept at £10,000,000 and each store at 100,000 t; yard stations, upgrades and the track office are unlocked. A player setting (localStorage), so it holds for every game on the device.
- **The real company is set aside** (`world.real`): a save holds those sums and they come back when the switch is off, so no save change. What was built or bought while testing stays.

## 61. The player's wishes, planned (22 Dec 2026, phase V)
Asked for by the player; nothing of it is built yet.
1. **No ring** around the followed train: the yellow circle goes.
2. **Trains 4 times as fast by default**, all of them. A tile stands for 16 m, so true speeds look slow. Proposal: the ground covered per step is 4 times as much and the km/h shown stay believable. Fares, ratings, costs, wear and claims depend on speed, so they are balanced again.
3. **Turning loops the easy way:** the Junctions tool has a wye, but a train must reverse in it and the player must place it well. A loop is one tap on a line's end.
4. **Driving by hand:** regulator, brake, direction, whistle and switches. It was under "Later, if wanted". Proposal: the safety rules stay on.
5. **The 01, far more detailed:** four times the resolution of §59 (2 pixels a world unit, so 8). Baking all of that would be far too large (16 times the pixels, times many more frames), so: the body baked once a heading, the moving gear drawn live from the same geometry as `models/locos/motion.js`. At 2x zoom there are not enough screen pixels for it: a closer zoom step, or drawing in the screen's own pixels.
6. **The look of the game** goes further: all stock in the new detail, then the world, by sample pictures the player chooses from.

## 62. More wishes, planned (22 Dec 2026, phase V)
Nothing of it is built yet.
1. **Installable** through Chrome ("Install and create shortcut"), and playable offline.
2. **The style study comes before the art.** The player finds the buildings lazily made and the old engines too coarse and round. First find out what makes pixel art good and what resolution suits a Victorian world, then make everything after that one guide.
3. **Four real engines** with the quality of the 01. Choice, for variety in size, time, colour and shape: Terrier (small tank engine), Stirling Single (one huge driving wheel), S 3/6 (elegant four-cylinder Pacific), Mallard (streamlined). The four engines there are stay and are redone in V8.
4. **All buildings** at higher resolution and detail, with more variety.
5. **Farms** with tractors and combines. The game starts in 1870, so they are steam ones: traction engines that plough, steam-driven combines (both existed in the 19th century).
6. **Improved lighting** as an experimental setting, after research.
7. **Defaults while the loop runs:** km/h shown stay as they are, only the ground covered is 4 times as much; a train driven by hand still brakes for red signals, other trains and the end of the track; a closer zoom step for the fine engines if the study shows it is right; where a step lets the player choose from samples, Claude chooses, shows the samples and writes down why.
8. **The top of the screen** uses its space better (asked 22 Dec 2026): less height for the same facts, first of all on a phone. Step V1b.

**Added 23 Dec 2026:** nicer looking trees and more kinds of them; step V12a in STEPS.md. It comes before V12, because woods cover most of the map, and before the seasons (L1b), which colour the leaves.

## 63. Faster trains (22 Dec 2026, step V1)
- **Trains live in 4 times the time.** `PACE` = 4 in `sim/clock.js`; a step moves, pulls and brakes a train for 0.4 s. A line takes a quarter of the time; the way to stop, in tiles, is the same, so claims, signals and everything placed by distance work as before.
- **By running time:** coal, water, wear of engine and track, breakdowns, the crew's trolley. A year of running costs the same as before.
- **Average speeds** (fares, ratings) are worked out in the train's own time, so 40 km/h is still what a fare counts as normal.
- **Waits:** platform 40 steps (was 80), turning round 10 (25), held up 40 (150), filling up 25 (50), a passenger at a door half a step.
- **Balance** (automatic player, 6 years, cash less loan in thousands; before → now): d1 260 → 281, s1 230 → 249, d1 Long 171 → 178. Wood line with 4 wagons £60,000 → £65,000 a year, coal £76,000 → £98,000. People carried 4 times as many, so milestones and villages come sooner.
- Busy lines fill up sooner, because waiting is now a larger part of a trip; three trains round one loop with a single platform at one end can lock, as they could before.

## 64. The top of the screen (22 Dec 2026, step V1b)
Height of the top bar with its edge, before → now, in CSS pixels:

| Screen | Before | Now |
|---|---|---|
| 390 x 844 (phone) | 114, two rows | 52 |
| 844 x 390 (phone on its side) | 64 | 48 |
| 768 x 1024 (tablet) | 114, two rows | 52 |
| 1440 x 900 | 64 | 52 |

- The Trains button (another 65 px below the bar on wide screens) moved into the bar, so panels begin right under it. On a phone on its side a panel has 240 px instead of 125.
- 40 px for a button is the floor, so on its side the bar itself saves a quarter, not a third; with the Trains button it is well over a third.
- A message that can be tapped: beside the panel on a phone on its side, above it elsewhere; it no longer runs off a narrow screen.

## 65. The game as an app (22 Dec 2026, step V2)
- **What Chrome wants** (web.dev "install criteria", developer.chrome.com "Richer PWA installation UI"): a name, icons of 192 and 512 px, a start page, display full screen or standalone; one picture for wide and one for narrow screens gives the larger install dialog. All in `manifest.json`; the game lives under /stoomlijn/, so start and scope are relative.
- **Icons** (`tools/icons.js`): the front of an engine under steam, drawn by strokes on 64 x 64 art pixels, at whole multiples. Two kinds: with a brass rim, and filled to the edge for phones that cut a shape out of it. `tools/appshots.js` takes the two pictures of the install dialog.
- **Without a network** (`sw.js`, `core/install.js`): `tools/stamp.js` writes `files.json`, every file with a hash of its bytes. The worker stores a version completely, checks every hash, and marks it complete last. The page comes from the newest complete version; everything else is asked for with its stamp, so an open game keeps its own version. A half uploaded version fails the check and is tried again later. Files that did not change are copied, not fetched. The current and the previous version are kept.
- **Never stuck on an old version:** the game looks for a new one at the start, every five minutes and on coming back to it. If storing fails three times (a full disk), the worker is removed and a reload asks the network, as before this step.
- **Size:** about 6.6 MB for the first visit; each version is stored whole, two at most. Saves are in IndexedDB and are not touched.

## 66. Turning loops (22 Dec 2026, step V3)
- **Shape** (`sim/build/turnloop.js`): a pear, as real balloon loops are: straight on, five turns of 45 degrees, and back on a slant to the point where it began. The lengths of the six straights were found by trying them all for the roundest shape that closes, for lines along the grid and diagonal ones. Small, medium, large: 22, 31 and 46 tiles round.
- **Where:** on a line's end (the gold ring), or beside straight track: then it runs along the line first and leaves it at a second switch, which is set straight on.
- **Two trains:** one-way signals halfway and before the way out make two waiting places, each half a loop long. The tool says how many coaches two trains may have. The warning for lines that can lock (§31) counts the loop as two tracks.
- **Finding the way:** turning on the spot costs 135 tiles in the search (it was 25), so a loop nearby is cheaper. A way through a loop shorter than the train is left out.
- **Switches** pass over a way that a one-way signal closes further on, for trains without a route.

## 67. Driving a train by hand (22 Dec 2026, step V4)
- **Rules** (`sim/rail/driving.js`, `world.driving`): regulator 0 to 4, brake 0 to 3. Pull is the engine's own times the regulator; hills, weight and rolling resistance are as for every train, so it coasts and runs away downhill. It claims its track like the others; what it must slow for becomes the safety brake, which says why.
- **Standing with the levers at rest** it keeps no track ahead, and calls where it is: station, yard, water, coal, depot. Again at the same place only after a tile has been run. Its route moves on to the stop it called at. A yard's longer train is drawn forward by hand.
- **The way:** left, ahead or right at the next switch, refused once it can't stop before it. Taken over, it keeps the way its route had planned. A tap on the switch itself works too.
- **The cab** (`ui/cab.js`) stands where the build bar is. The dial is drawn on a 52 x 52 grid, 2 px a pixel, red from the limit on. Above it: what goes on, and the next limit, signal and station in metres. "Brake now" comes a little before the last moment.
- **View:** it follows; dragging looks round, the next touch of a lever brings it back.
- **Save v35:** trains add `drive`, so a loaded game opens with the cab.

## 68. The style study (22 Dec 2026, step V5)
Nothing in the game itself looks different yet; V6 to V12 follow this. The guide is `docs/style.md`, the sheets are in `docs/style/`.
- **Pixel art, what was found:**
  - Light has a direction; shading that follows the outline ("pillow shading") and bands along edges look flat (pixeljoint.com forum 11303; medium.com/pixel-grimoire). So: exact surface directions, flat steps.
  - Shadows shift to blue and violet, lights to yellow, or it looks grey (itch.io post 16592978). So: seven-step ramps.
  - Outlines and dither only help where clusters of colour meet harshly (slynyrd.com, Pixelblog 54). So: a soft outline on the lit side, no dither.
  - Drawing 3D models as pixel art: low resolution, a ramp per material, outlines from depth and direction, tuned by hand (thecodecofficial.github.io/Blog/PixelArt; medium.com/@elliotbentine). That is what our renderer does.
- **How others do it:** OpenTTD's tile is 64 pixels wide, 256 at its closest zoom, and artists are asked to draw the three closest zooms separately (newgrf-specs.tt-wiki.net RealSprites; wiki.openttd.org, 32bpp). Ours is 32 at 1x, so 128 at 4x lies between; and one recipe leaves out detail by itself.
- **Victorian building:** bands and arches of red and yellow brick, stone courses, bays, terracotta ridge tiles and finials, decorated gables, sashes (realhomes.com; Wikipedia "Polychrome brickwork"; pocketmags.com Build It). Wellingborough station, 1857: red brick with white and blue, sandstone, carved boards under slate, a ridge and furrow canopy with a pointed edge on iron columns with four-way brackets (historicengland.org.uk list entry 1191880): the model for our station front.
- **What was wrong with the old look:** smoothed corners on everything, noise from dither, both visible walls almost equally dark, no shadow of a thing on itself, the same window everywhere.
- **Measured** in Chromium on the test machine; S is pixels a world unit:

| | S 2 | S 4 | S 8 |
|---|---|---|---|
| Filling the grid, once a model (house, station, 01), ms | 30, 41, 22 | 98, 224, 141 | 583, 1305, 1036 |
| Drawing one heading, ms | 11, 10, 11 | 36, 65, 62 | 212, 380, 358 |
| One sprite in memory, KB | 48, 88, 99 | 177, 330, 375 | 675, 1274, 1454 |
| The same as a file, colours and depth, KB | 5, 9, 9 | 14, 22, 24 | 41, 67, 71 |
| Filled grid in memory, MB | 2, 3, 3 | 11, 23, 22 | 82, 177, 168 |
| A whole frame of 1280 x 800, by day and at night, ms | 11.5, 14.2 (2x) | 10.1, 15.6 (4x) | 13.7, 23.5 (8x) |

- A phone was not measured. If it is four times slower, a new model takes about a second in the worker and a heading a quarter of a second, so V6 makes the next headings ahead of a curve.
- At 4x the ground and the track are still one pixel a unit and look coarse next to the models: track goes with V6, land with V12.

## 69. The closest zoom, and the 01 in it (22 Dec 2026, step V6a)
A new zoom step of 4x, four pixels a world unit. The DR Class 01 is the first model for it; new engines follow in V7, the other stock in V8, buildings in V9, land in V12. Until then they are shown enlarged.
- **The step** is number −1 in `render/camera.js` (`CLOSE`), so all other steps kept their numbers. At 2x and 4x the view rests on whole pixels of the screen, no longer on whole world units: following a train is smooth.
- **An engine is two things** (`models/detailed.js`): `body()`, a recipe for `render/detail.js`, and `gear(dist)`, everything that moves for the distance rolled.
  - The body is drawn by `workers/sprite.worker.js` (`render/finemake.js`), at 128 headings, when first needed; `render/finesprites.js` keeps at most 48 MB, makes the headings either side ahead, and shows the nearest one meanwhile, before that the baked double-density sprite. With it come its shadow on the ground and a table of where the body shades the gear.
  - The gear (`models/locos/gear.js`) is worked out as the real linkage for any wheel angle and drawn into the frame every time (`render/live.js`): flat shapes with a thickness, a ray a pixel.
- **The gear as on the real one:** piston stroke 660 mm (en.wikipedia.org DRG Class 01). Walschaerts: the return crank stands about 90 degrees from the crank pin and rocks the expansion link through the eccentric rod; the radius rod's block slides in the link; the crosshead moves the foot of the combination lever through the union link (en.wikipedia.org "Walschaerts valve gear", firgelliauto.com, model-engineer.co.uk "Walschaerts Valve Gear", D. Webster). With inside admission the return crank trails the pin and the radius rod holds the lever above the valve. Our engine stands in full forward gear, always.
- **Track** (`render/finetrack.js`): separate stones, sleepers with grain, chairs and bolts, rails with foot, web and head. Each piece shape is drawn once. It finds the coarser track in the frame by a mark in the alpha byte of its pixels (254, or 253 in shade), so hills, trees, bridges and shadows need nothing new.
- **Smoke** from 2x on is clouds in three flat tones with square pixels, which shrink away; it was a blur of see-through discs.
- **Measured** in Chromium on the test machine, 1280 x 800: a frame at 4x 7 ms with one 01 and its tender in view, 13 ms with four of each (16 at night), 1.7 ms at 2x; the running gear of one engine about 2 ms; a heading made in 75 ms, 187 KB. Nothing added to the download but about 35 KB of code. A phone's game screen has about a quarter of those pixels; not measured on a real one.
- **Still coarse at 4x:** coaches, other engines, buildings, people, trees, land, buffer stops, bridges.

## 70. The 01, every detail (22 Dec 2026, step V6b)
- **Two recipes, one engine.** `models/locos/dr01.js` and `dr01tender.js` are the 01 for 2x, 4x and the store; `express.js` is only the small one for 1x and further out, with the same outline (a test compares them). A recipe gets S, the pixels a unit, and leaves out at 2 what would be thinner than a pixel.
- **Drawn after** a photograph of 01 118 at Königstein (commons.wikimedia.org "File:01118 Koenigstein.jpg"), looked at only, nothing copied, and the description on en.wikipedia.org "DRG Class 01". Taken from it: low domes, the grey sheen on the upper deflectors, dished smokebox door with clamps, hinges and handwheel, grab irons round the lamps, sand and feed pipes over the boiler, reversing rod on its stand, washout plugs, red air tank with straps, brake blocks and hangers, a bunker with ribs and a rack of fire irons, bogies with leaf and coil springs.
- **Shared parts** for the engines to come (`models/locos/plates.js`): letters of 5 pixels, rivets, pipes along the boiler, domes, a heap of coal with lumps, a bust for the crew.
- **Three rounds of looking:** 1. domes like pillows, gauges that made a face, a handwheel like a skull, glaring rails, pale slabs of roof and deck, ladder over the number; 2. crew in front of their number, wheels like solid discs from an angle (the spokes are now a thinner part inside the rim), flat coal; 3. slide bars lost among the rods, lower lamps too thin to shine at 2x.
- **2x and the store** use bodies baked from the same recipe (`tools/bake-atlas.js`, `render/finemake.js` at S 2), 64 headings, with the gear drawn live, so eight wheel phases are no longer stored: `atlas/fine.*` went from 1.27 MB to 0.75 MB. The body's shade on the gear is in `fine.json` as bits. On the turntable the wheels turn (not for someone who asked for less motion).
- **The gear faster:** nearest parts first, no arrays or roots in the shapes.
- **Measured** as in §69: a frame at 4x 6 ms with one 01, 15 ms with four and their tenders, 17 ms at night; 2.4 ms at 2x (1.6 before, the gear is drawn now). So four at night at 4x is just over the 16.7 ms of 60 frames a second on the test machine at 1280 x 800; three fit. A heading made in 80 ms, 24 of them 4.5 MB.

## 71. Engines after real ones (22 Dec 2026, step V7a)
Two of the four: LB&SCR A1 "Terrier" Boxhill (1872) and Great Northern No. 1, Stirling's eight-foot Single (1870). Drawn from photographs and measures, nothing copied.
- **Sources:** en.wikipedia.org "LB&SCR A1 class" and "GNR Stirling 4-2-2"; collection.sciencemuseumgroup.org.uk co205737 (Boxhill) and co205739 (No. 1); lbscr.org "Wheels"; photographs on commons.wikimedia.org of Boxhill, Waddon, Fenchurch and Stepney, "GNR Stirling 1 at Doncaster Works" and "4-2-2 GNR 1008".

| | Terrier | Stirling Single |
|---|---|---|
| Wheels | 0-6-0T, 4 ft | 4-2-2, driving 8 ft 1 in, leading 3 ft 11 in, trailing 4 ft 1 in |
| Length, weight | 26 ft, 28 t | 50 ft with tender, 70 t |
| Cylinders | two inside: only the coupling rods show | two outside, 18 x 28 in, valve gear inside |
| Pull | 34 to 48 kN | 50 kN |
| In the game | 44 kN, 150 kW, 50 km/h, £2,400 | 70 kN, 720 kW, 120 km/h, £13,000 and plans £8,000 |

- **Scale:** heights and widths 4.4 units a metre as for the 01; lengths pressed together to about 0.8 (Terrier) and 0.75 (Single).
- **What makes them known at a glance.** Terrier: copper cap on a tall chimney, golden ochre with an olive edge, copper pipe from smokebox to tank, claret frames, round windows. Single: the great wheel under a slotted splasher, the running plate that swings over it, no dome, a brass trumpet, cylinders between the bogie wheels.
- **Rounds of looking:** 1. roof and buffers glaring white, lines too bright, olive tank tops, door handles like a clock; 2. mint green, slots lost among the spokes (now dark behind), guard plates missing, arms through the cab side, lumpy dome, sandbox a blob, windows too small, buffer heads too large; 3. handrail lost in the splasher, dome like a bell, letters broken at an angle; at 1x red wheels and a cab side so thin that it fell between the voxels.
- **One recipe for all sizes:** the body at S 1 with plain wheels is the small sprite too, so there is no second model to keep the same.
- **Earnings a day,** flat line, two villages of 80 houses, 210 tiles, four coaches: tank £1,447, Terrier £1,024, 4-4-0 £1,353, Single £1,272, 01 £1,353; at 60 tiles with two coaches £101, £90, −£40, −£127, −£413. A fast engine needs distance and passengers, as before.
- **Measured** (Node, one engine's gear at 4x): Terrier 1.3 ms, Single 2.6, the 01 4.3. The finer atlas is 1.5 MB (was 0.75), fetched only when 2x or the store is first shown; the main atlas 3.9 MB (was 3.4). V7b adds about as much again: look then whether 64 headings can be fewer.

## 72. Engines after real ones, part two (23 Dec 2026, step V7b)
Bavarian S 3/6 number 3673 (1908) and LNER A4 4468 "Mallard" (1938). Drawn from photographs and measures, nothing copied.
- **Sources:** en.wikipedia.org "Bavarian S 3/6", "LNER Class A4" and "LNER Class A4 4468 Mallard"; de.wikipedia.org "Bayerische S 3/6"; collection.sciencemuseum.org.uk co205732; lner.info A4; railadvent.co.uk; photographs on commons.wikimedia.org of 3673 (18 478), 18 451, Mallard at York, Dominion of Canada and Bittern.

| | S 3/6 | Mallard |
|---|---|---|
| Wheels | 4-6-2, driving 1.87 m, leading 0.95, trailing 1.21 | 4-6-2, driving 2.03 m, leading 0.97, trailing 1.12 |
| Length, weight | 21.4 m, 88 t without tender | 21.6 m, 168 t with tender |
| Cylinders | four, compound: two large outside, two under the smokebox, all on the middle axle | three; those outside are behind the skirt |
| Best known for | Rheingold express | 203 km/h, 3 July 1938, the record for steam |
| In the game | 150 kN, 1,350 kW, 120 km/h, £21,000 and plans £20,000 | 160 kN, 2,150 kW, 160 km/h, £32,000 and plans £45,000 |

- **Scale:** 4.4 units a metre in height and width, lengths pressed to about 0.66, as the 01.
- **What makes them known at a glance.** S 3/6: the pointed smokebox door with a lamp on it, two flat domes close together, a tall chimney with a wide black lip, white-lined green, a cab with a wedge front, lined cylinder casings, high running plate. Mallard: the black wedge that bends back in a parabola with a white and red line, the wing-shaped skirts, the double chimney with the chime whistle before it, claret wheels, L N E R in gold.
- **Rounds of looking:** 1. both too bright and minty, roof vents glaring, domes like mushrooms, tail rods of brass, number plate unreadable, skirt lost against the casing; 2. seams of Mallard now two pixels, now none (put on the pixel grid), name too small, handrail broken; 3. number plate a yellow slab (now dark, digits set apart), sloping plate by the smokebox too thin, skirt too low over the leading wheels, an orange pipe under it; 4. white bands too thick at 2x.
- **Lines one pixel wide** stay one pixel side on when their middle lies on an eighth of a unit (x.125, x.375 …).
- **Thrift** (`data/stock.json`): what an engine burns for the same work, 1 if absent.
- **Earnings a day, the engine's price left out** (the figures in §71 had it in, spread over 60 days), flat line of 210 tiles, two villages of 80 houses, four coaches: tank £1,505, Terrier £1,064, 4-4-0 £1,503, Single £1,488, S 3/6 £1,728, 01 £1,786, Mallard £1,800; two coaches: £807, £617, £846, £851, £929, £883, £891. At 60 tiles with four: £292, £229, £261, £215, £231, £197, £185. So the big engines need distance and full trains; the small ones stay the best on short lines.
- **Measured** (Node, one engine's gear at 4x): S 3/6 3.7 ms, Mallard 4.0, the 01 4.2. The finer atlas is 2.8 MB (was 1.5), fetched only when 2x or the store is first shown; the main atlas 4.6 MB (was 3.9). Not measured on a real phone.
- **Headings.** All 64 stay for now: the finer atlas is not in the start. V8 adds every other engine and wagon, so there it must become fewer headings, or a file per vehicle.

## 73. The other four engines (23 Dec 2026, step V8a)
The tank engine, 4-4-0, 0-6-0 and 2-8-0, drawn anew in the style of §68, each one recipe for 1x, 2x, 4x and the store.
- **After real ones,** looked at only, nothing copied: a Great Western 2-4-2 tank, also the Lancashire & Yorkshire's 2-4-2 tank 1051 (photograph on commons.wikimedia.org, BASA-3K-7-518-6); the Midland 1000 class compound; the Caledonian 812 class, of which 828 is left; the Prussian G 8.2, also the Great Central's 8K 63601 (photograph on commons.wikimedia.org, "GCR O4 63601 at Doncaster Works"). For the Midland, the Caledonian and the Prussian engine no photograph could be fetched (the site limited downloads), so those are drawn from what is known of them; worth a look beside photographs later.
- **What makes them known.** Tank: brass dome and valve cover, copper cap, deep green, G W R on the tanks. 4-4-0: crimson lake with yellow lines, square-shouldered firebox, two brass-beaded splashers, 1000 large on the tender. 0-6-0: blue with white lines, crimson frames, tall chimney, air pump, C R on the tender. 2-8-0: black without a line, red wheels and frames, three domes, feedwater heater and pump, rivets, tender on two bogies.
- **Rounds of looking:** 1. number plates unreadable, a sandbox whose lining read as a G, pink boiler, bands too heavy, splashers a tangle of lines, a black block over the cylinder; 2. blue one's double white bands too loud, pale greens and blues, black engine grey in the sun, a lined beam on an unlined engine; 3. cab roofs thinner than half a unit broke up at 1x and looked like coal, sides nearly black at 1x, tender numbers only dots at 2x, bands two pixels wide.
- **2x without a file.** `render/finesprites.js` keeps sprites for both zooms, at 64 headings (2x) and 128 (4x), in the same 48 MB; the store asks for them too. Before 4x is ready the 2x one is shown, if there is one.
- **Measured.** Download: pictures 7.4 MB before, 4.5 MB now. One body at 2x: 3 to 10 ms a heading (20 to 110 ms the first), 33 to 75 KB; at 4x 20 to 70 ms, 120 to 285 KB. Gear at 4x (Node): tank 1.7 ms, 4-4-0 2.2, 0-6-0 1.7, 2-8-0 2.0 (the 01: 3.4). A frame at 4x in the full check, other checks running beside it: 5.2 ms with one 01, 10.7 with four, 13 at night, 2.1 at 2x. Not measured on a real phone.
- **Benchmark** (draw p95 at 1x, ½, ¼): 2.5/2.3/4.5 ms, against a stored baseline of 3.2/3.1/6.4; 60 fps at each, the map 47.

## 74. The wagons (23 Dec 2026, step V8b)
All ten wagons, the wood, coal and ore on them and the crew's trolley in the style of §68, one recipe each for 1x, 2x, 4x and the store.
- **After real ones,** looked at only, nothing copied: Didcot's Dean coaches (didcotrailwaycentre.org.uk: third No. 1941, four-wheel third No. 975); a bogie bolster wagon (commons.wikimedia.org, B928135); a British Railways steel hopper and the North Eastern's 20-ton hopper 4551 (collection.sciencemuseumgroup.org.uk). Of the last only the description was found, no photograph of the wooden wagon itself; worth a look later.
- **Parts.** `models/wagons/under.js` wheels, frames, bogies, trusses, letters; `side.js` panelled coach sides, roofs, lamps, doors, ends. Coach wheels are discs of wood, wagon wheels have spokes. Loads and the trolley move in four steps: `detailOf(name, ph)` in `models/detailed.js` names the sprite of a step.
- **Rounds of looking** (five): 1. too little cream, windows low, too much gold; 2. rails through letters, footboards hiding the wheels, roofs glaring; 3. red rivets on black, cream curtains lost on cream, mirrored letters inside the hoppers; 4. at 2x red panes for glass, baulks bright red, the crane's jib broken; 5. the trolley too thin at 4x.
- **Learned.** Letters start on a quarter unit, or their strokes come out uneven. Sizes count in steps of the voxel (0.25 at 4x, 0.5 at 1x): between two steps nothing changes. A pane's rounded corner needs 4x; at 2x it eats the glass.
- **Measured.** Pictures to download: 4.48 MB, 4.38 before. Sprites kept with four trains in view: 21 MB, 8.6 before, of at most 48. One body at 2x 3 to 13 ms, at 4x 15 to 33 ms a heading; the first of a kind up to 0.14 and 0.42 s, in the worker. A frame at 4x with two trains 6.8 to 7.2 ms, 6 before (one run read 11 for the coaches, its repeat 6.8); 2x and 1x the same as before. Not measured: a curve, a real phone.
- **Benchmark** (draw p95 at 1x, ½, ¼): 2.5/2.6/3.9 ms, last time 2.5/2.3/4.5, stored baseline 3.2/3.1/6.4; 60 fps at each, the map 48.

## 75. Houses, town and farm (23 Dec 2026, step V9a)
Six cottages, four houses, two inns, four terraces, four shops, six blocks, two churches, the town hall, three farmhouses, two barns and the fences in the style of §68; one recipe each for 1x, 2x and 4x, in three dresses.
- **After real ones.** Features read up and checked against, nothing copied: terraces with polychrome brick, dentilled cornices, ridge cresting and stacks with clay pots (buildingsofireland.ie, survey of Rathdown Road, Dublin); bay windows and sashes of four or six panes (savills.co.uk, key features of a Victorian house); bargeboards (Croydon's Local Heritage Area glossary); shop fronts framed by pilasters with console brackets, a fascia for the name, a cornice over it and a stallriser under the glass (shop front guides of Royal Greenwich, Bradford, Gravesham, Wiltshire). The guides were read as search summaries. Two photographs from that survey (Rathdown Road; Dorris Villa, Limerick) were laid beside the terraces and houses, looked at only: bays with their own roof, light dressings round windows, stacks on the party walls, coloured doors and railings agree. For shops, inns, churches and the town hall no photograph could be fetched (the site limited us).
- **How they are drawn.** At 1x and further out a building is in the land's chunk, as before. At 2x and 4x a chunk is shown bare (`BARE` in `render/terrain.js`: the land without fine buildings) and `render/buildings.js` puts sprites over it, made in two workers, with shadows as fine as the sprites. A chunk goes bare only when all its sprites at 2x are there; then come those for 4x, nearest first. While the view stands still, land, track and buildings are kept as one picture.
- **Parts:** `models/sites/parts.js` materials, roofs, windows; `walls.js`, `front.js`, `garden.js`; a building is mostly a list of them.
- **Rounds of looking:** 1. gables through roofs, one pot on a wide stack, letters mirrored, party walls of another brick; 2. identical neighbours (hence the dresses), a flag on the skylight; 3. shop names only strokes (now words), blank end walls (now advertisements), pavements striped with grass at 4x (too thin to lie over the land), and at 1x half of each window was frame, so towns went dark at night (now nearly all glass).
- **Learned.** What lies on the ground must be at least half a unit thick. At one pixel a unit a window is glass with one pale line.
- **Measured.** Download: code only, the pictures stay 4.48 MB. In a city at 4x (headless, other checks beside it): 0.6 ms a frame standing still (0.9 before), 6.1 moving (1.2 before); 2x moving 3.8 (0.9 before). 197 sprites, 27 MB of at most 40; one takes 0.13 to 0.25 s. Chunks 95 MB (83.5 before). Not measured on a real phone.
- **Benchmark** (draw p95 at 1x, ½, ¼): 2.9/2.3/4.4 ms, last time 2.5/2.6/3.9, stored baseline 3.2/3.1/6.4; 60 fps at each, the map 49. Over forty cities, old and new code after each other: 2.0/1.8/2.6 before, 2.0/1.6/2.4 now.

## 76. Stations and depots (23 Dec 2026, step V9b)
Every part of the halts, stations, junctions and grand stations, the footbridges, subway, concourse and both depots in the style of §68; one recipe each for 1x, 2x and 4x.
- **After real ones,** looked at only, nothing copied: survey photographs of Donabate, Malahide, Arklow and Killarney (buildingsofireland.ie): long low red or yellow brick, a gabled porch in the middle with open timberwork, chimney stacks along the ridge, pale quoins, dark grey slates, two-storey stone for a town. Cast-iron columns with spandrels under the canopies (victorianweb.org on Tynemouth; collection.sciencemuseumgroup.org.uk on Nine Elms). Ridge ventilators and arched windows on engine sheds (historicengland.org.uk, Ridge Locomotive Shed; Echuca, vhd.heritagecouncil.vic.gov.au). These last were read as search summaries. No photograph of a grand station was laid beside ours.
- **Changed after the photographs:** chimneys on the middle bays too; long roofs had been bare.
- **How they are drawn.** `models/stations/index.js` lists the parts; nothing is baked. At 1x a sprite is made on the page when first seen, at 2x and 4x in the worker, 2x first. `render/stationparts.js` draws them: platforms, then shadows, then what stands on them, nearest first. Parts run on into the next tile and are cut at the edge, so that no seam shows. Standing still, they are kept in the picture of the land.
- **Rounds of looking:** 1. mirrored letters, blank gables, seams between tiles, dark roofs; 2. a gap beside the tower, thin copings at 1x; 3. a gable over the tower's face, a hall roof too dark, footbridges a dark lump at 1x, dark clocks at night, lamps dulled by the glass, bare roofs. A test found two more: roof boards and the posts of name boards missing at 1x.
- **Learned.** Glass over a lamp must let its exact colour through, or it doesn't shine. What is thinner than half a unit may vanish at 1x: compare the outlines at 1x and 2x in a test.
- **Faster:** shadows and glass are drawn along their filled stretches only, about ten times faster for shadows; trains and houses gain too.
- **Measured.** Download: pictures 4.38 MB, 4.67 before. Grand station with others in view: 223 sprites, 14 MB of at most 48, 25 to 40 ms each in the worker. Not measured on a real phone.
- **Benchmark** (draw p50 at 1x, ½, ¼, old and new code in turn, the runs spread out): 1.6/1.6/2.0 and 1.6/1.8/1.9 ms now, 1.5/1.5/2.0 before; p95 2.5 to 3.0, 3.1 to 4.9 and 4.3 now, 2.6/3.1/5.5 before; 60 fps. p95 differs by a third between runs of the same code, so a change under 10 % can't be proved with it. A grand station with eight trains, p50 at 2x, 1x, ½, ¼: 4.9/5.1/5.4/4.3 now, 7.5/4.9/5.0/4.2 before; p95 at 2x 13.8 to 22.6 now, 16.1 to 18.0 before.

## 77. The works (23 Dec 2026, step V9c)
The buildings of the sawmill, workshop, coal mine, iron mine and ironworks in the style of §68; one recipe each for 1x, 2x and 4x. What moves in them is V9d.
- **After real ones,** nothing copied. Read about: winding houses of brick with pale quoins and headframes of heavy timber with back stays over a walled shaft (historicengland.org.uk: Pleasley, Newbury, Caphouse, Bestwood; Bowen Consolidated, apps.des.qld.gov.au); three stoves to a furnace, an open casting house with sand beds, an inclined skip hoist, a blowing engine's house beside it (blastfurnace.lithgow.com; Carnforth and Replogle, sites.google.com; Blists Hill, gracesguide.co.uk; Sirhowy, blaenau-gwent.gov.uk); sawmills open to the yard with rails for the trunk and the engine in a house of its own (historicengland.org.uk: Castle Howard, Wraxall). Looked at survey photographs of Mardyke and Lisnamrock collieries, Shallee and Allihies mines (buildingsofireland.ie): tapering chimneys with a modest cap, often on a square or wider foot, and rough coursed stone. No photograph of an ironworks or sawmill was found there.
- **Parts.** A whole ironworks at 4 pixels a unit would be a grid of about a gigabyte, so a works is a list of parts (`models/sites/works/index.js`): each has a recipe in the site's frame, a rectangle of the site's tiles that own its pixels, and a sprite of its own; no grid is over 25 million cells. `thingsOf` (render/objects.js) puts them on the map, turned with the site. The sim and saves know nothing of it.
- **Rounds of looking:** 1. name boards behind the gutters, the cliff's end a flat striped slab, names a dash at 1x; 2. in the game: floors less than half a unit thick with the yard showing through in stripes, a hut on bare poles; 3. a shadow twice as dark in one place, mines dark at night (lamps added on headframe, bunkers and boilers), no handrails at 1x. A test found the trestle's handrail in the way of the tubs.
- **Shadows fall once.** A chunk with only the shadow of a building on it kept its usual image, shadow included, and got the shadow of the sprite as well. Such a chunk now goes over to its bare image too (`NEAR` in render/buildings.js). Houses could have had it too, only smaller.
- **Measured.** All five works in both turns at 2x and 4x: 92 sprites, 22 MB of at most 40, 0.3 s each at most in the worker here. The download stays 4.38 MB of pictures. The ironworks in view, drawing standing still and moving, 1x/2x/4x: 1.6 to 2.4, 0.5 to 0.7 and 0.5 to 0.7 ms still, up to 2.2 ms moving; before 1.4 to 1.8, 0.5 to 0.6 and 0.5 to 0.7, up to 1.9. Not measured on a real phone.
- **Benchmark** (draw p50 at 1x, ½, ¼, old and new code in turn, twice each): 2.2/2.5/3.0 and 2.4/2.6/3.2 ms now, 2.4/2.5/3.2 and 2.4/2.5/3.1 before; 60 fps. The machine was slower than for §76, for both.
- **A flick on a slow device.** The view was only thrown when the last move had been handled less than 60 ms before the finger lifted, so one slow frame lost it. It now goes by the time of the touch itself.

## 78. Machinery and what stands beside the track (23 Dec 2026, step V9d)
All that moves at the works, the yards' machines, water towers and coal stages in the style of §68; one recipe each for 1x, 2x and 4x.
- **After real ones,** nothing copied. Water towers: an iron tank on a stone or brick base, an arm with a counterweight and ball finial, a leather hose (Haltwhistle, historicengland.org.uk 1156353; photos of Athboy, Enfield, Dunboyne, Athlone and Dromod, and the text on Sheriff Street, buildingsofireland.ie). Saw pits: the top sawyer guides, the bottom one pulls down; a handle on top, a box below, no frame (en.wikipedia.org: Saw pit, Whipsaw). Tubs tipped into chutes over wagons (wikipedia.org: Tipple). Travelling cranes with trussed girders (Spotswood, collections.museumsvictoria.com.au 399097; Craven Brothers 1904, collection.sciencemuseumgroup.org.uk co8405301). No good source or photo of a crane for timber was found, so ours is a mix of those.
- **How it works.** `models/machines.js` lists them. What stands still (gallery, crane rails, pit, conveyors, piles, towers) goes into the still picture like parts of stations (§76), with its shadow. What moves is a sprite for each step of its movement (4 to 16), baked for 1x and made on the device for 2x and 4x (`render/machines.js`); all steps are asked for as soon as it is in sight, the one on the screen first, and until it is there the nearest one shows. The chute's three tubes are sprites of their own at their own height, so they slide by the pixel. Ropes, falling coal and water are drawn at the size of the zoom.
- **Shadows** of what hangs or moves fall on the ground at its height's distance (`cast`), at 2x too.
- **Rounds of looking:** 1. on a sheet: legs like knotted sticks (now square posts, cut level), tank full of white water, spokes doubled into a blur, unreadable crane board; 2. in the game: belts with separate balls on them, a wrong wait in the scene that showed half-made machines; 3. men stepping off the log at the ends of the cut (shorter travel), the hose hanging into the coal so that no water was seen (arm raised).
- **Measured.** Making every step of every machine in one turn takes 2.1 s for 2x and 9.3 s for 4x and weighs 2.3 and 8.6 MB; one works needs a small part of it. The scene with all works and trains holds 32 MB of at most 48 (22 before). Coming close to the mine with its train, all is sharp after 7.2 s, was 5.6 (trains included; the scene waits for spare steps too). The mine in view at 1x/2x/4x: 2.5/0.8/0.7 ms standing still, 2.8/1.9/3.9 moving; before 1.8/0.6/0.7 and 1.6/2.1/3.3. Pictures to download 4.40 MB (4.38). Not measured on a real phone.
- **Benchmark** (draw p50 at 1x, ½, ¼): 2.3/2.4/2.7 ms, old code just before 2.2/2.3/2.8; 60 fps.

## 79. Farms at work (23 Dec 2026, step V10)
Every farm works its two fields through the year with steam machines. Decoration only: no money, no goods, nothing saved, and the game's results stay the same (test).
- **The year.** One field bears corn, the other grass, and they change places each year. Corn: drilled in spring, green, turning, cut and threshed in high summer, straw carted, then stubble. Grass: flowers, mown, hay dries in swaths and is carted, regrowth, ploughed in autumn. Each farm has its own days and hours. Machines leave their stand in the yard in the morning and are home by about nine in the evening. Tracks laid through a field take that ground from it; the rest is worked on.
- **After real ones,** nothing copied. By 1870 steam ploughing was usually done with a cable between two engines (merl.reading.ac.uk: John Fowler; steamscenes.org.uk); an engine that pulls the plough over the land came with the prairie engines, ten furrows at a time in Alberta in 1900 (farmcollector.com: Steam plowing). We take the pulling engine: it is what was asked for, and it reads at once. The combine follows George Berry's of 1886, which drove itself, burned its own straw and had a header of 22 and later 40 feet (inventionandtech.com/landmark_landing/87017, asabe.org: First Self-Propelled Combine). The order of the work: foxearth.org.uk (The Farmer's Year). Photos of the machines could not be had this time: the picture server refused after too many requests, so the machines are drawn from descriptions and from what is known of such makes, not compared side by side with photos.
- **How it works.** `render/farms/plan.js` works out from the map, the farm's number and the tick where each machine is and how far each job has come. `patch.js` draws a field from cells of half a unit that have a height, so corn stands up, a cut edge shows and swaths lie on the stubble; behind a machine only the changed bit is drawn again. `cover.js` says what a cell looks like. Working out a farm and changing a field's season are cut into pieces of about a millisecond, so no frame waits for them. Zoomed out the fields follow every 8 ticks, at 1x every 3.
- **Machines** (`models/farm/`): traction engine, combine, gang plough, seed drill, mower, waggon with hay loader in four loads of hay and of straw. Bodies on the device at 64 and 128 headings with live wheels, reel, belts and flywheel, like the locomotives; 1x baked at 32 headings. Smoke, chaff and dust go with the trains' steam.
- **Rounds of looking:** 1. machines threw no shadow of their wheels and seemed to float (a hidden hoop in each rim), the combine's boards too busy, the engine's smokebox door a white square; 2. in the game: a tile of the old field showed through at a field's corner (the clipping of a picture's rows was wrong), ripening in hard green and gold patches (now a colour between them), shadows that did not fall on standing corn, stands too close to each other; 3. farmhands with straw hats looked fair-haired (brims and bands), a cream lump on the mower, letters on the combine half hidden.
- **Measured.** 50 farms in view, all at the harvest at once (this map's farms taken ten times over, 80 machines at work): 0.5 to 1.4 ms a frame to keep them up to date; a whole frame takes 3.4 to 3.8 ms at 1x and 3 ms at half; at 2x 11 ms, p95 15 to 17, where 50 farms could never fit in one view. They hold 31 to 57 MB then; in play at most 24 MB beyond what is in sight. The atlas (pictures and list) grew from 4.40 to 4.96 MB.
- **Benchmark** (draw p50 at 1x, ½, ¼): 2.3/2.6/3.3 ms, old code just before 2.4/2.5/3.0; 60 fps. While flying over the map the slowest one in twenty frames at ½ takes about 8 ms, was 5 to 6: that is new farms being worked out Not measured on a real phone.

## 80. Improved lighting, experimental (23 Dec 2026, step V11)
A switch in Settings, off by default. Off, the game is the same to the pixel (twelve pictures, by day and night, compared with the version before; the scene checks it each time). On, WebGL2 lights the finished frame.
- **Research.** Graveyard Keeper (gamedeveloper.com, "How the graphics effects are made"): the light of the sky gets darker and bluer at night, about ten colour tables a day, shadows of the sun and the three nearest lamps, light mist that leaves the high parts free; its shadows are shapes set by hand for each object, and long things look wrong. "Next-gen pixel art" (80.lv): surfaces with directions, and shadows that must meet the feet. Contact shadows (threepipe.org, and a gist by h3r2tic): a ray towards the light through the depths of the picture; more steps cost more, and what is outside the picture casts nothing. The Siege and the Sandfox (gamedeveloper.com): few clear angles suit pixel art better than smooth ones. WebKit and Firefox bug reports: how fast pictures get to the graphics card differs much by device.
- **What we have that they lack:** a depth for every pixel, from which its exact place and the direction of its surface follow. So nothing is drawn or set by hand, and everything that is in the picture casts and catches light: trains, farm machines, trees, bridges.
- **Chosen:** long shadows that go round with the sun (right in the morning, left in the evening; the moon at night), sun and shade on walls and roofs for the hour, darker corners and feet, windows, lamps and fires that light the walls and the ground near them, with small halos, water that mirrors what stands behind it, morning mist in low land, thin shadows of clouds, warmer and cooler colours by the hour. **Left out:** sunbeams (nothing for them to fall through in this view), smooth glow over the whole picture (makes pixels soft), shadows cast by lamps (cost).
- **How it works** (`render/sunlight/`). `sky.js`: where the sun is and its colours. `lamps.js`: finds what shines by its exact colour, as `render/light.js` does, and makes lamps of it with a place in the world; marks pixels in their alpha (as they are, water). `shaders.js`: three passes: shadows of the hills over a piece of the height map, when the sun or the land changed; the lamps, added up; the picture. `index.js`: textures, fallback. The land is asked for without its own shadows (`sunless`), and `frame.shadow` does nothing.
- **Crisp.** One result a frame pixel, never a mix of neighbours; soft edges are dithered in steps with the art's own pattern.
- **Fallback.** No WebGL2, only software for it, or the graphics card is taken away while playing: the usual light, and the land with its shadows; a message says so when the switch is turned on. Under 38 frames a second for 4 seconds it looks at fewer places on the way to the sun and in corners.
- **Rounds of looking:** 1. red walls glowed, lamps burnt out to yellow, noon was brighter than the art, dots on level ground; 2. shadows of clouds far too heavy and grainy at 1/2 and 1/4, evening grey, a grid over the ground at 2x and 4x (enlarged land had one depth for 4 x 4 pixels; each row has its own now), engine lamps lit nothing; 3. evening red again a little strong, night too light and green.
- **Measured** (640 x 400 game pixels, night). In the game's own thread: 1.3 to 1.5 ms for finding the lamps, against 1.2 to 1.4 ms for the usual night light it replaces; then 2 MB goes to the graphics card. The test machine has no graphics card: with the shaders in software a frame takes 85 to 115 ms, against 3 to 5 ms with the switch off, which says little about a phone. **Not measured on a real phone.** By day the usual picture costs nothing for light, so there the switch adds the whole of it; it also redraws on every step of the game, as the clouds move.
- **The four engines at 4x at night** (from V6b): of the 17 ms the light was 1.2 ms, so it is not the light; the rest goes to M2.
- **Benchmark** with the switch off (draw p50 at 1x, ½, ¼): 2.3/2.6/3.2 ms, old code just before 2.2/2.9/3.0; 60 fps. Nothing extra to download but 23 KB of code.
- Known limits: (a thing outside the picture cast no shadow into it until P2, §107); one seen from the front is taken to be about 34 units deep.
- Tests sunlight; scenes sunlight (`VIEWS=town,lake`: only those), sunswitch.

## 81. Trees and undergrowth (23 Dec 2026, step V12a)
Twelve kinds of tree (a thorn and dead trees among them) and eight of undergrowth, drawn at 1, 2 and 4 pixels a unit from one recipe each.
- **Research.** Pixel foliage (slynyrd.com, Pixelblog 15 "Plant life" and 44 "Top down trees"): build a crown from repeated bundles of leaves in light, middle and dark, layered by the light; four or five colours a bundle; clusters of like shape and size, for too much variation reads as noise; no stray pixels where bundles meet. Clip Studio's tips (tips.clip-studio.com, 7598): the dark silhouette first, then the middle tones, light near the top, gaps between the clusters. Trees (woodlandtrust.org.uk, "Winter tree identification" and its A-Z; summaries of discoverwildlife.com and gardenersworld.com): an oak has a broad crown on sturdy low limbs; a birch is tall and thin with drooping twigs, white bark with dark diamonds, black at its foot; a willow leans, silvery; a Lombardy poplar is a spire; a Scots pine is open and blue-green on a trunk that is orange higher up; a larch is a light cone. Only two of the pages could be read in full; no photos could be fetched, so the shapes come from descriptions.
- **How they are drawn** (`render/foliage.js`). Not from voxels but from clumps of leaves and round limbs, each an exact shape with its own depth. Light falls on the crown as a whole, on each clump and less into what stands behind another; the rim of a clump is cut into leaves; a clump that hangs over another darkens it. Twigs thinner than a pixel are left out. 2 to 13 ms a tree.
- **Recipes** (`models/scenery/plants.js`, colours in `leaves.js`, numbered looks in `looks.js`): six looks of each tree (three ages, two shapes, each turned its own way).
- **What grows where** (`render/woods.js`): from the map alone. Willows and poplars within two tiles of water, reeds in beds along it; birches and gorse high up and near sand; woods of beech, of oak and mixed, of spruce, pine and larch in stretches; lone old oaks in meadows; chestnuts and apples by houses; young trees, brambles and ferns along a wood's edge; stumps near works and farms; hedges between field and meadow; orchards in rows by farms and villages.
- **At 2x and 4x** (`render/greenery.js`): sprites by the buildings' two workers, over images of the land without trees. They have a layer of their own that moves along with the view, so that only what comes into sight is drawn.
- **Rounds of looking:** 1. crowns like bunches of balls, pine a lollipop, birch hidden behind its own dark trunk; 2. twigs were dark lines at 1x, birch thin, stump without a cut face; 3. in the land: yellow birches orange, reeds everywhere at even distances, oaks too wide. With the improved lighting on: long shadows and light on the crowns, nothing to change.
- **Measured** (old code beside it, means of two or three runs): draw p50 at 1x, ½, ¼ 2.1/2.4/3.0 ms against 2.2/2.5/3.1; 60 fps; a chunk 20.9/17.2/13.2 ms against 21.1/16.4/12.5. In the densest wood while the view moves: 2.7 ms at 2x and 2.2 at 4x, against 1.4 and 1.1. Sprites of trees and houses together 11 MB of the 40 allowed. The code grew by 44 KB; nothing else to download. A chunk worker needs 0.15 s longer to start.

## 82. The player's report on rails and zooming (23 Dec 2026; steps R1 to R3 and V12b)
### 82.1 Building rails: what the survey found (R1, 23 Dec 2026)
A test player (`tests/sim/railplayer.js`) builds with every tool, with the calls and sentences of the buttons. `railjudge.js` says of each answer: built as asked, refused rightly, or wrong. The cases: `railcases.js` (lands made for it, every combination), `railmaps.js` (1,080 random lines with the Pieces tool, 1,440 finger strokes, 391 routes, on six made worlds; 120 yards on 24). `node tools/rails.js` counts them all (about a minute; `--say turn-side 10` gives examples). The scene `rails` presses the real buttons by touch and gets the same answers.

110,663 cases: 30,305 built, 7,694 rightly refused, 72,664 wrong. The groups are not equally big, so the total says little; the random lines say most: **of 12,564 random presses 56 % went wrong.** Strokes: 21 % wrong. Routes: 1 %. Junction layouts and turning loops on level track, and depots: none.

| Fault | Step | Times | In random presses | What happens |
|---|---|---|---|---|
| slope-turn | R2 | 14,041 | 1,881 | A slope chosen for a turn is dropped without a word: the turn lies level |
| slope-diagonal | R2 | 4,570 | 1,858 | No slope on a slanting straight |
| turn-side | R2 | 7,495 | 1,583 | From a slanting line one turn only; of the 60 level pieces at the end of a line on level land 16 are off |
| slope-joint | R2 | 1,443 | 55 | No switch, crossing or junction layout on track that slopes; a slope chosen for a branch is dropped |
| height-near | R2 | 154 | | Track a quarter level too high or low can't meet: nothing evens it out |
| line-land | R2 | 28 | | Draw gives up on a line over land |
| line-join | R2 | 12 | | A stroke ends on track at another height and turns or slants on the way: "can't meet" |
| half-way | R2 | 10 | 2 | Half-way over a slanting crossing the plan is red until one more piece |
| untrue | R2 | 4 | 4 | Track at another height is called "That turn isn't possible from here" (also when you choose a slope and walk over level track) |
| water-ahead | R3 | 13,244 | 759 | Track stops at water: "bridges come later", though they are there |
| bank-low | R3 | 5,607 | 519 | From a bank less than a level above the water no bridge starts: "No gap to bridge". Low banks are common on most maps |
| water-wide | R3 | 4,051 | 163 | Wider than the longest bridge (24; steel 40; a slanting one gets half as far) |
| bank-high | R3 | 4,921 | 33 | No bridge to a bank one level lower, or two higher: it only ends where the land is less than a level under the deck, or at most one above it |
| span-slope | R3 | 14,208 | | A slanting bridge or tunnel can't slope |
| bank-earth | R3 | 275 | 128 | Earthworks beside water reach into it |
| station-slope | R3 | 2,232 | | No station on a slope |
| line-water | R3 | 191 | | Draw puts a curve over water, where only a straight bridge can be, and gives up |
| yard-height | R3 | 91 | | Level track from three tiles beside a yard is refused; it only works from the row itself or along with the land |
| line-red | R3 | 51 | | Draw or Route gives a line that can't be built (mostly earthworks into water) |
| line-house | R3 | 28 | | Draw gives up at a village house; the Pieces tool takes it down for a price |
| station-short | R3 | 8 | | One straight tile between curves is not made longer |

**The sentences.** For 29,873 refusals the sentence is untrue or tells the wrong thing: the turn, "No gap to bridge" at a river, "bridges come later", "No heights work along that line", "no curves" for a slanting straight. For 47,968 it doesn't say what to do. On a phone a button that is off says nothing at all: only the keyboard gives the sentence. Mended in R1: a sentence stayed for four seconds and hid the reason of the next press.

**The tests.** `rails1.test.js` has a small case for each fault, which must fail until it is mended and then says so. `rails2` and `rails3` run a short survey and compare with `railrecord.json`: nothing may get worse. After mending: `node tools/rails.js --record`.

Judged as rightly refused, so not in the table: track through churches, farms and yards, earthworks that would undermine houses or other track, water without a far bank, strokes that end in water.
### 82.2 Zooming
A train suddenly grows when its detailed model comes in. Up to 1x baked sprites are shown, from 2x sprites made on the device (`render/trains.js`), for some engines from another recipe (`express.js` and `dr01.js`), and until the fine one is ready the coarse one stays, enlarged. The player's idea, which V12b follows: only the detailed models, with the smaller sizes made from them; also for tractors, stations and houses.

### 82.3 Rails seen through trees and buildings (the player's wish, 23 Dec 2026; step R4)
While a rail building tool is in hand, track that lies behind trees or buildings shows through them as lines, so you can see where your rails run and where they can be joined. On from the start, with a switch in Settings.
- Only the hidden parts get lines: both rails as thin lines in a light colour that reads on dark trees and on roofs; track in full view stays as it is. The ghost already has such an outline (`xray` in `render/frame.js`); track that is built has none.
- It is there with the tools that work on rails: Pieces, Draw, Route, Junctions, stations, Depot, Signals, Demolish. With the tool put away the lines go.
- Off means: exactly the picture as it is today.

## 83. Turns and slopes (23 Dec 2026, step R2)
**One press** (`sim/build/press.js`). A button says where the line turns and how it should climb; the tool lays what a sensible builder would, and the status line says so: a short straight first where the grid needs one (both turns from every open end; Back takes both away), on over a crossing until it is whole, rising or falling in the last pieces to meet other track, keeping to the slope of track that is there. The plan keeps the press, not the pieces, so it can be laid again elsewhere.

**Slopes.** Every piece can climb, turns and slanting ones a quarter level, straights along the grid two. Slanting bridges and tunnels too. The slopes are in view all the time: Land (follows the ground, the new default; no fall just before water), Down, Level, Up; a second tap on Down or Up is steep; G goes round. Draw, Route and the Junctions tool use the same slopes. Saves need nothing new: the heights at tile sides were always stored.

**Switches and crossings on a slope** (`apart` in `sim/track/track.js`): pieces that share a side have one height there and far ends at most half a level apart; crossing lines may differ an eighth of a level in the middle. Junction layouts lie in the slope of their line, except the fly-over and the turning loop, which ask for level track.

**Drawing.** Where tracks share a tile one lies a little lower. Its rails and sleepers now still go over the other's stones and bank (`OVER` in `render/track.js`, also at 4x). Chunks are combined by depth, so all of them must agree on what is on top: a first pass over those tiles, past the chunk's edge, settles it. A chunk full of crossings takes 5.8 ms instead of 5.5.

**The survey after R2** (`node tools/rails.js`; there are more cases than in R1, as lines that stopped before now go on): 137,919 cases: 88,743 built, 10,584 rightly refused, 38,592 wrong. Of 17,476 random presses 18 % went wrong (56 % in R1), of the strokes 10 % (21 %). What is left:

| Fault | Step | Times | In random presses |
|---|---|---|---|
| water-ahead | R3 | 13,998 | 1,513 |
| bank-low | R3 | 8,324 | 1,060 |
| water-wide | R3 | 7,412 | 356 |
| bank-high | R3 | 5,900 | 52 |
| station-slope | R3 | 2,232 | |
| bank-earth | R3 | 484 | 231 |
| yard-height | R3 | 91 | |
| line-red | R3 | 80 | |
| line-water | R3 | 54 | |
| line-house | R3 | 8 | |
| station-short | R3 | 8 | |
| slope-joint | R3 (was R2) | 1 | 1 |

span-slope is gone, with the slopes on slanting pieces. Some faults of R3 come up more often than in R1 (bank-low, water-wide, bank-high, bank-earth, line-red): slanting spans and lines that used to fail earlier now get as far as the water or the earthworks. **Route beside water.** Track in a cut next to a river can only be reached straight on, over a bridge or through a tunnel: the search now knows that, and after a failed try it keeps away most from the tiles right beside the spot. Of 43 pairs of villages on twelve worlds all can be joined.

The one slope-joint left: a line that turns sharply back over its own switch, where the heights leave no room.

## 84. Over water and beside it (23 Dec 2026, step R3a)
**The bridge by itself** (`sim/build/crossing.js`). A straight at the water's edge lays the bridge a sensible builder would. It looks at the way ahead, up to three times the longest bridge, and weighs every landing place and slope by length, by how far the land there lies from the deck, and by the house that would have to go. The deck keeps half a level above the water and a level above land. From a low bank the first pieces climb (up to six); where the far bank lies lower or higher, the next piece of track gets a bank or a cutting. Wide water gets two or three spans with piers. The bridge button does the same near water. Just before water a line following the land rises to the height a bridge needs.

**Beside water** (`earth.js`). Earthworks used to be refused as soon as a corner of water, a building or other track would have to move. Now the slope may end there in a retaining wall: 8 levels beside water, 4 beside buildings, 2 beside track. Never a cutting below the water beside it: the line stays above it and says so.

**Draw and Route** use the same rules: deck heights, piers in wide water, houses taken down for a price (dear enough that a line goes round first), no heights below water. A stroke ending in water stops at the bank.

**What it looks like** (`render/walls.js`). A wall is drawn at the shoulder of the bed: coping, courses of blocks with sharp joints, dark and green at the water, a line of foam. Made land that is too steep for earth gets the same stone, two levels a tile beside water and three elsewhere. Without the grain of earth and grass the joints can be read at 2x and 4x. A chunk with a climbing line beside water takes 13 ms where the wide bank of earth took 18 to 21; planning a long stroke takes 49 ms (48 before).

**The survey after R3a** (all cases): water, banks, turns, hills, strokes, routes and random presses have no wrong refusal left: 0 of 54,912 cases at rivers, 1,440 beside banks, 1,500 turns, 2,688 on hills, 1,440 strokes, 391 routes and 16,020 random presses (18 % after R2, 56 % in R1). What is left is for R3b: station-slope (2,232), yard-height (83), station-short (8).

## 85. Stations where you want them (23 Dec 2026, step R3b)
**Laid level** (`sim/rail/levelplan.js`). Where a station can't stand because the line slopes or its straight is too short, the plan changes the line. It takes the height that disturbs the platforms' tiles least, and beyond them the line rises or falls back to its own height as steeply as it may. Too short a straight runs on past the line's end or into its curve; a small search then leads the line beyond back to itself, within 14 pieces. In line with or beside another station it takes that one's height. All of this happens on a view of the track, so the rest of the station planning (joining, second track, building, name) is the same code as for level track. One plan takes 0.2 to 0.9 ms.

**Doing it** (`sim/build/relay.js`). Track that only changes height stays where it is (`track.reheight`), with its wear and signals. The change of the line and the station are one entry in the undo list. No new state in the save.

**The tiles light up** (`ui/stationspots.js`). With a station tool in hand every tile where a tap gives a station shines gold, as the depot's circles do. They are asked a few per frame (3 ms) and remembered until track or stations change. For wood, coal and iron the row beside the yard is dashed as long as no track lies there. The ghost shows the relaid track in amber.

**Along a yard** (`press.js`) the track comes to the yard's height by itself, from five pieces before it. From too far below, the button says so.

**A trap found.** Workers load modules one after the other, so a circle of imports makes them wait for ever: the Route tool and the guided start stood still for a moment in this step. `workerimports.test.js` now fails on that.

**The survey after phase R** (`node tools/rails.js`, all cases): no known fault left in any group: turns, pairs, chains, rivers, hills, banks, stations, joints, layouts, strokes, routes, yards and random presses. In R1 56 % of the random presses went wrong. What is refused now is refused rightly: water without a far side, a line off the map, landmarks, a yard two levels up with three tiles to go.

**Benchmark at the end of phase R**, the code from before it on the same machine just before (draw p50 at 1x, half, quarter): 2.1/2.3/3.2 ms now, 2.2/2.6/3.4 then; 60 fps in both; a chunk 20.7/17.5/13.9 ms now, 17.8/17.6/13.9 then. With 100 trains: 57 to 60 fps, no slowed steps.

## 86. Rails seen through trees and buildings (23 Dec 2026, step R4)
**How** (`render/raillines.js`). With a rail tool in hand, the world view asks for the hidden pixels of the rails once the land, trees, buildings and stations are drawn: it goes along the curve of each rail in sight and compares its depth with what the picture has there; anything 8 or more nearer hides it. The lines are painted when the light of the hour is on the picture, so they are as clear by night, and marked for the improved lighting to leave alone. A pixel that something moving has covered since is left out, so a train stays whole.

**The look**: both rails as warm white lines (1, 2 and 3 pixels thick at 1x, 2x and 4x) with a dark edge above and below, without which they were weak on pale stone; at half and quarter size one line along the middle.

**The switch** "While building: show rails behind trees and buildings" (`railLines` in the settings, on from the start; kept on the device, no change to saves).

**Cost** (scene `raillines`, along a line through a wood on a phone's screen, here on the test machine). Finding and painting the lines takes 0.11 ms of a frame of 4.4 ms at 2x, 0.05 of 2.8 at 1x, 0.16 of 4.3 at 4x and 0.02 of 2.4 to 2.8 further out: 1 to 4 %. Whole frames with and without them, by turns, differ by 0 to 0.2 ms, about as much as two runs do. The points of a chunk's rails are worked out once, about 3 ms a frame at most. Without a tool nothing runs.

## 87. No jump in size when zooming (24 Dec 2026, step V12b)
**What was wrong.** Between two zoom steps the frame is drawn at the lower one and enlarged (at 3x: a frame of 2 pixels a unit), but trains, farm machines and station parts chose their sprite by the zoom. So a sprite of 4 pixels a unit landed in a frame of 2, twice too large: all through each glide between 2x and 4x, and for good after a pinch that stopped there. Measured on a combine: 43.5 units long at 2x, 86.5 on the way to 4x. Stations and machines did the same between 1x and 2x. Houses chose by the frame already. Besides that, trains at 1x came from other, simpler recipes, up to 2.25 units off and darker.

**What is done.**
- `cam.res`, the pixels a unit of the frame drawn now, decides for everything that is drawn.
- One source for every size. The atlas is baked from the detailed models: drawn at 2 pixels a unit with their gear, then halved (`render/lodmake.js`, `render/lod.js`): a pixel where at least half is covered, the nearest depth, the colour of the four closest to their mean. A light line that covers half a pixel fills it; without that, boiler bands and lining broke up into dots. Half and quarter size are made from the 1x sprites the same way on the device. `express.js` and every `*Small` recipe are gone.
- The next size is ready before it is needed: while the view rests (0.4 s) or only follows a train, and the land is done, the middle of the view is made one step finer. In a village 112 sprites for 2x are there before the first zoom, and all 206 with those for 4x before the second; before, they were asked for on arrival. The memory at the end is the same, 6.5 MB.
- Fences keep their rails at 1x; young thorns no longer hover there.

**Every model measured** (`node tools/sizes.js`, outline in units against 4x): at 2x all within 1; at 1x 19 of the 179 kinds of buildings, trees and machines more than 1 off when first measured, the most 1.75, by the one-pixel line round them. The test holds neighbouring sizes of trains to 1 unit and standing things to 1.5.

**A real zoom**, every picture measured, starting without finer sprites (scene `zoomsize`): the engine stays within 1 unit in length and height, by the wheel (35 pictures) and with two fingers on a phone (116 pictures).

**Cost.** Atlas 4,964,676 bytes before, 3,595,827 now (28 % less); in a village the page used 141 MB of JavaScript memory against 202. Frame rate 60 at every zoom, as before; drawing (p50, by turns with the old code on the same machine) 1.5/1.6/2.0 ms at 1x, half, quarter against 1.5/1.65/2.05; with 100 trains 2.4/3.0/3.7 against 2.7/3.6/4.9. Making a chunk of land at quarter size takes 12.7 ms in the workers against 11.4 (means of five short runs that spread from 10.9 to 13.7): 11 % more, a little over the limit of the step. It comes with the trunk of young thorns; why three thin lines cost that much is not known (their shadows are the same). Carried over to V12.

## 88. The land looks better (24 Dec 2026, step V12c)
**What was wrong**, seen in six views (meadow, hills, lake, river, village, works; scene `landlook`): every triangle of land had one flat shade; the shadow of a single level fell as squares; rivers and shores had teeth of one tile; at 2x and 4x the land was the 1x picture enlarged, noise and all; rocks were round lumps.

**Bent light** (`render/landblend.js`). The slope at each corner follows from its four neighbours, the light there from the slope, and between the corners it is mixed. Steep faces keep 55 % of their own flat light, stone-faced ones all. Shadows of the land begin 0.45 levels under the shadow's height and are full at 1.35 (`FAINT`, `FULL` in `terrainfx.js`).

**Wandering borders.** Wild grounds (grass, rock, sand, snow, earth, water) weigh in from the middles of the four nearest tiles, looked up a little to the side by two smooth noises. All from global places, so chunks agree (tested). Pixels too far from another ground are skipped by an exact bound.

**The land at 2x and 4x** (`render/fineland.js`). A chunk stays one pixel a unit, so the memory of the chunks doesn't grow. Its `wat` byte, zero for land until now, says how light the ground is there to a tenth of a step, without its grain. From the four nearest of these the finer picture knows the light in between, on a ramp with twice as many steps, and two grounds meet in a slanting line. Each ground adds its texture (`render/landtex.js`: tufts and flowers, slabs, ripples, pebbles, setts; a tile of 128 x 64 units that joins on all sides). Water does the same with the brightness of each of its eight pictures. The last picture is kept and moved along; only squares whose four values changed are drawn again.

**Rocks** (`render/boulder.js`): blocks cut by planes, so they have faces, with moss on top and cracks; one recipe for every size, through the sprite makers of the trees.

**Improved lighting** (`render/sunlight/shaders.js`): the land's slope comes from its corners, hill shadows in five steps, and near shadows are thrown only by what stands on the land.

**Cost**, by turns with the old code: 60 frames a second as before at 1x, 1/2 and 1/4; drawing p50 1.4/1.6/1.9 ms against 1.6/1.7/2.2. A chunk takes the workers 21.3/18.1/13.8 ms against 18.6/16.6/13.4 (at 1/4 no real difference, which also answers the item carried over from V12b: it lies within the spread). A frame at a lake, 1260 x 800: 2x 3.2 ms against 2.1 before, 4x 2.0 against 1.5, 1x the same.

## 89. People, animals and signals in detail (24 Dec 2026, step V12d)
**What was wrong** (scene `lifelook`: a crowd, signals, sheep, rabbits, a pond, a paid train): at 2x and 4x all that lives was the 1x sprite with large pixels, the "+£" was 50 pixels high at 4x, and the engine's smoke one white stain.

**Figures** (`models/life/`), in the detailed style, made by the sprite worker when first seen, with a shadow on the ground:
- `people.js`: the 24 passengers of the pixel art with the same clothes (`dressOf` serves both): frock coats with buttons and lapels, toppers, bowlers, caps, beards, sticks, bags; skirts with folds and a bustle, flowered hats, parasols. A stand and four steps of a walk, four headings.
- `animals.js`: sheep with locks of wool, grazing, walking and standing, rabbits, white ducks that dip their heads; eight headings, so they look where they go.
- `signal.js`: a tapered post on a stone foot, finial, ladder, lamp, an arm with a red and a green glass (the green one swings before the lamp as the arm rises), rod and weight; five steps from stop to go.

**Which is shown** (`render/life.js`): the finest there is; until it is made a walker stands, an arm shows its other end, and before that the 1x sprite. Animals are no longer part of the still picture of 2x and 4x, so the land isn't drawn again each time one moves.

**Smoke**: first the dark rim of the whole cloud, then puff by puff, so that it billows.

**Cost.** A frame of 1260 x 800 with sheep moving, view at rest: 2x 1.2 to 1.3 ms against 4.9 before, 4x 2.5 to 2.8 against 4.5. A full platform at 4x 1.0 to 1.5 ms at rest against 0.8, 5.5 to 7.3 while the view moves against 6.2 (two runs). A figure takes the worker some 8 ms, a sheep or signal up to 150; the scene's 254 sprites take 8 MB of the 48. The benchmark, one run each: draw p50 1.5/1.7/2.2 ms at 1x, 1/2 and 1/4 against 1.4/1.6/1.9 for the old code, 60 frames a second in both; the zooms it measures draw the same as before, so that is how far two runs differ. The atlas is the same to the byte. No save change.

## 90. Banks, walls and bridges in detail (24 Dec 2026, step V12e; end of phase V)
**What was wrong** (scene `banklook`: embankment, wall by the water, trestle, girder bridge, viaduct, steel arch, tunnel mouth, faced slope): at 2x and 4x all of it was one pixel a unit; ballast hung over the decks; a tunnel's mouth showed grass; a raised line ended in the air.

**Two ways to be finer.** An embankment is a ground of its own (`BANK_GROUND`), so `fineland.js` does it like the land, with a texture, for nothing. The rest is drawn by the chunk workers at 2 or 4 pixels a unit (`render/structures.js`) by the same code that puts it into a chunk image: a pen (`render/pen.js`) that takes world points and writes either into the chunk or into loose squares of 64 x 64 pixels, so that only squares with something in them take memory. The bare chunk image of those zooms leaves it out. The pieces are asked for before the bare image, so a bridge is never gone for a moment (tested), and one step of zoom ahead while the view rests; until then those of the other size show.

**Materials** (`render/surfaces.js`): blocks with a chiselled edge, some split in two; brick courses with soot; timber with a grain; plates with rivets. At 1x only the courses.

**The structures** (`render/bridges.js`, `portal.js`, `bufferstop.js`, `walls.js`): kerbs, planks and stringers, tied bents, gusset plates, cross girders, piers with caps and a green foot in the water, arches in rings of brick on stone imposts, string course and coping; a portal with wedge stones, pilasters and cornice, and what is seen inside it worked out along the line of sight; buffer stops with two buffers and struts. A beam is now four flat sides along its length instead of a row of small cubes: slanting ones no longer look like rope, and it is cheaper.

**Fields at 4x** (`render/farms/patch.js`): the chequer on slopes was a cell's own slope taken for an edge; rows of the old ground came through because the land has one depth for four rows of pixels.

**Cost.** A chunk full of track takes 14 to 15 ms against 17 to 19 before (Node, by turns), one of plain land the same 8 to 9. The finer pieces of an 8 tile bridge in a chunk take a worker about 15 to 65 ms at 2x and 45 to 180 at 4x. A frame of 1260 x 800 drawn whole, in several runs on a busy machine: 2x 3.9 to 5.5 ms against 2.9 to 4.0, 4x 3.0 to 5.3 against 2.6 to 3.7. Some 34 KB more code before compression. No save change.

**End of phase V, the benchmark** (new, the commit before, new again; same machine, by turns): 1x 60.6/60.6/60.4 frames a second, 1/2 60.3/60.3/60.0, 1/4 60.0/60.3/59.8; drawing p50 2.1/2.0/2.0, 2.5/2.3/2.5 and 2.7/2.7/2.9 ms. Against the end of phase C (`72cffc8`, run on this machine the same day; it, then now):

| zoom | frames a second | drawing p50, ms | drawing p95, ms | a chunk, ms | frames with land missing |
|---|---|---|---|---|---|
| 1x | 60.2, 60.4 | 2.2, 2.1 | 4.4, 3.9 | 16, 35 | 6 %, 29 % |
| 1/2 | 60.3, 60.0 | 2.2, 2.3 | 3.4, 7.0 | 11, 24 | 5 %, 3 % |
| 1/4 | 60.3, 60.3 | 2.2, 2.5 | 5.5, 8.9 | 11, 17 | 8 %, 22 % |

So all the work since then cost no frames, but a chunk of land takes one and a half to two times as long to make, and when the view moves fast some land comes later. V12e itself added nothing to that (the commit before: 32, 25 and 18 ms). Most of a chunk's time is the light on the land (`shadeAt`, a quarter) and the triangles; carried to M2. The saved baseline is left as it is.

**Seams.** Whatever a chunk draws of a bridge must be sampled at places fixed on the bridge, not from where the chunk begins (`along` in `solids`): otherwise neighbouring chunks differ by a few pixels at their border. Tested for every kind of bridge in both headings.

## 91. The year's colours (24 Dec 2026, step L1b)
**Steps.** The year has 24 steps of half a month (`stageOf` in `render/season.js`, 2.5 minutes at 1x). Grass has a ramp at eight moments of the year, the steps lie between them; embankments and the green of fields change by as much as the grass does. June to mid-July is exactly the look the game had. No step means summer: tests and bare images use that.

**No redrawing all at once.** At 2x and 4x the land's colours come from a table (`render/fineland.js`), so a new step changes the table and no chunk. At 1x and further out the images in view are asked for again behind all that is missing, and the old ones show until then. What changes the shape of things (shadows of bare trees, leaves on the ground) changes only four times a year (`SHAPES`). Measured with the view standing still on a wood: every chunk there within 0.8 s at 1/2, 0.3 s at 1x, 0.2 s at 2x, 0.1 s at 4x; no land missing; frames p95 3 to 5 ms.

**Trees** (`models/scenery/year.js`): each look has a state at each step: its leaves' ramp, how many hang there, blossom, fruit. Looks run a few weeks ahead of or behind each other. Falling leaves leave a crown leaf by leaf, not clump by clump. A bare crown is made from the same clumps: each is reached by a twig from the nearest wood, so boughs fork again and again. Twigs have no outline and are lighter than the trunk; with outlines a bare beech wood was a dark grey tangle. Steps in which a look is the same share a sprite. Until a new sprite is there, that of the step before shows.

**On the ground:** fallen leaves are a ground of their own (`LITTER`) drawn in patches under trees that shed; flowers in the grass have their months (`blooms` in `render/landtex.js`).

**Grass over moved earth** (`sim/regrow.js`): once a day from March to November a tile of bare earth turns green with a chance of 1 in 14 beside grass and 1 in 70 elsewhere, by a number made from place and day, so a loaded game goes on the same way and nothing new is saved. A tile whose ground was wild goes back to exactly that, and its edit leaves the save.

**Cost.** Benchmark of the new and the old version by turns, twice each: 60 frames a second in both at 1x, 1/2 and 1/4; a chunk at 1x 27, 27 ms against 29, 26; at 1/2 20, 21 against 23, 21; at 1/4 16, 16 against 16, 16. (At first a chunk took 44 ms at 1x: the workers made summer's trees at their start and then the season's, and looked for fallen leaves tree by tree without a table.)

## 92. Out of a jam by hand (24 Dec 2026, step V13)
**Reverse** (`Driving.reverse`): standing ready it turns at once, whatever is before it. On the move, or with its doors open, the wish is kept (`drive.turn`): regulator shut, full brake, and it turns when it stands and is ready. Asked again, or given steam, it goes on after all. The levers are at rest after turning.

**Passing a signal.** `Driving.heldBy` says which signal holds the train: a red one, or a one-way signal seen from behind, within braking distance (at least 3 tiles). `Driving.pass` writes that signal's key into `drive.pass`. In `claims.js` that one signal then counts as not there, so the train claims piece by piece, as on track without signals; nothing else is relaxed. That is why it still stops behind a train, never claims a piece another train has, throws no switch under a train and stops at the end of the track. Once past it, `pass` is 0 and `drive.sight` holds: 15 km/h (`SIGHT_KMH`) until a signal that lets it by, or until no other train is in its block. Turning or handing back ends the permission.

**The other trains** need no new rule: a block counts any train standing in it, however it got there, and path signals ask for the claimed pieces. Handed back, the train plans its route again and claims as usual.

**The cab** has a row with Reverse (with the direction) and, only while a signal holds the train, a red "Pass this signal" (P). Alerts in the list of trains have "Drive it out"; the Drive button in the panel of a train in trouble says so too.

**Save** v36: `drive` has `turn`, `pass`, `sight`. **Tests** `jams.test.js`: the known layouts that lock (one loop with path signals and 3 or 4 trains, one-way signals and 4) are cleared by a driver who only turns, passes and gives steam; six random layouts with all kinds of signal and a driver who passes at random, checked for touching trains twice a second, with a twin from a save. Changed with the wish: the test that Reverse is refused on the move now says it stops first and then turns.

**Cost.** Benchmark of the new and the old version by turns, three times each: 60 frames a second in both at 1x, 1/2 and 1/4; a chunk at 1x 32, 32, 36 ms against 29, 33, 35: level. Nothing about drawing changed.

## 93. Snow and ice (24 Dec 2026, step L1c)
**How much.** `render/snow.js` has two short tables by step of the year: how much snow lies (0.4, 0.85, 1, 1, 0.75, 0.3 from the first of December) and how much of the lakes is frozen (from the middle of December). `snowStep` makes one number of both; it is part of `shapeAt`, so bare images and the works at 2x and 4x are drawn anew only when it changes.

**Where.** `drift` is soft noise from a table, spread evenly over 0..1, so a cover of 0.4 whitens 40 % of the land. `depthAt` takes off what is trodden (lanes, streets, yards) or steep and adds for high land. The terrain picks the ground `snow` for such a pixel, which the closer zooms already know by its colours; ice is a ground of its own (13) with cracks. Banks, copings, bridge tops and fields ask the same function; in fields the furrows fill first and tall corn looks out.

**On what stands there.** Trees, rocks, houses, works, stations and depots are drawn once. Beside each pixel goes a byte: from how much snow it is white, and how light the snow is there (`byteOf`; from the way the surface faces, and whether it sees the sky). `white` colours a copy when snow falls or melts, so no sprite is ever made again for it.

**Map view.** Grass, woods, snow and ice go with the year. A new picture takes 0.4 to 0.7 s on the largest map, so it is made in slices of 4 ms while the last one shows: 1.9 s, no frame longer than 26 ms. The New game preview stays in summer.

**Light.** No colour of snow or ice is one that shines (test). At night it is blue and dark, with the pools of windows and fires on it; the improved lighting casts its shadows over it.

**Cost.** Benchmark in January of the old and the new version by turns, twice each: 59 to 61 frames a second in all, at 1x, 1/2 and 1/4. A chunk at 1x took 42 and 33 ms before, 44 and 47 after; its arithmetic was then cut, and a chunk by itself (three turns) takes 10, 10, 10 ms before and 11, 19, 10 after, on a machine that varies by as much. When snow falls or melts no land goes missing, the slowest frame of each of sixteen changes took 6 to 30 ms (half of them under 10), and the land in view is new within about half a second. Sprites keep one byte more a pixel, and a coloured copy while they are in use in winter. No save change.

**Tests** `snow.test.js`; scene `snow`. `seasons.test.js` now looks for fallen leaves at the end of November instead of in December, when snow covers them.

## 94. Weather (24 Dec 2026, step L2a)
**When.** `sim/weather.js`, pure: the year has 36 spells; `kindOf(seed, n)` says fair, dull, rain, snow or fog, with odds by season; `weatherAt(seed, tick)` gives numbers 0..1 for clouds, dullness, rain, snow, fog and wind, going over into the next spell in the last 30 % of each. It grows dull before anything falls and stops falling before it clears. Rain is snow from just before snow first lies until the thaw (§93). Over 40 years on three maps every kind comes, fair more than 40 % of the time and rain less than a third (test).

**Light.** A dull sky goes into the tables of the hour (§58): less light, and a grey haze that takes the strength out of colours, in 12 steps; windows and lamps shine as always. The improved lighting (§80) loses its sun, and so its shadows, and some colour.

**Fog** (`render/fog.js`). The place of every pixel follows from its depth, so fog lies by height above the average land around: crowns, towers and chimneys stand out of it. It drifts, in 20 dithered steps; lit windows show through it.

**Rain, snow, cloud shadows** (`render/skyfall.js`) are drawn over the finished picture, so nothing of the world is made anew: lines and flakes in square pixels that lean with the wind and go along when the view moves; specks where drops land, rings on open water; one soft pattern of shadows that drifts over the land by day.

**Wind.** Smoke and steam are carried along. At 2x and 4x leaves shift a pixel or two where a gust passes (`render/stir.js`): only pixels of crowns, only from their neighbour, so the layer of trees (§81) stays as it is. **Whistles** show a puff of steam before the cab.

**Cost** (test machine, 630 x 400 pixels). A picture at 1x: 2.5 ms without weather, 3.1 in rain, 3.9 in snow, 6.7 in fog (16.5 before its loop was rewritten); what is drawn over it takes 0.1 to 0.3 ms. A screen full of wood in the wind: 4.2 ms, at most 7 times a second. The benchmark's flight in rain: 60 frames a second at 1x, 1/2 and 1/4; in fog 59, 58 and 57 or 58. A device that stays under 42 frames a second in fog for three seconds gets an even veil instead, until the game is loaded again. No save change; nothing to download but the code.

**Tests** `weather.test.js`; scene `weather` (`?weather=rain` shows one kind).

## 95. Wildlife and village life (24 Dec 2026, step L2b)
**Animals** (`render/animals.js`). New: red or black cows with white (standing, walking, grazing, lying down), herds of deer with one stag, brown and white hens in the farmyards. Each has pixel art for 1x and a recipe for 2x and 4x (`models/life/grazers.js`) of the same size. At 1/2 and 1/4 the 1x picture is made smaller (`smaller`, §87), four steps a second. Deer live in clearings before a wood; a large map has thousands, so the herd of a cell of 40 x 40 tiles is looked for when it comes into view.

**Ice.** While a pond freezes the ducks keep to its open middle; once it is closed they stand and walk on it.

**Birds** (`render/birds.js`) are drawn over the finished picture, like rain: rooks over the land, gulls near water, geese in a V in late autumn and winter's end, one flock at most in a cell of 36 x 36 tiles. They glide and beat their wings, throw a small shadow in fair weather, and stay down by night, in fog and in heavy rain or snow.

**People in the lanes** (`render/villagers.js`). Each comes out of a door, walks up to 14 tiles through the lanes and goes back in; 8 people and more as the village grows, 28 at most. Few in the evening and in rain, none by night. They are the figures of the platforms (§89). Lanes under track or a new building are left out.

**Smoke** (`render/hearths.js`) leaves houses at the pot found in their own recipe: in winter from most of them, at breakfast and supper from more, in summer from a few; 16 chimneys' worth of puffs at most.

**Cost** (test machine). A frame of the scene's farm or village takes 0.8 to 3.1 ms, the birds 0.2 to 0.3 of their own. The benchmark on 2048 x 2048 tiles: 60 frames a second at 1x, 1/2 and 1/4, as before. Going through all deer every frame made the slowest frames at 1/2 take 10 ms instead of 6; looking them up by cell put that right.

**Tests** `wildlife.test.js`; scene `wildlife`. `objects.test.js` now expects cows and sheep, as pastures have either.

## 96. Sound of the land, and music (24 Dec 2026, step L2c)
**Made, not recorded.** `core/synth.js` makes 36 sounds from filtered noise, gliding tones, struck partials and a throat with formants: 13 loops (rain, wind, stream, lake, crickets, voices, circular saw, hand saw, furnace, winding engine, crane, pouring coal, traction engine), 18 single ones (seven songs and calls of birds in the trees and the night, rook, gull, goose, cow, sheep and so on, bell, hammer, signal, thud, thunder) and five piano strings. A worker makes them from four seconds after the first tap, resting as long as it works, so the start stays smooth: 1.3 s of work in Node, 10 MB of memory, nothing to download.

**What is heard** (`core/soundscape.js`, pure). Four times a second: the water and woods around the middle of the view, the weather, birds by hour and season, the animals and flocks in earshot, village voices with a dog and a hammer, crowds on platforms, and works only while they really work: the saw while it cuts, the crane while it moves, coal while it pours. A church rings at eight, twelve and six; a signal clanks when its arm moves. Loudness and side as for trains (§16).

**How much at once** (`core/ambience.js`). At most 6 loops, 8 single sounds and 24 piano strings, beside the 6 trains with 3 loops each and 18 of their single sounds (the last limit is new). A hidden tab is silent, and nothing is looked at in it; so is a volume of 0.

(Until N4, see §104:) **Music** (`core/tune.js`) is composed by rule from a number: strains of eight bars, A A' B A', in three or four time, a figure that comes back, chords of the time, home at the end; slower and softer by night.

**Cost.** Looking around takes 0.1 ms, four times a second. End of phase L, the benchmark: 60.6, 60 and 60.3 frames a second at 1x, 1/2 and 1/4 (60.6, 60.3, 60.3 in the saved baseline).

**Not settled by a test:** whether it is pleasant. Spectrograms were compared by eye with how such sounds should look; nobody has listened yet.

**Tests** `soundscape.test.js` (a context that counts what plays); scene `sound` (touch, a real browser).

## 97. Finding things, messages, how to play (24 Dec 2026, step M1)
**One place for lists.** The panel top right has three tabs: Trains (as it was), Find and Messages. No new button on the screen of a phone, where there is no room for one; the map view has a Find button under the Market.

**Find** (`ui/find.js`) lists the player's own places, trains, stations, villages and works, by kind or by what is typed: every word must be in the name or kind, accents don't matter, names that begin with it come first. A works is found by its kind and the village near it ("coal mine elderby"). A tap goes there; Enter goes to the first. On the map view the finds are ringed, and named while there are 12 or fewer; on a phone they come to the part of the map that the panel leaves free.

**Own places** (`sim/bookmarks.js`, save v37): "Save this place" keeps the middle of the view under a name, 20 at most. The game itself does nothing with them.

**Messages** (`ui/messages.js`): every line shown at the bottom, with its date, together with the news. One that comes back within the last six is counted, not repeated. Trouble leads to where it is, as the line itself did. The news is saved; the other messages (the last 60) last as long as the game is open.

**How to play** (`T.help`, in the menu and under ?): six short parts and all keys. New keys: F find, N messages, V trains, P money. Escape now closes an open panel before it opens the menu.

**Touch.** In the new panels every button is at least 40 px. Menu panels taller than the screen used to run off it at the top; they scroll now. On a phone's map the legend and the Market make way for an open panel.

**Colour-blind check**, by numbers (red, green or blue cones missing, by Machado, Oliveira and Fernandes 2009; distance in OKLab x 100) and by eye in the browser's simulation. To eyes without green cones track lightly worn and track at 30 km/h were 3 apart, two block colours 1, and five of the six marks on the map were the same square. Now all lines that differ only by colour are at least 12 apart to every eye: wear goes from nearly white by way of yellow and orange to dark red, each darker than the one before; the blocks are blue, yellow, violet and pale green. Every kind of place has a shape of its own. Good and bad elsewhere never hang on colour alone: signals have their arm, sums their minus sign, a plan its words, ratings their number.

**All words** stand in `ui/strings.js`, `strings-company.js` and `strings-help.js` (one `T`); a test looks through the rest of the code for others.

**Tests** `usability.test.js`; scene `finding` (phone upright and on its side, desk, keys, colour-blind view).

## 98. Speed, as far as it can be won back (24 Dec 2026, step M2a)
M2 was too big for one round: M2a is speed and the small leftovers, M2b the tests on large maps and long games.

**The slowest pictures at 1/2 and 1/4** were a farm coming into view. Its year was worked out in pieces for which a frame has 1 ms, but some pieces took 10 to 30. Now there are 138 pieces a farm instead of 37, and less work in them: the order of a field's cells is counted, not sorted; its last corners are filled from a list, not by going over the whole field up to 60 times; the farm's buildings are looked up by place, not among all on the map. In the slowest twentieth of the pictures the farms went from about 5 ms to about 1. The herds of deer look only at villages nearby.

**A chunk of land** takes a quarter less at 1/2 (7.3 → 5.3 ms) and 1/4 (4.5 → 3.3), a tenth or more less at 1x (10.6 → about 9), in Node on the test machine: a row of a triangle is tested only at its ends, the nearest pixel of a block is found once and taken over by the next size (`render/shrink.js`), images that are only made smaller are not copied and share one place to draw in. The same for 240 chunks at three sizes and four seasons, pixel for pixel.

**Benchmark** (2048², before → after): draw p95 at 1/2 6.7 → 4.4 to 5.4 ms, at 1/4 8.7 → 7.2 to 8.0; frames with land missing at 1/4 14.6 → 3 to 5 %. 60 frames a second at all three. The rest above the old baseline (3.1 and 6.4) is spread out: now and then a call that takes 0.1 ms takes 5, whichever it is, while the workers use all processors. No single cause is left.

**Land that comes late at 1x** (a third of the frames in the benchmark) is the start only: the flight begins the moment the game opens, when each worker still has to make its trees and buildings. The same flight 6 seconds later misses land in 2 to 4 % of the frames, before this step too. Buildings are now made ahead in the workers' spare time (`looksOf` in `render/objects.js`, `spare` in `render/chunks.js`; the iron mine's cliff takes 115 ms, all 85 to 137 looks of a map about a second), so none holds up a chunk later (B3).

**Engines at 4x**: the live gear of an 01 took 1.6 to 2 ms a frame, its body 0.15. In each row only the pixels a part can reach are looked at, and wheels need no angle for crank and weight. The same pictures; four engines with tenders in scene closeup: by day 9.7 → 6.6 ms, by night 12 → 9 (V6b).

**A farm's tracks in the shadow of a hill** are dark now, and the light line along the upper edge of a shaded field is gone (scene farmshade).

**Scenes**: `machines` split in two (45 and 36 s). Tests `speed.test.js`.

## 99. Large maps, long games, old saves (24 Dec 2026, step M2b)
**Old saves.** The game was run as it was at the commit of each save version from 2 on, and saved (`tests/sim/saves/`, v2 to v37). All 36 load, play on and save again (`oldsaves.test.js`). `tools/oldsave.js` keeps one more before the version is raised.

**Long games.** The automatic player now runs a whole company, with all trades (`company` in `autoplayer.js`; `long1`, `long2`: five years each, normal and long pace; by hand up to seven years on five seeds). They found trains that stood nose to nose for years, by three faults together:
- a platform counted as free when a train stood on another part of it (`whole` goals in `wayfind.js`);
- anything built made a moving train plan anew and give up track it could no longer stop before (`keep`, `claims.kept`);
- a train with nowhere to go "arrived" at the free tile under its own nose.

That company made £388k in six years instead of £272k. A saved game that is jammed so frees itself.

**Shallow lakes** (`sim/gen/lakes.js`). In six worlds of 512² 31 of 94 planned lakes had no water: heights are whole levels, and a shallow bowl's floor came out as high as its rim. Such a bowl is now dug one level deeper, inside its contour from before rounding, never at a river, the sea or another lake, never with a cliff for a shore: 8 of 94 stay dry. On a 2048² map 475 lakes instead of 349, for 0.1 s more. This is generator 4; `OLDEST` (3) and later worlds are made by the version they were begun with. The rail survey's counts stay on generator 3, the land they were taken on.

**Tunnel mouths** (`render/mouth.js`). The front stood as a slab before the hill, with the dark mouth above thin land. Now earth lies over it, rounded and running out on the land, and wing walls with a sloping coping come down at both sides; both keep off other track and buildings, and two lines side by side share a pier. A chunk within three tiles of a tunnel is given its finer pieces too, or a wall ends at the chunk's border. A chunk with a mouth takes 13 ms instead of 8 to 14, once.

**Fields.** Behind a machine a strip of old pixels could stay, below the front edge of a field on a slope, where the land hides it: those are no longer drawn at all. The test now compares every farm of a map, not one.

**The guided start** moved the view to its first line even when the player had just opened the map: from the middle of the land that changes the zoom but not the place, and only the place was looked at. Seen because a lake moved that line (scene preview).

**Audit.** First download 4.89 MB: pictures 3.43, code 0.88 packed, sounds 0.49. Every large sprite in the atlas is in use (four of the old demo are 1.6 % of it). The atlas takes 60 MB unpacked, chunk images at most 160 MB, fine sprites at most 48.

**Benchmark** at the end of phase M (2048²): 60.4, 60.3 and 60.3 frames a second at 1x, 1/2 and 1/4, draw p95 6.7, 3.9 and 7.9 ms, 391 MB, as after M2a. With 19,589 tiles of track, 200 trains and 4483 signals: 56, 59 and 60 frames a second, 58 to 60 at four times the speed, a step of the game 1.6 ms (p95 2.3), 441 MB.

**Remaining**: STEPS.md, "Remaining, after the last step".

**Tests** oldsaves, long1, long2, platforms, bridgedraw (mouths), gen (lakes), farms; scenes `portals`, `dugouts`.

## 100. Wishes after the last step (24 Dec 2026, phase N)
The player's words, shortened: no made music but a music player with free fantasy music and a list one can change; bad river sounds, soft pink noise instead, and a slider for each source; depots too hard to tap; the Route tool should try to connect rails; talking only when zoomed in; and first: trains should run with the engine in front, led to it by loops, the train working the one switch itself, the guided start teaching it.

**100.1 Engine in front, measured** (a flat line with two stations, small loops from the Junctions tool, tender engine with two coaches, 14,000 steps):

| Loops | Train starts | Tender first |
|---|---|---|
| one end | either way | 51 to 55 % |
| one end, train longer than the loop | forwards | 50 %, and it turns on the spot |
| both ends | forwards | 0 % |
| both ends | backwards | 100 %, for ever |

- The cause of the last row: the search doesn't know which way the engine faces. A loop always keeps the end that leads in front, so a train that is backwards stays so. Cure: turn on the spot once where that puts the engine in front, and use loops from then on.
- A loop at one end can't do better than half: the train has to turn on the spot at the other end every time, and that changes which end leads. So the guided start must lead to a loop at both ends, or it would teach something that doesn't work.
- In these tests the train did go round and set the switch itself, with and without signals and routes. Why the player's own loop is passed by is not known yet. To look at: loops built from pieces or drawn, a train longer than its loop, a loop beside the line without a route (passed by on purpose since V3), a loop further off than about 60 tiles.

**100.2 Route tool.** An end joins track only if the tapped tile itself has track (`routeGoal` in `sim/build/routesteps.js`); one tile beside it is taken as open ground and the line stops there, without a word.

**100.3 Depots.** A tap looks only at the ground tile under the finger (`depotAt`); the building stands taller than its tile, so a tap on its roof is on the tile behind it.

**100.4 Sound.** Talking is the loop `crowd`, for villages and platforms, with the same loss by zoom as all else. There are three volumes below the main one (trains, surroundings, music).

**100.5 Music.** Now: first download 4.89 MB, sounds 0.5 MB. A piece of three minutes is 2 to 3 MB at 96 to 128 kbit a second, so 10 to 14 pieces fit well in the repo if they are not part of the first download (`files.json` lists all files for the service worker: music must be left out there). "Royalty free" alone is not enough: the licence must allow passing the file on, as the repo does.

**Defaults, to confirm:** N1 loops at both ends in the guided start, skippable; tank engines prefer chimney first too; N3 settings kept on the device; N4 at most 40 MB, CC0 or CC BY only.

## 101. The engine in front (24 Dec 2026, step N1)
**What failed.** Each way of building a loop, tried with a train that starts forwards or backwards, with a route or without (`tests/sim/loopcases.js`):

| Loops | Before | Now |
|---|---|---|
| both ends, starting backwards (10 kinds: on the ends, beside the line, from single pieces, left or right, with or without signals, far off, long train) | backwards for ever (4 of the kinds tried before) | in front within a round, and stays so (all) |
| beside the line, line goes on 12 tiles, no route | passed by, 48 % backwards | goes round, 0 % |
| drawn in one go with Draw (120 wobbly strokes, all directions, flat and rolling land) | 0 closed: the end stopped beside its own line | 118 closed |
| drawn from a line's end back to the line | with one of five sizes it joined the wrong way, and the train went round for ever | all go round and back |
| a loop behind a depot | a train sent to the depot never stopped there | stops in it, goes on |
| one end only | 51 to 56 % | the same, through the loop |

The drawn loop is most likely the one the player meant.

**How.**
- `sim/rail/facing.js` (`world.facing`). `late(tr, at)`: for each order the ways to the next one are searched four times (engine in front or at the back, at the start and at the end) on empty track; from these follows what arriving backwards costs over all rounds to come, each leg counting for 0.9 of the one before. An arrival backwards counts for 60 tiles, 30 for an engine without a tender. Trains alike share the result; it is used only by a train that stands. `wayfind.js` knows the engine's side in every node, and the lower speed backwards.
- Without a route: `instead` (a loop rather than the end of the line), `leave` (turn at a station if the train would go round backwards for ever), and the train sets the switch it takes.
- `draw.js` `loopPath`: the stroke is cut just past the place where it comes back, the first part laid as a plan, the rest joins it. A join that would lead round for ever costs so much that the other one is taken.
- Riders of a train without a route who want to go two stops get off when the next station is the one they came from: with loops they stayed on for ever and kept half the seats, which more than halved the income.

**Seen by the player.** Guided start, step 6: a ring at both ends, the Junctions tool lit; it waits when the train is in the way, and Build turns green when it has gone. Train panel: "Engine at the back", with what helps (loops at both ends, or a larger one). A line in How to play. The Junctions tool says "one train at a time" for a loop with no room for two.

**Income** (guided first lines of three worlds, tank engine and two coaches, 14,000 steps, without a route): no loop 16,120 / 27,832 / 11,503; two loops 14,489 / 21,422 / 10,819. With a route 18 to 25 % less with two loops.

## 102. Joining track, and taps (24 Dec 2026, step N2)
**What failed.** A new group of the rail survey, `ends` (`tests/sim/railends.js`): routes to and from a line, a curve, a station and an open end, on the track and 1 to 3 tiles beside it, all eight headings, level land, a slope and waves. Built means: one line with the old track afterwards.

| Tap | Before | Now |
|---|---|---|
| end on the track | 420 of 420 | 420 |
| end 1, 2, 3 tiles beside | 72, 0, 0 of 960 each | 960 each |
| start on the track | 210 of 420: never from the middle of a straight line or a station | 420 |
| start 1, 2, 3 tiles beside | 180, 180, 0 of 960 each | 960 each |
| from a line's end back to that line, on it and beside it | 20 of 20, 0 of 20 | 20, 20 |
| all | 1,082 of 6,640 | 6,640 |

On real maps (continent and alpine, a tap up to 3 tiles off a line made at random, both ways) 478 of 480 joined; the other two say why. A search there takes 13 to 17 ms as a rule, 250 ms at most (Node, one thread). The older groups of the survey are as they were.

**How.** `sim/build/routejoin.js`: `trackBy` the track a tap means; `RouteJob` tries one search after the other: the open end alone, the line about the tapped place (2 pieces both ways), the line 14 pieces both ways, and at last open ground beside it with the reason. Each answer is checked as Build would; where it fails the next search keeps away from that spot. In `route.js` a start on a line may turn off it in the tile it shares, and the last piece may turn on to it; a route back to its own line never comes out towards its start, or trains would go round for ever.

**Taps.** `ui/worldtap.js` looks at the depot's and stations' own pictures, pixel for pixel. Before, only the ground tile counted: 1,945 of 9,730 sampled pixels of the depot's picture opened it (20 %), now all, at every zoom. Trains count along their real length: with a fixed one a tap on the front of a long engine at a platform opened the station (found by scene trains).

**Seen by the player.** The track a tap would mean lights up in gold under the mouse, or at the tap on a touch screen; the flag stands where the line really ends; the status line says "Joins the line" or "Ends on open ground". Scenes joins, joinsphone.

## 103. A mix of your own (24 Dec 2026, step N3)
**Rivers.** The made river sound (bubbles over noise) is gone. In its place 14 seconds of pink noise (`pink` in `core/synth.js`: white noise through Paul Kellet's sum of one-pole filters), rising and falling slowly, at most 0.18 loud where the old one went to 0.55, on the side where the river is; a lake nearby no longer pulls it over. Measured as it leaves the game in a browser: -3.1 dB an octave from 125 Hz to 4 kHz (pink noise: -3).

**Talking.** `talkAt` in `core/soundmix.js`: nothing at 1/2 and further out, 0.3 at 1x, all of it from 2x, smooth between. For villages and platforms.

**The sliders.** `core/mixer.js` (pure): 18 sources in 8 groups, each of the 44 sounds besides the music under exactly one; the settings `mix-engine` and so on, in percent, 0 to 150; loudness goes with the square, as for the volumes. `core/ambience.js`, `core/audio.js` and `core/tryout.js` (the samples) multiply by `levelOf`. A sound at 0 is not started at all, and gives up its place among the loudest six loops. Settings of the device: no save change (v37), and older settings keep their values.

**The panel** (`ui/soundpanel.js`): under the four volumes "Every sound by itself", folded. A new part of the interface, `.fold`, is on the page of parts.

**Tests** `mixer.test.js`; scenes soundmix (touch, measures the river), soundmixdesk (mouse and keys).

## 104. The music player (24 Dec 2026, step N4)
**The pieces.** Read at the sources on 24 December 2026: the pages on [OpenGameArt](https://opengameart.org) of RandomMind (seven pieces) and cynicmusic (one) say "License(s): CC0", put there by the makers; Kevin MacLeod's [FAQ](https://incompetech.com/music/royalty-free/faq.html) gives his catalogue under CC BY 4.0, with a credit line for games. Scott Buckley (CC BY 4.0) was looked at too: larger orchestral pieces, less calm. Sites that only say "royalty free" were left out: that does not allow passing files on. All 14 with maker, source and licence: `sounds/music/README.md`, `data/music.json`, and in the game under "Who made it".

**Size.** 39 minutes, 34.2 MB: MP3 at 112 kbit/s, one gain for each whole piece to about -16 LUFS (they lay between -8 and -33). Not in `files.json`: the first download went from 6.56 to 6.59 MB, all of it code.

**How.** `core/playlist.js` (pure): order, ticks, mixed order (each once before one comes back), this piece again, back, own files; kept in `localStorage` under `stoomlijn.music`. `core/music.js`: one `<audio>` element over the music volume, so a piece streams; 0.7 s fades, 2 s between pieces, 0.4 as loud while the game is paused; Media Session for headset and lock screen. What can't be fetched is passed over; when nothing can, it asks again every 30 s. Kept pieces and own files are in the cache `stoomlijnmusic`, read by the page itself; the service worker leaves it alone. `ui/musicpanel.js`: the page.

**Gone:** `core/tune.js` and the piano strings of `core/synth.js`.

**Tests** `music.test.js` (every file against its licence, hash and length; the player with a made-up clock); scenes music (touch, measures what comes out, own files, reload), musicdesk (mouse, keys, offline).

**Benchmark** at the end of phase N (2048²): 60.4, 60.3 and 60 frames a second at 1x, 1/2 and 1/4, draw p95 6.6, 4 and 8 ms, 368 MB, as at the end of phase M. With 19,589 tiles of track, 200 trains and 4483 signals: 55, 59 and 60 frames a second, 59 to 60 at four times the speed, a step of the game 1.5 ms (p95 2): the engines that keep in front (N1) cost nothing one can measure.

## 105. Signals one can read (25 Dec 2026, phase O)
The player asked whether there are working signals: there were (§27), but one could not see it. The arm is red paint at stop and at go, the lamp was a few pixels, a path signal stands at stop while nothing is wrong, and the way a signal is for showed only while planning.

**How others do it** (read 25 Dec 2026). [Factorio](https://wiki.factorio.com/Rail_signal): green the block is empty, red it is taken, yellow it is reserved for a train that can't stop any more; a [chain signal](https://wiki.factorio.com/Tutorial:Train_signals) is blue when only some of the ways behind it are free; with a signal in hand every block has its colour (as ours). [OpenTTD](https://wiki.openttd.org/en/Manual/Signals): path signals are red by default and turn green only when a train can reserve its way; its makers [had to explain](https://www.openttd.org/news/2021/11/06/explaining-signals-ui-change) that this is meant so. For two trains on a single line neither gives a ready example.

**The lamps** (O1, `drawLamps` in `render/signals.js`): one round lamp on each post, drawn over the finished picture, at least 8 pixels wide and as bright at night. Green: go. Red with a white bar: something is in the way. Yellow, our own: a path or one-way signal whose way is free, and which clears when a train comes. `free` in `sim/track/signals.js`: yellow as soon as one way through the block is free as far as the next signal, a platform or the end; red when none is. The arms move as before. With the Signals tool on, a white arrow at every signal, at every zoom.

**The lesson** (O2, `sim/lesson.js`, `ui/lesson.js`): starts by itself when the second train is bought and the two share a line with two stations and nowhere to pass. On the guided start's card: a passing loop as near the middle as there is room, a one-way signal at the end of each of its tracks (trains keep left, unless a signal there says otherwise), then watching the lamps until a train has passed both. The player's own loop or other signals count too. Saved (v38); older games with two trains count as having had it. Done or skipped, it stays away in later games (setting `lesson`), until the guided start is chosen in New game.

**Tests** `signals.test.js` (wait, go, stop, wait), `lesson.test.js` (straight and diagonal: both trains go on calling, none stuck, none touch); scenes signals, lesson, lessonphone.

**Speed**, the version before and this one in turn on the same machine, twice each, with 200 trains and 4483 signals: 52 and 49 against 51 and 51 frames a second at 1x, 59 and 59 against 60 and 58 at 1/2, 60 and 58 against 59 and 53 at 1/4; a step of the game 1.8 and 2.0 ms against 1.9 and 2.2. No difference beyond what one run differs from the next.

**Turning loops are no place to pass** (S7, 27 Dec 2026): the guided start ends in a turning loop at both ends, whose two tracks were taken for a passing place, so the lesson never came after it. `turning()` in `sim/rail/lockrisk.js` tells them apart.

## 106. The free track (25 Dec 2026, step P1)
**The fault.** A train without a route followed the switch as it was set, onto a track where another train stood facing it, though the track beside it was free and its signal green. It stopped nose to nose, waited 4 seconds and turned back. Trains with a route did not do this: they plan again before every switch.

**Now** (`sim/rail/passing.js`, called by `wayOf` in `switches.js`): when a train comes towards it on the set track, it takes another way out of the same switch if that is free up to its first signal, nobody comes towards it there, no one-way signal closes it, and it comes out at the same line or calls at the same station. What it has claimed it keeps to. If two trains reach both ends in the same moment, the younger one gives way (`coming`, 40 tiles ahead); if both did, they would meet on the other track. The switch is set by the claim, as with a route. Nothing new is saved.

**What stays.** Without signals two trains can still meet out on the single line, past the loop; then one has to go back. Signals before the single line prevent it.

**Tested** (`passing.test.js`): with and without a route, block and path signals, both settings of the switches, six starting times each; no signals; a siding with one end; a diagonal line. In one of these cases the old game turned a train back 107 times in 21 runs, now never. On 72 random networks: 1% more distance, 36.2 trains stuck on average against 35.3, all the differences on networks without signals, where any change shifts who meets whom. Scene passing.

## 107. Shadows up to the edge (25 Dec 2026, step P2)
**The fault.** The improved lighting finds a shadow by going from each pixel towards the sun through the depths of the picture. What stands outside the picture has none, so within 26 units of an edge shadows were faded out on purpose (§80). Measured: the same place drawn at the edge and in the middle of a picture, up to 31% of the pixels near the edge were lit otherwise.

**Now** (`render/sunlight/around.js`): the depths of two strips beside the picture, one on the side of the sun and one above, are drawn from the land's images and everything that is drawn over them; the shader goes on there when its ray leaves the picture (the sun is never below, so no strip is needed there). They are as wide as the ray is long, which depends on the zoom, the height of the sun and whether the device is slow (`reach`). They are in the pixels of the land's images, so at 2x and 4x they are small. An image that is missing is asked for after those of the view.

**Measured** on a phone's size: at most 1.9% of the pixels differ now, single leaves and details, not shadows. The strips take 0.2 to 0.5 ms a frame and no memory worth naming; what they cost the graphics card could not be measured here. Not in it: the outermost three pixels, whose slope is not known without a neighbour. Test sunlight, scene sunedge (`ONLY=costs`).

## 108. The lower detail later, and softly (25 Dec 2026, step P3)
**The fault.** A hair below a zoom step the picture of the next coarser step was drawn and enlarged: at 3.9x the one of 2x, almost twice as large. The change came at the very start of zooming out, at its most visible, and from one picture to the next.

**Now.**
- `cam.drawStep()`: the finer picture stays, made smaller and softened, until it is 0.62 of its size (4x until 2.48x, 2x until 1.24x, 1x until 0.62x). Its frame is larger, in two sizes, for it must cover the screen.
- `render/fade.js`: when another step takes over, a copy of the last picture stays over it at its place in the world and fades out in 260 ms.
- While the view zooms, one picture serves for several on the screen, only scaled (`BETWEEN` in `render/worldview.js`).
- `cam.easier`: a device that keeps taking more than 24 ms goes to the coarser picture sooner.
- `render/standin.js`: a chunk that is not there yet is shown by its image of another size.

**Measured**, every picture of a slow zoom from 4x to 1/4, laid over the one before (scene `zoomfade`), the most that changes from one to the next, before and after: phone by day 19.8 and 10.6, by night 13.5 and 7.3, desktop 18.9 and 8.3; what changes usually went from 8.9 to 5.3.

**What it costs** (scene `zoomcost`, this machine). On a step the same as before. Between two steps more: on a phone's size at 3.9x 17 ms (was 11), at 1.95x 16 (4), at 1.3x 20 to 34 (4), at 0.65x 10 (4). In a pinch half of the pictures come within 16.5 ms as before, 95 of 100 within 30 to 35 (was 22 to 24). The frames kept hold 2.8 million pixels (was 1.3).

## 109. No dark squares while the land is drawn (25 Dec 2026, step P4)
**The fault.** The land is drawn in pieces by workers; a piece without an image showed the dark colour behind the map. Zooming out fast needs many at once: on an empty store up to 76% of a picture by day was dark on a phone, 68% on a desktop, in 19 or 20 pictures one after the other.

**Now** a piece without an image shows, in this order:
1. its image of another size, coarser enlarged or finer with pixels left out (`render/standin.js`, from P3);
2. the colours of the map at that place (`under` in `render/mapview.js`), 2 pixels a tile, lit like the rest, by night too. The sea gets the colour it has from nearby, since the map's is darker.

The map's picture is made ahead, 3 ms at a time, while no land is missing. While zooming out, pieces that are missing are asked for in the next coarser size at once.

**Measured** (scene `zoomcold`: a pinch from 2x to 1/4 in 0.26 s on a phone's size, three quick clicks of the wheel on a desktop, by day and night, on an empty store, every picture read back): no picture with a dark square, at most 0.1% of the pixels have that colour. It costs 6 to 8 ms in a picture with missing land, nothing otherwise, and 2.2 MB on a middle-sized map.

## 110. No stripes in the weather (25 Dec 2026, step P5)
**The fault** as the player told it: horizontal stripes in the rain at certain zooms. In steady rain no stripes could be made here, neither in the land nor in the drops, in both kinds of lighting. Measured row by row, three things did make rows, mostly while rain comes and goes with clouds and under a dull sky:
1. The 4 x 4 dots (Bayer) have rows of unequal mean (5, 9, 6, 10; the columns are equal), so each half tone is made of lines. In the shadows of clouds rows varied five times as much as columns.
2. Those shadows were one dotted picture stretched to the zoom without smoothing: rows came twice or dropped out. Their smallest lumps were streaks 4 pixels high at 1/4.
3. Between two zoom steps the whole picture was enlarged the same way.

**Now.**
- `even` in `render/voxel.js`: dots with the same mean in every row and column, for light, fog and the improved lighting (test in weather).
- The shadows of clouds are soft, one repeating pattern without seams; the smallest lumps fade away further out, in the improved lighting too.
- A picture shown at another size than it is made is softened (`render/fade.js`), and the improved lighting then leaves out its steps and dots (`uSmooth`).

**Measured** (scene `rainrows`, 26 zooms): rows in the shadows of clouds from 1/2 to 4x at most 0.21 (was 0.28 to 0.49), at 1/4 0.53 (was 0.93). In steady rain without the drops the rows are more even than without rain at every zoom, in both kinds of lighting.

The soft pattern is scaled once for a zoom and kept (`scaled` in `render/skyfall.js`): scaled anew for each picture it cost 3 to 5 frames a second on this machine, which has no graphics card.

**End of phase P, the benchmark** (the game before phase P, then now; same machine, by turns, two or more runs each): 1x 58.6 to 59.4 and 58.8 frames a second, 1/2 59.3 to 59.8 and 56.3 to 57.8, 1/4 58.5 to 59.5 and 58.5 to 59.0; drawing p50 2.6 to 3.1 and 3.4 to 3.7 ms, 3.3 to 3.4 and 3.0 to 3.1, 4.6 to 5.1 and 4.4 to 5.4. The machine was slower this day than at the end of the phases before (then 60 frames, 1.5/1.6/2.0 ms), for the old game too.

## 111. Clearer map, bar and trains (26 Dec 2026, phase Q)
The player's wishes of 26 Dec 2026. Choices made while planning, to confirm:
1. **Engine in front (Q1).** First, since it is a fault in play. The hint only states the fact (backwards is slower, by how much); the player asked not to be told the solution. The guided start keeps its step about loops, as that is the tutorial and can be skipped; the texts in the train panel that tell what to build go.
2. **Railway on the map (Q2).** Every line in one colour with a dark edge; stations as plates, depots smaller. Not coloured by route: with many trains that becomes a tangle.
3. **Names (Q3).** Made from the seed and the map, so they need no room in the save. Villages keep their names and show on the map too. Works can't be renamed by the player for now.
4. **Signals (Q4).** Turning is free: it was paid for already. The i button is one part, made here and used again in Q5 and Q6.
5. **Store (Q5).** The i button opens a text in the card itself, no window on top.
6. **Top bar (Q6).** The date and time go from the bar altogether. They are still to be read in the Money panel, and the news moves to the menu beside the messages. Tenths are left out and large stores shortened (1.2K).

## 112. The engine in front, when it can (26 Dec 2026, step Q1)
**What failed** (19 sorts of line, `tests/sim/frontcases.js`; share of the way with the engine at the back, one train with a route):

| Line | Before | Now |
|---|---|---|
| a loop before each station, 114 tiles apart | 50 % | 22 % |
| the same, 198 tiles apart | 50 % | 13 % |
| a loop before one, past the other | 50 % | 12 % |
| a triangle before each | 50 % | 17 % |
| a triangle past one, a loop past the other | 50 % | 7 % |
| a loop past a station halfway | 50 % | 22 % |
| a ring with a line to a terminus, no route | 100 %, for ever | 51 % |
| a loop past one station | 50 %, one trip in two backwards out of the loop | 50 %, always in front out of the loop, 14 % more calls |
| loops past both, rings, double track | 0 % | 0 % |
| no loop; a triangle halfway; triangles past both, 72 tiles apart | 50 % | 50 %: it can't, or not in proportion |

**Why.** A train could turn only in a station or at the end of the track. A loop that it comes to backwards, or a triangle without a free end, was of no use to it. And arriving backwards counted as 60 tiles, however long the way.

**How.**
- `wayfind.js`: `setBack` lets a way run past a switch until the tail is 0.5 tiles clear of it, and go back over another branch, once a leg. `mind`: each tile with the engine at the back counts for more. Turning towards the front costs 60 tiles instead of 135 where that leads another way back (not at a plain end of the line: trains ran to the buffer stop and through the depot there). No way leads on past its own stop, nor through another platform of it.
- `orders.js`: `plan.stop` is where the head stands to set back (`toStop`, a target in `trains.js`). `late` counts under way too. A train that gets out of another's way (`any`, `avoid`) thinks of nothing else: otherwise more trains locked.
- `facing.js`: `leave` turns a train without a route that would go round a ring backwards for ever, if another station lies the other way. `called`, `ran`: legs mostly backwards, for the hint.
- Save v39: trains add `stop`, `legs`; `game.facing.told`.

**The player sees**: "Engine at the back. Slower this way: 45 km/h at most, not 100." in the train panel, and once a game a message with the same, after four legs mostly backwards. It names no cure.

**Traffic.** 432 runs with two and three trains: 54 end locked (before 56), 8 % more calls. 120 random networks with 8 trains: 1 % less distance, 469 trains standing at the end against 467. 150 trains: a step takes as long as before (3.0 ms).

**Tests** front, facing, turnloop; scenes front, frontdesk.

## 113. The railway on the map (26 Dec 2026, step Q2)
`render/railmap.js`, drawn by `RailOverlay.flat` over the map picture and with the strength at which the map shows, so it fades with it when the view glides (from 1/4 down).
- **Lines** (`linesOf`): each edge of the track graph becomes the few points where it bends or its slope changes (3 world units off at most), pale with a dark edge; a tunnel is a run of its own, dashed. Kept per edge, and the graph makes new edges only near what changed, so building and demolishing show in the next picture.
- They lie on a canvas of their own, made again only when the view or the graph changes; given back on leaving the map.
- **Plates**: stations blue, depots brown, smaller from 60 stations on. `aside` moves one off the mark of a village or works (`marksOf` in `mapview.js`). A tap within 20 px opens the station (`stationAt`, also for a train's route).
- **Trains**: light blue arrows, or strokes along the cars once an engine is longer than 6 px.
- **Legend**: railway, stations, depots, trains, once there is track. Its size (`--legend`, `--legendw`) places the Market and Find buttons; on a phone's side they stand next to it (they covered the build bar before).
- **Measured**: 6,054 tiles: 0.1 ms a picture at rest; 1.3 to 1.9 ms while the view glides in a browser without a graphics card, of which 0.2 ms is ours.
- **Tests** railmap, usability (the colours, to colour-blind eyes); scene railmap.

## 114. Names for the works, and names on the map (26 Dec 2026, step Q3)
- **Names** (`sim/gen/worksnames.js`, words in `data/names.json` under `land`): made as the last thing in the generator with a random stream of their own, from the land as made. So the land and the village names stay as they were, old saves get them too, and nothing goes into the save. The works nearest to a village chooses first. Unique also among 200 works.
- **Where they are used**: `site.name` in the station's panel, the Station tools, Find ("Coal mine near Netherby" under it, so the kind can still be typed), and through the station's name in routes, news and messages.
- **On the map** (`render/mapnames.js`, `game.names`): `placeNames` tries right, left, below and above each mark, and leaves a name out where it would lie over another name, a mark or a plate. Order: with a station, larger villages, works. A name keeps its side while the view moves, but takes one where no railway runs if there is one (`RailMap.crosses`; over the line only for a place with a station, others wait for a closer zoom), and keeps off what lies over the picture: legend, buttons, build bar (`over` in `ui/maplegend.js`, looked at twice a second). Worked out again only when the view, the track or those change. Villages white, works pale gold, letters with a dark edge, kept as pictures. While Find names its finds, only those show.
- The marks of villages and works are drawn again over the railway's lines, which could hide a mine's mark.
- **Measured**: placing takes 0.02 ms on a map of 512 (9 marks) and 0.08 ms on one of 2048 (70 marks, 61 names).
- **Tests** mapnames (100 worlds; four sizes of map, two screens, three zooms); scene mapnames.

## 115. A signal turned, and the i button (26 Dec 2026, step Q4)
- **Turning** (`turnPlan` in `sim/build/signalplan.js`, `builder.turnSignal`): free, one step for Undo, nothing new in the save. Refused: a pair (one for each way already), a bridge or tunnel on the other side, and a one-way signal a train has claimed its way past (claimed means it may be too fast to stop). Claims keep trains apart whatever the signals say, so a turn can't make a crash.
- **The i button** (`info(key, html)` in `ui/parts.js`): one part for every panel, 44 px, its text opens in place under its row (class `withinfo`), by tap, mouse and keys. Which are open is kept there, so a panel drawn afresh keeps them; another panel closes them. A panel drawn afresh also gives the keys back to the button that had them.
- **Tests** turnsignal: each kind, undo, pair, the train about to pass, signals turned at random in traffic (nothing touches, no train stops harder than without). Scene signalturn: phone, desk.

## 116. The i button in the store (26 Dec 2026, step Q5)
- **Every card** of the store and of Change wagons has one (`withInfo` in `ui/stockinfo.js`, with `info` of §115): what it is for, good, less good, and its limits: speed (and with the engine at the back), hills, coal and water; for wagons what they carry, where it is loaded and unloaded, length and weight.
- **Figures** come from `data/stock.json`; the words are in `ui/strings-stock.js` (`T.stockInfo`). Hills: `slopeLoad` in `sim/rail/trains.js`, the load at which the engine's pull just holds on the steepest slope (2.5 %); with more, trains crawl at 8 km/h.
- **Tests** stockinfo: a text for everything in the data, what the words claim (strongest, cheapest, …) checked against the data, real trains up the slope with a little less and a little more than said. Scene stockinfo: 360 px by touch, a desk by keys.

## 117. Wood, iron and coal in the top bar (26 Dec 2026, step Q6)
- **The bar** (`ui/hud.js`): the date and time are gone; `barGoods` in `ui/goodpanel.js` shows the three amounts at every width, in whole tonnes, short from a thousand on (`brief`: 1.2K, 34K; rounded down). The bar is as high as before.
- **The panel** is a page of the Money panel's frame (`moneyPanel.good(kind)`): in store, the i button (what it is, what it is for, how to get it, with the share from `data/stores.json`), the price now and what selling pays, a way to the market, and two graphs: in store, and what came in and went out.
- **The months** (`world.stores.months`, 240 at most): at the end of each month what is in store, hauled in, used up, bought and sold. **Save v40** (`stores.months`; `month` and `last` have `bought` and `sold`); older games start with none.
- `graph()` takes `unit` and `say`, for graphs that don't show pounds.
- **Tests** goods; scene goods (360 px by touch, a desk by mouse and keys), topbar at five sizes.

## 118. One thing after another: progression, the repair engine, wear on a tap (planned 26 Dec 2026, phase S)
The player's wish of 26 Dec 2026: first rails between towns, a little later wood, then iron and coal, so that there is progress without too much at once; starting supplies that make up for iron and coal coming later; upgrades are nice to have; the repair train a locomotive of its own; a tap on track shows how worn it is.

**The player's answers:** wood, iron and coal open one at a time, after goals · all extra supplies at the start (no deliveries, no cheap market) · the repair engine is a crane engine, all in one, without wagons · upgrades: better track, better engines, "unlock signals early game". Not chosen, so not planned: better service (waiting rooms, gas light), faster works.

### 118.1 What good progression is (read 26 Dec 2026)
- **One thing at a time, spread out, and learnt by doing.** George Fan on Plants vs. Zombies: let the player do and not read, spread the mechanics (money matters only after level 10), show a thing once, few words (eight at most on the screen), messages that don't stop the game, tips only for who needs them. Players want to learn more once they care about the game. [Ten tips](https://gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan)
- **No step much steeper than the last, and each step wants the next.** Factorio changed its science packs because the third one suddenly asked too much; the new recipes make the player want what comes after. [Friday Facts 275](https://factorio.com/blog/post/fff-275)
- **Goals more than size alone, and a choice.** Cities: Skylines II gives points for building as well as for growing, to spend in the order one likes, so nobody has to grow a huge city first. [Diary 10](https://colossalorder.fi/news/development-diary-10-game-progression/)
- **Small bumps feel better than a straight line**, and several small gates better than one hard one. [SimCity BuildIt, one writer's study](https://www.gamedeveloper.com/design/progression-control-in-sim-city-buildit)
- **Not too slow either.** New things until late, but a thin beginning loses players, and what was explained must be there to read again. [Late mechanics, one writer's notes](https://saschb2b.github.io/game-mechanics/concepts/late-introduced-mechanics)

### 118.2 How it goes now, measured
Automatic player, 4 worlds of 256² (d1, s1, b2, g7), minutes at 1x. It is no person: it builds fast and never looks around, so a player will be slower.
- **Wood opens after 4 to 9 minutes** (200 passengers), in three of the four worlds with a single train running, just when the second train and its lesson about signals come. Coal and iron open together (200 t of logs).
- **Iron runs short first**, not coal: with 300 t at the start all is spent after about two lines, and 150 to 430 t was bought before iron opened (g7 never got that far). Coal (100 t) lasts 80 to 130 minutes.
- **Track is first worn after 77 to 114 minutes**, so upkeep comes late by itself.
- With stores that never run out (`node tools/pace.js`) and the openings of §118.3:

| used by then | wood | iron | coal | minutes |
|---|---|---|---|---|
| first line | 137-234 t | 149-216 t | 0 | 0 |
| wood opens | 171-386 t | 221-429 t | 0-10 t | 5-25 |
| iron opens | 501-595 t | 628-647 t | 11-45 t | 32-55 |
| first mine line built | 684-859 t | 829-972 t | 26-54 t | 45-60 |

(g7 finds no wood line in this run; its numbers count for the first two rows only.)

### 118.3 The stages
| Stage | Opens when | What is new |
|---|---|---|
| 1 Passengers | the start | track, routes, junctions, halts, stations, depots; coaches; the two small engines and the 4-4-0 |
| 2 Signals | the first 50 passengers (the first milestone, after 2-3 minutes) | the Signals tool; ready before the second train, whose lesson (§105) then explains them |
| 3 Wood | two trains and 3 villages served, **or** 1,000 passengers | wood stations, timber wagons, plans of the goods engine; then: treated sleepers |
| 4 Iron | 100 t of logs brought, **or** 4,000 passengers | stations at iron mines and factories, hoppers, the repair engine; then: steel rails, stronger brakes |
| 5 Coal | 100 t of iron ore brought, **or** 10,000 passengers | stations at coal mines, coal stages, plans of the heavy engines; then: better firing |
- **"Or"** keeps anyone from getting stuck: who only wants passengers gets there too. A stage whose works aren't on the map, or can't be used without another, is passed over.
- **What isn't open isn't in the way:** its tool, wagons and upgrades aren't in the bar and the store. The Milestones tab names the next stage and how far one is; the panel of a works says when it opens. Never a locked button in the build bar.
- **Never two at once:** a stage waits until the last one has been open for 5 minutes of play at 1x. The repair engine also opens as soon as any track is half worn, whatever the stage.
- **The top bar** keeps wood, iron and coal from the start: the player asked for them there, and they are used from the first line on. The market too: it is the way out when something runs short.
- **"Everything open"**: a switch in New game for who knows the game. Off by default. The testing switch opens all, as now.
- **Old saves**: what a game could use stays usable. A game of v40 or older gets every stage open that it had reached under the old rules, and iron and coal together.

**The introductions, as built (S5, 27 Dec 2026).**
- **A message, then a card**, never both: the message keeps its nine seconds (or until it is tapped) and a card that is up steps aside for it, its place kept so that nothing moves. `ui/teller.js` shows messages one at a time: a stage first, then low stores, worn track and the track office, then trouble, then news; news that has waited 20 seconds is left out, it stands under Messages.
- **The cards** (`sim/intro.js`) of wood, iron and coal: a station at the mine, one where it goes, a train; over with the first load brought, however that came about. They say what, not how: the way there is the player's. "Show me" goes to works near the railway whose other end isn't far, or to the player's own once one has a station. Signals have no card: their lesson comes with the second train (§105).
- One at a time: after the guided start; the second train's lesson goes first; half a minute of rest between two. The last page goes by itself after half a minute. Done, put away or had in another game: not again, until a new game with the guided start.
- **The button of a new tool shines** until it is taken up, and once more when coal joins iron.
- How to play has "Wood, iron and coal". Saves v42.

### 118.4 The supplies
- **At the start 600 t of wood, 900 t of iron and 150 t of coal** (now 400, 300, 100). To be settled in S4 with `tools/pace.js`. Aim: when iron opens there is still iron for the mine line (some 200 to 300 t), but not for much more: running low is what makes iron worth bringing.
- **They can't be sold**: 900 t of iron would be worth some £35,000 on the market. Only what lies above the part of the start not yet used can be sold.
- The milestones that gave wood and iron give money of the same worth: the player chose one supply at the start and no deliveries.
- **A word when it runs low**, once for each good (at a quarter of the start, before anything is refused): "Your iron is running low." A tap opens its panel. With its stage open, the panel says where it comes from (it does already). (Coal has warnings of its own since §125, and is never bought by itself.) It never tells which line to build.

**As built (S4, 27 Dec 2026), §118.3 and §118.4.**
- `data/stages.json` holds the conditions and what is sold from which stage; `sim/stages.js` opens them, looks every second, and refuses what isn't open: yard stations, coal stages, engines, plans, wagons. Signals are only hidden in the bar: junction layouts still lay theirs. The testing switch opens all for as long as it is on.
- The 5 minutes count between two stages, not from the start of the game. A stage that is passed over holds nothing up; its engines still come at its number of passengers.
- One tool for both mines, called Iron, Coal or Coal & iron by what is open. A tap on a works opens a panel (new): what it does, when it opens, its stations, the nearest works it goes with.
- In the store, what isn't open isn't there; that now holds for company upgrades and the track office too, whose conditions are in Milestones.
- Supplies: **650 t of wood, 850 t of iron, 150 t of coal**. `free` in `sim/stores.js` is what may be sold: the start counts as used first, and undo gives it back. The company's value counts only what may be sold.
- The milestones of 200 passengers, 200 t of logs and the one that opens steel bridges pay £3,500, £6,000 and £9,000 instead of goods.
- Measured with the automatic player, six worlds (minutes at 1x; iron left when iron opens):

| World | signals | second train | wood | iron | coal | iron left |
|---|---|---|---|---|---|---|
| d1 | 3.0 | 5.0 | 8.0 | 25.4 | 37.2 | 272 t |
| s1 | 2.3 | 5.0 | 7.3 | 30.1 | 45.7 | 389 t |
| b2 | 3.0 | 5.0 | 20.2 | 43.1 | 54.2 | 182 t |
| k4 | 3.3 | 5.0 | 10.2 | 36.8 | 44.4 | 195 t |
| h1 | 2.8 | 5.0 | 15.4 | 28.1 | 37.6 | 389 t |
| g7 | 2.1 | 5.0 | 11.8 | 36.4 | 85.8 | **649 t** |

- **g7 is out of bounds** (150 to 400 t): there the automatic player finds no place for a third line, builds nothing for half an hour and so keeps its iron. Less at the start would leave k4 and b2 with too little for a mine line.

**Measured again at the end of phase S (S7, 27 Dec 2026)**, the automatic player, minutes at 1x, tons of iron left when iron opens:

| World | Normal: wood, iron, coal | iron left | Long: wood, iron, coal | iron left | Hard: wood, iron, coal | iron left | Relaxed: wood, iron, coal | iron left |
|---|---|---|---|---|---|---|---|---|
| d1 | 8, 25, 69 | 320 | 8, 32, 69 | 455 | 8, 34, 73 | 600 | 8, 15, 42 | 448 |
| s1 | 7, 30, 67 | 389 | 7, 31, 68 | 389 | 13, 20, 87 | 702 | 7, 15, 41 | 411 |
| b2 | 20, 43, 79 | 182 | 24, 32, 131 | 385 | 24, 32, 142 | 508 | 8, 17, 44 | 343 |
| k4 | 10, 37, 79 | 196 | 15, 40, 82 | 402 | 18, 27, 115 | 555 | 8, 17, 39 | 353 |
| h1 | 15, 28, 58 | 389 | 15, 28, 103 | 389 | 15, 28, 103 | 514 | 15, 28, 43 | 500 |
| g7 | 12, 36, 86 | 649 | 12, 36, 86 | 649 | 12, 36, 86 | 857 | 12, 36, 86 | 697 |

- Signals open after 2 to 3 minutes everywhere, before the second train. At least 5 minutes lie between two stages. No good is at 0 before its stage.
- **The supplies stay as they are.** On normal, five of six worlds are within 150 to 400 t. Out of it: g7 at every setting, d1 (455 t) and k4 (402 t) at long, and most worlds on hard and relaxed. On hard the start is about 1.3 times as large, as building costs are; the automatic player builds less there, so more is left. Less at the start would leave b2 and k4 short of iron for a mine line on normal.
- **g7**: four villages, and the only second line is longer than the 170 tiles the automatic player allows itself. A player can build it: then 343 t is left when iron opens, within the bounds.
- The first half hour by touch on a phone (scene halfhour): guided start done after 12 minutes, wood opens after 22, the first logs are in after 24, £24,500 in hand, no loan, nobody stuck.

**Money**, thousands of £ less the loan. On normal, each half hour:

| World | ½ h | 1 | 1½ | 2 | 2½ | 3 | 3½ | 4 | 4½ | 5 | 5½ | 6 h |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| d1 | 18 | 84 | 120 | 190 | 275 | 386 | 508 | 604 | 727 | 833 | 947 | 1061 |
| s1 | 27 | 47 | 26 | 68 | 90 | 190 | 299 | 370 | 473 | 584 | 684 | 782 |
| b2 | 20 | 31 | 34 | 20 | 141 | 265 | 405 | 501 | 624 | 756 | 868 | 981 |
| g7 | 81 | 113 | 133 | 143 | 160 | 176 | 183 | 197 | 213 | 220 | 232 | 243 |
| h1 | 37 | 62 | 138 | 277 | 400 | 551 | 704 | 865 | 1007 | 1155 | 1305 | 1448 |
| k4 | 29 | 30 | 62 | 115 | 223 | 314 | 432 | 554 | 672 | 789 | 873 | 962 |

After six years, before phase S (`e198cb6`) and now:

| World | Normal | Long | Hard | Relaxed |
|---|---|---|---|---|
| d1 | 548, 1061 | 59, 285 | ran out of money, 93 | 1578, 1866 |
| s1 | 386, 782 | ran out of money, 138 | ran out of money, 10 | 1027, 1775 |
| b2 | 543, 981 | -9, 235 | 5, -18 | 1629, 1958 |
| g7 | 181, 243 | 108, 149 | 43, 101 | 341, 398 |
| h1 | 596, 1448 | 4, 543 | 68, 667 | 1800, 2295 |
| k4 | 691, 962 | 55, 275 | -35, 188 | 1514, 1757 |

- **That is far more than 15 % more, and the reason is the start, not the income.** What a company earns in a year at the end is about the same (d1 £195,000 and £221,000, b2 £225,000 and £220,000, s1 £190,000 and £211,000). It gets there an hour to an hour and a half sooner: with the larger supplies nobody has to buy iron on the market for the first lines, and milestones pay money instead of goods. The player asked for the one large supply at the start.
- Hard stays hard: b2 and s1 end near nothing after six years.
- **No train was stuck at the end of any month** in these 24 games (before: one to three months in nearly every one). A message "held up" can still come up while a repair engine works.

### 118.5 The repair engine
- **A crane tank engine**: a small steam engine with a crane on it, tools and some rails; such engines were really built. Look for a real one with photographs, as in §71, and don't take a name for granted.
- `data/stock.json`: an engine with `works: true` that takes no wagons. First guess: 42 t, 50 km/h, £6,000 and 50 t of iron (a tank engine and a works wagon now cost £5,000 and 50 t).
- **It only repairs.** No route, no passengers; it waits in a depot, goes out, mends, goes home. Its panel opens with Repair. While it mends, the crane lifts out the old rail and lays a new one (§118.9).
- **The works wagon goes from the store.** Trains that have one keep it and go on mending (old saves); Clone leaves it out.
- One more train on the line: today's trains with a works wagon mend while they carry people. So look at jams on single lines, the track office (§48) and the automatic player, which gives each train a works wagon.

**As built, at work (S3, 27 Dec 2026).**
- `data/stock.json`: `crane`, 42 t, 62 kN, 180 kW, 50 km/h both ways, £6,000 and 50 t of iron, £20 a day, not £50 as the tank engine: it stands at home nine tenths of the time. The works wagon is `old`: no card in the store, `buy` refuses it ('old'), Change wagons keeps the one a train has, Clone leaves it out.
- **It mends the piece ahead of it** and rolls on over new track; it stops just before the piece and claims it (`repair.spot(tr)` → `{ key, q, hand }`). Worn track under it: it rolls off first, the way it has room; without room the crew mends by hand.
- **Letting others by** (`sim/rail/aside.js`). In nobody's way, it doesn't set out while a train comes along the track it would run onto (`clear`; it goes after about a hundred seconds all the same). Met on the way, it goes to the nearest track off the others' ways: a depot, a siding, the end of the line (`aside`), and returns when they are by. **While it mends it gives way to nobody**: the others wait at their stations until all is mended, as with the works wagon. Making way during the work was tried: with two trains on a line it hardly mended at all, and fares fell to a quarter.
- When done it goes home to the depot it was bought in, not to the nearest: there it kept trains from their coal. (Since W1 it stands still when done, §122.4.)
- **What it can't get at, by hand**: on a single line it and a standing train may never change places. The crew walks up to 12 tiles past a train that stands right before it, and mends there (`beyond`).
- Its panel opens with Repair track, has no Route and no Change wagons; its state says ready in the depot, on its way, mending, letting another by. The second train's lesson and the guided start don't count it as a train.
- **Money**, thousands of £ less the loan after six years, before (engine with works wagon) and now. One train on the line: d1 392 and 405, s1 258 and 269, a1 249 and 247, g1 295 and 299. Two trains: d1 161 and 143, s1 150 and 147, a1 128 and 129, g1 166 and 167. In d1 the game before still had 138 worn pieces to mend.
- **Twelve random networks** with 5 to 16 trains and four repair trains, before and now: trains waiting in a circle 3142 and 2143 (counted each second), held up 34,600 and 30,600, tiles run by the others the same or more, nothing touches.
- **Found on the way**: at a platform that ends exactly at the buffers, a train could turn round for ever without calling, by rounding (`bufferplatform.test.js`). And a train on its way to a depot that waits at a red signal now also looks for a way back.

**Its turn, and the end of the line (S7, 27 Dec 2026).** The whole games showed repair engines that hardly got to work, and trains held up by it:
- It let others by without end when two trains took turns on a single line. After about a hundred seconds of that it now waits for its turn at the red signal and lets nobody by until it has had it (`TURN`, `orders.js`).
- Worn track at the buffers behind a platform was out of the crew's reach. Where the track ends they now walk up to 32 tiles past a standing train (`END`, `repair.js`).
- It waited out of courtesy for a train that stood at red because of the engine itself: both waited, up to a hundred seconds. Such a train no longer counts as coming (`clear`, `aside.js`).
- In a saved moment of d1 it was done after 58 steps instead of 24,506.
- **Two trains on a line in d1**, the 11 to 12 % lost in S3 and S3b: £183,000 after six years now, £156,000 before phase S. s1 173 and 148, a1 158 and 126, g1 195 and 164. One train: d1 424 and 392, s1 282 and 258, a1 260 and 249, g1 311 and 295. Price and time a piece stay as they are.
- **Still long:** a line worn from end to end is mended in one go, 5.3 seconds a piece with the rolling, and trains behind it can stand up to 24 minutes at 1x (before phase S at most 12). The three seconds of the lift stay, so that it can be followed; the second crew halves them, and mending sooner keeps it short.

**As built, its looks (S2, 27 Dec 2026).** After real ones; photographs were looked at, nothing was copied:
- Andrew Barclay 880 of 1902, "Glenfield No. 1", an 0-4-0 crane tank (ribblesteam.org.uk): green lined in cream, a turning jib of 16 ft for 5 tons with a large spoked gear wheel, maroon wheels, red rods. The colours, the gear wheel and the wheels come from it.
- Robert Stephenson & Hawthorns 1082 of 1950 (collection.powerhouse.com.au/object/139042): jib 6.63 m, wheels 3 ft 3 in, 39 t 9 cwt, 4.0 m high, 2.5 m wide, a counterweight of 3 t. The measures come from it.
- Also read: the North Eastern Railway's class H1 (lner.info/locos/J/j78.php) and the South Eastern Railway's 302 (sremg.org.uk/steam/ser_st-crane.shtml). The first crane engine: Dübs, Glasgow, 1868.
- `models/locos/cranetank.js`: the body, the wheels and rods, and the crane (`jib(pose, S)`). A pose is `turn` (radians, 0 = ahead), `out`, `down` (0 to 1) and `wound` (radians, the gear wheel). `hookAt(pose)` says where the hook is, for S3b. New rails in a rack on its left, a rusty one on its right, "P.WAY" (permanent way) on the tanks.
- **Unlike the real ones**: the jib is in two parts that slide. A real one is always at its full length and stands out over the buffers; this one stays within the engine's own length on the way and reaches one tile past either end at work.
- `render/jib.js` draws the crane each frame (0.8 ms at 4x, 0.2 ms at 2x); at 1x and smaller it is a sprite made when first needed, 128 ways round. Nothing of it is in the atlas, which grew by about 110 KB; the engine takes less room there than any of the other nine. `cranes.pose` gives the pose, at rest for now.

### 118.6 Track, tapped
- A tap on track, when nothing else is meant (§102: things on it, stations, trains and villages go first), opens a small panel **Track**: how worn that piece is, as a bar and in per cent; how fast trains may go there now, and at what wear they get slower; the worst piece between here and the next switch or station; how much iron mending takes. The i button says what wear is.
- That stretch shows in the colours of wear (`render/wearline.js`) as long as the panel is open.
- With a repair engine: a button that has it mend this stretch. Without one: only what is so.
- Not while building, driving, or choosing track in Repair or Route.
- **As built (S1, 27 Dec 2026).** `ui/trackpanel.js` (`trackAt`: the piece under a finger; the panel), `sim/track/stretch.js` (`stretchOf`, `wearHere`, `mendStretch`), `repair.nearest`, `piecesOnScreen` in `wearline.js`.
  - A tap counts for track within 0.4 of a finger's reach (or 6 px at 1x), last of all in `thingAt`. A bridge goes before the line below it, but only on the deck itself; a tunnel has no tap.
  - The speed shown is the lower of the bend's and the wear's, and the panel says which of the two it is; it says when trains get slower only where wear will be slower than the bend.
  - A stretch ends at a switch, a station or the end of the line; on a station's track it is that one piece (in practice the tap means the station).
  - The button sends a free repair train before one at work, and one the player stopped on the line last; among these the nearest that can get there. No train or no way: a message says so. The office's iron to keep doesn't count here, as in Repair.
  - The panel's stretch costs 0.18 ms a picture (scene tracktap).

### 118.7 Upgrades
Bought in the store as now (§56), each once, each with a goal of its stage. At most two new ones at a time and too dear to take both at once, so that there is a choice. Each has something to see, not only a number.
| Upgrade | Stage | What it does | To see |
|---|---|---|---|
| Treated sleepers | wood | track wears 25 % slower | darker sleepers |
| Steel rails | iron | another 35 % slower | brighter rails |
| Stronger brakes | iron | trains brake a quarter harder: they run on longer before a stop | brake hoses on engines and wagons, if it costs little |
| Better firing | coal | a fifth less coal and water | thinner smoke |
| Second repair crew | 100 pieces mended | mends twice as fast | two people beside the crane engine |
Those of today (junction and grand stations, faster machinery, steel arch) stay with their goals. "Unlock signals early" is read as: signals are the first thing to open (stage 2), for nothing, not something to buy.

**As built (S6, 27 Dec 2026).**
| Upgrade | Opens with | Price | What it brings a company of three to six trains in a year |
|---|---|---|---|
| Treated sleepers | 200 t of logs | £2,000, 10 t wood | £1,000 or more |
| Steel rails | 200 t of iron ore | £3,000, 10 t iron | £2,500 or more without the sleepers, less with them |
| Stronger brakes | 200 t of iron ore | £2,500, 5 t iron | about £1,000 |
| Better firing | 200 t of coal | £2,500 | about £850 |
| Second repair crew | 100 pieces mended | £2,500, 5 t wood | about £1,700 once there is track to mend |
- Measured with the automatic player on four worlds, four years each, with one upgrade from the start and without (`upgradepay.test.js` keeps one world). Each is earned back in one to five years, the brakes in d1 last.
- **"Too dear to take both at once" could not be met together with "pays itself back":** a company has £60,000 when iron opens, and an upgrade that brings £1,000 a year can't cost that much. Paying back went first. **Settled in S7: the prices stay.** A choice between two that both pay is a matter of order; a price of £30,000 would make neither worth buying.
- Three milestones are new: iron ore, coal, pieces mended. Saves are v43; what an older game has reached counts without its reward.
- All track changes at once when sleepers or rails are bought, old and new, worn track too (rust still covers steel). Undo puts everything back.
- The second crew: one with the lifted rail, one who goes on hammering at the other rail; they ride at the cab, the first two before the smokebox.
- Hoses show at 2x and 4x; a frame takes as long as before.

### 118.8 Choices made while planning, to confirm
1. Signals open at 50 passengers, before the second train. Reason: the lesson about them starts with the second train.
2. What isn't open is hidden, not greyed. Reason: fewer buttons at the start is the point of it.
3. The starting supplies can't be sold. Reason: they would be the quickest money in the game.
4. The crane engine takes no wagons at all. Reason: "dedicated"; a train that does both is what it replaces.
5. All numbers above are first guesses until S4 and S7 have measured them.
6. Mending takes about twice as long as now. Reason: in two seconds a lift can't be followed. If the line is closed too long by it, S3b makes it shorter.

### 118.9 Mending, to be seen (added 26 Dec 2026, step S3b)
The player: "I also want a cool repair train animation that is simple but somewhat believably repairs the track."

**Now:** the train stands on the worn track and mends the pieces under it, rear first, two seconds each at 1x (`repair.js`). Nothing moves; the rust is suddenly gone. A rail can't be lifted with an engine on top of it, so first the place of work changes.

**Where it works.** The engine stops just before the worn piece and works on the one ahead of it, over its front or, running backwards, over its back: the crane turns either way. Then it rolls on over the new track to the next piece. So one sees it go forward, tile by tile, with rust before it and clean track behind it.
- Worn track it stands on when it starts: it first moves off it, the way it has room. Without room (the end of a line, a train behind it) the crew mends it by hand, without the crane.
- It claims the piece it works on, as it does the track it runs over: no other train comes there.

**One piece, one lift, about four seconds at 1x** (a first guess; 2 seconds is too short to follow):

| Part of the time | Crane | Crew of two |
|---|---|---|
| 0-20 % | turns over the track, the hook comes down | knock the old rail loose |
| 20-45 % | lifts the rusty rail and swings it aside, onto the engine | stand back |
| 45-75 % | brings a bright rail and lowers it | guide it with their hands |
| 75-100 % | hook up, back to the middle | hammer it down in turns, small sparks; dust from the ballast |

- **The change from worn to new happens in that dust**, at the end, so that no jump shows. While the old rail is up, its place shows bare sleepers.
- One rail stands for the whole piece: simple, and enough to believe. In a bend it is the same straight rail.
- **Waiting for iron:** the hook hangs still and the crew leans on their shovels, so that one sees why nothing happens. At night the engine's lamp lights the work.
- **Second repair crew** (§118.7): two more people, everything twice as fast.
- **By zoom:** 2x and 4x all of it; 1x the crane, the rail and the crew as small figures, without sparks; further out nothing but the engine.
- **Sound:** hammer on steel, in time with the strokes, and the crane's rattle; under the slider the trains have; not at 4x speed.
- Trains of old saves with a works wagon: the crew with hammers beside the wagon, without the lift, over the track they stand on as now.

**How it is built.** `render/mending.js` (new): the pose is worked out from the train's `mending` and nothing else, so it stops with the pause, goes along with 1x to 4x, and adds nothing to the save. The crane and hook are steps of the engine's model (S2), the crew figures of `models/life/`, sparks and dust go through `render/steam.js`. In `sim/rail/repair.js` only the place of work and the time a piece takes change.

**As built (S3b, 27 Dec 2026).**
- **Three seconds a piece** (`steps` 30 in `data/track.json`), not four: with four, two trains on a line earned up to 12 % less in six years; with three at most 6 % less than with two seconds.
- `render/mending.js` (`mendOf`): the crane, the rail on its hook, the two men and the state of the piece, from `tr.mending` alone; between two steps it goes on smoothly. `render/mendsprites.js` makes sprites of it. `models/life/crew.js`: standing, leaning on a shovel, walking, six steps of a swing, eight of holding a rail; their hands and hammer are found by arithmetic, so they meet the rail.
- The old rail goes to the rack on the engine's right, the new one comes from the rack on its left; the hook runs in along the jib to reach them. While the crane carries, one man steps down the bank, the other over to the far side. Between two pieces they walk along; over a longer way they ride on the engine.
- **The track itself** (`mend` in `render/finetrack.js`): from the lift on the piece lacks that one rail; under the dust it turns new dot by dot, to just what new track looks like.
- **By night** a work lamp under the tip of the jib lights the rail and the crew: running backwards, the engine's own lamps shine the wrong way.
- The crane and the rail throw their shadow on the ground.
- Sparks at 2x and 4x only, a puff at each blow and dust at the end also at 1x.
- **Sound**: `spike` and `derrick` in `core/synth.js`; Sound settings have a slider "Track repairs" among the trains. The blows are set a moment ahead, so that they fall when they are seen. Not at 4x speed.
- By hand (an old works wagon, or no room for the crane): two men hammer beside the piece, which turns new at the end; no lift.
- A picture with three repair engines at work takes as long as with them at rest (scene mending): 3.2 ms at 1x, 2.2 at 2x, about 4.7 at 4x.

### 118.10 Room for the map on a phone (S7, 27 Dec 2026)
- **What was tapped stays in sight.** On an upright phone a panel lies over the upper half, and the track, train or station tapped there was under it. The map now slides just far enough that it stands between the panel and the tools (`ui/makeroom.js`); dragging the map stops the slide. A followed train runs in that free part. Where the panel leaves too little, it is made lower: the train panel without its picture, all of them 70 px less.
- **On its side** (480 px high or less): with a tool in use the other tools fold away and its own buttons stand beside it. Cancel, or a tap on the tool, brings them back. Not while the guided start points at a tool. The map keeps at least 165 px at 844 x 390 (was 85) and 146 px at 667 x 375 (was 5), for every tool.
- The store warned of platforms too short at stations the wagons never call at (a timber train and the passenger stations); it now looks only at those that suit them.
- Test `makeroom.test.js`, scenes phoneroom, halfhour.

## 119. Trains do the switching (26 Dec 2026)
The player: "Trains tend to not set the switches by themselves so they run loops. It's very confusing. I just want the trains to do the switching, like in factorio."

**What was wrong.** Trains with a route always set their switches. Trains without one followed the switches as they lay, with rules of their own for loops (§101) and passing places (§106). In the player's save two such trains ran round a triangle before Fenley and back again, and never called there.

**The player's answers.**
1. A train without stops waits, and a message says so. The Route panel gets "All suitable stations": the train then visits every station that suits its wagons.
2. Tapping a switch is gone altogether.
3. Two trains that jam each other on a single line are left to the player to solve.

**How it works.**
- `Orders.idle`: no driver, no stops, no depot to go to, no track to mend. Such a train brakes, stands and claims nothing. After ten seconds it is an alert ('nostops', stuck.js) with a Route button. Not for one the player stopped, nor for a repair train.
- `allstops.js`: suitable is a halt or station for coaches, a wood station for timber wagons, a coal and iron station for hoppers. The brake van's seats don't count on a goods train. It goes to the nearest station it hasn't had each time, by track, and calls at those it passes: there and back on a line, round and round on a ring. At most 24 stops.
- The outcome is a plain list of stops. A station built later, or other wagons, don't change it: press the button again.
- Gone: the rules for trains without a route (`passing.js`, half of `facing.js`), so §106 and what §101 says of them no longer hold.
- The guided start asks for the stops in its step "Off it goes".

## 120. Signals in tight places (27 Dec 2026, step T1)
The player, with a picture of a junction: "The signals are a mess in tight spaces. Tapping a signal makes it disappear, but sometimes you want to have two signals close to each other. Or when you want the signal to change direction. Tapping a signal when the signal button is active should open a small menu with what to do: change direction or delete it. The arrows are too big."

### 120.1 What is wrong, measured
- **A tap on a signal misses it.** The tool looks for the track under the finger (`pieceNear`), never for the signal drawn there. A signal is drawn beside the track and stands up from it: a tap on its middle or its lamp meant another joint at all three zooms and in all three directions tried (12 of 12); only its foot was right. So a tap changes or adds a signal next door.
- **One tap, four meanings.** One way, the other way, both, gone (`cycle`), and with another kind chosen it changes the kind. Nothing shows which comes next, except a line of text afterwards.
- **The arrows are longer than the room.** Joint: where two pieces of track meet, the only place for a signal.

| zoom | from joint to joint | on a diagonal | arrow now |
|---|---|---|---|
| 2x | 36 px | 16 px | 70 px |
| 1x | 18 px | 8 px | 40 px |
| 1/2 | 9 px | 4 px | 40 px |

  An arrow covers two to ten joints, and the signals on them.
- **Two signals close together are allowed already**, one at every joint. It is only the tapping that gets in the way.

### 120.2 Tapping, with the Signals tool on
| Tap on | Does |
|---|---|
| a signal as it is drawn (post, arm, lamp or its arrow) | picks it: a ring round it, and its menu. Nothing changes yet |
| track with no signal there | puts a signal of the chosen kind, one direction, as now |
| the same place again | the signal just put is picked: its menu, never "gone" |
| anywhere else, or the X | closes the menu, and does nothing more |
- **Signals first, then track**; of several signals the nearest to the finger. The reach is 22 px (a finger's 44 px), and smaller where the track itself is clearly nearer.
- **Too close to tell apart?** The same tap again picks the next signal within reach, and the ring moves.
- A drag along track, "Whole line" and "Every 8" stay as they are, also when the drag starts on a signal.

### 120.3 The menu
A small panel beside the signal, never over it, always whole on the screen and clear of the build bar; buttons of 44 px. It moves with the map.
1. **Change direction.** To the other side of the joint, as in the signal's own panel (`builder.turnSignal`, §115). Free. The menu stays open, so that one sees the arrow turn.
2. **Both directions** / **One direction.** Adds the signal for the other way, or takes away one of the two; with the price. With a pair, "Change direction" is not there. Not for one-way signals: two of them would close the line.
3. **Another close by.** Rings at the nearest free joint before and after it; a tap goes to the nearer ring, so there is no need to aim. The new signal has the same kind and direction and is picked in turn: a row of them is quickly put.
4. **Delete.** At once, with the money back as now; Undo brings it back. No question first.
- **Kind:** while a signal is picked, Block, Path and One-way in the bar show its kind, and a tap there changes it. Without a signal picked they choose the next one's, as now.
- What can't be done stays visible but off, with the reason (a train is coming, a bridge on the other side).
- Each action is one step for Undo. Desktop: Esc closes, Delete deletes.

### 120.4 The arrows
- **A small arrow head on the track itself**, at the joint, instead of a long arrow beside it: what belongs to which track is then plain. Never longer than 0.8 of the way to the next joint; for both directions two half ones, back to back.
- Sizes: some 24 px at 2x on straight track, 12 px on a diagonal. Where less than 8 px would be left only the picked signal has one; the lamps still show where the signals are.
- The picked signal: a gold ring, its arrow gold and larger. The plan of a drag: the same small arrows, green or red.
- The lamps get no wider than the room to the next one, so that a row of signals stays a row.
- The coloured blocks stay.

### 120.5 How it is built
- `ui/signalpick.js` (new): which signal a point means, the next one within reach. Uses `signalSpots`, stretched from foot to lamp, which the tap without the tool (`ui/worldtap.js`) then uses too.
- `ui/signalmenu.js` (new): the menu; words in `T.signals`. `ui/signaltool.js` keeps drags and new signals.
- `sim/build/signalplan.js`: `cycle` goes; new `bothWays`, `oneWay`, `beside` (the free joints before and after), beside `turnPlan`. All through `builder.signals`: prices and Undo as now, nothing new in the save.
- `render/signals.js`: `signalMark` new, with the room to the next joint.
- The second train's lesson (§105) keeps its rings; its words about the arrow still fit.

### 120.6 Choices made while planning
Number 3 is confirmed. The others were shown to the player or stand here only; build them as written unless the player says otherwise.
1. Delete without asking. Reason: Undo is one tap away.
2. A second tap on the same place opens the menu and no longer turns the signal. Reason: a tap then always means the same.
3. "Another close by": **confirmed by the player** ("Add it to the plan"). Reason: on a diagonal at 1x the joints are 8 px apart, too close for any finger.
4. Both directions stays possible, from the menu. Reason: the tap that made them goes.
5. Without the tool, a tap on a signal opens its panel as now (what it shows and why). Reason: looking is not building.

### 120.7 As built
- Scene signalmenu, tests `signaltap.test.js`: 4 directions, 3 zooms, alone, in rows on neighbouring joints and in pairs: a tap on foot, middle, lamp or arrow finds its signal every time.
- "Delete" says what comes back. While "Another close by" is on, the menu is only its title and an X, so that the rings stay free; a tap further than 90 px from both rings puts nothing.
- A one-way signal is also refused by changing a signal's kind, when a train is coming against it or its joint has a pair.
- On a low screen (480 px) the row of tools hides while the menu is open: the build bar left 85 px of the map there.
- The signal picked without the tool (§115) shows the larger of the new arrows, white.
- Since S7 the other tools have room on a low screen too: §118.10.

## 121. The safety brake, only when there is a train (27 Dec 2026, step T0)
The player, driving by hand: "I can't drive my train further because it says 'Train ahead: the safety brake is on' even though I could fit through."

### 121.1 What is wrong, measured
- **A train holds track behind it that it has already left.** Each train keeps one tile and what is left of a piece (up to 2 tiles in all) of its path behind its tail (`MARGIN` in `path.js`), for drawing between two steps. `refreshOcc` in `trains.js` counts that as track it stands on. In 8 random networks 24,568 of 27,246 looks at a standing train (90 %) found at least one whole piece held behind it with nothing on it.
- **So a junction stays shut.** A train parked on one track of a loop, its rear a whole tile clear of where the tracks join, 1.4 tiles between the two trains: the one driven past it on the other track still stops there, with this message. By itself it would be kept waiting the same way.
- **The cab lets you onto the taken track without a word.** With one track taken and the other free, the train goes on by the way the switch lies, passes the switch and stops behind the other train. Left and right are then off, and nothing says that only going back helps.
- Not the cause: track another train has only claimed. In 24 random networks with a driver no lasting stop came from that.
- **Proven on the player's own save** (27 Dec, `tests/sim/jams/brake.stoom`, with a picture). Train 1 (green) stands at 680,993 before the join at 679,993. Train 3 (brown) went into the side track backwards, so the engine that faces the junction is its rear. It is 3.2 tiles long and holds 5.2: the last 2 are empty, and one of them is the join. The trains are 1.7 tiles apart. Driven by hand with full right of way, train 1 moves 0 tiles in 700 steps. With change 1 below tried on the same save it runs on at once, 88 tiles, never nearer than 1.5 tiles to another train.

### 121.2 What changes
1. **A train holds the track under it, and no more**: the pieces between its front and its rear, plus the 0.3 tiles kept between trains (`GAP`). The longer path stays, for drawing only. It holds for every train, driven or not: signals, switches and junctions come free a tile sooner.
2. **The cab says which train and how far**: "Train 2 stands 40 m ahead".
3. **The three ways show what is on them**: a way with a train on it before the next switch gets a small red mark on its button. The player still chooses.
4. **Past the switch already**, with the other way free: "The other track is free: go back over the switch". Reverse is lit.
- **What stays:** trains never touch. Where the tracks meet, two cars side by side need some 0.7 tiles between their middles; closer than that the brake is right.
- Saves stay as they are.

### 121.3 As built
- `held(tr)` in `path.js`: the first piece of its path a train still holds. `occ`, the blocks of the signals and their red dashes go by it. Track it has just left is in `trains.left`: free to run on, not to lift or build over.
- `driving.traffic(tr, see)`: the first train on the way and how far, the train on each way before the next switch, and whether the other side is free. The cab shows it (scene cabtraffic).
- **Measured.** Random networks, old against new: standing for good 75 and 75 of 150 trains, 77 and 77 of 150, 102 and 102 of 140; run as far, within 1 %. Five years with the automatic player: d1 £353,000 and £356,000, b2 £319,000 and £349,000; in s1 its second works line comes at another moment.
- **A loop with two platforms at one end only is too small for three trains**: two in the loop, one at the single platform, and nobody can go. Before, 21 of 26 moments for the third to set out ended so, now 25 of 26. The test had one of the lucky ones; it now has two platforms at both ends, and five moments.
- **The player is told in time** (S7, `stuck.test.js`): the warning that these trains can lock each other in comes as soon as the third gets its route, not with two trains, and not when the loop has one-way signals.
- The automatic player tries again the next month when a train was just passing where it wanted to build, not after three.
- Two scenes were staged anew, their checks kept: in manytrains the two trains that meet first are read from the game (now 1 and 3); in signals the train ahead stops two tiles earlier, as its rear now frees the block sooner.

## 122. Trains stored in the depot (planned 27 Dec 2026, phase W)
The player: "When trains are sent to the depot, I want them to disappear into the depot where they are stored. Create a storage button where you can see which trains are stored there. This way you can send the repair train back to the depot when you don't need it anymore, for example."

**The player's answers (27 Dec 2026).**
1. No limit: a depot stores as many trains as you like.
2. A stored train costs nothing.
3. The repair train: "I just want to be able to send it back. When it has no orders it should just stand still. All trains should stand still without orders."

### 122.1 How it goes now
- "Go to depot" brings a train to the nearest free depot; there it stops with its engine on the depot's tile and its wagons out on the line. It keeps that track taken, so a depot holds one train and the next has to find another one.
- It goes on costing its running costs every day.
- The repair engine goes home by itself when all is mended (`ended` in `sim/rail/repair.js`). Other trains without stops stand still since §119.

### 122.2 Into the depot
- **Go to depot stores the train.** It rolls in through the door and is gone from the map: no track taken, no claim, not in the way of anyone. The next train can come in behind it. A train that already stands in a depot goes in at once.
- **Only when sent.** A train that comes for coal, water, a service or an overhaul by itself stops as now and goes on with its route.
- It fills up with coal and water as it comes in, as now. In there nothing wears, burns or costs.
- It keeps its name, route, wagons, wear, setting for Auto service and its figures. A load of goods stays on its wagons. People still on board get out at the depot and pay nothing; the button's tip says how many there are.
- "Don't go to depot" calls it off for as long as it has not reached the door.
- **You choose the depot** (the player, 27 Dec 2026: "give a list of depots that are on that rail network so you can decide to which one it should go to"). Go to depot opens a list in the train's panel: every depot on the track that hangs together with where the train is, the nearest by track on top. Each row: "Depot near Fenley" (with a number where there are more), how far by track, how many trains are stored there, whether it has an engine shed. A tap sends the train.
  - The depots in the list get a mark in the world and on the map view, and a tap on one there does the same. "Show" on a row moves the map to it.
  - One it has no way to now (a one-way signal, a gap for its length) stands at the bottom, grey, with the reason. It can't be chosen.
  - With only one depot in reach the train goes there at once, and a message names it. With none: "There is no depot on this line", as a reason, not an empty list.
  - The train's state says where it goes: "To the depot near Fenley". If that depot is taken away on the way, the train stands still and an alert says why, with the list.
  - The same list for the repair engine and behind every Go to depot button in an alert. An engine sent by the track office goes back to the depot it came from. Visits by itself for coal, water or a service still go to the nearest that suits.

### 122.3 The Storage button
- **In the depot's panel, beside Store: "Storage (3)"**, with the number of trains; at 0 it is there too and says that Go to depot brings trains here.
- **The list:** each train with its picture, name, number of stops and condition, the last one in on top. A tap on one opens it with: **Send out**, Change wagons, Overhaul, Sell. All that needs a train to stand in a depot works from here too. A repair engine has **Repair track** instead of a route: choose the track and it comes out and goes there.
- **Send out:** it comes out by the door and takes up its route where it was. Without stops it stands still before the depot, and the message of §119 says that it has none. With a train on the track before the door it waits inside until there is room; the list says so, and Send out can be called off.
- **The list of all trains** shows stored trains at the bottom, under "Stored", with their depot; a tap goes to that depot's Storage. Find finds them there too.
- Demolish refuses a depot with trains in it: "Send out or sell the trains stored there first."

### 122.4 Without orders a train stands still
- **The repair engine too:** when its work is done, or taken away, it stands still where it is. It no longer goes home by itself. (This replaces "when done it goes home" in §118.5.) Its state says "Nothing to mend: standing still", and Go to depot is the first button then.
- Standing on a line it can be in the way. The player's to solve; the message about a train that is held up names it and gets a button Go to depot.
- **With Automatic repairs** (§48) the track office gives the orders: it takes an engine from storage when there is work and sends it back after. An engine that the player sent out stays out.

### 122.5 How it is built
- `sim/rail/storage.js` (new): `world.trains.stored`, a Map beside `list`. All that goes over `list` (running, claims, signals, drawing, sound, stuck trains, running costs) then leaves stored trains alone by itself.
- What must count both: company value (`books.js`), which engines are in use (`roster.used`), figures per train and their clearing (`money.js`, `books.js`), a station taken away (`orders.forget`, `note`), trains that belong to a depot (`builder.js`), the number of trains for stages and milestones (`stages.js`), the Trains and Money panels, Find, and the choice of a repair engine (`repair.nearest`, `trackoffice.free`). The second train's lesson counts running trains only.
- `inDepot`'s users for selling, wagons and overhauls accept a stored train.
- **Rolling in and out:** a train going in has a length already inside (`tr.inside`); its path gets shorter from the front and the track behind it comes free piece by piece. Out is the same the other way. Drawn up to the door only, with smoke and sound until the engine is in.
- **The chosen depot:** `tr.depotTo` (an id, 0 for a visit), the only goal of `goals(tr, 'depot')` when set; it replaces the repair engine's rule of its own depot first.
- Save: stored trains, `inside`, `depotTo`, those waiting to come out; the next `SAVE_VERSION` with a migration. Trains of older saves that stand in a depot stay as they stand; Go to depot stores them.

### 122.6 Choices made while planning, to confirm
1. People on board get out at the depot and pay nothing. Reason: the train never reached their stop; making it call somewhere first would be a detour nobody asked for.
2. With Automatic repairs the engine goes back into storage by itself. Reason: the office gave it its order, and otherwise it would be left standing on the line after every job.
3. A new train comes out of the depot when bought, as now, not into storage. Reason: one buys it to run it.
4. Send out brings a train out at the depot where it is stored, nowhere else. Reason: trains don't jump over the map.

### 122.7 As built (step W1, 27 Dec 2026)
- A stored train is one and the same object in `world.trains.stored`, on paper on its depot's tile, facing out. What needs a train in a depot (selling, wagons, overhaul, a copy) then takes it as it is. `trains.get(id)` and `trains.all()` reach both kinds; whatever moves, draws or sounds goes over `trains.list` as before.
- A train sent out waits as long as a train stands before the door, is on its way in, or work on it isn't done. One comes out of a depot at a time. The player's order to an engine in storage (Repair track) sends it out by itself, and it stays out; so does one that the track office finds outside.
- The engine that the track office takes from storage, or finds standing in a depot, goes back into that depot. An old train with a works wagon is taken from the line only, not out of storage: it has a route of its own.
- The names of depots come from the nearest village within 60 tiles, with a number where it has several; far from all villages "Depot 1".
- While the list of depots is open, only the depots have names in the world and on the map.
- The player's save of 27 December (`fenley2`) runs 6,000 steps byte for byte as before.
- Not in this step: rolling in and out through the door (W5), so `tr.inside` is not there yet.

### 122.8 As built (step W5, 28 Dec 2026)
- `tr.inside`: above 0 while a train goes in (tiles from its head; its track comes free behind it), below 0 while it comes out (tiles from its tail; it has all the track before the door from the start), 0 on the line. 15 km/h through the door. Saves are v49.
- A train that backs up to a depot rolls in backwards. A bought or copied train rolls out too, not only a stored one.
- Sprites are cut by the plane of the door (`render/doorcut.js`), so nothing of the train is drawn beyond it, whatever the way the depot faces. Smoke stops when the chimney is under the roof, sound when the engine is inside.
- The depots had to grow. Their doorway was 13 units high and an engine is up to 22, so it went through the brickwork. Now the arch is high enough, the walls and doors with it, and a lean-to at the back covers the posts of the buffer stop that stuck through the wall.
- Not as planned: a train that stands across a depot, or comes to it through its back, is put in at once as before: there is no door on that side.
- While a train goes in it can't be driven, turned or sent elsewhere. One that comes out can be sent back in.
- The player's saves: `fenley2` runs 6,000 steps byte for byte as before. In `fenley` one train goes into a depot; its wheels have rolled 3.25 tiles further, all else (money, passengers, works) is the same. Frame time with 100 trains is as before.
- Mended the same day, after the player's crash report: an old repair train (an engine with a works wagon) going in engine first stopped the game, as `mendOf` looked for the engine among the cars still outside. It now gets all cars, and nothing is mended from a train in the door. Scene doorall drives every engine through the door both ways, and the player's own save.

## 123. Three wagons (planned 27 Dec 2026, step W0)
The player: "I don't see the added benefit of the longer and first class wagons. They bloat the game without adding any fun. Remove them from the game." Then: "Remove the brake third as well and keep just the longer goods wagons." Asked whether the short goods wagons go: yes.

**What stays, one for each job:**

| In the store | In the data | Carries | Length | Price |
|---|---|---|---|---|
| Coach | `coach` | 32 people | 1.85 tiles | £1,200, 4 t iron |
| Timber wagon | `longTimber` | 40 t of logs | 2.55 | £2,000, 8 t iron |
| Hopper wagon | `bigHopper` | 40 t of coal or iron ore | 2.0 | £2,200, 8 t iron |

The two goods wagons take the plain names; the names in the data stay, so that saves need no more than they must.

**What goes:** `first`, `longCoach`, `longFirst`, `brake`, `timber`, `hopper`, with all that only they need: `comfort`, `firstClass`, `doors`, first-class seats and fares in `passengers.js`, the rule for the seats of a brake van (`suits` in `allstops.js`), models, words, i buttons, their lines in `data/stages.json`.
- **Why the coaches went:** a long third had 62 seats in 1.46 times the length at the same price a seat. First class paid twice the fare and nobody minded, so it was better nearly everywhere. The brake third was a coach with fewer seats.
- The works wagon of old saves keeps going as in §118.5; it is not in the store.

**Trains of older saves:**
- First, long third, long first and brake third each become one coach. The difference in price is paid back, and in iron where there is one. The train never gets longer. People beyond the new seats leave without paying.
- Two short timber wagons become one long one, two short hoppers one big one; that is shorter too. What was on them stays on the train as far as it fits, the rest goes to the company's stores.
- A short one left over becomes a long one if the train still fits on the track it stands on; otherwise it is taken off and paid back in full, unless it is the train's only wagon: then the train is put into a depot's storage (W1), or, as long as that isn't there, keeps the short wagon until it next stands in a depot.
- Changing over goods wagons costs the player nothing.
- One message when the game is opened: which trains changed and what was paid back.

**What to measure:**
- **The first wood line gets dearer to start:** a train with three short timber wagons cost £2,700 for 60 t; two long ones cost £4,000 for 80 t, one £2,000 for 40 t. Run the automatic player with two long ones on the six worlds of §118.4: when each stage opens, and money after six years. No more than 15 % from the table there, or the wagons' prices change.
- **Full trains on hills:** a tank engine with two full long wagons on the steepest slope the tools build.
- **Crowds:** a train carries at most 256 people now (8 coaches), not 496. Look with a large village whether more trains still keep the station from crowding. If not: numbers in the handover, and don't change fares in this step.

**As built (W0, 27 Dec 2026).** `sim/rail/oldwagons.js` changes the trains of older saves as they are loaded; saves are v44.
- **Different from the plan:** a train whose only wagon doesn't fit goes into any depot with room at once, instead of keeping a short wagon until it next stands in one: no short wagon is left in the game. If no depot has room, the wagon is taken off and paid back in full. W1's storage takes that over.
- The message waits its turn like the others and comes first; a tap on it opens the list of trains.
- **When stages open** (automatic player with two timber or two hopper wagons, normal, minutes at 1x, as `tools/pace.js` prints them; in brackets with three short ones):

| World | wood | iron | coal | iron left when iron opens |
|---|---|---|---|---|
| d1 | 8.0 (8.0) | 26.2 (25.4) | 36.3 (37.2) | 268 t (272) |
| s1 | 7.3 (7.3) | 30.1 (30.1) | 45.1 (45.7) | 389 t (389) |
| b2 | 20.2 (20.2) | 43.1 (43.1) | 51.3 (54.2) | 178 t (182) |
| k4 | 10.2 (10.2) | 36.8 (36.8) | 43.6 (44.4) | 191 t (195) |
| h1 | 15.4 (15.4) | 28.8 (28.1) | 36.8 (37.6) | 385 t (389) |
| g7 | 11.8 (11.8) | 36.4 (36.4) | 85.8 (85.8) | 649 t (649) |

  At most 5 % from the table of §118.4: the dearer first wood train holds nothing up.
- **Money after six years is more than 15 % higher**, in thousands of pounds: d1 1,417 (1,065), s1 1,062 (782), b2 1,309 (981), k4 1,232 (962), h1 2,009 (1,449); g7 has no place for wood, coal and iron lines within what the automatic player allows itself, before and after. That is 28 to 39 % more. The cause is the automatic player's new trains, 80 t instead of 60: the game of before, played with the same long wagons, ends to the pound at the same sums (d1, h1). So this step didn't make goods pay better, and dearer wagons would not undo it: the difference is some hundred times the price of a wagon. The prices stay; what goods pay is for "Remaining", with the finding of S7.
- **Hills:** a tank engine with two full timber or hopper wagons (116 t behind it; it can pull 245 t) never falls below 23 km/h on the steepest slope; with three timber wagons 17, with four hopper wagons 13.
- **Crowds:** the largest villages send 300 to 370 people a day when grown to the top. On a line of 60 tiles a train of eight coaches (256 seats) carries 158 a day both ways together, two 316, four 623 of the 746; on 120 tiles 116, 232, 462. So more trains help in step. The platform is full before the train is: at one track of 12 tiles 180 people can wait, fewer than the seats. Longer coaches would not have carried more there.

## 124. Told what is wrong (planned 27 Dec 2026, step W4)
The player: "How do I get coal now? I'm out of coal? Do my trains stop running? I didn't get a message about the coal running out and what I should do about it. There are no factories in this map I think?" With a save (v40, kept as `tests/sim/players/fenley.stoom`).

### 124.1 What was wrong there, measured
- **Coal at 0, and nothing said what that means.** The engines buy coal by themselves then (£230 to £470 a month with one train), so nothing stops. The game before phase S has no message at all; the one of §118.4 comes at 37 t, never at 0, and saves from before v41 are marked as told, so this player would never get it.
- **No fares for five months, and nothing said so.** £2,800 a month went out and nothing came in; £36,600 left. The money would have been gone in about an hour at 1x.
- **Why no fares, 1:** the route's first stop is a via point that lies in Fenley station. So the trains drive through it, and one real stop is left: nobody boards for a journey that ends where it began.
- **Why no fares, 2:** the repair train, sent to the depot behind Fenley, stands out of it on the line; the others wait at red for good. The alert names the train, not what to do.
- **Two trains that send each other back:** with that solved and both trains running, one waits at red at (673, 987) and the other runs to and fro between there and Fenley, for 25 minutes and longer, without fares and without an alert: `stuck.js` looks for trains that stand still or run in circles.
- **Six factories, all called "Ironworks"**: Find and the texts say factory, the signs on the map don't.

### 124.2 What changes
1. **Coal running out:** §125 (step W2), which came after this plan and replaces what stood here: nothing is bought by itself any more.
2. **Older saves are told too:** a save from before v41 is no longer marked as told; what is low or at 0 when it is opened gets its message then, one at a time. For coal in W2 already.
3. **No fares:** a train with a route that has earned nothing for a month (3,000 steps) is an alert, with the reason and a button for it. Checked in this order:

| Reason | What it says | Button |
|---|---|---|
| Waits for another train or at red | as now, and what the other one does (standing in a depot, stopped, without stops) | on the other train: Go to depot, or Go |
| Stands without coal | §125.2 | Buy coal |
| Only one real stop | "Train 1 calls at one station only: nobody can travel with it." | Route |
| Goes through a station it doesn't call at | "Train 1 drives through Fenley without stopping." | Stop there |
| Nothing to carry: no village in reach, no goods | "Nobody waits at the stations of train 1." | Route |

   Not for a train that the player stopped, stored or drives by hand, nor for a repair engine. A long line is not a fault: the month counts from its last arrival, and longer than a month if its round takes longer.
4. **Losing money:** three months in a row with no income at all give one message in the company's name, "No money has come in for three months", which opens the Money panel.
5. **A via point in a station:** a tap on a station's track with Via point on asks "Stop at Fenley" or "Only drive through"; stopping is the first choice. In the list a via point in a station shows the station's name with "drives through", not "Via this track".
6. **Trains that send each other back** (what §126 leaves of it): `stuck.js` also notes a train that has turned back three times within 40 tiles without a call in between. The alert names both trains and offers what `wayOut` finds. The game does not solve it (§31, §119: the player's job).
7. **One name for one thing:** the works are called what the texts call them: Factory, Coal Mine, Iron Mine, Wood Workshop, Sawmill (`data/names.json`; also `T.rail.industry` in `ui/strings.js`). "Lydmoor Ironworks" becomes "Lydmoor Factory". Names are made from the seed, so older games change with it; stations named after a works follow, unless the player renamed them.

### 124.3 What it may not become
- No more messages than one can read: all go through the one queue (`ui/teller.js`), each once until its cause has gone and come back.
- No alert in a game that runs well: the six worlds of §118.4 for three years with the automatic player give no "no fares" and no "back and forth" alert that doesn't hold.

### 124.4 Choices made while planning, to confirm
1. A message never stops the game or takes the view elsewhere. Reason: as all others.

### 124.5 As built (W4, 28 Dec 2026)
- **A train that earns nothing** (`sim/rail/earning.js`, alert `unpaid` in `stuck.js`): a month since it last earned, was given another route or was let go, and after a whole round. Not on its way to a depot, stopped, driven by hand, mending, or waiting for a repair engine at work. While another alert names it, its month doesn't count. Counted from loading, not saved.
- **The buttons** (`ui/fixes.js`): each alert has them in the list, and its message the first of them. "Stop at Fenley", Route, Go, Go to depot, Drive it out.
- With one real stop and a station it drives through, the message says both and offers the stop. Two reasons were added: it waits at a station until it is full; and, when none fits, only that it earns nothing.
- **Go to depot in a jam** sends the train to the nearest depot it can reach past nobody. Before, the message named a train whose way was free, and the button could send it to the depot behind the other one.
- **Two trains that send each other back** (alert `shuttle`): three times together without either reaching another station; calling again at the same one is not getting on. On a line of 160 tiles told after four minutes. If one of the two stands for good, the alert is that it holds the other up.
- **Three months without money** (`books.dry`, `told`, saved): one message, a tap opens the Money panel. Only while a train has stops and isn't stopped by the player.
- **Names:** Factory, Coal Mine, Iron Mine, Wood Workshop; stations at a works follow, unless renamed; so do the boards on the buildings.
- **The player's save:** told after a month exactly; with "Stop at Fenley" pressed for both trains, both earn and no alert comes in the next half hour.
- **Differs from the plan:** §124.1's two trains no longer hold each other up in that save since W3, so the alert is tested on a line without a place to pass.
- Six worlds, three years: no alert.

## 125. Coal is a resource (planned 27 Dec 2026, step W2)
The player: "When there is no coal, the trains should stop running, but the game should give early warnings for it. You should buy coal by hand if there is no coal lines going, since those give you coal. I don't want automatic buying of resources in the game right now, because then it's like there is only one resource: money."

### 125.1 Nothing is bought by itself
- `autoCoal` goes: the switch in the Market, `fuel` in `sim/stores.js` buying what is missing, `canFuel` counting on cash. It is the only thing the game buys by itself; wood and iron never were.
- Engines burn what is in the company's store: the start (150 t), what coal lines bring, and what the player buys in the Market.
- What the game takes from the store by itself stays: coal for engines, iron for repairs and overhauls. That is using, not buying.
- This replaces "the game buys it by itself" in §26, §47 and §118.4, and its words in the messages, the coal panel, How to play and the i buttons.

### 125.2 Without coal trains stop
- **They stop where coal will come.** A train calling at a station that has coal, a depot or a coal stage, with too little in its bunker to reach the next such place and nothing in store, waits there: "Waiting for coal". People can still get on and off. When coal comes in, bought or brought, it fills up and goes on by itself; those that wait longest first.
- **Too little to reach it:** what the way to the next filling place on its route takes, worked out from what the train used on its last round, with a quarter to spare. A new train sets out with a full bunker, as now; that coal comes with the engine.
- **Dry on the way all the same** (halts only, a detour, a jam): it stands still, no more crawling at 10 km/h. When there is coal in store, a crew brings it 1 t from the nearest depot, the way the rescue works (§48), without a bill; enough to reach a filling place. Trains behind it wait.
- Water stays as it is: free, and an engine without it crawls.
- Trains driven by hand stop too when dry. The repair engine waits in its depot.

### 125.3 Warned in time
What counts is how long the coal lasts, not how many tons there are: what the engines took in the last three months, less what lines brought. With no use yet: by the running trains' bunkers.

| When | Message | Again |
|---|---|---|
| Coal for less than 6 months (half an hour at 1x) | "Coal for about 6 months. Buy some, or bring it from a coal mine." | after it has been above 9 months |
| Less than 2 months | "Coal for about 2 months. Without coal your trains stop." | after above 4 months |
| Nothing left | "No coal left. Trains stop as their bunkers run empty." | after 20 t or more in store |
| A train waits for coal | an alert with the trains' names, for as long as it is so | |

- Each has the button **Buy 50 t** with its price, and a tap opens the coal panel. One tap buys: by hand, but without looking for the Market. With too little cash it says so and offers 10 t.
- **The coal panel** shows "Lasts about 4 months" above the graphs, and the ways to get coal: Buy 10 t, Buy 50 t, and when coal is open the nearest coal mine and factory with "Show me"; when it isn't, what opens it.
- The amount in the top bar turns orange below 6 months and red below 2.
- They go through the one queue (`ui/teller.js`); the first and second not in the first ten minutes of a game.

### 125.4 Always a way on
Never game over (§9.1): a company without coal, cash or room for a loan must still get going.
- A train that stands without coal can be sold where it stands, as if it were in a depot.
- In that state only (no coal, cash too low for 10 t, loan at its most), the starting supplies of wood and iron may be sold (§118.4 forbids it otherwise).

### 125.5 The numbers
- The automatic player gets a hand for it: it buys 50 t when the second warning comes. Then the six worlds of §118.4, normal and hard: when the store would first be empty, what coal costs a year against the income, when coal opens. **Aim:** the first warning not before half an hour, and coal bought by hand costs enough to make a coal line worth it: a line pays itself back within two years with six trains running.
- If that isn't so: the starting supply and the price in `data/stores.json`, not new rules.
- How often one must buy: with three trains no more than once every quarter of an hour at 1x with lots of 50 t. If more often, a lot of 200 t comes with it.

### 125.6 Older saves
- The switch is dropped from the save. A save at 0, like the player's (`tests/sim/players/fenley.stoom`), gets "No coal left" with Buy 50 t at once; its engines go on with what is in their bunkers.

### 125.7 Choices made while planning, to confirm
1. A waiting train stays at its platform and may hold up others there. Reason: it needs coal just as they do soon; going aside costs coal.
2. The crew brings coal only when there is some in store. Reason: otherwise coal would come from nowhere.
3. No standing order ("buy 50 t whenever it runs low"). Reason: that is buying by itself again.

### 125.8 As built (W2, 27 Dec 2026)
- `sim/rail/coaling.js` (`world.coaling`) holds the rules; `autoCoal` is gone. Each train notes what it burnt from one place with coal to the next (`hauls`, the last two times). It needs the larger of the two and a quarter more; before it has been round once, 30 % of its bunker. The repair engine always 30 %.
- An engine that needs more than 40 % of its bunker for the way ahead now fills up at a station also when it is above that share.
- As long as a train waits for coal, others that call go on with what they have, unless they have too little as well: then they join the queue. So the coal goes to the one that waits longest.
- A train waiting may be sent to a depot by hand: it goes with what it has. A stored train without coal comes out as soon as there is some.
- After the crew's tonne a train goes to the nearest free depot first, and fills up there.
- "Lasts" counts whole months. Before engines took any coal it reckons with a fifth of a running engine's bunker a month. Trains stopped by the player or without stops don't count; with nothing running there is no warning.
- A message that is no longer true (coal was bought) goes away by itself. With too little cash for 50 t the button offers 10 t.
- Before coal is open the messages don't speak of a coal mine; the coal panel says what opens it.
- **Measured** with the automatic player, six worlds, three years, normal and hard (minutes at 1x):

| World | under 6 months | under 2 months | coal opens | coal bought in 3 years, normal / hard |
|---|---|---|---|---|
| d1 | 95 / 111 | 105 / 121 | 69 / 73 | 100 t / 100 t |
| s1 | 125 / 155 | 161 / – | 67 / 89 | 50 t / 0 |
| b2 | 89 / 140 | 125 / 167 | 79 / 137 | 100 t / 50 t |
| g7 | 120 / 120 | 146 / 146 | 86 / 86 | 50 t / 50 t |
| k4 | 140 / 160 | 155 / – | 79 / 115 | 50 t / 0 |
| h1 | 150 / 150 | 173 / 173 | 117 / 117 | 50 t / 50 t |

- The first warning comes after 89 minutes at the earliest (aim: not before 30), and coal is open by then in all six. Buying at the second warning the store was never empty. The shortest time between two lots of 50 t was 31 minutes with six or seven trains (aim: no more than every 15 with three), so no lot of 200 t. The start of 150 t and the price of £70 stay.
- Coal costs £3,800 to £7,600 a year once it must be bought, against an income of £58,000 to £150,000: 4 to 10 %. **A coal line pays itself back in 1.0 to 1.6 years** with six trains (d1, k4, b2: it costs £85,000 to £120,000, track and stations included, and earns some £75,000 a year after running costs). Nearly all of that is what the freight pays; the coal it saves is worth £6,000 to £8,000 a year. It brings 520 to 1,080 t a year; the engines burn some 90.
- **No train ran dry on the open line:** 0 of 25 in the six worlds with the store emptied and nobody buying (`coalworlds1.test.js`, `coalworlds2.test.js`; aim at most 1 in 20).
- The player's three saves run on byte for byte as before when there is coal in store. They all have none, so they get "No coal left" at once.

## 126. The engine in front, also among other trains (planned 27 Dec 2026, step W3)
The player: "Trains currently don't orient themselves correctly." And: "Trains keep running backwards with the locomotive behind. I've made loops in the track so the train can fix the orientation but it doesn't use that."

### 126.1 What is wrong, measured
§101 and §112 are built, and hold for a train that has the line to itself. In the player's save (`tests/sim/players/fenley.stoom`), half an hour, the player's own routes; share of the way with the engine at the back:

| | Before phase S | Now |
|---|---|---|
| Train 1, train 2 stopped | 3 % | 3 % |
| Trains 1 and 2 both running: train 1 | 49 %, turned 20 times | 49 %, then stands |
| the same: train 2 | 22 % | 47 %, turned 32 times |
| Repair train, to its work and home | 44 % | 45 % |

**Each train alone on the player's track** (both saves they sent, three trains, starting either way round, 20 minutes; share with the engine at the back in the last 10):

| Route | The game the player has (`bae05fd`) | Now |
|---|---|---|
| Fenley and Thornbury | 0 % | 0 % |
| the player's own, over a via point | 0 % | 0 % |
| none, first save | **46 to 58 %, for ever: it turns on the open line and never takes a loop** | stands still (§119) |
| none, second save | 0 % | stands still (§119) |

So the loops are sound and used by a train with stops. They were not used by trains without stops, which is gone since §119, and are not used by trains that hold each other up, which is this step.

- **Held up, a train turns back** (`giveUp`, `detour` in `orders.js`), looks for another way, finds none, comes back and turns again, about every 45 seconds. Each time it changes ends on the open line; which end is in front plays no part then (`any`, `avoid`: §112 left that out on purpose, as more trains locked otherwise).
- **Nothing brings the engine to the front again** once the other train has gone, until the route happens to pass a loop.
- A repair engine on its way to work or home does not mind which way it runs.

### 126.2 What changes
1. **Turn back once, then wait.** A train that turned back for another train and found no other way does not do so again for that same train until something has changed: the other one moved on, a signal turned, the track changed. It stands at its signal, engine in front if it did.
   - Going back to a passing place is built (§127, 27 Dec 2026); measure §126.1 again before building the rest.
   - Only where standing doesn't make it worse: a train that stands in the way of the one it waits for still clears the way, once, to the nearest place where the other can pass, and waits there.
2. **To the front again.** A train with its engine at the back because of another train looks for the way that puts it in front as soon as it has the line (`late`, `leave` in `facing.js` as for a train that starts), and may set back over a switch for it (§112).
3. **Repair engines and trains on their way to a depot** count the engine's side as others do, at half the cost: they run once, not round after round.
4. **Out of storage** (§122) a train always comes with its engine in front, whichever way it went in.
5. **A loop the train can't use says so.** While a train runs with its engine at the back, its panel says what will happen: "Turns round in the loop near Thornbury", or why not: the loop is too short for it (with both lengths), a one-way signal closes it, it isn't on the way between its stops, or there is none. A tap shows the loop. So that a player who built one sees whether it works.
6. Where a train can't turn (no loop, no triangle) it runs backwards every other trip, as now; the hint of §112 stays.

### 126.3 What must not get worse
- The 432 runs with two and three trains and the 120 random networks of §112: no more trains locked, no fewer calls.
- §31 and §119 hold: the game doesn't solve a jam. A train that waits at red instead of running to and fro makes the jam visible, so that the alert comes after three minutes as for any other.

### 126.4 As built (W3, 27 Dec 2026)
**Measured again first:** since §127 the 49 % was 9 to 19 %, but train 2 still turned 24 to 32 times in half an hour. Three small faults in the waiting of §127 were behind nearly all of it, all in `meet.js`:
- A train that had stopped at its signal to wait counted, by a rounding of a hair, as standing past it, and drove off after a moment.
- It wanted to wait at the last signal on its track of the passing place, also when that was the one where it comes in. There it didn't fit, so it didn't wait at all.
- A train leaving its own passing place, with the line already claimed but its head not yet on it, was not seen by the other one.

**Then the rules of §126.2:**
- **Twice, not once** (`gave`, `gaveUp` in `orders.js`; saved). After turning back twice for the same train it waits. It tries again when one of the two has called at a station, when the track or a signal has changed, or after two minutes. Once, and waiting for ever, was tried: lines with three trains locked that ran before. Two minutes are enough for the alert of §31.
- With the line free again it looks every three seconds for a way that brings the engine to the front, and takes it if there is one. Setting back over a switch it still does only when it leaves a station.
- To a depot and to mend track the engine's side counts for half. Out of storage it is always in front (this was so since §122).
- The panel (`sim/rail/outlook.js`, `ui/facing.js`): "It turns round in the loop near ...", "Its engine comes to the front again near ...", or why not: too short (both lengths), closed by a one-way signal, not on its way, none there. A loop counts as near up to 70 tiles. **Show** brings the place into sight beside the panel, on a phone below it; every Show in these panels does so now.

The player's saves, an hour with both trains running; each figure for train 1 and train 2:

| Save | Before: engine at the back | turned | calls | Now: engine at the back | turned | calls |
|---|---|---|---|---|---|---|
| `fenley` | 13 %, 19 % | 14, 41 | 9, 13, then locked | 0 %, 1 % | 0, 2 | 17, 15 |
| `fenley1` | 16 %, 17 % | 20, 45 | 9, 16, then locked | 0 %, 0 % | 0, 0 | 16, 16 |
| `fenley2` | 7 %, 10 % | 13, 30 | 22, 28, then locked | 2 %, 0 % | 3, 2 | 32, 31 |

| Others (§126.3) | Before | Now |
|---|---|---|
| 216 lines with one or two passing places, 2 or 3 trains: locked | 51 | 33 (19 freed, 1 new) |
| the same: calls | 5,726 | 6,236 |
| 456 lines without passing places (loops, triangles, rings): locked | 171 | 172 |
| the same: calls; turns | 13,206; 35,944 | 13,021; 19,243 |
| 100 random networks with and without signals, 8 trains: without a call at the end | 715 | 718 |
| the same: calls | 5,685 | 5,682 |

- **Coal, found on the way** (§125.2): a train noted at its last place what the way took. One that had turned round in the depot beside the station noted only the few metres to there, and later left with far too little. Now such a depot doesn't end a way, and what has been burnt already counts. Fewer than one train in twenty runs dry on the line again.
- **The upgrade test measured on one day a year.** Every two years a repair train closes that line for two months, so the gain jumped between 328 and 27,861 from year to year. It now takes the mean of the twelve months; what it asks is the same, and the game before W3 passes it as well.
- **Not quite met:** "no more trains locked, no fewer calls" holds taken together, not in each group. Of the lines without a passing place one more locks (three trains, one loop before and one past), and calls are 1.4 % fewer. Those are lines on which the trains only sent each other back to the station they came from.
- **What stays:** on a single line without a place to pass, two trains still send each other back and each calls at one end only. The player isn't told, as both keep calling. That belongs to §124 (W4).

## 127. Trains meet where they can pass (27 Dec 2026)
The player: "My trains keep blocking each other here. The upper train could and should use the bypass to let the other train pass but it doesn't. Why not? Fix it."

**What was wrong** (`tests/sim/players/fenley2.stoom`). The mixed train had left the bypass at (672, 958) while the tank engine was still at Fenley and had yet to come back over the same single line. Nothing kept it from going: its signal only looked as far as the next one, 35 tiles on. There it stood at red, for ever: a train never went back for another, only the repair engine did (§118.5). The tank engine ran to and fro between it and Fenley.

**How** (`sim/rail/meet.js`, `aside.js`)
- **Waits.** A train on a track of a passing place doesn't go onto the single line while another train is on it that has yet to come the other way, up to the next passing place or its stop, also when that one still has to call and turn round there. It stops at its signal there or before the switch, out of the block of the line, as at red. Only if a track beside it is free: otherwise waiting helps nobody.
- **Goes back.** A train held up on the single line by one that comes towards it runs back to the nearest passing place (at most 80 tiles) that the other doesn't need, and waits there. `tr.any`: 2 before it turns, 3 on its way.
- A passing place has two tracks side by side between the same two lines, or more. A loop to turn round in, a triangle and a siding with one end are none.
- Trains driven by hand, stopped ones, repair engines and trains without stops keep to what they did.

**Measured**, before and now:

| | Before | Now |
|---|---|---|
| the player's save, half an hour: calls of train 1 and 2 | 28 (all at Fenley) and 0 | 10 and 14, both ends |
| the same: cash at the end | £1,731 | £28,284 |
| 456 lines with two or three trains: locked | 173 | 172, none that ran before |
| the same: calls | 9,686 | 9,851 |
| 200 random networks with 8 trains: locked | 121 | 116 |
| 100 trains, path signals: distance | 1,642 | 2,006 |
| the same: a step | 0.3 ms | 0.55 ms |
| the automatic player's company, three worlds, four years | | the same to the pound |

**What stays.** A block signal before a bypass without signals on its two tracks shuts the whole bypass as soon as one train is in it. That is what a block signal does; signals on the tracks, or path signals, open it. More trains than tracks to pass on still lock (§31).

## 128. One signal for both directions (planned 27 Dec 2026, step W0b)
The player: "For the block signal when tapped, add a button to make it bidirectional and also show that visually. That makes things a little less cluttered."

### 128.1 What is there, measured
- "Both directions" is in the menu of the Signals tool since §120.3, but not in the panel of a signal tapped without the tool (§115). It adds a second signal at the same joint: a second post on the other side of the track, a second lamp, two half arrows.
- In the player's save (`tests/sim/players/fenley2.stoom`) 10 of the 26 signals are such pairs: 5 posts too many.

### 128.2 What changes
1. **One post.** A pair of the same kind at one joint is drawn as one signal: one post with an arm to each side, and one lamp in two halves. Each half shows what its own direction shows (green, yellow, red with its bar), on the side its trains come from. On the track one arrow with two heads instead of two half ones.
   - It stands where the first of the two stands. "Change direction" is not there, as now.
   - Zoomed out, where a lamp has no room for halves: red when both are red, else the lighter one of the two.
2. **One signal to the finger.** A tap on it picks the pair, never half of it. Its menu: **One direction**, Another close by, Delete (both, with both prices back). One direction asks which, with two arrows at the track to tap; the other half goes.
3. **The button in both places:** "Both directions" also in the panel of a signal tapped without the tool, beside "Change direction", with its price. The panel of a pair says "For both directions", and for each direction what it shows and which train it waits for.
4. **Kinds:** block and path signals. A one-way signal can't, the button is off with the reason, as now. Two signals of different kinds at one joint stay two posts, for each has its own rules; changing the kind of one to that of the other joins them.
5. **The bar of the tool** gets a switch "One direction / Both directions" for new signals, by tap, drag and Whole line; the last choice is kept. So nobody needs to tap each one afterwards.

### 128.3 How it is built
- Nothing changes in the rules of trains or in the save: a pair stays two signals in `world.signals` (`partner` in `sim/build/signalplan.js`), so older saves look calmer at once.
- `models/signals.js` one model more for each of the two kinds, with two arms that move apart from each other; `render/signals.js` draws a pair once and halves its lamp; `signalSpots` gives one spot for a pair; `ui/signalmenu.js`, `ui/signaltool.js` and the signal's panel.

### 128.4 Choices made while planning, to confirm
1. The price stays that of two signals (£300 for block signals). Reason: it does the work of two; cheaper would make it always the better one.
2. New signals are for one direction, until the player turns the switch. Reason: as now.

**As built (W0b, 27 Dec 2026).**
- `twin`, `posts` and `standing` in `sim/build/signalplan.js` say which two signals are one post: of one kind, at one joint. Trains and saves know nothing of it.
- The post for both directions is a quarter tile higher (4 units), so that its inner arms hang clear of the engines, which are 21 units high. The atlas has it as `signal.block2` and `signal.path2`, 16 steps each (four of each arm).
- Its lamp is a little larger than that of a single one; from 1x on it has two halves with a dark line between them, red with its bar, the others with a glint.
- **Rows and whole lines for both directions:** on the plain line pairs; before a switch and at the end of a platform only a path signal for the trains that run onto it or leave it, each direction its own, and none right after a switch: a train that waits there would stand on the switch. So a whole line for both directions gets what one would give it by hand.
- "One direction" asks with two arrows on the track; the tapped one stays. "Another close by" of a pair is a pair, and another kind changes both halves.
- The panel without the tool has one line for each direction, told apart by an arrow as the track lies on the screen.
- **On a phone** the buttons of the tool take two rows now instead of one.
- The player's save shows 21 posts for its 26 signals.

---

## 129. Stations on track that runs straight across or down the screen

The player (28 Dec 2026): "Why can't I build a station on this track? … I want to be able to build stations on straight track, not just diagonal ones." On the screen the grid is what lies diagonally; a line that looks straight there slants over the grid, and was refused (R1, R3b). That was the wrong call: most of what a player draws straight is such track. In the player's saves 273 pieces of it, none of which took a station; now about 265 do.

### 129.1 What works
- Halt and Station tool on it, the same way: the track lights up, a tap, a drag, joining and lengthening, the gold handles, undo. On a slope the line is laid level, too short a straight made longer (§85).
- Platform, roof, fence, furniture, name board, building (it grows with its village), people, trains, sounds, night, map, save.
- **Length:** a piece of such track is 0.71 tile. A station has whole pieces, the text says tiles (4.2 for a tap); price, room for trains and for people go by tiles.
- **Room:** the platform reaches a little over the half tiles beside the track. Those must be free, on one side at least, and are held by the station.

### 129.2 What doesn't, yet
One track, so no Add track, Connect or Terminus, and no junction or grand station; the panel says so when tapped. Stations at works stand on the works' own row as ever. The guided start proposes its stations along the grid only.

### 129.3 How it is built
- `sim/rail/lie.js`: how a station lies. `axis` 2 (down the screen, +x +y) and 3 (across it, +x -y); a place on a line is (k, c), `cellAt` gives its tile and piece, `frameOf` the world units along and across, `wingTiles` what the platform reaches over. `laneCell` in `stations.js` is `laneTile` with the piece; `railZ(s)` the height of the rails. New code about a station asks these, never `s.axis ? y : x`.
- Lanes lie two half lines apart (22.6 units), so no two share a tile: room is left for a second track.
- `models/stations/slant.js` platform, fence and roof cut to 11.3 units; the other parts are the grid's own at eight headings. `render/slant.js` puts them.
- Save v50: `half` at the end of a station that begins with the far half of its tile.

## 130. Backing off, all engines, bigger stations (30 Dec 2026)
The player: "Make it so existing stations can be extended, right now it's very confusing. Also, there used to be more locomotives in the game? At least the Mallard is gone? Bring them back. Also sort the locomotives based on performance and show with bars what they're good at and not. Oh, these trains got stuck, but one of them should just back off a bit to let the other pass?"

### 130.1 One backs off
- `tests/sim/players/fenton.stoom`: two trains nose to nose on the switches beside Fenton, for ever. All the track there lies side by side, so `passing` held for both, and `aside.js` took "it stands where others can pass" for "it is not in the way". Now that only counts if the ones it waits for have a way round it (`orders.way` with `avoid`, no turning).
- That only counts for a train over switches; one that is whole on one track stays, as before.
- One of the two comes out of a siding with its tail still on it, and has no place near: the other turns back the way it came and comes round (`fromSiding`, `detour` in `orders.js`), with the limits of §126.2. For every pair at red it was too much: trains in real jams went to and fro and the player was never told.
- Tried and left out: waiting earlier on the long track before short ones (`meet.js`): no gain. Standing still for five seconds after backing off: fewer turns, no more calls. Going back into a siding with one end: 186 of 456 lines locked instead of 172.

| | Before | Now |
|---|---|---|
| the player's save, 40 minutes: calls of train 1 and 2 | 0 and 0 | 12 and 15 |
| the same with the trains meeting at 21 other moments: stuck | not measured | 0 |
| 456 lines with two or three trains: locked, calls | 172, 13,021 | 172, 13,021 |
| 144 random networks with 8 trains: trains standing at the end | 552 | 553 |

### 130.2 All engines in the store, by what they can do
- Since §118.3 six engines came with the stages, so a company before coal didn't see the heavy, S 3/6, 01 and Mallard at all. All engines are now there from the start; their plans (§54) are what they cost. Only the repair engine still comes with iron or worn track. `wares` in `data/stages.json` keeps wagons and the crane.
- The shelf runs from the least to the most powerful (kW), the repair engine last. On each card four bars beside the best of all: Speed, Pull, Power, Economy (longer is cheaper to run). Green from 60 %, red below 35 %, else gold. The showroom has the figures, and the coal.

### 130.3 Make it bigger
- In the player's save two of three stations are as long as a station can be and the third has switches at both ends; the panel only said "Drag a gold arrow", which then did nothing.
- A station's panel has three cards under "Make it bigger": **Longer** (6 of 8 tiles, from £400), **More tracks** (1 of 2), **Upgrade** (to what, its price). At its class's most, Longer and More tracks lead to the upgrade, which says why; its plans are bought right there.
- Longer: − and +, "Other end", the ghost and the price; it starts at the end that has room, and names what is in the way. The gold arrows stay.
- A tap with the Halt or Station tool on a station it can do nothing with opens this panel, instead of "can't be longer".
- Not there: more tracks and higher classes on slanting track (§129.2); the cards say so.
- Scene bigger.

## 131. Over and under, seeing depth, shaping the land, turning the view (planned 2 Jan 2027, phase X)
The player: "I needed to cross two rails and wanted to either build a bridge or tunnel beneath it. I tried and tried but haven't been able to make it work. Also, the interface for going underground is very confusing, I think it needs a grid for that view so you can actually see where you are … Also for above ground being able to see the mesh of the terrain is probably useful. … The mesh/grid view should be toggle able. … Also, make tunnels 50% cheaper … make terrain manipulation work better etc. Also plan to allow the camera to rotate to four sides to get a better idea of depth. That's only an option if you can guarantee consistency and continuity between the different perspectives."

### 131.1 What is wrong now (tried on 2 Jan 2027, before any change)
- **Two rails side by side on level ground, the tool in front of them, Bridge or Tunnel pressed: refused, always,** from 1, 3 and 6 tiles away, on level land, on a slope, on a ridge and in a cutting. "Nothing to cross here", "No hill to tunnel through here": with two rails in plain sight. No ghost is shown. `planSpan` only looks at the land ahead; track that is there is no reason for a bridge to it.
- It can be done by hand, by who knows how: for a bridge five pieces Up at steep, starting exactly five tiles before, then a *falling* Bridge; for a tunnel six pieces steep Down, seven tiles before, then a *rising* Tunnel. Of 1,560 sequences of that kind tried on level land 40 gave a bridge and 41 a tunnel; over a ridge none gave a bridge. Steep is a second tap on Up or Down. **Nobody finds this.**
- **The player's own place** (`tests/sim/players/under.stoom`, 2 Jan 2027, phone): a line slanting straight down the screen on tiles with x - y = 210, to go under the line on row y = 517 (height 24) west of Ravensby, beside a tunnel of the player's that does lie on tiles nearby. Bridge and Tunnel at once: refused from everywhere. **Down, piece after piece, which is what the player did, as in other games: the line digs an ever deeper open cutting, and at the rails it is refused** ("The earthworks would undermine other track", or "The track there lies higher or lower"), from three starts and with both slopes. It never becomes a tunnel. Of 1,482 sequences of Down and Tunnel 6 work (the shortest: 15 pieces down, then a *rising* tunnel), of those of Up and Bridge 10.
- Steep does nothing on slanting track (one step a piece is the most there), yet the button lights up.
- **Turn** is there only until the first piece is laid, and never for a start on track (`turn` in `ui/build.js`): it comes and goes without a word.
- Draw and Route go across with a level crossing (£2,900) and never say that they do, nor offer another way.
- The tunnel in the ghost is one dotted line over the picture: no depth, no place on the land above it.
- Heights are seen only by a shade of green. The Land tool has a grid on the chosen tiles alone, and it says no heights before and after.
- Tests and the scene `bridges` cover bridges over *valleys* with a line in them, which work. Nobody tested two rails on a flat field. `railcases.js` gets that group first, failing.

### 131.2 What other games do
| Game | Over and under | Seeing depth | What we take |
|---|---|---|---|
| OpenTTD | Tunnel: one click on a slope, its whole way shown in white first, the other end found by the game and its slope made fit. Bridge: drag from start to end, then a list of types. Both need slopes at their ends, so the land is shaped first. Shift shows the price only. | See-through per kind of thing (trees, houses, bridges …), one key for all. No view of tunnels mentioned in its manual. | One action, the whole thing shown before it is bought. Not its weak point: that the player must shape the land first |
| RollerCoaster Tycoon 2 / OpenRCT2 | Piece by piece with slopes, a ghost of the next piece | Grid on the land, height numbers on land and track, underground view (the land dark), cut-away view (all above a height hidden), each a switch. The grid comes on by itself while a tool needs it (it counts who asks for it) | Grid and heights as switches, on by themselves with the tools |
| The same, its players | | They find the underground view hard to read for lack of perspective, and advise the cut-away view and stepping with arrows | A see-through land alone is not enough: **our underground view needs its own floor, plumb lines and numbers** |
| Parkitect | Tubes by height of a preview piece | No marks; players can't tell how deep a tube must go to stay under hills and lakes, or how high an existing one lies | Say depth and height in numbers, of what exists too |
| Mashinky | Bridges quick and cheap, tunnels dearer but one can build on top | | The same trade-off, both must work |
| Transport Fever 2 | Its manual could not be read; its players made mods for a least bridge height and tunnel depth | | − and + for the height of the deck or tunnel |

OpenRCT2 turns its view in four steps: places, slopes of a tile and the picture of a thing are each looked up by the turn (`Paint.Surface.cpp`), and every thing has a picture for each side.
Sources: wiki.openttd.org Manual (Tunnels, Building bridges, Landscaping, Transparency options) · github.com/OpenRCT2/OpenRCT2 (`Paint.Surface.cpp`, `Viewport.h`, discussion 21700) · forums.openrct2.org topics 3342 and 2555 · steamcommunity.com Parkitect discussion 2872668702541970613, Transport Fever 2 file 2030394734 · gamepressure.com/mashinky.

### 131.3 Over and Under (step X1)
- **Bridge and Tunnel become whole actions: "get me to the other side".** One press looks ahead up to 24 tiles for what is to be crossed: track, water, a valley, a hill. It lays everything as one step: the climb, the bridge, the way down to the ground; or the way down, the tunnel, the climb out. One press of Back takes it all off.
- **What is ahead decides the words.** Status line: "Bridge over 2 tracks: 17 tiles, £3,770", with what is crossed marked in the picture. Nothing ahead: "Nothing to cross within 24 tiles."
- **The slope is the gentlest that fits** between the head and the first rail; steep only if there is no room, and then it says so ("steep: heavy trains go slowly up here").
- **Too close:** with an own, plain line behind the head, the climb starts further back in it: those pieces are laid anew, shown, with their price (`relay.js` does this for stations). On open ground the head moves back. (Why tiles are needed: a train needs 2 levels of room under a deck or over a tunnel, and a line climbs a quarter level a tile, steep half a level; so 8 tiles of slope, 4 steep, on slanting track 6.) Only if neither can be done is it red, with the number: "5 tiles are needed before the rails, there are 3."
- **− and +** beside the button: deck or tunnel a level higher or lower. Changing Bridge into Tunnel is one tap, with both prices on the buttons: what it costs is known before choosing.
- **How:** `heights.js` already finds heights with ground, bridge and tunnel for Draw and Route, clearance over track included. X1 uses it on the straight line ahead with one thing forbidden: meeting the track in question on its own level. The old rules of `planSpan` stay for water and valleys where they work, so that nothing that could be built can't be any more.
- **To think of:** rails at different heights; a slanting line over a straight one and the other way round (all 8 headings); three and more tracks; track on the other side so close that the way down has no room (the deck stays up and goes on over that too, or it says why); switches and signals under a deck (allowed); a station under it (not over roofs: refused by name); land at level 0 or beside water, where there is no room below (Tunnel grey, with why); a tunnel already below; earth that would undermine the rails being crossed (walls instead, §90); the limits of each bridge type, and iron and wood in store.
- **Tunnels 50 % cheaper:** a tile £350 instead of £700, a portal £200 instead of £400, and half the materials too. The weights of Route (`prefs.js`) go with it, or "cheapest" would still avoid them. Tunnels already built give back half of the new price. The balance runs are done again: a goal must not be reached much sooner through it.
- **Done when:** over and under two rails in one press from 1 to 20 tiles away, in all 8 headings, on level, sloping, ridged and sunk land, or a sentence with the number of tiles that are missing; the new group in `railcases.js` has no "wrong"; trains with every engine run over and under without touching; scene `overunder` with real taps on desktop and phone; the survey's counts (`railrecord.json`) no higher.

### 131.3b By hand, piece by piece (also step X1)
The player (2 Jan 2027): "I do also want to manually build bridges and tunnels of course."
- **Bridge and Tunnel are modes here as well:** with one lit, each arrow pressed lays one piece of bridge or tunnel, with the slope chosen, until it is tapped off. Pieces that follow on are one bridge or tunnel in the save and in price. The whole crossing in one press (§131.3) is a button of its own that shows up when there is something ahead to cross: "Cross under: 21 tiles, £…".
- **Down goes under by itself:** a piece that would lie so deep that other track can stay above it becomes a tunnel piece instead of undermining it, and so does one under a building or under water. In open land it stays a cutting until the tunnel is the cheaper; the ghost shows where it goes in. Up does the same with a bridge over track.
- At each piece the status line says what matters: "2 levels below the land. Room under the rails: 1 level, 2 are needed."
- Steep is grey on slanting track, with why.
- **Turns in tunnels** (the player, 2 Jan 2027: "I do also want turns in the tunnels"): a must, not a trial. With Tunnel lit all five arrows work, with the same bends as above the ground, and slopes in between; Draw, Route and "Cross under" may use them too. A tunnel in the save is one straight (`spans.js`: start, heading, length, slope); it becomes a row of pieces, each with its turn and slope, with a raised `SAVE_VERSION`; those of old saves are read as they are. Portals only where it meets the open air. To be done with it: what must lie above each piece, price by length, trains, wear, signals and repairs inside, the underground view (§131.6), demolishing one whole. Bridges stay straight.
- **To think of:** one piece of tunnel alone must be allowed while building, if not in the end. Two bent tunnels may pass over each other with 2 levels between.
- **Done when:** in the player's save the line of 2 January goes under with Down and straight on alone, and with Tunnel lit; the same over it; a tunnel with a bend each way and one that turns right round are built, run through by every engine, saved, loaded and taken down.

### 131.3c Turning the start (also step X1)
The player: "sometimes I can turn the start of a rail and sometimes I can't. I want to always be able to turn the start of the track", and after the first plan for it: "I do like it that the turn button disappears after you've placed the first piece, otherwise the UI takes too much space."
- **The Turn buttons are there for every new start, until the first piece is placed; then they go,** as now. Nothing else takes their room.
- New: also for a start on track, where they never showed. At an open end the start goes straight on, or bends left or right, by turns; in the middle of a line Turn goes through all ways to leave it there, both directions. It can't point where no rail can go.
- After Build the line just goes on from its end: no Turn buttons, they would come back after each piece. A tap on that end makes it a new start, with them.
- **Done when:** scene with real taps on a phone: open ground, an end, a line: the buttons are there, turn the start, and are gone after the first piece.

### 131.3d After Build: one piece, and the view stays (also step X1)
The player: "after youve built some track in one go, the green ghost shows the same track again and moved the camera. I just want it to repeat the first piece, not an entire section."
- Now `prefill` in `ui/build.js` plans everything that was just built once more from the new end, and `follow` slides the view after it. The same happens at a tap on a new start.
- **The ghost shows one piece: the first of what was built,** with its slope, at the new end or the new start. Build again lays that one piece, its price on the button. An arrow replaces it with what is pressed, as now.
- Was the first thing a bridge, a tunnel or a whole crossing, the ghost is one plain straight piece: no second bridge by a tap too many.
- If that piece can't lie there, no ghost and no red: only the head.
- **The view doesn't move at Build.** It still slides along when a pressed arrow takes the head out of the picture or under the bar.
- **Done when:** scene `build`, whose check asks for the whole section today (4 pieces), asks for one piece and the same view before and after Build, on desktop and phone.

### 131.4 Draw and Route: how to cross (step X2)
The player (2 Jan 2027): "Most of the time I want everything on one plane but if a tunnel or bridge mode is active it should try to bridge over or tunnel underneath."
- **Level is the rule:** without a mode the line stays on one plane and crosses other track on the level, as now. (Water, deep valleys and high hills still get their bridge or tunnel, as now.)
- **Bridge and Tunnel are modes in the bar of Draw and Route,** the same two buttons as in the Track tool, one on at a time, a tap puts it off again. While Bridge is on, the line goes over every track it crosses; while Tunnel is on, under it. The button stays lit, so that it is seen which one is on; it goes off when the tool is put away, so that no later line becomes a bridge by surprise.
- **Where it can't** (no room for the slopes, among switches, a station's roof) that crossing stays level, marked in the ghost, and the status line says which and why: "Over 1 track; 1 stays level: 5 tiles are needed before it, there are 3." Never silently.
- Every crossing has its mark in the ghost: level, over or under. A tap on it changes that one alone, with its price.
- **To think of:** two crossings close together are one bridge; Over at one and Under at the next has to fit the slopes, else the nearest that fits, said in words; the search takes longer with three choices, measured on a phone.
- **Done when:** the same fields as X1 by Draw and Route; searches no more than 1.5 times as long.

### 131.5 The grid (step X3)
- **One button by the zoom buttons and a key: Off, Grid, Grid and heights.** It is remembered. With a building tool in hand it comes on by itself and goes when the tool is put away; who switches it off while building keeps it off.
- The lines run over the land along the tile borders, bent with it, hidden behind hills like everything else (drawn with depth, as the rails behind trees are, §86). Where the land is a level higher the line is brighter: contour lines, every fourth one thick. So a slope is read from how close they lie.
- Heights: numbers on the land, as many as can be read (at 2x each 4 tiles, at 1x each 8), and always under the pointer or finger: "Height 12, 2 above the line".
- Trees become faint while the grid is on. At 1/2 only the contour lines, at 1/4 and in the map view only colour by height.
- **To think of:** it must be seen on grass, snow, rock, water and by night (light line with a dark edge, as with the rails); colour-blind eyes (bright and thick, not red and green); cost: about 6,000 lines on a large screen at 1x, kept as an image and made anew only when the view or land changes, at most 1 ms a frame.
- **Done when:** the switch works by tap and key, pictures on five grounds by day and night, frame time within the limit.

### 131.6 Below the ground (step X4)
- It comes on by itself as soon as the planned line goes under the land, and has its own switch to look at what is there already.
- What is seen: **the land as a dark, see-through mesh; below it a bright floor with a grid at the depth of the head**; the tunnel as real track on it, with its portals, in the colour of the plan; **plumb lines** from it up to the land, a number on each fourth ("6 below"); its shadow on the land above, so that the place on the surface is known; the rails, water and other tunnels it passes, each with the room between them, red where that is too little.
- Other tunnels are solid too, with their trains in them. What is above the ground is faint, never gone: one must know where one is.
- The profile (a button today) is shown by itself with Bridge and Tunnel: the same line from the side, with the rails crossed as marks, and the point under the pointer marked in both.
- **Left out on purpose:** hiding all land above a chosen height (the cut-away view that players of the other game like). It would draw every piece of land again at each step of the height. The floor and plumb lines answer the same question; if the pictures of X4 don't, it comes after all.
- **Done when:** in a scene a person who sees only the picture can say how deep the tunnel is and under which rail (I judge the pictures, and the player does); tapping picks the right tile on the floor; switching takes under 100 ms.

### 131.7 Shaping the land (step X5)
- **Pull a corner, an edge or a tile up and down:** hold and drag, with its height beside the finger ("12 → 15, £340"). On a phone − and + as well.
- **Level to a height I choose:** the first tile's height stays the start, with − and + beside it, or "to this line's height".
- **A slope between two points:** tap low, tap high, a width; made even. For ramps to a bridge and to get down a hill.
- **Do what can be done:** now one tile too close to track makes the whole choice red. Then the rest is done, and what is left out is marked with its reason.
- Before and after: the ghost shows the land as it will be, as a mesh, with cut in one colour and pattern and fill in another; price, and levels moved. Going on with a drag is one step for Undo.
- **To think of:** the earth over a tunnel must stay thick enough; houses, yards and stations keep their ground; water beside a dug place; a cutting beside track keeps a wall instead of being refused; the work's price, which for a hill is large.
- **Done when:** each of the four by mouse and touch in a scene, nothing under track, buildings or over tunnels moves, undo gives back the same land to the bit.

### 131.8 Turning the view (steps X6 to X8)
**Can it be guaranteed? Most likely yes, and it is proved before it is built out.** What speaks for it:
- Trains, buildings, works, stations and machines are models in three dimensions; their pictures are made from them at any angle. Drawn from all four sides as a trial, the eleven buildings looked at have proper backs: windows, doors, chimneys, all in the right place. Houses stand four ways round in the villages already.
- The land, track and bridges are drawn by rule from heights and pieces, not painted.
- The simulation knows nothing of the view. Nothing in it changes; a save is the same from every side.

**How: turn the world before it is drawn, not the drawing.** All drawing goes on as now, looking one way; what it asks ("the height at this corner", "the track on this tile", "where is this train, which way does it face") goes through one small turning layer, which answers as if the map lay a quarter turn round. Side, heading and kind of piece turn with it. So there is one rule for all four views, and a view can't disagree with another by a mistake in one drawing. The other way, four cases in each of the 54 files that work with these sums, is what would make it inconsistent.

**The guarantee, as tests:**
1. View 1 is the same picture as today, pixel for pixel, in every scene.
2. **A map that is really turned a quarter, seen from side 1, gives the same picture as the map itself seen from side 2**: land, track, bridges, tunnels, stations, buildings, trains. For all four sides. Noise in textures aside, which is compared by colour per tile.
3. A tap at a thing finds the same tile, track, train or button from every side; four turns bring back the first picture.
4. Everything that can be seen is counted from each side: nothing exists in one view only, except what is behind something.
5. Turning while trains run changes nothing in the game (same hash).

**Continuity:**
- Two keys (not Q and E, which turn a start and a junction) and two buttons by the zoom buttons, a small compass. The tile in the middle stays in the middle, or the train that is followed.
- No free spinning: pictures between the four don't exist for the land. The old picture fades into the new one in about 0.2 s, once the new one is ready, with the compass turning along.
- Panning, arrows, the slope seen in the profile and "left" and "right" in the track tools go by the screen or by the way of travel, never by the map. A plan being built stays as it is while turning: that is what turning is for.
- The map view turns too, since it is the same camera; its north is marked.

**To decide, with my choice:**
- **Light:** it stays top left on the screen, so the sun goes round with the viewer. Every view is then equally bright and clear, and pictures of trains can be shared between views. A sun fixed in the world would be truer, but two of the four views would show mostly shaded sides. The improved lighting follows the same rule.

**What it costs, and the risks:**
- Each view has its own images of the land. A first turn has to draw a screen of them, about 15 ms each at 1x; that may take a second on a phone. Neighbouring views are made ahead while nothing happens, if the memory (160 MB now) allows. Measured in X6.
- Small things that are painted flat and not modelled: at 1x animals, people and signals. They need looks for the other sides, or models.
- Lettering on name boards and signs must read from both sides. Wind, smoke, rain and birds keep their direction in the world.
- What is hidden now will be seen: back sides of bridges, portals, walls and works nobody has looked at. Each is looked at from four sides.
- Some 150 scenes look from one side. They stay so; new ones look from four.

**X6, the trial (nothing for the player yet):** the turning layer, land, track, bridges and tunnels, one train, at 1x; tests 1 to 3; time and memory measured on a slowed browser. **It goes on only if:** test 2 passes for all four sides, view 1 is unchanged, no slower, and a turn is ready within 1 s on the slowed browser. If not, the view stays as it is and the reason is written here. No half version comes into the game.
**X7:** all that stands and moves, at every zoom, taps, tools, marks, grid and underground. Tests 1 to 5.
**X8:** the buttons, fading, map view, sound from the right side, light and weather, pictures from four sides of everything. Only then does it go to main.

### 131.9 Order
X1 over and under, tunnels cheaper → X2 Draw and Route → X3 grid → X4 below the ground → X5 shaping the land → X6 trial of turning → X7 → X8. First what is broken, then seeing it, then the large one. X3 is before X4 and X5 because both use the mesh. Each step goes to main by itself when finished, except X6 and X7, which wait for X8.

**Decided by the player:** Draw and Route stay on the level unless the Bridge or Tunnel mode is on (§131.4). **To confirm (else built as written):** the sun goes round with the view; the Land tool does what it can and leaves out the rest.

## 132. Backing up, progression, euros, measuring (planned 2 Jan 2027, phase Y)
The player: "The trains should be a clearer progression so it's clear that each new train is better than the previous … The actual performance of the trains should reflect that. The upgrades should be more expensive than they are now, 2000 is not a lot of money. Also I want the money to be in euros. Add different upgrades for the cargo stations as well (for wood, iron and coal) for faster loading and unloading. I want the track upgrades to show a visible difference. If reasonable, upgrades should make a visual difference. Also, the upgrades should be in a tech tree kind of diagram so you can upgrade one after the other and you don't know what is coming after the first next upgrade. When zooming in and out there are frame drops, make something that measures performance while I use it and I can send it to you … Most of the time when trains are stuck, one just needs to reverse to drive back to the previous bypass. It does need to notify the player when that happens so they realize something needs to be changed."

### 132.1 Back to the last place to pass, and say so (step Y1)
**The player's save** (`tests/sim/players/under.stoom`), run on for an hour: trains 6, 7, 8 and 10, all with a 2-8-0 and hoppers, stand still the whole hour. No train turns once. The company loses £55,000. Only the timber train runs.
- Where: three tracks side by side near (653, 448), at the end of a single line of 212 tiles. Train 6 comes off that line with its nose a tile into the middle track, where 10 stands facing it. 7 stands in the left track and waits for 6, 8 behind 7. The third track has only repair engine 9 in it.
- The game sees it ("Trains 6 and 10 wait on each other and can't go on") but `aside` finds nothing for any of the four.
- **Tried by hand, on a copy: 6 goes back 10 tiles (5 seconds), then forward into the third track, and all four run again:** ten calls in the next 20 minutes. It only works without engine 9, which blocks that track.
- So three faults: (1) going back and then *forward into the track beside* is not found: only places reached by going back alone are; (2) the repair engine waits on a track meant for passing; (3) the search ends at 80 tiles, and the place to pass before this one is 212 tiles back.
- Allowing the set-back (`setBack` in `wayfind.js`) or a longer search alone, or both without engine 9, did not free them: why is the first thing to find out.

**What it becomes**
- When trains face each other and nothing moves, **one of them goes back: first a few tiles and into a free track beside, else back along the line to the last place to pass, however far.** The one with the shortest way back, of those with nothing behind them; the others wait until it is clear. If a third train is behind it, that one goes first.
- The repair engine never waits on a track where others pass while another place is in reach, and leaves it when a train needs it.
- **The player is told each time:** "Train 6 backed up to let train 10 pass, near Ashgrove", with Show. Once for one place; if it happens there three times in a month: "Trains keep backing up here. Another track, or fewer trains, would help", with a mark on the map that stays until it is over. Not a message for each move.
- No train goes to and fro for ever: after two times (as now, §126.2) it waits and the player is told that it is stuck.
- This replaces "Leave the jam be. It's the player's job" (§119): the game gets out of it, mending the layout stays the player's job.
- **Done when:** the save runs on by itself, each of the four trains calls within 10 minutes and goes on for an hour; fewer of the 456 lines lock than 172, no more trains stand in the 144 networks than 553; no false messages in the worlds of §124; fenton and the other saves as before.

**As built (Y1, 2 Jan 2027)**
- Why nothing was found: `findWay` only let a train set back past a switch it came over on the way it was looking for, never one it stands on now. So "10 tiles back, then into the free track" did not exist for it and the nearest place was 459 tiles round. `setBack: 'body'` knows the track under the train.
- `aside.js`: first along the line alone (as before), then past a switch and forward, then however far; the last only when all stand in a circle, and for the one with the shortest way. It waits until the other stands still, and leaves it to the other if that one has a plain way round. Not onto a track with another train on it. A train that is blocked on its way aside looks again. At its place it only turns if it has to.
- The repair engine leaves a track where trains pass when one is held up near it, also with work waiting (on a line without such a place only if it has no work: it cost the company money there), not while it mends or when the player stopped it (`away`, `sendOff`; `tr.any` 4). Without work it otherwise stands still, as before.
- **The second hour.** With only the above the save locked again after an hour or so, from 3 of 12 starts. Five more rules, each from a jam looked at:
  - No train drives into the **last free track** of the next passing place while one stands there for a train that comes the other way and needs that track (`full` in `meet.js`; the repair engine too). Where the last track before the line is too short to stand on, it waits one track back.
  - The repair engine that stands aside **waves the others by**: a signal that is red only because of it lets them pass (`tr.any` 5), and it stays until nobody waits for its block any more, or a train stands right in front of it. It turns round first: then it holds no track behind it.
  - Getting out of the way it passes a signal itself if only standing trains hold that block; never onto track another train has claimed (`taken` in `signals.js`).
  - **Who has waited longest at a red signal goes first** (`sim/rail/turns.js`, `tr.red`, save v51). Before, a train with a low number that came later could go first again and again: train 8 stood for twelve minutes at the head of the queue.
  - The repair engine sets back past a switch too, where it drove 464 tiles round the factory's loop for a track 6 tiles away.
- `sim/rail/backs.js` remembers where; a message the first time at a place; from three times **in three months** (not one: in the player's save it is about once a month) a gold mark on the map and a row in the list of trains, until a season goes by with fewer.

| | Before | Now |
|---|---|---|
| the player's save, one hour: calls of trains 6, 7, 8, 10 | 0, 0, 0, 0 | 9, 11, 4, 6 |
| the same: the company | -£55,000 | +£936,000 (two hours: +£1,890,000) |
| the same, two hours, from 24 different moments: stuck for good | not measured | 0 |
| 216 lines with a place to pass: locked, calls | 33, 6,236 | 25, 6,394 |
| 80 networks with 8 trains: trains that stand, calls | 311, 2,119 | 305, 2,173 |
| 456 lines: locked | 172 | 172 |
| 144 networks: trains standing at the end | 553 | 557 |

- **Not as planned:** the 172 stay. They are all lines with three trains, two stations and no place to pass at all: only track helps there, and the player is told. First calls after loading come after 3, 2, 21 and 5 minutes instead of all within 10: train 8 has some 900 tiles to go to its first stop, through the same single lines as the others.

### 132.2 Measuring while playing (step Y2)
- Settings, "Measure performance": a small red dot and the time on the screen. Play on, zoom, stop: one file, to share or save, as with a bug report. At most the last 5 minutes. **Nothing is ever sent by itself;** the page says what is in it: no name, no save unless the player ticks it.
- In it, for each picture: how long since the last, and what the time went to (the simulation, land, trees, buildings, trains, light, weather, panels), the zoom and whether it is moving, pieces of land missing or being made, pictures of trains being made, memory where the browser tells it. Once: screen size, browser, settings, number of trains, version.
- At the end a word at once: "Slowest while zooming between 1x and 2x: 34 ms a picture, most of it the land."
- `tools/perf.js` reads the file: the worst moments and what they have in common. Measuring itself costs under 0.3 ms a picture and nothing when off.
- What is suspected already (§108): between two zoom steps the picture is made larger than the screen and scaled; 20 to 34 ms at 1.3x on a phone's size, where 16 is the limit; new pieces of land and trees of the next step come at the same moment.

- **As built (2 Jan 2027):** the recorder is `core/perf.js`. Off it does nothing: when measuring starts it puts a clock around the methods that make a picture (`render/perfparts.js`) and takes it off at the end. Measuring costs well under 0.3 ms a picture (test and scene). Also counted: what workers hand in between pictures, the game being saved; what is left over is the browser, the graphics card and waiting for the screen (`rest`).
- The dot with the time stands above the zoom buttons: at the top it covered messages and the map's legend. The 800 ms after a zoom count as "just after zooming", when the finer land comes in. The line at the end goes by the slowest tenth of each situation, so that a few jerks among many smooth pictures are found too.
- Share is offered where the browser can share a text file; Save always. The game can also be loaded from a file it was ticked for (Import).

### 132.3 Euros (step Y3)
- Every £ becomes €, the amounts stay the same, saves too: one is one. The coin in the top bar, the pixel letters (they need a €), texts, pop-ups, graphs, tests. The sign comes from one place in the code from then on.

### 132.4 The tree of upgrades (step Y4)
- **A diagram in place of the list:** a branch for each thing, from left to right (on a phone from top to bottom), pictures joined by rails. Bought ones are lit, **the next one of each branch is shown with picture, price and what it does; what comes after is not shown at all:** the rail runs on into the dark.
- Next to the price stands what it still needs (a milestone, as now).
- **Prices by what a company earns.** The player's company took in £3.8 million in 11 years, some £340,000 a year: £2,000 is two days. An upgrade costs one to three months' income at the time it comes within reach.

| Branch | One after the other, with a first price (today's) |
|---|---|
| Track | Treated sleepers 10,000 (2,000) → Stone ballast 30,000 (new) → Steel rails 80,000 (3,000) → Heavy rails 200,000 (new: trains may run faster in bends and wear it less) |
| Running | Stronger brakes 15,000 (2,500) → Better firing 40,000 (2,500) → Superheating 120,000 (new: more power from the same coal) |
| Timber yard | Quicker crane 20,000 → Larger grab 60,000 → Second crane 160,000 |
| Coal | Wider chute 25,000 → Double chute 75,000 → Fast unloading pit 200,000 |
| Iron | Wider chute 25,000 → Double chute 75,000 → Fast unloading pit 200,000 |
| Stations | Junction 20,000 (8,000) → Grand station 80,000 (25,000) |
| Works | Second repair crew 15,000 (2,500) → Steel bridges 50,000 (12,000) |
| Engines | §132.6 |

- Prices are a first set, tuned with `tools/pace.js` and the automatic player on six worlds: each is bought by a company that does well, none in the first minutes, no company waits more than half an hour for its next one.
- **Who has an upgrade keeps it.** New ones that come before an owned one in a branch are given. "Faster machinery" (x 1.5 for all) becomes the first step of timber, coal and iron. Nothing is charged afterwards.
- **To be seen:** today sleepers get darker and rails brighter, which hardly shows. Each step of the track must be told apart at 1x and at 1/2: old (pale, uneven sleepers on brown earth, rusty rails) → dark, even sleepers → a wide bed of light grey stone with a clean edge → bright rails → thicker rails with plates. Also brake hoses, thinner smoke, and for superheating a fatter smokebox. Before and after side by side in the card.
- **Done when:** scenes of the tree on phone and desktop with none, some and all bought; the page holds no name of what comes later; pictures of the track at each step differ by a measured least at 1x and 1/2; old saves load with what they had.

### 132.5 Faster yards (step Y5)
- Wood, coal and iron each have their own branch (above): loading and unloading 1.5, 2.25 and 3.5 times as fast. They hold for all yards of that kind.
- Each is seen: the crane moves quicker; a grab with twice the logs; a second crane that shares the train; a wider spout; two spouts filling two wagons at once; at the pit doors that open wider and two wagons emptied together.
- **To think of:** two machines at one train must never take the same wagon or touch each other (`bays.js`, `gantry.js`); a yard too short for two cranes: then the one works at double speed and the panel says why; the works must be able to take and give that much, or the train only waits for stock: then the panel says so before one buys.
- **Done when:** a train of four of each kind, measured with each step, is loaded and emptied so much sooner; scene of each step.

### 132.6 Engines, each better than the last (step Y6)
- Today they are a mixture: the 4-4-0 pulls less than the cheaper 0-6-0, the Stirling less than the small tank engine, the Mallard less than the 01, and the 2-8-0 is slow. Good for a choice, no feeling of getting on.
- **One row of nine. Each is better than the one before in speed, pull and power, or the same in one of them; and carries a tonne or a passenger for less.** No engine gets weaker than it is, so no train of a running game does.

| | Engine | km/h (now) | Pull kN (now) | Power kW | Plans € (now) |
|---|---|---|---|---|---|
| 1 | Terrier | 50 | 44 | 150 | - |
| 2 | Tank engine | 60 | 75 | 260 | - |
| 3 | 0-6-0 | 70 | 150 | 520 | 10,000 (5,000) |
| 4 | 4-4-0 | 100 | 155 (105) | 620 | 20,000 (0) |
| 5 | Stirling | 120 | 160 (70) | 720 | 40,000 (8,000) |
| 6 | 2-8-0 | 120 (80) | 240 | 1,000 | 80,000 (15,000) |
| 7 | S 3/6 | 125 (120) | 250 (150) | 1,350 | 150,000 (20,000) |
| 8 | 01 | 135 (130) | 270 (170) | 1,650 | 250,000 (30,000) |
| 9 | Mallard | 160 | 300 (160) | 2,150 | 400,000 (45,000) |

- This leaves the real engines behind where it must: a Stirling never pulled 160 kN. The i button keeps the true story.
- The price of an engine and what it costs a day go up along the row too, but less than what it earns. "Economy" becomes what it costs for each tonne carried over ten tiles, so that this bar grows as well.
- In the store: only those one has and the next one; on its card each bar with what it adds to the best one owned ("+20 km/h"), and how many wagons it pulls up a hill.
- Engines and plans bought stay. A 4-4-0 needs no plans today: who has one, or a later engine, gets what comes before it.
- **Done when:** on the two measured lines (§54, 175 tiles flat and over a hill), with as many wagons as it can pull, each engine earns at least 10 % more a year than the one before, with goods and with passengers; the same row with each of the upgrades; a company in `long1.test.js` buys them in this order; no runaway riches.

### 132.7 Smooth zooming (step Y7)
When the player's file is there: mend what it shows. Limit: 95 of 100 pictures within 20 ms while zooming, measured with the same tool before and after on the player's device.

### 132.8 Order, with phase X
Y1 (trains stand still and lose money now) → Y2 (the player can measure while the rest is built) → X1, X2 (bridges and tunnels) → Y3 euros → Y4 tree → Y5 yards → Y6 engines → X3 grid → X4 below the ground → X5 land → X6 to X8 turning the view. Y7 as soon as there is a file.
