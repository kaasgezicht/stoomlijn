// Fuel and wear (PLAN §21.2, §25, §26). Every engine burns coal by the work it does (force ×
// distance) and fills up from the company's stores (stores.js) in a depot and at every station but a
// halt, when its bunker has room enough; its tank it fills there each time, and beside the track
// (lineside.js). An engine without water crawls, one without coal stands still (coaling.js). Wear grows with the
// distance run (`life` tiles make 1); past wear.from it breaks down now and then: it stops for repairs, then limps for a while or until it
// stands in a depot. An overhaul in a depot (money and iron, by itself when due unless switched
// off) makes it like new. A worn engine sells for less.
// An engine shed (a depot's upgrade, PLAN §48) services engines: for `care` tiles they wear less and break down far
// less, and overhauls there are cheaper and quicker. One that breaks down again without having been in a depot since the last
// time has failed: a crew must come (rescue.js).
// Per train: care (tiles of good care left), hurt (breakdowns since a depot), rescue, coal (t), water (t), wear, broke (steps of repairs left), limp (tiles left), auto, work (what the
// depot is doing, for the panel).
import { STOCK, UPKEEP as U } from '../data.js';
import { billOf } from '../stores.js';
import { callCrew, rescueCost } from './rescue.js';
import { freshCoal } from './coaling.js';

const KMH = 1 / 3.6;
export const ironOf = (loco, wagons) => (loco ? STOCK.locos[loco].iron : 0) + wagons.reduce((s, w) => s + STOCK.wagons[w].iron, 0);
export const bunkerOf = tr => STOCK.locos[tr.loco].bunker, tankOf = tr => STOCK.locos[tr.loco].water;
/** The state a new train starts with. */
export const fresh = loco => ({ coal: STOCK.locos[loco].bunker, water: STOCK.locos[loco].water, served: 0, wear: 0, broke: 0, limp: 0, care: 0, hurt: 0, rescue: null, auto: true, work: '', gang: true, sent: 0, ...freshCoal() });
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
    return Math.min(tr.coal <= 0 ? 0 : tr.water <= 0 ? U.crawl * KMH : Infinity, tr.limp > 0 ? U.limp.kmh * KMH : Infinity);
  }
  /** The train moved `tiles` (as the engine feels it: its running time, clock.js PACE) with the engine pulling `force` newtons. */
  ran(tr, force, tiles) {
    if (tiles <= 0) return;
    if (force > 0) { const mj = force * tiles * 16 / 1e6 * (STOCK.locos[tr.loco].thrift || 1) * this.world.upgrades.burn; tr.burnt += Math.min(tr.coal, mj * U.coal.perMJ); tr.coal = Math.max(0, tr.coal - mj * U.coal.perMJ); tr.water = Math.max(0, tr.water - mj * U.water.perMJ); }
    tr.wear = Math.min(U.wear.max, tr.wear + tiles / STOCK.locos[tr.loco].life * (tr.care > 0 ? U.shed.wear : 1));
    const good = tr.care > 0 ? U.shed.chance : 1; tr.care = Math.max(0, tr.care - tiles);
    if (tr.limp > 0) { tr.limp = Math.max(0, tr.limp - tiles); return; }
    if (tr.wear > U.wear.from && this.world.rng.next() < (tr.wear - U.wear.from) * U.wear.chance * good * tiles) {
      tr.limp = U.limp.tiles; tr.broke = U.limp.repair; if (tr.hurt++) tr.rescue = { way: [], go: 0 };
    }
  }
  /** A broken-down train that stands: one step of the crew's repairs. */
  mend(tr) {
    if (tr.rescue && !tr.rescue.go) callCrew(this.world, tr);                    // now that it stands
    if (--tr.broke > 0 || !tr.rescue) return;
    if (tr.rescue.coal) return this.world.coaling.brought(tr);
    const m = this.world.money, cost = Math.min(m.cost(rescueCost(tr)), Math.max(0, Math.round(m.cash)));        // the crew's bill; it works for what there is
    if (cost) m.book('upkeep', -cost, tr.id);
    tr.rescue = null; tr.hurt = 0;
    if (tr.orders.length && !tr.depotRun) { tr.depotRun = 'visit'; this.world.orders.replan(tr); }
  }

  // ---- at a stop ----
  /** Fill the bunker from the company's stores if it is below `part`. Returns the tonnes taken. */
  fill(tr, part) {
    const cap = bunkerOf(tr);
    if (tr.coal >= cap * part) return 0;
    const t = this.world.stores.fuel(cap - tr.coal);
    tr.coal += t;
    return t;
  }
  /** Fill the tank. Returns the tonnes taken. */
  water(tr) { const t = tankOf(tr) - tr.water; tr.water += t; return t; }
  /** Is there coal for half a bunker in the stores? */
  canFuel(tr) { return this.world.stores.have.coal / this.world.money.costs >= bunkerOf(tr) / 2; }
  /** Too low to start (or go on) with a long job on the line? */
  low(tr) { return tr.water < tankOf(tr) * U.topUp || tr.coal < bunkerOf(tr) * U.topUp; }
  /** A train comes to a place with coal: it fills up below `part`, or when it could not reach the next, unless others have waited longer (coaling.js). */
  coalAt(tr, key, part, first = true) { const C = this.world.coaling; if (first) C.came(tr, key); return C.turn(tr) ? this.fill(tr, tr.coal < C.need(tr) ? 1 : part) : 0; }
  /** A train calls at a station: every one but a halt has coal and water. first: it has just come. */
  call(tr, s, first = true) { if (s.cls !== 'halt') { this.coalAt(tr, `s${s.id}`, U.coal.stationBelow, first); this.water(tr); } }
  /** A train stands at the end of the line in a depot: fill the bunker, mend, overhaul. */
  depot(tr) {
    const d = this.world.trains.inDepot(tr), t = this.coalAt(tr, `d${d ? d.id : 0}`, U.coal.depotBelow); this.water(tr);
    tr.limp = 0; tr.broke = 0; tr.hurt = 0; tr.rescue = null;
    if (t > 0.05) { tr.work = 'coal'; tr.wait += Math.ceil(t * U.coal.stepsPerTonne); }
    if (this.shedOf(tr)) this.service(tr);
    if (tr.auto && tr.wear >= U.wear.auto) this.overhaul(tr);
  }
  /** Is the train standing in a depot with an engine shed? */
  shedOf(tr) { return !!this.world.trains.inDepot(tr)?.shed; }
  serviceCost(tr) { return this.world.money.cost(STOCK.locos[tr.loco].price * U.shed.cost); }
  /** The engine shed's service, when the last one is half used up. */
  service(tr) {
    const c = this.serviceCost(tr); if (tr.care > U.shed.care / 2 || !this.world.money.pay(c, 'upkeep', tr.id)) return false;
    tr.care = U.shed.care; tr.work = 'service'; tr.wait += U.shed.steps; return true;
  }
  /** Why a train should go to a depot by itself after a call: 'shed' (a service), 'visit' (an overhaul, a breakdown), or ''. */
  due(tr) {
    if (!tr.auto) return '';
    const worn = tr.wear >= U.wear.auto && !this.short(tr), sheds = [...this.world.stations.depots.values()].some(d => d.shed);
    if (sheds && (worn || (tr.wear >= U.shed.from && tr.care <= 0 && this.world.money.can(this.serviceCost(tr))))) return 'shed';
    return worn || tr.hurt ? 'visit' : '';
  }
  /** What an overhaul takes now, less in an engine shed: { money, iron }. */
  price(tr) { const c = overhaulCost(tr), f = this.world.money.costs * (this.shedOf(tr) ? U.shed.overhaul : 1); return { money: Math.round(c.money * f), iron: billOf([{ iron: c.iron }, f]).iron || 0 }; }
  /** What there is too little of for an overhaul ('money', 'iron'), or null. */
  short(tr) { const c = this.price(tr); return this.world.money.can(c.money) ? this.world.stores.short({ iron: c.iron }) : 'money'; }
  /** Overhaul a train standing in a depot. Returns null, or why not. */
  overhaul(tr) {
    if (!this.world.trains.inDepot(tr)) return 'notInDepot';
    const c = this.price(tr), bill = { iron: c.iron }, why = this.short(tr), shed = this.shedOf(tr);
    if (why) return why;
    this.world.money.book('upkeep', -c.money, tr.id); this.world.stores.take(bill);
    Object.assign(tr, { wear: 0, limp: 0, broke: 0, hurt: 0, rescue: null, work: 'overhaul' });
    if (shed) tr.care = U.shed.care;
    tr.wait = Math.max(tr.wait, 0) + U.wear.steps * (shed ? U.shed.time : 1);
    return null;
  }
  /** What an engine loses of its price when sold (a share, 0 for a nearly new one). */
  lost(tr) { return tr.wear < 0.05 ? 0 : Math.min(1, tr.wear) * U.wear.value; }
}
