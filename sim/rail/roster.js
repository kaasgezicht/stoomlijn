// The company's plans of engines (PLAN §54): an engine with a price for its plans (`plans` in data/stock.json) can be built
// in every depot once those are bought, one time. Engines without that price are there from the start. Bought in a depot's
// store through the builder (undo). Saved: the kinds bought.
import { STOCK } from '../data.js';

export class Roster {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.owned = new Set(); }
  /** Can engine `k` be built? */
  has(k) { return !!STOCK.locos[k] && (!STOCK.locos[k].plans || this.owned.has(k)); }
  /** What its plans cost, with the Costs slider. */
  price(k) { return this.world.money.cost(STOCK.locos[k].plans || 0); }
  /** Buy the plans of engine k. Returns null, or why not. */
  buy(k) {
    if (!STOCK.locos[k]) return 'unknown';
    if (this.has(k)) return 'taken';
    if (!this.world.stages.sells(k)) return 'locked';
    const p = this.price(k); if (!this.world.money.can(p)) return 'money';
    this.world.money.book('build', -p); this.owned.add(k); return null;
  }
  /** Is there a train with engine k? Then its plans can't be given back. */
  used(k) { return [...this.world.trains.list.values()].some(t => t.loco === k); }
  export() { return [...this.owned].sort(); }
  import(list) { if (!Array.isArray(list) || list.some(k => !STOCK.locos[k])) throw new Error('an engine it does not know'); this.owned = new Set(list); }
}
