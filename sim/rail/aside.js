// The repair engine gets out of the way (PLAN §118.5): on a single line it meets the trains it mends for, head to head, and neither can
// go on. Then it, not they, goes back to the nearest track that is not on their way (a depot, a siding, the end of the line past the
// platform), lets them by, and returns to its work. And where it is in nobody's way it waits until no train comes towards it (clear). `tr.any` says that it is on its way there (orders.js; saved with the orders).
// Any other train on the line with one coming towards it goes back to where that one can pass (PLAN §127): along the line alone, or a few tiles past a switch and then
// forward onto the free track beside (`more`: it turns there and looks again). Is that further than NEAR, then only if they all wait for each other, and the one with the shortest way (PLAN §132.1).
// A repair engine without work leaves a track where others pass: away().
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
export function aside(world, tr, { ahead = false } = {}) {
  const sig = world.signals.size > 0, tried = sig && !hasCrane(tr) && !!world.orders.gave(tr);        // it went back for this train before, and here they stand again: a place in the same block is of no use
  const both = opts => (sig && find(world, tr, { ...opts, ahead, strict: true })) || (tried ? null : find(world, tr, { ...opts, ahead })); 
  if (hasCrane(tr)) { const plain = both({}); if (plain && plain.tiles <= NEAR) return plain; const over = both({ body: true }); return over && (!plain || over.tiles < plain.tiles / 2) ? over : plain; }      // rather past a switch and back than far round a loop
  const near = both({}); if (near) return near; if (tr.any === 2) return both({ body: true }) || both({ body: true, far: true });
  const T = world.trains.list, can = o => o && o !== tr && !hasCrane(o) && !world.orders.gaveUp(o), first = T.get(tr.behind);
  if (can(first) && (first.v > 0 || (first.behind === tr.id && !first.atRed && world.orders.otherWay(first)))) return null;      // the other one still moves, or has a plain way round: its turn comes
  const way = both({ body: true }); if (way) return way; const ring = circle(world, tr), far = ring && both({ body: true, far: true }); if (!far) return null;
  for (const o of ring) if (can(o)) { const way = find(world, o, { body: true, far: true, strict: sig }); if (way && (way.tiles < far.tiles - 1e-6 || (Math.abs(way.tiles - far.tiles) <= 1e-6 && o.id < tr.id))) return null; }
  return far;
}
/** The trains that stand and wait for each other in a circle with tr, or null. */
function circle(world, tr) {
  const T = world.trains.list, out = [tr]; for (let o = T.get(tr.behind); o !== tr; o = T.get(o.behind)) { if (!o || o.v > 0 || o.hold || out.includes(o)) return null; out.push(o); } return out;
}
/** strict: a place that leaves the signal blocks on their way free as well; body: also past a switch it stands on, and forward again beside; far: however far that is, also from a track of a passing place, if all its tracks are taken; ahead: without turning first. */
function find(world, tr, { strict = false, body = false, far = false, ahead = false } = {}) {
  const { claims, orders, trains } = world, need = new Set(), met = [], key = q => claims.key(q), crew = hasCrane(tr);
  for (const o of trains.list.values()) {                    // those it waits for, and those that wait for it
    if (o === tr || o.hold || !orders.routed(o) || !(o.id === tr.behind || o.behind === tr.id || (tr.behind && o.behind === tr.behind) || (!crew && tr.any === 2))) continue;
    if (!crew) { if (!far && (o.any > 1 || hasCrane(o))) continue; met.push(o); for (const leg of onward(world, o)) for (const [e, dir, off, at] of leg) for (const [q, t] of along(e, dir)) if (t + PIECES[q.p].len > off + 1e-6 && t < at - 1e-6) need.add(key(q)); continue; }
    const goal = orders.goal(o);                             // it runs on to the far end of the platform
    for (const [e, dir, off, at] of orders.way(o, { turn: o.v === 0, free: true })?.edges || []) for (const [q, t] of along(e, dir)) if (t + PIECES[q.p].len > off + 1e-6 && (t < at - 1e-6 || (goal && world.stations.stationAt(q.x, q.y)?.id === goal))) need.add(key(q));
  }
  const parts = strict && world.signals.parts(), blocks = strict && new Set([...need].map(k => parts.get(k))), shut = q => strict && blocks.has(parts.get(key(q)));
  const inWay = q => need.has(key(q)) || claims.crossing(q).some(p => need.has(key({ ...q, p })));
  if (!crew && tr.any !== 2 && !far) {                                // it stands where others can pass, whole on one track; or over switches, and they have a way past it all the same
    if (tr.v > 0) return null; const on = new Set(tr.path.slice(held(tr)).map(q => world.graph.at.get(key(q))?.e));
    if ([...on].every(e => e && passing(world, e)) && (on.size === 1 || met.every(o => orders.way(o, { avoid: true })?.turnNow === false))) return null;
  }
  if (!need.size || !tr.path.slice(held(tr)).some(inWay)) return null;
  const way = search(world, tr, q => inWay(q) || shut(q), e => crew || (passing(world, e) && !(body && taken(world, tr, e))), { turn: crew ? tr.v === 0 && !ahead : tr.any !== 2 && 'back', setBack: body && 'body' });
  if (!way || (!crew && !far && way.tiles > NEAR)) return null; if (way.turnNow) return way; if (way.cut) return (!crew || body) && way.stop ? { ...way, more: true } : null;
  return way.there;
}

/** Is another train on edge e? It goes back for a track that is free, not for the room beside one; a repair engine is small and soon gone, unless they wait for each other. */
const taken = (world, tr, e) => e.pieces.some(([x, y, p]) => { const o = world.trains.list.get(world.trains.occ.get(world.claims.key({ x, y, p }))); return o && o !== tr && !(hasCrane(o) && o.behind !== tr.id && tr.behind !== o.id); });
/** The way to the nearest track that fits tr, on the edges that are `good`, without the pieces that are `no`; there: the same with the place to stop. */
function search(world, tr, no, good, opts) {
  const goals = [], runs = new Map();
  for (const e of world.graph.edges.values()) {
    if (e.len < tr.len + LEAST || !good(e)) continue; const dead = n => world.graph.nodes.get(n).kind === 'end';
    const list = []; let run = null;
    for (const [q, at] of along(e, 0)) {
      if (no(q) || world.claims.owner(q, tr.id)) { run = null; continue; }
      if (!run) list.push(run = { from: at, a: q }); run.to = at + PIECES[q.p].len; run.b = q;
    }
    for (const r of list) Object.assign(r, { a0: r.from < 1e-6 && dead(e.a) ? BUFFER : FAR, b0: r.to > e.len - 1e-6 && dead(e.b) ? BUFFER : FAR });
    const fit = list.filter(r => r.to - r.from >= tr.len + LEAST + Math.min(r.a0, r.b0)); if (!fit.length) continue;
    runs.set(e.id, fit); for (const r of fit) goals.push(r.a, r.b);
  }
  const way = goals.length ? findWay(world, tr, goals, { ...opts, avoid: true }) : null; if (!way || way.turnNow || way.cut) return way;
  const { e, dir, off, at } = way.node, r = runs.get(e.id).map(r => (dir === 0 ? [r.from, r.to, r.b0] : [e.len - r.to, e.len - r.from, r.a0])).find(([a, b]) => at > a + 1e-6 && at < b + 1e-6);
  return { ...way, there: { ...way, cut: true, stop: [e, dir, Math.max(off, Math.min(r[0] + tr.len + CLEAR, r[1] - r[2]))] } };
}

/** Does repair engine tr stand where other trains pass each other? */
export const inBypass = (world, tr) => tr.path.slice(held(tr)).some(q => { const e = world.graph.at.get(world.claims.key(q))?.e; return e && passing(world, e); });
/** The way for a repair engine without work to a track where no train comes and none passes another, or null. ahead: without turning first. */
export function away(world, tr, ahead = false) {
  const { claims, orders, trains } = world, need = new Set(), h = tr.path.at(-1);
  for (const o of trains.list.values()) {
    const q = o.path.at(-1); if (o === tr || !orders.routed(o) || Math.hypot(q.x - h.x, q.y - h.y) > SEES * 2) continue;
    for (const leg of onward(world, o)) for (const [e, dir, off, at] of leg) for (const [q, t] of along(e, dir)) if (t + PIECES[q.p].len > off + 1e-6 && t < at - 1e-6) need.add(claims.key(q));
  }
  const parts = world.signals.size > 0 && world.signals.parts(), blocks = parts && new Set([...need].map(k => parts.get(k)));
  const look = strict => search(world, tr, q => need.has(claims.key(q)) || (strict && blocks.has(parts.get(claims.key(q)))) || claims.crossing(q).some(p => need.has(claims.key({ ...q, p }))), e => !passing(world, e), { turn: tr.v === 0 && !ahead });
  let way = parts && look(true); if (!way || way.tiles > NEAR) way = look(false);      // best where their signals don't see it
  return !way || way.tiles > NEAR || (way.cut && !way.turnNow) ? null : way.there || way;
}

/** Does train o stand for tr, or for one that does? */
function because(list, o, tr) { for (let n = list.size; o && n-- && o.v === 0; o = list.get(o.behind)) if (o.behind === tr.id) return true; return false; }
/** May repair engine tr set out? Not while it is in nobody's way and a train comes along the track it would run onto. One that stands because of it, or behind one that does, does not come. */
export function clear(world, tr) {
  const { claims, orders, trains } = world, mine = tr.path.slice(held(tr)), h = mine[mine.length - 1], first = [];
  for (let q = h, at = plen(h) - tr.d; at < FIRST && (q = nextPiece(world, q, tr)); at += plen(q)) first.push(q);
  const keys = q => [q.p, ...claims.crossing(q)].map(p => claims.key({ ...q, p })), here = new Set(mine.flatMap(keys)), next = new Set(first.flatMap(keys));
  for (const o of trains.list.values()) {
    let q = o.path[o.path.length - 1]; if (o === tr || o.hold || !o.plan || !orders.routed(o) || because(trains.list, o, tr) || Math.hypot(q.x - h.x, q.y - h.y) > SEES) continue;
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
