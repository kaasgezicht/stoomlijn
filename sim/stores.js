// The company's stores (PLAN §26): wood, iron and coal, next to money the only resources. A delivery
// adds to them (wood at a workshop, iron and coal at a factory: `deliver`), on top of the pay.
// Building takes wood and iron, trains and repairs iron, engines coal. What is missing can be bought
// and what is left over sold on the market: a price rises as you buy, falls as you sell, and drifts
// back day by day; selling pays less than buying costs. What is left of the start can't be sold (`free`). Amounts are tonnes. A bill is { wood, iron,
// coal } with what it needs. The New game sliders and the pace scale what comes in and what things
// take (money.js `factor`, `costs`).
import { STORES as D } from './data.js';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from './clock.js';

export const GOODS = ['wood', 'iron', 'coal'], LOTS = D.market.lots, KEEP = 240, LOW = D.low;      // months kept; hardly any left (t)
const each = v => Object.fromEntries(GOODS.map(k => [k, v])), r1 = v => Math.round(v * 10) / 10;

/** What a company starts with: more where everything takes more. */
const startOf = world => Object.fromEntries(Object.entries(D.start).map(([k, n]) => [k, Math.round(n * Math.max(1, world.money.costs))]));
const FLOWS = ['in', 'out', 'bought', 'sold'], fresh = () => Object.fromEntries(FLOWS.map(f => [f, each(0)]));

/** Bills added up: billOf([bill, times], ...), each part rounded to 0.1 t. */
export function billOf(...parts) {
  const out = {};
  for (const [b, n] of parts) for (const k in b) out[k] = (out[k] || 0) + b[k] * n;
  for (const k in out) { out[k] = r1(out[k]); if (!out[k]) delete out[k]; }
  return out;
}

export class Stores {
  /** @param {import('./world.js').World} world */
  constructor(world) {
    this.world = world;
    this.have = startOf(world);
    this.kept = startOf(world);                // the start less all that was used: what is left of it can't be sold (PLAN §118.4)
    this.warned = new Set();                   // of which the player has heard that it runs low
    this.level = each(1);                      // the market's prices, times the base price
    this.autoCoal = true;                      // buy coal when an engine needs it and there is none
    this.month = fresh(); this.last = fresh();   // hauled in, used up, bought, sold
    this.months = [];                          // [{ m (which month, as in books.js), have (at its end), ...FLOWS }], each { wood, iron, coal }, oldest first
  }

  // ---- bills ----
  /** The first thing there is too little of for a bill, or null. */
  short(bill) { return GOODS.find(k => bill[k] > 0 && bill[k] > this.have[k] + 1e-6) || null; }
  /** Take a bill from the stores (times: -1 gives it back). Check `short` first; undoing may leave a debt. */
  take(bill, times = 1) { for (const k in bill) { this.have[k] = Math.round((this.have[k] - bill[k] * times) * 1e6) / 1e6; this.month.out[k] += bill[k] * times; this.use(k, bill[k] * times); } }
  /** n tonnes were used (or came back, undone): the start goes first. */
  use(k, n) { if (!this.world.real) this.kept[k] = Math.round((this.kept[k] - n) * 1e6) / 1e6; }
  /** What may be sold of a kind: all but what is left of the start. */
  free(kind) { return Math.max(0, this.have[kind] - (this.world.real ? 0 : Math.max(0, this.kept[kind]))); }
  /** Goods a train brought: returns the tonnes that go into the stores. */
  deliver(kind, t) {
    const n = t * D.yield[kind] * this.world.money.factor;
    this.have[kind] += n; this.month.in[kind] += n;
    return n;
  }
  /** Coal for an engine (t of its bunker): from the stores, then (autoCoal) the market. Returns what it got. */
  fuel(t, train) {
    const per = this.world.money.costs, own = Math.min(t, Math.max(0, this.have.coal) / per);
    this.have.coal -= own * per; this.month.out.coal += own * per; this.use('coal', own * per);
    let got = own;
    if (this.autoCoal && t - own > 1e-6) {
      const price = this.price('coal'), n = Math.min(t - own, Math.max(0, this.world.money.cash) / price / per);
      if (n > 0) { this.world.money.book('market', -n * per * price, train); this.shift('coal', n * per); this.month.out.coal += n * per; this.month.bought.coal += n * per; got += n; }
    }
    return got;
  }

  // ---- the market ----
  /** £ a tonne to buy now, or what selling pays. */
  price(kind, sell = false) { return D.market.price[kind] * this.level[kind] * (sell ? D.market.sell : 1); }
  /** £ for n tonnes, at the price in the middle of the trade. */
  quote(kind, n, sell = false) { return Math.round(n * D.market.price[kind] * (sell ? D.market.sell : 1) * (this.level[kind] + this.moved(kind, sell ? -n : n)) / 2); }
  moved(kind, n) { return Math.min(D.market.max, Math.max(D.market.min, this.level[kind] * (1 + D.market.move) ** (n / 10))); }
  shift(kind, n) { this.level[kind] = this.moved(kind, n); }
  /** Buy n tonnes. Returns null, or why not. */
  buy(kind, n) {
    if (!this.world.money.pay(this.quote(kind, n), 'market')) return 'money';
    this.have[kind] += n; this.month.bought[kind] += n; this.shift(kind, n);
    return null;
  }
  /** Sell n tonnes. Returns null, or why not. */
  sell(kind, n) {
    if (this.have[kind] < n) return kind;
    if (this.free(kind) < n - 1e-6) return 'kept';
    this.world.money.book('market', this.quote(kind, n, true));
    this.have[kind] -= n; this.month.sold[kind] += n; this.shift(kind, -n);
    return null;
  }

  /** Does kind run low: under a quarter of the start? */
  low(kind) { return this.have[kind] < startOf(this.world)[kind] * D.warn; }
  step(w) {
    if (w.tick % 10 === 0 && !w.real && this.warned.size < GOODS.length) for (const k of GOODS) if (this.low(k)) this.warned.add(k);
    if (w.tick % TICKS_PER_DAY) return;
    for (const k of GOODS) { const l = this.level[k]; this.level[k] = Math.abs(l - 1) < 0.002 ? 1 : l + (1 - l) * D.market.back; }
    if (w.tick % TICKS_PER_MONTH === 0) {
      const tidy = b => Object.fromEntries(GOODS.map(k => [k, r1(b[k])]));
      this.months.push({ m: w.tick / TICKS_PER_MONTH - 1, have: tidy(this.world.real?.have ?? this.have), ...Object.fromEntries(FLOWS.map(f => [f, tidy(this.month[f])])) }); if (this.months.length > KEEP) this.months.shift();
      this.last = this.month; this.month = fresh();
    }
  }

  export() { return { have: this.world.real?.have ?? this.have, level: this.level, autoCoal: this.autoCoal, kept: this.kept, warned: [...this.warned], month: this.month, last: this.last,
    months: this.months.map(e => [e.m, ...['have', ...FLOWS].flatMap(f => GOODS.map(k => e[f][k]))]) }; }
  import(o) {
    const nums = b => Object.fromEntries(GOODS.map(k => { if (!Number.isFinite(b?.[k])) throw new Error(`the ${k} stock is damaged`); return [k, b[k]]; }));
    const book = b => Object.fromEntries(FLOWS.map(f => [f, nums(b[f])])), heads = ['have', ...FLOWS], n = GOODS.length;
    this.have = nums(o.have); this.level = nums(o.level); this.autoCoal = !!o.autoCoal; this.kept = nums(o.kept); this.month = book(o.month); this.last = book(o.last);
    if (!Array.isArray(o.warned) || o.warned.some(k => !GOODS.includes(k))) throw new Error('the stores are damaged'); this.warned = new Set(o.warned);
    if (!Array.isArray(o.months) || o.months.some(e => !Array.isArray(e) || e.length !== 1 + heads.length * n || !e.every(Number.isFinite))) throw new Error('the months of the stores are damaged');
    this.months = o.months.map(e => ({ m: e[0], ...Object.fromEntries(heads.map((f, i) => [f, Object.fromEntries(GOODS.map((k, j) => [k, e[1 + i * n + j]]))])) }));
  }
}

/** The goods a track plan or lifted track is made of: ground pieces by length, spans by type. */
export const trackBill = (len, spans, times = 1) => billOf([D.build.track, len * times], ...spans.map(s => [D.build[s.type] || D.build[s.kind], s.len * times]));
/** The goods for a station class or a depot. */
export const placeBill = (cls, times = 1) => billOf([D.build[cls], times]);
