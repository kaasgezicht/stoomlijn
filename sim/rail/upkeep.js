// Fuel and wear (PLAN §21.2, §25, §26). Every engine burns coal by the work it does (force ×
// distance) and fills up from the company's stores (stores.js) in a depot and at every station but a
// halt, when its bunker has room enough; its tank it fills there each time, and beside the track
// (lineside.js). An engine without coal or water crawls. Wear grows with the
// distance run (`life` tiles make 1); past wear.from it breaks down now and then: it stops for repairs, then limps for a while or until it
// stands in a depot. An overhaul in a depot (money and iron, by itself when due unless switched
// off) makes it like new. A worn engine sells for less.
// Per train: coal (t), water (t), wear, broke (steps of repairs left), limp (tiles left), auto, work (what the
// depot is doing, for the panel).
import { STOCK, UPKEEP as U } from '../data.js';
import { billOf } from '../stores.js';

const KMH = 1 / 3.6;
export const ironOf = (loco, wagons) => (loco ? STOCK.locos[loco].iron : 0) + wagons.reduce((s, w) => s + STOCK.wagons[w].iron, 0);
export const bunkerOf = tr => STOCK.locos[tr.loco].bunker, tankOf = tr => STOCK.locos[tr.loco].water;
/** The state a new train starts with. */
export const fresh = loco => ({ coal: STOCK.locos[loco].bunker, water: STOCK.locos[loco].water, served: 0, wear: 0, broke: 0, limp: 0, auto: true, work: '' });
/** An overhaul's price before the Costs slider (Upkeep.price). */
export const overhaulCost = tr => ({ money: Math.round(STOCK.locos[tr.loco].price * U.wear.price), iron: Math.round(STOCK.locos[tr.loco].iron * U.wear.iron) });

export class Upkeep {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
  }

  bunkerOf(tr) { return bunkerOf(tr); }
  tankOf(tr) { return tankOf(tr); }

  // ---- on the road (called by trains.js) ----
  /** The speed an ailing train is held to (m/s), or Infinity. */
  limit(tr) {
    if (tr.broke > 0) return 0;
    return Math.min(tr.coal <= 0 || tr.water <= 0 ? U.crawl * KMH : Infinity, tr.limp > 0 ? U.limp.kmh * KMH : Infinity);
  }
  /** The train moved `tiles` with the engine pulling `force` newtons. */
  ran(tr, force, tiles) {
    if (tiles <= 0) return;
    if (force > 0) { const mj = force * tiles * 16 / 1e6; tr.coal = Math.max(0, tr.coal - mj * U.coal.perMJ); tr.water = Math.max(0, tr.water - mj * U.water.perMJ); }
    tr.wear = Math.min(U.wear.max, tr.wear + tiles / STOCK.locos[tr.loco].life);
    if (tr.limp > 0) { tr.limp = Math.max(0, tr.limp - tiles); return; }
    if (tr.wear > U.wear.from && this.world.rng.next() < (tr.wear - U.wear.from) * U.wear.chance * tiles) { tr.broke = U.limp.repair; tr.limp = U.limp.tiles; }
  }
  /** A broken-down train that stands: one step of the crew's repairs. */
  mend(tr) { tr.broke--; }

  // ---- at a stop ----
  /** Fill the bunker from the company's stores if it is below `part`. Returns the tonnes taken. */
  fill(tr, part) {
    const cap = bunkerOf(tr);
    if (tr.coal >= cap * part) return 0;
    const t = this.world.stores.fuel(cap - tr.coal, tr.id);
    tr.coal += t;
    return t;
  }
  /** Fill the tank. Returns the tonnes taken. */
  water(tr) { const t = tankOf(tr) - tr.water; tr.water += t; return t; }
  /** Is there coal for half a bunker, in the stores or for the cash in hand? */
  canFuel(tr) {
    const { stores, money } = this.world, t = bunkerOf(tr) / 2;
    return stores.have.coal / money.costs + (stores.autoCoal ? Math.max(0, money.cash) / stores.price('coal') / money.costs : 0) >= t;
  }
  /** Too low to start (or go on) with a long job on the line? */
  low(tr) { return tr.water < tankOf(tr) * U.topUp || (tr.coal < bunkerOf(tr) * U.topUp && this.canFuel(tr)); }
  /** A train calls at a station: every one but a halt has coal and water. */
  call(tr, s) { if (s.cls !== 'halt') { this.fill(tr, U.coal.stationBelow); this.water(tr); } }
  /** A train stands at the end of the line in a depot: fill the bunker, mend, overhaul. */
  depot(tr) {
    const t = this.fill(tr, U.coal.depotBelow); this.water(tr);
    tr.limp = 0; tr.broke = 0;
    if (t > 0.05) { tr.work = 'coal'; tr.wait += Math.ceil(t * U.coal.stepsPerTonne); }
    if (tr.auto && tr.wear >= U.wear.auto) this.overhaul(tr);
  }
  /** What an overhaul takes now: { money, iron }. */
  price(tr) { const c = overhaulCost(tr), f = this.world.money.costs; return { money: Math.round(c.money * f), iron: billOf([{ iron: c.iron }, f]).iron || 0 }; }
  /** What there is too little of for an overhaul ('money', 'iron'), or null. */
  short(tr) { const c = this.price(tr); return this.world.money.can(c.money) ? this.world.stores.short({ iron: c.iron }) : 'money'; }
  /** Overhaul a train standing in a depot. Returns null, or why not. */
  overhaul(tr) {
    if (!this.world.trains.inDepot(tr)) return 'notInDepot';
    const c = this.price(tr), bill = { iron: c.iron }, why = this.short(tr);
    if (why) return why;
    this.world.money.book('upkeep', -c.money, tr.id); this.world.stores.take(bill);
    Object.assign(tr, { wear: 0, limp: 0, broke: 0, work: 'overhaul' });
    tr.wait = Math.max(tr.wait, 0) + U.wear.steps;
    return null;
  }
  /** What an engine loses of its price when sold (a share, 0 for a nearly new one). */
  lost(tr) { return tr.wear < 0.05 ? 0 : Math.min(1, tr.wear) * U.wear.value; }
}
