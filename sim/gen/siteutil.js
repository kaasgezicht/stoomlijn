// Helpers for placing sites: what the ground is like (fast rectangle tests from prefix
// sums), which land is connected, and how a site claims its tiles (flatten, clear, mark).
import { GROUND, FLAG } from '../map.js';

/** Map facts for placement. bad = water or steep (slope >= 2); gentle land groups give "reachable over land". */
export function survey(m) {
  const W = m.w, N = W * W, P = W + 1;
  const lo = new Uint8Array(N), hi = new Uint8Array(N), badSum = new Int32Array(P * P), treeSum = new Int32Array(P * P);
  for (let y = 0; y < W; y++) {
    let rb = 0, rt = 0;
    for (let x = 0; x < W; x++) {
      const t = y * W + x, a = m.corner(x, y), b = m.corner(x + 1, y), c = m.corner(x + 1, y + 1), d = m.corner(x, y + 1);
      lo[t] = Math.min(a, b, c, d); hi[t] = Math.max(a, b, c, d);
      if ((m.flags[t] & FLAG.water) || hi[t] - lo[t] >= 2 || lo[t] === 0) rb++;
      if (m.flags[t] & FLAG.treeMask) rt++;
      badSum[(y + 1) * P + x + 1] = badSum[y * P + x + 1] + rb;
      treeSum[(y + 1) * P + x + 1] = treeSum[y * P + x + 1] + rt;
    }
  }
  // 4-connected groups of gentle dry land
  const comp = new Int32Array(N).fill(-1), sizes = [], q = new Int32Array(N);
  const ok = t => !(m.flags[t] & FLAG.water) && hi[t] - lo[t] <= 1;
  for (let s = 0; s < N; s++) {
    if (comp[s] >= 0 || !ok(s)) continue;
    const id = sizes.length; let n = 0, qn = 0; q[qn++] = s; comp[s] = id;
    while (n < qn) {
      const t = q[n++], x = t % W;
      if (x > 0 && comp[t - 1] < 0 && ok(t - 1)) { comp[t - 1] = id; q[qn++] = t - 1; }
      if (x < W - 1 && comp[t + 1] < 0 && ok(t + 1)) { comp[t + 1] = id; q[qn++] = t + 1; }
      if (t >= W && comp[t - W] < 0 && ok(t - W)) { comp[t - W] = id; q[qn++] = t - W; }
      if (t < N - W && comp[t + W] < 0 && ok(t + W)) { comp[t + W] = id; q[qn++] = t + W; }
    }
    sizes.push(qn);
  }
  let main = -1;
  sizes.forEach((s, i) => { if (main < 0 || s > sizes[main]) main = i; });
  const sum = (S, x0, y0, w, h) => S[(y0 + h) * P + x0 + w] - S[y0 * P + x0 + w] - S[(y0 + h) * P + x0] + S[y0 * P + x0];
  return {
    W, lo, hi, comp, sizes, main,
    taken: new Uint8Array(N),
    /** Bad tiles (water, steep, beach) in a rectangle. */
    bad: (x0, y0, w, h) => sum(badSum, x0, y0, w, h),
    /** Tiles with trees in a rectangle (clipped to the map). */
    trees: (x0, y0, w, h) => {
      const x1 = Math.min(W, x0 + w), y1 = Math.min(W, y0 + h); x0 = Math.max(0, x0); y0 = Math.max(0, y0);
      return x1 > x0 && y1 > y0 ? sum(treeSum, x0, y0, x1 - x0, y1 - y0) : 0;
    },
  };
}

/** Lowest and highest corner over a rectangle of tiles. */
export function cornerRange(m, x0, y0, w, h) {
  let a = 99, b = 0;
  for (let y = y0; y <= y0 + h; y++) for (let x = x0; x <= x0 + w; x++) { const c = m.corner(x, y); if (c < a) a = c; if (c > b) b = c; }
  return [a, b];
}

/** Is any tile in the rectangle (grown by gap) already claimed? */
export function isTaken(sv, x0, y0, w, h, gap = 0) {
  const W = sv.W;
  for (let y = Math.max(0, y0 - gap); y < Math.min(W, y0 + h + gap); y++)
    for (let x = Math.max(0, x0 - gap); x < Math.min(W, x0 + w + gap); x++) if (sv.taken[y * W + x]) return true;
  return false;
}

/** Inside the map with a margin. */
export const inMap = (sv, x0, y0, w, h, margin) => x0 >= margin && y0 >= margin && x0 + w <= sv.W - margin && y0 + h <= sv.W - margin;

/** Claim a tile for a site: no trees or rocks, the site flag, optionally a ground type. */
export function claim(m, sv, x, y, ground = -1, built = false) {
  const t = y * m.w + x;
  m.flags[t] = (m.flags[t] & ~(FLAG.treeMask | FLAG.kindMask | FLAG.rockMask)) | FLAG.site | (built ? FLAG.built : 0);
  if (ground >= 0) m.ground[t] = ground;
  sv.taken[t] = 1;
}

/** Set every corner of a rectangle to one level (keeps the survey's lo/hi up to date around it). */
export function flatten(m, sv, x0, y0, w, h, level) {
  for (let y = y0; y <= y0 + h; y++) for (let x = x0; x <= x0 + w; x++) m.heights[y * m.vw + x] = level;
  for (let y = Math.max(0, y0 - 1); y < Math.min(m.h, y0 + h + 1); y++) for (let x = Math.max(0, x0 - 1); x < Math.min(m.w, x0 + w + 1); x++) {
    const [a, b] = m.tileRange(x, y), t = y * m.w + x;
    sv.lo[t] = a; sv.hi[t] = b;
    if (b - a >= 2) {                                    // a new bank: bare, and rocky if it was grass
      m.flags[t] &= ~(FLAG.treeMask | FLAG.kindMask | FLAG.rockMask);
      if (!(m.flags[t] & FLAG.water) && m.ground[t] === GROUND.grass) m.ground[t] = GROUND.rock;
    }
  }
}

/** The middle value of a rectangle's corner heights (the level a flattened site sits at). */
export function medianLevel(m, x0, y0, w, h) {
  const v = [];
  for (let y = y0; y <= y0 + h; y++) for (let x = x0; x <= x0 + w; x++) v.push(m.corner(x, y));
  v.sort((a, b) => a - b);
  return Math.max(1, v[v.length >> 1]);
}

/** Candidate positions on a grid, best first: score(x, y) > -Infinity is kept; ties broken by the rng.
 *  sorted = false: in grid order, unscored. */
export function candidates(sv, rng, step, w, h, margin, score, sorted = true) {
  const out = [];
  for (let y = margin; y + h <= sv.W - margin; y += step) for (let x = margin; x + w <= sv.W - margin; x += step) {
    const s = score(x, y);
    if (s > -Infinity) out.push(sorted ? [x, y, s + rng.next() * 0.5] : [x, y]);
  }
  return sorted ? out.sort((a, b) => b[2] - a[2]) : out;
}
