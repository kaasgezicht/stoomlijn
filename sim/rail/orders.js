// Routes (PLAN §21.3, §26.5): a train's orders are the stations it calls at, in turn and round again,
// each with a mode: 'auto' (unload and load what fits), 'full' (wait until it is full), 'unload'
// (load nothing) or 'none' (just stop). It finds its way (wayfind.js), sets the switches as it comes
// to them, passes other stations without stopping, and turns round where that is the way. "Go to depot" sends
// it to the nearest free depot: to stay there, or (due for an overhaul) to go on afterwards. A train
// without orders runs to the end of the line and back and calls everywhere, as set by hand.
// Per train: orders [{ id, mode }], at (index), calling (at its stop now), depotRun ('', 'stay',
// 'visit'), job and mending (repair.js), plan { goal, turns } or null, lost.
import { UPKEEP } from '../data.js';
import { isYard } from './yardplan.js';
import { seatsOf } from './passengers.js';
import { findWay } from './wayfind.js';

export const MODES = ['auto', 'full', 'unload', 'none'], MAX_ORDERS = 24;
export const TURN_WAIT = 25, AGAIN = 50;                    // steps: standing before running back; between tries to fill up
export const freshOrders = () => ({ orders: [], at: 0, calling: false, depotRun: '', plan: null, lost: false, job: new Map(), mending: 0 });
export const routed = tr => tr.orders.length > 0 || tr.depotRun !== '' || tr.job.size > 0;

export class Orders {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; }

  // ---- the list ----
  /** Give a train a new list of orders. */
  set(tr, orders) {
    const st = this.world.stations.list;
    tr.orders = orders.filter(o => st.has(o.id)).slice(0, MAX_ORDERS).map(o => ({ id: o.id, mode: MODES.includes(o.mode) ? o.mode : 'auto' }));
    tr.at = tr.orders.length ? tr.at % tr.orders.length : 0; tr.calling = false; this.replan(tr);
  }
  /** Add a stop at the end (not twice in a row). */
  add(tr, id) { if (tr.orders.length >= MAX_ORDERS || tr.orders.at(-1)?.id === id) return false; this.set(tr, [...tr.orders, { id, mode: 'auto' }]); return true; }
  remove(tr, i) { if (i < tr.at) tr.at--; this.set(tr, tr.orders.filter((_, k) => k !== i)); }
  cycle(tr, i) { const o = tr.orders[i]; if (o) o.mode = MODES[(MODES.indexOf(o.mode) + 1) % MODES.length]; }
  goTo(tr, i) { if (tr.orders[i]) { tr.at = i; tr.calling = false; this.replan(tr); } }
  /** To the nearest depot and stay; again: never mind. */
  toDepot(tr) {
    if (this.world.trains.inDepot(tr)) { tr.hold = true; return; }
    tr.depotRun = tr.depotRun === 'stay' ? '' : 'stay'; tr.calling = false; tr.hold = false; this.replan(tr);
  }
  replan(tr) { tr.plan = null; tr.lost = false; }
  /** A station went away: out of every list. */
  forget(id) { for (const tr of this.world.trains.list.values()) if (tr.orders.some(o => o.id === id)) { const gone = tr.orders.slice(0, tr.at).filter(o => o.id === id).length; tr.at -= gone; this.set(tr, tr.orders.filter(o => o.id !== id)); } }

  // ---- finding the way ----
  goals(tr, to = tr.orders[tr.at]?.id) {
    const { stations: st, track, trains } = this.world;
    if (to === 'job') return [...tr.job.values()].map(([x, y, p]) => ({ x, y, p }));
    if (to === 'depot') return [...st.depots.values()].filter(d => { const o = trains.occ.get(trains.key(d.x, d.y, d.p)); return !o || o === tr.id; }).map(d => ({ x: d.x, y: d.y, p: d.p }));
    const s = st.list.get(to), out = [];
    if (s) for (const [x, y] of st.tiles(s)) { const p = s.axis ? 1 : 0; if (track.bitsAt(x, y) & (1 << p)) out.push({ x, y, p }); }
    return out;
  }
  /** The station it is on its way to (0: a depot, track to repair, or none). */
  goal(tr) { return tr.depotRun || tr.job.size ? 0 : tr.orders[tr.at]?.id || 0; }

  /** Where it is going: 'depot', 'job' (repair.js) or a station's id. */
  dest(tr) { return tr.depotRun ? 'depot' : tr.job.size ? 'job' : tr.orders[tr.at]?.id; }

  /**
   * Before a routed train moves: false to go on, true when it stays where it is this step (it called
   * again, begins to turn round, or has no way).
   */
  hold(tr) {
    const w = this.world, still = tr.v === 0;
    if (tr.calling) {
      const o = tr.orders[tr.at], s = w.stations.list.get(tr.station);
      if (o && s && o.mode === 'full' && !this.isFull(tr, s)) { tr.wait = AGAIN; w.trains.callAt(tr, s); return true; }
      tr.calling = false; tr.at = tr.orders.length ? (tr.at + 1) % tr.orders.length : 0; this.replan(tr);
      if (!tr.depotRun && tr.auto && tr.wear >= UPKEEP.wear.auto && !w.upkeep.short(tr)) tr.depotRun = 'visit';
    }
    const goal = this.goal(tr);
    if (still && goal && tr.station === goal) { tr.wait = AGAIN; w.trains.callAt(tr, w.stations.list.get(goal)); tr.calling = true; return true; }   // its only stop
    if (tr.plan?.version === w.graph.version) return false;
    if (tr.lost && tr.lost === w.graph.version && !still) return true;
    if (tr.lost === -w.graph.version) return true;           // tried standing still: no way until the track changes
    if (tr.job.size) { w.repair.prune(tr); if (!routed(tr)) return false; }
    const way = findWay(w, tr, this.goals(tr, this.dest(tr)), { turn: still });
    if (!way) {
      if (tr.depotRun === 'visit') { tr.depotRun = ''; return this.hold(tr); }
      tr.plan = null; tr.lost = still ? -w.graph.version : w.graph.version;
      return true;
    }
    return this.follow(tr, way);
  }
  follow(tr, way) {
    tr.lost = false; tr.plan = { version: this.world.graph.version, turns: way.turnNow ? new Map() : way.turns };
    if (!way.turnNow) return false;
    tr.wait = TURN_WAIT; tr.turn = true;
    return true;
  }
  /** Turned round: plan again from here. */
  turned(tr) { if (routed(tr)) this.replan(tr); }

  /** Blocked for long by a train that isn't going on: another way round, else on to the next stop, else wait. */
  giveUp(tr) {
    const tries = [tr.at, ...(tr.orders.length > 1 && !tr.depotRun && !tr.job.size ? [(tr.at + 1) % tr.orders.length] : [])];
    for (const at of tries) {
      const id = tr.depotRun || tr.job.size ? this.dest(tr) : tr.orders[at].id, way = findWay(this.world, tr, this.goals(tr, id), { turn: true, avoid: true });
      if (way) { tr.at = at; this.follow(tr, way); return; }
    }
  }

  /** Coming to a switch: plan again with the trains as they are now, so it takes the track that is free. */
  choose(tr) {
    const way = findWay(this.world, tr, this.goals(tr, this.dest(tr)));
    if (way) tr.plan = { version: this.world.graph.version, turns: way.turns };
    return !!way;
  }
  /** Long before a red signal: another way on that has no train on it, if there is one. */
  detour(tr) { const way = findWay(this.world, tr, this.goals(tr, this.dest(tr)), { avoid: true }); if (way) this.follow(tr, way); }

  /** The next stop where riders may get off (an id), or null. */
  nextFor(tr) {
    for (let k = 1; k <= tr.orders.length; k++) { const o = tr.orders[(tr.at + k) % tr.orders.length], s = this.world.stations.list.get(o.id); if (s && !isYard(s.cls) && o.mode !== 'none') return o.id; }
    return null;
  }

  /** Nothing more to load at station s for this train? */
  isFull(tr, s) {
    const w = this.world, ind = w.industries.get(s.ind);
    if (!isYard(s.cls)) return w.passengers.onBoard(tr.id).n >= seatsOf(tr.wagons).all;
    if (ind && (ind.type === 'workshop' || ind.type === 'factory')) return true;
    return s.cls === 'bulk' ? !w.bulk.work(tr, s).length : !w.gantry.work(tr, s).length;
  }

  // ---- the whole route, for the map and the warning ----
  /** Every edge of a train's round: Map edge id -> edge, and missing: the orders it can't reach. */
  round(tr) {
    const edges = new Map(), missing = []; let from = null;
    if (tr.orders.length < 2) return { edges, missing };
    for (let k = -1; k < tr.orders.length; k++) {            // the first leg only brings it to the last stop
      const i = (k + tr.orders.length) % tr.orders.length, way = findWay(this.world, tr, this.goals(tr, tr.orders[i].id), from ? { from } : { turn: true });
      if (!way) { missing.push(i); continue; }
      from = way.node;
      if (k >= 0) for (const [e] of way.edges) edges.set(e.id, e);
    }
    return { edges, missing: [...new Set(missing)] };
  }

  // ---- save ----
  export(tr) {
    const v = this.world.graph.version;
    return { orders: tr.orders.map(o => [o.id, o.mode]), at: tr.at, calling: tr.calling, depotRun: tr.depotRun,
      job: [...tr.job.values()], mending: tr.mending, turns: tr.plan?.version === v ? [...tr.plan.turns] : null, lost: tr.lost === v ? 1 : tr.lost === -v ? -1 : 0 };
  }
  import(o) {
    const v = this.world.graph.version, key = q => this.world.trains.key(...q);
    return { job: new Map(o.job.map(q => [key(q), q])), mending: o.mending, orders: o.orders.map(([id, mode]) => ({ id, mode })), at: o.at, calling: o.calling, depotRun: o.depotRun, plan: o.turns && { version: v, turns: new Map(o.turns) }, lost: o.lost ? o.lost * v : false };
  }
}
