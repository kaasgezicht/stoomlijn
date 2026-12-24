// Passengers (FT1, PLAN §2.6, §21.1, §22). Villages make passengers at the stations whose catchment
// touches them: homes × perHouse a day (fewer per home in bigger places), shared equally by those stations, up to a crowd limit per
// platform tile (more simply don't come), more or fewer by the station's rating (ratings.js). A train that calls at a station first lets its riders
// off, then boards the waiting up to its free seats. People have a village they want to go to, one that
// the trains with a route can bring them to (journeys.js): they get on a train that is good for it, change where that
// is shorter and pay for each ride. Where no route leads to another village, and in a train without a
// route (which takes everyone), they go anywhere: riders travel in groups: half of those who
// board get off at the next station, the other half one station later; at the end of a line (the
// track ends before another station, so the train will turn round) everyone gets off, and at one before a loop those who would only ride back. Each pays at the station where they get
// off: fare × the distance as the crow flies from where they boarded (riding back home pays
// nothing, and nobody gets off where they got on) × a speed factor (average speed against refKmh) × 2 in first class, × the pace.
// Seats in first class are filled in proportion to their share of the train's seats.
// Getting off and on takes time at the doors (PLAN §22.6): one passenger at a time (`door` steps) through
// every coach that stands along the platform, first off, then on. Who goes where and what they pay is
// settled when the train stops; `boarding` holds what is still going on, for the wait, panels and pictures.
import { MONEY, STOCK, STATION_CLASSES } from '../data.js';
import { TICKS_PER_DAY, RUN_DT } from '../clock.js';
import { nextPiece, plen, pointBack } from './path.js';
import { TILE } from '../map.js';
import { catchment, stationRect } from './stationnames.js';
import { Journeys, demand } from './journeys.js';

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
export const centre = s => { const [x0, y0, x1, y1] = stationRect(s); return [(x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2]; };

/** The average speed from station a to b after `steps` on the way, as the crow flies. */
export function kmhOf(a, b, steps) { const [ax, ay] = centre(a), [bx, by] = centre(b); return Math.hypot(bx - ax, by - ay) * 16 / Math.max(1, steps * RUN_DT) * 3.6; }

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
    this.world = world; this.journeys = new Journeys(world);
    this.waiting = new Map();      // station id -> { n, acc (a fraction of a passenger), wait (days they have waited, on average), seq (how many came), to: Map village id -> how many of the n go there (the others: anywhere) }
    this.riders = new Map();       // train id -> [{ n, f (in first class), from (station id), t (tick boarded), stops (left), to (village id, or null: anywhere) }]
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
    for (const [id, vs] of serves) this.rates.set(id, vs.reduce((r, v) => r + demand(v) * P.perHouse / share.get(v.id), 0));
    this.version = st.version; this.serves = serves;
    return this.rates;
  }
  /** The villages of each station: station id -> [village]. */
  servesNow() { this.ratesNow(); return this.serves; }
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
        if (w.stations.stationAt(Math.floor(X / TILE), Math.floor(Y / TILE))?.id === s.id) for (let n = 0; n < (kind.doors || 1); n++) out.push(i);     // a long coach has doors at both ends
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
    const per = SPAWN_EVERY / TICKS_PER_DAY, net = this.journeys.now();
    for (const id of this.ratesNow().keys()) {
      const rate = this.rateAt(id); if (!rate) continue;
      const s = st.list.get(id), q = this.queue(id);
      for (const v of q.to.keys()) if (!this.journeys.reach(id, v, net)) q.to.delete(v);      // no train goes there any more: anywhere, then
      q.acc += rate * per;
      const k = Math.floor(q.acc);
      q.acc -= k;
      const come = Math.min(k, Math.max(0, crowdCap(s) - q.n)); q.wait += per;           // (people who change trains always find a place)
      for (let i = 0; i < come; i++) this.join(q, 1, this.journeys.pick(id, q.seq++, net));
      if (!q.n) q.wait = 0;
    }
  }
  /** The people waiting at station id, tidied: never more with a place to go to than there are. */
  queue(id) {
    let q = this.waiting.get(id); if (!q) this.waiting.set(id, q = { n: 0, acc: 0 });
    q.wait ||= 0; q.seq ||= 0; q.to ||= new Map();
    let left = q.n; for (const [v, n] of q.to) { const m = Math.min(n, left); left -= m; if (m) q.to.set(v, m); else q.to.delete(v); }
    return q;
  }
  /** n more people wait, for village v (null: anywhere). */
  join(q, n, v) { q.wait = q.wait * q.n / (q.n + n); q.n += n; if (v !== null) q.to.set(v, (q.to.get(v) || 0) + n); }
  /** Up to `room` people get on, of those a train is good for: [[village or null, how many]], shared out fairly. */
  take(q, room, good) {
    let free = q.n; for (const n of q.to.values()) free -= n;
    const who = [[null, free], ...[...q.to].filter(([v]) => good(v))].filter(e => e[1] > 0), all = who.reduce((s, e) => s + e[1], 0), out = []; let seen = 0, given = 0;
    for (const [v, n] of who) {
      seen += n; const m = all <= room ? n : Math.floor(room * seen / all) - given; given += m; if (m <= 0) continue;
      out.push([v, m]); q.n -= m; if (v !== null) { if (n > m) q.to.set(v, n - m); else q.to.delete(v); }
    }
    return out;
  }
  /** Where people are going, most first: [[village id or null (anywhere), how many]]: those waiting at a station (doors: with those still getting on), or in a train. */
  goingFrom(id, doors = false) {
    const q = this.waiting.get(id), m = new Map(q?.to || []), free = (q?.n || 0) - [...m.values()].reduce((s, n) => s + n, 0); if (free > 0) m.set(null, free);
    if (doors) for (const [k, b] of this.boarding) {
      const e = b.id === id && this.exchange(k); if (!e || !e.on) continue; let seen = 0, given = 0;
      for (const g of this.riders.get(k) || []) if (g.from === id && g.t === b.t) { seen += g.n; const n = Math.round(e.on * seen / b.on) - given; given += n; if (n) m.set(g.to, (m.get(g.to) || 0) + n); }
    }
    return [...m].sort((a, b) => b[1] - a[1]);
  }
  goingIn(id) { const m = new Map(); for (const g of this.riders.get(id) || []) m.set(g.to, (m.get(g.to) || 0) + g.n); return [...m].sort((a, b) => b[1] - a[1]); }

  /**
   * A train calls at station `id`: riders get off and pay, the waiting board (unless board is false).
   * next: the next stop for passengers of a train with a route (null: none, so nobody rides on). Returns { off, on, paid, time (steps it takes at the doors) }.
   */
  call(tr, id, { board = true, next = undefined } = {}) {
    const w = this.world, s = w.stations.list.get(id);
    if (!s) return { off: 0, on: 0, paid: 0, time: 0 };
    const then = next === undefined ? this.nextOn(tr, id) : next, end = !then || then === id;             // the train turns round next: everyone gets off
    if (seatsOf(tr.wagons).all) w.ratings.call(id);
    const J = this.journeys, net = J.now(), own = this.servesNow().get(id) || [], good = v => J.good(tr, tr.at, id, v, net);
    let off = 0, paid = 0, keep = [], change = [];
    for (const g of this.riders.get(tr.id) || []) {
      if (g.from === id && (g.to === null || good(g.to))) { keep.push(g); continue; }      // back where they got on (after turning round): not a stop for them
      const there = g.to !== null && own.some(v => v.id === g.to), on = g.to !== null && !there && J.reach(id, g.to, net);
      if (g.to !== null ? !there && good(g.to) : g.stops > 1 && !end && then !== g.from) { keep.push({ ...g, stops: g.stops - 1 }); continue; }
      off += g.n; if (on) change.push(g); else this.carried += g.n;               // they change here, or have arrived (or no train goes on)
      const from = w.stations.list.get(g.from);
      if (!from) continue;
      const steps = w.tick - g.t, fac = w.money.factor; w.ratings.trip(from.id, id, kmhOf(from, s, steps));
      const got = (g.n - g.f) * fareOf(from, s, steps, false, fac) + g.f * fareOf(from, s, steps, true, fac); paid += got; w.books.trip(from.id, id, got);
    }
    if (paid > 0) w.money.earn(paid, tr.id);
    // board: up to the free seats. Those who go anywhere: half for one stop and half for two
    const seats = seatsOf(tr.wagons), used = keep.reduce((a, g) => a + g.n, 0), q = this.queue(id), room = Math.max(0, seats.all - used);
    const got = !board || next === null || next === id || !room ? [] : this.take(q, room, next === undefined ? () => true : good); let on = 0;
    const first = n => (seats.all ? Math.round(n * seats.first / seats.all) : 0);
    if (next === undefined && got.length) got.splice(0, got.length, [null, got.reduce((s, e) => s + e[1], 0)]);      // a train without a route: anywhere
    for (const [v, m] of got) {
      const f = first(on + m) - first(on); on += m;
      if (v !== null) { keep.push({ n: m, f, from: id, t: w.tick, stops: 1, to: v }); continue; }
      const a = Math.ceil(m / 2), fa = Math.ceil(f / 2);
      keep.push({ n: a, f: fa, from: id, t: w.tick, stops: 1, to: null });
      if (m - a > 0) keep.push({ n: m - a, f: f - fa, from: id, t: w.tick, stops: 2, to: null });
    }
    for (const g of change) this.join(q, g.n, g.to);
    w.villages.served(id, own, off + on); if (off || on) w.books.people(id, on, off);
    keep = keep.filter(g => g.n > 0);
    if (keep.length) this.riders.set(tr.id, keep); else this.riders.delete(tr.id);
    const doors = off || on ? this.doorsAt(tr, s) : [];
    if (doors.length) this.boarding.set(tr.id, { id, off, on, t: w.tick, doors }); else this.boarding.delete(tr.id);
    return { off, on, paid: Math.round(paid), time: doors.length ? Math.ceil((off + on) * P.door / doors.length) : 0 };
  }

  /** The next other station ahead of a train without a route that stands at station id (round a loop it may be the one it came from), or 0 if the track ends first. */
  nextOn(tr, id) {
    const w = this.world; let q = tr.path[tr.path.length - 1];
    for (let d = 0; d < LOOK; d += plen(q)) { q = nextPiece(w, q, tr); if (!q || (w.signals.size && w.signals.barred(q))) return 0; const s = w.stations.stationAt(q.x, q.y); if (s && s.id !== id) return s.id; }
    return 0;
  }

  /** A train got other wagons: riders over the seats get off (unpaid). */
  fit(tr) {
    this.boarding.delete(tr.id); this.journeys.touch();
    const gs = this.riders.get(tr.id); if (!gs) return;
    let room = seatsOf(tr.wagons).all, firstRoom = seatsOf(tr.wagons).first;
    for (const g of gs) { g.n = Math.min(g.n, room); g.f = Math.min(g.f, g.n, firstRoom); room -= g.n; firstRoom -= g.f; }
    const keep = gs.filter(g => g.n > 0);
    if (keep.length) this.riders.set(tr.id, keep); else this.riders.delete(tr.id);
  }

  export() {
    return { carried: this.carried, waiting: [...this.waiting].map(([id, q]) => [id, q.n, q.acc, q.wait || 0, q.seq || 0, [...(q.to || [])]]),
      riders: [...this.riders].map(([id, gs]) => [id, gs.map(g => [g.n, g.f, g.from, g.t, g.stops, g.to])]),
      boarding: [...this.boarding].map(([id, b]) => [id, b.id, b.off, b.on, b.t, b.doors]) };
  }
  import(o) {
    if (!o) return;
    this.carried = o.carried || 0;
    for (const [id, n, acc, wait, seq, to] of o.waiting) this.waiting.set(id, { n, acc, wait, seq, to: new Map(to) });
    for (const [id, gs] of o.riders) this.riders.set(id, gs.map(([n, f, from, t, stops, to]) => ({ n, f, from, t, stops, to })));
    for (const [id, stn, off, on, t, doors] of o.boarding) this.boarding.set(id, { id: stn, off, on, t, doors: [...doors] });
  }
}
