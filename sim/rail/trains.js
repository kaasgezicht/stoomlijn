// Trains (D2): bought at a depot, they run on their own along the track. Physics per step: pulling
// force (tractive effort, then power), weight on gradients, rolling resistance, speed limits of the
// track (bends, switch branches) and of the loco, and braking in time for what lies ahead: a track
// end, a station platform end (each station is called at once per visit, 8 s or as long as getting off and on takes), track another train
// has (claims.js), a red signal.
// At a track end a train waits and reverses. Switches: switches.js; routes: orders.js. Limits besides the track's own: a loco with a tender runs at most
// `tenderFirst` km/h tender first (after reversing); taking a switch or junction off the straight
// is 40 km/h whatever the node (the turn actually taken). A train in a depot can be rebuilt
// (`recompose`). Tiles trains have run over are noted with the step (`rode`): the builder's undo
// stops at track a train has used since it was built (not saved, like the undo list).
// odo (tiles rolled, chimney first = +) only turns the wheels and times the chuffs: not saved.
// Money (FT1): buying pays the price ('money' when the cash isn't there), selling gives it back,
// (an engine for less as it wears), changing wagons pays or refunds the difference; at each station call the passengers get off and on.
// A train driven by hand (tr.drive): driving.js. Coal, iron, wear and breakdowns are upkeep.js's; an engine that can't hold a gradient crawls over it.
import { waits } from './meet.js';
import { inTurn } from './turns.js';
import { DOOR_MS } from './storage.js';
import { tilesLong } from './lie.js';
import { partsOf, lengthOf, priceOf, carsLen, G, ROLL, GRADE_PER_Q } from './cars.js';
import { STOCK } from '../data.js';
import { RUN_DT, PACE } from '../clock.js';
import { otherSide, turn } from '../track/bits.js';
import { SWITCH_KMH } from '../track/graph.js';
import { plen, advance, reverse, trim, held } from './path.js';
import { Switches } from './switches.js';
import { ironOf, fresh } from './upkeep.js';
import { billOf } from '../stores.js';
import { MINES } from './industries.js';
import { isYard } from './yardplan.js';
import { canRepair, hasCrane } from './repair.js';
import { REG } from './driving.js';
import { DRAW_MS, drawn } from './drawup.js';
import { freshOrders, routed, stops, TURN_WAIT } from './orders.js';

export { TURN_WAIT };
export { slopeLoad, partsOf, lengthOf, priceOf, carsLen } from './cars.js';
export const DWELL = 40, GIVE_UP = 40;   // steps: station stop, blocked before running back (TURN_WAIT: wait before that)
const KMH = 1 / 3.6, TILE_M = 16, CREEP = 8 * KMH;
export const SIGHT_KMH = 15, SIGHT = SIGHT_KMH * KMH;      // on sight, past a signal at red (driving.js)

export class Trains extends Switches {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    super();
    this.world = world;
    this.list = new Map();           // the trains on the line
    this.stored = new Map();         // and those in storage (storage.js)
    this.next = 1;
    this.occ = new Map();            // piece key -> the train on it (rebuilt every step)
    this.left = new Set();           // pieces trains have just left, still in their paths: free to run on, not to lift
    this.rode = new Map();           // tile index -> last world tick a train stood on it
  }

  /** Train number id, on the line or in storage. */
  get(id) { return this.list.get(id) || this.stored.get(id); }
  /** All of them: for what counts, names or changes what the company has, not for what moves. */
  all() { return [...this.list.values(), ...this.stored.values()]; }

  key(x, y, p) { return (y * this.world.map.w + x) * 12 + p; }
  occupied(x, y) { for (let p = 0; p < 12; p++) if (this.occ.has(this.key(x, y, p)) || this.left.has(this.key(x, y, p))) return true; return false; }
  refreshOcc() {
    this.occ.clear(); this.left.clear();
    const W = this.world.map.w, tick = this.world.tick;
    for (const tr of this.list.values()) for (let i = tr.path.length - 1, from = held(tr); i >= 0; i--) { const q = tr.path[i], k = this.key(q.x, q.y, q.p); if (i >= from) this.occ.set(k, tr.id); else this.left.add(k); this.rode.set(q.y * W + q.x, tick); }
  }
  /** Has a train been on tile (x, y) at or after `tick`? */
  rodeSince(x, y, tick) { return (this.rode.get(y * this.world.map.w + x) ?? -1) >= tick; }

  // ---- buying and selling ----
  /** The price of a train and the iron it takes, with the Costs slider. */
  price(loco, wagons) { return this.world.money.cost(priceOf(loco, wagons)); }
  bill(loco, wagons) { return { iron: 0, ...billOf([{ iron: ironOf(loco, wagons) }, this.world.money.costs]) }; }
  /** Buy a train at a depot; roll: it comes out by the door (as the player sees it), else it stands before it at once. Returns the train or { why }. */
  buy(depotId, loco = 'tank', wagons = ['coach', 'coach'], roll = false) {
    const st = this.world.stations, d = st.depots.get(depotId);
    if (!d) return { why: 'noDepot' };
    if (!STOCK.locos[loco] || wagons.some(w => !STOCK.wagons[w])) return { why: 'unknown' };
    if (![loco, ...wagons].every(k => this.world.stages.sells(k))) return { why: 'locked' };
    if (!this.world.roster.has(loco)) return { why: 'plans' };
    if (wagons.some(w => STOCK.wagons[w].old)) return { why: 'old' };
    if (wagons.length > (STOCK.locos[loco].works ? 0 : STOCK.maxWagons)) return { why: 'tooLong' };
    const { money, stores } = this.world, price = this.price(loco, wagons), bill = this.bill(loco, wagons);
    if (money && !money.can(price)) return { why: 'money' };
    if (stores.short(bill)) return { why: 'iron' };
    const tr = this.place({ ...fresh(loco), ...freshOrders(), id: this.next, name: `${this.next}`, loco, wagons: [...wagons], depot: depotId, hold: false }, d);
    if (tr.why) return tr;
    this.next++; stores.take(bill);
    money?.book('trains', -price, tr.id);
    return roll ? this.world.storage.comeOut(tr) : tr;
  }
  /** Put train `base` on the line out of depot d (its loco on the depot tile). Returns it or { why }. dry: only see if it can. */
  place(base, d, dry = false) {
    const len = lengthOf(partsOf(base.loco, base.wagons));
    const tr = { ...base, depot: d.id, len, path: [{ x: d.x, y: d.y, p: d.p, s: otherSide(d.p, d.out) }],
      d: 0, v: 0, flip: false, wait: 0, turn: false, blocked: 0, red: 0, station: 0, calling: false, plan: null, lost: false, lastMove: 0, odo: 0, res: [], behind: 0, atRed: false, pull: 0, drive: null, legs: [0, 0, 0], inside: 0 };
    this.refreshOcc();
    if (this.world.claims.owner(tr.path[0], tr.id)) return { why: 'depotBusy' };
    const r = advance(this.world, tr, len);
    trim(tr);
    if (r.end && r.moved < len - 1e-6) return { why: 'noRoom' };
    if (tr.path.some(q => this.world.claims.owner(q, tr.id))) return { why: 'depotBusy' };
    if (dry) return tr;
    this.list.set(tr.id, tr);
    this.refreshOcc();
    return tr;
  }
  /** The depot a standing train is in (a piece of it on a depot tile), or one that comes out of it; or null. */
  inDepot(tr) {
    if (!tr || (tr.v > 0.05 && !(tr.inside < 0)) || tr.inside > 0) return null;
    for (const q of tr.path) { const d = this.world.stations.depotAt(q.x, q.y); if (d) return d; }
    return null;
  }
  /**
   * Rebuild a train standing in a depot with other wagons (the wagon editor): it is put back on
   * the line out of that depot, loco first; a stored one stays in. Returns { tr, cost (+ paid, - refunded) } or { why }.
   */
  recompose(id, wagons) {
    const tr = this.get(id), d = this.inDepot(tr), stored = this.stored.has(id);
    if (!tr) return { why: 'noTrain' };
    if (!d) return { why: 'notInDepot' };
    if (wagons.some(w => !STOCK.wagons[w])) return { why: 'unknown' };
    const old = l => l.filter(w => STOCK.wagons[w].old).length; if (old(wagons) > old(tr.wagons)) return { why: 'old' };       // those it has it may keep
    if (wagons.some(k => !this.world.stages.sells(k) && !tr.wagons.includes(k))) return { why: 'locked' };
    if (wagons.length > (hasCrane(tr) ? 0 : STOCK.maxWagons)) return { why: 'tooLong' };
    const { money, stores } = this.world, cost = this.price(tr.loco, wagons) - this.price(tr.loco, tr.wagons);
    const bill = { iron: this.bill(tr.loco, wagons).iron - this.bill(tr.loco, tr.wagons).iron };
    if (money && !money.can(cost)) return { why: 'money' };
    if (stores.short(bill)) return { why: 'iron' };
    if (!stored) { this.world.claims.release(tr); this.list.delete(id); }
    const r = stored ? Object.assign(tr, { wagons: [...wagons], len: lengthOf(partsOf(tr.loco, wagons)) }) : this.place({ ...tr, load: 0, wagons: [...wagons] }, d);
    if (r.why) { this.list.set(id, tr); this.refreshOcc(); return r; }
    money?.book('trains', -cost, id); stores.take(bill); if (!stored && tr.inside) this.world.storage.comeOut(r);
    if (!canRepair(r)) this.world.repair.clear(r);
    this.world.passengers?.fit(r);
    this.world.gantry?.forget(id);
    return { tr: r, cost };
  }
  sellable(tr) { return !!this.inDepot(tr) || (tr.nocoal > 0 && tr.v === 0); }
  /** What a train sells for: its price, less what the engine lost by wear. */
  valueOf(tr) { return this.world.money.cost(priceOf(tr.loco, tr.wagons) - STOCK.locos[tr.loco].price * this.world.upkeep.lost(tr)); }
  /** Sell a train that stands in a depot, or without coal wherever it is (PLAN §125.4); its iron comes back too. */
  sell(id) {
    const tr = this.get(id); if (!tr || !this.sellable(tr)) return false; if (!this.inDepot(tr)) this.world.passengers.empty(id);
    this.world.money?.book('trains', this.valueOf(tr)); this.world.stores.take(this.bill(tr.loco, tr.wagons), -1);
    this.world.claims.release(tr); this.list.delete(id); this.stored.delete(id); this.world.gantry?.forget(id); this.refreshOcc(); return true;
  }
  /** What a copy of a train has: wagons that can't be bought any more are left out. */
  cloneOf(tr) { return tr.wagons.filter(w => !STOCK.wagons[w].old); }
  /** Buy the same train again at its depot, with the same route. */
  clone(id, roll = false) {
    const tr = this.get(id), r = tr ? this.buy(tr.depot, tr.loco, this.cloneOf(tr), roll) : { why: 'noTrain' };
    if (r.id) this.world.orders.set(r, tr.orders);
    return r;
  }

  // ---- running ----
  massOf(tr) { return (STOCK.locos[tr.loco].mass + tr.wagons.reduce((s, w) => s + STOCK.wagons[w].mass, 0) + this.world.gantry.onBoard(tr)) * 1000; }
  speedKmh(tr) { return tr.v / KMH; }
  /** Turn a train round by hand (only when it stands still). */
  turnRound(id) { const tr = this.list.get(id); if (!tr || tr.v > 0.05 || tr.inside) return false; reverse(tr); tr.lastMove = 0; tr.blocked = 0; this.world.orders.turned(tr); this.refreshOcc(); return true; }

  step() {
    this.refreshOcc();
    this.stepping = true; this.traffic = this.world.signals.use = null;       // wayfind.js notes once per step where the trains are
    inTurn(this.world, (tr, turn) => this.run(tr, turn));      // who waits longest at a red signal asks first (turns.js)
    this.stepping = false; this.traffic = this.world.signals.use = null; this.world.storage.step();
    this.refreshOcc();
  }

  /** The train's own top speed now (m/s): the loco's, or its tender-first limit. */
  topSpeed(tr) {
    const spec = STOCK.locos[tr.loco];
    return Math.min(this.world.upkeep.limit(tr), (tr.flip && spec.tenderFirst ? Math.min(spec.vmax, spec.tenderFirst) : spec.vmax) * KMH);
  }
  /** The speed limit (m/s) of the track under the train and the loco's own. */
  limitHere(tr) {
    let v = this.topSpeed(tr);
    tr.path.forEach((q, i) => { v = Math.min(v, this.trackLimit(q)); if (i) v = Math.min(v, this.turnLimit(tr.path[i - 1], q)); });
    return tr.drive && (tr.drive.sight || tr.drive.pass) ? Math.min(v, SIGHT) : v;
  }
  /** Going from piece q into piece n through a point where more than two ends meet, off the straight: 40 km/h. */
  turnLimit(q, n) {
    const g = this.world.graph, a = g.at.get(this.key(q.x, q.y, q.p)), b = g.at.get(this.key(n.x, n.y, n.p));
    if (a && b && a.e === b.e && (a.k - b.k === 1 || b.k - a.k === 1)) return Infinity;       // plain track
    const pt = g.point(q.x, q.y, otherSide(q.p, q.s), q.p);
    if (pt.ends.length <= 2) return Infinity;
    const i = pt.ends.findIndex(e => e.x === q.x && e.y === q.y && e.p === q.p), j = pt.ends.findIndex(e => e.x === n.x && e.y === n.y && e.p === n.p);
    if (i < 0 || j < 0) return Infinity;
    return turn(pt.ends[i].h, (pt.ends[j].h + 4) % 8) !== 0 ? SWITCH_KMH * KMH : Infinity;
  }
  trackLimit(q) {
    const k = this.key(q.x, q.y, q.p), v = this.world.graph.at.get(k)?.e.vmax ?? Infinity;
    return Math.min(v * KMH, this.world.wear.limit(k));
  }

  /** What the train must slow for ahead: [{ at (tiles from the head), v (m/s), kind, id }]; claims the track up to there. */
  targets(tr, brake, was) {
    const w = this.world, had = new Set(was), max = (tr.v * tr.v) / (2 * brake) / TILE_M + 3 + (tr.job.size ? tr.len : 0);
    let { pieces, end, back } = w.claims.ahead(tr, max, had); const out = [];
    if (tr.plan && !tr.drive && !(tr.pull > 0) && (tr.v > 0 || w.tick % 10 === tr.id % 10) && pieces.some((a, i) => i && !had.has(w.claims.key(a.q)) && tr.plan.turns.has(Trains.endKey(pieces[i - 1].q)))
      && w.orders.choose(tr)) ({ pieces, end } = w.claims.ahead(tr, max, had));
    if (end < Infinity) out.push({ at: end - 0.05, v: 0, kind: back && tr.drive ? 'back' : 'end', on: this.goesIn(tr, pieces.at(-1).q) });
    const work = tr.drive ? Infinity : w.repair.target(tr, pieces, brake); if (work < Infinity) out.push({ at: Math.min(work, end), v: 0, kind: 'work', reach: hasCrane(tr) ? 0.1 : 0 });      // a crane works on the piece beyond: claimed as well
    const fill = tr.pull > 0 || tr.drive ? null : w.lineside.target(tr, pieces); if (fill) out.push({ at: Math.max(0, Math.min(fill.at, end - 0.06)), v: 0, kind: 'fill', id: fill.id });
    if (tr.plan?.stop && !tr.drive && !(tr.pull > 0)) { const at = w.orders.toStop(tr, pieces); if (at < end) out.push({ at: Math.max(0, at), v: 0, kind: 'back' }); }      // it sets back from here (orders.js)
    if (tr.pull > 0) out.push({ at: tr.pull, v: 0, kind: 'pull' });           // drawing forward (drawup.js)
    let stn = null, stnEnd = 0, closed = false;      // the next station to call at: its platform end
    const route = routed(tr); let at0 = tr.at, goal = w.orders.goal(tr);
    if (!tr.drive) for (const { q, at } of pieces) {
      if (route && !goal && !tr.depotRun && !tr.job.size) goal = w.orders.goal(tr, at0 = w.orders.after(tr, at0, q));      // over its via points
      const s = w.stations.stationAt(q.x, q.y);
      if (stn) { if (s && s.id === stn.id) stnEnd = at + plen(q); else { closed = true; break; } }
      else if (s && s.id !== tr.station && (!route || s.id === goal)) { stn = s; stnEnd = at + plen(q); }
    }
    if (stn && (closed || end < Infinity)) out.push({ at: Math.min(stnEnd, end) - 0.05, v: 0, kind: 'station', id: stn.id });
    if (tr.depotRun && !tr.drive) { const k = pieces.findIndex(({ q, at }) => at + plen(q) >= 0.05 && at + plen(q) < end - 0.01 && this.wanted(tr, q)); if (k >= 0) out.push({ at: pieces[k].at + plen(pieces[k].q) - 0.05, v: 0, kind: 'depot', on: this.goesIn(tr, pieces[k].q) }); }      // a depot with track behind it: a loop, say
    const meet = waits(w, tr, pieces, had); if (meet) out.push(meet);          // another train has yet to come the other way (meet.js)
    const block = w.claims.take(tr, pieces, Math.min(...out.map(t => t.at + (t.reach || 0)), Infinity), was, had);
    if (block) { out.push(block); const k = out.findIndex(t => t.reach); if (k >= 0) out.splice(k, 1); }      // someone else is there: it waits for them
    for (let i = 1; i < pieces.length; i++) {
      const v = Math.min(this.trackLimit(pieces[i].q), this.turnLimit(pieces[i - 1].q, pieces[i].q));
      if (v < Infinity) out.push({ at: pieces[i].at, v, kind: 'limit' });
    }
    return out;
  }

  run(tr, turn = false) {                                                      // turn: it asks for the way now, also if this isn't its step
    if (tr.v > 0) tr.red = 0; else if (tr.atRed) tr.red ||= this.world.tick; if (tr.inside) return this.world.storage.roll(tr);                          // through a depot's door
    const spec = STOCK.locos[tr.loco], w = this.world, brake = w.upgrades.brakeOf(tr), res = tr.res, had = tr.v > 0 ? res : [];
    if (tr.v === 0 && tr.atRed && tr.behind && !tr.hold && !tr.wait && !turn && w.tick % 5 !== tr.id % 5) { tr.blocked++; tr.lastMove = 0; return; }   // at a red signal it asks twice a second
    w.claims.release(tr); tr.behind = 0; tr.atRed = false;                      // claimed again below, if it goes on
    // a station it has wholly left can be called at again
    if (tr.station && !tr.path.some(q => w.stations.stationAt(q.x, q.y)?.id === tr.station)) tr.station = tr.pull = 0;
    if (tr.served) w.lineside.leave(tr);
    if (tr.load) { tr.v = 0; tr.lastMove = 0; return; }        // held by a yard's machinery (gantry.js, bulk.js)
    if (tr.wait > 0) {
      tr.v = 0; tr.lastMove = 0;
      if (--tr.wait === 0) tr.work = '';
      if (tr.wait === 0 && tr.turn) { tr.turn = false; reverse(tr); w.orders.turned(tr); this.refreshOcc(); }
      return;
    }
    if (tr.broke > 0 && tr.v === 0) { tr.lastMove = 0; w.upkeep.mend(tr); return; }
    if (tr.v === 0 && !tr.hold && !tr.drive && w.repair.work(tr, res)) { tr.lastMove = 0; return; }
    if (tr.hold && tr.v === 0) { tr.lastMove = 0; return; }      // stopped by the player: it keeps no track ahead of it from the others
    if (tr.v === 0 && w.coaling.stays(tr)) { tr.lastMove = 0; return; }
    if (tr.drive && w.driving.stand(tr)) { tr.lastMove = 0; return; }
    const idle = !(tr.pull > 0) && w.orders.idle(tr), stay = idle || (!tr.hold && !(tr.pull > 0) && routed(tr) && w.orders.hold(tr));      // without stops it waits for some
    if (stay && tr.v === 0) { tr.lastMove = 0; return; }
    const mass = this.massOf(tr), ts = this.targets(tr, brake, had);
    let allowed = tr.hold || stay ? 0 : tr.pull > 0 ? Math.min(DRAW_MS, this.limitHere(tr)) : this.limitHere(tr), stop = null, why = tr.drive?.sight || tr.drive?.pass ? 'sight' : 'limit';
    for (const t of ts) {
      const a = Math.sqrt((t.on ? DOOR_MS * DOOR_MS : t.v * t.v) + 2 * brake * Math.max(0, t.at - tr.v * RUN_DT / TILE_M) * TILE_M);   // where it will be after this step
      if (a < allowed) { allowed = a; why = t.kind; }
      if (t.v === 0 && (!stop || t.at < stop.at - (t.kind === 'station' && stop.kind === 'end' ? -1e-6 : 0))) stop = t;      // a platform up to the buffers: it calls there
    }
    // forces: pull (effort, then power), gradient under the head, rolling resistance
    const head = tr.path[tr.path.length - 1], l = head.p >= 6 ? 1 : 0;
    const rise = w.track.sideZ(head.x, head.y, otherSide(head.p, head.s), l) - w.track.sideZ(head.x, head.y, head.s, l);
    const grade = rise / plen(head) * GRADE_PER_Q;
    const pull = Math.min(spec.te * 1000, spec.power * 1000 / Math.max(tr.v, 1));
    const resist = mass * G * (grade + ROLL);
    let force = 0;
    if (tr.drive) { tr.v = w.driving.speed(tr, allowed, pull, resist, mass, brake, why); force = pull * tr.drive.reg / REG; }
    else if (tr.v < allowed) {
      const v0 = tr.v;
      tr.v = Math.min(allowed, Math.max(0, v0 + (pull - resist) / mass * RUN_DT));
      if (pull <= resist && tr.v < CREEP) tr.v = Math.min(allowed, CREEP, v0 + 0.3 * RUN_DT);     // slips, but gets over the hill
      force = Math.min(pull, resist + mass * (tr.v - v0) / RUN_DT);
    } else if (tr.v === allowed) force = resist; else tr.v = Math.max(allowed, tr.v - brake * 2 * RUN_DT, 0);
    let dist = tr.v * RUN_DT / TILE_M;
    if (stop && dist >= stop.at) { dist = Math.max(0, stop.at); tr.v = 0; }
    const was = tr.path[tr.path.length - 1], r = dist > 0 ? advance(w, tr, dist) : { moved: 0, end: false };
    for (let i = tr.path.length - 1; tr.path[i] !== was; i--) w.wear.pass(tr.path[i], mass / 1000 / PACE);
    tr.lastMove = r.moved; w.facing.ran(tr, r.moved); if (tr.pull > 0) tr.pull = Math.max(1e-9, tr.pull - r.moved);
    if (tr.drive) { tr.drive.since += r.moved; w.driving.passed(tr, was); }
    tr.odo += tr.flip ? -r.moved : r.moved;                  // tiles the loco has rolled, + = chimney first (wheels, chuffs)
    w.upkeep.ran(tr, force, r.moved / PACE);
    if (r.end) tr.v = 0;
    if (tr.v === 0 && tr.drive) w.driving.stopped(tr, stop);
    else if (tr.v === 0 && !tr.hold && !idle && !(tr.broke > 0)) this.arrive(tr, stop, r.end);
  }

  /** Steps a train stands at station s at least: longer when it is longer than the platform. */
  dwell(tr, s) { return Math.round(DWELL * Math.min(3, Math.max(1, s ? carsLen(tr.loco, tr.wagons) / tilesLong(s) : 1))); }

  /** Does train tr come to stay in the depot on piece q, by its door? Then it doesn't stop before it. */
  goesIn(tr, q) { return tr.depotRun === 'stay' && !tr.drive && this.wanted(tr, q) && q.s === this.world.stations.depotAt(q.x, q.y).out; }
  /** Is piece q in a depot train tr is on its way to? */
  wanted(tr, q) { const d = this.world.stations.depotAt(q.x, q.y); return !!d && (tr.depotRun !== 'shed' || d.shed) && !(tr.depotRun === 'stay' && tr.depotTo && tr.depotTo !== d.id); }
  /** Standing still: call at the station, turn round at a track end, or wait for the train ahead. */
  arrive(tr, stop, end) {
    if (stop && stop.at > 0.02 && !end) return;              // still pulling away
    const kind = end ? 'end' : stop?.kind;
    if (tr.pull > 0 && drawn(this.world, tr, kind, stop?.id, GIVE_UP)) return;
    if (kind === 'station') {
      const s = this.world.stations.list.get(stop.id);
      tr.wait = this.dwell(tr, s); tr.calling = routed(tr);
      if (s) this.callAt(tr, s);
    } else if (kind === 'fill') this.world.lineside.call(tr, stop.id);
    else if (kind === 'end' || kind === 'depot') {
      tr.wait = TURN_WAIT; tr.turn = kind === 'end'; tr.blocked = 0;
      const d = this.inDepot(tr); if (!d) return;
      if (tr.depotRun === 'stay') { if (!tr.depotTo || tr.depotTo === d.id) return this.world.storage.enter(tr, d); }      // into storage
      else tr.depotRun = '';
      this.world.upkeep.depot(tr);
    } else if (kind === 'signal') {                          // it waits for green; a routed one looks for a way round now and then
      tr.behind = stop.id; tr.atRed = true;
      if (++tr.blocked <= GIVE_UP) return;
      tr.blocked = 0; if (routed(tr)) this.world.orders.detour(tr);
    } else if (kind === 'train') {
      tr.behind = stop.id; tr.atRed = false;
      const o = this.list.get(stop.id), busy = routed(tr) && o && (o.v > 0.1 || o.load || o.wait > 0 || this.world.repair.spot(o));
      tr.blocked = Math.max(0, tr.blocked) + (busy ? 0.1 : 1);                          // patient while the other one is getting on with it
      if (tr.blocked <= (hasCrane(tr) ? 0.1 : o && !o.hold && tr.id < o.id ? 3 : 1) * GIVE_UP) return;       // the younger one goes back first
      tr.blocked = 0;
      if (routed(tr)) this.world.orders.giveUp(tr); else { tr.wait = 1; tr.turn = true; }
    }
  }
  /** Do what there is to do at station s, by the order's mode; off: a driver's stop that is not on its route (people only get off). */
  callAt(tr, s, off = false) {
    const w = this.world, mode = (!off && tr.orders[tr.at]?.mode) || 'auto', ind = w.industries.get(s.ind);
    const first = tr.station !== s.id; if (first) { tr.pull = 0; w.facing.called(tr); w.orders.moved(tr); }
    tr.station = s.id; tr.blocked = 0;
    w.upkeep.call(tr, s, first);
    if (mode === 'none') return;
    const loads = ind && (ind.type === 'sawmill' || MINES[ind.type]);
    if (isYard(s.cls)) { if (!(loads && mode === 'unload')) (s.cls === 'wood' ? w.gantry : w.bulk).arrive(tr, s); }
    else tr.wait = Math.max(tr.wait, w.passengers.call(tr, s.id, { board: mode !== 'unload' && !off, next: tr.orders.some(stops) ? w.orders.nextFor(tr) : undefined }).time);
  }

  export() {
    const save = t => ({
      id: t.id, name: t.name, loco: t.loco, wagons: t.wagons, depot: t.depot, path: t.path.map(q => [q.x, q.y, q.p, q.s]), d: t.d, v: t.v,
      flip: t.flip, hold: t.hold, wait: t.wait, turn: t.turn, blocked: t.blocked, red: t.red, station: t.station, load: t.load || 0, pull: t.pull, legs: [...t.legs], drive: t.drive && { ...t.drive },
      coal: t.coal, nocoal: t.nocoal, from: t.from, burnt: t.burnt, hauls: Object.fromEntries(Object.entries(t.hauls).map(([k, v]) => [k, [...v]])), water: t.water, served: t.served, wear: t.wear, broke: t.broke, limp: t.limp, care: t.care, hurt: t.hurt, rescue: t.rescue, auto: t.auto, work: t.work, gang: t.gang, sent: t.sent, home: t.home, res: t.res, behind: t.behind, atRed: t.atRed, inside: t.inside, ...this.world.orders.export(t) });
    return { next: this.next, switches: [...this.switches], trains: [...this.list.values()].map(save), stored: [...this.stored.values()].map(t => ({ ...save(t), out: t.out })) };
  }
  import(o) {
    if (!o) return;
    this.next = o.next;
    this.switches = new Map(o.switches);
    for (const [map, list] of [[this.list, o.trains], [this.stored, o.stored]]) for (const t of list) {
      if (map === this.stored && !this.world.stations.depots.has(t.depot)) throw new Error(`train ${t.name} is stored in a depot that is gone`);
      const len = lengthOf(partsOf(t.loco, t.wagons));
      map.set(t.id, { ...t, legs: [...t.legs], hauls: { ...t.hauls }, len, path: t.path.map(([x, y, p, s]) => ({ x, y, p, s })), lastMove: 0, odo: 0, ...this.world.orders.import(t) });
    }
    this.refreshOcc(); this.world.claims.restore();
  }
}

