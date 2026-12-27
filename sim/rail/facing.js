// The engine in front (PLAN §100.1). A loop keeps the end that leads in front, turning on the spot changes it. For trains that find
// their way it is a matter of cost (wayfind.js), looking past the next stop (late): one that would run backwards round after round turns
// on the spot once and uses the loops from then on; with a loop at one end only it goes round that. All follows
// from the track, the stations and the train, but for what the player is told: once a game, when a train that is slower backwards has run most of
// FEW legs that way, that it is (tr.legs: tiles since the last station, those with the engine at the back, legs mostly so; told, hint: its id).
import { PIECES, otherSide } from '../track/bits.js';
import { STOCK } from '../data.js';
import { plen } from './path.js';
import { findWay, place, wallsOf } from './wayfind.js';
import { stops } from './orders.js';

const WALK = 5000;                                           // tiles looked at for a loop
const FEW = 4, SHORT = 10;                                   // legs with the engine at the back before the player hears of it; tiles: a leg shorter than that doesn't count
const LATER = 0.9, ROUNDS = 20;                              // what the next leg counts for beside this one; rounds looked ahead

export class Facing {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.key = ''; this.values = new Map(); this.told = false; this.hint = 0; }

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
    if (key !== this.key) { this.key = key; this.values.clear(); }
  }
  /**
   * Every way on from an edge run in one direction: calls f(edge, dir, tiles up to its start) for each; f says whether to go on past it.
   * One-way signals seen from behind end a way, unless open. f's fourth: the key (edge,dir) it came from.
   */
  walk(q, f, open = false) {
    const g = this.world.graph, walls = open ? new Map() : wallsOf(this.world), enter = q => place(g, q);
    const first = enter(q), todo = first ? [[first, 0, '']] : [], seen = new Set();
    while (todo.length) {
      const [{ e, dir, off }, d, was] = todo.shift(), k = `${e.id},${dir}`; if (seen.has(k)) continue; seen.add(k);
      if (!f(e, dir, d, was) || walls.get(e.id)?.some(([w, at]) => w === dir && at >= off - 1e-6)) continue;
      const [x, y, p, s] = dir === 0 ? e.pieces.at(-1) : e.pieces[0], n = g.point(x, y, dir === 0 ? otherSide(p, s) : s, p), j = n.ends.findIndex(o => o.x === x && o.y === y && o.p === p);
      for (const m of j < 0 ? [] : n.partners[j]) { const to = enter(n.ends[m]); if (to) todo.push([to, d + e.len, k]); }
    }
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
