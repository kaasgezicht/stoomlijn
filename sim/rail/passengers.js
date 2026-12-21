// Passengers (FT1, PLAN §2.6, §21.1, §22). Villages make passengers at the stations whose catchment
// touches them: houses × perHouse a day, shared equally by those stations, up to a crowd limit per
// platform tile (more simply don't come). A train that calls at a station first lets its riders
// off, then boards the waiting up to its free seats. Riders travel in groups: half of those who
// board get off at the next station, the other half one station later; at the end of a line (the
// track ends before another station, so the train will turn round) everyone gets off. Each pays at the station where they get
// off: fare × the distance as the crow flies from where they boarded (riding back home pays
// nothing, and nobody gets off where they got on) × a speed factor (average speed against refKmh) × 2 in first class, × the pace.
// Seats in first class are filled in proportion to their share of the train's seats.
import { MONEY, STOCK, STATION_CLASSES } from '../data.js';
import { TICKS_PER_DAY, DT } from '../clock.js';
import { catchment, stationRect } from './stationnames.js';
import { ahead } from './path.js';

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

/** The fare of one passenger: from station a to b after `steps` on the way, in first class or not. */
export function fareOf(a, b, steps, first, factor = 1) {
  const [ax, ay] = centre(a), [bx, by] = centre(b), dist = Math.hypot(bx - ax, by - ay);
  if (dist < 1) return 0;
  const kmh = dist * 16 / Math.max(1, steps * DT) * 3.6;
  const speed = Math.min(P.speedMax, Math.max(P.speedMin, kmh / P.refKmh));
  return P.fare * dist * speed * (first ? P.firstClass : 1) * factor;
}

export class Passengers {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.waiting = new Map();      // station id -> { n, acc (a fraction of a passenger) }
    this.riders = new Map();       // train id -> [{ n, f (in first class), from (station id), t (tick boarded), stops (left) }]
    this.rates = null;             // station id -> passengers a day (worked out again when stations change)
    this.carried = 0;              // passengers who got off at another station (unlocks the wood station)
    this.key = '';
  }

  /** Passengers a day at each station, from the villages its catchment touches. */
  ratesNow() {
    const st = this.world.stations, key = [...st.list.values()].map(s => `${s.id}:${s.x},${s.y},${s.len},${s.tracks}`).join('|');
    if (this.rates && key === this.key) return this.rates;
    const serves = new Map(), share = new Map();
    for (const s of st.list.values()) {
      const vs = STATION_CLASSES[s.cls].industries ? [] : catchment(this.world, s).villages;
      serves.set(s.id, vs);
      for (const v of vs) share.set(v.id, (share.get(v.id) || 0) + 1);
    }
    this.rates = new Map();
    for (const [id, vs] of serves) this.rates.set(id, vs.reduce((r, v) => r + v.built * P.perHouse / share.get(v.id), 0));
    this.key = key;
    return this.rates;
  }
  rateAt(id) { return this.ratesNow().get(id) || 0; }
  waitingAt(id) { return this.waiting.get(id)?.n || 0; }
  /** Riders on a train: { n, first }. */
  onBoard(id) { let n = 0, f = 0; for (const g of this.riders.get(id) || []) { n += g.n; f += g.f; } return { n, first: f }; }

  step(w) {
    if (w.tick % SPAWN_EVERY) return;
    const st = w.stations;
    for (const id of this.waiting.keys()) if (!st.list.has(id)) this.waiting.delete(id);
    for (const id of this.riders.keys()) if (!w.trains.list.has(id)) this.riders.delete(id);
    const per = SPAWN_EVERY / TICKS_PER_DAY;
    for (const [id, rate] of this.ratesNow()) {
      if (!rate) continue;
      const s = st.list.get(id), q = this.waiting.get(id) || { n: 0, acc: 0 };
      q.acc += rate * per;
      const k = Math.floor(q.acc);
      q.acc -= k;
      q.n = Math.min(crowdCap(s), q.n + k);
      this.waiting.set(id, q);
    }
  }

  /**
   * A train calls at station `id`: riders get off and pay, the waiting board (unless board is false).
   * next: the next stop for passengers of a train with a route (null: none, so nobody rides on). Returns { off, on, paid }.
   */
  call(tr, id, { board = true, next = undefined } = {}) {
    const w = this.world, s = w.stations.list.get(id);
    if (!s) return { off: 0, on: 0, paid: 0 };
    const end = next === undefined ? this.lineEnds(tr, id) : !next || next === id;                     // the train turns round next: everyone gets off
    let off = 0, paid = 0, keep = [];
    for (const g of this.riders.get(tr.id) || []) {
      if (g.from === id) { keep.push(g); continue; }      // back where they got on (after turning round): not a stop for them
      if (g.stops > 1 && !end && next !== g.from) { keep.push({ ...g, stops: g.stops - 1 }); continue; }
      off += g.n; this.carried += g.n;
      const from = w.stations.list.get(g.from);
      if (!from) continue;
      const steps = w.tick - g.t, fac = w.money.factor;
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
    keep = keep.filter(g => g.n > 0);
    if (keep.length) this.riders.set(tr.id, keep); else this.riders.delete(tr.id);
    return { off, on, paid: Math.round(paid) };
  }

  /** Does the track end ahead of a train standing at station id before it reaches another station? */
  lineEnds(tr, id) {
    const w = this.world, { pieces, end } = ahead(w, tr, LOOK);
    if (end === Infinity) return false;
    return !pieces.some(({ q }) => { const s = w.stations.stationAt(q.x, q.y); return s && s.id !== id; });
  }

  /** A train got other wagons: riders over the seats get off (unpaid). */
  fit(tr) {
    const gs = this.riders.get(tr.id); if (!gs) return;
    let room = seatsOf(tr.wagons).all, firstRoom = seatsOf(tr.wagons).first;
    for (const g of gs) { g.n = Math.min(g.n, room); g.f = Math.min(g.f, g.n, firstRoom); room -= g.n; firstRoom -= g.f; }
    const keep = gs.filter(g => g.n > 0);
    if (keep.length) this.riders.set(tr.id, keep); else this.riders.delete(tr.id);
  }

  export() {
    return { carried: this.carried, waiting: [...this.waiting].map(([id, q]) => [id, q.n, q.acc]),
      riders: [...this.riders].map(([id, gs]) => [id, gs.map(g => [g.n, g.f, g.from, g.t, g.stops])]) };
  }
  import(o) {
    if (!o) return;
    this.carried = o.carried || 0;
    for (const [id, n, acc] of o.waiting) this.waiting.set(id, { n, acc });
    for (const [id, gs] of o.riders) this.riders.set(id, gs.map(([n, f, from, t, stops]) => ({ n, f, from, t, stops })));
  }
}
