// Routes (PLAN §21.3, §26.5): a train's orders are the stations it calls at, in turn and round again,
// each with a mode: 'auto' (unload and load what fits), 'full' (wait until it is full), 'unload'
// (load nothing), 'none' (just stop) or 'pass' (through it without stopping). Between them there may be
// via points: a piece of track to go over ({ via: [x, y, p] }). A stop may name a platform (lane: the y,
// or x, of its track): the train keeps to it, unless it is blocked for long. It finds its way (wayfind.js), sets the switches as it comes
// to them, passes other stations without stopping, and turns round where that is the way. "Go to depot" sends
// it to the depot chosen (depotTo), where it is stored (storage.js); for coal or an overhaul (visit, shed) it goes to the nearest free one and on afterwards. A train
// without orders stands still and waits for some (PLAN §119; stuck.js tells the player).
// Per train: orders [{ id, mode, lane (or null) } or { id: 0, mode: 'pass', via }], at (index), any (any
// platform will do now; a repair engine: it gets out of the way, aside.js; others: 2 before they turn back for that, 3 on their way; 4: a repair engine on its way off a track others need, 5: it stands aside and its crew waves the others by, past signals that are at red only because of it), calling (at its stop now), depotRun ('', 'stay',
// 'visit'), job and mending (repair.js), plan { goal, turns } or null, lost.
import { UPKEEP } from '../data.js';
import { isYard } from './yardplan.js';
import { seatsOf } from './passengers.js';
import { carsLen } from './trains.js';
import { findWay } from './wayfind.js';
import { aside, away, clear, inBypass } from './aside.js';
import { held, nextPiece } from './path.js';
import { originOf, tilesLong } from './lie.js';
import { laneCell } from './stations.js';
import { hasCrane } from './repair.js';
import { PIECES, otherSide } from '../track/bits.js';

export const MODES = ['auto', 'full', 'unload', 'none', 'pass'], MAX_ORDERS = 24;
export const WAVES = 5;
const LEAVES = 4, WAVE = 150, MOST = 3000, LOOK = 25, LONG = 40, TURN = -1200;                                  // a repair engine lets others by first: steps between looks, and how many before it goes all the same; then it waits for its turn at red (tr.blocked counts up from TURN) and lets nobody by until it is over
const ROUND = 130, TIMES = 2.5;                              // to have the engine in front a way may be this many times as long as the plain one, and this many tiles more
export const TWICE = 2, REST = 1200, LINE = 30;                    // turning back for the same train: times, and steps before it tries again (long enough for the player to be told); steps between looks for a way that brings the engine to the front
const ONCE = 0.5;                                            // to a depot or to mend track the engine's side counts for this much of what it does on a route: it runs there once (PLAN §126.2)
const OFF = 60;                                              // tiles: how near a repair engine has to be for that
export const TURN_WAIT = 10, AGAIN = 25;                    // steps: standing before running back; between tries to fill up
export const freshOrders = () => ({ orders: [], at: 0, any: false, calling: false, depotRun: '', depotTo: 0, home: 0, plan: null, lost: false, job: new Map(), mending: 0, gave: [] });
/** Does the train stop for this order? */
export const stops = o => o.mode !== 'pass';
/** Does it find its own way? (Not while the player drives it.) */
export const routed = tr => !tr.drive && (tr.orders.some(stops) || tr.depotRun !== '' || tr.job.size > 0 || tr.any === LEAVES || tr.any === WAVES);

const same = (q, s) => q.x === s[0] && q.y === s[1] && q.p === s[2] && q.s === s[3];
/** The place on a way where the head stops to set back: [x, y, p, s, tiles into that piece], or null. */
function stopOf(way) {
  if (way.place) return way.place; if (!way.stop || way.turnNow) return null; const [e, dir, at] = way.stop; let d = 0;
  for (const [x, y, p, s] of dir === 0 ? e.pieces : [...e.pieces].reverse().map(([x, y, p, s]) => [x, y, p, otherSide(p, s)])) { const l = PIECES[p].len; if (d + l >= at - 1e-6) return [x, y, p, s, Math.min(l, Math.round((at - d) * 1e6) / 1e6)]; d += l; }      // rounded: the same in a loaded game, whose edges may run the other way
  return null;
}

export class Orders {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; }
  /** Does train tr find its own way? */
  routed(tr) { return routed(tr); }
  /** Has it nowhere to go? Then it stands and waits for the player to give it stops. */
  idle(tr) { return !tr.drive && !routed(tr); }

  // ---- the list ----
  /** Give a train a new list of orders. */
  set(tr, orders) {
    const st = this.world.stations.list; if (hasCrane(tr)) orders = [];       // it only repairs
    tr.orders = orders.filter(o => o.via || st.has(o.id)).slice(0, MAX_ORDERS).map(o => (o.via ? { id: 0, mode: 'pass', via: [...o.via] } : { id: o.id, mode: MODES.includes(o.mode) ? o.mode : 'auto', lane: o.lane ?? null }));
    tr.hauls = {}; tr.at = tr.orders.length ? tr.at % tr.orders.length : 0; tr.calling = tr.any = false; this.replan(tr); this.world.passengers.journeys.touch();
  }
  /** Add a stop at the end (not twice in a row). */
  add(tr, id) { if (hasCrane(tr) || tr.orders.length >= MAX_ORDERS || tr.orders.at(-1)?.id === id) return false; this.set(tr, [...tr.orders, { id, mode: 'auto' }]); return true; }
  /** Go over piece p of tile (x, y) between the stops. */
  addVia(tr, x, y, p) {
    if (hasCrane(tr) || tr.orders.length >= MAX_ORDERS || !(this.world.track.bitsAt(x, y) & (1 << p)) || tr.orders.at(-1)?.via?.join() === `${x},${y},${p}`) return false;
    this.set(tr, [...tr.orders, { via: [x, y, p] }]); return true;
  }
  /** The platforms of a station: the y (or x) of each of its tracks. */
  lanes(s) { const c = originOf(s)[1]; return s.tracks.map(o => o + c).sort((a, b) => a - b); }
  /** Any platform, the first, the second, ... */
  nextLane(tr, i) {
    const o = tr.orders[i], s = o && this.world.stations.list.get(o.id); if (!s) return;
    const all = [null, ...this.lanes(s)]; o.lane = all[(all.indexOf(o.lane) + 1) % all.length]; if (i === tr.at) { tr.any = false; this.replan(tr); }
  }
  /** Stations (ids) this train stops at with a platform shorter than its wagons (or those it would have). */
  tooShort(tr, wagons = tr.wagons) { const L = carsLen(tr.loco, wagons); return [...new Set(tr.orders.filter(o => stops(o) && tilesLong(this.world.stations.list.get(o.id) || { len: Infinity }) < L).map(o => o.id))]; }
  remove(tr, i) { if (i < tr.at) tr.at--; this.set(tr, tr.orders.filter((_, k) => k !== i)); }
  cycle(tr, i) {
    const o = tr.orders[i]; if (!o) return; if (o.via) return this.stopAt(tr, i);
    this.world.passengers.journeys.touch(); o.mode = MODES[(MODES.indexOf(o.mode) + 1) % MODES.length];
    if (!stops(o) && !tr.orders.some(stops)) o.mode = MODES[0];               // one stop must be left
    if (i === tr.at) this.replan(tr);
  }
  /** Stop at the station that order i only leads through: a via point on its track, or "Drive through" (PLAN §124.2). True if there is one. */
  stopAt(tr, i) {
    const o = tr.orders[i], s = o && (o.via ? this.world.stations.stationAt(o.via[0], o.via[1]) : this.world.stations.list.get(o.id)); if (!s || (!o.via && stops(o))) return false;
    const n = tr.orders.length, near = k => n > 1 && tr.orders[(i + k + n) % n].id === s.id && stops(tr.orders[(i + k + n) % n]);
    if (near(-1) || near(1)) this.remove(tr, i); else this.set(tr, tr.orders.map((q, k) => (k === i ? { id: s.id, mode: 'auto', lane: q.lane ?? null } : q)));      // it calls there just before or after already
    return true;
  }
  goTo(tr, i) { if (tr.orders[i]) { tr.at = i; tr.calling = tr.any = false; this.replan(tr); } }
  /** To depot `id` (0: the nearest) and into storage there, at once if it stands in it; again: never mind. */
  toDepot(tr, id = 0) {
    const S = this.world.storage, here = this.world.trains.inDepot(tr); if (S.has(tr) || tr.inside > 0) return;
    if (here && (!id || id === here.id)) return S.enter(tr, here);
    const off = tr.depotRun === 'stay' && (!id || id === tr.depotTo);
    tr.depotTo = off ? 0 : id || S.choices(tr).find(c => c.tiles !== null)?.d.id || 0; tr.depotRun = off ? '' : 'stay'; tr.home = 0; tr.calling = tr.any = false; tr.hold = false; this.replan(tr);
  }
  /** Depot `id` came or went: trains on their way there look again. */
  depotChanged(id) { for (const tr of this.world.trains.list.values()) if (tr.depotRun && (!tr.depotTo || tr.depotTo === id)) this.replan(tr); }
  replan(tr) { tr.plan = null; tr.lost = false; }
  /** A station went away: out of every list. */
  forget(id) { for (const tr of this.world.trains.all()) if (tr.orders.some(o => o.id === id)) { const gone = tr.orders.slice(0, tr.at).filter(o => o.id === id).length; tr.at -= gone; this.set(tr, tr.orders.filter(o => o.id !== id)); } }

  /** The routes that call at station id, and what `forget` leaves of them, to put back if it returns: [[train, orders, at, left]]. */
  note(id) { return this.world.trains.all().filter(tr => tr.orders.some(o => o.id === id)).map(tr => [tr.id, tr.orders.map(o => ({ ...o })), tr.at, JSON.stringify(tr.orders.filter(o => o.id !== id))]); }
  /** Give trains their noted routes back, unless the player changed them since. */
  restore(list) { for (const [id, orders, at, left] of list) { const tr = this.world.trains.get(id); if (tr && JSON.stringify(tr.orders) === left) { tr.at = at; this.set(tr, orders); } } }

  // ---- finding the way ----
  /** Tiles from the head to where the plan has the train stop and set back, along pieces ([{ q, at }] of the claims, or its path). Infinity: not there. */
  toStop(tr, pieces) {
    const s = tr.plan?.stop; if (!s) return Infinity;
    if (pieces === tr.path) { const q = tr.path.at(-1); return same(q, s) ? Math.abs(s[4] - tr.d) : Infinity; }
    const a = pieces.find(o => same(o.q, s)); return a ? a.at + s[4] : Infinity;
  }
  goals(tr, to = tr.orders[tr.at]?.id, lane = null) {
    const { stations: st, track, trains } = this.world;
    if (to === 'job') return this.world.repair.goals(tr);
    const one = tr.depotRun === 'stay' && tr.depotTo; if (to === 'depot' && one) { const d = st.depots.get(one); return d ? [{ x: d.x, y: d.y, p: d.p }] : []; }      // the one chosen, also while another is on its way into it
    if (to === 'depot') return [...st.depots.values()].filter(d => { if (tr.depotRun === 'shed' && !d.shed) return false; const o = trains.occ.get(trains.key(d.x, d.y, d.p)); return !o || o === tr.id; }).map(d => ({ x: d.x, y: d.y, p: d.p }));
    const s = st.list.get(to), out = [];
    if (s && lane !== null && !this.lanes(s).includes(lane)) lane = null;       // that platform is gone
    if (s) for (const o of s.tracks) if (lane === null || originOf(s)[1] + o === lane) for (let i = 0; i < s.len; i++) { const [x, y, p] = laneCell(s, o, i); if (track.bitsAt(x, y) & (1 << p)) out.push({ x, y, p, whole: true }); }
    if (s && lane !== null) out.beside = this.goals(tr, to);      // it would stop at the other platforms too, so no way leads through them
    return out;
  }
  /** The pieces an order leads to; any: whatever platform it names. */
  goalsOf(tr, o, any = false) {
    if (!o?.via) return this.goals(tr, o?.id, any ? null : o?.lane ?? null);
    const [x, y, p] = o.via; return this.world.track.bitsAt(x, y) & (1 << p) ? [{ x, y, p }] : [];
  }
  /** The station it is on its way to (0: a depot, track to repair, a via point, or none). */
  goal(tr, at = tr.at) { const o = tr.orders[at]; return tr.depotRun || tr.job.size || !o || !stops(o) ? 0 : o.id; }
  /** Is path piece q what order o (a via point or a station to pass) leads over? (Track that is gone counts: it is left out.) */
  over(o, q) { return o.via ? !(this.world.track.bitsAt(o.via[0], o.via[1]) & (1 << o.via[2])) || q.x === o.via[0] && q.y === o.via[1] && q.p === o.via[2] : this.world.stations.stationAt(q.x, q.y)?.id === o.id; }
  /** The order it is on once it has run over piece q as well. */
  after(tr, at, q) { for (let n = tr.orders.length; n-- && tr.orders[at] && !stops(tr.orders[at]) && this.over(tr.orders[at], q);) at = (at + 1) % tr.orders.length; return at; }

  /** The way for order number `at` (or to the depot or its job): through its via points to the next stop. opts as findWay's. */
  way(tr, opts = {}, at = tr.at, any = tr.any) {
    const w = this.world; if (tr.v > 0) opts = { ...opts, keep: w.claims.kept(tr) };
    if (tr.depotRun || tr.job.size) opts = { ...opts, mind: tr.any || opts.avoid ? 0 : ONCE };
    if (tr.depotRun) return findWay(w, tr, this.goals(tr, 'depot'), opts);
    if (tr.job.size) return findWay(w, tr, this.goals(tr, 'job'), opts) || w.repair.offWay(tr, opts.turn);
    let way = null;
    for (let n = 0; n < tr.orders.length; n++, at = (at + 1) % tr.orders.length) {
      const o = tr.orders[at], goals = this.goalsOf(tr, o, any);
      if (!goals.length && !stops(o)) continue;              // its track is gone: on to the next
      const calm = !opts.avoid && !any, late = calm ? w.facing.late(tr, at) : 0;      // getting out of another's way comes before the engine in front
      let leg = findWay(w, tr, goals, { ...(way ? { from: way.node, on: true, avoid: opts.avoid } : { ...opts, setBack: !!opts.turn && calm && tr.station > 0 }), late, mind: calm });
      if (leg && !way && opts.turn && calm && leg.tiles > ROUND) { const plain = findWay(w, tr, goals, opts); if (plain && leg.tiles > TIMES * plain.tiles + ROUND) leg = plain; }      // not half the map round for it
      if (!leg) return way && { ...way, cut: true };
      if (!way) way = leg; else {
        way = { ...leg, edges: [...way.edges, ...leg.edges], turns: way.turns, turnNow: way.turnNow, cut: way.cut, stop: way.stop };
        if (!way.cut) for (const [k, v] of leg.turns) { if ((way.turns.get(k) ?? v) !== v) { way.cut = true; break; } way.turns.set(k, v); }
        way.cut ||= leg.cut;
      }
      if (stops(o) || way.turnNow) return way;
    }
    return way;
  }

  /** Where it is going: 'depot', 'job' (repair.js) or a station's id. */
  dest(tr) { return tr.depotRun ? 'depot' : tr.job.size ? 'job' : tr.orders[tr.at]?.id; }

  /**
   * Before a routed train moves: false to go on, true when it stays where it is this step (it called
   * again, begins to turn round, or has no way).
   */
  hold(tr, tried = false) {
    const w = this.world, still = tr.v === 0;
    if (still && !tried && !tr.lost && tr.job.size && !tr.depotRun && w.upkeep.low(tr) && !w.trains.inDepot(tr)) { tr.depotRun = 'visit'; this.replan(tr); }      // a repair train fills up first
    if (tr.calling) {
      const o = tr.orders[tr.at], s = w.stations.list.get(tr.station);
      if (o && s && o.mode === 'full' && !this.isFull(tr, s)) { tr.wait = AGAIN; w.trains.callAt(tr, s); return true; }
      tr.calling = tr.any = false; tr.at = tr.orders.length ? (tr.at + 1) % tr.orders.length : 0; this.replan(tr);
      if (!tr.depotRun) tr.depotRun = w.upkeep.due(tr);
    }
    if (!tr.depotRun && !tr.job.size && tr.orders[tr.at] && !stops(tr.orders[tr.at])) {        // over a via point: on to the next
      let at = tr.at; for (const q of tr.path) at = this.after(tr, at, q);
      if (at !== tr.at) { tr.at = at; if (!tr.plan || tr.plan.cut) this.replan(tr); }
    }
    const goal = this.goal(tr), there = still && tr.plan?.stop && this.toStop(tr, tr.path) < 0.1;
    if (tr.any === WAVES && !this.barred(tr) && (++tr.blocked < WAVE || (tr.blocked < MOST && this.waited(tr)))) return true; if (tr.any === WAVES) { tr.any = false; tr.plan = null; tr.blocked = 0; }
    if (there && hasCrane(tr) && (tr.any === true || tr.any === LEAVES) && this.waited(tr)) { tr.any = WAVES; return this.follow(tr, { turnNow: true }); }      // turned it holds no track behind it
    if (tr.any === LEAVES && (there || tr.plan?.version !== w.graph.version)) { tr.any = false; tr.plan = null; return true; }
    if (there && tr.any === 3 && !hasCrane(tr)) { const way = this.way(tr, { turn: true }, tr.at, false); if (way && !way.turnNow) { tr.any = false; return this.follow(tr, way); } }      // it came there forwards
    if (there) return this.follow(tr, { turnNow: true });         // its tail is clear of the switch: back another way
    if (still && goal && tr.station === goal) { tr.wait = AGAIN; w.trains.callAt(tr, w.stations.list.get(goal)); tr.calling = true; return true; }   // its only stop
    if (tr.any === true && tr.flip && !still && !tr.behind && !hasCrane(tr) && w.tick % LINE === tr.id % LINE) {      // it has the line again: a way that brings the engine to the front, if there is one (PLAN §126.2)
      const way = this.way(tr, {}, tr.at, false); if (way && !way.node.flip) { tr.any = false; return this.follow(tr, way); }
    }
    if (tr.plan?.version === w.graph.version) return still && this.lets(tr);
    if (tr.lost && tr.lost === w.graph.version && !still) return true;
    if (tr.lost === -w.graph.version) return true;           // tried standing still: no way until the track changes
    if (tr.job.size) { w.repair.prune(tr); if (!routed(tr)) return false; }
    if (hasCrane(tr)) tr.any = false;
    const way = this.way(tr, { turn: still });
    if (!way) {
      if (tr.depotRun === 'shed' && tr.wear >= UPKEEP.wear.auto) { tr.depotRun = 'visit'; return this.hold(tr, true); }       // no way to a shed: any depot
      if (tr.depotRun === 'visit' || tr.depotRun === 'shed') { tr.depotRun = ''; return this.hold(tr, true); }
      tr.plan = null; tr.lost = still ? -w.graph.version : w.graph.version;
      return true;
    }
    return this.follow(tr, way) || (still && this.lets(tr));
  }
  follow(tr, way) {
    tr.lost = false; tr.plan = { version: this.world.graph.version, turns: way.turnNow ? new Map() : way.turns, cut: !!way.cut, stop: stopOf(way) };
    if (!way.turnNow) return false;
    tr.wait = TURN_WAIT; tr.turn = true;
    return true;
  }
  /** Turned round: plan again from here. One that gave up keeps clear of the trains it gave up for, or it would turn straight back. */
  turned(tr) {
    if (!routed(tr)) return; if (tr.any === WAVES) { tr.plan = null; tr.blocked = 0; return; } if (tr.any === LEAVES) { tr.any = false; this.leave(tr, true); return; } if (hasCrane(tr) && tr.any && (this.stepAside(tr, true) || this.stepAside(tr))) return;
    if (tr.any === 2) { const way = aside(this.world, tr); if (way && !way.turnNow) { tr.any = way.more ? 2 : 3; this.follow(tr, way); return; } }
    if (tr.any === 3) { tr.any = false; this.replan(tr); return; }                 // there, and facing the way it wants to go: it waits (meet.js)
    this.replan(tr); const way = tr.any && this.way(tr, { avoid: true });
    if (way) this.follow(tr, way);
  }

  /** Blocked for long by a train that isn't going on: another way round, else on to the next stop, else wait. */
  giveUp(tr) {
    if (tr.any === LEAVES) { tr.any = false; this.replan(tr); return; }
    if (hasCrane(tr)) { if (!this.stepAside(tr)) { const way = this.way(tr, { avoid: true }); if (way) this.follow(tr, way); } return; }
    if (this.gaveUp(tr) || this.makeRoom(tr) || this.sendOff(tr)) return;
    const r = this.otherWay(tr); if (r) { if (r.way.turnNow) this.gives(tr); tr.at = r.at; tr.any = true; this.follow(tr, r.way); }
  }
  /** Another way for a train that is blocked, turning if need be, to this stop or else the next: { way, at } or null. */
  otherWay(tr) {
    for (const at of [tr.at, ...(tr.orders.length > 1 && !tr.depotRun && !tr.job.size ? [(tr.at + 1) % tr.orders.length] : [])]) { const way = this.way(tr, { turn: true, avoid: true }, at, true); if (way) return { way, at }; }
    return null;
  }

  // A train that turned back TWICE for the same other one waits for it from then on, engine as it stands, and tries again only after REST steps, or as soon
  // as something has changed (PLAN §126.2): one of them called at a station, or the track or a signal did. Per train: gave [[the other's id, the version of the track then, times, the step of the last]].
  gaveUp(tr) { const g = this.gave(tr); return !!g && g[2] >= TWICE && this.world.tick - g[3] < REST; }
  gave(tr) { return tr.gave.find(([id, v]) => id === tr.behind && v === this.world.graph.version); }
  gives(tr) { this.world.stuck.earning.turnsBack(tr, tr.behind); const v = this.world.graph.version, n = (this.gave(tr)?.[2] || 0) + 1; tr.gave = [...tr.gave.filter(g => g[0] !== tr.behind && g[1] === v), [tr.behind, v, n, this.world.tick]]; }
  /** Train tr called at another station than before: it has moved on, for all that waited for it. */
  moved(tr) { tr.gave = []; for (const o of this.world.trains.list.values()) if (o.gave.length) o.gave = o.gave.filter(([id]) => id !== tr.id); }

  /** On the line with another coming towards it: back to the nearest place where that one can pass (aside.js). False if it needn't, or can't. */
  makeRoom(tr) {
    const was = tr.any; if (was > 1) tr.any = false; const way = aside(this.world, tr); if (!way) { tr.any = was; return false; }      // also if somebody got in its way there
    if (way.turnNow) { this.gives(tr); if (was < 2) this.world.stuck.backs.note(tr, tr.behind); } tr.any = way.turnNow ? 2 : 3; this.follow(tr, way); return true;
  }
  /** A repair engine that isn't mending and stands in tr's way, or near it on a track where trains pass: it goes elsewhere. True if one does. */
  sendOff(tr) {
    const h = tr.path.at(-1), w = this.world;
    for (const o of w.trains.list.values()) if (hasCrane(o) && !o.any && !o.drive && o.v === 0 && !o.hold && !o.wait && !(o.broke > 0) && !w.repair.spot(o)) { const q = o.path.at(-1); if (((o.id === tr.behind && !o.job.size) || ((o.id === tr.behind || Math.hypot(q.x - h.x, q.y - h.y) < OFF) && inBypass(w, o))) && this.leave(o)) return true; }
    return false;
  }
  /** Repair engine tr goes to a track nobody needs: without work it stays there. False: there is none. */
  leave(tr, ahead = false) { const way = away(this.world, tr, ahead); if (!way) return false; tr.any = LEAVES; this.follow(tr, way); return true; }
  /** Does a train stand right in front of it, held by it and not by a signal? */
  barred(tr) { for (const o of this.world.trains.list.values()) if (o.behind === tr.id && !o.atRed && o.v === 0) return true; return false; }
  /** Does a train at a red signal wait for repair engine tr, or for the block it stands in, or is one on its way through that? */
  waited(tr) {
    const S = this.world.signals; if (!S.size || this.barred(tr)) return false; const C = this.world.claims, P = S.parts(), b = P.get(C.key(tr.path.at(-1)));
    for (const o of this.world.trains.list.values()) {
      if (o === tr || !routed(o) || o.hold) continue; if (o.atRed) { const n = o.behind !== tr.id && S.at(o.path.at(-1)) && nextPiece(this.world, o.path.at(-1), o); if (o.behind === tr.id || (n && P.get(C.key(n)) === b)) return true; }
      else if (o.v > 0 && S.users().get(b)?.has(o)) return true;
    }
    return false;
  }
  /** A repair engine in the way of others: to where it isn't (aside.js). False if it needn't, or can't. */
  stepAside(tr, ahead = false) { const way = aside(this.world, tr, { ahead }); tr.any = way?.more ? 2 : !!way; if (way) this.follow(tr, way); return !!way; }

  /** Does a repair engine that wants to set out let others by first? */
  lets(tr) {
    if (!hasCrane(tr) || tr.any || tr.plan.stop || tr.behind || clear(this.world, tr)) return false;
    if (tr.blocked < 0) return false; if (++tr.blocked > LONG) { tr.blocked = TURN; return false; }
    tr.wait = LOOK; return true;
  }
  /** Coming to a switch: plan again with the trains as they are now, so it takes the track that is free. */
  choose(tr) {
    if (tr.plan?.stop) return false;                         // on its way to where it sets back: it keeps to that
    const way = this.way(tr);
    if (way) tr.plan = { version: this.world.graph.version, turns: way.turns, cut: way.cut, stop: null };
    return !!way;
  }
  /** Is it coming out of a siding, a track with one end, with its tail still on it? */
  fromSiding(tr) { const g = this.world.graph, e = g.at.get(this.world.claims.key(tr.path[held(tr)]))?.e, ends = e ? [e.a, e.b].filter(n => g.nodes.get(n).kind === 'end') : []; return ends.length === 1 && e.len < 2 * tr.len; }
  /** Long before a red signal: another way on that has no train on it, if there is one. */
  detour(tr) {
    if (hasCrane(tr)) return this.giveUp(tr); if (!this.gaveUp(tr) && (this.makeRoom(tr) || this.sendOff(tr))) return;
    const way = this.way(tr, { avoid: true }, tr.at, true) || (tr.depotRun && this.way(tr, { avoid: true, turn: true }, tr.at, true)); if (way) { tr.any = true; this.follow(tr, way); return; }
    const o = this.world.trains.list.get(tr.behind); if (o && o.behind === tr.id && o.v === 0 && !o.hold && this.fromSiding(o) && !aside(this.world, o)) this.giveUp(tr);      // each waits for the other, and that one has only a siding behind it: this one goes back the way it came (PLAN §130.1)
  }

  /** The next stop where riders may get off (an id), or null. */
  nextFor(tr) {
    for (let k = 1; k <= tr.orders.length; k++) { const o = tr.orders[(tr.at + k) % tr.orders.length], s = this.world.stations.list.get(o.id); if (s && !isYard(s.cls) && o.mode !== 'none' && stops(o)) return o.id; }
    return null;
  }

  /** Nothing more to load at station s for this train? */
  isFull(tr, s) {
    const w = this.world, ind = w.industries.get(s.ind);
    if (!isYard(s.cls)) return w.passengers.onBoard(tr.id) >= seatsOf(tr.wagons);
    if (ind && (ind.type === 'workshop' || ind.type === 'factory')) return true;
    return (s.cls === 'bulk' ? w.bulk : w.gantry).idle(tr, s);
  }

  // ---- the whole route, for the map and the warning ----
  /** Every edge of a train's round: Map edge id -> edge, dirs: edge id -> the ways it runs over it (1 from a to b, 2 back, 3 both), and missing: the orders it can't reach. */
  round(tr) {
    const edges = new Map(), dirs = new Map(), missing = []; let from = null;
    if (tr.orders.length < 2 || !tr.orders.some(stops)) return { edges, dirs, missing };
    for (let k = -1; k < tr.orders.length; k++) {            // the first leg only brings it to the last stop
      const i = (k + tr.orders.length) % tr.orders.length, after = tr.orders[(i + tr.orders.length - 1) % tr.orders.length], way = findWay(this.world, tr, this.goalsOf(tr, tr.orders[i]), from ? { from, on: !stops(after) } : { turn: true });
      if (!way) { missing.push(i); continue; }
      from = way.node;
      if (k >= 0) for (const [e, dir] of way.edges) { edges.set(e.id, e); dirs.set(e.id, (dirs.get(e.id) || 0) | (dir ? 2 : 1)); }
    }
    return { edges, dirs, missing: [...new Set(missing)] };
  }

  // ---- save ----
  export(tr) {
    const v = this.world.graph.version;
    return { orders: tr.orders.map(o => [o.id, o.mode, o.lane ?? null, o.via ?? null]), at: tr.at, any: tr.any, calling: tr.calling, depotRun: tr.depotRun, depotTo: tr.depotTo,
      job: [...tr.job.values()], mending: tr.mending, turns: tr.plan?.version === v ? [...tr.plan.turns] : null, cut: !!tr.plan?.cut, stop: tr.plan?.version === v ? tr.plan.stop || null : null, lost: tr.lost === v ? 1 : tr.lost === -v ? -1 : 0, gave: tr.gave.filter(g => g[1] === v).map(([id, , n, at]) => [id, n, at]) };
  }
  import(o) {
    const v = this.world.graph.version, key = q => this.world.trains.key(...q);
    return { job: new Map(o.job.map(q => [key(q), q])), mending: o.mending, orders: o.orders.map(([id, mode, lane, via]) => (via ? { id, mode, via } : { id, mode, lane })), at: o.at, any: o.any, calling: o.calling, depotRun: o.depotRun, depotTo: o.depotTo, plan: o.turns && { version: v, turns: new Map(o.turns), cut: o.cut, stop: o.stop }, lost: o.lost ? o.lost * v : false, gave: o.gave.map(([id, n, at]) => [id, v, n, at]) };
  }
}
