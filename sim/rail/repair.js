// Repair trains (PLAN §26.6, §118.5). The player selects worn track for one; it finds its way there and mends piece by piece, each
// taking iron by how worn it is. Without iron it stands and waits. It takes up the line while it works. When all is done it stands still where it is
// (PLAN §122.4); one the track office took from storage goes back there. One in storage comes out when it is given work.
// - The repair engine (STOCK.locos.crane): it stops just before a worn piece, claims it and mends that one, ahead of it, then rolls on over
//   the new track. Worn track it stands on: it first moves off it (offWay), and comes back for it; without room the crew does it by hand, and so what lies under or behind a train that stands in its way.
//   It has no route and no wagons, and gets out of the way of other trains (aside.js).
// - Old saves: any train with a works wagon. It stops with as much of the worn track under it as it can and mends that, rear first; then it goes on with its route.
// Per train: gang (the track office may send it: trackoffice.js), sent (0, or it did), home (the depot it took it from), job (Map piece key -> [x, y, p]), mending (steps spent on the present piece).
import { STOCK, TRACK } from '../data.js';
import { PIECES, otherSide } from '../track/bits.js';
import { Wear } from '../track/wear.js';
import { plen, along, flipPiece, nextPiece } from './path.js';
import { findWay } from './wayfind.js';

const R = TRACK.repair, NEAR = 0.05;
const NEXT = NEAR * 3, OFF = 0.01, ROOM = 0.15, CLOSE = 2, WALK = 12, END = 32; // tiles: how near it stands to what it mends; that count as under it; its tail is clear of it by; how near a train in front of it is, how far its crew walks (beyond), and to the end of a line
/** Is it the repair engine, with the crane? */
export const hasCrane = tr => !!STOCK.locos[tr.loco].works;
export const canRepair = tr => hasCrane(tr) || tr.wagons.some(w => STOCK.wagons[w].works);

export class Repair {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; }

  // ---- the selection ----
  /** The train that has this piece in its job, or null. */
  by(key) { for (const tr of this.world.trains.all()) if (tr.job.has(key)) return tr; return null; }
  /** Add a piece to a train's job; it sets out at once. False if there is nothing to mend or it is taken. */
  add(tr, key) {
    const w = this.world; if (!canRepair(tr) || w.wear.of(key) < R.least || this.by(key)) return false;
    const p = key % 12, t = (key - p) / 12;
    tr.job.set(key, [t % w.map.w, Math.floor(t / w.map.w), p]);
    tr.hold = false; tr.sent = tr.home = 0; if (tr.depotRun === 'stay') { tr.depotRun = ''; tr.depotTo = 0; } if (w.storage.has(tr)) tr.out = true;
    w.orders.replan(tr);
    return true;
  }
  /** The repair train to send to these pieces: a free one before one with work before one the player stopped, then the nearest, if it can get there. { tr } or { why: 'train' | 'way' }. */
  nearest(keys) {
    const w = this.world, goals = keys.map(k => { const [x, y, p] = Wear.piece(w, k); return { x, y, p }; }), h = tr => tr.path[tr.path.length - 1], far = tr => Math.min(...goals.map(g => Math.hypot(h(tr).x - g.x, h(tr).y - g.y)));
    const all = w.trains.all().filter(tr => canRepair(tr) && !tr.drive && !tr.broke && !tr.limp).map(tr => ({ tr, busy: tr.hold && !w.trains.inDepot(tr) ? 2 : tr.job.size ? 1 : 0, d: far(tr) })).sort((a, b) => a.busy - b.busy || a.d - b.d || a.tr.id - b.tr.id);
    const go = all.find(({ tr }) => this.reaches(tr, goals)); return go ? { tr: go.tr } : { why: all.length ? 'way' : 'train' };
  }
  /** Can it get to one of these pieces ([{ x, y, p }]), or does it stand on one? */
  reaches(tr, goals) { return !!findWay(this.world, tr, goals, { turn: tr.v === 0 }) || goals.some(g => tr.path.some(q => q.x === g.x && q.y === g.y && q.p === g.p)); }
  drop(tr, key) { if (tr.job.delete(key)) this.ended(tr); }
  clear(tr) { if (tr.job.size) { tr.job.clear(); this.ended(tr); } }
  /** Iron (t) a piece, or a whole job, takes now. */
  iron(key) { return this.world.wear.of(key) * PIECES[key % 12].len * R.iron * this.world.money.costs; }
  need(tr) { let t = 0; for (const k of tr.job.keys()) t += this.iron(k); return t; }
  /** Something came off the job: plan again; all done: back into storage if the track office took it from there, else it stands still. */
  ended(tr) {
    tr.mending = 0;
    if (!tr.job.size) {
      const w = this.world, h = tr.home; tr.sent = tr.home = 0;
      if (w.storage.has(tr)) tr.out = false; else if (h && !tr.depotRun && w.stations.depots.has(h)) { tr.depotRun = 'stay'; tr.depotTo = h; }
    }
    this.world.orders.replan(tr);
  }
  /** Lifted track is off the job. */
  prune(tr) {
    const n = tr.job.size;
    for (const [k, [x, y, p]] of tr.job) if (!(this.world.track.bitsAt(x, y) & (1 << p))) tr.job.delete(k);
    if (n && !tr.job.size) this.ended(tr);
  }

  // ---- the work ----
  /** The job's pieces under the train, rear first: [{ key, back, L }] (back: where the piece starts, behind the head; L: its length). least: tiles of it that must be. */
  under(tr, least = 0.1) {
    const out = []; let back = tr.d;
    for (let i = tr.path.length - 1; i >= 0; i--) {
      const q = tr.path[i], L = plen(q), key = this.world.trains.key(q.x, q.y, q.p);
      if (back - L > tr.len) break;
      if (tr.job.has(key) && Math.min(back, tr.len) - Math.max(back - L, 0) > least) out.unshift({ key, back, L });
      if (i) back += plen(tr.path[i - 1]);
    }
    return out;
  }
  /** Tiles ahead where the train should stop to work, or Infinity. pieces: from claims.js ahead(). */
  target(tr, pieces, brake) {
    if (!tr.job.size || tr.depotRun) return Infinity;        // on its way to a depot it mends nothing
    if (hasCrane(tr)) { const a = tr.any ? null : pieces.find(a => a.at > -OFF && tr.job.has(this.world.claims.key(a.q))); return a ? Math.max(0, a.at - NEAR) : Infinity; }
    const has = ({ q }) => tr.job.has(this.world.trains.key(q.x, q.y, q.p)), rear = this.under(tr)[0], first = pieces.find(a => a.at > 0 && has(a));
    if (!rear && !first) return Infinity;
    const limit = (rear ? -rear.back : first.at) + tr.len;
    let end = 0;
    for (const a of pieces) if (a.at < limit - NEAR && has(a)) end = Math.max(end, a.at + plen(a.q));
    if (end > NEAR * 2) return Math.max(0, Math.min(end, limit) - NEAR);
    return (tr.v * tr.v) / (2 * brake) / 16;                 // only behind the head: stop as soon as it can
  }
  /** What a standing train mends now: { key, q (the piece ahead of a repair engine), hand (without the crane) }, or null. res: what it has claimed. */
  spot(tr, res = tr.res) {
    if (!tr.job.size || tr.depotRun || tr.v > 0) return null;
    if (!hasCrane(tr)) { const c = this.under(tr)[0]; return c ? { key: c.key, q: null, hand: true } : null; }
    if (tr.any) return null;
    const C = this.world.claims, head = tr.path[tr.path.length - 1], gap = tr.d < OFF ? 0 : plen(head) - tr.d, q = gap > NEXT ? null : tr.d < OFF ? head : nextPiece(this.world, head, tr);
    if (q && tr.job.has(C.key(q)) && res.includes(C.key(q)) && !C.owner(q, tr.id)) return { key: C.key(q), q, hand: false };
    const c = tr.lost ? this.under(tr)[0] : null, k = c ? c.key : this.beyond(tr); return k === null ? null : { key: k, q: null, hand: true };      // it can't get off it, or not past another
  }
  /**
   * A piece of the job that a train standing right in front keeps it from: under that train or past it, as far as the crew walks. On a single line the two could never change places. Its key, or null.
   * At the end of a line they walk further, along a long platform to the buffers: trains that wait there for the line come and go by turns, and there would never be room.
   */
  beyond(tr) {
    const w = this.world; let q = tr.path[tr.path.length - 1], at = plen(q) - tr.d, met = false, far = null;
    while (at < END) {
      q = nextPiece(w, q, tr); if (!q) return far;
      const o = w.trains.list.get(w.claims.owner(q, tr.id)), k = w.claims.key(q); if (o && (o.v > 0 || !(met ||= at < CLOSE))) return null;
      if (tr.job.has(k)) { if (!met) return null; if (at < WALK) return k; far ??= k; } at += plen(q);
    }
    return null;
  }
  /** Where its job leads it: worn track it doesn't stand on. */
  goals(tr) {
    const under = hasCrane(tr) ? new Set(this.under(tr, OFF).map(c => c.key)) : null, out = [];
    for (const [k, [x, y, p]] of tr.job) if (!under?.has(k)) out.push({ x, y, p }); return out;
  }
  /** For a repair engine that stands on worn track with no other it can get to: ahead until it is clear of it, or (turn) the other way round. A way as orders.js follows it, or null. */
  offWay(tr, turn) {
    const u = hasCrane(tr) && tr.v === 0 ? this.under(tr, OFF) : []; if (!u.length) return null;
    const a = u[u.length - 1], on = this.room(tr, tr.path[tr.path.length - 1], tr.d + tr.len - a.back + a.L + ROOM); if (on) return on;
    const { i, t } = along(tr, tr.len), q = flipPiece(tr.path[i]);
    return turn && this.room(tr, q, plen(q) - t + u[0].back + ROOM) ? { turnNow: true, turns: new Map() } : null;
  }
  /** Can its head go on to `far` tiles from the start of piece q, the way it runs? { turns, cut, place (where it then stands) }, or null: a train, a red signal or the end of the track is in between. */
  room(tr, q, far, turns = new Map()) {
    const w = this.world, L = plen(q), sig = w.signals, pt = w.graph.point(q.x, q.y, otherSide(q.p, q.s), q.p), i = pt.ends.findIndex(e => e.x === q.x && e.y === q.y && e.p === q.p), ways = i < 0 ? [] : pt.partners[i].map(j => pt.ends[j]);
    if (far <= L - (ways.length ? 0 : NEAR * 2)) return { turns, cut: true, place: [q.x, q.y, q.p, q.s, far] };
    const set = w.trains.way(pt, i); if (ways.length > 1) ways.sort((a, b) => (b === set) - (a === set));
    for (const e of ways) {
      const n = { x: e.x, y: e.y, p: e.p, s: e.s }; if (w.claims.owner(n, tr.id) || (sig.size && (sig.barred(n) || (sig.at(q)?.kind === 'block' && sig.taken(n, tr.id))))) continue;
      const r = this.room(tr, n, far - L, ways.length > 1 ? new Map([...turns, [`${q.x},${q.y},${q.p}`, `${n.x},${n.y},${n.p}`]]) : turns); if (r) return r;
    }
    return null;
  }
  /** One step of a standing train: true while it is busy (or waits for iron). had: what it had claimed until this step. */
  work(tr, had = tr.res) {
    const c = this.spot(tr, had); if (!c) return false;
    if (c.q) this.world.claims.hold(tr, c.key);
    const bill = { iron: this.iron(c.key) };
    if (this.world.stores.short(bill)) return true;
    if ((tr.mending += this.world.upgrades.mend) < R.steps) return true;
    this.world.stores.take(bill); this.world.wear.set(c.key, 0); this.world.office.mended++;
    tr.mending = 0; tr.job.delete(c.key);
    if (hasCrane(tr) || !this.under(tr).length) this.ended(tr);
    return true;
  }
  /** Where a standing train is in its piece, 0..1; alpha: between the last step and this one. */
  part(tr, alpha = 1) { const n = this.world.upgrades.mend; return Math.max(0, Math.min(1, (tr.mending - (1 - alpha) * n) / (R.steps - n))); }
  /** Seconds of game time a piece takes. */
  get time() { return R.steps / this.world.upgrades.mend / 10; }
  /** What a train with a job is doing: 'iron' (none), 'work', 'way', or null. */
  state(tr) {
    if (!tr.job.size) return null;
    const c = this.spot(tr);
    return !c ? 'way' : this.world.stores.short({ iron: this.iron(c.key) }) ? 'iron' : 'work';
  }
}
