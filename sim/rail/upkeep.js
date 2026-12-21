// Coal, iron and wear (PLAN §21.2, §25). The company's iron: factories add to it, new engines and
// wagons and overhauls take from it, and it can be bought dear by the lot. Coal: every engine burns
// it by the work it does (force × distance); it fills up
// - in a depot, from the depot's coal stage (hoppers of coal that stand in the depot fill that),
//   else from the merchant when it is running low;
// - at a colliery, from the bunker; at a Station (not a halt), from the merchant when nearly empty.
// An engine without coal crawls. Wear grows with the distance run (`life` tiles make 1); past
// wear.from it breaks down now and then: it stops for repairs, then limps for a while or until it
// stands in a depot. An overhaul in a depot (money and iron, by itself when due unless switched
// off) makes it like new. A worn engine sells for less.
// Per train: coal (t), wear, broke (steps of repairs left), limp (tiles left), auto, work (what the
// depot is doing, for the panel).
import { STOCK, UPKEEP as U } from '../data.js';

const KMH = 1 / 3.6;
export const ironOf = (loco, wagons) => (loco ? STOCK.locos[loco].iron : 0) + wagons.reduce((s, w) => s + STOCK.wagons[w].iron, 0);
export const bunkerOf = tr => STOCK.locos[tr.loco].bunker;
/** The state a new train starts with. */
export const fresh = loco => ({ coal: STOCK.locos[loco].bunker, wear: 0, broke: 0, limp: 0, auto: true, work: '' });
export const overhaulCost = tr => ({ money: Math.round(STOCK.locos[tr.loco].price * U.wear.price), iron: Math.round(STOCK.locos[tr.loco].iron * U.wear.iron) });

export class Upkeep {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    this.iron = U.iron.start;
    this.stages = new Map();         // depot id -> tonnes of coal on its stage
  }

  /** Buy a lot of iron. Returns false when the cash isn't there. */
  buyIron() {
    if (!this.world.money.pay(U.iron.lot * U.iron.price, 'iron')) return false;
    this.iron += U.iron.lot; return true;
  }
  stage(id) { return this.stages.get(id) || 0; }

  // ---- on the road (called by trains.js) ----
  /** The speed an ailing train is held to (m/s), or Infinity. */
  limit(tr) {
    if (tr.broke > 0) return 0;
    return Math.min(tr.coal <= 0 ? U.crawl * KMH : Infinity, tr.limp > 0 ? U.limp.kmh * KMH : Infinity);
  }
  /** The train moved `tiles` with the engine pulling `force` newtons. */
  ran(tr, force, tiles) {
    if (tiles <= 0) return;
    if (force > 0) tr.coal = Math.max(0, tr.coal - force * tiles * 16 / 1e6 * U.coal.perMJ);
    tr.wear = Math.min(U.wear.max, tr.wear + tiles / STOCK.locos[tr.loco].life);
    if (tr.limp > 0) { tr.limp = Math.max(0, tr.limp - tiles); return; }
    if (tr.wear > U.wear.from && this.world.rng.next() < (tr.wear - U.wear.from) * U.wear.chance * tiles) { tr.broke = U.limp.repair; tr.limp = U.limp.tiles; }
  }
  /** A broken-down train that stands: one step of the crew's repairs. */
  mend(tr) { tr.broke--; }

  // ---- at a stop ----
  /** Buy coal from the merchant to fill the bunker, as far as the cash goes, if it is below `part`. */
  merchant(tr, part) {
    const cap = bunkerOf(tr), money = this.world.money, price = U.coal.price * money.factor;
    if (tr.coal >= cap * part) return 0;
    const t = Math.min(cap - tr.coal, Math.max(0, money.cash) / price);
    if (t <= 0) return 0;
    tr.coal += t; money.book('coal', -t * price, tr.id);
    return t;
  }
  /** A train calls at a station. */
  call(tr, s) {
    const ind = this.world.industries.get(s.ind);
    if (s.cls === 'bulk' && ind?.type === 'coalmine') tr.coal += this.world.industries.draw(ind, bunkerOf(tr) - tr.coal);
    else if (s.cls === 'station') this.merchant(tr, U.coal.buyBelowStation);
  }
  /** A train stands at the end of the line in depot d: unload coal, fill the bunker, mend, overhaul. */
  depot(tr, d) {
    let moved = 0;
    for (const l of this.world.gantry.loadsOf(tr)) {
      if (l.k !== 'coal' || l.t <= 0) continue;
      const t = Math.min(l.t, U.coal.stage - this.stage(d.id)); if (t <= 0) break;
      l.t -= t; if (l.t <= 1e-6) { l.t = 0; l.from = 0; }
      this.stages.set(d.id, this.stage(d.id) + t); moved += t;
    }
    const own = Math.min(bunkerOf(tr) - tr.coal, this.stage(d.id));
    if (own > 0) { tr.coal += own; this.stages.set(d.id, this.stage(d.id) - own); }
    const t = moved + own + this.merchant(tr, U.coal.buyBelowDepot);
    tr.limp = 0; tr.broke = 0;
    if (t > 0.05) { tr.work = 'coal'; tr.wait += Math.ceil(t * U.coal.stepsPerTonne); }
    if (tr.auto && tr.wear >= U.wear.auto) this.overhaul(tr);
  }
  /** Overhaul a train standing in a depot. Returns null, or why not. */
  overhaul(tr) {
    if (!this.world.trains.inDepot(tr)) return 'notInDepot';
    const c = overhaulCost(tr);
    if (!this.world.money.can(c.money)) return 'money';
    if (this.iron < c.iron) return 'iron';
    this.world.money.book('upkeep', -c.money, tr.id); this.iron -= c.iron;
    Object.assign(tr, { wear: 0, limp: 0, broke: 0, work: 'overhaul' });
    tr.wait = Math.max(tr.wait, 0) + U.wear.steps;
    return null;
  }
  /** What an engine loses of its price when sold (a share, 0 for a nearly new one). */
  lost(tr) { return tr.wear < 0.05 ? 0 : Math.min(1, tr.wear) * U.wear.value; }

  export() { return { iron: this.iron, stages: [...this.stages].filter(([id]) => this.world.stations.depots.has(id)) }; }
  import(o) {
    if (!Number.isFinite(o.iron)) throw new Error('the iron stock is damaged');
    this.iron = o.iron; this.stages = new Map(o.stages);
  }
}
