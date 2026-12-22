// What people and industries think of a station (F3, PLAN §2.6, §36): a rating of 0-100 %. Every day it
// moves at most `step` points towards what its parts add up to (data/ratings.json: each part 0-1 by its
// good and bad value, times its weight):
// - calls: days between trains that serve it (a running average, or the days since the last one if that is longer)
// - wait: how many days those on the platform have waited, on average
// - speed: how fast people and goods travelled to and from it (km/h as the crow flies, a running average)
// - crowd: how full the platforms are; at a yard that makes goods, how full the yard is
// - class: the grander the better · age: known better the longer it has been served
// It starts at `start` and stays there until the first train calls. At 50 % as many people and goods
// come as there are; at 0 % and 100 % `people` (`goods`) of that less or more (`factor`).
import { RATINGS as C } from '../data.js';
import { TICKS_PER_DAY } from '../clock.js';
import { isYard } from './yardplan.js';
import { MINES } from './industries.js';
import { crowdCap } from './passengers.js';

const P = C.parts, KEEP = 0.7;             // share of the old running average that stays at each new value
const clamp = v => Math.min(1, Math.max(0, v));
/** 0-1: where v lies between a part's bad and good value. */
const score = (part, v) => clamp((v - part.bad) / (part.good - part.bad));
const blend = (old, v) => (old === null ? v : old * KEEP + v * (1 - KEEP));

export class Ratings {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.list = new Map();                 // station id -> { r (0-100), first, last (ticks of its first and latest call), gap (days between calls), kmh (null: not known yet) }
  }
  /** A station's rating, 0-100. */
  of(id) { return this.list.get(id)?.r ?? C.start; }
  /** What passengers (or with goods: an industry's output) are multiplied by. */
  factor(id, goods = false) { return 1 + (this.of(id) - 50) / 50 * (goods ? C.goods : C.people); }
  /** The factor on what an industry makes: that of its best station that has been served. */
  industry(ind) {
    let best = null;
    for (const [id, q] of this.list) if (this.world.stations.list.get(id)?.ind === ind && (best === null || q.r > best)) best = q.r;
    return best === null ? 1 : 1 + (best - 50) / 50 * C.goods;
  }

  /** Its rating moves by d at once (within 0-100; not before its first train). Returns by how much it did. */
  shift(id, d) { const q = this.list.get(id); if (!q) return 0; const r = q.r; q.r = Math.min(100, Math.max(0, r + d)); return q.r - r; }

  /** A train serves station id now. */
  call(id) {
    const now = this.world.tick, q = this.list.get(id);
    if (!q) { this.list.set(id, { r: C.start, first: now, last: now, gap: null, kmh: null }); return; }
    if (now > q.last) q.gap = blend(q.gap, (now - q.last) / TICKS_PER_DAY);
    q.last = now;
  }
  /** Someone or something travelled between two stations at kmh. */
  trip(a, b, kmh) { for (const id of [a, b]) { const q = this.list.get(id); if (q) q.kmh = blend(q.kmh, kmh); } }

  /** How a station does: { part: { v (its value), s (0-1) } }, only the parts that count for it now. */
  parts(s) {
    const w = this.world, q = this.list.get(s.id); if (!q) return {};
    const out = {}, put = (k, v) => { out[k] = { v, s: score(P[k], v) }; };
    put('calls', Math.max(q.gap ?? 0, (w.tick - q.last) / TICKS_PER_DAY));
    if (!isYard(s.cls)) { put('wait', w.passengers.waitAt(s.id)); put('crowd', w.passengers.waitingAt(s.id) / crowdCap(s)); }
    else { const i = w.industries.get(s.ind); if (i && (i.type === 'sawmill' || MINES[i.type])) put('crowd', i.stock / w.industries.cap(i)); }
    if (q.kmh !== null) put('speed', q.kmh);
    out.class = { v: s.cls, s: P.class[s.cls] };
    put('age', (w.tick - q.first) / TICKS_PER_DAY);
    return out;
  }
  /** Where the rating is going, 0-100. */
  target(s) {
    let sum = 0, all = 0; const parts = this.parts(s);
    for (const k in parts) { sum += parts[k].s * P[k].weight; all += P[k].weight; }
    return all ? 100 * sum / all : C.start;
  }
  /** The part that costs it most: its name, or null when nothing much is wrong. */
  weakest(s) {
    let best = null, most = 4; const parts = this.parts(s);
    for (const k in parts) { const lost = (1 - parts[k].s) * P[k].weight; if (k !== 'age' && lost > most) { most = lost; best = k; } }
    return best;
  }

  /** Once a day. */
  day() {
    const st = this.world.stations.list;
    for (const [id, q] of this.list) {
      const s = st.get(id); if (!s) { this.list.delete(id); continue; }
      const d = this.target(s) - q.r; q.r = Math.round((q.r + Math.sign(d) * Math.min(C.step, Math.abs(d))) * 100) / 100;
    }
  }

  export() { return [...this.list].map(([id, q]) => [id, q.r, q.first, q.last, q.gap, q.kmh]); }
  import(o) {
    for (const [id, r, first, last, gap, kmh] of o) {
      if (![r, first, last].every(Number.isFinite) || ![gap, kmh].every(v => v === null || Number.isFinite(v))) throw new Error(`the rating of station ${id} is damaged`);
      this.list.set(id, { r, first, last, gap, kmh });
    }
  }
}
