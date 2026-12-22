// The travelling gantry crane of a wood station (PLAN §3, §23). It runs on a runway along the
// station, its bridge spanning the track and the yard. Its pose: a (tiles along the station from
// its start), c (tiles across from the track's middle towards the yard), z (height of the bottom
// of the bundle in the grab above the track, world units), g (grab: 0 open, 1 closed), carry.
// It works one bundle at a time through a list of moves, one axis each (travel, trolley, hoist,
// grab), timed in steps; a bundle changes hands only when the grab closes or opens on it, so what
// a wagon holds is exactly what the crane put there (on screen or not). At a sawmill it loads
// timber wagons from the log piles; at a wood workshop it unloads them onto the yard piles, and
// each bundle is paid when it lands (tonnes × distance as the crow flies × a speed factor × pace).
// A train that calls is held until its wagons under the runway are full (sawmill) or empty
// (workshop), or until it has waited CARGO.wait steps for logs or yard room; then it goes on. A longer train draws forward
// for its next wagons (drawup.js).
import { CARGO, STOCK } from '../data.js';
import { baysOf, bayReach, bundleAt, bundlesOn } from './bays.js';
import { drawFor, drawUp, drawing, wagonsBack } from './drawup.js';
import { pointBack } from './path.js';
import { stationRect } from './stationnames.js';
import { RUN_DT } from '../clock.js';
import { kmhOf } from './passengers.js';

export const GEO = { carryZ: 27, restZ: 31, deckZ: 6.2, bundleH: 4.4 };
const SPEED = { a: 0.24, c: 0.12, z: 2.4 }, GRAB = 7, SETTLE = 2;   // per step: tiles, tiles, units; grab steps; pause after a move
const RELEASE_WAIT = 15;

/** Steps for a move of one axis by d. */
const stepsFor = (k, d, f = 1) => Math.max(4, Math.ceil((k === 'g' ? GRAB : Math.max(4, Math.ceil(Math.abs(d) / SPEED[k]) + SETTLE)) / f));       // f: the faster machinery (upgrades.js)

/** Yard pile slots of a wood station: [{ a, c }] (slot k holds bundles k·pileMax upwards). */
export function slotsOf(world, s, ind) {
  const site = world.map.sites.industries.find(i => i.id === ind.id), rows = CARGO[ind.type].rows, out = [];
  const [x0, y0, x1, y1] = site.track, a0 = s.axis ? s.y : s.x, lo = (s.axis ? y0 : x0) - a0, hi = (s.axis ? y1 : x1) - a0;
  for (let r = 0; r < rows; r++) for (let i = Math.max(0, lo); i <= Math.min(s.len - 1, hi); i++) out.push({ a: i + 0.5, c: 1 + r });
  return out;
}
/** Bundles on each slot for a number of bundles in the yard. */
export const pileOf = (n, k) => Math.max(0, Math.min(CARGO.pileMax, n - k * CARGO.pileMax));

export class Gantries {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.cranes = new Map();       // station id -> crane
    this.loads = new Map();        // train id -> [{ t, from, tick, k } per wagon] (k: 'coal' or 'iron' in a hopper, bulk.js)
  }

  crane(s) {
    let k = this.cranes.get(s.id);
    if (!k) { k = { a: s.len / 2, c: 1, z: GEO.restZ, g: 0, carry: null, moves: [], mi: 0, mt: 0, m0: 0, train: 0, wait: 0 }; this.cranes.set(s.id, k); }
    return k;
  }
  /** A train's wagon loads (made on first use). */
  loadsOf(tr) {
    let l = this.loads.get(tr.id);
    if (!l || l.length !== tr.wagons.length) { l = tr.wagons.map(() => ({ t: 0, from: 0, tick: 0, k: '' })); this.loads.set(tr.id, l); }
    return l;
  }
  /** Tonnes of goods on a train (all, or of one kind of wagon: 'wood', 'bulk'). */
  onBoard(tr, cargo = null) { return (this.loads.get(tr.id) || []).reduce((s, l, i) => s + (!cargo || STOCK.wagons[tr.wagons[i]].cargo === cargo ? l.t : 0), 0); }
  forget(id) { this.loads.delete(id); }
  industryOf(s) { return this.world.industries.get(s.ind); }

  /** Wagons for a cargo of a train standing in station s, under its machinery: [{ wi, a (its middle), at: [of each bay] }]. */
  spots(tr, s, cargo = 'wood') {
    const out = [], track = this.world.track;
    wagonsBack(tr).forEach(({ wi, back }) => {
      if (STOCK.wagons[tr.wagons[wi]].cargo !== cargo) return;
      const spec = STOCK.wagons[tr.wagons[wi]], edge = 0.3 + bayReach(spec), along = b => { const [X, Y] = pointBack(track, tr, b); return [(s.axis ? Y : X) / 16 - (s.axis ? s.y : s.x), (s.axis ? X : Y) / 16 - (s.axis ? s.x : s.y) - 0.5]; };
      const [a, across] = along(back);
      if (a > edge && a < s.len - edge && Math.abs(across) < 0.3) out.push({ wi, a, at: baysOf(spec).map(o => (o ? along(back + (tr.flip ? o : -o))[0] : a)) });
    });
    return out;
  }

  /** The timber wagons of train tr in station s that the crane has work on. */
  work(tr, s) { return this.spots(tr, s).filter(({ wi }) => this.wants(tr, s, wi)); }
  wants(tr, s, wi) {
    const spec = STOCK.wagons[tr.wagons[wi]], l = this.loadsOf(tr)[wi]; if (spec.cargo !== 'wood') return false;
    return this.industryOf(s)?.type === 'sawmill' ? l.t < spec.capacity : l.t > 0;
  }
  /** Nothing to do for it here, neither on the wagons in reach nor on any that would be after drawing forward? */
  idle(tr, s) { return !this.work(tr, s).length && !drawFor(this.world, tr, s, wi => this.wants(tr, s, wi)).d; }

  /** A train calls at wood station s: hold it if the crane has work on it. */
  arrive(tr, s) {
    const ind = this.industryOf(s); if (!ind) return false;
    const k = this.crane(s);
    if ((k.train && k.train !== tr.id) || this.idle(tr, s)) return false;
    tr.load = s.id; k.train = tr.id; k.wait = 0; this.world.ratings.call(s.id);
    return true;
  }

  step(w) {
    for (const [id, k] of this.cranes) {
      const s = w.stations.list.get(id);
      if (!s || s.cls !== 'wood') { this.release(k); this.cranes.delete(id); continue; }
      if (k.mi < k.moves.length) { this.advance(s, k); continue; }
      this.plan(s, k);
    }
  }

  /** One step of the current move; at its end the value is exact and its event happens. */
  advance(s, k) {
    const m = k.moves[k.mi];
    if (k.mt === 0) k.m0 = k[m.k];
    k.mt++;
    if (k.mt < m.n) return;
    k[m.k] = m.to; k.mi++; k.mt = 0;
    if (m.ev) this.event(s, k, m.ev);
    if (k.mi >= k.moves.length) { k.moves = []; k.mi = 0; }
  }

  /** The grab closed (take) or opened (put) on a bundle. */
  event(s, k, ev) {
    const w = this.world, ind = this.industryOf(s), tr = w.trains.list.get(k.train);
    if (ev.what === 'take') {
      if (ev.from === 'pile') { if (w.industries.take(ind)) k.carry = { from: s.id, tick: w.tick }; }
      else if (tr) {
        const l = this.loadsOf(tr)[ev.wi];
        if (l && l.t >= CARGO.bundle) { l.t -= CARGO.bundle; k.carry = { from: l.from, tick: l.tick }; if (l.t <= 0) { l.t = 0; l.from = 0; } }
      }
      if (!k.carry) { k.moves = [...k.moves.slice(0, k.mi), { k: 'g', to: 0, n: stepsFor('g', 0, this.world.upgrades.speed) }, { k: 'z', to: GEO.carryZ, n: stepsFor('z', GEO.carryZ - k.z, this.world.upgrades.speed) }]; k.mi = k.moves.length - 2; }
      return;
    }
    if (!k.carry) return;
    if (ev.to === 'pile') { w.industries.put(ind); this.pay(s, k.carry, tr); }
    else if (tr) {
      const l = this.loadsOf(tr)[ev.wi];
      if (l.t === 0) { l.from = k.carry.from; l.tick = k.carry.tick; }
      l.t += CARGO.bundle;
    } else if (ev.to === 'wagon') w.industries.put(ind);      // the train is gone: back to the yard
    k.carry = null;
  }

  /** A bundle landed in a workshop's yard: wood for the stores, and pay. */
  pay(s, carry, tr) {
    const w = this.world, from = w.stations.list.get(carry.from);
    if (from?.id === s.id) return;
    if (from) w.ratings.trip(from.id, s.id, kmhOf(from, s, w.tick - carry.tick));
    const got = w.stores.deliver('wood', CARGO.bundle), pay = from ? woodPay(from, s, CARGO.bundle, w.tick - carry.tick, w.money.factor) : 0;
    if (from) w.books.trip(from.id, s.id, pay);
    w.money.earn(pay, tr ? tr.id : 0, 'freight', ['wood', got]);
  }

  /** Idle: the next bundle, or let the train go, or go home. */
  plan(s, k) {
    const w = this.world, ind = this.industryOf(s), tr = k.train && w.trains.list.get(k.train);
    if (tr && drawing(tr, s)) return;                       // it brings its next wagons
    if (k.train && (!tr || tr.load !== s.id)) { k.train = 0; if (tr) tr.load = 0; }
    if (!tr || !ind) { this.home(s, k); return; }
    const loads = this.loadsOf(tr), cap = wi => STOCK.wagons[tr.wagons[wi]].capacity, spots = this.spots(tr, s), slots = slotsOf(w, s, ind);
    const n = w.industries.bundles(ind), near = list => list.sort((p, q) => Math.abs(p.a - k.a) - Math.abs(q.a - k.a))[0];
    if (ind.type === 'sawmill') {
      const open = spots.filter(p => loads[p.wi].t + CARGO.bundle <= cap(p.wi));
      if (!open.length) return this.next(s, k, tr);
      if (n < 1) { if (++k.wait > CARGO.wait.load) this.release(k, tr); return; }
      const slot = Math.min(slots.length - 1, Math.ceil(n / CARGO.pileMax) - 1), p = near(open), { bay, level } = bundleAt(STOCK.wagons[tr.wagons[p.wi]], bundlesOn(loads[p.wi].t)), top = pileOf(n, slot);
      k.wait = 0;
      this.job(k, { a: slots[slot].a, c: slots[slot].c, z: (top - 1) * GEO.bundleH, ev: { what: 'take', from: 'pile' } },
        { a: p.at[bay], c: 0, z: GEO.deckZ + level * GEO.bundleH, ev: { what: 'put', to: 'wagon', wi: p.wi } });
    } else {
      const full = spots.filter(p => loads[p.wi].t >= CARGO.bundle);
      if (!full.length) return this.next(s, k, tr);
      if (!w.industries.room(ind)) { if (++k.wait > CARGO.wait.unload) this.release(k, tr); return; }
      const slot = Math.min(slots.length - 1, Math.floor(n / CARGO.pileMax)), p = near(full), { bay, level } = bundleAt(STOCK.wagons[tr.wagons[p.wi]], bundlesOn(loads[p.wi].t) - 1), top = pileOf(n, slot);
      k.wait = 0;
      this.job(k, { a: p.at[bay], c: 0, z: GEO.deckZ + level * GEO.bundleH, ev: { what: 'take', from: 'wagon', wi: p.wi } },
        { a: slots[slot].a, c: slots[slot].c, z: top * GEO.bundleH, ev: { what: 'put', to: 'pile' } });
    }
  }

  /** Moves for one bundle: up, travel, trolley, down, grab; up, trolley, travel, down, release, up. */
  job(k, pick, drop) {
    const mv = [], st = { a: k.a, c: k.c, z: k.z, g: k.g };
    const go = (key, to, ev) => { if (Math.abs(st[key] - to) > 1e-6 || ev) { mv.push({ k: key, to, n: stepsFor(key, to - st[key], this.world.upgrades.speed), ...(ev ? { ev } : {}) }); st[key] = to; } };
    go('z', GEO.carryZ); go('a', pick.a); go('c', pick.c); go('z', pick.z); go('g', 1, pick.ev); go('z', GEO.carryZ);
    go('c', drop.c); go('a', drop.a); go('z', drop.z); go('g', 0, drop.ev); go('z', GEO.carryZ);
    k.moves = mv; k.mi = 0; k.mt = 0;
  }
  /** Back to the middle of the runway over the yard, grab open, hoist up. */
  home(s, k) {
    const to = { a: s.len / 2, c: 1, z: GEO.restZ };
    if (Math.abs(k.a - to.a) + Math.abs(k.c - to.c) + Math.abs(k.z - to.z) + k.g < 1e-6) return;
    const mv = [];
    if (k.g) mv.push({ k: 'g', to: 0, n: stepsFor('g', 0, this.world.upgrades.speed) });
    if (k.z !== GEO.carryZ) mv.push({ k: 'z', to: GEO.carryZ, n: stepsFor('z', GEO.carryZ - k.z, this.world.upgrades.speed) });
    if (k.c !== to.c) mv.push({ k: 'c', to: to.c, n: stepsFor('c', to.c - k.c, this.world.upgrades.speed) });
    if (k.a !== to.a) mv.push({ k: 'a', to: to.a, n: stepsFor('a', to.a - k.a, this.world.upgrades.speed) });
    mv.push({ k: 'z', to: to.z, n: stepsFor('z', to.z - GEO.carryZ, this.world.upgrades.speed) });
    k.moves = mv; k.mi = 0; k.mt = 0;
  }
  /** Done with the wagons in reach: the next ones, or let it go. */
  next(s, k, tr) { k.wait = 0; if (!drawUp(this.world, tr, s, wi => this.wants(tr, s, wi))) this.release(k, tr); }
  release(k, tr = null) {
    if (tr) { tr.load = 0; tr.wait = RELEASE_WAIT; }
    k.train = 0; k.wait = 0;
  }

  /** The crane's pose between steps (f: 0..1 of the next step): { a, c, z, g, carry }. */
  pose(id, f = 0) {
    const k = this.cranes.get(id); if (!k) return null;
    const out = { a: k.a, c: k.c, z: k.z, g: k.g, carry: !!k.carry };
    const m = k.moves[k.mi];
    if (m && k.mt > 0) {
      const u = Math.min(1, (k.mt + f) / Math.max(1, m.n - (m.k === 'g' ? 0 : SETTLE))), e = u * u * (3 - 2 * u);
      out[m.k] = k.m0 + (m.to - k.m0) * e;
    }
    return out;
  }

  export() {
    return { cranes: [...this.cranes].map(([id, k]) => [id, { ...k, moves: k.moves.map(m => ({ ...m })) }]),
      loads: [...this.loads].map(([id, l]) => [id, l.map(x => [x.t, x.from, x.tick, x.k || ''])]) };
  }
  import(o) {
    if (!o) return;
    for (const [id, k] of o.cranes) this.cranes.set(id, { ...k, moves: k.moves.map(m => ({ ...m })) });
    for (const [id, l] of o.loads) this.loads.set(id, l.map(([t, from, tick, k]) => ({ t, from, tick, k: k || '' })));
  }
}

/** What `t` tonnes of a cargo ('wood', 'coal', 'iron') pay from station a to b after `steps` on the way. */
export function haulPay(kind, a, b, t, steps, factor = 1) {
  const W = CARGO[kind], ca = stationRect(a), cb = stationRect(b);
  const dist = Math.hypot((cb[0] + cb[2] - ca[0] - ca[2]) / 2, (cb[1] + cb[3] - ca[1] - ca[3]) / 2);
  const kmh = dist * 16 / Math.max(1, steps * RUN_DT) * 3.6, speed = Math.min(W.speedMax, Math.max(W.speedMin, kmh / W.refKmh));
  return W.pay * t * dist * speed * factor;
}
export const woodPay = (...a) => haulPay('wood', ...a);
