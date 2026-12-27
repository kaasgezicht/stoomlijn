// Water towers and coal stages beside the track (PLAN §47). One stands on a tile next to plain level
// straight track. A train going past stops there by itself when its tank or bunker is low enough
// (data/upkeep.json `lineside.below`), or on every round when its route leads over that piece as a
// via point; it stops with its tender or tanks at the spout, whichever way round it runs. Water is
// free, coal comes from the company's stores (upkeep.js fill). A place whose track was lifted stands
// idle. Its tile carries FLAG.built. Built and undone through builder.js (`lineside`).
// A place: { id, type ('water' | 'coal'), x, y, tx, ty, p (its piece of track) }; by, from, to: the
// train there and the steps it started and ends (for drawing only, not saved).
import { UPKEEP as U, STOCK } from '../data.js';
import { FLAG } from '../map.js';
import { placeBill } from '../stores.js';
import { plen } from './path.js';
import { levelled } from './stationsite.js';

export const PLACES = ['water', 'coal'], SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const L = U.lineside, SCENERY = FLAG.treeMask | FLAG.rockMask;

/** Tiles from the engine's end of a train to where it takes water and coal: the middle of its tender, or of an engine without one. */
export function fillPoint(loco) {
  const [e, t] = STOCK.locos[loco].parts;
  return t ? e.len + STOCK.gap + t.len / 2 : e.len / 2;
}

export class Lineside {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world; this.next = 1;
    this.list = new Map();           // id -> place
    this.tileOf = new Map();         // tile index -> id
    this.pieceOf = new Map();        // piece key -> [ids]
  }
  t(x, y) { return y * this.world.map.w + x; }
  at(x, y) { return this.list.get(this.tileOf.get(this.t(x, y))) || null; }
  keyOf(o) { return this.world.trains.key(o.tx, o.ty, o.p); }

  // ---- placing ----
  free(x, y) {
    const w = this.world, m = w.map;
    return m.inside(x, y) && !w.track.bitsAt(x, y) && !w.stations.blocks(x, y) && !(m.flagsAt(x, y) & (FLAG.water | FLAG.built));
  }
  /** Can the track on (x, y) have one beside it? Its axis (0, 1), or -1. */
  axis(x, y) { const st = this.world.stations; return st.blocks(x, y) ? -1 : st.straight(x, y, 0) ? 0 : st.straight(x, y, 1) ? 1 : -1; }
  /** Where a tap on (x, y), a track tile or one beside it, puts a place: { type, x, y, tx, ty, p, land, cost, bill } or { why }. */
  plan(type, x, y) {
    const w = this.world, m = w.map, own = !!w.track.bitsAt(x, y), spots = [];
    if (type === 'coal' && !w.stages.tool('coalStage')) return { why: 'coalLocked' };
    if (!m.inside(x, y)) return { why: 'lineNoTrack' };
    if (this.at(x, y)) return { why: 'lineTaken' };
    if (own) {
      const p = this.axis(x, y); if (p < 0) return { why: 'linePlain' };
      for (const d of p ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]]) spots.push({ x: x + d[0], y: y + d[1], tx: x, ty: y, p });
    } else for (const [dx, dy] of SIDES) { const p = this.axis(x + dx, y + dy); if (p === (dx ? 1 : 0)) spots.push({ x, y, tx: x + dx, ty: y + dy, p }); }
    if (!spots.length) return { why: 'lineNoTrack' };
    const free = spots.filter(o => this.free(o.x, o.y)); if (!free.length) return { why: 'lineRoom' };
    for (const o of free) {
      const land = levelled(w.stations, [[o.x, o.y]], Math.floor(w.stations.zAt(o.tx, o.ty, o.p) / 4)); if (!land) continue;
      const cost = w.money.cost(L.price[type]), bill = placeBill(L.bill[type], w.money.costs), why = w.money.can(cost) ? w.stores.short(bill) : 'money';
      return { type, ...o, land, cost, bill, ...(why && { why }) };
    }
    return { why: 'lineSteep' };
  }
  /** Build a plan: levels its tile, pays. Returns the place (with `was`, the land before, for undo) or { why }. */
  build(plan) {
    if (plan.why) return plan;
    const w = this.world, m = w.map, { land, cost, bill, ...o } = plan, xy = t => [t % m.w, Math.floor(t / m.w)], had = new Map(land.flags.map(([t, f]) => [t, f])), t = this.t(o.x, o.y);
    if (!had.has(t)) had.set(t, m.flagsAt(o.x, o.y));
    for (const [i, , v] of land.corners) m.setCorner(i % m.vw, Math.floor(i / m.vw), v);
    for (const [k, , g] of land.ground) m.setGround(...xy(k), g);
    for (const [k, , f] of land.flags) m.setFlags(...xy(k), f);
    w.money.book('build', -cost); w.stores.take(bill);
    o.id = this.next++; this.put(o);
    return { ...o, was: { corners: land.corners.map(([i, old]) => [i, old]), flags: [...had], ground: land.ground.map(([k, g]) => [k, g]) } };
  }
  put(o) {
    const m = this.world.map, k = this.keyOf(o);
    this.list.set(o.id, o); this.tileOf.set(this.t(o.x, o.y), o.id); this.pieceOf.set(k, [...(this.pieceOf.get(k) || []), o.id]);
    m.setFlags(o.x, o.y, (m.flagsAt(o.x, o.y) | FLAG.built) & ~SCENERY);
  }
  drop(id) {
    const o = this.list.get(id), m = this.world.map; if (!o) return;
    const k = this.keyOf(o), rest = this.pieceOf.get(k).filter(i => i !== id);
    this.list.delete(id); this.tileOf.delete(this.t(o.x, o.y)); if (rest.length) this.pieceOf.set(k, rest); else this.pieceOf.delete(k);
    m.setFlags(o.x, o.y, m.flagsAt(o.x, o.y) & ~FLAG.built);
  }
  /** Take one away for part of its price. */
  remove(id) {
    const o = this.list.get(id); if (!o) return false;
    this.world.money.book('build', this.world.money.cost(L.price[o.type] * L.refund)); this.world.stores.take(placeBill(L.bill[o.type], this.world.money.costs * L.refund), -1);
    this.drop(id); return true;
  }

  // ---- trains ----
  /** Does a train's route name piece k as a via point? */
  named(tr, k) { return tr.orders.some(o => o.via && this.world.trains.key(...o.via) === k); }
  /** Does train tr take something at place o on its way past? */
  wants(tr, o) {
    if (tr.served === o.id) return false;
    const up = this.world.upkeep, part = o.type === 'water' ? tr.water / up.tankOf(tr) : tr.coal / up.bunkerOf(tr);
    return part < (this.named(tr, this.keyOf(o)) ? L.via : L.below[o.type]) && (o.type === 'water' || up.canFuel(tr) || tr.coal < this.world.coaling.need(tr));
  }
  /** The place a train should stop at next: { at (tiles ahead of the head), id }, or null. pieces: claims.js ahead(). */
  target(tr, pieces) {
    if (!this.list.size) return null;
    const off = tr.flip ? tr.len - fillPoint(tr.loco) : fillPoint(tr.loco); let best = null;
    const look = (q, start) => {
      const ids = this.pieceOf.get(this.world.trains.key(q.x, q.y, q.p)); if (!ids) return;
      const at = start + plen(q) / 2 + off; if (at < least || (best && best.at <= at)) return;
      for (const id of ids) if (this.wants(tr, this.list.get(id))) { best = { at, id }; return; }
    };
    const least = tr.v > 0.5 ? (tr.v * tr.v) / (2.6 * this.world.upgrades.brakeOf(tr)) / 16 - 0.05 : -0.02;       // too late to stop for it now
    let back = tr.d;                                         // what the head has passed already
    for (let i = tr.path.length - 1; i >= 0; i--) { look(tr.path[i], -back); if (i) back += plen(tr.path[i - 1]); }
    for (const { q, at } of pieces) if (at > 0) look(q, at);
    return best;
  }
  /** A train stands at place id: fill up, and wait for it. */
  call(tr, id) {
    const o = this.list.get(id), up = this.world.upkeep; if (!o) return;
    tr.served = id; tr.blocked = 0;
    const t = o.type === 'water' ? up.water(tr) : up.coalAt(tr, `l${id}`, 1);
    if (t < 0.05) return;
    tr.work = o.type; tr.wait = L.base + Math.ceil(t * L.steps[o.type]);
    Object.assign(o, { by: tr.id, from: this.world.tick, to: this.world.tick + tr.wait });
  }
  /** Forget the place a train called at once it has left it. */
  leave(tr) {
    const o = this.list.get(tr.served), k = o && this.keyOf(o);
    if (!o || !tr.path.some(q => this.world.trains.key(q.x, q.y, q.p) === k)) tr.served = 0;
  }

  /** Save v29: [next, [[id, type, x, y, tx, ty, p]]]. */
  export() { return [this.next, [...this.list.values()].map(o => [o.id, o.type, o.x, o.y, o.tx, o.ty, o.p])]; }
  import([next, list]) {
    this.next = next;
    for (const [id, type, x, y, tx, ty, p] of list) {
      if (!PLACES.includes(type) || ![x, y, tx, ty].every(Number.isInteger) || !this.world.map.inside(x, y) || ![0, 1].includes(p)) throw new Error(`lineside place ${id} is damaged`);
      this.put({ id, type, x, y, tx, ty, p });
    }
  }
}
