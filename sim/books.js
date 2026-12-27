// The books over time (G3, PLAN §40): at the end of each month the company's cash, loan, value and what came
// in and went out by kind (KINDS of money.js); per train what it earned and cost; per station the people who got on
// and off and its part of what trips earned: half goes to where a trip began, half to where it ended.
// The company's worth: cash less the loan, plus what trains, stations, depots, track and stores would
// bring in. Months are counted from the start of the game (0, 1, ...). Only tells; changes nothing.
import { MONEY, PRICES, UPKEEP } from './data.js';
import { MONTHS_PER_YEAR, TICKS_PER_MONTH } from './clock.js';
import { KINDS } from './money.js';
import { stationCost } from './rail/stationplan.js';

export const KEEP = 240, KEEP_ONE = 24;           // months kept: of the company, of one train or station
const HEAD = ['cash', 'loan', 'value'];
export const STATION = ['on', 'off', 'earned'], TRAIN = ['income', 'costs'];
const push = (list, e, n) => { list.push(e); if (list.length > n) list.shift(); };

export class Books {
  /** @param {import('./world.js').World} world */
  constructor(world) {
    this.world = world;
    this.months = [];                     // [{ m (which month), cash, loan, value (at its end), ...KINDS }]
    this.stations = new Map();            // station id -> { now: [on, off, earned], months: [the same for the months before, oldest first] }
    this.trains = new Map();              // train id -> { now: [income, costs], months }
  }
  one(map, id, n) { let b = map.get(id); if (!b) map.set(id, b = { now: Array(n).fill(0), months: [] }); return b; }
  /** A train earned (or cost: below 0) this much. */
  train(id, amount) { const b = this.one(this.trains, id, 2).now; if (amount > 0) b[0] += amount; else b[1] -= amount; }
  people(id, on, off) { const b = this.one(this.stations, id, 3).now; b[0] += on; b[1] += off; }
  /** A trip from station a to b earned this. */
  trip(a, b, amount) { for (const id of [a, b]) this.one(this.stations, id, 3).now[2] += amount / 2; }

  /** What the company is worth now. */
  value() {
    const w = this.world, m = w.money, st = w.stations; let v = 0;
    for (const s of st.list.values()) v += stationCost(s) * MONEY.refund;
    v = m.cost(v + (st.depots.size * MONEY.depot + [...st.depots.values()].filter(d => d.shed).length * UPKEEP.shed.price) * MONEY.refund + w.track.count * PRICES.track * PRICES.refund);
    for (const tr of w.trains.all()) v += w.trains.valueOf(tr);
    for (const k in w.stores.have) v += w.stores.free(k) * w.stores.price(k, true);
    return Math.round(m.cash - m.loan + v);
  }

  /** A month ends: called by money.js after the last costs were booked. */
  month() {
    const w = this.world, m = w.money;
    push(this.months, { m: w.tick / TICKS_PER_MONTH - 1, cash: m.cash, loan: m.loan, value: this.value(), ...m.month }, KEEP);
    for (const [map, list] of [[this.stations, w.stations.list], [this.trains, new Map(w.trains.all().map(t => [t.id, t]))]]) for (const [id, b] of map) {
      if (!list.has(id)) { map.delete(id); continue; }
      push(b.months, b.now.map(Math.round), KEEP_ONE); b.now = b.now.map(() => 0);
    }
  }
  /** The sum of the last 12 months and this one so far, of a train or station: [...], or null when there is nothing. */
  year(map, id) { const b = map.get(id); return b ? b.months.slice(-MONTHS_PER_YEAR).reduce((s, e) => s.map((v, i) => v + e[i]), b.now) : null; }
  /** Per year, oldest first: [{ year (0, 1, ...), ...KINDS }] with this year so far. */
  years() {
    const out = new Map(), add = (y, b) => { if (!out.has(y)) out.set(y, { year: y, ...Object.fromEntries(KINDS.map(k => [k, 0])) }); const o = out.get(y); for (const k of KINDS) o[k] += b[k]; };
    for (const e of this.months) add(Math.floor(e.m / MONTHS_PER_YEAR), e);
    add(Math.floor(this.world.tick / TICKS_PER_MONTH / MONTHS_PER_YEAR), this.world.money.month); return [...out.values()];
  }

  export() {
    const one = map => [...map].map(([id, b]) => [id, b.now, b.months]);
    return { months: this.months.map(e => [e.m, ...HEAD.map(k => e[k]), ...KINDS.map(k => e[k])]), stations: one(this.stations), trains: one(this.trains) };
  }
  import(o) {
    const row = (e, n) => { if (!Array.isArray(e) || e.length !== n || !e.every(Number.isFinite)) throw new Error('the books are damaged'); return e; };
    this.months = o.months.map(e => { row(e, 1 + HEAD.length + KINDS.length); return Object.fromEntries(['m', ...HEAD, ...KINDS].map((k, i) => [k, e[i]])); });
    for (const [map, list, n] of [[this.stations, o.stations, 3], [this.trains, o.trains, 2]]) for (const [id, now, months] of list) map.set(id, { now: [...row(now, n)], months: months.map(e => row(e, n)) });
  }
}
