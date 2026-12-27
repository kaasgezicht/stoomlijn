// A stretch of track (S1, PLAN §118.6): from one piece both ways to the next switch, station or end of the line, and how worn it is.
import { TRACK } from '../data.js';
import { LAYER } from './bits.js';

/** The keys of the pieces of the stretch piece `key` is part of, in order; [] when there is no such track. */
export function stretchOf(world, key) {
  const g = world.graph, e = g.edges.get(g.pieceEdge.get(key)); if (!e) return [];
  const keys = e.pieces.map(([x, y, p]) => g.pieceKey(x, y, p)), at = keys.indexOf(key), stop = i => { const [x, y, p] = e.pieces[i]; return p < LAYER && !!world.stations.stationAt(x, y); };
  if (stop(at)) return [key];
  let a = at, b = at; while (a > 0 && !stop(a - 1)) a--; while (b < keys.length - 1 && !stop(b + 1)) b++;
  return keys.slice(a, b + 1);
}

/**
 * How it is with piece `key` and its stretch: { keys, wear (0..1), kmh (how fast trains may go there now, bends counted; 0: no limit), slow (is it wear that slows
 * them), next: { from (wear), kmh } when they get slower, or null, worst: the same of the most worn piece { key, wear, kmh, slow }, mend: the keys worth mending,
 * iron (t) for all of these, by: the trains that are to mend some of it }, or null when that track is gone.
 */
export function wearHere(world, key) {
  const keys = stretchOf(world, key), w = world.wear; if (!keys.length) return null;
  const at = k => { const bend = world.graph.at.get(k)?.e.vmax ?? Infinity, s = w.stage(k), worn = s ? TRACK.kmh[s - 1] : Infinity, v = Math.min(bend, worn); return { key: k, wear: w.of(k), kmh: v === Infinity ? 0 : v, slow: worn < bend }; };
  let worst = key, iron = 0; const mend = [], by = new Set();
  for (const k of keys) { if (w.of(k) > w.of(worst)) worst = k; if (w.of(k) < TRACK.repair.least) continue; const tr = world.repair.by(k); if (tr) by.add(tr); mend.push(k); iron += world.repair.iron(k); }
  const here = at(key), i = TRACK.from.findIndex((f, n) => f > here.wear && TRACK.kmh[n] < (here.kmh || Infinity));
  return { ...here, keys, next: i < 0 ? null : { from: TRACK.from[i], kmh: TRACK.kmh[i] }, worst: at(worst), mend, iron, by: [...by] };
}

/** Send a repair train to mend these pieces: the nearest free one that can get there, or one that is at work already. { tr, n: pieces } or { why: 'none' | 'train' | 'way' }. */
export function mendStretch(world, keys) {
  const list = keys.filter(k => world.wear.of(k) >= TRACK.repair.least && !world.repair.by(k)); if (!list.length) return { why: 'none' };
  const r = world.repair.nearest(list); if (r.why) return r;
  return { tr: r.tr, n: list.filter(k => world.repair.add(r.tr, k)).length };
}
