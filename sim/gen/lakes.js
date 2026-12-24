// Stage 4: lakes at tile scale. The drainage found each lake on the coarse grid; here
// the water fills its basin from the middle up to the highest level that stays inside
// the basin (a few cells around it), so the shore follows the land's contours. Heights are whole levels: a shallow basin's floor
// can come out as high as its rim, so no level stays in. It is then dug one level deeper, inside its contour before rounding (PLAN §99).
import { F } from './water.js';

const REACH = 3;                                   // coarse cells around the lake the water may fill

/**
 * Fill the lakes into map m (heights already in levels). Returns lake index per tile (-1 = none).
 * @param {import('../map.js').TileMap} m  @param {{n, lakes}} dr drainage  @param {(h: number) => number} toLevel
 * @param {Uint8Array} river  river tiles (they stay rivers; the water may not run out along them)
 * @param {Float32Array|null} H  the heights before rounding, to dig by; null: a shallow basin stays dry (worlds from before generator 4)
 */
export function fillLakes(m, dr, toLevel, river, H = null) {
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
    if (!flood() && H) dig();

    /** Fill it as high as it holds; false if no level does. */
    function flood() { for (let L = Math.min(31, toLevel(lk.level) + 2); L >= 1; L--) {
      const id = ++stamp, q = [];
      const ok = t => { const [lo, hi] = m.tileRange(t % size, (t / size) | 0); return lo > 0 && hi <= L && lakeOf[t] < 0 && !river[t]; };
      for (const t of seeds) if (mark[t] !== id && ok(t)) { mark[t] = id; q.push(t); }
      if (!q.length) return false;                                 // the middle is above the water: no lake here
      let leak = false;
      for (let k = 0; k < q.length && !leak; k++) {
        const t = q[k], x = t % size, y = (t / size) | 0;
        if (x <= bx0 || y <= by0 || x >= bx1 || y >= by1) { leak = true; break; }
        for (const u of [t - 1, t + 1, t - size, t + size]) if (mark[u] !== id && ok(u)) { mark[u] = id; q.push(u); }
      }
      if (leak) continue;                                    // spills out of the basin: try one level lower
      if (q.length < 3) return false;
      for (const t of q) {
        lakeOf[t] = li;
        const x = t % size, y = (t / size) | 0;
        for (const k of [y * vw + x, y * vw + x + 1, (y + 1) * vw + x, (y + 1) * vw + x + 1]) m.heights[k] = L;
      }
      return true;
    } return false; }

    /** Dig it one level below its floor, as far as the unrounded land lies below the lake's level (or as near to that as stays in). */
    function dig() {
      // no river, sea or other lake at any corner, and nothing so high that its shore would be a cliff
      const free = (t, most) => { const x = t % size, y = (t / size) | 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = t + j * size + i; if (!m.inside(x + i, y + j) || river[u] || lakeOf[u] >= 0) return false; } const [a, b] = m.tileRange(x, y); return a > 1 && b <= most; };
      const worst = t => { const k = (t / size | 0) * vw + t % size; return Math.max(H[k], H[k + 1], H[k + vw], H[k + vw + 1]); };
      let at = -1, low = 1e9; for (const c of lk.cells) for (let y = ((c / n) | 0) * F - F; y < ((c / n) | 0) * F + F; y++) for (let x = (c % n) * F - F; x < (c % n) * F + F; x++) {      // the truly lowest tile
        if (!m.inside(x, y) || worst(y * size + x) >= low || !free(y * size + x, 99)) continue; at = y * size + x; low = worst(at);
      }
      if (at < 0) return;
      const L = m.tileRange(at % size, (at / size) | 0)[0] - 1; if (L < 1) return;
      for (let top = lk.level; top > low; top -= 0.12) {
        const id = ++stamp, q = [], ok = t => worst(t) < top && free(t, L + 2);
        if (ok(at)) { mark[at] = id; q.push(at); } else return;
        let leak = false;
        for (let k = 0; k < q.length && !leak; k++) {
          const t = q[k], x = t % size, y = (t / size) | 0; if (x <= bx0 || y <= by0 || x >= bx1 || y >= by1) { leak = true; break; }
          for (const u of [t - 1, t + 1, t - size, t + size]) if (mark[u] !== id && ok(u)) { mark[u] = id; q.push(u); }
        }
        if (leak) continue; if (q.length < 12) return;
        for (const t of q) { lakeOf[t] = li; const k = (t / size | 0) * vw + t % size; m.heights[k] = m.heights[k + 1] = m.heights[k + vw] = m.heights[k + vw + 1] = L; }
        return;
      }
    }
  });
  return lakeOf;
}
