// Each new thing introduced (PLAN §118.3): when a stage opens (stages.js), a card with three short steps: a station at the mine, one where it goes, a train; it ends
// with the first load brought. Like the guided start and the second train's lesson it follows from the world itself, so things may be done in any order, elsewhere, or
// undone. One at a time: a card waits for the guided start, gives way to the lesson, and rests a while after the last one. Signals have no card: theirs is the lesson.
// It builds nothing. Saved: the card, those that wait, which are over, and which tools are new (their button shines until they are used).
import { STATION_CLASSES, STOCK } from './data.js';

export const INTRO_STEPS = ['from', 'to', 'train'], REST = 300, LAST = 300;      // steps between two cards; steps the last page stays
const EVERY = 10;
/** Of each trade: the tool, where it comes from, where it goes, its wagons (what: the kind they carry), how much was brought. */
export const TRADES = {
  wood: { tool: 'wood', from: 'sawmill', to: 'workshop', what: 'wood', got: w => w.industries.wood },
  iron: { tool: 'bulk', from: 'ironmine', to: 'factory', what: 'bulk', got: w => w.stages.ore },
  coal: { tool: 'bulk', from: 'coalmine', to: 'factory', what: 'bulk', got: w => w.goals.tonnes - w.stages.ore },
};
const mid = i => [(i.track[0] + i.track[2]) >> 1, (i.track[1] + i.track[3]) >> 1], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export class Intro {
  /** @param {import('./world.js').World} world */
  constructor(world) { this.world = world; this.on = null; this.base = 0; this.queue = []; this.told = []; this.fresh = new Set(); this.rest = 0; this.end = null; }

  /** Stage id has opened (there: its works are on the map). */
  opened(id, there) {
    if (!there) return; const t = TRADES[id]; this.fresh.add(t ? t.tool : id); if (t) this.queue.push([id, t.got(this.world)]);
  }
  /** Tool k was taken up: it isn't new any more. */
  use(k) { this.fresh.delete(k); }
  /** Put the card away, for good. */
  skip() { if (!this.on) return; this.told.push(this.on); this.on = this.end = null; this.rest = this.world.tick + REST; }
  /** Is there a card to show now? */
  get shows() { return !!this.on && !this.world.guide.on && !this.world.lesson.on; }

  step(w) {
    if (w.tick % EVERY) return;
    if (this.on) { if (!this.shows) return; if (!this.done()) this.end = null; else if (this.end === null) this.end = w.tick; else if (w.tick - this.end >= LAST) this.skip(); return; }
    while (this.queue.length && TRADES[this.queue[0][0]].got(w) > this.queue[0][1]) this.told.push(this.queue.shift()[0]);      // done before its card came
    if (!this.queue.length || w.tick < this.rest) return;
    // the last page of another card makes room
    if (w.guide.on) { if (w.guide.looking || w.guide.state().step !== 'end') return; w.guide.stop(); }
    if (w.lesson.on) { if (w.lesson.state()?.step !== 'end') return; w.lesson.stop(); }
    [this.on, this.base] = this.queue.shift(); this.end = null;
  }
  done() { return TRADES[this.on].got(this.world) > this.base; }

  /** What to do now: { step (INTRO_STEPS or 'end'), at: the works it is about, from, to: both, bought: does a train with its wagons stop at the first }, or null. */
  state() {
    if (!this.on) return null; const w = this.world, t = TRADES[this.on], { from, to, a, b } = this.pair(t);
    const step = this.done() ? 'end' : !a ? 'from' : !b ? 'to' : 'train';
    return { step, at: step === 'to' ? to : from, from, to, bought: !!from && [...w.trains.list.values()].some(tr => tr.wagons.some(k => STOCK.wagons[k].cargo === t.what) && tr.orders?.some(o => w.stations.list.get(o.id)?.ind === from.id)) };
  }
  /** The two works: those with a station already, or near the railway and each other; a, b: has it a station? */
  pair(t) {
    const w = this.world, all = w.map.sites.industries, own = new Set([...w.stations.list.values()].filter(s => STATION_CLASSES[s.cls].industries).map(s => s.ind)), st = [...w.stations.list.values()].map(s => [s.x, s.y]);
    const near = i => (st.length ? Math.min(...st.map(p => far(p, mid(i)))) : 0), F = all.filter(i => i.type === t.from), T = all.filter(i => i.type === t.to), pick = (l, bad) => l.map(i => ({ i, d: bad(i) })).sort((p, q) => p.d - q.d || p.i.id - q.i.id)[0]?.i || null;
    const mine = F.filter(i => own.has(i.id)), works = T.filter(i => own.has(i.id)), end = i => Math.min(...(works.length ? works : T).map(o => far(mid(o), mid(i))));
    const from = pick(mine.length ? mine : F, i => (mine.length ? 0 : near(i)) + end(i)), to = from && pick(works.length ? works : T, i => far(mid(i), mid(from)));
    return { from, to, a: mine.length > 0, b: works.length > 0 };
  }

  export() { return { on: this.on, base: this.base, queue: this.queue.map(q => [...q]), told: [...this.told], fresh: [...this.fresh], rest: this.rest, end: this.end }; }
  import(o) {
    const ids = l => Array.isArray(l) && l.every(k => TRADES[k]); if (!o || !(o.on === null || TRADES[o.on]) || !(o.base >= 0) || !Array.isArray(o.queue) || !o.queue.every(q => Array.isArray(q) && TRADES[q[0]] && q[1] >= 0) || !ids(o.told) || !Array.isArray(o.fresh) || !o.fresh.every(k => typeof k === 'string') || !Number.isInteger(o.rest) || !(o.end === null || Number.isInteger(o.end))) throw new Error('its introductions are damaged');
    this.on = o.on; this.base = o.base; this.queue = o.queue.map(q => [...q]); this.told = [...o.told]; this.fresh = new Set(o.fresh); this.rest = o.rest; this.end = o.end;
  }
}
