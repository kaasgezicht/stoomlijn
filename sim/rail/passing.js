// The free track (PLAN §106), for a train without a route: it follows the switches as they are set, but where another train comes towards
// it on the set track, and a track beside it is free and leads on to the same line or the same station, it takes that one, as a train with a
// route does (wayfind.js). Without this it stood before the switch, nose to nose, and went back the way it came. What it has claimed it
// keeps to. claims.js then sets the switch. Nothing is stored.
import { PIECES, otherSide } from '../track/bits.js';
import { GIVE_UP } from './trains.js';
import { nextPiece } from './path.js';
import { place } from './wayfind.js';

const SOON = 40;                                             // tiles: a train this near to a track counts as coming onto it
const FAR = 160;                                             // tiles past the end of the set track within which the other must come out at the same line
const keyOf = e => `${e.x},${e.y},${e.p}`;

/** Which way (0, 1) train o runs, or is going to run, over edge e; null if it is not on it. */
function wayOn(w, o, e) {
  const g = w.graph;
  for (let i = o.path.length - 1; i >= 0; i--) { const at = place(g, o.path[i]); if (at?.e === e) return at.dir; }
  const ks = o.res.filter(k => g.at.get(k)?.e === e).map(k => g.at.get(k).k); if (!ks.length) return null;
  if (ks.length > 1) return ks[1] > ks[0] ? 0 : 1;
  return ks[0] === 0 && e.pieces.length > 1 ? 0 : 1;         // it has claimed only the piece it comes in by
}

/** What is on the track from end b on, as far as the next switch: { against (a train comes the other way), taken (any train before the first signal for this way) }. */
function look(w, tr, b) {
  const at = place(w.graph, b), out = { against: false, taken: false }; if (!at) return out;
  const { e, dir } = at, n = e.pieces.length, seen = new Set(); let near = true;
  for (let k = w.graph.at.get(w.claims.key(b)).k; k >= 0 && k < n; k += dir ? -1 : 1) {
    const [x, y, p, s] = e.pieces[k], q = { x, y, p, s: dir ? otherSide(p, s) : s }, key = w.claims.key(q), id = [w.trains.occ.get(key), w.claims.res.get(key)].find(o => o && o !== tr.id);      // on it, not beside it on a switch
    if (id) { if (near) out.taken = true; if (!seen.has(id)) { seen.add(id); const o = w.trains.list.get(id); if (o && wayOn(w, o, e) === 1 - dir) { out.against = true; return out; } } }
    if (near && w.signals.size && w.signals.at(q)) near = false;
  }
  return out;
}

/**
 * Is an older train about to run onto the track from end b, the other way? Two trains that come to both ends in the same moment would each
 * claim it before they see each other; so the younger one gives way, and never both (they would meet on the other track).
 */
function coming(w, tr, b) {
  const at = place(w.graph, b); if (!at) return false;
  const [x, y] = at.dir ? at.e.pieces[0] : at.e.pieces.at(-1);
  for (const o of w.trains.list.values()) {
    if (o.id >= tr.id || !(o.v > 0) || o.hold) continue;
    let q = o.path.at(-1); if (Math.hypot(q.x - x, q.y - y) > SOON) continue;
    const as = { plan: o.plan, drive: true };                // by its route, or the switches as they are set
    for (let n = 0; n < SOON && q; n++) { const on = place(w.graph, q); if (on?.e === at.e) { if (on.dir !== at.dir) return true; break; } q = nextPiece(w, q, as); }
  }
  return false;
}

/** Does the track from end b come out at the same line, or run into the same station, as that from end `set`? */
function together(w, set, b) {
  const F = w.facing; F.fresh(); const key = `on ${keyOf(set)}|${keyOf(b)}`, had = F.known.get(key); if (had !== undefined) return had;
  const on = new Set(), own = place(w.graph, set), stations = e => e.pieces.map(([x, y]) => w.stations.stationAt(x, y)?.id).filter(Boolean); let ok = false;
  F.walk(set, (e, dir) => { if (e === own.e && dir === own.dir) return true; on.add(`${e.id},${dir}`); return false; });
  const calls = new Set(stations(own.e));
  F.walk(b, (e, dir, d) => { if (on.has(`${e.id},${dir}`) || (d === 0 && stations(e).some(id => calls.has(id)))) ok = true; return !ok && d < own.e.len + FAR; });
  F.known.set(key, ok); return ok;
}

/** The end to take instead of `set` out of end i of point pt, or null: stay with it. */
export function freeWay(w, tr, pt, i, set) {
  if (!set || w.trains.list.size < 2) return null;
  const now = look(w, tr, set); if (!now.against && !coming(w, tr, set) && !(now.taken && tr.blocked > GIVE_UP / 2 && !w.signals.at(tr.path.at(-1)))) return null;      // at a red signal it waits its turn, or it would run onto the other line of a double track
  const kept = w.claims.kept(tr).get(keyOf(pt.ends[i])); if (kept) return pt.ends.find(e => keyOf(e) === kept) || null;
  return w.trains.branches(pt, i).find(b => {
    if (b === set || !PIECES[b.p] || w.trains.shut(b) || !together(w, set, b)) return false;
    const o = look(w, tr, b); return !o.against && !o.taken && !coming(w, tr, b);
  }) || null;
}
