// Milestones (PLAN §56): what the company has done, each once: passengers carried, villages served, logs and coal and iron
// brought, pieces mended, how big a served village has grown. Reaching one pays (with the Income slider and the pace), goes into the
// news, and may open upgrades in the store (upgrades.js). What else opens as a company grows: stages.js. The list is data/goals.json. Saved: those reached, the villages a train has served,
// tonnes of coal and iron brought.
import { GOALS } from './data.js';
import { villageLevel } from './villages.js';

const EVERY = 10;                                                    // steps between looks
/** What goal g opens in the store: kinds of upgrades. */
export const opensOf = g => [g.opens || []].flat();
export const GOAL_LIST = GOALS.list, GOAL = Object.fromEntries(GOALS.list.map(g => [g.id, g]));

export class Goals {
  /** @param {import('./world.js').World} world */
  constructor(world) { this.world = world; this.done = new Set(); this.places = new Set(); this.tonnes = 0; }

  /** A passenger got on or off for village v. True the first time. */
  serve(v) { if (this.places.has(v.id)) return false; this.places.add(v.id); return true; }
  /** t tonnes of coal or iron (kind) were brought to a factory. */
  brought(t, kind) { this.tonnes += t; if (kind === 'iron') this.world.stages.ore += t; }

  /** How far the company is with goal g, up to g.need. */
  got(g) {
    const w = this.world;
    const n = g.kind === 'people' ? w.passengers.carried : g.kind === 'places' ? this.places.size : g.kind === 'logs' ? w.industries.wood : g.kind === 'freight' ? this.tonnes : g.kind === 'ore' ? w.stages.ore : g.kind === 'coal' ? Math.max(0, this.tonnes - w.stages.ore) : g.kind === 'mended' ? w.office.mended
      : Math.max(0, ...w.villages.list.filter(v => this.places.has(v.id)).map(villageLevel));
    return Math.min(g.need, n);
  }
  has(id) { return this.done.has(id); }
  /** What reaching g pays in this game (£). */
  reward(g) { return Math.round((g.money || 0) * this.world.money.factor); }

  step(w) {
    if (w.tick % EVERY) return;
    for (const g of GOAL_LIST) {
      if (this.done.has(g.id) || this.got(g) < g.need) continue;
      const s = w.stations.list.values().next().value; this.done.add(g.id);
      w.money.book('rewards', this.reward(g));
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
