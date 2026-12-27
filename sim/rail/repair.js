// The repair train (PLAN §26.6): any train with a works wagon. The player selects worn track for it;
// it finds its way there, stops with as much of it under the train as it can, and mends piece by
// piece, each taking iron by how worn it is. Without iron it stands and waits. It takes up the line
// while it works. When all is done it goes on with its route, or home to a depot if it has none.
// Per train: gang (the track office may send it: trackoffice.js), sent (0, or it did), job (Map piece key -> [x, y, p]), mending (steps spent on the present piece).
import { STOCK, TRACK } from '../data.js';
import { PIECES } from '../track/bits.js';
import { Wear } from '../track/wear.js';
import { plen } from './path.js';
import { findWay } from './wayfind.js';

const R = TRACK.repair, NEAR = 0.05;
export const canRepair = tr => tr.wagons.some(w => STOCK.wagons[w].works);

export class Repair {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; }

  // ---- the selection ----
  /** The train that has this piece in its job, or null. */
  by(key) { for (const tr of this.world.trains.list.values()) if (tr.job.has(key)) return tr; return null; }
  /** Add a piece to a train's job; it sets out at once. False if there is nothing to mend or it is taken. */
  add(tr, key) {
    const w = this.world; if (!canRepair(tr) || w.wear.of(key) < R.least || this.by(key)) return false;
    const p = key % 12, t = (key - p) / 12;
    tr.job.set(key, [t % w.map.w, Math.floor(t / w.map.w), p]);
    tr.hold = false; tr.sent = 0; if (tr.depotRun === 'stay') tr.depotRun = '';
    w.orders.replan(tr);
    return true;
  }
  /** The repair train to send to these pieces: a free one before one with work before one the player stopped, then the nearest, if it can get there. { tr } or { why: 'train' | 'way' }. */
  nearest(keys) {
    const w = this.world, goals = keys.map(k => { const [x, y, p] = Wear.piece(w, k); return { x, y, p }; }), h = tr => tr.path[tr.path.length - 1], far = tr => Math.min(...goals.map(g => Math.hypot(h(tr).x - g.x, h(tr).y - g.y)));
    const all = [...w.trains.list.values()].filter(tr => canRepair(tr) && !tr.drive && !tr.broke && !tr.limp).map(tr => ({ tr, busy: tr.hold && !w.trains.inDepot(tr) ? 2 : tr.job.size ? 1 : 0, d: far(tr) })).sort((a, b) => a.busy - b.busy || a.d - b.d || a.tr.id - b.tr.id);
    const go = all.find(({ tr }) => findWay(w, tr, goals, { turn: tr.v === 0 })); return go ? { tr: go.tr } : { why: all.length ? 'way' : 'train' };
  }
  drop(tr, key) { if (tr.job.delete(key)) this.ended(tr); }
  clear(tr) { if (tr.job.size) { tr.job.clear(); this.ended(tr); } }
  /** Iron (t) a piece, or a whole job, takes now. */
  iron(key) { return this.world.wear.of(key) * PIECES[key % 12].len * R.iron * this.world.money.costs; }
  need(tr) { let t = 0; for (const k of tr.job.keys()) t += this.iron(k); return t; }
  /** Something came off the job: plan again; all done and no route: home. */
  ended(tr) { tr.mending = 0; if (!tr.job.size) tr.sent = 0; if (!tr.job.size && !tr.orders.length && !tr.depotRun) tr.depotRun = 'stay'; this.world.orders.replan(tr); }
  /** Lifted track is off the job. */
  prune(tr) {
    const n = tr.job.size;
    for (const [k, [x, y, p]] of tr.job) if (!(this.world.track.bitsAt(x, y) & (1 << p))) tr.job.delete(k);
    if (n && !tr.job.size) this.ended(tr);
  }

  // ---- the work ----
  /** The job's pieces under the train, rear first: [{ key, back }] (back: where the piece starts, behind the head). */
  under(tr) {
    const out = []; let back = tr.d;
    for (let i = tr.path.length - 1; i >= 0; i--) {
      const q = tr.path[i], L = plen(q), key = this.world.trains.key(q.x, q.y, q.p);
      if (back - L > tr.len) break;
      if (tr.job.has(key) && Math.min(back, tr.len) - Math.max(back - L, 0) > 0.1) out.unshift({ key, back });
      if (i) back += plen(tr.path[i - 1]);
    }
    return out;
  }
  /** Tiles ahead where the train should stop to work, or Infinity. pieces: from claims.js ahead(). */
  target(tr, pieces, brake) {
    if (!tr.job.size || tr.depotRun) return Infinity;        // on its way to a depot it mends nothing
    const has = ({ q }) => tr.job.has(this.world.trains.key(q.x, q.y, q.p)), rear = this.under(tr)[0], first = pieces.find(a => a.at > 0 && has(a));
    if (!rear && !first) return Infinity;
    const limit = (rear ? -rear.back : first.at) + tr.len;
    let end = 0;
    for (const a of pieces) if (a.at < limit - NEAR && has(a)) end = Math.max(end, a.at + plen(a.q));
    if (end > NEAR * 2) return Math.max(0, Math.min(end, limit) - NEAR);
    return (tr.v * tr.v) / (2 * brake) / 16;                 // only behind the head: stop as soon as it can
  }
  /** One step of a standing train: true while it is busy (or waits for iron). */
  work(tr) {
    const c = tr.job.size && !tr.depotRun ? this.under(tr)[0] : null;
    if (!c) return false;
    const bill = { iron: this.iron(c.key) };
    if (this.world.stores.short(bill)) return true;
    if (++tr.mending < R.steps) return true;
    this.world.stores.take(bill); this.world.wear.set(c.key, 0); this.world.office.mended++;
    tr.mending = 0; tr.job.delete(c.key);
    if (this.under(tr).length) return true;
    this.ended(tr);
    return true;
  }
  /** What a train with a job is doing: 'iron' (none), 'work', 'way', or null. */
  state(tr) {
    if (!tr.job.size) return null;
    const c = tr.v === 0 && !tr.depotRun && this.under(tr)[0];
    return !c ? 'way' : this.world.stores.short({ iron: this.iron(c.key) }) ? 'iron' : 'work';
  }
}
