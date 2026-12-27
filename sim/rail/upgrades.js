// The company's upgrades (PLAN §56), bought once in a depot's store after a milestone (goals.js) opened them, through the
// builder (undo). junction, grand: stations may become that class. machines: cranes, chutes and pits work faster. steel:
// long steel bridges (the planners look at `map.steel`, which goes along to the route worker). sleepers, rails: track wears
// slower and looks it (`track.made`). brakes: trains brake later. firing: less coal and water. crew: a second one mends, twice as
// fast (§118.7). What they change is a number each in data/goals.json, multiplied here. Saved: the kinds bought.
import { GOALS, STOCK } from '../data.js';
import { billOf } from '../stores.js';

export const UPGRADES = Object.keys(GOALS.upgrades);
/** What the track is made of, as bits of track.made. */
export const MADE = { sleepers: 1, rails: 2 };
const PLAIN = { speed: 1, wear: 1, brake: 1, burn: 1, mend: 1 }, BLOCK = 16;

export class Upgrades {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.owned = new Set(); this.set(); }
  has(k) { return this.owned.has(k); }
  /** Not to be had yet: its milestone is still ahead. */
  locked(k) { return !this.world.real && !this.has(k) && !this.world.goals.has(GOALS.upgrades[k].goal); }
  price(k) { const u = GOALS.upgrades[k], m = this.world.money; return { money: m.cost(u.price), bill: billOf([u.bill || {}, m.costs]) }; }
  /** What they change, times what it was: speed (cranes, chutes, pits), wear (of track), brake, burn (coal and water), mend. */
  set() {
    Object.assign(this, PLAIN); for (const k of this.owned) for (const f in PLAIN) this[f] *= GOALS.upgrades[k][f] || 1;
    const { map, track } = this.world, made = Object.keys(MADE).reduce((n, k) => n | (this.has(k) ? MADE[k] : 0), 0); map.steel = this.has('steel');
    if ((track.made || 0) !== made) { track.made = made; this.redraw(); }
  }
  /** All track looks different now. */
  redraw() {
    const { map, track } = this.world;
    for (let y = 0; y < map.h; y += BLOCK) for (let x = 0; x < map.w; x += BLOCK) if (track.any(x, y, BLOCK)) map.changed(x - 1, y - 1, x + BLOCK, y + BLOCK);
  }
  /** What the engine's brakes do (m/s²). */
  brakeOf(tr) { return STOCK.locos[tr.loco].brake * this.brake; }

  give(k) { this.owned.add(k); this.set(); }
  drop(k) { this.owned.delete(k); this.set(); }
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
    return ['junction', 'grand'].includes(k) && [...this.world.stations.list.values()].some(s => s.cls === k || (k === 'junction' && s.cls === 'grand'));
  }
  export() { return [...this.owned].sort(); }
  import(list) { if (!Array.isArray(list) || list.some(k => !GOALS.upgrades[k])) throw new Error('an upgrade it does not know'); for (const k of list) this.give(k); }
}
