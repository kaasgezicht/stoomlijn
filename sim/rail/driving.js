// A train driven by hand (PLAN §67): regulator, brake, direction and the way at the next switch are the player's. One at a time.
// What keeps trains safe stays on: it claims its track like any other (claims.js), and brakes by itself for red signals,
// other trains, the end of the track and speed limits when the driver doesn't. It stops nowhere by itself:
// standing with the regulator shut or the brake on, with a car at a platform, is a call at that station; the same for
// yards, water towers and depots. Its route waits: a call at a stop further on in it moves it on to there.
// Per train: drive { reg (0 to 4), brake (0 to 3), since (tiles run since its last call), guard (what the safety brake is on for, or '') } or null.
// The ways chosen are its plan's turns (path.js nextPiece).
import { STOCK } from '../data.js';
import { RUN_DT } from '../clock.js';
import { PIECES, turn } from '../track/bits.js';
import { nextPiece, plen, along } from './path.js';
import { Switches } from './switches.js';
import { stops } from './orders.js';
import { partsOf } from './trains.js';

export const REG = 4, BRAKE = 3;                             // notches of the levers
const FAR = 120, AGAIN = 1, KMH = 1 / 3.6, CREEP = 8 * KMH;  // tiles looked ahead; tiles to run before the same station is called at again

export class Driving {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; }

  /** The train driven by hand, or null. */
  get current() { for (const tr of this.world.trains.list.values()) if (tr.drive) return tr; return null; }

  /** The player takes over. A moving train runs on at half regulator, by the way it had planned. */
  take(tr) {
    const cur = this.current; if (cur === tr) return; if (cur) this.give(cur);
    if (tr.turn) { tr.turn = false; tr.wait = 0; }
    tr.drive = { reg: tr.v > 0 ? 2 : 0, brake: 0, since: tr.station ? 0 : FAR, guard: '' };
    tr.plan = { version: this.world.graph.version, turns: new Map(tr.plan?.turns), cut: false };
    tr.hold = tr.lost = tr.any = false; tr.blocked = 0; tr.pull = 0;
  }
  /** It goes on by itself. */
  give(tr) { if (!tr.drive) return; tr.drive = null; tr.blocked = 0; this.world.orders.replan(tr); }

  /** The ways chosen: facing end -> end. (A change of its route or the track may have dropped the plan.) */
  turns(tr) { return (tr.plan ||= { version: this.world.graph.version, turns: new Map(), cut: false }).turns; }

  set(tr, lever, n) { if (tr.drive) tr.drive[lever] = Math.max(0, Math.min(lever === 'reg' ? REG : BRAKE, Math.round(n))); }
  /** Forwards or backwards: only standing still, doors shut. */
  reverse(tr) {
    if (!tr.drive || tr.v > 0 || tr.wait > 0 || tr.load || !this.world.trains.turnRound(tr.id)) return false;
    this.turns(tr).clear(); return true;
  }
  /** Tiles it needs to stop with the brake full on. */
  brakingTiles(tr) { return tr.v * tr.v / (2 * STOCK.locos[tr.loco].brake) / 16; }

  /**
   * What the driver sees ahead (at: tiles from the head), each the first one or null: sw { at, key, ways: [{ dir (-1 left, 0, 1 right), to }], dir (the set one) },
   * signal { at, go }, limit { at, kmh } (lower than here), station { at (its far end), id }, end { at }. here: the limit now (km/h).
   */
  look(tr) {
    const w = this.world, T = w.trains, out = { here: T.limitHere(tr) / KMH, sw: null, signal: null, limit: null, station: null, end: null };
    let q = tr.path[tr.path.length - 1], at = -tr.d, stn = 0;
    for (let i = 0; i < FAR * 2 && at < FAR; i++) {
      const s = w.stations.stationAt(q.x, q.y), sid = s && !(s.id === tr.station && tr.drive?.since < AGAIN) ? s.id : 0;
      if (sid && !stn) stn = sid;
      if (stn && !out.station && sid !== stn) out.station = { at, id: stn };
      at += plen(q);
      const g = w.signals.size && !out.signal ? w.signals.at(q) : null; if (g) out.signal = { at, go: w.signals.shows(g).go };
      if (!out.sw) out.sw = this.switchAfter(tr, q, at);
      const n = nextPiece(w, q, tr);
      if (!n || (w.signals.size && w.signals.barred(n))) { out.end = { at }; break; }
      const v = Math.min(T.trackLimit(n), T.turnLimit(q, n)) / KMH; if (!out.limit && v < out.here - 0.5) out.limit = { at, kmh: v };
      q = n;
    }
    if (stn && !out.station) out.station = { at, id: stn };
    return out;
  }
  /** The switch met on leaving path piece q, if there is a choice. */
  switchAfter(tr, q, at) {
    const w = this.world, out = PIECES[q.p].sides.find(s => s !== q.s), pt = w.graph.point(q.x, q.y, out, q.p), i = pt.ends.findIndex(e => e.x === q.x && e.y === q.y && e.p === q.p);
    if (i < 0 || pt.partners[i].length < 2) return null;
    const ways = w.trains.branches(pt, i).filter(e => !w.signals.size || !w.trains.shut(e)).map(e => ({ dir: Math.sign(turn(pt.ends[i].h, (e.h + 4) % 8)), to: Switches.endKey(e) })).sort((a, b) => a.dir - b.dir);
    if (ways.length < 2) return null;
    const n = nextPiece(w, q, tr), set = n && Switches.endKey(n);
    return { at, key: Switches.endKey(q), ways, dir: ways.find(o => o.to === set)?.dir ?? 0, ends: pt.ends };
  }
  /** Take the way dir (-1, 0, 1) at the next switch. Returns null, or why not: 'none' (no such way), 'late' (it can't stop before it any more). */
  choose(tr, dir) {
    const sw = tr.drive && this.look(tr).sw, to = sw?.ways.find(o => o.dir === dir)?.to; if (!to) return 'none';
    if (sw.dir === dir) return null;
    if (tr.v > 0 && sw.at < this.brakingTiles(tr) + 1) return 'late';
    this.turns(tr).set(sw.key, to);
    if (!sw.ends.some(e => this.world.claims.owner(e, tr.id))) this.world.trains.switches.set(sw.key, to);      // seen at once
    return null;
  }
  /** A switch set by a tap in the world counts for the driver too. */
  flipped(key) { this.current?.plan?.turns.delete(key); }

  // ---- in Trains.run ----
  /** Before it moves: standing with the levers at rest it calls where it is. True when it stays where it is. */
  stand(tr) {
    const w = this.world, d = tr.drive; this.turns(tr); tr.plan.version = w.graph.version; d.guard = '';
    if (tr.calling) { tr.calling = false; if (tr.orders.length) tr.at = (tr.at + 1) % tr.orders.length; }
    if (tr.v > 0 || (d.reg > 0 && !d.brake)) return false;
    const s = this.platform(tr);
    if (s && (s.id !== tr.station || d.since >= AGAIN)) { this.call(tr, s); return true; }
    const fill = w.lineside.target(tr, []); if (fill && Math.abs(fill.at) < 0.7) { w.lineside.call(tr, fill.id); return true; }
    if (d.since >= AGAIN && w.trains.inDepot(tr)) { d.since = 0; tr.depotRun = ''; w.upkeep.depot(tr); }
    return true;
  }
  /** The station it stands at with the middle of any of its cars, or null: the engine counts too, so a stop a little short is good enough. */
  platform(tr) {
    const st = this.world.stations; let c = 0;
    for (const p of partsOf(tr.loco, tr.wagons)) {
      const mid = c + p.len / 2, { i } = along(tr, tr.flip ? tr.len - mid : mid), s = st.stationAt(tr.path[i].x, tr.path[i].y); if (s) return s;
      c += p.len + STOCK.gap;
    }
    return null;
  }
  call(tr, s) {
    const T = this.world.trains, n = tr.orders.length; let k = 0; while (k < n && !(stops(tr.orders[(tr.at + k) % n]) && tr.orders[(tr.at + k) % n].id === s.id)) k++;
    const own = k < n; if (own) { tr.at = (tr.at + k) % n; tr.calling = true; }
    tr.drive.since = 0; tr.wait = T.dwell(tr, s); T.callAt(tr, s, n > 0 && !own);
  }
  /** Its speed after this step (m/s), from the levers and what is safe. */
  speed(tr, allowed, pull, resist, mass, brake, why) {
    const d = tr.drive, reg = d.reg / REG, f = pull * reg;
    let v = Math.max(0, tr.v + (f - resist) / mass * RUN_DT);
    if (d.reg && !d.brake && f <= resist && tr.v < CREEP * reg) v = Math.min(CREEP * reg, tr.v + 0.3 * RUN_DT);      // slips, but gets over the hill
    v = Math.max(0, v - d.brake / BRAKE * brake * RUN_DT);
    if (v > allowed) { d.guard = why; v = Math.max(allowed, tr.v - brake * 2 * RUN_DT, 0); }
    return v;
  }
  /** Standing still, not by its own doing: what it waits for. */
  stopped(tr, stop) { if (stop && stop.at < 0.05 && (stop.kind === 'signal' || stop.kind === 'train')) { tr.behind = stop.id; tr.atRed = stop.kind === 'signal'; } }
}
