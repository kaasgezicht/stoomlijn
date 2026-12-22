// Passengers (FT1, PLAN §2.6, §21.1, §22). Villages make passengers at the stations whose catchment
// touches them: homes × perHouse a day (fewer per home in bigger places), shared equally by those stations, up to a crowd limit per
// platform tile (more simply don't come), more or fewer by the station's rating (ratings.js). A train that calls at a station first lets its riders
// off, then boards the waiting up to its free seats. Riders travel in groups: half of those who
// board get off at the next station, the other half one station later; at the end of a line (the
// track ends before another station, so the train will turn round) everyone gets off. Each pays at the station where they get
// off: fare × the distance as the crow flies from where they boarded (riding back home pays
// nothing, and nobody gets off where they got on) × a speed factor (average speed against refKmh) × 2 in first class, × the pace.
// Seats in first class are filled in proportion to their share of the train's seats.
// Getting off and on takes time at the doors (PLAN §22.6): one passenger at a time (`door` steps) through
// every coach that stands along the platform, first off, then on. Who goes where and what they pay is
// settled when the train stops; `boarding` holds what is still going on, for the wait, panels and pictures.
import { MONEY, STOCK, STATION_CLASSES, VILLAGES } from '../data.js';
import { TICKS_PER_DAY, DT } from '../clock.js';
import { pointBack } from './path.js';
import { TILE } from '../map.js';
import { catchment, stationRect } from './stationnames.js';

const P = MONEY.passengers;
export const SPAWN_EVERY = 30;                 // steps between new passengers (10 times a day)
const LOOK = 4000;                             // how far to look for the next station (tiles)

/** Seats of a train: { all, first }. */
export function seatsOf(wagons) {
  let all = 0, first = 0;
  for (const w of wagons) { const s = STOCK.wagons[w]; all += s.seats || 0; if ((s.comfort || 1) > 1) first += s.seats || 0; }
  return { all, first };
}
/** Most passengers that wait at a station. */
export const crowdCap = s => P.crowd * s.len * s.tracks.length;
const centre = s => { const [x0, y0, x1, y1] = stationRect(s); return [(x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2]; };

/** The average speed from station a to b after `steps` on the way, as the crow flies. */
export function kmhOf(a, b, steps) { const [ax, ay] = centre(a), [bx, by] = centre(b); return Math.hypot(bx - ax, by - ay) * 16 / Math.max(1, steps * DT) * 3.6; }

/** The fare of one passenger: from station a to b after `steps` on the way, in first class or not. */
export function fareOf(a, b, steps, first, factor = 1) {
  const [ax, ay] = centre(a), [bx, by] = centre(b), dist = Math.hypot(bx - ax, by - ay);
  if (dist < 1) return 0;
  const kmh = kmhOf(a, b, steps);
  const speed = Math.min(P.speedMax, Math.max(P.speedMin, kmh / P.refKmh));
  return P.fare * dist * speed * (first ? P.firstClass : 1) * factor;
}

export class Passengers {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.waiting = new Map();      // station id -> { n, acc (a fraction of a passenger), wait (days they have waited, on average) }
    this.riders = new Map();       // train id -> [{ n, f (in first class), from (station id), t (tick boarded), stops (left) }]
    this.boarding = new Map();     // train id -> { id (station), off, on, t (tick it began), doors (cars at the platform, 0 = the engine) }
    this.rates = null;             // station id -> passengers a day, and serves: station id -> its villages (worked out again when stations or villages change)
    this.carried = 0;              // passengers who got off at another station (unlocks the wood station)
    this.version = -1;              // stations.js version the rates were worked out for
  }

  /** Passengers a day at each station, from the villages its catchment touches. */
  ratesNow() {
    const st = this.world.stations;
    if (this.rates && st.version === this.version) return this.rates;
    const serves = new Map(), share = new Map();
    for (const s of st.list.values()) {
      const vs = STATION_CLASSES[s.cls].industries ? [] : catchment(this.world, s).villages;
      serves.set(s.id, vs);
      for (const v of vs) share.set(v.id, (share.get(v.id) || 0) + 1);
    }
    this.rates = new Map();
    for (const [id, vs] of serves) this.rates.set(id, vs.reduce((r, v) => r + v.built * VILLAGES.travel[v.level || 0] * P.perHouse / share.get(v.id), 0));
    this.version = st.version; this.serves = serves;
    return this.rates;
  }
  /** Passengers a day that come now: the village's, by the station's rating. */
  rateAt(id) { return (this.ratesNow().get(id) || 0) * this.world.ratings.factor(id); }
  waitAt(id) { return this.waiting.get(id)?.wait || 0; }
  waitingAt(id) { return this.waiting.get(id)?.n || 0; }
  /** Riders on a train: { n, first }. */
  onBoard(id) { let n = 0, f = 0; for (const g of this.riders.get(id) || []) { n += g.n; f += g.f; } return { n, first: f }; }

  /** What still goes on at a train's doors: { id (station), off, on (people to go) }, or null. */
  exchange(id) {
    const b = this.boarding.get(id); if (!b) return null;
    const done = Math.floor((this.world.tick - b.t) * b.doors.length / P.door), off = Math.max(0, b.off - done), on = Math.min(b.on, Math.max(0, b.off + b.on - done));
    return off || on ? { id: b.id, off, on } : null;
  }
  /** People on a platform now: the waiting and those still getting on. */
  standingAt(id) { let n = this.waitingAt(id); for (const k of this.boarding.keys()) { const e = this.exchange(k); if (e?.id === id) n += e.on; } return n; }
  /** People inside a train now: its riders, less those still getting on, and those still getting off. */
  inside(id) { const e = this.exchange(id), n = this.onBoard(id).n; return e ? n - e.on + e.off : n; }
  /** The coaches of a train that stand along station s (car numbers from the engine); the nearest one if none does. */
  doorsAt(tr, s) {
    const w = this.world, out = []; let near = -1, best = Infinity, c = 0, i = 0;
    for (const [kind, parts] of [[null, STOCK.locos[tr.loco].parts], ...tr.wagons.map(k => [STOCK.wagons[k], STOCK.wagons[k].parts])]) for (const p of parts) {
      const mid = c + p.len / 2, back = tr.flip ? tr.len - mid : mid;
      if (kind?.seats) {
        const [X, Y] = pointBack(w.track, tr, back);
        if (w.stations.stationAt(Math.floor(X / TILE), Math.floor(Y / TILE))?.id === s.id) out.push(i);
        if (back < best) { best = back; near = i; }
      }
      c += p.len + STOCK.gap; i++;
    }
    return out.length || near < 0 ? out : [near];
  }

  step(w) {
    if (w.tick % SPAWN_EVERY) return;
    const st = w.stations;
    for (const id of this.waiting.keys()) if (!st.list.has(id)) this.waiting.delete(id);
    for (const id of this.riders.keys()) if (!w.trains.list.has(id)) this.riders.delete(id);
    for (const id of this.boarding.keys()) if (!w.trains.list.has(id) || !this.exchange(id)) this.boarding.delete(id);
    const per = SPAWN_EVERY / TICKS_PER_DAY;
    for (const id of this.ratesNow().keys()) {
      const rate = this.rateAt(id); if (!rate) continue;
      const s = st.list.get(id), q = this.waiting.get(id) || { n: 0, acc: 0, wait: 0 };
      q.acc += rate * per;
      const k = Math.floor(q.acc);
      q.acc -= k;
      const n = Math.min(crowdCap(s), q.n + k); q.wait = n ? ((q.wait || 0) + per) * Math.min(q.n, n) / n : 0; q.n = n;
      this.waiting.set(id, q);
    }
  }

  /**
   * A train calls at station `id`: riders get off and pay, the waiting board (unless board is false).
   * next: the next stop for passengers of a train with a route (null: none, so nobody rides on). Returns { off, on, paid, time (steps it takes at the doors) }.
   */
  call(tr, id, { board = true, next = undefined } = {}) {
    const w = this.world, s = w.stations.list.get(id);
    if (!s) return { off: 0, on: 0, paid: 0, time: 0 };
    const end = next === undefined ? this.lineEnds(tr, id) : !next || next === id;                     // the train turns round next: everyone gets off
    if (seatsOf(tr.wagons).all) w.ratings.call(id);
    let off = 0, paid = 0, keep = [];
    for (const g of this.riders.get(tr.id) || []) {
      if (g.from === id) { keep.push(g); continue; }      // back where they got on (after turning round): not a stop for them
      if (g.stops > 1 && !end && next !== g.from) { keep.push({ ...g, stops: g.stops - 1 }); continue; }
      off += g.n; this.carried += g.n;
      const from = w.stations.list.get(g.from);
      if (!from) continue;
      const steps = w.tick - g.t, fac = w.money.factor; w.ratings.trip(from.id, id, kmhOf(from, s, steps));
      paid += (g.n - g.f) * fareOf(from, s, steps, false, fac) + g.f * fareOf(from, s, steps, true, fac);
    }
    if (paid > 0) w.money.earn(paid, tr.id);
    // board: up to the free seats, half for one stop and half for two
    const seats = seatsOf(tr.wagons), used = keep.reduce((a, g) => a + g.n, 0), q = this.waiting.get(id);
    const on = !board || next === null || next === id ? 0 : Math.min(q?.n || 0, Math.max(0, seats.all - used));
    if (on > 0) {
      q.n -= on;
      const f = seats.all ? Math.round(on * seats.first / seats.all) : 0, a = Math.ceil(on / 2), fa = Math.ceil(f / 2);
      keep.push({ n: a, f: fa, from: id, t: w.tick, stops: 1 });
      if (on - a > 0) keep.push({ n: on - a, f: f - fa, from: id, t: w.tick, stops: 2 });
    }
    this.ratesNow(); w.villages.served(id, this.serves.get(id) || [], off + on);
    keep = keep.filter(g => g.n > 0);
    if (keep.length) this.riders.set(tr.id, keep); else this.riders.delete(tr.id);
    const doors = off || on ? this.doorsAt(tr, s) : [];
    if (doors.length) this.boarding.set(tr.id, { id, off, on, t: w.tick, doors }); else this.boarding.delete(tr.id);
    return { off, on, paid: Math.round(paid), time: doors.length ? Math.ceil((off + on) * P.door / doors.length) : 0 };
  }

  /** Does the track end ahead of a train standing at station id before it reaches another station? */
  lineEnds(tr, id) {
    const w = this.world, { pieces, end } = w.claims.ahead(tr, LOOK);
    if (end === Infinity) return false;
    return !pieces.some(({ q }) => { const s = w.stations.stationAt(q.x, q.y); return s && s.id !== id; });
  }

  /** A train got other wagons: riders over the seats get off (unpaid). */
  fit(tr) {
    this.boarding.delete(tr.id);
    const gs = this.riders.get(tr.id); if (!gs) return;
    let room = seatsOf(tr.wagons).all, firstRoom = seatsOf(tr.wagons).first;
    for (const g of gs) { g.n = Math.min(g.n, room); g.f = Math.min(g.f, g.n, firstRoom); room -= g.n; firstRoom -= g.f; }
    const keep = gs.filter(g => g.n > 0);
    if (keep.length) this.riders.set(tr.id, keep); else this.riders.delete(tr.id);
  }

  export() {
    return { carried: this.carried, waiting: [...this.waiting].map(([id, q]) => [id, q.n, q.acc, q.wait]),
      riders: [...this.riders].map(([id, gs]) => [id, gs.map(g => [g.n, g.f, g.from, g.t, g.stops])]),
      boarding: [...this.boarding].map(([id, b]) => [id, b.id, b.off, b.on, b.t, b.doors]) };
  }
  import(o) {
    if (!o) return;
    this.carried = o.carried || 0;
    for (const [id, n, acc, wait] of o.waiting) this.waiting.set(id, { n, acc, wait });
    for (const [id, gs] of o.riders) this.riders.set(id, gs.map(([n, f, from, t, stops]) => ({ n, f, from, t, stops })));
    for (const [id, stn, off, on, t, doors] of o.boarding) this.boarding.set(id, { id: stn, off, on, t, doors: [...doors] });
  }
}
