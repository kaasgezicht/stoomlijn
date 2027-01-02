# Steps (work list)

The design is in `PLAN.md`. Each step names the sections it needs ("Refs"); read only those.

**Progress (26 Dec 2026):** phase S (progression, the repair engine, wear on a tap) is open from S7 on, S1 to S6 are done; phase Q (the player's wishes of 26 Dec 2026, 6 steps) is done; phase P (the player's report of 25 Dec 2026, 5 steps) is done, and all steps before it; phase N (the player's wishes of 24 Dec 2026, 4 steps) too, and phase O (signals, 25 Dec 2026, 2 steps) (A1-A4, B1-B3, C1, C2, C2b, C3, C3b, C4, C5, C6, C6b, D1, D2, D3, D4, D5, E1, E2, E3), the whole Fast track (FT1, FT1b, FT2a, FT2b, FT3), the resources and market of PLAN §26, and with it J1 and J2 (track wear, repair train). Phases A-J are done (J1 and J2 have small leftovers), and J3. Phases U (the interface) and K are done; phase R (building rails, the player's report of 23 Dec 2026) too, with R4; then the steps of phase V (V1, V1b, V2, V3, V4, V5, V6a, V6b, V7a, V7b, V8a, V8b, V9a, V9b, V9c, V9d, V10, V11, V12a, V12b, V12c, V12d, V12e, V13, all done) (the player's wishes, not in that count), then L and M (done).

## Next up
**Phases X and Y (PLAN §131, §132, planned 2 Jan 2027): Y1 and Y2 are done, X1 is next.** One step at a time, in this order (Y7 as soon as the player has sent a measurement); each has its "Done when" in the plan.
- [x] **Y1** Trains that face each other: one backs up to the last place to pass, and the player is told (§132.1)
- [x] **Y2** Measuring performance while playing, a file to send (§132.2)
- [ ] **X1** Over and Under: Bridge and Tunnel cross track in one press, slopes included; by hand piece by piece, turns in tunnels, Down goes under by itself; every new start can be turned, also on track; after Build the ghost is one piece and the view stays; tunnels 50 % cheaper (§131.1, §131.3, §131.3b to §131.3d). The player's save: `tests/sim/players/under.stoom`. First the failing group "two rails on a flat field" in `tests/sim/railcases.js`.
- [ ] **X2** Draw and Route: level as a rule; with Bridge or Tunnel mode on, over or under (§131.4)
- [ ] **Y3** Euros (§132.3)
- [ ] **Y4** The tree of upgrades, dearer, track upgrades that show (§132.4)
- [ ] **Y5** Faster yards for wood, coal and iron (§132.5)
- [ ] **Y6** Engines, each better than the last (§132.6)
- [ ] **X3** The grid: contour lines, heights, a switch (§131.5)
- [ ] **X4** Below the ground: floor, plumb lines, depth in numbers (§131.6)
- [ ] **X5** Shaping the land: pull, level to a height, slope, do what can be done (§131.7)
- [ ] **Y7** Smooth zooming, when the player's measurement is there (§132.7). Carried over: read the file with `node tools/perf.js <file>`, and before and after with two files. In the scene `measure` (2x, a phone's size, no graphics card) the worst pictures come just after zooming, most of it the land.
- [ ] **X6** Turning the view, the trial: goes on only if its tests pass (§131.8)
- [ ] **X7** Turning: all that stands and moves, taps and tools (§131.8)
- [ ] **X8** Turning: buttons, fade, map, light, then to main (§131.8)
- Also open, only if the player wants it: more tracks and higher classes on slanting track (§129.2).

Handover from Y2, measuring performance (2 Jan 2027, PLAN §132.2):
- `core/perf.js` recorder (`game.perf`), `core/perfread.js` what is read from it, `render/perfparts.js` which methods belong to which part, `ui/measure.js` the dot and the page, `tools/perf.js`. A new method that takes time in a picture goes into the list in `perfparts.js`. Tests `perf.test.js`, scenes `measure`, `measuredesk`. No change to the save.

Handover from Y1, backing up (2 Jan 2027, PLAN §132.1):
- `aside.js` (`aside`, `away`), `setBack: 'body'` in `wayfind.js`, `sendOff` and `otherWay` in `orders.js`, `backs.js`, `tests/sim/backs.test.js`, scene `backs`. Save v51: `tr.red`, since when a train stands at a red signal; `turns.js` lets the longest go first. `tr.any` may be 4 or 5. `full` in `meet.js`: not into the last free track of a passing place. The repair engine waves others past red and passes red itself to make room (`waited`, `taken`).
- Two points of the plan were not met as written, with the reason in §132.1: the 172 lines without a place to pass still lock, and one of the four trains of the player's save makes its first call after 21 minutes instead of within 10.

Handover from Backing off, all engines, bigger stations (30 Dec 2026, PLAN §130):
- `sim/rail/aside.js`: a train backs off also where tracks lie side by side, if its nose keeps the others from passing. `detour` in `orders.js`: neither has a place near, one goes back the way it came. `tests/sim/players/fenton.stoom`, last test in `heldup.test.js`.
- `data/stages.json` `wares` holds no train engines any more. `ui/store.js`: `SHELF`, `strengths`.
- "Make it bigger" in a station's panel: `growHtml` in `ui/stationtracks.js`, `longer`, `step`, `other` in `ui/stationends.js`. Scene `bigger`.
- Open, only if the player wants it: more tracks and higher classes on slanting track (PLAN §129.2).
- Checks: 1102 tests pass. Of 147 scenes 129 passed in the full run; the other 18 (timeouts on a slow machine, and `slant` and `rollingstock`, fitted to the new panel and shelf) passed afterwards, with all scenes of trains again after the last change to `orders.js`.

Handover from Stations on slanting track (28 Dec 2026, PLAN §129):
- Asked by the player: halts and stations on track that runs straight across or down the screen. `sim/rail/lie.js` holds all of how a station lies; ask it, never `s.axis ? y : x`.
- Saves are v50 (`half`); `tests/sim/saves/` has one of it. `slant.test.js`, scene `slant`.
- Open, only if the player wants it: more than one track there, with it junction and grand stations, footbridge, concourse (PLAN §129.2). The lanes are already far enough apart for it.
- The rail survey's group `ends` has 754 cases instead of 670: those that begin at a station on slanting track could not be set up before. All are built.
- Checks: 1101 tests and all 146 scenes pass (the scenes in a full run; after a last change to the slanting fence at 1x those with stations once more).

Handover from W5 In and out through the door (28 Dec 2026, PLAN §122.8):
- `sim/rail/storage.js`: `enter`, `atDoor`, `roll`, `comeOut`; `tr.inside` above 0 going in, below 0 coming out. Such a train is still in `trains.list`. `trains.buy` and `clone` put a train on the line at once unless their last argument (`roll`) is true, as the interface passes it.
- `render/doorcut.js` cuts sprites, shadows, wheels and crane at the plane of the door. `carsOf` gives `.plane`, and `car.in`: 'gone', 'cut' or ''.
- `models/stations/depot.js`: both depots are higher and have a lean-to at the back. An engine taller than 22 units needs a higher arch (`SPRING`, `RISE`).
- Saves are v49 (`inside`); `tests/sim/saves/` has one of it. The fixed hash in `signalpair.test.js` is new only because of that field.
- Scene `repairengine` starts 65 steps later, so that the two trains meet during the work: the engine now needs time to roll out. The checks are the same.
- Crash after release, mended (28 Dec 2026): an engine with a works wagon going in engine first. What is drawn from the cars of a train must do without its engine, or get all cars (`all`, not `cs`, in `railSprites`). `tests/sim/players/works.stoom` is the player's save of that moment.
- Nothing is carried over.
- Checks: 1093 tests and all 145 scenes pass (run in parts, all of `tools/check.sh`).

Handover from W4 Told what is wrong (28 Dec 2026, PLAN §124.5):
- `sim/rail/earning.js` (`world.stuck.earning`): `unpaid(train, still)` why it earns nothing, `pairs()` trains that send each other back, `throughOf(world, order)` the station an order only leads through. `money.earn` notes when a train was paid.
- `ui/fixes.js`: what helps with an alert, as data; `doFix` in `ui/trains.js` does it, from the list and from the message. Words: `T.wrong`, `T.asks` in `ui/strings-trains.js`.
- `orders.stopAt(train, i)` makes a via point in a station, or "Drive through", a stop; `cycle` uses it. `st.via` in the trains panel is `{ id, q }` while the question is open.
- Saves are v48 (`books.dry`, `told`; new names of stations at works). Saves from before v41 are told again what runs low.
- On a map without villages and works (most test land) nothing is said of trains that earn nothing.
- Not as planned: since W3 the player's two trains don't hold each other up any more; that alert has a line of its own in `wrong.test.js`.
- Nothing is carried over.
- Checks: 1088 tests pass; 142 of 143 scenes in the full run, the last one (`finding`, a tap that timed out) passed three times after it on the same code. Scene `menu` failed once in an earlier run (bug report, `same`) and not in five runs after; it now prints both states. If either comes back, look for a race in the scene first.

Handover from W3 The engine in front, also among other trains (27 Dec 2026, PLAN §126.4):
- Most of it was three small faults in the waiting at passing places (`waits`, `comes` in `sim/rail/meet.js`). In all three of the player's saves the two trains locked within the hour before; now they run on, 0 to 2 % of the way with the engine at the back instead of 7 to 19 %, turning 0 to 3 times an hour instead of 13 to 45.
- `tr.gave` (`gaveUp`, `gives`, `moved` in `sim/rail/orders.js`): turned back twice for the same train, it waits two minutes or until something has changed. The plan said once; that locked lines with three trains.
- `sim/rail/outlook.js` `outlook(world, tr)`: where a train gets its engine to the front, or why not; `ui/facing.js` says it. Words about what a train does and why go into `ui/strings-trains.js`: W4 can use it.
- A `data-place` button in the trains panel shows the place beside the panel, not under it.
- Saves are v47 (`gave`); `tests/sim/saves/` has one of it. The fixed hash in `signalpair.test.js` is new, as the trains of that save run differently on purpose.
- **Not quite met:** §126.3 holds taken together (fewer locked, more calls), but on lines without a passing place 172 of 456 lock instead of 171, with 1.4 % fewer calls.
- Carried over to W4: two trains on a line without a place to pass send each other back for ever, each calling at one end only, and nothing is said.
- `coaling.js` `came`, `need`: a depot between two stations doesn't end a way. `upgradeyears.js` takes the mean of a year's months (why: §126.4).
- Checks: 1069 tests and all 141 scenes pass.

Handover from W2 Coal is a resource (27 Dec 2026, PLAN §125.8):
- `sim/rail/coaling.js` (`world.coaling`): `stays(train)` keeps a train where coal will come, `lasts()` and `level()` how long the store will do, `count` goes up at each of the three calls. `tr.nocoal` is the step since which a train waits (0: it doesn't). `ui/coal.js` has the panel, the button that buys and the words of the alert (`kind: 'coal'` in `world.stuck`).
- A message may now have a button (`button` in `hud.notice`, `buys` in `teller.tell`) and a check whether it is still true (`still`). W4 can use both.
- In tests without the automatic player coal runs out as in the game: give the store enough. The automatic player buys 50 t at the second warning (`coal` in `tests/sim/autoplayer.js`).
- Saves are v46 (`nocoal`, `from`, `burnt`, `hauls`, `wood.coaling`; `autoCoal` is dropped); `tests/sim/saves/` has one of it.
- Tests that leaned on coal bought by itself were changed to the new rule: `bulk`, `goods`, `stores`, `lineside` and the scene `market`. `signalpair` and one test of `storage` give the player's save coal first; with it the save runs as before, byte for byte.
- Nothing left open from this step.
- Checks, run in parts instead of one `tools/check.sh`: all 1055 tests pass; all 140 scenes have passed, 139 in the full run and `raillines` when run again alone (it had timed out on a busy machine, as in W0); pictures, version and file lengths in order.

Handover from W1 Into storage and out again (27 Dec 2026, PLAN §122.7):
- `sim/rail/storage.js`: `enter`, `send`, `keep`, `why`, `choices`; stored trains are in `trains.stored`. Use `trains.get(id)` and `trains.all()` for what the company has, `trains.list` for what is on the line. A train that comes out is a new object: look it up again by its id.
- `ui/storage.js` has a depot's Storage, a stored train's panel, the list of depots with its marks, and `depotName`.
- The repair engine stands still when done. The automatic player sends it back (`tidy` in `tests/sim/autoplayer.js`), as a player would.
- Saves are v45 (`stored`, `out`, `depotTo`, `home`); `tests/sim/saves/` has one of it.
- Two checks were changed, neither to let a fault by. `books.test.js`: "no runaway" leaves out what stored engines no longer cost (£11,300 in five years, all of the difference but £97). `upgradepay.test.js`: every upgrade gets the five years of PLAN §118.7 ("one to five") instead of four. The second repair crew needs them now (£2,919 of £2,950 after four, £4,763 after five; before W1 it was back in four): an engine that waits in storage costs nothing, so being done sooner saves less. The brakes are measured from three starts instead of one (`upgradepay2.test.js`): with a start some steps later the old game gave anything from -£1,380 to £4,449 against a price of £3,250, so it passed by luck.
- The player's saves: `fenley1` and `fenley2` run on byte for byte as before; in `fenley` the repair train goes into the depot instead of standing on the line before it, and train 1 calls 10 times in 18,000 steps instead of once.
- Carried over to W5: `tr.inside`, smoke and sound at the door.
- Checks, run in parts instead of one `tools/check.sh`: all 1042 tests pass; 137 of 138 scenes passed in the full run, `trains` after its save number followed (v45), and `storage`, `storagedesk` and `repairengine` again after a last change of words; pictures, version and file lengths in order.

Handover from W0b One signal for both directions (27 Dec 2026, PLAN §128 "As built"):
- Two signals of one kind at one joint are drawn, tapped, deleted and changed as one (`posts`, `standing`, `twin` in `sim/build/signalplan.js`). Whoever goes over the signals to draw or to tap uses `standing(world)`, not `world.signals.list`.
- Nothing is saved and no rule of the trains changed: 6,000 steps of the player's save end at the same hash as before (`signalpair.test.js`).
- Rows for both directions have pairs on the plain line only; before switches and at platforms each direction has its own path signal.
- Checks: 1021 tests and all 136 scenes pass; in the full run `signalturn` failed and was mended (it tapped before the panel of a signal the scene itself had removed was gone), then passed six times. Nothing left open from this step.

Handover from W0 Three wagons (27 Dec 2026, PLAN §123 "As built"):
- Coach, Timber wagon and Hopper wagon are all there is. In the data they are still `coach`, `longTimber` and `bigHopper`. First class, comfort and the brake van's rule are gone from the code.
- Trains of older saves are changed while loading (`sim/rail/oldwagons.js`), with one message. The player's three saves: train 2 got a coach for its long first, £3,000 and 4 t of iron back; in 18,000 steps the trains call as often as before or more often.
- **One point is not met:** money after six years is 28 to 39 % above that of before, not within 15 %. The automatic player's goods trains carry 80 t now instead of 60; with the same wagons the old game ends at the same sums, and wagon prices can't undo it. Added to "Remaining".
- A train whose only wagon doesn't fit goes into a depot at once; without room there the wagon is taken off and paid back. Carried over to W1: into storage instead.
- Saves are v44; `tests/sim/saves/` has one of it.
- Checks, run in parts instead of one `tools/check.sh`: all 1011 tests pass; pictures, version and file lengths in order; all 135 scenes have passed: 132 in the full run, `stockinfo` and `trains` after their counts followed this step (13 cards, saves v44), `raillines` when run again on a less busy machine (it had timed out).

Handover from S7 The whole game, played through (27 Dec 2026, PLAN §118.4, §118.5, §118.10):
- Found by playing whole games and mended: the repair engine let others by without end, waited for trains that waited for it, and could not reach the track at the buffers; the lesson about signals never came after the guided start (turning loops counted as a passing place); the store warned of platforms a train never calls at. New: a tapped thing stays in sight beside its panel on a phone, and on its side a tool in use has the bar to itself.
- **Not within the bounds of S4:** iron left when iron opens is above 400 t in g7, at long in d1 (455) and k4 (402), and in most worlds on hard and relaxed. **More than 15 % more money than before phase S** in every world on normal. The numbers and reasons are in PLAN §118.4. Both went to "Remaining".
- `tools/bench.js --trains` measured a network standing still since trains without stops wait (§119): it lets them run now and prints how many moved.
- Nothing new is saved; saves stay v43, and those of every older version play on (`oldsaves.test.js`).
- Checks, run in parts instead of one `tools/check.sh`: all 997 tests pass, all 134 scenes pass; pictures, version and file lengths in order. The benchmark is in LOG.md.

Handover from S6 Upgrades that go with it (27 Dec 2026, PLAN §118.7 "As built"):
- What an upgrade changes is a factor in `data/goals.json`, multiplied in `sim/rail/upgrades.js` (`world.upgrades.wear`, `.brake`, `.burn`, `.mend`, `.speed`). A milestone's `opens` may be a list (`opensOf`).
- **One point of the plan is not met:** "too dear to take both at once". The two upgrades of iron cost £5,500 together, and a company has some £60,000 then; dearer ones would not pay themselves back, which the step asks for. Carried over to S7.
- Saves are v43; `tests/sim/saves/` has one of it.
- Checks, run in parts instead of one `tools/check.sh`: all 987 tests pass, all 132 scenes pass; pictures, version and file lengths in order. A frame takes as long as before (1.8 and 1.7 ms at 2x, 2.5 and 2.5 at 4x).

Handover from S4 One thing after another, and the supplies (27 Dec 2026, PLAN §118.4 "As built"):
- `new World(...)` has everything open unless `open: false`; the game passes that, tests and scenes don't (a scene that wants the stages exports `stages = true`). `world.stages` answers what is open and what comes next.
- **One point is not met:** in world g7 649 t of iron is left when iron opens (aim 150 to 400 t), because the automatic player builds no third line there. The other five worlds are within it. Carried over to S7.
- One message for each stage, one for each store that runs low; keeping them from meeting S5's cards is carried over to S5.
- Checks that moved with the rules: the company's value after five years in `books.test.js` may be 5.5 times the start instead of 5 (£540,000, was £493,000: the iron it starts with it no longer buys); tests and scenes that named 200 passengers, 200 t of logs or locked cards in the store now ask for the stages.
- Saves are v41; `tests/sim/saves/` has one of v40 and one of v41.
- Checks, run in parts instead of one `tools/check.sh`: all 959 tests pass; pictures, version and file lengths in order; all 129 scenes have passed: 126 in the full run, `trains`, `engineshed` and `market` after adapting them to this step.

Handover from S3b Mending, to be seen (27 Dec 2026, PLAN §118.9 "As built"):
- A piece takes 30 steps now (3 s), not 20. With two trains on a line in world d1 a company earns 11 to 12 % less in six years than before S3: carried over to S7, with the other numbers.
- The second repair crew (§118.7, S6): `mendOf` makes the men in one loop over two; `post(s, m)` says where each stands. Carried over to S6.
- Nothing new is saved; saves stay v40.
- Checks: 140 test files, 946 tests, all pass; pictures, version and file lengths in order; all 128 scenes have passed: 126 in the full run, `sound` after its count of sounds went from 31 to 33 (hammer and crane), `rolling` when run alone (it measures evenness of movement, on a busy machine).

Handover from S3 The repair engine at work (27 Dec 2026, PLAN §118.5 "As built, at work"):
- `repair.spot(tr)` says which piece it mends (`key`, `q`) and whether by hand (`hand`): what S3b draws from. `tr.mending` counts the steps, 20 a piece now (`data/track.json`). Making that 40 (§118.9) doubles how long a line is closed: carried over to S3b, measure it with two trains on a line.
- Nothing new is saved; saves stay v40. Old trains with a works wagon go on as before.
- Tests of trains with a works wagon use `tests/sim/oldworks.js`. The automatic player's trains no longer carry one, so they are lighter and earn more: the limits in `growth.test.js` and `goals.test.js` moved with that (eleven months instead of twelve; £55,000 instead of £45,000).
- Checks, run in parts instead of one `tools/check.sh` (it takes over half an hour): 138 test files, 935 tests, all pass; pictures, version and file lengths in order; all 127 scenes have passed. 121 did in the full run; `finding` and `rollingstock` needed adapting to this step, `install` and `raillines` passed when run again, `wagons` and `rolling` passed only when run alone (time limits and evenness of movement, on a busy machine).
- Money: with one train on a line within 10 % of before. With two trains too, except world d1: £143,000 against £161,000, 11 % less (there the game before had left 138 pieces worn). S3b changes the time a piece takes, so measure d1 again there and set the price or the time by it.

Handover from S2 The repair engine, how it looks (27 Dec 2026, PLAN §118.5 "As built"):
- The model is `loco.crane`; it isn't in `data/stock.json` yet, so it can't be bought. The scene craneengine serves the stock with it in; the figures it uses there (len 1.7, wheel 2.35, chimney 9.8) are carried over to S3.
- The crane stands at rest until S3b gives `cranes.pose` (render/jib.js) the job's pose. It throws no shadow of its own on the ground: carried over to S3b.
- Scenes engines and classics had shown their engines half inside their depots since trains without stops wait (PLAN §119); they run again (`wander`).
- Checks: 911 tests and 126 scenes, all passed. The repair engine takes less room in the atlas than any of the other nine engines (about 110 KB more to download).

Handover from S1 A tap on track shows its wear (27 Dec 2026, PLAN §118.6 "As built"):
- `canRepair(tr)` decides whether the panel has its button, so S3 only has to change that function; the words that name a works wagon (`T.track.how`, `T.repair`) are listed in S3.
- On a phone the panel lies over the upper half of the map, so a piece tapped there is under it: carried over to S7, with the other panels, which do the same.
- Checks: 907 tests; 125 scenes, two of them (raillines, install) timed out in the full run and passed when run again after stamping. Stamp before the full run when a step adds files: the install scene needs them in `files.json`.

Handover from T1 Signals in tight places (27 Dec 2026, PLAN §120, §120.7):
- Nothing is left open. A tap's meaning is in `ui/signalpick.js` (tested without a browser), the menu in `ui/signalmenu.js`; what the menu does are plans in `sim/build/signalplan.js`.
- `placeMenu` (signalmenu.js) puts any small menu beside a thing on the map; of use for S1 and S2.
- On a phone on its side the build bar leaves 85 px of the map; while a signal's menu is open the tools step aside. The other tools still have that little: carried over to S7.

Handover from T0 The safety brake (27 Dec 2026, PLAN §121):
- Nothing is left open. A train holds what `held(tr)` (path.js) says; use it wherever "where does a train stand" is meant. `tr.path` is up to 2 tiles longer, for drawing.
- The player's save with this jam: `tests/sim/jams/brake.stoom`.
- For S7: three trains on one loop with a single platform at one end lock (§121.3): the player's to solve, but look whether the lesson or `lockrisk.js` says so.

Handover from Trains do the switching (26 Dec 2026, PLAN §119), done between the steps:
- Nothing is left open. Two trains that jam each other on a single line stay the player's to solve (their choice).
- Tests that need a train to run without stops use `tests/sim/wander.js`; scenes export `wander = true` (tools/shot.js).

Handover from planning phase S (26 Dec 2026, PLAN §118):
- The questions have been asked and answered (§118, top). §118.8 lists choices to confirm; build them as written unless the player says otherwise.
- `node tools/pace.js` measures when each stage is reached and what has been used by then.
- Not planned yet: seasons that matter, engines in their own year, scenarios, a timetable, turntables, a photo mode, moving saves between devices, more cargo; better service and faster works (upgrades the player didn't choose).

Handover from Q6 The top bar: goods instead of the date (26 Dec 2026, PLAN §117, §28):
- Nothing is left open. The benchmark against the game from before phase Q is in LOG.md.
- Saves are v40; `tests/sim/saves/` has one of v39 and one of v40.

Handover from P5 No stripes (25 Dec 2026, PLAN §110, §28):
- Three causes of rows were measured and mended, but the player's own stripes were never seen here: ask whether they are gone. If not: a screenshot, with improved lighting on or off and the zoom.
- For whole pictures use `even` (render/voxel.js), not `bay`: Bayer's rows differ.

Handover from P4 No black squares (25 Dec 2026, PLAN §109, §28):
- Land that has no image yet shows, in this order: its image of another size (`render/standin.js`), else the colours of the map (`under` in `render/mapview.js`). Nothing is left open.
- For P5: look first at `shadows()` in `render/skyfall.js`, one dithered pattern scaled by the zoom without smoothing.

Handover from P3 The lower detail later (25 Dec 2026, PLAN §108, §28):
- `cam.drawStep()` is the step whose picture is drawn (`cam.res`), `cam.renderStep()` still the step the view counts as being at. Which is kept how long: `HOLD`, and `cam.least` where a phone is slow.
- For P4 there is already `render/standin.js`: a chunk that is not there is shown by an image of another size; `view.last.holes` counts those with nothing to show. Left: the colour `SKY` where there is nothing at all, a cold cache, and the fast wheel and pinch measured.

Handover from P2 Shadows to the edge (25 Dec 2026, PLAN §107, §28):
- `render/sunlight/around.js`; `view.last.beside`: how many images are missing beside the picture (scenes wait for 0).
- Found while reading for later steps: P4: missing chunks show the colour `SKY` (`worldview.js`), the map view is drawn under the frame only below 1/4. P5: the shadows of clouds (`shadows` in `skyfall.js`) are one dithered image scaled to the zoom; at 1/2 only every other row of its dots is left.
- Don't measure beside a full check: scenes raillines, dr01 and wagons then run out of time.

Handover from P1 The free track (25 Dec 2026, PLAN §106, §28):
- `sim/rail/passing.js`: `freeWay`, called by `wayOf` (`sim/rail/switches.js`), only for trains without a route. No save change.
- For a picture of the old behaviour: `git archive <commit> | tar x -C <folder>`, copy the new scene there, run it with another SHOT_PORT.

Handover from O1 and O2 Signals one can read (25 Dec 2026, PLAN §105, §28):
- Lamps: `drawLamps` in `render/signals.js`; `world.signals.shows(g)` adds `wait` (yellow). The lesson: `sim/lesson.js`, shown by `ui/guide.js` with the words of `ui/lesson.js`. Save v38.
- A new scene with two trains on one line gets the lesson's card once it has two stations: `game.world.lesson.stop()` puts it away.
- If a scene fails only in the full check, look for a fixed wait first (scene `routes` had one).
- `long1.test.js` hangs on a thin margin of iron: a slightly other route of the automatic player can leave it short for a train.
- Before raising SAVE_VERSION again: `node tools/oldsave.js` keeps a save of the version that ends.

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

## Phase V: The player's wishes (14 steps, added 22 Dec 2026; before L1b)

Refs for all: PLAN §61, §62. "Ask first" questions: while the player's loop runs, take the default in PLAN §62.7 and write it in §28.

**V1 Faster trains, no ring.** ✅ 22 Dec 2026. Refs: §61.1, §61.2
- Remove the yellow circle around a followed or selected train (`mark` in `render/trains.js`).
- All trains cover the ground 4 times as fast by default; speeding up and braking go along.
- Set right again what depends on it: fares and ratings by speed, running costs, coal, water and wear for the distance, how far ahead a train claims track, time at platforms, wheel turns, chuffs, smoke. Old saves keep running.
- Ask first: may the km/h shown stay as they are (only the ground covered is 4 times as much), or should they become 4 times as high too?
- *Done when:* a train crosses the same line in about a quarter of the time (test); no collisions in the random test; balance runs over six years, Normal and Long game, earn about what they did.

**V1b The top of the screen tighter.** ✅ 22 Dec 2026. Refs: §62.8, §50, docs/style.md "The interface"
- The top part (money, stores, date, speed, news and messages, the buttons) takes less room, above all on a phone, upright and on its side; the world gets what is freed.
- Measure first: pictures and the height in pixels of everything at the top, at 390 x 844, 844 x 390, 768 x 1024 and 1440 x 900, with short and long amounts, a message, an alert and the guide's card showing. Then join, shorten or fold away what isn't needed all the time; nothing may become harder to find, and buttons stay at least 40 px to tap.
- Carried over from V1: on a phone on its side (844 x 390) an open panel shows only two rows between the top bar and the build bar; the freed height should go there.
- *Done when:* before and after pictures at the four sizes; the top takes clearly less height on a phone (aim: a third less); nothing overlaps or is cut off (test); all of it works by touch (scene).

**V2 Installable.** ✅ 22 Dec 2026. Refs: §62.1
- Chrome's "Install and create shortcut" installs the game as an app: a web app manifest (name, own pixel icons in all sizes incl. maskable, full screen, start page and scope under /stoomlijn/), on phone and computer.
- Plays without a network after the first visit: a service worker that keeps the files of one version together and works with the version stamp and reload notice (`core/version.js`), so nobody stays on an old version. Saves are untouched. An Install item in the menu when the browser offers it.
- *Done when:* Chromium finds it installable without warnings (test); it starts with the network off (scene); a new version arrives after a reload (test).

**V3 Turning loops.** ✅ 22 Dec 2026. Refs: §61.3
- A turning loop placed in one go: tap the gold ring at a line's end, or plain straight track; the ghost shows the loop, with its side and size to choose, its price, and undo.
- The train goes in, runs round and comes out facing the other way, with its engine in front; the switch sets itself. Trains with a route use it when they have to turn. Red with the reason if there is no room.
- *Done when:* by touch on a phone, a loop at a line's end takes two taps (scene); a train turns in it and goes back at full speed (test); two trains on that line don't lock each other in (test).

**V4 Driving a train yourself.** ✅ 22 Dec 2026. Refs: §61.4
- "Drive" in a train's panel: regulator, brake, forwards and backwards, whistle, with a speedometer, the limit ahead and the next signal; the view follows. Touch, mouse and keys. "Hand back" lets the train go on by itself.
- Choose the way at the next switch; stop at a platform by hand and passengers get on and off.
- Ask first: should a train you drive still brake for red signals, other trains and the end of the track (safe), or may you go wrong?
- *Done when:* a train is driven by touch from one station to the next and earns its fares (scene); other trains keep clear of it (random test); a save holds it.

**V5 The style study.** ✅ 22 Dec 2026. Refs: §62.2, §61.6
- Research first, with sources noted: what makes pixel art look good (clusters, no stray pixels, chosen outlines, hue-shifted ramps, limited palette, contrast and silhouettes, texture where the eye rests, dither only where it helps), how well-regarded isometric games do it, and Victorian buildings, railways, colours and ornament.
- Try it: one house, one station front and one engine at 1, 2, 4 and 8 pixels a world unit in two or three styles, in the game's own scene, by day and night, at every zoom.
- Choose the resolution and the style; rewrite `docs/style.md` with do's and don'ts and examples; settle how finer sprites are stored, loaded and drawn (size, memory, speed on a phone).
- *Done when:* the picture sheet and the new style guide are there and V6 to V12 can follow them; measured cost in memory and frame time.

**V6a The closest zoom.** ✅ 22 Dec 2026. Refs: PLAN §69
- 4x zoom, sprites made in a worker with a cache of 48 MB, moving parts drawn live, finer track, smoke in pixels.

**V6b The DR Class 01: every detail.** ✅ 22 Dec 2026. Refs: PLAN §70
- The body redrawn after a photo, readable numbers, crew, natural coal; one recipe for 2x, 4x and the store.

**V7a Real engines: Terrier and Stirling Single.** ✅ 22 Dec 2026. Refs: §62.3, §71
- LB&SCR "Terrier" (1872) and Great Northern No. 1 (1870), drawn after photographs, each with its own gear, sound, figures, price and text; tested buying, running and earning.

**V7b Real engines: S 3/6 and Mallard.** ✅ 23 Dec 2026. Refs: §62.3, §71, docs/style.md
- Bavarian S 3/6 (1908) and LNER A4 "Mallard" (1938), each with the care of the 01, as in V7a.
- For each: study drawings, dimensions and photos first (sources noted); right wheel arrangement, proportions, colours, lining and lettering; its own moving gear, chimney smoke, sound pitch, figures, price, plans and store text. Compare every model with photos from three sides and improve it at least twice.
- *Done when:* a sheet of the four beside the 01, side on and at an angle, recognisable without the name; each buys, runs and earns (test); the balance still holds.

**V8a The other four engines in the new detail.** ✅ 23 Dec 2026. Refs: §59, §61.5, §61.6, §72
- The tank engine, 4-4-0, 0-6-0 and 2-8-0 with their tenders in the style of V6: crisp and less round, moving parts included.
- The finer atlas (2.8 MB for five engines) made smaller before the rest is added.
- *Done when:* a picture sheet of the four, side on and at an angle; the download is smaller than before.

**V8b All wagons in the new detail.** ✅ 23 Dec 2026. Refs: §59, §61.5, §61.6, §73
- Every coach, wagon, load, the repair train and the crew's trolley in the style of V6 to V8a, wheels turning, so that a train looks like one piece.
- *Done when:* a picture sheet of all stock, side on and at an angle; the benchmark doesn't drop by more than 10 %.

**V9a Houses, town and farm anew.** ✅ 23 Dec 2026. Refs: §62.4, §75, docs/style.md
- Every building at the resolution and in the style of V5: brick bonds, stone quoins, sash windows with curtains, chimney pots, slate and tile roofs, bargeboards, ironwork, shop fronts and signs, gardens, dirt and wear; more variety, so that a street doesn't repeat.
- Their own way at close zoom: sprites made in a worker, with shadows as fine; the land under them drawn without them. Footprints stay.
- *Done when:* before and after sheets at every zoom, by day and night; the benchmark doesn't drop by more than 10 %.

**V9b Stations and depots anew.** ✅ 23 Dec 2026. Refs: §62.4, §75, docs/style.md
- Halts, station buildings, islands, the grand station (hall, clock tower, train shed, concourse, subway), footbridges and depots in the style of V9a, with canopies, clocks, lamps, benches, luggage and signs. Start from `models/study/station.js` and `models/sites/parts.js`. Water towers and coal stages if there is room, else V9c.
- They are baked into the atlas now (`models/stations/`): use recipes and sprites from the worker, as `render/buildings.js` and the trains do; the download should become smaller.
- *Done when:* as V9a, for every station class and depot.

**V9c Industries anew.** ✅ 23 Dec 2026. Refs: §62.4, §75, docs/style.md
- The buildings of the mines, sawmill, workshop and factory, with their fixed machinery visible. (What moves: V9d.)
- *Done when:* as V9a, for every industry.

**V9d Machinery and what stands beside the track.** ✅ 23 Dec 2026. Refs: §62.4, §76, §77, docs/style.md
- All that moves at the works, still enlarged 1x pixels beside the new buildings at 2x and 4x: the wood crane and its rails, the saw, its log carriage and the pit saw with its men (`models/wood/`), the winding wheels, cage, tubs, gallery, chute carriage, spout, feeder, coal and ore pit, conveyors, stockpiles, skip, flame and tapping (`models/bulk/`). As parts from the worker, like the stations' (`render/stationparts.js`).
- Carried over from V8b: the flaps of the coal pit and chute (`bulk.doors`) are coarse beside the new hoppers; their colour goes with `oxide`.
- Carried over from V9b: water towers and coal stages (`models/lineside/`).
- *Done when:* as V9a, for every machine; they still move without jumps.

**V10 Farms at work.** ✅ Done 23 Dec 2026 (PLAN §79). Refs: §62.5; with L1b in mind
- Tractors and combines that work the land in rows: plough, sow, mow, harvest and bring in, with tracks left behind, straw, dust and steam; the field changes where they have been. They live in the farmyard and go home at night.
- Decoration only (no money, no goods), without changing the simulation's results; work follows the time of year.
- *Done when:* a field worked from start to end (picture series); it is smooth with 50 farms in view.

**V11 Improved lighting (experimental).** ✅ Done 23 Dec 2026 (PLAN §80). Refs: §62.6, §58
- Research first, with sources noted: how lighting is improved in pixel and isometric games. To weigh: light from the depth and normals we already have, longer shadows that move with the sun, soft contact shadows, light from lamps, fireboxes and windows falling on walls and ground, reflections in water, haze and sunbeams, glow, colour grading. WebGL or not is part of it.
- Build the best ones behind a switch in Settings, "Improved lighting (experimental)", off by default; without it the picture stays exactly as it is, and without WebGL it falls back.
- Carried over from V6b: at 4x at night four engines with tenders take 17 ms a frame on the test machine, just over 60 a second; the light is part of that.
- *Done when:* the same six views with and without, morning, noon, evening and night; frame time on and off measured; pixels stay crisp.

**V12a Nicer trees, and more kinds.** ✅ Done 23 Dec 2026 (PLAN §81; the player's wish). Refs: §68, §75 (sprites over bare chunks), docs/style.md
- Now there are four: one round broadleaf in green or yellow, one pine, one bush (`models/scenery/trees.js`), one pixel a unit, so they look coarse beside houses, trains and farms at 2x and 4x.
- Research first, with sources noted: how the kinds differ in outline, bark and leaf (photos), and how good pixel art draws foliage (clumps of leaf with light tops and dark gaps, not balls).
- Kinds, each known by its outline alone: oak, beech, birch, poplar, willow at the water, horse chestnut in blossom, apple trees at farms, Scots pine, spruce, larch; dead and fallen trunks, stumps where trees were felled, saplings; hedges, gorse, bramble, ferns, reeds. Each in several shapes and three ages, so that no two neighbours are the same.
- Where they grow follows the land: birch and pine high and on sand, willow and poplar along water, oak and beech in the woods, lone old oaks in meadows, rows and orchards at farms and villages; young trees and bushes along a wood's edge. The seed decides; old saves keep each tree where it stands (the number of trees feeds the sawmill, §41, so that must not change).
- Finer at 2x and 4x like the houses, made on the device; crowns stir a little in the wind if the frame time allows. Leave the leaf colours in ramps that L1b (seasons) can swap: blossom, summer green, autumn, bare, snow.
- At least three rounds of looking for each kind, at every zoom, by day and night, alone and as a wood.
- *Done when:* a sheet of all kinds and before and after pictures of a wood, a village, a river bank and a farm; test that maps and old saves keep their number of trees; the benchmark doesn't drop by more than 10 %; memory and download measured.

**V12b No jump in size when zooming.** ✅ Done 24 Dec 2026 (PLAN §87). (added 23 Dec 2026, the player's report) Refs: §82.2, §59, §69, §75
- The fault: zooming, a train does not go over smoothly from the coarse model to the detailed one; it suddenly grows a lot. The same for tractors, stations and houses.
- First measure it: every engine, wagon, farm machine, station part, building and tree at ¼, ½, 1x, 2x and 4x and at steps in between; its outline in world units (length, height, place of its foot) at each. List every one that differs by more than 1 unit, and what is shown while the finer sprite is still being made.
- Then one source for every size (the player's idea): the detailed model is the only recipe, and the smaller sizes are made from it as levels of detail (4, 2, 1, ½ and ¼ pixels a unit), with small parts left out where they would be noise. The separate 1x models (such as `express.js` beside `dr01.js`) go. For trains, tractors, stations and houses alike.
- The change itself must not show: the next size is made ready before it is needed (the sizes either side of the one on the screen), and during a pinch the picture grows evenly.
- *Done when:* a test that every model has the same outline at all sizes to within 1 unit; a picture series of a slow zoom over an engine, a tractor, a station and a house without a jump, with mouse wheel and with a pinch; download, memory and the benchmark measured (at most 10 % slower).

**V12c The land looks better.** ✅ done 24 Dec 2026 (first half of V12). Refs: §61.6, §88
- Land, water, rocks, land shadows and the ground of yards, finer at 2x and 4x; the direction chosen from samples.
- *Done when:* before and after pictures of the same six views; the direction chosen as in PLAN §62.7; the benchmark doesn't drop by more than 10 %.

**V12d What lives beside the track.** ✅ done 24 Dec 2026 (second part of V12). Refs: §61.6, §89
- People on platforms, sheep, rabbits, ducks and signals in detail at 2x and 4x; rabbits off the fields; a smaller "+£"; steam beside the new land; the pictures of the install dialog.
- *Done when:* before and after pictures of the same six views; the benchmark doesn't drop by more than 10 %.

**V12e Banks, walls and bridges.** ✅ done 24 Dec 2026 (last part of V12). Refs: §61.6, §88, §90
- Carried over from V12c: at 4x the sides of embankments beside the track (coarse brown and green squares), stone walls and bridges are still one pixel a unit beside the new land (`render/track.js`, `walls.js`, `bridges.js`, `finetrack.js`); buffer stops too. At 2x the track itself as well, if it can be had cheaply. A chunk takes about 15 % longer in the workers at 1x than before V12c, 9 % at 1/2: win some back if it is easy.
- Seen in V12d: a hill's shadow on a field is a chequered pattern at 4x (`render/farms/patch.js`).
- *Done when:* before and after pictures of the same views; the benchmark doesn't drop by more than 10 %; end of phase V: benchmark compared with the last one.

**V13 Out of a jam by hand.** ✅ done 24 Dec 2026 (PLAN §92). Refs: §67 (driving), §27 (signals, claims), §31 (stuck trains) · the player's wish of 24 Dec 2026
- **Reverse:** a button in the cab that is easy to find, with its name on it. A small round key (R) does it today, without a name, and only when the train stands still with its doors shut. Pressed on the move it should brake, stop and then change direction by itself; standing in a jam, before a red signal or behind another train it must always work. Show which way the train goes now.
- **Pass a signal at danger:** driving by hand, the player may override a red signal, to solve jams. A button that appears when a signal holds the train ("Pass this signal"), for that one signal, once; then on sight, slowly (say 15 km/h) until the next signal that shows clear.
- What still holds: no driving into another train (the train ahead stops it, close up), no switch thrown under a train, no end of the track. Backwards past a signal seen from behind works too.
- The other trains must notice: track occupied by the train that passed the signal is claimed or counted as taken (`claims.js`, blocks in `signals.js`), so no automatic train runs into it; and handed back, it finds its way again.
- From a stuck train's alert and panel: "Drive it out", straight into the cab.
- Tests: jams of two and three trains (`tests/sim/layouts.js`) solved by reversing and by passing a signal, never touching; random runs with a player who overrides at random; save and load halfway (a version bump if the train keeps the permission). A scene with the mouse and one with touch.
- *Done when:* the known jam layouts can be cleared by hand on a phone, and no train ever touches another.

## Phase R: Building rails without a fight (3 steps, added 23 Dec 2026, the player's report; before V12b)
What the player ran into (PLAN §82.1, with the causes found so far): "That turn isn't possible from here: lay a straight first" comes up very often; turns go to one side only; a straight part is forced before anything else can be built; rails won't go up or down, above all in turns; many problems near water, and no bridges there; stations can't be put on the rails.

**R1 Tests that build like a player, and every fault found. ✅ DONE 23 Dec 2026** (PLAN §82.1) Refs: §82, §4.2, §4.3, §15
- A test player (`tests/sim/`) that builds with every tool (Pieces, Draw, Route, Junctions, Station, Depot), only through what the buttons do, on flat land, hills, slopes, river banks, lakes, coast, woods, beside villages and industries, and joined to track already there.
- Every case, not samples, where that is possible: all 8 headings × both kinds of point × every piece × every slope, on level land and on a slope up, down and across; every piece after every other piece; every bridge type over water of every width, straight on and slanting, from banks of equal and of unequal height; stations of every class on every stretch of straight track that was built this way, level and not. Beyond that, thousands of random lines from seeds, and strokes drawn as a finger does (crooked, with corners).
- Each result counts as: built; refused, and rightly; or refused wrongly (a sensible railway builder would expect it to work). For each refusal: is the message the true reason, and does it say what to do?
- The output is a table of faults with how often each comes up, in PLAN §82.1, and one failing case for each as a small test. They are marked as known faults that must fail (so the check stays green and shows when one is solved), and R2 and R3 turn them into ordinary tests. No fault may be left out or its case made easier.
- *Done when:* the table is there, the cases are in the tests, and R2 and R3 are filled in from it.

**R2 Turns and slopes. ✅ DONE 23 Dec 2026** (PLAN §83) Refs: §82.1, §4.2
- From every open end both turns can be made, always: where the grid needs a straight of one tile first, the tool lays it by itself (shown in the plan, one tap to undo). No button is grey for that reason, and "lay a straight first" goes.
- Rails go up and down in turns and on diagonals too, not only on straights along the grid; switches and crossings may lie on a slope too (decided in the loop, PLAN §28), and the tool evens out the height before one by itself. Trains, wear, prices, drawing at every zoom and old saves must agree with it.
- Up, down and level are easy to find and to see while building (mouse and touch), and "automatic" follows the land.
- A message gives the true reason: now every fault in laying a piece is shown as "That turn isn't possible".
- From R1 (the table in PLAN §82.1; the faults of this step: turn-side, slope-turn, slope-diagonal, slope-joint, height-near, half-way, line-land, line-join, untrue):
  - A slope chosen for a turn may never be dropped without a word; the same for a branch: level through the switch, then the slope.
  - Track a quarter level or so off evens out in the last pieces before it meets other track. A branch, crossing or junction layout on a sloping line: level it there, or say what to do.
  - Half-way over a slanting crossing the plan must not be red. Walking over track that is there works whatever slope is chosen.
  - A button that is off says nothing on a phone: a tap on it must give the reason.
  - Slopes on slanting spans (span-slope) go with slopes on diagonals; if that comes along here, take it from R3.
- *Done when:* the known faults of R2 in `tests/sim/rails1.test.js` are ordinary tests and gone from `node tools/rails.js` (then `--record`); R1's cases for turns and slopes pass; trains run over sloping curves without a jump; pictures of a line that winds up a hill, at 1x, 2x and 4x; tried with touch.

**R3a ✅ Water, bridges and banks.** Refs: §82.1, §84
- Building on towards water makes a bridge by itself, with price and type shown; low banks, wide water (piers), slanting, on a slope.
- Retaining walls where earthworks would reach into water, buildings or other track.
- Draw and Route keep over water what can be built, and take a village house down for a price; true sentences for water. From R1 and R2: water-ahead, bank-low, bank-high, bank-earth, water-wide, line-water, line-house, line-red, slope-joint are gone from the survey.

**R3b ✅ Stations and yards.** Refs: §82.1, §84, §15, §38
- A station can be put wherever a player would expect it: on track with a small slope or a height that differs a little the land and track are levelled for it, for a price; too short a straight is lengthened if there is room; and tiles where it can go light up, as the depot's circles do.
- Track along a yard comes to the yard's height by itself.
- Carried over from R3a: the faults station-slope (2,232), yard-height (83) and station-short (8) in `node tools/rails.js stations yards`; the sentence for a station on slanting straights ("no curves") is untrue: give the reason and what to do. This ends phase R: run the benchmark and compare.
- *Done when:* the known faults left in `tests/sim/rails1.test.js` are ordinary tests; all known faults are gone from the list, the random lines are refused only rightly; a player's run in a scene with touch: a line from a village over a river and up a hill to a station; pictures.

**R4 ✅ Rails seen through trees and buildings.** (added 23 Dec 2026, the player's wish) Refs: §82.3, §53, §81
- While a rail building tool is in hand, track behind trees and buildings shows through them as lines. Only the hidden parts; at every zoom from ¼ to 4x, by day and night, with improved lighting on and off; on bridges and slopes too.
- A switch in Settings, on from the start, kept like the other settings; off gives the picture of today.
- *Done when:* a test that the lines are there only with a rail tool in hand and the switch on, and only where track is hidden; a scene with track through a wood and behind houses, by touch, with the switch on and off; pictures at 1x, 2x and 4x, day and night; frame time measured before and after, at most 5 % slower with a tool in hand and nothing without one.

## Phase L: Living world (5 steps)

**L1a Day and night. DONE 22 Dec 2026** (PLAN §58). Refs: §1 (seasons)
- Light palettes through the day; lit windows, lamps, signal lamps (from E2) and furnace glow; bridge shadows on land and water (from C3b).

**L1b The year's colours.** ✅ Done 24 Dec 2026 (PLAN §91). Refs: §1 (seasons), §58
- Grass, embankments, fields, trees, bare twigs, blossom, fruit, fallen leaves, grass over moved earth, the calendar. The snow half went to L1c.
- *Done when:* one view at 4 times of day × 4 seasons (picture sheet); the benchmark doesn't drop by more than 10 %.

**L1c Snow and ice.** ✓ Done 24 Dec 2026 (handover above; PLAN §93). Refs: §1 (seasons), §58, §91
- Snow on the land in the winter months: `GROUND.snow` has a ramp and a texture already, so choose it per pixel by cover, height and slope in `render/terrain.js`; it comes and goes in a few steps (each draws the chunks anew: `SHAPES` in `render/season.js`).
- Carried over (V10): snow on the worked fields included (`render/farms/patch.js`), or they stay dark squares.
- Snow on trees (a white cap on clumps and twigs: `models/scenery/year.js`), roofs and gardens (gardens stay in summer colours now), and if it is cheap on walls, decks and copings (`render/surfaces.js`, carried over from V12e).
- Lake ice (still water in `render/water.js`; rivers stay open).
- The map view follows the season (`COL`, `FOREST` in `render/mapview.js`; it stays in summer colours now).
- Carried over (V11): look at snow with "Improved lighting" on, and at night: snow must not glow (`tests/sim/light.test.js`).
- *Done when:* the sheet of L1b with a snowy winter, 1x to 4x; no hitch when snow falls or melts; the benchmark doesn't drop by more than 10 %.

**L2a Weather.** ✅ Done 24 Dec 2026 (PLAN §94). Refs: §1 (seasons), §93
- Rain, falling snow, fog, cloud shadows, dull light, wind in smoke and crowns (carried over from V12a), steam at the whistle (carried over from D2).
- *Done when:* a picture of each weather.

**L2b Wildlife and village life.** ✅ done 24 Dec 2026 (PLAN §95). Refs: §9.5, §89, §94
- Ducks walk on the ice; animals at 1/2 and 1/4; cows, deer, hens, birds, people in the lanes, chimney smoke.

**L2c Sound.** ✅ done 24 Dec 2026 (PLAN §96). Refs: §9.5, §94, §95
- The land, weather, animals, villages, works and yards are heard; piano music; a volume per kind; at most 6 loops, 8 single sounds and 24 strings beside the trains; silence in a hidden tab.

## Phase M: Finishing (3 steps)

**M1 Usability.** ✅ done 24 Dec 2026 (PLAN §97). Refs: §9.3, §9.5
- Lists with go-to, message log, bookmarks, map search, keyboard shortcuts, touch polish, all text in one place, colour-blind check.
- *Done when:* you play a 30-minute session without needing to ask how something works (yours to say; the questions for you and your phone are in M2).

**M2a Speed and small leftovers.** ✅ done 24 Dec 2026 (PLAN §98). Refs: §6, §90
- Slowest pictures at 1/2 and 1/4, land made faster, buildings made ahead, live gear at 4x, a farm's tracks in shadow, scene `machines` in two.
- *Done when:* the same pictures in less time, measured.

**M2b Big-map and quality pass.** ✅ done 24 Dec 2026 (PLAN §99). Refs: §6, §9.3–9.5, §98
- Carried over (locos and sound), only if it bothers: chuffs keep time with the drawn wheels, which are big for the model's size (about 4 beats a second at 100 km/h); change the wheel size in `data/stock.json` only together with the models.
- Carried over from V12d: in one full check of two the scenes `signals` and `guide` each lost a tap on "Build" or "Milestones" while three browsers ran side by side; alone and in threes they pass. For `guide` it was the scene (L2c): it read the card once, 0.3 s after a press, before a busy machine had drawn it anew; it now waits up to 5 s for the same words. If `signals` does it again, look for the same.
- Carried over (C3b): a tunnel portal at the foot of a sheer cliff can show its dark mouth above thin land, and has no wing walls; add wing walls and a retaining face where the land beside the portal is far above or below the track.
- The benchmark on 2048² with a large network; atlas and memory audit; save migration tests over every version; 50-seed run; a long auto-player run (several game years) with nothing stuck.
- Carried over: a few dug lake basins stay dry inside a low ring (B1).
- *Done when:* all checks green; a list of remaining issues, each fixed or planned.

## Phase N: Wishes after the last step (4 steps)
Asked by the player on 24 Dec 2026. Findings, measurements and defaults: PLAN §100. N1 first, by the player's wish; the others in this order unless told otherwise.

**N1 Engine in front.** ✅ Done 24 Dec 2026 (PLAN §101). Refs: §100.1, §66, §26.5, §57, §27, §31
- Trains try to run with the engine in front. The search for a way (`sim/rail/wayfind.js`) knows which way the train faces (`tr.flip`): running tender first costs extra, so a train that faces the wrong way puts itself right, and a loop is taken for that where one is in reach. It looks past the next stop: how it leaves there counts too.
- A loop is one switch: the train sets that switch itself for the way in and for the way out, whatever the player set it to, with a route and without one; loops the player built from single pieces or with Draw count as much as those of the Junctions tool, with or without signals, also beside the line.
- Trains without a route go into a loop by themselves when it helps; today they follow the switch, and pass a loop beside the line.
- Loops too short for the train: say so where the player sees it (train panel, and the Junctions tool against the trains there are) instead of silently turning on the spot.
- Engines without a tender may run either way in reality; default: they too prefer chimney first, at a lower cost.
- The guided start: after the first train runs, a step "Build a loop at the end of the line", at both ends one after the other, with the ring on the line's end, the Junctions tool lit and the reason in one sentence. Its proposal keeps room for a small loop behind each station. It can be skipped. Old saves with the guide on go on where they were.
- "How to play" gets a line on loops. A mark in the train panel while a train runs tender first, with why (no loop, loop too short, on its way to one).
- First of all: find why the player's own loop isn't used. Build it as a player does (pieces, Draw, a station before, on or behind the loop, a depot on the line, long trains, signals) and list which cases fail.
- *Done when:* with loops at both ends a train that starts backwards is right after one round and stays so (today it never is); with a loop at one end it is no worse than half (that can't be better, §100.1); hand-built loops work in every case of the list; no new jams in `long1`, `long2`, `turnloop`, `jams`; income in normal and long games stays balanced; the guide leads a new player to a working loop by mouse and by touch; pictures.

**N2 The Route tool connects, and depots are easy to tap.** ✅ Done 24 Dec 2026 (PLAN §102). Refs: §100.2, §100.3, §82, §84, §85
- Route: an end tapped near track joins it, not only one exactly on a track tile; the same for the start. Which track it will join lights up before the tap (mouse) or at the tap (touch), an open end first. If it can't join, it says why and shows what it can do instead; it never quietly stops beside the rails.
- When the tapped place can't be joined, it tries the neighbouring tiles of the same track, the other side and the other end before giving up.
- The status line says "joins the line" or "ends on open ground".
- Depot: a tap area that covers the whole building as drawn, and at least 44 px on a phone at every zoom; the same rule for stations, trains, signals and works, with the nearest one winning, so a bigger depot doesn't steal taps meant for a train or a switch.
- Carried over from N1: a route whose goal is its own line (a loop with the Route tool): try it, and say why if it can't be.
- New cases for the rail survey: ends 1 to 3 tiles beside track, on hills, in stations, beside curves.
- *Done when:* in those cases the share that really joins is counted before and after, and what does not join has a reason the player can read; the older counts of the survey don't get worse; a tap anywhere on a depot's picture opens it at every zoom, by touch and by mouse.

**N3 A mix of your own.** ✅ Done 24 Dec 2026 (PLAN §103). Refs: §100.4, §96
- Rivers: the made river sound goes; soft pink noise instead, quiet, slowly rising and falling, to the side where the river is.
- Talking (villages, platforms) is only heard close by: silent at 1/2 and further out, faint at 1x, full at 2x and 4x.
- Settings, Sound: a slider for every source, in groups that fold: trains (engine, whistle, wheels, brakes), water (rivers, lakes), weather (rain, wind, thunder), birds, farm animals, people (talking, bells), works (saws, furnace, cranes), signals; above them the volumes there are now. Tapping a source's name plays a sample. "As it was" sets all back.
- They are settings of the device, not of the save; older settings keep their values.
- *Done when:* tests (each sound belongs to exactly one slider; at 0 it is never played; talking by zoom); a scene of the panel on a phone and a desk; a recording's spectrum shows the river falls 3 dB an octave.

**N4 Music player.** ✅ Done 24 Dec 2026 (PLAN §104). Refs: §100.5, §96, §65
- The composed piano music goes (`core/tune.js` and its piano sounds, tests with it).
- 10 to 14 pieces of calm fantasy music that may be used and passed on for free. Research first: only pieces whose licence is stated at the source itself (CC0 first, then CC BY); title, maker, source, licence and date of looking go in `sounds/music/README.md` and in the credits in the game.
- Size: at most 40 MB in the repo, about 3 MB a piece; not in the first download, and not stored by the service worker until played (a switch "Keep the music for playing offline").
- Player in the game's own style: play, pause, next, back, the piece's name and maker, a bar to move in it, volume, shuffle, repeat. The list with a tick for each piece (off = never played), its order can be changed; all remembered on the device. A small button in the top bar menu, and the keys of a headset (Media Session).
- Fades between pieces, softer while the game is paused; starts only after the first tap, as browsers ask. Adding the player's own files from the device: if it fits, else planned.
- *Done when:* tests (list, order, ticks, all off = silence, licences complete for every file); a scene on a phone and a desk; the first download has not grown; the game plays on when a piece is missing or there is no network.

## Phase O: Signals one can read (2 steps, added 25 Dec 2026, the player's wish)

**O1 Lamps and arrows.** ✅ Done 25 Dec 2026 (PLAN §105). Refs: §27, §105. A lamp on every signal, clearly red, yellow (free, waits for a train) or green at every zoom and at night; an arrow at each signal while the Signals tool is on; the panel says why it is yellow.

**O2 The second train's lesson.** ✅ Done 25 Dec 2026 (PLAN §105). Refs: §57, §105. With the second train on a single line: a passing loop, a signal on each of its tracks, watching the lamps; by mouse and by touch, can be skipped.

## Phase P: What the player saw on the phone (5 steps, added 25 Dec 2026, the player's report)

**P1 A train takes the free track.** Refs: §27, §31, §101, §105, §106 · done 25 Dec 2026. A train came from below to a passing place. On the left track another train stood at red, facing it; the right track was free and its signal green. The switch stayed on the left track and the train turned back.
- Find out why first: rebuild it in a test (trains with and without a route, block, path and no signals, the signals just past the switch as in the picture, straight and diagonal, single-ended and with turning loops), and note what the train chose and when.
- A train that comes to a switch takes the free way if that leads on to where it goes, and does not turn back while there is one.
- Done when: that test and random layouts pass (nothing touches, no more stuck trains than before), a scene shows it with a picture, old saves load, trains without such a choice run as before.

**P2 Shadows to the edge in improved lighting.** Refs: §80, §107 · done 25 Dec 2026. Shadows fade away towards the edges of the picture. Rebuild it on a phone's size and a desktop's, at each zoom and at low sun. Done when: a shadow is as dark at the edge as in the middle, also while the view moves; measured in a scene; no slower on a phone.

**P3 The lower detail later, and softly.** Refs: §87, §59, §69, §108 · done 25 Dec 2026. Models change to the lower detail too soon while zooming out, and one sees it. Change at a further distance, and fade from the one to the other. Trains, buildings, trees, stations, machines and signals alike. Done when: strips of pictures through the zoom show no jump in size, colour or sharpness; frame time and memory measured before and after, still smooth on a phone.

**P4 No black squares when zooming out fast.** Refs: §9.2, §87, §109 · done 25 Dec 2026. Chunks that aren't ready show as black squares for a moment. Something fitting must stand there until they are: a coarser or finer image that is there already, or the map's colours. Done when: a scene zooms out as fast as fingers can, by touch and by wheel, on a cold cache, and no frame has a black or empty square.

**P5 No stripes in the rain.** Refs: §94, §110 · done 25 Dec 2026. In rain there are horizontal stripes at certain zooms. Find them by measuring rows at every zoom between the steps, with and without improved lighting, on phone pixel ratios. Done when: no row stands out at any zoom, in rain, snow or a dull sky, in a scene that measures it.

## Phase Q: Clearer map, bar and trains (6 steps, added 26 Dec 2026, the player's wishes)

**Q1 The engine in front, when it can.** Refs: §111.1, §100.1, §101, §106, §27, §31, §112 · done 26 Dec 2026. When a train can drive with its engine in front, it does; when there is a loop it can turn on, it uses it. When it can't, the player gets a hint that trains running backwards are slower, and no more than that.
- Find out first where trains still run backwards although they need not: with and without a route; loops at one end, both ends, beside the line, halfway; triangles (wyes) and rings; loops behind a switch set the other way, behind signals, taken by another train; loops built after the train was bought; out of a depot; after Reverse, Go to depot and driving by hand. A table of these cases, before and after, as in §101.
- Mend each case. A detour for it stays in proportion: never past a stop, never round for ever, no new jams.
- The hint: once for a train that has run backwards for a while and has no way to turn, as a message that opens the train; in the train panel "Engine at the back" with how much slower it runs. It doesn't say how to solve it: the texts that tell the player to build loops go (`backTip`).
- Done when: every case with a usable loop, triangle or ring ends with the engine in front within a round and stays so; random networks have no more stuck trains than before; the hint comes once, and never when the train will turn by itself; scenes on a phone and a desktop; old saves load.

**Q2 The railway on the map.** Refs: §111.2, §9.2, §53, §86, §109, §113 · done 26 Dec 2026. The map view shows the player's track as lines, with stations and depots.
- All track, bridges and tunnels too (tunnels dashed), readable on land, water, woods and snow, at every map size, by day and night; trains stay visible on it.
- A tap on a station opens it. The legend names the lines. It also shows while the view glides between map and world, without a jump.
- Done when: a large network (5,000 tiles) costs under 1 ms a picture and is up to date right after building and demolishing; scenes on a phone and a desktop.

**Q3 Names for the works, and names on the map.** Refs: §111.3, §19, §59, §97, §114 · done 26 Dec 2026. Every coal mine, iron mine, sawmill, wood workshop and factory gets its own name after where it lies, and the map shows the names, those of villages too.
- After the nearest village, the land (hill, river, lake, wood, coast) or the side it lies on: "Dunmere Colliery", "Mill Beck Sawmill". Unique on a map, the same for a seed, also in old saves; stations already named keep their name.
- On the map: names beside the marks, never over each other; when there is no room, villages and works with a station go first and the rest appears on zooming in. Also used in panels, Find, news, routes and messages.
- Done when: names are unique on 100 worlds; no two overlap on a phone and a desktop at each map size; old saves load; scenes.

**Q4 A tapped signal can be turned; the i button.** Refs: §111.4, §27.4, §105, §51, §115 · done 26 Dec 2026. A tap on a signal shows "Switch signal direction"; beside it an i button that explains it.
- The button turns the signal to the other side of its joint, at no cost, also when trains are near: never a crash; when it can't, it says why. A signal pair (both ways) says so instead.
- The i button is one part for the whole interface (`ui/parts.js`): opens and closes a short text in place, by tap, mouse and keys, 44 px to touch. Here it tells what the direction means and what this kind of signal does.
- Done when: tests (turned, refused, trains near), the lesson about signals still runs, scenes on a phone and a desktop.

**Q5 The i button in the store.** Refs: §111.5, §51, §54, §55, §71, §116 · done 26 Dec 2026. Every engine and wagon in the store has an i button that says what it does.
- In plain words: what it is for, what it carries and for which works, what it is good and bad at, its limits (length, hills, coal, speed backwards), for the wagons also where they are loaded and unloaded. Figures from the data, not typed in the text. The real engines get a line of history.
- Done when: a test finds a text for everything in `data/stock.json`; it fits without scrolling sideways at 360 px; scenes.

**Q6 The top bar: goods instead of the date.** Refs: §111.6, §64, §26, §40, §117 · done 26 Dec 2026. The date and time leave the bar; wood, iron and coal stand in it, small, and the bar gets no higher.
- Fits in one row from 360 px on, with cash, menu and speed. A good turns red when there is hardly any left.
- A tap opens a panel for that good: how much there is, a graph over the months of what is in store, came in and went out, the price, a way to the market, and an i button that says what it is, what it is for and how to get it.
- The months are kept in the save (SAVE_VERSION up, with a migration; `node tools/oldsave.js` first).
- The news, which opened from the date, gets a place elsewhere; so does the date, for who looks for it.
- Done when: the bar is one row and as high as before at 360, 412, 844 and 1280 px; tests of the months and of old saves; the guided start and How to play fit; scenes. Then the benchmark, compared with the last one.

T0 The safety brake, only when there is a train (27 Dec 2026, PLAN §121): done.

T1 Signals in tight places (27 Dec 2026, PLAN §120): done.

## Phase S: One thing after another (8 steps, added 26 Dec 2026, the player's wish)

**S1 A tap on track shows its wear.** Refs: §118.6, §26.6, §102, §115 · done 27 Dec 2026. The panel Track, with the stretch coloured in the world.
- Last in line for a tap: signals, switches, trains, stations, villages and all else go first, and a tap on open land near track still means the land.
- Wear of the piece and the worst of its stretch, the speed allowed now, when trains get slower, iron to mend it; the button to mend it for who has a repair train (until S3: one with a works wagon); an i button.
- Done when: tests (which piece a tap means on two layers, at switches, at each zoom; numbers agree with `wear.limit`; the mend button picks the stretch); the scenes for taps still pass; scene on a phone and a desktop, by day and night, with new and worn track; a picture drawn with the panel open costs under 1 ms more.

**S2 The repair engine: how it looks.** Refs: §118.5, §68, §69, §71, §73, §87, docs/style.md · done 27 Dec 2026. A crane tank engine after a real one, at every zoom and in the store.
- Photographs and measures of real ones first; one recipe for every size, as the other engines; wheels and rods move; the crane turns all the way round, its hook goes up and down, it reaches one tile past either end (§118.9, for S3b); room for rails on it.
- Done when: pictures at all zooms and headings beside the tank engine, by day and night; `tools/sizes.js` agrees; the atlas grows by no more than one engine does. It isn't for sale yet.

**S3 The repair engine at work.** Refs: §118.5, §118.9 (where it works), §26.6, §48, §51, §54, §27, §31. · done 27 Dec 2026. Its own locomotive instead of a works wagon.
- In the store, without wagons; only repairs; home when done; it mends the piece ahead of it, then rolls on; the i button's text, How to play, messages and the track office speak of the repair engine.
- The works wagon can't be bought any more; trains that have one keep working, Clone leaves it out. The automatic player buys a repair engine.
- Carried over from S1: `T.track.how` and `T.repair` (`first`, `worn`) name an engine with a works wagon; they must name the repair engine. The Track panel's button follows `canRepair`.
- Carried over from S2: in `data/stock.json` its part is `loco.crane`, len 1.7, wheel 2.35, chimney 9.8; take the stand-in out of the scene craneengine then.
- Done when: tests (mends, waits for iron, gets out of the way, worn track under it at the start, the end of a line, running backwards, at switches and signals, old saves with works wagons); random networks have no more stuck trains than before; money after six years within 10 % of before, or prices set right; scenes.

**S3b Mending, to be seen.** ✔ Refs: §118.9, §118.5, §69, §89, §96, §103. The crane lifts the old rail out and lays a new one, the crew hammers it down, the engine rolls on.
- Carried over from S3: `repair.spot(tr)` gives the place, `tr.mending` the moment. Twice the time a piece closes a line twice as long: measure money and fares with two trains on a line (`play(seed, 6, { grow: true })`), and make the lift shorter if they fall more than 10 %.
- Carried over from S2: the crane's shadow on the ground (its body has one, the crane doesn't); `hookAt(pose)` in `models/locos/cranetank.js` says where the hook is, `cranes.pose` in `render/jib.js` is what to replace.
- First a strip of pictures of one lift at 4x, to look at before the rest is made; then the crew, dust and sparks, sound.
- Done 27 Dec 2026: all points below met, §118.9 "As built".
- Done when: the pose comes from the simulation alone (same step, same picture; stops with the pause; nothing in the save); the hook, the rail and the hands meet within a pixel or two at every heading and on slopes; no jump when the track turns new; scene: a strip of one lift, straight, in a bend and on a slope, by day and night, 1x to 4x, waiting for iron; frame time with three repair engines at work as before.

**S4 One thing after another, and the supplies. ✔ (27 Dec 2026)** ⚠ Refs: §118.2, §118.3, §118.4, §56, §23, §25, §26, §45, §57, §60. Stages in the simulation, what is hidden until then, the larger start.
- `sim/stages.js` (`world.stages`), its rules in `data/stages.json`; `unlockOf` and the locked texts go; iron and coal apart (one kind of station, two openings; the tool is called Iron until coal is there); a factory works with ore alone.
- Bar, store, wagons, plans and upgrades show only what is open; Milestones shows the next stage; "Everything open" in New game; the starting supplies can't be sold.
- `node tools/oldsave.js`, then SAVE_VERSION up with a migration: nothing an old game could use is lost.
- Done when: tests of each opening, both ways in, maps without some works, old saves of every version; with `tools/pace.js` on six worlds: signals before the second train, wood after 5 to 25 minutes, at least 5 minutes between two stages, iron left when iron opens between 150 and 400 t, nothing at 0 before its stage; the build bar on a phone at each stage.

**S5 Each new thing introduced. ✔ (27 Dec 2026)** Refs: §118.1, §118.3, §118.4, §57, §105, §97. A stage opens with something to do, not to read.
- When a stage opens: one message; its button shines until it is used; "Show me" goes to the nearest works that suit; a card with two or three short steps, like the second train's lesson, that follows what the player does and can be put away. Never while another card is there. How to play keeps what was told.
- "Your iron is running low", once for each good (§118.4).
- Carried over from S4: a stage opens with one message now (`T.growth.opened`, news kind 'stage'), and low supplies are told once (`stores.warned`, main.js); S5 must keep these from meeting each other and its cards. `world.stages.last` says when the last one opened.
- Done when: no two cards or messages of this kind at once in a whole game; each card ends in whatever order things are done; no text over two short lines, none tells how to solve a puzzle; scenes of each stage on a phone and a desktop.

**S6 Upgrades that go with it. ✔ (27 Dec 2026)** Refs: §118.7, §56, §26.6, §36, §47. The five of §118.7, each with something to see.
- Carried over from S3b: the second repair crew is drawn too: `mendOf` (render/mending.js) makes the men in a loop over two, `post(s, m)` says where each stands; blows and sparks follow `HITS`.
- Stronger brakes change how far trains look ahead (§27): bought while trains run, no train may pass a signal or a stop.
- Done when: tests of each (what it does, undo, saves); each pays itself back in a normal game but not at once; pictures before and after; frame time as before.

**S7 The whole game, played through. ✔ (27 Dec 2026)** Refs: §118, §99, §22.6. From the first line to coal, by the automatic player and by touch.
- Carried over from T0: three trains on one loop with a single platform at one end lock (PLAN §121.3); does the lesson or `lockrisk.js` say so in time?
- Carried over from T1: on a phone on its side the build bar leaves 85 px of the map (§120.7); make it lower there for every tool.
- Carried over from S1: on a phone a panel lies over the upper half of the map, and what was tapped there is hidden under it (track, trains, stations alike); let the map move just enough, or the panel stand lower.
- Carried over from S3b: with two trains on a line world d1 earns 11 to 12 % less in six years than before S3 (the time a piece takes: `steps` in data/track.json, the engine's price and cost: data/stock.json).
- Carried over from S6: the two upgrades of iron can both be bought at once (£5,500 when a company has some £60,000); dearer ones would never pay themselves back (PLAN §118.7 "As built"). See whether money or the upgrades should change.
- Six worlds, normal and long, easy and hard: when each stage opens, what is in store, money each half hour; set the numbers right and write them in §118. One scene plays the first half hour by touch.
- Carried over from S4: in world g7 649 t of iron is left when iron opens (aim 150 to 400): the automatic player builds no third line there (PLAN §118.4 "As built"). Look whether a player could, and settle the supplies with the rest of the numbers.
- Done when: no stage out of the bounds of S4; money after six years no more than 15 % from before phase S, or a reason in the plan; no stuck trains; old saves of every version play on. Then the benchmark, compared in turns with the game from before phase S (commit `e198cb6`).

## Phase W: Trains stored in the depot, three wagons, coal as a resource, engines in front, told what is wrong, one signal for both directions (7 steps, added 27 Dec 2026, the player's wish)

**W0 Three wagons.** Refs: §123, §55, §74, §116, §118.4, §22.6. Only Coach, Timber wagon (the long one) and Hopper wagon (the big one) stay. First of the three steps, so that the others needn't care for the others.
- Write the failing test first: a save with all six wagons that go, on a running train, on one in a depot, on one loading and on one with people on board.
- Done when: nothing in the game or its texts names the others; old saves of every version load, no train longer than it was unless it fits, nothing touches; money, iron and loads are right, one message says so; Clone, Change wagons and undo work on such a train; the numbers of §123 "What to measure" are in the plan; tests and scenes that used the other wagons use these and keep what they check; the atlas is baked again; pictures of the store on a phone and a desktop, and of the crane, chute and pit with the long wagons.

**W0b One signal for both directions.** Refs: §128, §120, §115, §105. A pair at one joint is one post with two arms and a lamp in two halves, one signal to the finger; "Both directions" also in the panel without the tool, and as a switch for new signals.
- Done when: tests of the tap (alone, in rows, in pairs, 3 zooms, 4 directions), both kinds, prices, Undo, delete, one direction again and which; trains run the same with the same signals (hash of a game with pairs unchanged after 6,000 steps); no save changes; the player's save shows 21 posts for its 26 signals; scenes of a pair with each mix of lamps at 4x to 0.5x, day and night, on a phone and a desktop, pictures looked at beside those of before.

**W1 Into storage and out again.** Refs: §122, §48, §51, §119, §118.5. Go to depot stores a train, the Storage button lists them, Send out; without orders the repair engine stands still.
- Write the failing tests first: three trains sent to one depot are all stored and the line is free; the repair engine stands still when done.
- In this step a train may still disappear and appear at once at the door.
- Carried over from W0: a train of an older save whose only wagon doesn't fit goes into storage, instead of into any depot with room, or losing the wagon where none has (`fits` in `sim/rail/oldwagons.js`).
- Done when: tests of storing, sending out with the track taken, selling, wagons and overhaul from storage, the repair engine by hand and by the track office, choosing the depot from the list and by a tap in the world (several, one, none, one without a way, one taken away meanwhile), demolishing refused, a station taken away that a stored train calls at, undo, no costs or wear in there, company value and figures unchanged by storing; the 5 trains of a jam can be stored one by one; old saves of every version; scenes of the depot, Storage and the list of trains on a phone and a desktop.
- `long1.test.js`, `repairengine.test.js` and `repairnets.test.js` count on an engine that goes home by itself: adapt how they are set up, keep what they check.

**W2 Coal is a resource.** Refs: §125, §47, §48, §25, §26, §118.3, §118.4. Nothing is bought by itself; without coal trains stop, and the player is warned in time.
- Write the failing tests first: with no coal in store a train waits at a filling place and goes on when coal is bought; never more than 1 in 20 of the trains in the six worlds runs dry on the open line.
- Tests and scenes that lean on coal bought by itself (automatic player, whole games, market, bulk, lineside, stores) get coal by hand; keep what they check.
- Done when: tests of each warning at its time and not twice, of a train dry on the way and the crew, by hand, the repair engine, old saves of every version and the player's save; a company with nothing left gets going again (§125.4); the numbers of §125.5 are in the plan; no text says that coal is bought by itself; scenes of the warnings, the coal panel and a train waiting for coal on a phone and a desktop.

**W3 The engine in front, also among other trains.** Refs: §126, §101, §112, §31, §27. A train held up by another turns back once, not again and again, and gets its engine to the front when the line is free.
- Trains wait in, and go back to, a passing place since §127 (`sim/rail/meet.js`): measure the table of §126.1 again first, much of it may be gone.
- Write the failing test first, from the player's save with both trains running: neither turns more than twice for the same train, and with the line free again each has its engine in front within a round.
- Done when: the table of §126.1 again, with no train above 10 % that has a loop in reach; the second table kept as a test, each train alone and all together, from both of the player's saves (`fenley.stoom`, `fenley1.stoom`); each reason why a loop isn't used has a test; `front`, `facing`, `turnloop`, `jams` and `stuck` tests green; §126.3 measured and written down; tests of the repair engine and of trains sent to a depot; a scene with two trains, one held up, seen before and after.

**W4 Told what is wrong.** Refs: §124, §31, §118.3, §118.4, §119, §114. No fares, a via point where a stop was meant, trains that send each other back; works are called what the texts call them. After W1, which mends the depot that blocks its line.
- Carried over from W3: on a single line without a place to pass two trains send each other back for ever, each calling at one end only (`orders.moved` counts that as a call); say so, and name the two.
- Write the failing tests first, from the player's save (`tests/sim/players/fenley.stoom`; read it as `core/session.js` does): opened, it tells within a month why train 1 earns nothing; with the repair train sold and both trains running, it names the two that hold each other up.
- Done when: each row of the table in §124.2 has a test with and without its cause; the save told of above earns fares again by doing only what the messages offer; no false alert in six worlds (§124.3); no two messages at once; saves of every version; scenes of each message and of the question at a via point on a phone and a desktop; the guide, How to play and the scenes that show names of works follow.

**W5 In and out through the door.** Refs: §122.2, §122.5, §76, §87. The train rolls into the depot and out of it, wagon by wagon.
- Carried over from W1: a train appears at the door and goes at once now; `tr.inside` (saved), its smoke and sound until the engine is in. `put` and `leave` in `sim/rail/storage.js` are where it begins and ends.
- Done when: seen at 1x, 2x and 4x, for depots facing all eight ways, short and long trains, forwards and backwards; nothing shows behind or through the building; the track comes free as the train goes in, and no other train touches it; saved halfway it goes on; pictures looked at; frame time as before.

## Remaining, after the last step
**Only you can say** (nothing to build until you do):
- On a real phone:
  - Is the game smooth (F3 shows fps): with "Improved lighting" on at 1x, 2x and 4x (V11), with many farms (V10) or a grown village in view (L2b), in fog, rain and wind (L2a), at night (L1a), when snow comes or goes (L1c)? Does it get warm?
  - Do the sounds please, and the rivers and talking as they are now (N3)? Do the 14 pieces of music fit the game, are they loud enough beside the trains (N4)? Do a headset's keys work?
  - Are nights light enough to build in (L1a)? Do the pixel letters read well (U)? How long do Route searches take (C5)? Do you like seasons of 15 minutes, and how much of the woods is evergreen (L1b)?
  - Does a session of 30 minutes go by without having to ask how something works (M1)?
- 60 fps on your Mac at 2048² (A3).

- After phase S (PLAN §118): do you become rich too soon on normal? A company of the automatic player has £240,000 to £1,450,000 after six hours, mostly 1.3 to 2.4 times as much as before phase S, because the starting supplies are larger. Smaller supplies, or milestones that pay less, would slow it down. Since W0 its goods trains carry 80 t instead of 60 and it has some 28 to 39 % more again after six years (PLAN §123): lower pay for goods would undo that, dearer wagons would not.
- May a line be shut for up to 24 minutes at 1x while the repair engine mends all of it (§118.5)? Shorter means a shorter lift, or mending in stretches with trains let by in between.

**Known and left**, each small, with the reason in PLAN §99:
- In a world like g7 (four villages) and on hard and relaxed more than 400 t of iron is left when iron opens (§118.4).
- The two upgrades of iron can both be bought at once (§118.7).
- Chuffs keep time with the drawn wheels, which are big for the model's size (about 4 beats a second at 100 km/h). Only if it bothers: change the wheel size in `data/stock.json` together with the models.
- Scene `signals` once lost a tap in a full check with three browsers side by side. If it does it again: wait for the same words, as was done for `guide` (L2c).
- About one planned lake in twelve stays dry: too small, or against a river.
- The atlas could be 0.4 MB smaller with its depth stored in two halves; that needs a canvas near the size limit of phones.

## Later, if wanted
- Suggested by Claude, not chosen yet: engines that appear in their own year; a photo mode; turntables; a timetable; goals and contracts to choose from (scenarios); moving a save from phone to computer.
- Roads; turnable views; more cargo; scenery ships and balloons.

---

**Total:** 54 steps in 14 phases (three added on 22 Dec 2026, phase U; K2 split in two; the older count below is from the start): first planned as 45 steps in 13 phases (C2b, C3b and C6b were split off, D5 collects the build tools' rest), so about 45 sessions; 17 done. The Fast track (FT1-FT3) comes first and does lean parts of D3, D4, H1, I1-I3 and J3. The steps marked ⚠ may become two.
