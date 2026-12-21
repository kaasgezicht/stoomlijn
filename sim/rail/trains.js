// Trains (D2): bought at a depot, they run on their own along the track. Physics per step: pulling
// force (tractive effort, then power), weight on gradients, rolling resistance, speed limits of the
// track (bends, switch branches) and of the loco, and braking in time for what lies ahead: a track
// end, a station platform end (each station is called at once per visit, 8 s), another train.
// At a track end a train waits and reverses. Switches are set by hand (`flip`); a train facing a
// switch takes the way it is set, one running through it from a branch passes. Orders, routing and
// signals come later (D3, E1-E2). Limits besides the track's own: a loco with a tender runs at most
// `tenderFirst` km/h tender first (after reversing); taking a switch or junction off the straight
// is 40 km/h whatever the node (the turn actually taken). A train in a depot can be rebuilt
// (`recompose`). Tiles trains have run over are noted with the step (`rode`): the builder's undo
// stops at track a train has used since it was built (not saved, like the undo list).
// odo (tiles rolled, chimney first = +) only turns the wheels and times the chuffs: not saved.
// Money (FT1): buying pays the price ('money' when the cash isn't there), selling gives it back,
// (an engine for less as it wears), changing wagons pays or refunds the difference; at each station call the passengers get off and on.
// Coal, iron, wear and breakdowns are upkeep.js's; an engine that can't hold a gradient crawls over it.
import { STOCK } from '../data.js';
import { DT } from '../clock.js';
import { otherSide, turn } from '../track/bits.js';
import { SWITCH_KMH } from '../track/graph.js';
import { plen, advance, reverse, ahead, trim } from './path.js';
import { ironOf, fresh } from './upkeep.js';
import { billOf } from '../stores.js';
import { MINES } from './industries.js';
import { isYard } from './yardplan.js';
import { canRepair } from './repair.js';
import { freshOrders, routed, TURN_WAIT } from './orders.js';

export { TURN_WAIT };
export const DWELL = 80, GIVE_UP = 150;   // steps: station stop, blocked before running back (TURN_WAIT: wait before that)
const G = 9.81, ROLL = 0.002, GRADE_PER_Q = 0.0125;        // a quarter level per tile reads as a 1.25 % grade
const KMH = 1 / 3.6, TILE_M = 16, CREEP = 8 * KMH;

/** The cars of a consist, front to back: [{ model, len, loco }]. */
export function partsOf(loco, wagons) {
  const out = STOCK.locos[loco].parts.map(p => ({ ...p, loco: true }));
  for (const w of wagons) for (const p of STOCK.wagons[w].parts) out.push({ ...p, loco: false });
  return out;
}
export const lengthOf = parts => parts.reduce((s, p) => s + p.len, 0) + STOCK.gap * (parts.length - 1);
export const priceOf = (loco, wagons) => STOCK.locos[loco].price + wagons.reduce((s, w) => s + STOCK.wagons[w].price, 0);

export class Trains {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.list = new Map();
    this.switches = new Map();       // `${point id}:${facing end}` -> chosen branch (index into its partners)
    this.next = 1;
    this.occ = new Map();            // piece key -> train id (rebuilt every step)
    this.rode = new Map();           // tile index -> last world tick a train stood on it
  }

  // ---- switches ----
  // A switch is known by its facing end (the piece a train comes from when it has a choice); its
  // setting is the end it sends trains into. Ends are keyed by tile and piece, so the setting does
  // not depend on which side of the point the graph lists first.
  static endKey(e) { return `${e.x},${e.y},${e.p}`; }
  /** The ways on from end i of point pt, in a fixed order. */
  branches(pt, i) { return pt.partners[i].map(j => pt.ends[j]).sort((a, b) => (Trains.endKey(a) < Trains.endKey(b) ? -1 : 1)); }
  /** Index of the set way among branches(pt, i). */
  setIndex(pt, i) { const k = this.switches.get(Trains.endKey(pt.ends[i])); return Math.max(0, this.branches(pt, i).findIndex(e => Trains.endKey(e) === k)); }
  /** The end a train leaving through end i of point pt runs into (null at a track end). */
  way(pt, i) { const bs = this.branches(pt, i); return bs.length ? bs[bs.length > 1 ? this.setIndex(pt, i) : 0] : null; }
  /** Set switch (node, facing end i) to its next way. Refused while a train stands on it. */
  flip(node, i) {
    if (node.ends.some(e => this.occ.has(this.key(e.x, e.y, e.p)))) return false;
    const bs = this.branches(node, i), k = (this.setIndex(node, i) + 1) % bs.length;
    if (k) this.switches.set(Trains.endKey(node.ends[i]), Trains.endKey(bs[k])); else this.switches.delete(Trains.endKey(node.ends[i]));
    return true;
  }
  /** Every switch on the map: [{ node, i (facing end), n, k (set way), to (that end) }]. */
  switchList() {
    const out = [];
    for (const node of this.world.graph.nodes.values()) {
      if (node.kind !== 'switch' && node.kind !== 'junction') continue;
      node.partners.forEach((ps, i) => { if (ps.length > 1) { const k = this.setIndex(node, i); out.push({ node, i, n: ps.length, k, to: this.branches(node, i)[k] }); } });
    }
    return out;
  }

  key(x, y, p) { return (y * this.world.map.w + x) * 12 + p; }
  occupied(x, y) { for (let p = 0; p < 12; p++) if (this.occ.has(this.key(x, y, p))) return true; return false; }
  refreshOcc() {
    this.occ.clear();
    const W = this.world.map.w, tick = this.world.tick;
    for (const tr of this.list.values()) for (const q of tr.path) { this.occ.set(this.key(q.x, q.y, q.p), tr.id); this.rode.set(q.y * W + q.x, tick); }
  }
  /** Has a train been on tile (x, y) at or after `tick`? */
  rodeSince(x, y, tick) { return (this.rode.get(y * this.world.map.w + x) ?? -1) >= tick; }

  /** A routed train comes to a facing switch: set it to its way, unless another train stands on it. */
  setFor(tr, q, n) {
    const k = Trains.endKey(q), to = Trains.endKey(n);
    if (!tr.plan.turns.has(k) || this.switches.get(k) === to) return;
    const o = this.occ.get(this.key(n.x, n.y, n.p));
    if (o === undefined || o === tr.id) this.switches.set(k, to);
  }

  // ---- buying and selling ----
  /** The price of a train and the iron it takes, with the Costs slider. */
  price(loco, wagons) { return this.world.money.cost(priceOf(loco, wagons)); }
  bill(loco, wagons) { return { iron: 0, ...billOf([{ iron: ironOf(loco, wagons) }, this.world.money.costs]) }; }
  /** Buy a train at a depot. Returns the train or { why }. */
  buy(depotId, loco = 'tank', wagons = ['coach', 'coach']) {
    const st = this.world.stations, d = st.depots.get(depotId);
    if (!d) return { why: 'noDepot' };
    if (!STOCK.locos[loco] || wagons.some(w => !STOCK.wagons[w])) return { why: 'unknown' };
    if (wagons.length > STOCK.maxWagons) return { why: 'tooLong' };
    const { money, stores } = this.world, price = this.price(loco, wagons), bill = this.bill(loco, wagons);
    if (money && !money.can(price)) return { why: 'money' };
    if (stores.short(bill)) return { why: 'iron' };
    const tr = this.place({ ...fresh(loco), ...freshOrders(), id: this.next, name: `${this.next}`, loco, wagons: [...wagons], depot: depotId, hold: false }, d);
    if (tr.why) return tr;
    this.next++; stores.take(bill);
    money?.book('trains', -price, tr.id);
    return tr;
  }
  /** Put train `base` on the line out of depot d (its loco on the depot tile). Returns it or { why }. */
  place(base, d) {
    const len = lengthOf(partsOf(base.loco, base.wagons));
    const tr = { ...base, depot: d.id, len, path: [{ x: d.x, y: d.y, p: d.p, s: otherSide(d.p, d.out) }],
      d: 0, v: 0, flip: false, wait: 0, turn: false, blocked: 0, station: 0, calling: false, plan: null, lost: false, lastMove: 0, odo: 0 };
    this.refreshOcc();
    if (this.occ.has(this.key(d.x, d.y, d.p))) return { why: 'depotBusy' };
    const r = advance(this.world, tr, len);
    trim(tr);
    if (r.end && r.moved < len - 1e-6) return { why: 'noRoom' };
    if (tr.path.some(q => this.occ.has(this.key(q.x, q.y, q.p)))) return { why: 'depotBusy' };
    this.list.set(tr.id, tr);
    this.refreshOcc();
    return tr;
  }
  /** The depot a standing train is in (a piece of it on a depot tile), or null. */
  inDepot(tr) {
    if (!tr || tr.v > 0.05) return null;
    for (const q of tr.path) { const d = this.world.stations.depotAt(q.x, q.y); if (d) return d; }
    return null;
  }
  /**
   * Rebuild a train standing in a depot with other wagons (the wagon editor): it is put back on
   * the line out of that depot, loco first. Returns { tr, cost (+ paid, - refunded) } or { why }.
   */
  recompose(id, wagons) {
    const tr = this.list.get(id), d = this.inDepot(tr);
    if (!tr) return { why: 'noTrain' };
    if (!d) return { why: 'notInDepot' };
    if (wagons.some(w => !STOCK.wagons[w])) return { why: 'unknown' };
    if (wagons.length > STOCK.maxWagons) return { why: 'tooLong' };
    const { money, stores } = this.world, cost = this.price(tr.loco, wagons) - this.price(tr.loco, tr.wagons);
    const bill = { iron: this.bill(tr.loco, wagons).iron - this.bill(tr.loco, tr.wagons).iron };
    if (money && !money.can(cost)) return { why: 'money' };
    if (stores.short(bill)) return { why: 'iron' };
    this.list.delete(id);
    const r = this.place({ ...tr, load: 0, wagons: [...wagons] }, d);
    if (r.why) { this.list.set(id, tr); this.refreshOcc(); return r; }
    money?.book('trains', -cost, id); stores.take(bill);
    if (!canRepair(r)) this.world.repair.clear(r);
    this.world.passengers?.fit(r);
    this.world.gantry?.forget(id);
    return { tr: r, cost };
  }
  /** What a train sells for: its price, less what the engine lost by wear. */
  valueOf(tr) { return this.world.money.cost(priceOf(tr.loco, tr.wagons) - STOCK.locos[tr.loco].price * this.world.upkeep.lost(tr)); }
  /** Sell a train that stands in a depot; its iron comes back too. */
  sell(id) {
    const tr = this.list.get(id); if (!tr || !this.inDepot(tr)) return false;
    this.world.money?.book('trains', this.valueOf(tr)); this.world.stores.take(this.bill(tr.loco, tr.wagons), -1);
    this.list.delete(id); this.world.gantry?.forget(id); this.refreshOcc(); return true;
  }
  /** Buy the same train again at its depot, with the same route. */
  clone(id) {
    const tr = this.list.get(id), r = tr ? this.buy(tr.depot, tr.loco, tr.wagons) : { why: 'noTrain' };
    if (r.id) this.world.orders.set(r, tr.orders);
    return r;
  }

  // ---- running ----
  massOf(tr) { return (STOCK.locos[tr.loco].mass + tr.wagons.reduce((s, w) => s + STOCK.wagons[w].mass, 0) + this.world.gantry.onBoard(tr)) * 1000; }
  speedKmh(tr) { return tr.v / KMH; }
  /** Turn a train round by hand (only when it stands still). */
  turnRound(id) { const tr = this.list.get(id); if (!tr || tr.v > 0.05) return false; reverse(tr); tr.lastMove = 0; tr.blocked = 0; this.world.orders.turned(tr); this.refreshOcc(); return true; }

  step() {
    this.refreshOcc();
    for (const tr of this.list.values()) this.run(tr);
    this.refreshOcc();
  }

  /** The train's own top speed now (m/s): the loco's, or its tender-first limit. */
  topSpeed(tr) {
    const spec = STOCK.locos[tr.loco];
    return Math.min(this.world.upkeep.limit(tr), (tr.flip && spec.tenderFirst ? Math.min(spec.vmax, spec.tenderFirst) : spec.vmax) * KMH);
  }
  /** The speed limit (m/s) of the track under the train and the loco's own. */
  limitHere(tr) {
    let v = this.topSpeed(tr);
    tr.path.forEach((q, i) => { v = Math.min(v, this.trackLimit(q)); if (i) v = Math.min(v, this.turnLimit(tr.path[i - 1], q)); });
    return v;
  }
  /** Going from piece q into piece n through a point where more than two ends meet, off the straight: 40 km/h. */
  turnLimit(q, n) {
    const pt = this.world.graph.point(q.x, q.y, otherSide(q.p, q.s), q.p);
    if (pt.ends.length <= 2) return Infinity;
    const i = pt.ends.findIndex(e => e.x === q.x && e.y === q.y && e.p === q.p), j = pt.ends.findIndex(e => e.x === n.x && e.y === n.y && e.p === n.p);
    if (i < 0 || j < 0) return Infinity;
    return turn(pt.ends[i].h, (pt.ends[j].h + 4) % 8) !== 0 ? SWITCH_KMH * KMH : Infinity;
  }
  trackLimit(q) {
    const g = this.world.graph, e = g.edges.get(g.pieceEdge.get(g.pieceKey(q.x, q.y, q.p)));
    return Math.min(e && Number.isFinite(e.vmax) ? e.vmax * KMH : Infinity, this.world.wear.limit(this.key(q.x, q.y, q.p)));
  }

  /** What the train must slow for ahead: [{ at (tiles from the head), v (m/s), kind, id }]. */
  targets(tr, brake) {
    const w = this.world, max = (tr.v * tr.v) / (2 * brake) / TILE_M + 3 + (tr.job.size ? tr.len : 0);
    const { pieces, end } = ahead(w, tr, max), out = [];
    if (end < Infinity) out.push({ at: end - 0.05, v: 0, kind: 'end' });
    const work = w.repair.target(tr, pieces, brake); if (work < Infinity) out.push({ at: Math.min(work, end), v: 0, kind: 'work' });
    let stn = null, stnEnd = 0, closed = false;      // the next station to call at: its platform end
    const route = routed(tr), goal = this.world.orders.goal(tr);
    let prev = null;
    for (const { q, at } of pieces) {
      if (at > 0) {
        if (prev && tr.plan) this.setFor(tr, prev, q);
        const lim = Math.min(this.trackLimit(q), prev ? this.turnLimit(prev, q) : Infinity);
        if (lim < Infinity) out.push({ at, v: lim, kind: 'limit' });
        const o = this.occ.get(this.key(q.x, q.y, q.p));
        if (o !== undefined && o !== tr.id) { out.push({ at: at - 0.3, v: 0, kind: 'train', id: o }); break; }
      }
      const s = w.stations.stationAt(q.x, q.y);
      if (stn) { if (s && s.id === stn.id) stnEnd = at + plen(q); else { closed = true; break; } }
      else if (s && s.id !== tr.station && (!route || s.id === goal)) { stn = s; stnEnd = at + plen(q); }
      prev = q;
    }
    if (stn && (closed || end < Infinity)) out.push({ at: Math.min(stnEnd, end) - 0.05, v: 0, kind: 'station', id: stn.id });
    return out;
  }

  run(tr) {
    const spec = STOCK.locos[tr.loco], brake = spec.brake, w = this.world;
    // a station it has wholly left can be called at again
    if (tr.station && !tr.path.some(q => w.stations.stationAt(q.x, q.y)?.id === tr.station)) tr.station = 0;
    if (tr.load) { tr.v = 0; tr.lastMove = 0; return; }        // held by a yard's machinery (gantry.js, bulk.js)
    if (tr.wait > 0) {
      tr.v = 0; tr.lastMove = 0;
      if (--tr.wait === 0) tr.work = '';
      if (tr.wait === 0 && tr.turn) { tr.turn = false; reverse(tr); w.orders.turned(tr); this.refreshOcc(); }
      return;
    }
    if (tr.broke > 0 && tr.v === 0) { tr.lastMove = 0; w.upkeep.mend(tr); return; }
    if (tr.v === 0 && !tr.hold && w.repair.work(tr)) { tr.lastMove = 0; return; }
    const stay = !tr.hold && routed(tr) && w.orders.hold(tr);
    if (stay && tr.v === 0) { tr.lastMove = 0; return; }
    const mass = this.massOf(tr), ts = this.targets(tr, brake);
    let allowed = tr.hold || stay ? 0 : this.limitHere(tr), stop = null;
    for (const t of ts) {
      const a = Math.sqrt(t.v * t.v + 2 * brake * Math.max(0, t.at - tr.v * DT / TILE_M) * TILE_M);   // where it will be after this step
      if (a < allowed) allowed = a;
      if (t.v === 0 && (!stop || t.at < stop.at)) stop = t;
    }
    // forces: pull (effort, then power), gradient under the head, rolling resistance
    const head = tr.path[tr.path.length - 1], l = head.p >= 6 ? 1 : 0;
    const rise = w.track.sideZ(head.x, head.y, otherSide(head.p, head.s), l) - w.track.sideZ(head.x, head.y, head.s, l);
    const grade = rise / plen(head) * GRADE_PER_Q;
    const pull = Math.min(spec.te * 1000, spec.power * 1000 / Math.max(tr.v, 1));
    const resist = mass * G * (grade + ROLL);
    let force = 0;
    if (tr.v < allowed) {
      const v0 = tr.v;
      tr.v = Math.min(allowed, Math.max(0, v0 + (pull - resist) / mass * DT));
      if (pull <= resist && tr.v < CREEP) tr.v = Math.min(allowed, CREEP, v0 + 0.3 * DT);     // slips, but gets over the hill
      force = Math.min(pull, resist + mass * (tr.v - v0) / DT);
    } else if (tr.v === allowed) force = resist; else tr.v = Math.max(allowed, tr.v - brake * 2 * DT, 0);
    let dist = tr.v * DT / TILE_M;
    if (stop && dist >= stop.at) { dist = Math.max(0, stop.at); tr.v = 0; }
    const was = tr.path[tr.path.length - 1], r = dist > 0 ? advance(w, tr, dist) : { moved: 0, end: false };
    for (let i = tr.path.length - 1; tr.path[i] !== was; i--) w.wear.pass(tr.path[i], mass / 1000);
    tr.lastMove = r.moved;
    tr.odo += tr.flip ? -r.moved : r.moved;                  // tiles the loco has rolled, + = chimney first (wheels, chuffs)
    w.upkeep.ran(tr, force, r.moved);
    if (r.end) tr.v = 0;
    if (tr.v === 0 && !tr.hold && !(tr.broke > 0)) this.arrive(tr, stop, r.end);
  }

  /** Standing still: call at the station, turn round at a track end, or wait for the train ahead. */
  arrive(tr, stop, end) {
    if (stop && stop.at > 0.02 && !end) return;              // still pulling away
    const kind = end ? 'end' : stop?.kind;
    if (kind === 'station') {
      const s = this.world.stations.list.get(stop.id);
      tr.wait = DWELL; tr.calling = routed(tr);
      if (s) this.callAt(tr, s);
    } else if (kind === 'end') {
      tr.wait = TURN_WAIT; tr.turn = true; tr.blocked = 0;
      if (!this.inDepot(tr)) return;
      if (tr.depotRun === 'stay') tr.hold = true;
      tr.depotRun = '';
      this.world.upkeep.depot(tr);
    } else if (kind === 'train') {
      const o = this.list.get(stop.id), busy = routed(tr) && o && (o.v > 0.1 || o.load || o.wait > 0);
      tr.blocked += busy ? 0.1 : 1;                          // patient while the other one is getting on with it
      if (tr.blocked <= GIVE_UP) return;
      tr.blocked = 0;
      if (routed(tr)) this.world.orders.giveUp(tr); else { tr.wait = 1; tr.turn = true; }
    }
  }
  /** Do what there is to do at station s, by the order's mode. */
  callAt(tr, s) {
    const w = this.world, mode = tr.orders[tr.at]?.mode || 'auto', ind = w.industries.get(s.ind);
    tr.station = s.id; tr.blocked = 0;
    w.upkeep.call(tr, s);
    if (mode === 'none') return;
    const loads = ind && (ind.type === 'sawmill' || MINES[ind.type]);
    if (isYard(s.cls)) { if (!(loads && mode === 'unload')) (s.cls === 'wood' ? w.gantry : w.bulk).arrive(tr, s); }
    else w.passengers?.call(tr, s.id, { board: mode !== 'unload', next: tr.orders.length ? w.orders.nextFor(tr) : undefined });
  }

  export() {
    return { next: this.next, switches: [...this.switches], trains: [...this.list.values()].map(t => ({
      id: t.id, name: t.name, loco: t.loco, wagons: t.wagons, depot: t.depot, path: t.path.map(q => [q.x, q.y, q.p, q.s]), d: t.d, v: t.v,
      flip: t.flip, hold: t.hold, wait: t.wait, turn: t.turn, blocked: t.blocked, station: t.station, load: t.load || 0,
      coal: t.coal, wear: t.wear, broke: t.broke, limp: t.limp, auto: t.auto, work: t.work, ...this.world.orders.export(t) })) };
  }
  import(o) {
    if (!o) return;
    this.next = o.next;
    this.switches = new Map(o.switches);
    for (const t of o.trains) {
      const len = lengthOf(partsOf(t.loco, t.wagons));
      this.list.set(t.id, { ...t, len, path: t.path.map(([x, y, p, s]) => ({ x, y, p, s })), lastMove: 0, odo: 0, ...this.world.orders.import(t) });
    }
    this.refreshOcc();
  }
}

