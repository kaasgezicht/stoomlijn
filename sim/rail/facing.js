// The engine in front (PLAN §100.1). A loop keeps the end that leads in front, turning on the spot changes it. For trains that find
// their way it is a matter of cost (wayfind.js), looking past the next stop (late): one that would run backwards round after round turns
// on the spot once and uses the loops from then on; with a loop at one end only it goes round that. A train without a route follows the
// switches as they are set, except that it takes a loop rather than the end of the line (or a depot there), that it turns at a station when
// it would go round backwards for ever, and that it finds its way to a depot when it is due there. All follows
// from the track, the stations and the train, but for what the player is told: once a game, when a train that is slower backwards has run most of
// FEW legs that way, that it is (tr.legs: tiles since the last station, those with the engine at the back, legs mostly so; told, hint: its id).
import { PIECES, otherSide } from '../track/bits.js';
import { STOCK } from '../data.js';
import { along, flipPiece, nextPiece, plen } from './path.js';
import { findWay, place, wallsOf } from './wayfind.js';
import { stops } from './orders.js';

const FAR = 400, NEAR = 80, WALK = 5000;                     // tiles looked at: ahead for a loop, back along the way it came; pieces for a whole round
const FEW = 4, SHORT = 10;                                   // legs with the engine at the back before the player hears of it; tiles: a leg shorter than that doesn't count
const LATER = 0.9, ROUNDS = 20;                              // what the next leg counts for beside this one; rounds looked ahead

export class Facing {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.key = ''; this.known = new Map(); this.stops = new Map(); this.values = new Map(); this.told = false; this.hint = 0; }

  export() { return { told: this.told }; }
  import(o) { this.told = !!o.told; }
  /** How fast train tr may go with its engine at the back, if that is slower than in front; else 0. */
  slower(tr) { const l = STOCK.locos[tr.loco]; return l.tenderFirst < l.vmax ? l.tenderFirst : 0; }
  /** Train tr ran `moved` tiles. */
  ran(tr, moved) { tr.legs[0] += moved; if (tr.flip) tr.legs[1] += moved; }
  /** It called at another station than before. */
  called(tr) {
    const [all, back, n] = tr.legs, w = this.world; tr.legs = [0, 0, n + (all > SHORT && back > all / 2 ? 1 : 0)];
    if (!this.told && tr.legs[2] >= FEW && tr.flip && this.slower(tr) && !w.guide.on && !w.lesson.on) { this.told = true; this.hint = tr.id; }
  }

  /** Forget what was worked out when track, signals or stations have changed. */
  fresh() {
    const w = this.world, key = `${w.graph.version},${w.stations.version}`;
    if (key !== this.key) { this.key = key; this.known.clear(); this.stops.clear(); this.values.clear(); }
  }
  /** Is there a station on edge e? */
  stop(e) {
    let is = this.stops.get(e.id);
    if (is === undefined) { const st = this.world.stations; is = e.pieces.some(([x, y]) => st.stationAt(x, y)); this.stops.set(e.id, is); }
    return is;
  }

  /**
   * Every way on from an edge run in one direction: calls f(edge, dir, tiles up to its start) for each; f says whether to go on past it.
   * One-way signals seen from behind end a way.
   */
  walk(q, f) {
    const g = this.world.graph, walls = wallsOf(this.world), enter = q => place(g, q);
    const first = enter(q), todo = first ? [[first, 0]] : [], seen = new Set();
    while (todo.length) {
      const [{ e, dir, off }, d] = todo.shift(), k = `${e.id},${dir}`; if (seen.has(k)) continue; seen.add(k);
      if (!f(e, dir, d) || walls.get(e.id)?.some(([w, at]) => w === dir && at >= off - 1e-6)) continue;
      const [x, y, p, s] = dir === 0 ? e.pieces.at(-1) : e.pieces[0], n = g.point(x, y, dir === 0 ? otherSide(p, s) : s, p), j = n.ends.findIndex(o => o.x === x && o.y === y && o.p === p);
      for (const m of j < 0 ? [] : n.partners[j]) { const to = enter(n.ends[m]); if (to) todo.push([to, d + e.len]); }
    }
  }
  /**
   * What lies behind end b of point pt for a train that comes out of end i: { stop (a station, or more track than is looked at), back
   * (it comes round to where it came from, heading the other way, after more than its own length) }. Every way over the switches further on counts.
   */
  behind(pt, i, b, len) {
    const from = new Map(), out = { stop: false, back: false };                  // from: the way it came, run back: edge and direction -> tiles behind pt
    this.walk(pt.ends[i], (e, dir, d) => { const k = `${e.id},${dir}`; if (!from.has(k)) from.set(k, d); return d + e.len < NEAR; });
    this.walk(b, (e, dir, d) => {
      const r = from.get(`${e.id},${dir}`); if (r !== undefined) { if (d + r >= len + 0.5) out.back = true; return false; }
      if (this.stop(e) || d > FAR) { out.stop = true; return false; } return true;
    });
    return out;
  }

  /** The end a train without a route takes at a switch instead of the set one (`set`), or null: out of end i of point pt, a loop rather than an empty end of the line. */
  instead(tr, pt, i, set) {
    if (!set) return null; this.fresh();
    const key = `${set.x},${set.y},${set.p}|${pt.ends[i].x},${pt.ends[i].y},${pt.ends[i].p}|${tr.len}`; let to = this.known.get(key);
    if (to === undefined) {
      const at = this.behind(pt, i, set, tr.len); to = null;
      if (!at.stop && !at.back) to = this.world.trains.branches(pt, i).find(b => b !== set && this.behind(pt, i, b, tr.len).back) || null;
      this.known.set(key, to);
    }
    return to;
  }

  /** A train without a route is about to leave a station: true if it turns on the spot first. It goes to a depot by itself when it is due there. */
  leave(tr) { tr.depotRun = this.world.upkeep.due(tr); return !tr.depotRun && tr.flip && this.round(tr, tr.path[tr.path.length - 1]) && this.round(tr, flipPiece(tr.path[along(tr, tr.len).i]), true); }
  /** Would train tr go round for ever from piece q on, by loops at both ends or on a ring, never to turn at the end of the line? calls: or does it come to another station that way (a ring with a line to a terminus)? */
  round(tr, q, calls = false) {
    const been = new Set(), sig = this.world.signals, st = this.world.stations; let other = false;
    for (let n = 0; n < WALK; n++) {
      const k = `${q.x},${q.y},${q.p},${q.s}`; if (been.has(k)) return true; been.add(k);
      if (calls) { const s = st.stationAt(q.x, q.y); other ||= !!s && s.id !== tr.station; }
      q = nextPiece(this.world, q, tr); if (!q || (sig.size && sig.barred(q))) return other;
    }
    return false;
  }

  /**
   * What it costs train tr, over all the rounds to come, to arrive at order `at` with its engine at the back rather than in front (below 0: that is
   * better, as it has to turn next). Worked out from the ways between its orders on empty track, so it is the same for every train like it.
   */
  late(tr, at) {
    if (tr.orders.length < 2) return 0; this.fresh();
    const key = `${tr.loco},${tr.len},${tr.orders.map(o => `${o.id}/${stops(o)}/${o.lane}/${o.via}`).join(';')}`;
    let l = this.values.get(key); if (!l) this.values.set(key, l = this.worth(tr));
    return l[at] || 0;
  }
  worth(tr) {
    const w = this.world, L = tr.orders, n = L.length, goals = L.map(o => w.orders.goalsOf(tr, o)), used = L.map((_, i) => i).filter(i => goals[i].length), out = L.map(() => 0), m = used.length;
    if (m < 2) return out;
    const leg = (i, from, opts) => findWay(w, tr, goals[used[(i + 1) % m]], { from, on: !stops(L[used[i]]), free: true, mind: true, setBack: stops(L[used[i]]), ...opts });
    const q = goals[used[0]][0], at0 = place(w.graph, { ...q, s: PIECES[q.p].sides[0] }), nodes = []; if (!at0) return out;
    let node = { e: at0.e, dir: at0.dir, at: at0.off + plen(q), flip: false };
    for (let i = 0; i < 2 * m; i++) { nodes[i % m] = node; node = leg(i % m, node)?.node; if (!node) return out; }       // the second time round as it always comes
    const cost = nodes.map((from, i) => [false, true].map(flip => [false, true].map(want => leg(i, { ...from, flip }, { want })?.cost ?? Infinity)));
    let V = nodes.map(() => [0, 0]);
    for (let k = 0; k < ROUNDS * m; k++) V = V.map((_, i) => [0, 1].map(f => Math.min(...[0, 1].map(t => cost[i][f][t] + LATER * V[(i + 1) % m][t]))));
    V.forEach(([a, b], i) => { if (Number.isFinite(b - a)) out[used[i]] = b - a; });
    return out;
  }

  /** The shortest way round by which a train that runs on from piece q comes back the other way over the same track, without turning: tiles, Infinity if there is none. */
  loop(q, far = WALK) {
    const at = new Map(); let least = Infinity; this.walk(q, (e, dir, d) => { at.set(`${e.id},${dir}`, [d, e]); return d < far; });
    for (const [k, [d, e]] of at) { const o = at.get(`${e.id},${k.endsWith('0') ? 1 : 0}`); if (o && d > o[0]) least = Math.min(least, d - o[0] - e.len); }
    return least;
  }
}
