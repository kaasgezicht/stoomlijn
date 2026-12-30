// The repair engine gets out of the way (PLAN §118.5): on a single line it meets the trains it mends for, head to head, and neither can
// go on. Then it, not they, goes back to the nearest track that is not on their way (a depot, a siding, the end of the line past the
// platform), lets them by, and returns to its work. And where it is in nobody's way it waits until no train comes towards it (clear). `tr.any` says that it is on its way there (orders.js; saved with the orders).
import { PIECES, otherSide } from '../track/bits.js';
import { held, nextPiece, plen } from './path.js';
import { findWay } from './wayfind.js';
import { onward, passing } from './meet.js';
import { hasCrane } from './repair.js';

const NEAR = 80;                                             // tiles: how far a train goes back for another
const SEES = 120, FIRST = 4;                               // tiles: how far along its way a train counts as coming; of its own way that must be free of them
const CLEAR = 0.4, LEAST = 0.1, FAR = 0.35, BUFFER = 0.05;  // tiles its tail is past the others' way, if there is room, or at least (it turns round there); its head from where that begins again, or from the buffers

/** The pieces of edge e in direction dir: [[{ x, y, p, s }, tiles from where that direction starts]]. */
function along(e, dir) {
  let at = 0; return (dir === 0 ? e.pieces : [...e.pieces].reverse().map(([x, y, p, s]) => [x, y, p, otherSide(p, s)])).map(([x, y, p, s]) => { const o = [{ x, y, p, s }, at]; at += PIECES[p].len; return o; });
}

/** The way (as orders.js follows it, with the place to stop) to where train tr is in nobody's way, or null: it isn't in the way, or there is no such place. */
export function aside(world, tr) { return hasCrane(tr) || !world.signals.size ? find(world, tr) : find(world, tr, true) || find(world, tr); }
/** strict: a place that leaves the signal blocks on their way free as well. */
function find(world, tr, strict = false) {
  const { claims, orders, trains } = world, need = new Set(), met = [], key = q => claims.key(q), crew = hasCrane(tr);
  for (const o of trains.list.values()) {                    // those it waits for, and those that wait for it
    if (o === tr || o.hold || !orders.routed(o) || !(o.id === tr.behind || o.behind === tr.id || (tr.behind && o.behind === tr.behind) || tr.any === 2)) continue;
    if (!crew) { if (o.any > 1 || hasCrane(o)) continue; met.push(o); for (const leg of onward(world, o)) for (const [e, dir, off, at] of leg) for (const [q, t] of along(e, dir)) if (t + PIECES[q.p].len > off + 1e-6 && t < at - 1e-6) need.add(key(q)); continue; }
    const goal = orders.goal(o);                             // it runs on to the far end of the platform
    for (const [e, dir, off, at] of orders.way(o, { turn: o.v === 0, free: true })?.edges || []) for (const [q, t] of along(e, dir)) if (t + PIECES[q.p].len > off + 1e-6 && (t < at - 1e-6 || (goal && world.stations.stationAt(q.x, q.y)?.id === goal))) need.add(key(q));
  }
  const parts = strict && world.signals.parts(), blocks = strict && new Set([...need].map(k => parts.get(k))), shut = q => strict && blocks.has(parts.get(key(q)));
  const inWay = q => need.has(key(q)) || claims.crossing(q).some(p => need.has(key({ ...q, p })));
  if (!crew && tr.any !== 2) {                                // it stands where others can pass, whole on one track; or over switches, and they have a way past it all the same
    if (tr.v > 0) return null; const on = new Set(tr.path.slice(held(tr)).map(q => world.graph.at.get(key(q))?.e));
    if ([...on].every(e => e && passing(world, e)) && (on.size === 1 || met.every(o => orders.way(o, { avoid: true })?.turnNow === false))) return null;
  }
  if (!need.size || !tr.path.slice(held(tr)).some(inWay)) return null;
  const goals = [], runs = new Map();
  for (const e of world.graph.edges.values()) {
    if (e.len < tr.len + LEAST || (!crew && !passing(world, e))) continue; const dead = n => world.graph.nodes.get(n).kind === 'end';
    const list = []; let run = null;
    for (const [q, at] of along(e, 0)) {
      if (inWay(q) || shut(q) || claims.owner(q, tr.id)) { run = null; continue; }
      if (!run) list.push(run = { from: at, a: q }); run.to = at + PIECES[q.p].len; run.b = q;
    }
    for (const r of list) Object.assign(r, { a0: r.from < 1e-6 && dead(e.a) ? BUFFER : FAR, b0: r.to > e.len - 1e-6 && dead(e.b) ? BUFFER : FAR });
    const good = list.filter(r => r.to - r.from >= tr.len + LEAST + Math.min(r.a0, r.b0)); if (!good.length) continue;
    runs.set(e.id, good); for (const r of good) goals.push(r.a, r.b);
  }
  const way = goals.length ? findWay(world, tr, goals, { turn: !crew && tr.any !== 2 ? 'back' : tr.v === 0, avoid: true }) : null;
  if (!way || (!crew && way.tiles > NEAR)) return null; if (way.turnNow) return way; if (way.cut) return null;
  const { e, dir, off, at } = way.node, r = runs.get(e.id).map(r => (dir === 0 ? [r.from, r.to, r.b0] : [e.len - r.to, e.len - r.from, r.a0])).find(([a, b]) => at > a + 1e-6 && at < b + 1e-6);
  return { ...way, cut: true, stop: [e, dir, Math.max(off, Math.min(r[0] + tr.len + CLEAR, r[1] - r[2]))] };
}

/** May repair engine tr set out? Not while it is in nobody's way and a train comes along the track it would run onto. One that stands because of it does not come. */
export function clear(world, tr) {
  const { claims, orders, trains } = world, mine = tr.path.slice(held(tr)), h = mine[mine.length - 1], first = [];
  for (let q = h, at = plen(h) - tr.d; at < FIRST && (q = nextPiece(world, q, tr)); at += plen(q)) first.push(q);
  const keys = q => [q.p, ...claims.crossing(q)].map(p => claims.key({ ...q, p })), here = new Set(mine.flatMap(keys)), next = new Set(first.flatMap(keys));
  for (const o of trains.list.values()) {
    let q = o.path[o.path.length - 1]; if (o === tr || o.hold || !o.plan || !orders.routed(o) || (o.behind === tr.id && o.v === 0) || Math.hypot(q.x - h.x, q.y - h.y) > SEES) continue;
    const goal = orders.goal(o); let comes = false, over = false;
    for (let at = -o.d, there = false; at < SEES && q; q = nextPiece(world, q, o)) {
      const k = claims.key(q), s = goal ? world.stations.stationAt(q.x, q.y)?.id === goal : false; if (there && !s) break;       // it stops there
      if (here.has(k)) over = true; if (at > -o.d && next.has(k)) comes = true; there = s; at += plen(q);
    }
    if (over) return true;                                   // it is in the way here: it had better go on
    if (comes) return false;
  }
  return true;
}
