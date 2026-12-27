// What becomes of a train that runs with its engine at the back (PLAN §126.2): where it gets it to the front again, or why the nearest turning loop is of no
// use to it. For the player to read (ui/trains.js); no train goes by it. Follows the train over its round on empty track, by the same costs as orders.js.
import { PIECES } from '../track/bits.js';
import { findWay, place } from './wayfind.js';
import { flipPiece } from './path.js';
import { stops } from './orders.js';

const NEAR = 70, SPARE = 0.5;                                // tiles: a loop further than that from where it turns is of no use there (wayfind.js); how much longer than the train it has to be

/** The tile (x, y) at `at` tiles into edge e run in direction dir. */
function tileOf(e, dir, at) { const l = dir === 0 ? e.pieces : [...e.pieces].reverse(); let d = 0; for (const [x, y, p] of l) { d += PIECES[p].len; if (d >= at - 1e-6) return [x, y]; } return l.at(-1).slice(0, 2); }

/** Where on a way (its last node) the engine comes to the front, `front`, or to the back: { at: [x, y], loop: it set back there }, or null; the way begins with it at the other end. */
function changes(node, front) {
  const chain = []; for (let n = node; n; n = n.prev) chain.unshift(n);
  for (let k = 0; k < chain.length; k++) if (chain[k].rev && chain[k].flip !== front) { const b = chain[k - 1], n = chain[k]; return b ? { at: tileOf(b.e, b.dir, b.at ?? b.e.len), loop: b.at !== undefined && n.set && !b.goal } : { at: tileOf(n.e, n.dir, n.off), loop: false }; }
  return null;
}

/** The turning loops near path piece q, whichever way one leaves it: [{ len (tiles round), away (tiles to it), at: [x, y] on it, open (false: one-way signals close it) }], the nearest first. */
export function loopsNear(world, q) {
  const all = new Map();
  for (const open of [false, true]) for (const from of [q, flipPiece(q)]) {
    const got = new Map(), pairs = [], off = place(world.graph, from)?.off ?? 0; world.facing.walk(from, (e, dir, d, was) => { got.set(`${e.id},${dir}`, { e, dir, d, was }); return d - off < NEAR * 2; }, open);
    for (const [k, b] of got) { const a = got.get(`${b.e.id},${1 - b.dir}`); if (a && b.d > a.d) { let n = b, in_ = 0; while (n && n !== a && in_++ < 999) n = got.get(n.was); if (n === a) pairs.push({ a, b, k, len: b.d - a.d - a.e.len }); } }
    for (const p of pairs) {
      if (pairs.some(o => o !== p && o.len < p.len && o.a.d >= p.a.d + p.a.e.len - 1e-6 && o.b.d <= p.b.d)) continue;      // the line before a loop, not the loop
      let n = got.get(p.b.was); const half = p.a.d + p.a.e.len + p.len / 2; while (n.d > half) n = got.get(n.was); const at = tileOf(n.e, n.dir, half - n.d), key = p.a.e.id;
      if (!all.has(key)) all.set(key, { len: p.len, away: p.a.d + p.a.e.len - off, at, open: !open });
    }
  }
  return [...all.values()].sort((a, b) => a.away - b.away || a.at[0] - b.at[0]);
}

/** The same from a tile. */
function loopsAt(world, [x, y]) {
  const g = world.graph, p = PIECES.findIndex((_, p) => g.at.has(g.pieceKey(x, y, p))); return p < 0 ? [] : loopsNear(world, { x, y, p, s: PIECES[p].sides[0] });
}
/** The station (its id) nearest to a tile. */
function near(world, [x, y]) { let best = 0, d = Infinity; for (const s of world.stations.list.values()) { const l = Math.hypot(s.x - x, s.y - y); if (l < d) { d = l; best = s.id; } } return best; }

/** It sets back at this tile and comes round there: on a loop, or a triangle. */
function round(world, at) { const l = loopsAt(world, at).find(l => l.open && l.away < NEAR); return { kind: l ? 'loop' : 'front', at: l ? l.at : at, near: near(world, l ? l.at : at) }; }

/**
 * For train tr with its engine at the back and stops to go to: { kind, at: [x, y], near (a station's id), ... } or null if there is nothing to say:
 * 'loop' (it turns round in the loop there), 'front' (it turns round there: on a triangle, or at a stop after which its engine stays in front), or, for one that runs backwards again and again,
 * about the loop nearest to where that begins: 'short' (len, train: tiles), 'oneWay', 'aside' (it is not on its way), 'none' (no loop near: at is where it turns).
 */
export function outlook(world, tr) {
  const { orders, facing } = world, L = tr.orders, n = L.length; if (!tr.flip || tr.depotRun || tr.job.size || !orders.routed(tr) || L.filter(stops).length < 2) return null;
  if (tr.plan?.stop) return round(world, tr.plan.stop.slice(0, 2));      // on its way to where it sets back
  let at = tr.calling ? (tr.at + 1) % n : tr.at, way = orders.way(tr, { free: true, turn: tr.v === 0 }, at, false); if (!way) return null;
  let first = changes(way.node, true), back = null, again = null, node = way.node; while (!stops(L[at])) at = (at + 1) % n;
  for (let k = 0; k < 3 * n && !again; k++) {                // to the front, to the back once more, and to the front after that
    const was = L[at]; at = (at + 1) % n; const goals = orders.goalsOf(tr, L[at]); if (!goals.length) continue;
    way = findWay(world, tr, goals, { from: node, on: !stops(was), free: true, mind: true, setBack: stops(was), late: facing.late(tr, at) }); if (!way) return null;
    if (!first) first = changes(way.node, true); else { if (!back) back = changes(way.node, false); if (back) again = changes(way.node, true); } node = way.node;
  }
  if (first && (first.loop || !back || back.loop || again?.loop)) return first.loop ? round(world, first.at) : { kind: 'front', at: first.at, near: near(world, first.at) };
  if (!first && !back) return null;
  const l = loopsAt(world, back.at).find(l => l.away < NEAR); if (!l) return { kind: 'none', at: back.at, near: near(world, back.at) };
  return { kind: l.len < tr.len + SPARE ? 'short' : l.open ? 'aside' : 'oneWay', at: l.at, near: near(world, l.at), len: l.len, train: tr.len };
}
