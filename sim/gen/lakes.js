// Stage 4: lakes at tile scale. The drainage found each lake on the coarse grid; here
// the water fills its basin from the middle up to the highest level that stays inside
// the basin (a few cells around it), so the shore follows the land's contours.
import { F } from './water.js';

const REACH = 3;                                   // coarse cells around the lake the water may fill

/**
 * Fill the lakes into map m (heights already in levels). Returns lake index per tile (-1 = none).
 * @param {import('../map.js').TileMap} m  @param {{n, lakes}} dr drainage  @param {(h: number) => number} toLevel
 * @param {Uint8Array} river  river tiles (they stay rivers; the water may not run out along them)
 */
export function fillLakes(m, dr, toLevel, river) {
  const size = m.w, vw = m.vw, n = dr.n;
  const lakeOf = new Int32Array(size * size).fill(-1);
  const mark = new Int32Array(size * size).fill(-1);          // BFS visit stamp per attempt
  let stamp = 0;
  dr.lakes.forEach((lk, li) => {
    let i0 = n, j0 = n, i1 = 0, j1 = 0;
    for (const c of lk.cells) { const i = c % n, j = (c / n) | 0; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
    const bx0 = Math.max(0, (i0 - REACH) * F), by0 = Math.max(0, (j0 - REACH) * F);
    const bx1 = Math.min(size - 1, (i1 + REACH) * F), by1 = Math.min(size - 1, (j1 + REACH) * F);
    // start from the lowest tile around each lake cell (the coarse grid only samples one corner)
    const seeds = lk.cells.map(c => {
      const cx = (c % n) * F, cy = ((c / n) | 0) * F;
      let best = -1, bh = 1e9;
      for (let y = Math.max(0, cy - F / 2); y < Math.min(size, cy + F / 2); y++) for (let x = Math.max(0, cx - F / 2); x < Math.min(size, cx + F / 2); x++) {
        const hi = m.tileRange(x, y)[1];
        if (hi < bh) { bh = hi; best = y * size + x; }
      }
      return best;
    }).filter(t => t >= 0);
    for (let L = Math.min(31, toLevel(lk.level) + 2); L >= 1; L--) {
      const id = ++stamp, q = [];
      const ok = t => { const [lo, hi] = m.tileRange(t % size, (t / size) | 0); return lo > 0 && hi <= L && lakeOf[t] < 0 && !river[t]; };
      for (const t of seeds) if (mark[t] !== id && ok(t)) { mark[t] = id; q.push(t); }
      if (!q.length) return;                                 // the middle is above the water: no lake here
      let leak = false;
      for (let k = 0; k < q.length && !leak; k++) {
        const t = q[k], x = t % size, y = (t / size) | 0;
        if (x <= bx0 || y <= by0 || x >= bx1 || y >= by1) { leak = true; break; }
        for (const u of [t - 1, t + 1, t - size, t + size]) if (mark[u] !== id && ok(u)) { mark[u] = id; q.push(u); }
      }
      if (leak) continue;                                    // spills out of the basin: try one level lower
      if (q.length < 3) return;
      for (const t of q) {
        lakeOf[t] = li;
        const x = t % size, y = (t / size) | 0;
        for (const k of [y * vw + x, y * vw + x + 1, (y + 1) * vw + x, (y + 1) * vw + x + 1]) m.heights[k] = L;
      }
      return;
    }
  });
  return lakeOf;
}
