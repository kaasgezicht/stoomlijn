// What the industries hold and how they grow (PLAN §23, §25). `stock` is the yard of the thing it
// makes or takes (logs, coal, iron; at a factory the coal), `iron` a factory's second yard, `prog`
// (0..1) how far a mine's skip or a factory's heat is: the drawing reads the machinery from it.
// - Sawmill: logs grow by `make` × level tonnes a day up to `cap` × level. Workshop: its yard is
//   used up at `use` × level a day.
// - Coal and iron mine: a skip of `skip` × level tonnes comes up every skip/make days and is tipped
//   into the bunker; a full bunker stops the winding. Sawmill and mines make more or less by their
//   best station's rating (ratings.js).
// - Factory: takes coal and iron, each into its own yard; the delivery itself fills the company's
//   stores (stores.js). While there is anything in the yards the furnace works it up, at most `use` × level
//   tonnes of each a heat, so there is room again.
// An industry served this month (a station's machinery took or put something there) rises one step
// in level, one left alone falls back a little, between 1 and growth.max. The wood yards show their
// stock as piles of bundles in fixed slots, so drawing needs no state of its own.
// `wood`: tonnes of logs brought to workshops so far (unlocks the coal and iron stations).
import { CARGO } from '../data.js';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../clock.js';

export const WOOD_TYPES = ['sawmill', 'workshop'], MINES = { coalmine: 'coal', ironmine: 'iron' };
const EPS = 1e-9;

export class Industries {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.wood = 0;
    this.list = new Map();          // industry id -> { id, type, stock (t), iron (t), level, served, prog }
    for (const i of world.map.sites?.industries || []) {
      if (CARGO[i.type]) this.list.set(i.id, { id: i.id, type: i.type, stock: CARGO[i.type].start, iron: 0, level: 1, served: false, prog: 0 });
    }
  }

  get(id) { return this.list.get(id) || null; }
  site(id) { return this.world.map.sites.industries.find(i => i.id === id) || null; }
  /** Most stock, or yard room (each yard of a factory), now, in tonnes. */
  cap(ind) { return CARGO[ind.type].cap * ind.level; }
  /** Tonnes a day made (sawmill, mines) or worked up (workshop; a factory: of each kind). */
  rate(ind) {
    const c = CARGO[ind.type];
    return (c.heat ? c.use * TICKS_PER_DAY / c.heat : c.make ?? c.use) * ind.level * (c.make ? this.world.ratings.industry(ind.id) : 1);
  }
  /** Whole bundles in a wood yard. */
  bundles(ind) { return Math.floor(ind.stock / CARGO.bundle + EPS); }

  /** Take a bundle from a sawmill's piles (true if there was one). */
  take(ind) {
    if (this.bundles(ind) < 1) return false;
    ind.stock -= CARGO.bundle; ind.served = true; return true;
  }
  /** Is there room for a bundle in a workshop's yard? */
  room(ind) { return ind.stock + CARGO.bundle <= this.cap(ind) + EPS; }
  /** Put a bundle into a yard. */
  put(ind) { ind.stock += CARGO.bundle; ind.served = true; if (ind.type === 'workshop') { this.wood += CARGO.bundle; this.world.villages.goods(ind.id, CARGO.bundle); } }

  /** Take up to t tonnes from a mine's bunker; returns what there was. */
  draw(ind, t) { t = Math.min(t, ind.stock); if (t > 0) { ind.stock -= t; ind.served = true; } return t; }
  /** Room (t) in a factory's yard for coal or iron. */
  roomFor(ind, kind) { return Math.max(0, this.cap(ind) - (kind === 'iron' ? ind.iron : ind.stock)); }
  /** Put t tonnes of coal or iron into a factory's yard. */
  drop(ind, kind, t) { if (kind === 'iron') ind.iron += t; else ind.stock += t; ind.served = true; this.world.villages.goods(ind.id, t); }
  /** Is a mine winding or a factory in blast now? What stops it: 'full', 'empty', or null. */
  idleWhy(ind) {
    if (ind.prog > 0) return null;
    const c = CARGO[ind.type];
    if (MINES[ind.type]) return ind.stock + c.skip * ind.level > this.cap(ind) + EPS ? 'full' : null;
    if (ind.type === 'factory') return ind.stock + ind.iron < 0.01 ? 'empty' : null;
    return null;
  }

  /** One step of a mine's winding or a factory's heat. */
  work(ind) {
    const c = CARGO[ind.type], mine = !!MINES[ind.type];
    if (ind.prog === 0) {
      if (this.idleWhy(ind)) return;
      if (!mine) for (const k of ['stock', 'iron']) ind[k] = Math.max(0, ind[k] - c.use * ind.level);
    }
    ind.prog += mine ? c.make / c.skip / TICKS_PER_DAY * this.world.ratings.industry(ind.id) : 1 / c.heat;
    if (ind.prog < 1 - EPS) return;
    ind.prog = 0;
    if (mine) ind.stock += c.skip * ind.level;
  }

  step(w) {
    for (const ind of this.list.values()) if (!WOOD_TYPES.includes(ind.type)) this.work(ind);
    if (w.tick % TICKS_PER_DAY) return;
    for (const ind of this.list.values()) {
      if (ind.type === 'sawmill') ind.stock = Math.min(this.cap(ind), ind.stock + this.rate(ind));
      else if (ind.type === 'workshop') ind.stock = Math.max(0, ind.stock - this.rate(ind));
    }
    if (w.tick % TICKS_PER_MONTH) return;
    const g = CARGO.growth;
    for (const ind of this.list.values()) {
      ind.level = Math.round(Math.min(g.max, Math.max(1, ind.level + (ind.served ? g.up : -g.down))) * 1000) / 1000;
      ind.served = false;
      if (ind.type === 'sawmill') ind.stock = Math.min(ind.stock, this.cap(ind));
    }
  }

  export() { return [...this.list.values()].map(i => [i.id, i.stock, i.level, i.served ? 1 : 0, i.iron, i.prog]); }
  import(o) {
    if (!o) return;
    for (const [id, stock, level, served, iron = 0, prog = 0] of o) {
      const ind = this.list.get(id);
      if (!ind) continue;                 // the map has no such industry (should not happen)
      if (![stock, level, iron, prog].every(Number.isFinite)) throw new Error(`industry ${id} is damaged`);
      Object.assign(ind, { stock, level, served: !!served, iron, prog });
    }
  }
}
