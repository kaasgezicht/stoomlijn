// What the wood industries hold and how they grow (PLAN §23). Each sawmill has a stock of logs that
// grows by `make` × level tonnes a day up to `cap` × level; each wood workshop has a yard that its
// gantry fills and that the workshop uses up at `use` × level tonnes a day (room: `cap` × level).
// An industry served this month (the gantry took or put a bundle there) rises one step in level,
// one left alone falls back a little, between 1 and growth.max: so both grow while you serve them
// and level off at the top. The yard shows the stock as piles of bundles in fixed slots (slot k
// holds the bundles k·pileMax upwards), so drawing needs no state of its own.
import { CARGO } from '../data.js';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../clock.js';

export const WOOD_TYPES = ['sawmill', 'workshop'];

export class Industries {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.list = new Map();          // industry id -> { id, type, stock (t), level, served }
    for (const i of world.map.sites?.industries || []) {
      if (WOOD_TYPES.includes(i.type)) this.list.set(i.id, { id: i.id, type: i.type, stock: CARGO[i.type].start, level: 1, served: false });
    }
  }

  get(id) { return this.list.get(id) || null; }
  site(id) { return this.world.map.sites.industries.find(i => i.id === id) || null; }
  /** Most stock (sawmill) or yard room (workshop) now, in tonnes. */
  cap(ind) { return CARGO[ind.type].cap * ind.level; }
  /** Tonnes a day made (sawmill) or used (workshop) now. */
  rate(ind) { return (ind.type === 'sawmill' ? CARGO.sawmill.make : CARGO.workshop.use) * ind.level; }
  /** Whole bundles in the yard. */
  bundles(ind) { return Math.floor(ind.stock / CARGO.bundle + 1e-9); }

  /** Take a bundle from a sawmill's piles (true if there was one). */
  take(ind) {
    if (this.bundles(ind) < 1) return false;
    ind.stock -= CARGO.bundle; ind.served = true; return true;
  }
  /** Is there room for a bundle in a workshop's yard? */
  room(ind) { return ind.stock + CARGO.bundle <= this.cap(ind) + 1e-9; }
  /** Put a bundle into a workshop's yard. */
  put(ind) { ind.stock += CARGO.bundle; ind.served = true; }

  step(w) {
    if (w.tick % TICKS_PER_DAY) return;
    for (const ind of this.list.values()) {
      if (ind.type === 'sawmill') ind.stock = Math.min(this.cap(ind), ind.stock + this.rate(ind));
      else ind.stock = Math.max(0, ind.stock - this.rate(ind));
    }
    if (w.tick % TICKS_PER_MONTH) return;
    const g = CARGO.growth;
    for (const ind of this.list.values()) {
      ind.level = Math.round(Math.min(g.max, Math.max(1, ind.level + (ind.served ? g.up : -g.down))) * 1000) / 1000;
      ind.served = false;
      if (ind.type === 'sawmill') ind.stock = Math.min(ind.stock, this.cap(ind));
    }
  }

  export() { return [...this.list.values()].map(i => [i.id, i.stock, i.level, i.served ? 1 : 0]); }
  import(o) {
    if (!o) return;
    for (const [id, stock, level, served] of o) {
      const ind = this.list.get(id);
      if (!ind) continue;                 // the map has no such industry (should not happen)
      if (!Number.isFinite(stock) || !Number.isFinite(level)) throw new Error(`industry ${id} is damaged`);
      Object.assign(ind, { stock, level, served: !!served });
    }
  }
}
