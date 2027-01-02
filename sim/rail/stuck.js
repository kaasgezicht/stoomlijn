// Trains that get nowhere (PLAN §5.2, §9.2): what the player is told about. Looked at once a second:
// - 'circle': trains that wait on each other in a circle, for a minute without getting anywhere (shuffling
//   to and fro on the spot counts as nowhere);
// - 'lost': a train that stands still because no track leads to its next stop;
// - 'held': a train that has kept others standing behind it for three minutes, itself not moving for one.
// - 'nostops': a train that stands still because the player has given it no stops, after ten seconds (not a repair train: it waits for work).
// - 'coal': trains that stand still without coal, where there is some to be had or dry on the line (coaling.js): one alert for all.
// - 'failed': an engine that waits for the crew (rescue.js).
// - 'shuttle': two trains that send each other back again and again (earning.js);
// - 'unpaid': a train with a route that has earned nothing for a month (earning.js; PLAN §124), with { reason, other, station }.
// Only tells, never changes a train. Not saved: after loading it takes the same time to see it again.
import { findWay } from './wayfind.js';
import { canRepair } from './repair.js';
import { Earning } from './earning.js';
import { Backs } from './backs.js';

export const CIRCLE = 600, HELD = 1800, NEAR = 16, NOSTOPS = 100, COLD = 20;          // steps, steps, tiles that count as getting somewhere
const EVERY = 10;

export class Stuck {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.notes = new Map(); this.list = []; this.earning = new Earning(world); this.backs = new Backs(world); }      // notes: train id -> { x, y (where it was), circle, held, still (steps) }

  step(w) { if (w.tick % EVERY === 0) this.look(); }

  look() {
    const T = this.world.trains.list, inCircle = new Set(); this.earning.look();
    for (const id of this.notes.keys()) if (!T.has(id)) this.notes.delete(id);
    const circles = this.circles(); for (const c of circles) for (const id of c) inCircle.add(id);
    for (const tr of T.values()) {
      const h = tr.path[tr.path.length - 1]; let n = this.notes.get(tr.id);
      if (!n || Math.hypot(h.x - n.x, h.y - n.y) > NEAR) { n = { x: h.x, y: h.y, circle: 0, held: 0, still: 0 }; this.notes.set(tr.id, n); }
      n.circle = Math.max(0, n.circle + (inCircle.has(tr.id) ? EVERY : -EVERY));
      n.still = tr.v === 0 ? n.still + EVERY : 0;
      n.held = tr.behind && T.has(tr.behind) ? n.held + EVERY : 0;
    }
    this.list = [];
    const named = new Set(), note = id => this.notes.get(id);
    for (const c of circles) if (c.every(id => note(id).circle >= CIRCLE)) { this.list.push({ kind: 'circle', ids: c, at: this.middle(c), behind: [] }); c.forEach(id => named.add(id)); }
    for (const [ids, turned, other] of this.earning.pairs()) if (!ids.some(id => named.has(id))) {                // one that stands for good holds the other up; else they send each other back
      const o = T.get(other), stands = o.hold || (this.world.orders.idle(o) && o.v === 0); this.list.push({ kind: stands ? 'held' : 'shuttle', ids: stands ? [other] : ids, at: this.middle(stands ? [other] : ids), behind: stands ? [turned] : [] }); ids.forEach(id => named.add(id));
    }
    const cold = [...T.values()].filter(tr => tr.nocoal && !named.has(tr.id) && this.world.tick - tr.nocoal >= COLD && (tr.rescue?.coal || this.world.coaling.waits(tr))).map(tr => tr.id); if (cold.length) { this.list.push({ kind: 'coal', ids: cold, at: this.middle([cold[0]]), behind: [] }); cold.forEach(id => named.add(id)); }
    for (const tr of T.values()) if (tr.rescue && !named.has(tr.id)) { this.list.push({ kind: 'failed', ids: [tr.id], at: this.middle([tr.id]), behind: [] }); named.add(tr.id); }
    for (const tr of T.values()) if (tr.lost && tr.v === 0 && !tr.hold && !named.has(tr.id) && !this.world.repair.spot(tr)) { this.list.push({ kind: 'lost', ids: [tr.id], at: this.middle([tr.id]), behind: [] }); named.add(tr.id); }
    for (const tr of T.values()) if (this.world.orders.idle(tr) && !canRepair(tr) && !tr.hold && !(tr.broke > 0) && note(tr.id).still >= NOSTOPS && !named.has(tr.id)) { this.list.push({ kind: 'nostops', ids: [tr.id], at: this.middle([tr.id]), behind: [] }); named.add(tr.id); }
    // trains waiting for long: with the alert of the one they wait for, or its own
    for (const tr of T.values()) {
      if (named.has(tr.id) || note(tr.id).held < HELD || inCircle.has(tr.id)) continue;
      let o = tr; for (let n = T.size; n-- && T.has(o.behind) && !named.has(o.id) && !inCircle.has(o.id);) o = T.get(o.behind);
      let a = this.list.find(a => a.ids.includes(o.id));
      if (!a) { if (inCircle.has(o.id) || note(o.id).still < CIRCLE) continue; a = { kind: 'held', ids: [o.id], at: this.middle([o.id]), behind: [] }; this.list.push(a); named.add(o.id); }
      if (!a.ids.includes(tr.id)) a.behind.push(tr.id);
    }
    const told = new Set(this.list.flatMap(a => [...a.ids, ...a.behind]));
    for (const id of told) this.earning.restart(id);      // it is told of already: its month begins when that is over
    for (const tr of T.values()) { const why = !told.has(tr.id) && this.earning.unpaid(tr, note(tr.id).still); if (why) this.list.push({ kind: 'unpaid', ids: [tr.id], at: this.middle([tr.id]), behind: [], ...why }); }
  }

  /** The circles in "waits for": [[train ids, each waiting for the next]], from the lowest id. */
  circles() {
    const T = this.world.trains.list, state = new Map(), out = [];
    for (const start of T.keys()) {
      const way = []; let id = start;
      while (T.has(id) && !state.has(id)) { state.set(id, start); way.push(id); id = T.get(id).hold ? 0 : T.get(id).behind; }
      if (state.get(id) === start && way.includes(id)) { const c = way.slice(way.indexOf(id)), k = c.indexOf(Math.min(...c)); out.push([...c.slice(k), ...c.slice(0, k)]); }
    }
    return out;
  }
  /** Which train of an alert can still get to a free depot, past no other train (its id), or 0: that opens the lock. */
  wayOut(a) {
    const w = this.world;
    for (const id of [...a.ids, ...a.behind]) { const tr = w.trains.list.get(id); if (tr && (tr.v === 0 || a.kind === 'shuttle') && findWay(w, tr, w.orders.goals(tr, 'depot'), { turn: true, avoid: true })) return id; }
    return 0;
  }
  /** The nearest depot that train can get to past no other train (its id), or 0: not the one behind the train it is stuck with. */
  depotOut(tr) {
    const w = this.world; let best = null;
    for (const d of w.stations.depots.values()) { const way = findWay(w, tr, [{ x: d.x, y: d.y, p: d.p }], { turn: true, avoid: true }); if (way && (!best || way.tiles < best.tiles)) best = { id: d.id, tiles: way.tiles }; }
    return best?.id || 0;
  }
  /** The middle of these trains' heads (a tile). */
  middle(ids) {
    const hs = ids.map(id => this.world.trains.list.get(id).path.at(-1)), mid = k => (Math.min(...hs.map(h => h[k])) + Math.max(...hs.map(h => h[k]))) / 2;
    return [Math.round(mid('x')), Math.round(mid('y'))];
  }
}
