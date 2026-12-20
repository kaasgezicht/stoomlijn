// Village sites: a square footprint that the village keeps as it grows (G1 makes it denser
// and taller, never wider), dirt lanes in one of three plans, plots along the lanes, and a
// hamlet of cottages on the plots nearest the middle. A crossroads village has a duck pond.
import { GROUND, FLAG } from '../map.js';
import { cornerRange, isTaken, inMap, claim, flatten, candidates } from './siteutil.js';

export const VILLAGE_SIZE = 14;              // tiles per side of the planned footprint
export const COTTAGE_KINDS = 6;              // cottage looks (models/sites/cottage.js)
const S = VILLAGE_SIZE, MARGIN = 10;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // facing (rot) 0..3: the lane is on that side

/** Lane tiles of a plan, in local coordinates 0..S-1, as a Set of y * S + x. */
function lanePlan(layout, flip) {
  const L = new Set(), add = (x, y) => L.add(flip ? x * S + y : y * S + x);
  if (layout === 'street') { for (let x = 1; x < S - 1; x++) add(x, 7); for (let y = 3; y < 12; y++) { add(4, y); add(10, y); } }
  else if (layout === 'cross') { for (let k = 1; k < S - 1; k++) { add(k, 6); add(6, k); } }
  else { for (let k = 1; k < S - 1; k++) for (const c of [2, 7, 12]) { add(k, c); add(c, k); } }
  return L;
}

/**
 * Place up to `count` villages. Returns how many were placed.
 * minDist: the spacing between village middles, relaxed when the land is short.
 */
export function placeVillages(m, sv, rng, count, objects, sites) {
  if (!count) return 0;
  const minBig = Math.max(600, sv.sizes[sv.main] * 0.04);
  const near = (x, y, r) => {                                       // water close by is where villages grow
    let w = 0;
    for (let d = -r; d <= r; d += 4) for (const [a, b] of [[x + d, y - r], [x + d, y + r], [x - r, y + d], [x + r, y + d]])
      if (m.inside(a, b) && (m.flags[b * m.w + a] & FLAG.water)) w++;
    return w;
  };
  const cand = candidates(sv, rng, 4, S, S, MARGIN, (x, y) => {
    const c = sv.comp[(y + 7) * m.w + x + 7];
    if (c < 0 || sv.sizes[c] < minBig || sv.bad(x, y, S, S) > S * S * 0.15) return -Infinity;
    const [a, b] = cornerRange(m, x + 2, y + 2, S - 4, S - 4);
    if (b - a > 4) return -Infinity;
    return (c === sv.main ? 2 : 0) + Math.min(near(x + 7, y + 7, 12), 4) * 0.3 - (b - a) * 0.3 - sv.lo[(y + 7) * m.w + x + 7] * 0.04;
  });
  let dist = 0.6 * m.w / Math.sqrt(count), placed = 0;
  while (placed < count && dist >= 20) {
    for (const [x, y] of cand) {
      if (placed >= count) break;
      const cx = x + 7, cy = y + 7;
      if (sites.villages.some(v => Math.hypot(v.cx - cx, v.cy - cy) < dist) || isTaken(sv, x, y, S, S, 3) || !inMap(sv, x, y, S, S, MARGIN)) continue;
      layVillage(m, sv, rng, x, y, objects, sites);
      placed++;
    }
    dist *= 0.75;
  }
  return placed;
}

/** Lay out one village with its footprint at (x0, y0). */
function layVillage(m, sv, rng, x0, y0, objects, sites) {
  const layout = rng.pick(['street', 'cross', 'grid']), flip = rng.chance(0.5), W = m.w;
  const lanes = lanePlan(layout, flip), id = sites.villages.length;
  const ok = (x, y) => { const t = y * W + x; return !(m.flags[t] & FLAG.water) && sv.hi[t] - sv.lo[t] <= 1 && sv.lo[t] > 0; };
  // the pond of a crossroads village sits in the corner by the crossing
  const pond = [];
  if (layout === 'cross') for (const [dx, dy] of [[7, 7], [8, 7], [7, 8], [8, 8]]) if (ok(x0 + dx, y0 + dy)) pond.push([x0 + dx, y0 + dy]);
  const pondSet = new Set(pond.length === 4 ? pond.map(([x, y]) => y * W + x) : []);
  for (const t of pondSet) { const x = t % W, y = (t / W) | 0; flatten(m, sv, x, y, 1, 1, sv.lo[t]); }
  for (const t of pondSet) {
    const x = t % W, y = (t / W) | 0;
    claim(m, sv, x, y, GROUND.water);
    m.flags[t] |= FLAG.water | FLAG.lake;
  }
  if (pondSet.size) sites.ponds.push([x0 + 7, y0 + 7, 2, 2]);
  // lanes, then plots beside them
  for (const k of lanes) { const x = x0 + k % S, y = y0 + ((k / S) | 0); if (ok(x, y)) claim(m, sv, x, y, GROUND.lane); }
  const plots = [];
  for (let ly = 0; ly < S; ly++) for (let lx = 0; lx < S; lx++) {
    const x = x0 + lx, y = y0 + ly, t = y * W + x;
    if (lanes.has(ly * S + lx) || pondSet.has(t) || !ok(x, y)) continue;
    const rot = DIRS.findIndex(([dx, dy]) => { const a = lx + dx, b = ly + dy; return a >= 0 && b >= 0 && a < S && b < S && lanes.has(b * S + a) && m.ground[(y + dy) * W + x + dx] === GROUND.lane; });
    if (rot < 0) continue;
    plots.push([x, y, rot, Math.hypot(lx - 6.5, ly - 6.5) + rng.next() * 1.5]);
  }
  plots.sort((a, b) => a[3] - b[3]);
  for (const [x, y] of plots) claim(m, sv, x, y);
  // the hamlet: cottages on the nearest plots that can be levelled without tilting a built neighbour
  const want = 4 + rng.int(4), level = new Map(), out = [];
  for (const [x, y, rot] of plots) {
    if (out.length >= want) break;
    const t = y * W + x, L = Math.max(1, Math.round((sv.lo[t] + sv.hi[t]) / 2));
    const cs = [y * m.vw + x, y * m.vw + x + 1, (y + 1) * m.vw + x, (y + 1) * m.vw + x + 1];
    if (cs.some(c => level.has(c) && level.get(c) !== L)) continue;
    flatten(m, sv, x, y, 1, 1, L);
    for (const c of cs) level.set(c, L);
    claim(m, sv, x, y, -1, true);
    out.push([x, y, rot]);
    objects.push({ id: objects.length, kind: 'cottage', x, y, w: 1, h: 1, rot, z: L, v: rng.int(COTTAGE_KINDS), site: `v${id}` });
  }
  // the village keeps its whole square, with a gap around it
  for (let y = y0 - 1; y <= y0 + S; y++) for (let x = x0 - 1; x <= x0 + S; x++) sv.taken[y * W + x] = 1;
  sites.villages.push({ id, x: x0, y: y0, w: S, h: S, cx: x0 + 7, cy: y0 + 7, layout, flip,
    plots: plots.flatMap(([x, y, rot]) => [x, y, rot]), built: out.length });
}
