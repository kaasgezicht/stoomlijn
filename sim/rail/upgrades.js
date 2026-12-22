// The company's upgrades (PLAN §56), bought once in a depot's store after a milestone (goals.js) opened them, through the
// builder (undo). junction, grand: stations may become that class. machines: cranes, chutes and pits work faster. steel:
// long steel bridges (the planners look at `map.steel`, which goes along to the route worker). Saved: the kinds bought.
import { GOALS } from '../data.js';
import { billOf } from '../stores.js';

export const UPGRADES = Object.keys(GOALS.upgrades);

export class Upgrades {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.owned = new Set(); world.map.steel = false; }
  has(k) { return this.owned.has(k); }
  /** Not to be had yet: its milestone is still ahead. */
  locked(k) { return !this.world.real && !this.has(k) && !this.world.goals.has(GOALS.upgrades[k].goal); }
  price(k) { const u = GOALS.upgrades[k], m = this.world.money; return { money: m.cost(u.price), bill: billOf([u.bill || {}, m.costs]) }; }
  /** Times the speed of cranes, chutes and pits. */
  get speed() { return this.has('machines') ? GOALS.upgrades.machines.speed : 1; }

  give(k) { this.owned.add(k); if (k === 'steel') this.world.map.steel = true; }
  drop(k) { this.owned.delete(k); if (k === 'steel') this.world.map.steel = false; }
  /** Buy it. Returns null, or why not. */
  buy(k) {
    const { money, stores } = this.world; if (!GOALS.upgrades[k]) return 'unknown';
    if (this.has(k)) return 'taken';
    if (this.locked(k)) return 'locked';
    const p = this.price(k), why = money.can(p.money) ? stores.short(p.bill) : 'money'; if (why) return why;
    money.book('build', -p.money); stores.take(p.bill); this.give(k); return null;
  }
  /** Is something built that needs it? Then it can't be given back. */
  used(k) {
    if (k === 'steel') return [...this.world.track.spans.values()].some(s => s.type === 'steel');
    return [...this.world.stations.list.values()].some(s => s.cls === k || (k === 'junction' && s.cls === 'grand'));
  }
  export() { return [...this.owned].sort(); }
  import(list) { if (!Array.isArray(list) || list.some(k => !GOALS.upgrades[k])) throw new Error('an upgrade it does not know'); for (const k of list) this.give(k); }
}
