// A train driven by hand (PLAN §67): regulator, brake, direction and the way at the next switch are the player's. One at a time.
// What keeps trains safe stays on: it claims its track like any other (claims.js), and brakes by itself for red signals,
// other trains, the end of the track and speed limits when the driver doesn't. It stops nowhere by itself:
// standing with the regulator shut or the brake on, with a car at a platform, is a call at that station; the same for
// yards, water towers and depots. Its route waits: a call at a stop further on in it moves it on to there.
// To get out of a jam (PLAN §92) the driver may pass a signal at red, one at a time, or a one-way signal from behind: from there the
// train goes on sight, slowly, until a signal that shows clear or until no other train is in its block. Other trains still stop it.
// Per train: drive { reg (0 to 4), brake (0 to 3), since (tiles run since its last call), guard (what the safety brake is on for, or ''),
// turn (it stops to change direction), pass (the signal it may pass at red: its key, or 0), sight (it goes on sight) } or null.
// The ways chosen are its plan's turns (path.js nextPiece).
import { STOCK } from '../data.js';
import { RUN_DT } from '../clock.js';
import { PIECES, turn } from '../track/bits.js';
import { nextPiece, plen, along, held } from './path.js';
import { Switches } from './switches.js';
import { stops } from './orders.js';
import { partsOf } from './trains.js';

export const REG = 4, BRAKE = 3;                             // notches of the levers
const FAR = 120, AGAIN = 1, KMH = 1 / 3.6, CREEP = 8 * KMH, NEAR = 3;  // tiles looked ahead; tiles to run before the same station is called at again; a signal this near holds the train

export class Driving {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; }

  /** The train driven by hand, or null. */
  get current() { for (const tr of this.world.trains.list.values()) if (tr.drive) return tr; return null; }

  /** The player takes over. A moving train runs on at half regulator, by the way it had planned. */
  take(tr) {
    const cur = this.current; if (cur === tr || tr.inside > 0) return; if (cur) this.give(cur);
    if (tr.turn) { tr.turn = false; tr.wait = 0; }
    tr.drive = { reg: tr.v > 0 ? 2 : 0, brake: 0, since: tr.station ? 0 : FAR, guard: '', turn: false, pass: 0, sight: false };
    tr.plan = { version: this.world.graph.version, turns: new Map(tr.plan?.turns), cut: false };
    tr.hold = tr.lost = tr.any = false; tr.blocked = 0; tr.pull = 0;
  }
  /** It goes on by itself. */
  give(tr) { if (!tr.drive) return; tr.drive = null; tr.blocked = 0; this.world.orders.replan(tr); }

  /** The ways chosen: facing end -> end. (A change of its route or the track may have dropped the plan.) */
  turns(tr) { return (tr.plan ||= { version: this.world.graph.version, turns: new Map(), cut: false }).turns; }

  set(tr, lever, n) { if (!tr.drive) return; if (lever === 'reg' && n > 0) tr.drive.turn = false; tr.drive[lever] = Math.max(0, Math.min(lever === 'reg' ? REG : BRAKE, Math.round(n))); }
  /** Change direction: at once when it stands ready ('now'), else it brakes, stops, shuts its doors and does it then ('soon'); asked again before that: not after all ('off'). */
  reverse(tr) {
    const d = tr.drive; if (!d) return null; if (d.turn) { d.turn = false; return 'off'; }
    if (tr.v > 0 || tr.wait > 0 || tr.load || tr.broke > 0) { d.turn = true; d.reg = 0; d.brake = tr.v > 0 ? BRAKE : d.brake; return 'soon'; }
    this.turnNow(tr); return 'now';
  }
  turnNow(tr) { const d = tr.drive; this.world.trains.turnRound(tr.id); this.turns(tr).clear(); d.turn = false; d.pass = d.reg = d.brake = 0; d.guard = ''; }

  /** The signal that holds the train here (its key), 'under' when it stands over it at a platform, or 0. see: what look() found. */
  heldBy(tr, see = this.look(tr)) {
    const d = tr.drive, sig = this.world.signals; if (!d || d.pass || d.turn || tr.wait > 0 || tr.load || !sig.size) return 0;
    const near = Math.max(NEAR, this.brakingTiles(tr) + 1), s = [see.signal?.go === false && see.signal, see.end?.back && { at: see.end.at, key: see.end.back }].filter(o => o && o.at < near).sort((a, b) => a.at - b.at)[0];
    if (s) return s.key; return this.world.claims.astride(tr) && sig.holds(tr, tr.path[tr.path.length - 1], 'path') ? 'under' : 0;
  }
  /** The driver passes the signal that holds the train. Returns whether there was one. */
  pass(tr) { const k = this.heldBy(tr), d = tr.drive; if (!k) return false; if (k === 'under') d.sight = true; else d.pass = k; tr.atRed = false; tr.behind = 0; return true; }
  /** After moving (was: the piece its head was on): signals it has passed. */
  passed(tr, was) {
    const d = tr.drive, sig = this.world.signals; if (!d.pass && !d.sight) return;
    for (let i = tr.path.indexOf(was); i >= 0 && i < tr.path.length - 1; i++) {
      const front = sig.frontOf(tr.path[i]), back = sig.backOf(tr.path[i + 1]);
      if (d.pass && (d.pass === front || d.pass === back)) { d.pass = 0; d.sight = true; } else if (sig.list.has(front)) d.sight = false;
    }
  }
  /** Tiles it needs to stop with the brake full on. */
  brakingTiles(tr) { return tr.v * tr.v / (2 * this.world.upgrades.brakeOf(tr)) / 16; }

  /**
   * What the driver sees ahead (at: tiles from the head), each the first one or null: sw { at, key, ways: [{ dir (-1 left, 0, 1 right), to }], dir (the set one) },
   * signal { at, go (it lets this train by), key }, limit { at, kmh } (lower than here), station { at (its far end), id }, end { at, back (the key of a one-way signal seen from behind) }. here: the limit now (km/h).
   */
  look(tr) {
    const w = this.world, T = w.trains, out = { here: T.limitHere(tr) / KMH, sw: null, signal: null, limit: null, station: null, end: null };
    let q = tr.path[tr.path.length - 1], at = -tr.d, stn = 0;
    for (let i = 0; i < FAR * 2 && at < FAR; i++) {
      const s = w.stations.stationAt(q.x, q.y), sid = s && !(s.id === tr.station && tr.drive?.since < AGAIN) ? s.id : 0;
      if (sid && !stn) stn = sid;
      if (stn && !out.station && sid !== stn) out.station = { at, id: stn };
      at += plen(q);
      const g = w.signals.size && !out.signal ? w.signals.at(q) : null; if (g) { const key = w.signals.frontOf(q); out.signal = { at, key, go: tr.drive?.pass === key || !w.signals.holds(tr, q) }; }
      if (!out.sw) out.sw = this.switchAfter(tr, q, at);
      const n = nextPiece(w, q, tr);
      const back = n && w.signals.size && w.signals.barred(n) ? w.signals.backOf(n) : 0;
      if (!n || (back && back !== tr.drive?.pass)) { out.end = { at, back }; break; }
      const v = Math.min(T.trackLimit(n), T.turnLimit(q, n)) / KMH; if (!out.limit && v < out.here - 0.5) out.limit = { at, kmh: v };
      q = n;
    }
    if (stn && !out.station) out.station = { at, id: stn };
    return out;
  }
  /** The first other train on the way from piece q on, `at` tiles off, up to the next switch (or on along its set way: `far`): { at, id, stands (it is there, not only claimed) } or null. */
  first(tr, q, at, far = false) {
    const w = this.world, seen = new Set();
    for (; q && at < FAR; q = nextPiece(w, q, tr)) {
      const k = w.claims.key(q); if (seen.has(k)) return null; seen.add(k);
      const id = w.claims.owner(q, tr.id); if (id) return { at: Math.max(0, at), id, stands: [q.p, ...w.claims.crossing(q)].some(p => w.trains.occ.get(k - q.p + p) === id) };
      at += plen(q); if (!far && this.switchAfter(tr, q, at)) return null;
    }
    return null;
  }
  /**
   * What the cab says of other trains (PLAN §121): { ahead (the first on its way, see first()), ways: Map dir -> the train that way before the
   * next switch, or 0; back: it stands behind a train on one side of a switch it is over, and the other side is free }. see: what look() found.
   */
  traffic(tr, see) {
    const w = this.world, head = tr.path[tr.path.length - 1], go = e => { const [x, y, p] = e.split(',').map(Number), q = see.sw.ends.find(o => o.x === x && o.y === y && o.p === p); return { x, y, p, s: q.s }; };
    const ahead = this.first(tr, nextPiece(w, head, tr), plen(head) - tr.d, true), ways = new Map((see.sw?.ways || []).map(o => [o.dir, this.first(tr, go(o.to), 0)?.id || 0]));
    let back = false;
    if (ahead?.stands && ahead.at < NEAR && tr.v === 0) for (let i = tr.path.length - 2; i >= held(tr) && !back; i--) {
      const q = tr.path[i], n = tr.path[i + 1], sw = this.switchAfter(tr, q, 0); if (!sw) continue;
      back = sw.ways.some(o => { const [x, y, p] = o.to.split(',').map(Number), e = sw.ends.find(e => e.x === x && e.y === y && e.p === p); return (x !== n.x || y !== n.y || p !== n.p) && !this.first(tr, { x, y, p, s: e.s }, 0); });
    }
    return { ahead, ways, back };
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

  // ---- in Trains.run ----
  /** Before it moves: standing with the levers at rest it calls where it is. True when it stays where it is. */
  stand(tr) {
    const w = this.world, d = tr.drive; this.turns(tr); tr.plan.version = w.graph.version; d.guard = '';
    if (d.turn && tr.v === 0) this.turnNow(tr);
    if (d.pass && !w.signals.list.has(d.pass)) d.pass = 0;
    if (d.sight && w.tick % 10 === 0 && !w.signals.taken(tr.path[tr.path.length - 1], tr.id)) d.sight = false;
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
    v = Math.max(0, v - (d.turn ? 1 : d.brake / BRAKE) * brake * RUN_DT);
    if (v > allowed) { d.guard = why; v = Math.max(allowed, tr.v - brake * 2 * RUN_DT, 0); }
    return v;
  }
  /** Standing still, not by its own doing: what it waits for. */
  stopped(tr, stop) { if (stop && stop.at < 0.05 && (stop.kind === 'signal' || stop.kind === 'train')) { tr.behind = stop.id; tr.atRed = stop.kind === 'signal'; } }
}
