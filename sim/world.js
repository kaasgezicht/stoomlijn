// The simulation state and its fixed step. No canvas, no real time, no
// Math.random(): the same seed and the same commands give the same world.
import { settle } from './rail/oldwagons.js';
import { regrow } from './regrow.js';
import { Rng } from './rng.js';
import { RUN_DT, TICKS_PER_DAY } from './clock.js';
import { generate } from './gen/index.js';
import { normGen, defaultGen, OLDEST } from './gen/params.js';
import { FORMAT, SAVE_VERSION, readSave, SaveError } from './save.js';
import { Track } from './track/track.js';
import { TrackGraph } from './track/graph.js';
import { Builder } from './build/builder.js';
import { Stations } from './rail/stations.js';
import { Trains } from './rail/trains.js';
import { Storage } from './rail/storage.js';
import { Coaling } from './rail/coaling.js';
import { Passengers } from './rail/passengers.js';
import { Ratings } from './rail/ratings.js';
import { Villages } from './villages.js';
import { Books } from './books.js';
import { News } from './news.js';
import { Bookmarks } from './bookmarks.js';
import { Money } from './money.js';
import { Industries } from './rail/industries.js';
import { Gantries } from './rail/gantry.js';
import { Bulk } from './rail/bulk.js';
import { Upkeep } from './rail/upkeep.js';
import { Stores } from './stores.js';
import { Orders } from './rail/orders.js';
import { Driving } from './rail/driving.js';
import { Lineside } from './rail/lineside.js';
import { Repair } from './rail/repair.js';
import { Goals } from './goals.js';
import { Stages } from './stages.js';
import { Guide } from './guide.js';
import { Lesson } from './lesson.js';
import { Intro } from './intro.js';
import { Upgrades } from './rail/upgrades.js';
import { Roster } from './rail/roster.js';
import { TrackOffice } from './rail/trackoffice.js';
import { Wear } from './track/wear.js';
import { Signals } from './track/signals.js';
import { Claims } from './rail/claims.js';
import { Facing } from './rail/facing.js';
import { Stuck } from './rail/stuck.js';

export const TILE_M = 16;                     // one tile is 16 m
export const kmhToTilesPerStep = kmh => (kmh / 3.6) * RUN_DT / TILE_M;

export class World {
  /**
   * @param {string} seed
   * @param {{ size?: number, gen?: object, map?: import('./map.js').TileMap }} [o]
   *   size: tiles per side (multiple of 16); gen: generator settings (params.js);
   *   map: an already generated map for this seed, size and gen (from the worker);
   *   pace: 'normal' or 'long'; rules: { income, costs } (the sliders, money.js); open: everything can be built and
   *   bought from the start (stages.js): so for tests and tools, a new game passes false
   */
  constructor(seed = 'stoomlijn', { size = 256, gen = defaultGen(), map = null, pace = 'normal', rules = {}, open = true } = {}) {
    this.seed = String(seed);
    this.tick = 0;
    this.rng = new Rng(this.seed);
    this.gen = normGen(gen);
    this.map = map || generate(size, this.seed, this.gen);
    this.track = new Track(this.map);
    this.map.track = this.track;          // areaData hands chunks their track
    this.graph = new TrackGraph(this.track);
    this.builder = new Builder(this);       // build, demolish, undo (one pipeline for every tool)
    this.stations = new Stations(this);    // stations and depots (D1)
    this.facing = new Facing(this);        // loops for trains without a route (§100.1)
    this.claims = new Claims(this);        // what keeps trains apart (§27)
    this.signals = new Signals(this);
    this.trains = new Trains(this);        // trains and switch settings (D2)
    this.storage = new Storage(this);      // those that stand in a depot, off the line (§122)
    this.passengers = new Passengers(this); // waiting, riding, fares (FT1)
    this.ratings = new Ratings(this);      // what people think of a station (§36)
    this.news = new News(this);
    this.bookmarks = new Bookmarks(this);  // the player's own places (§97)
    this.books = new Books(this);
    this.villages = new Villages(this);    // their buildings by level, houses taken down (§37)
    this.money = new Money(this, pace, rules);
    this.orders = new Orders(this);        // routes: stops in turn, finding the way (§26.5)
    this.driving = new Driving(this);      // the train the player drives (§67)
    this.wear = new Wear(this);            // the track's (§26.6)
    this.repair = new Repair(this);        // repair trains
    this.roster = new Roster(this);        // engines whose plans are bought (§54)
    this.goals = new Goals(this);          // milestones (§56)
    this.stages = new Stages(this, open);  // signals, wood, iron, coal: one after another (§118.3)
    this.upgrades = new Upgrades(this);    // what they open in the store
    this.intro = new Intro(this);          // a card for each trade that opens (§118.3)
    this.lesson = new Lesson(this);        // passing loops and signals, with the second train (§105)
    this.guide = new Guide(this);          // the guided start (§57): it only looks
    this.office = new TrackOffice(this);   // sends them by itself, a late upgrade (§48)
    this.lineside = new Lineside(this);    // water towers and coal stages (§47)
    this.coaling = new Coaling(this);      // trains without coal, how long the coal lasts (§125)
    this.stores = new Stores(this);        // wood, iron, coal and the market (§26)
    this.industries = new Industries(this); // sawmill stock, workshop yards, growth (wood)
    this.gantry = new Gantries(this);      // wood stations' cranes and timber loads (wood)
    this.bulk = new Bulk(this);            // coal and iron stations' chutes and pits (§25)
    this.upkeep = new Upkeep(this);        // fuel, wear, overhauls (§25)
    this.stuck = new Stuck(this);          // trains that get nowhere (§31; tells, changes nothing)
    // Systems run in this order every step: { name, step(world) }.
    this.systems = [this.trains, this.office, this.gantry, this.bulk, this.passengers, this.industries, this.stores, this.coaling, this.money, this.goals, this.stages, this.stuck, this.lesson, this.intro];
  }

  step() {
    this.tick++;
    for (const s of this.systems) s.step(this);
    if (this.tick % TICKS_PER_DAY === 0) { this.ratings.day(); this.villages.day(); regrow(this); }
  }

  /** Plain state for determinism checks (the map is rebuilt from the seed). */
  snapshot() {
    return { v: 1, seed: this.seed, tick: this.tick, rng: this.rng.save(), size: this.map.w };
  }

  /** A save: seed + changes. meta is the shell's (name, camera, ...). */
  toSave(meta = {}) {
    return { format: FORMAT, v: SAVE_VERSION,
      game: { seed: this.seed, size: this.map.w, gen: { ...this.gen, v: Math.max(OLDEST, this.gen.v) }, tick: this.tick, rng: this.rng.save(), edits: this.map.exportEdits(), track: this.track.export(), spans: this.track.exportSpans(), wear: this.wear.export(), signals: this.signals.export(), rail: this.railSave(), money: this.money.export(), pax: { ...this.passengers.export(), ratings: this.ratings.export() }, wood: this.woodSave(), villages: this.villages.export(), news: this.news.export(), books: this.books.export(), goals: this.goals.export(), stages: this.stages.export(), upgrades: this.upgrades.export(), guide: this.guide.export(), lesson: this.lesson.export(), intro: this.intro.export(), facing: this.facing.export(), places: this.bookmarks.export() }, meta };
  }

  /** Industries, their stations' machinery, goods on trains, the stores (save v12). */
  woodSave() { return { industries: this.industries.export(), gantry: this.gantry.export(), delivered: this.industries.wood, bulk: this.bulk.export(), stores: this.stores.export(), coaling: this.coaling.export() };
  }

  /** Stations, depots, trains and switch settings (save v7). */
  railSave() { return { stations: this.stations.export(), lineside: this.lineside.export(), trains: this.trains.export(), office: this.office.export(), roster: this.roster.export() };
  }

  /**
   * Rebuild a world from a save (any supported version). Throws SaveError with a clear reason.
   * map: optional, the map already generated for the save's seed, size and gen (see mapNeeds).
   * A save from a world generator before OLDEST loads on today's land: w.oldGenerator says so.
   */
  static fromSave(data, map = null) {
    const s = readSave(data), g = s.game;
    const w = new World(g.seed, { size: g.size, gen: g.gen, map });
    w.oldGenerator = g.gen.v < OLDEST;
    w.tick = g.tick;
    w.rng = Rng.from(g.rng);
    try { w.map.applyEdits(g.edits); } catch (e) { throw new SaveError(e.message); }
    try { w.villages.import(g.villages); w.news.import(g.news); w.books.import(g.books); } catch (e) { throw new SaveError(`its villages are damaged (${e.message})`); }
    try { w.track.import(g.track); w.track.importSpans(g.spans); w.wear.import(g.wear); w.signals.import(g.signals); } catch (e) { throw new SaveError(e.message); }
    try { w.stations.import(g.rail.stations); w.lineside.import(g.rail.lineside); w.roster.import(g.rail.roster); w.trains.import(g.rail.trains); w.office.import(g.rail.office); } catch (e) { throw new SaveError(`its stations or trains are damaged (${e.message})`); }
    try { w.money.import(g.money); w.passengers.import(g.pax); w.ratings.import(g.pax.ratings); } catch (e) { throw new SaveError(`its money or passengers are damaged (${e.message})`); }
    try { w.industries.import(g.wood.industries); w.gantry.import(g.wood.gantry); w.industries.wood = g.wood.delivered; w.bulk.import(g.wood.bulk); w.stores.import(g.wood.stores); w.coaling.import(g.wood.coaling); } catch (e) { throw new SaveError(`its industries are damaged (${e.message})`); }
    try { w.stages.import(g.stages); w.goals.import(g.goals); w.upgrades.import(g.upgrades); w.guide.import(g.guide); w.lesson.import(g.lesson); w.intro.import(g.intro); w.facing.import(g.facing); w.bookmarks.import(g.places); } catch (e) { throw new SaveError(e.message); }
    if (g.swap?.length) settle(w, g.swap);   // wagons that left the game (§123)
    w.meta = s.meta;
    return w;
  }

  /** What to generate for a save: { seed, size, gen }. Throws SaveError like fromSave. */
  static mapNeeds(data) {
    const g = readSave(data).game;
    return { seed: g.seed, size: g.size, gen: g.gen };
  }

  /** Short hash of the snapshot, for tests and the debug overlay. */
  hash() {
    const s = JSON.stringify(this.snapshot()) + this.map.hash() + this.track.hash() + JSON.stringify(this.railSave()) + JSON.stringify(this.money.export()) + JSON.stringify(this.passengers.export()) + JSON.stringify(this.ratings.export()) + JSON.stringify([this.goals.export(), this.stages.export(), this.upgrades.export()]) + JSON.stringify(this.woodSave()) + JSON.stringify([this.villages.export().points, this.news.export(), this.books.export()]);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}
