// The company's money (FT1, PLAN §1, §21.1, §22): cash, one loan, and the books. Building and
// buying need the cash in hand (`pay` refuses otherwise; the game never ends: running costs and
// interest may take cash below zero, and then nothing can be built until fares bring it back).
// Every change of cash goes through `book`, by kind, so income − costs = change in cash always
// holds (a test checks it over a long run). The books keep this month, last month and all time;
// trains keep their own (this year, last year). The pace (Normal, Long game) scales what
// comes in and running costs; the New game sliders scale income (`factor`: money and goods) and every
// price (`costs`). Pop-ups ("+£24" over a train) are queued for the renderer, not saved.
import { MONEY, STOCK } from './data.js';
import { TICKS_PER_DAY, TICKS_PER_MONTH, TICKS_PER_YEAR, MONTHS_PER_YEAR } from './clock.js';

export const KINDS = ['fares', 'freight', 'running', 'upkeep', 'market', 'interest', 'build', 'trains', 'rewards'];
/** The difficulty these rules are (money.json `levels`), or 'custom'. */
export const levelOf = r => Object.keys(MONEY.levels).find(k => RULES.every(q => MONEY.levels[k][q] === r[q])) || 'custom';
export const PACES = Object.keys(MONEY.paces), RULES = ['income', 'costs'];
/** What a rule slider's value multiplies by (5: 1). */
export const ruleFactor = v => 2 ** ((v - MONEY.rules.base) / MONEY.rules.double);
const rule = v => (Number.isInteger(v) && v >= 0 && v <= MONEY.rules.max ? v : MONEY.rules.base);
const empty = () => Object.fromEntries(KINDS.map(k => [k, 0]));
const POPUPS = 40;

/** Running cost of a train a day at pace 1. */
export const runningOf = (loco, wagons) => STOCK.locos[loco].running + wagons.reduce((s, w) => s + STOCK.wagons[w].running, 0);

export class Money {
  /** @param {import('./world.js').World} world */
  constructor(world, pace = 'normal', rules = {}) {
    this.world = world;
    this.pace = MONEY.paces[pace] ? pace : 'normal';
    this.rules = { income: rule(rules.income), costs: rule(rules.costs) };
    this.cash = MONEY.start;
    this.loan = 0;
    this.month = empty(); this.last = empty(); this.total = empty();
    this.trains = new Map();          // train id -> { year: { income, costs }, last: { income, costs } }
    this.popups = [];                 // { train, amount, tick, goods } for the renderer (not saved)
  }

  /** Times what comes in: fares, freight, goods delivered. */
  get factor() { return MONEY.paces[this.pace] * ruleFactor(this.rules.income); }
  /** Times what things cost: building, trains, overhauls, coal burnt (money and goods). */
  get pacing() { return MONEY.paces[this.pace]; }         // wear of the track goes with it
  get costs() { return ruleFactor(this.rules.costs); }
  /** The most the bank lends: more when everything is dearer. */
  get loanMax() { return Math.round(MONEY.loanMax * Math.max(1, this.costs) / MONEY.loanStep) * MONEY.loanStep; }
  cost(n) { return Math.round(n * this.costs); }
  /** Can the company pay this now? (A refund always can.) */
  can(amount) { return amount <= 0 || amount <= this.cash; }

  /** Add to cash (+ income, − cost) under a kind, and to a train's own books if given. */
  book(kind, amount, train = 0) {
    amount = Math.round(amount);
    if (!amount) return;
    this.cash += amount;
    this.month[kind] += amount; this.total[kind] += amount;
    if (train) {
      const t = this.trainBooks(train);
      if (amount > 0) t.year.income += amount; else t.year.costs -= amount;
      this.world.books.train(train, amount);
    }
  }
  /** Spend if the cash is there: true when paid. */
  pay(amount, kind, train = 0) {
    if (!this.can(amount)) return false;
    this.book(kind, -amount, train);
    return true;
  }
  /** Fares, or pay for goods (kind 'freight'; goods: [what, tonnes] that went into the stores), a train earned at a station. */
  earn(amount, train, kind = 'fares', goods = null) {
    amount = Math.round(amount);
    if (amount <= 0 && !goods) return;
    this.book(kind, amount, train); this.world.stuck.earning.paid.set(train, this.world.tick);
    this.popups.push({ train, amount, tick: this.world.tick, goods });
    if (this.popups.length > POPUPS) this.popups.shift();
  }
  trainBooks(id) {
    let t = this.trains.get(id);
    if (!t) { t = { year: { income: 0, costs: 0 }, last: { income: 0, costs: 0 } }; this.trains.set(id, t); }
    return t;
  }

  // ---- the loan ----
  /** Borrow one step (or what is left under the limit). Returns the amount borrowed. */
  borrow(n = MONEY.loanStep) {
    n = Math.min(n, this.loanMax - this.loan);
    if (n <= 0) return 0;
    this.loan += n; this.cash += n;
    return n;
  }
  /** Pay back one step of the loan (as much as the cash allows). Returns the amount repaid. */
  repay(n = MONEY.loanStep) {
    n = Math.min(n, this.loan, Math.max(0, this.cash));
    if (n <= 0) return 0;
    this.loan -= n; this.cash -= n;
    return n;
  }

  /** Every step: running costs each day, interest each month, the books roll over. */
  step(w) {
    const t = w.tick;
    if (t % TICKS_PER_DAY) return;
    for (const tr of w.trains.list.values()) this.book('running', -runningOf(tr.loco, tr.wagons) * MONEY.paces[this.pace] * this.costs, tr.id);
    for (const id of this.trains.keys()) if (!w.trains.get(id)) this.trains.delete(id);
    if (t % TICKS_PER_MONTH) return;
    this.book('interest', -this.loan * MONEY.interest / MONTHS_PER_YEAR);
    w.books.month();
    this.last = this.month; this.month = empty();
    if (t % TICKS_PER_YEAR) return;
    for (const b of this.trains.values()) { b.last = b.year; b.year = { income: 0, costs: 0 }; }
  }

  export() {
    return { pace: this.pace, rules: this.rules, cash: this.world.real?.cash ?? this.cash, loan: this.loan, month: this.month, last: this.last, total: this.total,
      trains: [...this.trains].map(([id, b]) => [id, b.year.income, b.year.costs, b.last.income, b.last.costs]) };
  }
  import(o) {
    if (!o) return;
    const num = v => { if (!Number.isFinite(v)) throw new Error('a sum is not a number'); return v; };
    const books = b => Object.fromEntries(KINDS.map(k => [k, num(b?.[k] ?? 0)]));
    this.pace = MONEY.paces[o.pace] ? o.pace : 'normal';
    this.rules = { income: rule(o.rules?.income), costs: rule(o.rules?.costs) };
    this.cash = num(o.cash); this.loan = num(o.loan);
    this.month = books(o.month); this.last = books(o.last); this.total = books(o.total);
    this.trains = new Map(o.trains.map(([id, yi, yc, li, lc]) => [id, { year: { income: yi, costs: yc }, last: { income: li, costs: lc } }]));
  }
}
