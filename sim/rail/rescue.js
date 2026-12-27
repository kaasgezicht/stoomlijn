// The rescue (PLAN §48): an engine that breaks down again without having been in a depot since the last
// time has failed for good. A crew comes from the nearest depot on a pump trolley, along the track,
// mends it where it stands, for money, and it limps on to a depot. The trolley is light: the crew lifts it
// aside for trains, so it needs no claims and can't lock anything. Without a way over the track the
// crew walks across the land; without a depot it comes from the next town.
// The same crew brings coal to an engine that ran dry on the line (PLAN §125.2): no bill, and nothing is mended.
// Per train: rescue: { way: [[x, y, p, s]] from the depot to the train (pieces, each with the side it is
// entered by), go (steps until the crew is there), coal (t it brings, if that is what it comes for) }; its steps count down in tr.broke, travel first.
import { UPKEEP as U, STOCK } from '../data.js';
import { RUN_DT } from '../clock.js';
import { otherSide } from '../track/bits.js';
import { plen } from './path.js';

const R = U.rescue, perStep = kmh => kmh / 3.6 / 16 * RUN_DT;      // tiles

/** The shortest way over the track from a depot to train tr, whatever stands on it: { way, len } or null. */
export function wayFromDepot(world, tr) {
  const g = world.graph, st = world.stations, key = q => world.trains.key(q.x, q.y, q.p), from = new Map(), ends = [tr.path[tr.path.length - 1], tr.path[0]];
  let layer = [{ q: { ...ends[0], out: otherSide(ends[0].p, ends[0].s) }, len: 0 }, { q: { ...ends[1], out: ends[1].s }, len: 0 }];
  for (const q of tr.path) from.set(key(q), null);
  if (tr.path.some(q => st.depotAt(q.x, q.y))) return { way: [], len: 0 };
  while (layer.length) {
    const next = []; let best = null;
    for (const { q, len } of layer) {
      const pt = g.point(q.x, q.y, q.out, q.p), i = pt.ends.findIndex(e => e.x === q.x && e.y === q.y && e.p === q.p);
      for (const j of i < 0 ? [] : pt.partners[i]) {
        const e = pt.ends[j], k = key(e); if (from.has(k)) continue;
        const n = { x: e.x, y: e.y, p: e.p, s: e.s, out: otherSide(e.p, e.s) }; from.set(k, { q: n, prev: len ? key(q) : null });
        const l = len + plen(e); if (st.depotAt(e.x, e.y) && (!best || l < best.len)) best = { k, len: l };
        next.push({ q: n, len: l });
      }
    }
    if (best) {                                            // from the depot on: each piece the other way round
      const way = []; for (let k = best.k; k !== null; k = from.get(k).prev) { const { q } = from.get(k); way.push([q.x, q.y, q.p, q.out]); }
      return { way, len: best.len };
    }
    layer = next;
  }
  return null;
}

/** Train tr has failed, or is out of coal (coal: the tonnes the crew brings, coaling.js): send for the crew. */
export function callCrew(world, tr, coal = 0) {
  const w = wayFromDepot(world, tr), h = tr.path[tr.path.length - 1], depots = [...world.stations.depots.values()];
  const far = depots.length ? Math.min(...depots.map(d => Math.hypot(d.x - h.x, d.y - h.y))) : R.town;
  tr.rescue = { way: w ? w.way : [], go: R.ready + Math.ceil(w ? w.len / perStep(R.kmh) : far / perStep(R.walk)) };
  if (coal) tr.rescue.coal = coal; tr.broke = tr.rescue.go + R.steps;
}
/** Steps until the crew is with the train (0: it is at work), or null when none is coming. */
export const crewIn = tr => (tr.rescue ? Math.max(0, tr.broke - R.steps) : null);
/** What a rescue costs before the Costs slider. */
export const rescueCost = tr => Math.round(STOCK.locos[tr.loco].price * R.price);

/** Where the trolley is, `lag` steps ago: { x, y, p, s, d (tiles into the piece), moving }, or null (none on the track). */
export function trolleyAt(tr, lag = 0) {
  const r = tr.rescue; if (!r?.way.length) return null;
  const left = Math.max(0, tr.broke + lag - R.steps), all = r.go - R.ready; if (left > all) return null;
  const len = r.way.reduce((a, q) => a + plen({ p: q[2] }), 0); let at = len * (1 - left / Math.max(1, all));
  at = Math.min(at, len - 0.6);                              // it stops just short of the train
  for (const [x, y, p, s] of r.way) { const L = plen({ p }); if (at <= L) return { x, y, p, s, d: Math.max(0, at), moving: left > 0 }; at -= L; }
  return null;
}
