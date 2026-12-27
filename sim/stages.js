// One thing after another (PLAN §118.3): signals, wood, iron, coal. A stage opens when one of its conditions is met, one from the stage before
// or enough passengers, in the order of data/stages.json, and never within `gap` steps of the last one. Until then its stations can't be built,
// its engines and wagons aren't sold, and the panels leave them out (tool, sells). A stage whose works aren't on the map is passed over: the next
// one doesn't wait for it; its engines still come with the passengers. The repair engine also comes as soon as any track is half worn. Saved: what
// is open and since when, the ore brought, and for games from before v41 that every engine and wagon was for sale.
import { STAGES as D, STOCK } from './data.js';

const EVERY = 10, OF = { sawmill: 'wood', workshop: 'wood', ironmine: 'iron', coalmine: 'coal' };      // steps between looks; the stage a works belongs to (a factory: iron or coal)
export const STAGE = Object.fromEntries(D.list.map(s => [s.id, s]));

export class Stages {
  /** @param {import('./world.js').World} world  all: everything is open from the start */
  constructor(world, all = true) { this.world = world; this.all = !!all; this.wares = false; this.crane = false; this.ore = 0; this.last = null; this.at = new Map(); }

  has(id) { return this.all || !!this.world.real || this.at.has(id); }
  /** Are the works of stage s on this map? */
  possible(s) { const have = this.world.map.sites?.industries || []; return s.needs.every(t => have.some(i => i.type === t)); }

  // ---- what is open ----
  /** Can engine or wagon k be bought (an engine: its plans)? */
  sells(k) { const s = D.wares[k]; return !s || this.wares || this.has(s) || (k === 'crane' && this.crane); }
  /** The stage a works of this type waits for, or null when it is open. */
  waits(type) { return type === 'factory' ? (this.has('iron') || (this.has('coal') && !this.possible(STAGE.iron)) ? null : this.possible(STAGE.iron) ? 'iron' : 'coal') : this.has(OF[type]) ? null : OF[type]; }
  /** What the coal and iron tool is for now: 'iron', 'coal', 'both', or null. */
  bulk() { const on = id => this.has(id) && (this.all || !!this.world.real || this.possible(STAGE[id])), i = on('iron'), c = on('coal'); return i && c ? 'both' : i ? 'iron' : c ? 'coal' : null; }
  /** Is tool k (of the build bar; or 'coalStage') there? */
  tool(k) {
    if (k === 'signals') return this.has(k);
    if (k === 'coalStage') return this.wares || this.has('coal');
    if (k === 'wood') return this.has(k) && (this.all || !!this.world.real || this.possible(STAGE.wood));
    return k !== 'bulk' || !!this.bulk();
  }

  // ---- the next one ----
  /** How far condition k is. */
  got(k) {
    const w = this.world; if (k === 'trains') return [...w.trains.list.values()].filter(t => !STOCK.locos[t.loco].works).length;
    return k === 'people' ? w.passengers.carried : k === 'places' ? w.goals.places.size : k === 'logs' ? w.industries.wood : this.ore;
  }
  met(c) { return Object.keys(c).every(k => this.got(k) >= c[k]); }
  /** The stage that comes next: { stage, soon (its condition is met, it only waits for the last one) }, or null. */
  next() { const s = D.list.find(q => !this.has(q.id) && this.possible(q)); return s ? { stage: s, soon: s.any.some(c => this.met(c)) } : null; }

  step(w) {
    if (this.all || w.tick % EVERY) return;
    if (!this.crane && w.wear.stages.some(n => n > 0)) this.crane = true;
    if (this.last !== null && w.tick - this.last < D.gap) return;
    for (const s of D.list) {
      if (this.at.has(s.id)) continue; const there = this.possible(s);
      if (s.any.some(c => (there || c.people) && this.met(c))) {
        const at = w.stations.list.values().next().value; this.at.set(s.id, w.tick); this.last = w.tick; w.intro.opened(s.id, there);
        w.news.add('stage', s.id, at ? [at.x, at.y] : [w.map.w >> 1, w.map.h >> 1], there ? 1 : 0); return;
      }
      if (there) return;
    }
  }

  export() { return { all: this.all, wares: this.wares, crane: this.crane, ore: this.ore, last: this.last, open: [...this.at] }; }
  import(o) {
    if (!o || !(o.ore >= 0) || !(o.last === null || Number.isInteger(o.last)) || !Array.isArray(o.open) || !o.open.every(e => Array.isArray(e) && STAGE[e[0]] && Number.isInteger(e[1]))) throw new Error('its stages are damaged');
    this.all = !!o.all; this.wares = !!o.wares; this.crane = !!o.crane; this.ore = o.ore; this.last = o.last; this.at = new Map(o.open);
  }
}
