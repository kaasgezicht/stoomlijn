// Trains (D2): bought at a depot, they run on their own along the track. Physics per step: pulling
// force (tractive effort, then power), weight on gradients, rolling resistance, speed limits of the
// track (bends, switch branches) and of the loco, and braking in time for what lies ahead: a track
// end, a station platform end (each station is called at once per visit, 8 s), another train.
// At a track end a train waits and reverses. Switches are set by hand (`flip`); a train facing a
// switch takes the way it is set, one running through it from a branch passes. Orders, routing and
// signals come later (D3, E1-E2).
// odo (tiles rolled, chimney first = +) only turns the wheels and times the chuffs: not saved.
import { STOCK } from '../data.js';
import { DT } from '../clock.js';
import { otherSide } from '../track/bits.js';
import { plen, advance, reverse, ahead, trim } from './path.js';

export const DWELL = 80, TURN_WAIT = 25, GIVE_UP = 150;   // steps: station stop, wait before reversing, blocked before reversing
const G = 9.81, ROLL = 0.002, GRADE_PER_Q = 0.0125;        // a quarter level per tile reads as a 1.25 % grade
const KMH = 1 / 3.6, TILE_M = 16;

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
    for (const tr of this.list.values()) for (const q of tr.path) this.occ.set(this.key(q.x, q.y, q.p), tr.id);
  }

  // ---- buying and selling ----
  /** Buy a train at a depot. Returns the train or { why }. */
  buy(depotId, loco = 'tank', wagons = ['coach', 'coach']) {
    const st = this.world.stations, d = st.depots.get(depotId);
    if (!d) return { why: 'noDepot' };
    if (!STOCK.locos[loco] || wagons.some(w => !STOCK.wagons[w])) return { why: 'unknown' };
    if (wagons.length > STOCK.maxWagons) return { why: 'tooLong' };
    const parts = partsOf(loco, wagons), len = lengthOf(parts);
    const tr = { id: this.next, name: '', loco, wagons: [...wagons], depot: depotId, len, path: [{ x: d.x, y: d.y, p: d.axis, s: otherSide(d.axis, d.out) }],
      d: 0, v: 0, flip: false, hold: false, wait: 0, turn: false, blocked: 0, station: 0, lastMove: 0, odo: 0 };
    this.refreshOcc();
    if (this.occ.has(this.key(d.x, d.y, d.axis))) return { why: 'depotBusy' };
    const r = advance(this.world, tr, len);
    trim(tr);
    if (r.end && r.moved < len - 1e-6) return { why: 'noRoom' };
    if (tr.path.some(q => this.occ.has(this.key(q.x, q.y, q.p)))) return { why: 'depotBusy' };
    tr.name = `${this.next}`;
    this.next++;
    this.list.set(tr.id, tr);
    this.refreshOcc();
    return tr;
  }
  sell(id) { const ok = this.list.delete(id); this.refreshOcc(); return ok; }
  /** Buy the same train again at its depot. */
  clone(id) { const tr = this.list.get(id); return tr ? this.buy(tr.depot, tr.loco, tr.wagons) : { why: 'noTrain' }; }

  // ---- running ----
  massOf(tr) { return (STOCK.locos[tr.loco].mass + tr.wagons.reduce((s, w) => s + STOCK.wagons[w].mass, 0)) * 1000; }
  speedKmh(tr) { return tr.v / KMH; }
  /** Turn a train round by hand (only when it stands still). */
  turnRound(id) { const tr = this.list.get(id); if (!tr || tr.v > 0.05) return false; reverse(tr); tr.lastMove = 0; tr.blocked = 0; this.refreshOcc(); return true; }

  step() {
    this.refreshOcc();
    for (const tr of this.list.values()) this.run(tr);
    this.refreshOcc();
  }

  /** The speed limit (m/s) of the track under the train and the loco's own. */
  limitHere(tr) {
    let v = STOCK.locos[tr.loco].vmax * KMH;
    for (const q of tr.path) v = Math.min(v, this.trackLimit(q));
    return v;
  }
  trackLimit(q) {
    const g = this.world.graph, e = g.edges.get(g.pieceEdge.get(g.pieceKey(q.x, q.y, q.p)));
    return e && Number.isFinite(e.vmax) ? e.vmax * KMH : Infinity;
  }

  /** What the train must slow for ahead: [{ at (tiles from the head), v (m/s), kind, id }]. */
  targets(tr, brake) {
    const w = this.world, max = (tr.v * tr.v) / (2 * brake) / TILE_M + 3;
    const { pieces, end } = ahead(w, tr, max), out = [];
    if (end < Infinity) out.push({ at: end - 0.05, v: 0, kind: 'end' });
    let stn = null, stnEnd = 0, closed = false;      // the next station to call at: its platform end
    for (const { q, at } of pieces) {
      if (at > 0) {
        const lim = this.trackLimit(q);
        if (lim < Infinity) out.push({ at, v: lim, kind: 'limit' });
        const o = this.occ.get(this.key(q.x, q.y, q.p));
        if (o !== undefined && o !== tr.id) { out.push({ at: at - 0.3, v: 0, kind: 'train', id: o }); break; }
      }
      const s = w.stations.stationAt(q.x, q.y);
      if (stn) { if (s && s.id === stn.id) stnEnd = at + plen(q); else { closed = true; break; } }
      else if (s && s.id !== tr.station) { stn = s; stnEnd = at + plen(q); }
    }
    if (stn && (closed || end < Infinity)) out.push({ at: Math.min(stnEnd, end) - 0.05, v: 0, kind: 'station', id: stn.id });
    return out;
  }

  run(tr) {
    const spec = STOCK.locos[tr.loco], brake = spec.brake, w = this.world;
    // a station it has wholly left can be called at again
    if (tr.station && !tr.path.some(q => w.stations.stationAt(q.x, q.y)?.id === tr.station)) tr.station = 0;
    if (tr.wait > 0) {
      tr.v = 0; tr.lastMove = 0;
      if (--tr.wait === 0 && tr.turn) { tr.turn = false; reverse(tr); this.refreshOcc(); }
      return;
    }
    const mass = this.massOf(tr), ts = this.targets(tr, brake);
    let allowed = tr.hold ? 0 : this.limitHere(tr), stop = null;
    for (const t of ts) {
      const a = Math.sqrt(t.v * t.v + 2 * brake * Math.max(0, t.at) * TILE_M);
      if (a < allowed) allowed = a;
      if (t.v === 0 && (!stop || t.at < stop.at)) stop = t;
    }
    // forces: pull (effort, then power), gradient under the head, rolling resistance
    const head = tr.path[tr.path.length - 1], l = head.p >= 6 ? 1 : 0;
    const rise = w.track.sideZ(head.x, head.y, otherSide(head.p, head.s), l) - w.track.sideZ(head.x, head.y, head.s, l);
    const grade = rise / plen(head) * GRADE_PER_Q;
    const pull = Math.min(spec.te * 1000, spec.power * 1000 / Math.max(tr.v, 1));
    const resist = mass * G * (grade + ROLL);
    if (tr.v < allowed) tr.v = Math.min(allowed, Math.max(0, tr.v + (pull - resist) / mass * DT));
    else tr.v = Math.max(allowed, tr.v - brake * 2 * DT, 0);
    let dist = tr.v * DT / TILE_M;
    if (stop && dist >= stop.at) { dist = Math.max(0, stop.at); tr.v = 0; }
    const r = dist > 0 ? advance(w, tr, dist) : { moved: 0, end: false };
    tr.lastMove = r.moved;
    tr.odo += tr.flip ? -r.moved : r.moved;                  // tiles the loco has rolled, + = chimney first (wheels, chuffs)
    if (r.end) tr.v = 0;
    if (tr.v === 0 && !tr.hold) this.arrive(tr, stop, r.end);
  }

  /** Standing still: call at the station, turn round at a track end, or wait for the train ahead. */
  arrive(tr, stop, end) {
    if (stop && stop.at > 0.02 && !end) return;              // still pulling away
    const kind = end ? 'end' : stop?.kind;
    if (kind === 'station') { tr.station = stop.id; tr.wait = DWELL; tr.blocked = 0; }
    else if (kind === 'end') { tr.wait = TURN_WAIT; tr.turn = true; tr.blocked = 0; }
    else if (kind === 'train' && ++tr.blocked > GIVE_UP) { tr.blocked = 0; tr.wait = 1; tr.turn = true; }
  }

  export() {
    return { next: this.next, switches: [...this.switches], trains: [...this.list.values()].map(t => ({
      id: t.id, name: t.name, loco: t.loco, wagons: t.wagons, depot: t.depot, path: t.path.map(q => [q.x, q.y, q.p, q.s]), d: t.d, v: t.v,
      flip: t.flip, hold: t.hold, wait: t.wait, turn: t.turn, blocked: t.blocked, station: t.station })) };
  }
  import(o) {
    if (!o) return;
    this.next = o.next;
    this.switches = new Map(o.switches);
    for (const t of o.trains) {
      const len = lengthOf(partsOf(t.loco, t.wagons));
      this.list.set(t.id, { ...t, len, path: t.path.map(([x, y, p, s]) => ({ x, y, p, s })), lastMove: 0, odo: 0 });
    }
    this.refreshOcc();
  }
}

