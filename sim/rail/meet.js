// Trains meet where they can pass (PLAN §127). On a single line two trains that come towards each other can't go on. So a train that stands clear of
// the line, on a track of a passing place, stays there while another is on the line ahead that has yet to come the other way
// (waits, for trains.js), as at a red signal. The line ahead runs to the next place with more than one track, or to its stop; a loop to turn round
// in is no such place. aside.js brings a train back to such a place that got onto the line all the same.
import { GAP, held, plen } from './path.js';
import { singleLines, shuts } from './lockrisk.js';
import { findWay, place } from './wayfind.js';
import { hasCrane } from './repair.js';
import { stops } from './orders.js';

const LEGS = 2, AT_SIGNAL = 0.1;                            // stops looked ahead; tiles kept to a signal

/** Can trains pass each other on edge e: one of several tracks side by side, that are not a loop or a triangle to turn round in? */
export function passing(world, e) {
  const g = world.graph, { single, part, tracks } = singleLines(g); if (single.has(e.id) || e.a === e.b) return false;
  if (g.round?.version !== g.version) g.round = { version: g.version, parts: new Map() };
  const p = part.get(e.a), { parts } = g.round; if (!parts.has(p)) parts.set(p, tracks.get(p) > 2 || shuts(g, p) === 2); return parts.get(p);
}

/** The edges train tr runs over, from where it is to a passing place or as far as its stops are looked at: yields [[edge, dir, from, to], ...] for each leg, as if there were no other trains. */
export function* onward(world, tr, legs = LEGS) {
  const { orders } = world; let way = orders.way(tr, { free: true, turn: tr.v === 0 });
  if (way) yield way.edges; if (tr.depotRun || tr.job.size || !way) return;
  for (let at = tr.at, n = 1; n < legs; n++) {
    for (let k = tr.orders.length; k--;) { at = (at + 1) % tr.orders.length; if (stops(tr.orders[at])) break; }
    way = findWay(world, tr, orders.goalsOf(tr, tr.orders[at], true), { from: way.node, free: true }); if (!way) return; yield way.edges;
  }
}

/** The line ahead of tr from edge `first` on: edge id -> direction, up to a passing place, its stop, or beyond that if it goes straight on. */
function line(world, tr, first) {
  const out = new Map(); let on = false;
  for (const leg of onward(world, tr)) {
    const more = new Map();
    for (const [e, dir] of leg) {
      if (!on) { if (e.id !== first) continue; on = true; }
      if (passing(world, e)) { for (const [k, d] of more) out.set(k, d); return out; }
      const d = more.get(e.id) ?? out.get(e.id); if (d !== undefined && d !== dir) { if (!out.size) return more; return out; }      // it comes back from there itself
      more.set(e.id, dir);
    }
    for (const [k, d] of more) out.set(k, d);
  }
  return out;
}

/** The train on the line ahead (from edge `first` on) that has yet to come towards tr: its id, or 0. */
function comes(world, tr, first) {
  const g = world.graph, mine = line(world, tr, first); if (!mine.size) return 0;
  const { single, part } = singleLines(g), partOf = id => { const e = g.edges.get(id); return !e || single.has(id) ? -1 : part.get(e.a); }, loops = new Set([...mine.keys()].map(partOf).filter(p => p !== -1));      // all of a loop to turn round in
  for (const o of world.trains.list.values()) {
    if (o === tr || o.hold || o.drive || hasCrane(o) || !world.orders.routed(o) || o.lost) continue;
    const here = new Set(); for (const q of o.path.slice(held(o))) here.add(g.at.get(world.claims.key(q))?.e.id); for (const k of o.res) here.add(g.at.get(k)?.e.id);
    if (![...here].some(id => mine.has(id) || loops.has(partOf(id)))) continue;
    let out = o.res.some(k => mine.has(g.at.get(k)?.e.id));      // it leaves its own passing place: the line is claimed, its head not yet on it
    look: for (const leg of onward(world, o)) for (const [e, dir] of leg) { if (passing(world, e)) { if (out) continue; break look; } out = false; if (mine.has(e.id) && mine.get(e.id) !== dir) return o.id; }
  }
  return 0;
}

/** Is a track beside the one tr is on (at: place) free for a train that comes in where tr goes out? If all are taken, waiting helps nobody. */
function room(world, tr, { e, dir }) {
  const node = dir === 0 ? e.b : e.a, { occ } = world.trains;
  for (const o of world.graph.edges.values()) if (o !== e && (o.a === node || o.b === node) && passing(world, o) && !o.pieces.some(([x, y, p]) => { const t = occ.get(world.claims.key({ x, y, p })); return t !== undefined && t !== tr.id; })) return true;
  return false;
}

/** The passing place that tr comes to next, other than the one numbered `here`: { part, node (where it comes in) }, or null. */
function nextPlace(world, tr, here) {
  const { part } = singleLines(world.graph); let on = false;      // on: it has left that place
  for (const leg of onward(world, tr)) for (const [e, dir] of leg) { if (!passing(world, e)) { on = true; continue; } const p = part.get(e.a); if (on || p !== here) return { part: p, node: dir === 0 ? e.a : e.b }; }
  return null;
}
/** Would tr take the last free track of the next passing place (from edge e, where it waits), while a train stands there for one that comes the other way and needs it? The id of the one that comes, or 0. */
function full(world, tr, e) {
  const g = world.graph, { part } = singleLines(g), here = part.get(e.a), to = nextPlace(world, tr, here); if (!to || to.part === here) return 0;
  const { occ } = world.trains, { claims, trains: { list } } = world, on = new Set(); let free = 0;
  for (const o of g.edges.values()) if (o.a !== o.b && part.get(o.a) === to.part && passing(world, o) && o.len >= tr.len) {
    const ids = o.pieces.map(([x, y, p]) => { const k = claims.key({ x, y, p }); return occ.get(k) ?? claims.res.get(k); }).filter(id => id !== undefined && id !== tr.id); if (ids.length) ids.forEach(id => on.add(id)); else free++;
  }
  if (!on.size) return 0; const comes = []; let mine = 0, theirs = 0;
  for (const o of list.values()) {
    if (o === tr || o.hold || o.drive || o.lost || !world.orders.routed(o)) continue;
    if (on.has(o.id)) { const q = nextPlace(world, o, to.part); if (q?.part !== here) mine++; else if (o.v === 0 && !hasCrane(o)) theirs++; continue; }
    const q = nextPlace(world, o, -1); if (q?.part === to.part && q.node !== to.node) comes.push(o.id);
  }
  return comes.length && free <= comes.length && mine && (!theirs || tr.id > comes[0]) ? comes[0] : 0;
}

/** Where tr has to wait on the pieces ahead (claims.js) because another train comes: { at, v: 0, kind: 'signal', id }, or null. had: the keys it has claimed already. */
export function waits(world, tr, pieces, had) {
  if (tr.drive || tr.pull > 0 || !world.orders.routed(tr) || world.trains.list.size < 2) return null;
  const g = world.graph, { claims } = world;
  for (let i = 1; i < pieces.length; i++) {
    const a = place(g, pieces[i - 1].q), b = place(g, pieces[i].q); if (!a || !b || a.e === b.e || had.has(claims.key(pieces[i].q))) continue;
    if (!passing(world, a.e)) continue; let line = b.e.id;
    if (passing(world, b.e)) { if (b.e.len >= tr.len + GAP * 2 || !(line = after(world, tr, b.e.id))) continue; }      // the next track is too short to stand on: here, if anywhere
    const at = spot(world, tr, pieces, i, a); if (at === null) continue;
    const id = (!hasCrane(tr) && room(world, tr, a) && comes(world, tr, line)) || full(world, tr, a.e); return id ? { at, v: 0, kind: 'signal', id } : null;
  }
  return null;
}
/** The line that tr comes onto after edge `id`, a short track of a passing place: its id, or 0 if it can stand before that. */
function after(world, tr, id) {
  let on = false; for (const [e] of onward(world, tr).next().value || []) { if (on && !passing(world, e)) return e.id; if (on && e.len >= tr.len + GAP * 2) return 0; if (e.id === id) on = true; }
  return 0;
}
/** Where tr stands clear on the track it is on (a: place) before piece i, or null if it doesn't fit there or is past it. */
function spot(world, tr, pieces, i, a) {
  const g = world.graph, { claims, signals: sig } = world; let k = i - 1; while (k > 0 && claims.crossing(pieces[k].q).length) k--;      // clear of the switch
  if (sig.size) {                                          // and of the block of the line, or the other one would find its signal at red
    const block = j => sig.parts().get(claims.key(pieces[j].q)), theirs = block(i); let j = k; while (j > 0 && block(j) === theirs && place(g, pieces[j - 1].q)?.e === a.e) j--;
    if (block(j) !== theirs && place(g, pieces[j].q).off + plen(pieces[j].q) >= tr.len + GAP * 2) k = j;
  }
  const fits = at => a.off + at - pieces[i - 1].at >= tr.len + GAP;      // or its tail would be on the line behind it
  let at = pieces[k].at + plen(pieces[k].q) - GAP;
  for (let j = k; j >= 0 && place(g, pieces[j].q)?.e === a.e; j--) if (sig.size && sig.at(pieces[j].q)) { const to = pieces[j].at + plen(pieces[j].q) - AT_SIGNAL; if (fits(to)) at = to; break; }      // the signal where it comes in is not one to wait at
  return at < -0.01 || !fits(at) ? null : at;              // it stands past it (a hair is rounding)
}
