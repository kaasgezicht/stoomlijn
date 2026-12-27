// Game content from data/*.json (CLAUDE.md: content is data). One import per file, with the JSON
// import attribute: it works the same in the page, in Node and in workers (workers/load.js turns
// a stamped .json into a module). Everything here is frozen: the sim reads it, never changes it.
import prices from '../data/prices.json' with { type: 'json' };
import stock from '../data/stock.json' with { type: 'json' };
import names from '../data/names.json' with { type: 'json' };
import stations from '../data/stations.json' with { type: 'json' };
import money from '../data/money.json' with { type: 'json' };
import cargo from '../data/cargo.json' with { type: 'json' };
import upkeep from '../data/upkeep.json' with { type: 'json' };
import stores from '../data/stores.json' with { type: 'json' };
import track from '../data/track.json' with { type: 'json' };
import ratings from '../data/ratings.json' with { type: 'json' };
import villages from '../data/villages.json' with { type: 'json' };
import goals from '../data/goals.json' with { type: 'json' };
import stages from '../data/stages.json' with { type: 'json' };

const freeze = o => { for (const v of Object.values(o)) if (v && typeof v === 'object') freeze(v); return Object.freeze(o); };

/**
 * Building prices (shown with every ghost; nothing is spent until money arrives in D4, and G3
 * balances them). track: per tile of track (a diagonal half is √½ tile); joint: a piece on a tile
 * that already has track (switch or crossing work); earth: per level cut or filled at one corner;
 * clear: per tile cleared of trees or rocks; water: per tile of water filled or dug (Terraform); refund: share of the track price back on demolishing;
 * heavy: when earthworks turn the ghost amber (levels moved in all, or the deepest cut or fill);
 * maxEarthCorners: more changed corners than this is refused (one build may not reshape a valley).
 * bridges: per type the price per tile of length, the longest span (pieces) and the highest deck
 * above the ground (levels); tunnel: per tile, per portal (two), longest; long: spans longer than
 * this (pieces) make the ghost amber.
 */
export const PRICES = freeze(prices);

/**
 * Rolling stock (D2). Per loco and wagon: parts [{ model (atlas name), len (tiles over buffers),
 * wheel (wagons: wheel radius, world units) }], mass (t), price; for locos te (starting tractive
 * effort, kN), power (kW at the rail), vmax (km/h), brake (m/s², service braking), wheel (driving
 * wheel radius), chimney (from the middle, units), tenderFirst (km/h running tender first, PLAN
 * §20); for wagons seats and comfort (1 third, 2 first). running: running cost per day (£, FT1); thrift: coal and water for the same work, 1 if absent (PLAN §72).
 * plans: what an engine's plans cost, once, before any can be built (none: there from the start, sim/rail/roster.js);
 * iron: tonnes it takes to build; locos: bunker (t of coal), life (tiles to wear 1); wagons: cargo and
 * capacity (t), bays (sim/rail/bays.js), flow (how much faster than a small one it is filled and emptied), doors (streams of people at once), works: it mends track (an engine: with its crane, and it takes no wagons); old: can't be bought any more. maxWagons per train; gap (tiles) between cars.
 */
export const STOCK = freeze(stock);
/**
 * Names (D1). pool: whole names, handed to villages first (shuffled per seed); heads + tails make
 * more, sometimes with a word before. places: the words a station name adds ("Ashby Road").
 * industries: what a station that belongs to an industry is called after its village.
 */
export const NAMES = freeze(names);

/**
 * Station classes (PLAN §2.2, §19): tracks (most), minLen/maxLen/defLen (tiles; defLen for a plain
 * tap), reach (catchment, tiles round the station), perTile (price per tile of track lane),
 * building (price of the building, built once). Junction and grand stations follow in F2.
 */
export const STATION_CLASSES = freeze(stations);

/**
 * Money and passengers (FT1, PLAN §21-22). start: cash at the start; loanMax, loanStep, interest
 * (a year, charged monthly); refund: share of a station's or depot's price back when it is taken
 * away; depot: a depot's price; paces: what fares and running costs are multiplied by (Normal,
 * Long game); rules: the New game sliders Income and Costs: 0..max, base is ×1 and every `double` steps
 * further doubles it. passengers: perHouse (a day, shared by the stations that reach the village), crowd
 * (most waiting per platform tile), fare (£ a passenger per tile, as the crow flies), refKmh (the
 * average speed that pays the plain fare), speedMin/speedMax (the speed factor's range),
 * firstClass (what a seat in first class pays more).
 */
export const MONEY = freeze(money);

/**
 * Goods (wood: the sawmill and the wood workshop, PLAN §23). wood: pay (£ a tonne per tile, as the
 * crow flies), refKmh and speedMin/speedMax (the speed factor, from loading to unloading); bundle:
 * tonnes the gantry lifts at a time; pileMax: bundles in one yard pile; sawmill: make (t a day at
 * level 1), cap (most stock at level 1), start, rows (yard rows of piles behind the track);
 * workshop: use (t a day at level 1), cap (yard room at level 1); growth: a served industry's
 * level rises by up each month, an unserved one falls by down, between 1 and max (stock, room and
 * rates scale with the level); coalmine, ironmine: make (t a day), skip (t a time, times the level), cap,
 * start; factory: use (t of coal and of iron a heat of `heat` steps works up at most), cap (each yard); bulk: t a step
 * poured (load, unload), travel (tiles a step) and spout (share a step) of the loading chute; wait: steps a train waits for stock (load) or room (unload).
 */
export const CARGO = freeze(cargo);

/**
 * Fuel and upkeep (PLAN §25). coal: perMJ (t burnt per MJ of work),
 * depotBelow, stationBelow: fill up there when the bunker is below this share, stepsPerTonne (coaling time); crawl: km/h without
 * coal; limp: kmh, repair (steps standing), tiles (limping); wear: from (breakdowns start), chance (per
 * tile per wear above it), max, auto (overhaul due), steps, price and iron (shares of the engine's own),
 * value (share of the price lost at wear 1). rescue: kmh (the crew's trolley), walk (km/h over land), ready (steps before
 * it sets out), steps (at work), town (tiles, without a depot), price (share of the engine's). shed (engine shed, §48): care (tiles a
 * service lasts), from (wear at which trains come for it), chance, wear (times the usual while it lasts), cost (share of the engine's
 * price), steps, overhaul, time (its price and time times the usual).
 */
export const UPKEEP = freeze(upkeep);
/**
 * Track wear (§26.6). life: tonnes over a piece that wear it out; from: the wear (0..1) at which each
 * stage begins, kmh: its speed limit; repair: iron (t a tile, for worn-out track), steps a piece,
 * least (track worn less can't be selected). office (§48): unlock (pieces mended by hand), price, least and keep: the choices.
 */
export const TRACK = freeze(track);

/**
 * The company's stores and the market (PLAN §26). start (t); low (t): hardly any left; warn: the share of the start at which the player is told; yield: t in the stores per t delivered;
 * market: price (£ a tonne to buy), sell (what selling pays of that), lots (t a button trades), move
 * (the price's change per 10 t), back (share of the way back to normal a day), min and max (× the
 * price); build: goods per tile of track or span, per station by class, per depot.
 */
export const STORES = freeze(stores);

/**
 * Station ratings (PLAN §36; sim/rail/ratings.js). start; step: most points a day; parts: weight, and
 * the values that count fully (good) or not at all (bad): days between calls, days waited, km/h, share
 * of the platforms or yard that is full, days since the first call; people, goods: how much more or less
 * comes at 100 % or 0 %; words: where the names of the ratings change.
 */
export const RATINGS = freeze(ratings);

/**
 * Villages (PLAN §37; sim/villages.js). clear: tiles kept free around stations; raze: the price of taking a
 * house down for track (£ per home, at least one); anger: rating points the stations there lose per house;
 * grow: the growth points each level takes (a passenger on or off at its stations is one, by their rating);
 * setback: share of the next level's points lost per house taken down; goods: points a tonne brought to a
 * workshop or factory gives the nearest village within goodsReach tiles; travel: passengers per home by level (× perHouse);
 * kinds: footprint (len back from the street, depth along it), homes (what passengers are counted by),
 * looks, keep (never replaced or taken down); levels: fill (share of the plots built on), core (share of
 * those that counts as the middle), middle and edge (which kinds, by weight), one (kinds it has one of).
 */
export const VILLAGES = freeze(villages);

/**
 * Milestones and upgrades (PLAN §56). list: id, kind (people: carried; places: villages served; logs, freight: tonnes
 * brought; level: a served village's), need, money it pays, opens (an upgrade). upgrades: goal
 * (the milestone that opens it), price, bill; machines: speed (times that of cranes, chutes and pits).
 */
export const GOALS = freeze(goals);

/**
 * Stages (PLAN §118.3; sim/stages.js). gap: steps between two; list: id, needs (works that must be on the map), any (one of these is enough; within one all
 * must be met: people carried, trains, places served, logs and ore brought in t); wares: the stage from which an engine or wagon is sold (none: from the start).
 */
export const STAGES = freeze(stages);
