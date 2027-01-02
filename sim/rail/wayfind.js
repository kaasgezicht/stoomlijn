// Finding a train's way over the track (PLAN §21.3, §26.5): A* over the graph's edges, each in the
// direction it is run. A train may turn round where the track ends (its tail then leads, `len` back
// along the way it came), and, standing still, right where it is. Costs are tiles, more on slow
// track, plus a bit for turning round and for track another train stands on, and a lot for track where
// one comes the other way. Everything follows from
// the map and the train, not from edge ids, so a loaded game finds the same ways.
import { PIECES, otherSide } from '../track/bits.js';
import { along, flipPiece, plen } from './path.js';
import { STOCK } from '../data.js';

// Turning round costs so much that a turning loop within some 60 tiles is taken instead (PLAN §66).
const TURN_COST = 135, TO_FRONT = 60;                      // the second: turning that brings the engine in front (PLAN §112)
/** What each tile with the engine at the back counts for on top, on a train's route; an engine without a tender minds less. */
const MIND = 4, MIND_TANK = 1, CLEAR = 0.5;              // the last: tiles its tail is past a switch when it sets back
/** The top speed with the engine at the back (km/h). */
const backSpeed = tr => STOCK.locos[tr.loco].tenderFirst || Infinity;
const BESIDE = 2000;                                        // tiles, for a way through another platform of the station it goes to
const BUSY_COST = 40, ONCOMING = 300, FAST = 60;          // tiles; km/h that counts as full speed
export const endKey = e => `${e.x},${e.y},${e.p}`;

const NOBODY = { busy: new Map(), oncoming: new Map() };

/** A small binary heap of [cost, serial, node], cheapest first, ties in order of adding. */
class Heap {
  constructor() { this.a = []; this.n = 0; }
  less(i, j) { const p = this.a[i], q = this.a[j]; return p[0] < q[0] || (p[0] === q[0] && p[1] < q[1]); }
  push(f, node) {
    const a = this.a; a.push([f, this.n++, node]);
    for (let i = a.length - 1; i > 0;) { const p = (i - 1) >> 1; if (!this.less(i, p)) break; [a[i], a[p]] = [a[p], a[i]]; i = p; }
  }
  pop() {
    const a = this.a; if (!a.length) return null;
    const top = a[0], last = a.pop();
    if (a.length) { a[0] = last; for (let i = 0;;) { let k = 2 * i + 1; if (k >= a.length) break; if (k + 1 < a.length && this.less(k + 1, k)) k++; if (!this.less(k, i)) break; [a[i], a[k]] = [a[k], a[i]]; i = k; } }
    return top[2];
  }
}

const keyOf = (g, q) => g.pieceKey(q.x, q.y, q.p);
const edgeOf = (g, q) => g.at.get(keyOf(g, q))?.e;

/** Piece q (entered through q.s) on its edge: { e, dir (0: as the edge lists its pieces), off (tiles from where that direction starts to the piece) }. */
export function place(g, q) {
  const at = g.at.get(keyOf(g, q)); if (!at) return null;
  const { e, k, off } = at, dir = e.pieces[k][3] === q.s ? 0 : 1;
  return { e, dir, off: dir === 0 ? off : e.len - off - PIECES[q.p].len };
}

/** One-way signals seen from behind: Map edge id -> [[direction, tiles in that direction]]. Kept until track or signals change. */
export function wallsOf(world) {
  const g = world.graph, t = world.trains;
  if (t.walls?.version === g.version) return t.walls.map;
  const walls = new Map();
  for (const q of world.signals.list.values()) if (q.kind === 'oneway') {
    const at = place(g, { x: q.x, y: q.y, p: q.p, s: otherSide(q.p, q.s) }); if (!at) continue;
    if (!walls.has(at.e.id)) walls.set(at.e.id, []);
    walls.get(at.e.id).push([1 - at.dir, at.e.len - at.off - plen(q)]);
  }
  t.walls = { version: g.version, map: walls };
  return walls;
}

/**
 * Where the trains are, by edge id: busy (tiles from the edge's start, and the train's id) and
 * oncoming ([direction in which it is in the way, tiles from the start, id]). Within a step of the
 * trains it is made once, for all that look for a way in that step.
 */
function trafficOf(world) {
  const g = world.graph, t = world.trains;
  if (t.stepping && t.traffic) return t.traffic;
  const busy = new Map(), oncoming = new Map(), put = (m, id, v) => { const l = m.get(id); if (l) l.push(v); else m.set(id, [v]); };
  for (const o of t.list.values()) {
    for (const q of o.path) {
      const at = place(g, q); if (!at) continue;
      const from = at.dir === 0 ? at.off : at.e.len - at.off - plen(q);
      put(busy, at.e.id, [from, o.id]); put(oncoming, at.e.id, [1 - at.dir, at.dir === 0 ? at.off : at.e.len - at.off, o.id]);
    }
    let last = null;
    for (const k of o.res) { const e = g.at.get(k)?.e; if (e && e !== last) { put(oncoming, e.id, [0, e.len, o.id]); put(oncoming, e.id, [1, 0, o.id]); last = e; } }      // what it has claimed ahead
  }
  return (t.traffic = { busy, oncoming });
}

/**
 * The best way for train `tr` to any piece of `goals` ([{ x, y, p }]). opts: turn (may turn round where
 * it stands; 'back': it must), avoid (true: never over track another train stands on), from (a node this returned: go
 * on from there), on (with from: without turning round there), keep (Map facing end -> the end to take: a train
 * under way keeps to what it has claimed, or it could not stop in time; left out if that leads nowhere). A goal
 * marked `whole` is a tile of a platform: with a train anywhere on it, it is taken; goals.beside: the tiles of all its station's platforms.
 * The engine in front (PLAN §100.1, facing.js): late (what arriving with the engine at the back costs, or below 0: with it in
 * front), want (only ways that arrive with it at the back: true, or in front: false), free (as if there were no other trains).
 * mind: tiles with the engine at the back count for more (a number: that share of it). setBack: it may, once, run past a switch, stop when its tail is clear of it and go
 * back another way (PLAN §112): stop is then [edge, dir, tiles into it], where its head has to stand.
 * 'body': also past a switch it stands on now, over which the train came before this way begins (PLAN §132.1).
 * Returns null, or { turns: Map (facing end -> the end to take) up to where it first turns round,
 * cut (it turns round on the way), stop, tiles (how long it is), turnNow, cost, node (its last node), edges: [[edge, dir, from, to (tiles into it)] on the whole way] }.
 */
export function findWay(world, tr, goals, { turn = false, avoid = false, from = null, on = false, keep = null, late = 0, want = null, free = false, mind = false, setBack = false } = {}) {
  const opts = { turn, avoid, from, on, late, want, free, mind, setBack };
  if (keep) { const way = search(world, tr, goals, { ...opts, keep }); if (way) return way; }
  return search(world, tr, goals, { ...opts, keep: null });
}
function search(world, tr, goals, { turn, avoid, from, on, keep, late, want, free, mind, setBack }) {
  const g = world.graph, trains = world.trains, heap = new Heap(), seen = new Set(), goalOn = new Map();
  let gx = 0, gy = 0, spread = 0;
  for (const q of goals) {                                   // where the goals lie on their edges
    const at = place(g, { ...q, s: PIECES[q.p].sides[0] }); if (!at) continue;
    const L = plen(q), off = at.dir === 0 ? at.off : at.e.len - at.off - L;
    if (!goalOn.has(at.e.id)) goalOn.set(at.e.id, []);
    goalOn.get(at.e.id).push([off, L, off, q.whole ? off + L : 0]);
    gx += q.x; gy += q.y;
  }
  for (const l of goalOn.values()) {                         // a platform is reached only if all of it is free: each tile knows the run it is in, [.., from, to]
    const run = l.filter(q => q[3]).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < run.length; i++) if (run[i][0] <= run[i - 1][3] + 1e-6) run[i][2] = run[i - 1][2];
    for (let i = run.length - 2; i >= 0; i--) if (run[i + 1][2] === run[i][2]) run[i][3] = run[i + 1][3];
  }
  if (!goalOn.size) return null;
  const beside = new Set((goals.beside || []).map(q => edgeOf(g, q)?.id).filter(id => id !== undefined && !goalOn.has(id)));
  gx /= goals.length; gy /= goals.length;
  for (const q of goals) spread = Math.max(spread, Math.hypot(q.x - gx, q.y - gy));
  const walls = wallsOf(world), { busy, oncoming } = free ? NOBODY : trafficOf(world), me = tr.id;
  const wallAt = (e, dir, off) => { let m = Infinity; for (const [d, at] of walls.get(e.id) || []) if (d === dir && at >= off - 1e-6) m = Math.min(m, at); return m; };
  /** What a train coming the other way on this edge, beyond `off`, adds. */
  const meets = (e, dir, off) => (oncoming.get(e.id)?.some(([d, at, id]) => id !== me && d === dir && (dir === 0 ? at : e.len - at) > off + 1e-6) ? ONCOMING : 0);
  /** Tiles into the edge where another train stands in the way (Infinity: none). */
  const blockAt = (e, dir, off) => { let m = Infinity; const l = busy.get(e.id); if (l) for (const [o, id] of l) if (id !== me) { const at = dir === 0 ? o : e.len - o - 1; if (at >= off - 1e-6) m = Math.min(m, at); } return m; };
  const exit = n => { const [x, y, p, s] = n.dir === 0 ? n.e.pieces[n.e.pieces.length - 1] : n.e.pieces[0]; return { x, y, p, out: n.dir === 0 ? otherSide(p, s) : s }; };
  const slow = backSpeed(tr), dislike = +mind * (slow < Infinity ? MIND : MIND_TANK), rate = (e, flip) => Math.max(1, FAST / Math.min(FAST, e.vmax, flip ? slow : FAST)) + (flip ? dislike : 0);
  const turnCost = flip => (flip ? TURN_COST - +mind * (TURN_COST - TO_FRONT) : TURN_COST);                      // flip: the engine is at the back before it turns
  let under = null;                                          // what lies under the train where its way starts (setBack: 'body')
  const push = (e, dir, off, cost, prev, rev, flip) => {      // flip: the engine is at the back
    cost += meets(e, dir, off) + (beside.has(e.id) ? BESIDE : 0);
    const n = { e, dir, off, g: cost, prev, rev, flip, goal: false, set: !!prev?.set, under: prev ? null : under }, x = exit(n), wall = Math.min(avoid ? blockAt(e, dir, off) : Infinity, wallAt(e, dir, off));
    // a goal on this edge, ahead of where the train comes onto it
    let calls = false;                                       // it stops there, whichever way round it comes: no way leads on past it
    for (const [o, L, a, b] of goalOn.get(e.id) || []) {
      const at = dir === 0 ? o : e.len - o - L, to = !b ? at + L : dir === 0 ? b : e.len - a, block = blockAt(e, dir, off);
      if (at + L <= off + 1e-6 || at >= wall || (avoid && b && block < to - 1e-6)) continue;
      calls = true; if (want !== null && want !== flip) continue;
      const c = cost + Math.max(0, at - off) * rate(e, flip) + (flip ? Math.max(0, late) : Math.max(0, -late)) + (block < to - (b ? 1e-6 : 0) ? BUSY_COST * 2 : 0);      // a free platform rather than one with a train
      heap.push(c, { ...n, goal: true, at: at + L, g: c });
    }
    if (calls) return;
    if (setBack && !n.set) for (const to of clearOf(g, n, tr.len + CLEAR)) if (to < wall) {
      const m = { ...n, at: to, set: true }; back(m, tr.len, (e, dir, off) => push(e, dir, off, cost + (to - n.off) * rate(n.e, n.flip) + turnCost(n.flip), m, true, !n.flip));
    }
    if (wall < Infinity) return;
    const out = cost + (e.len - off) * rate(e, flip) + (busy.get(e.id)?.some(([, id]) => id !== me) ? BUSY_COST : 0);
    heap.push(out + Math.max(0, Math.hypot(x.x - gx, x.y - gy) - spread - 2), { ...n, exit: x, out });
  };
  const start = (q, d, cost, rev) => { under = setBack === 'body' ? beneath(g, tr, rev) : null; const at = place(g, q); if (at) push(at.e, at.dir, at.off + d, cost, null, rev, rev ? !tr.flip : tr.flip); };
  if (from) {
    push(from.e, from.dir, from.at, 0, null, false, from.flip);
    if (!on) back(from, tr.len, (e, dir, off) => push(e, dir, off, TURN_COST, null, true, !from.flip));
  } else {
    const head = tr.path[tr.path.length - 1];
    if (turn !== 'back') start(head, tr.d, 0, false);
    if (turn) { const { i, t } = along(tr, tr.len); start(flipPiece(tr.path[i]), plen(tr.path[i]) - t, TURN_COST, true); }
  }
  for (;;) {
    const n = heap.pop();
    if (!n) return null;
    if (n.goal) return result(n);
    const key = `${n.e.id},${n.dir},${n.off > 0 ? n.off.toFixed(2) : 0},${n.flip ? 1 : 0}${n.set ? 's' : ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const { x, y, p, out } = n.exit, pt = g.point(x, y, out, p), i = pt.ends.findIndex(e => e.x === x && e.y === y && e.p === p);
    const ways = i < 0 ? [] : pt.partners[i].map(j => pt.ends[j]);
    n.pt = pt.id; if (ways.length && bites(n, tr.len)) continue;
    if (!ways.length) { back({ ...n, at: n.e.len }, tr.len, (e, dir, off) => push(e, dir, off, n.out + (branches(g, n) ? turnCost(n.flip) : TURN_COST) + tr.len, n, true, !n.flip)); continue; }
    const kept = keep?.get(endKey(n.exit)), only = kept && ways.some(w => endKey(w) === kept);
    for (const w of ways) {
      const e = edgeOf(g, w); if (!e || (only && endKey(w) !== kept)) continue;
      const f = e.pieces[0], dir = f[0] === w.x && f[1] === w.y && f[2] === w.p && f[3] === w.s ? 0 : 1;
      push(e, dir, 0, n.out, { ...n, to: w, choice: ways.length > 1 }, false, n.flip);
    }
  }
}

/** The node before m, as far as the train lies along it: of its way, or of the track under it where the way starts. */
const before = m => (m.rev && m.prev ? null : m.prev || m.under || null);
/** The edges under train tr from its head (rev: from its tail) back, as nodes: each has the next one back in `under`. */
function beneath(g, tr, rev) {
  const { i } = along(tr, tr.len), on = rev ? tr.path.slice(i).map(flipPiece) : tr.path.slice(i).reverse(); let first = null, last = null, seen = null;
  for (const q of on) { const at = place(g, q); if (!at) break; if (at.e === seen) continue; seen = at.e; const n = { e: at.e, dir: at.dir, under: null }; if (last) last.under = n; else first = n; last = n; }
  return first && first.under;
}

/** Does the edge of node n start at a switch that leads another way back? (The third arm of a triangle does; the end of a line, past the station, does not.) */
function branches(g, n) {
  if (!(n.prev?.to && !n.rev) && !n.under) return false; const [x, y, p, s] = n.dir === 0 ? n.e.pieces[0] : n.e.pieces.at(-1), pt = g.point(x, y, n.dir === 0 ? s : otherSide(p, s), p), i = pt.ends.findIndex(e => e.x === x && e.y === y && e.p === p);
  return i >= 0 && pt.partners[i].length > 1;
}

/** Where on node n's edge the head stands when the tail is just clear of a switch it came over that leads another way back: [tiles into the edge]. */
function clearOf(g, n, len) {
  const out = []; let s = 0;                                 // tiles from the switch to the start of n's edge
  for (let m = n, b; (b = before(m)) && s < len; m = b) {
    const at = len - s; s += b.e.len; if (at <= n.off || at > n.e.len) continue;
    if (branches(g, m)) out.push(at);
  }
  return out;
}

/** Does the train meet its own tail at the end of node n? It came past there less than its length ago (a loop too short for it). */
function bites(n, len) {
  let d = 0;
  for (let m = n; m.prev && !m.rev; m = m.prev) { d += m.e.len - m.off; if (d >= len + 0.5) return false; if (m.prev.pt === n.pt) return true; }
  return false;
}

/** Turned round at n.at tiles into n's edge: the head is then `len` back along the way: f(edge, dir, off). */
function back(n, len, f) {
  let at = n.at, m = n;
  for (let b; len > at + 1e-6 && (b = before(m)); m = b, at = b.e.len) len -= at;
  f(m.e, 1 - m.dir, Math.min(m.e.len, m.e.len - at + len));
}

function result(node) {
  const chain = []; for (let n = node; n; n = n.prev) chain.unshift(n);
  const turns = new Map(); let cut = false, stop = null;
  for (let k = 0; k < chain.length; k++) {
    const n = chain[k];
    if (n.rev && k > 0) { cut = true; if (chain[k - 1].at !== undefined && n.set && !chain[k - 1].goal) stop = [chain[k - 1].e, chain[k - 1].dir, chain[k - 1].at]; break; }                               // from here on it is planned again, after turning
    if (n.choice) turns.set(endKey(n.exit), endKey(n.to));
  }
  const tiles = chain.reduce((m, n) => m + (n.at ?? n.e.len) - n.off, 0);
  return { turns, cut, stop, tiles, turnNow: chain[0].rev, cost: node.g, node, edges: chain.map(n => [n.e, n.dir, n.off, n.at ?? n.e.len]) };
}
