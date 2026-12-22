// Milestones (PLAN §56): what the company has done, each once: passengers carried, villages served, logs and coal and iron
// brought, how big a served village has grown. Reaching one pays (money and goods, with the Income slider and the pace),
// goes into the news, and may open something: the wood and coal stations (yardplan.js unlockOf, the same counts) or an
// upgrade in the store (upgrades.js). The list is data/goals.json. Saved: those reached, the villages a train has served,
// tonnes of coal and iron brought.
import { GOALS } from './data.js';
import { villageLevel } from './villages.js';

const EVERY = 10;                                                    // steps between looks
export const GOAL_LIST = GOALS.list, GOAL = Object.fromEntries(GOALS.list.map(g => [g.id, g]));

export class Goals {
  /** @param {import('./world.js').World} world */
  constructor(world) { this.world = world; this.done = new Set(); this.places = new Set(); this.tonnes = 0; }

  /** A passenger got on or off for village v. True the first time. */
  serve(v) { if (this.places.has(v.id)) return false; this.places.add(v.id); return true; }
  /** t tonnes of coal or iron were brought to a factory. */
  brought(t) { this.tonnes += t; }

  /** How far the company is with goal g, up to g.need. */
  got(g) {
    const w = this.world;
    const n = g.kind === 'people' ? w.passengers.carried : g.kind === 'places' ? this.places.size : g.kind === 'logs' ? w.industries.wood : g.kind === 'freight' ? this.tonnes
      : Math.max(0, ...w.villages.list.filter(v => this.places.has(v.id)).map(villageLevel));
    return Math.min(g.need, n);
  }
  has(id) { return this.done.has(id); }
  /** What reaching g pays in this game: { money, goods }. */
  reward(g) {
    const f = this.world.money.factor;
    return { money: Math.round((g.money || 0) * f), goods: Object.fromEntries(Object.entries(g.goods || {}).map(([k, t]) => [k, Math.round(t * f)])) };
  }

  step(w) {
    if (w.tick % EVERY) return;
    for (const g of GOAL_LIST) {
      if (this.done.has(g.id) || this.got(g) < g.need) continue;
      const r = this.reward(g), s = w.stations.list.values().next().value; this.done.add(g.id);
      w.money.book('rewards', r.money); for (const k in r.goods) { w.stores.have[k] += r.goods[k]; w.stores.month.in[k] += r.goods[k]; }
      w.news.add('goal', g.id, s ? [s.x, s.y] : [w.map.w >> 1, w.map.h >> 1]);
    }
  }

  export() { return { done: [...this.done], places: [...this.places], tonnes: this.tonnes }; }
  import(o) {
    if (!o || !Array.isArray(o.done) || !o.done.every(id => GOAL[id]) || !Array.isArray(o.places) || !o.places.every(Number.isInteger) || !(o.tonnes >= 0)) throw new Error('its milestones are damaged');
    this.done = new Set(o.done); this.places = new Set(o.places); this.tonnes = o.tonnes;
    if (o.old) for (const g of GOAL_LIST) if (this.got(g) >= g.need) this.done.add(g.id);      // an older save: what it has reached already, without the reward
  }
}
