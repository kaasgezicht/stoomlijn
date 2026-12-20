// Measures a generated map for the generator tests (not a test file itself).
import { FLAG } from '../../sim/map.js';

/** Largest-first sizes of 4-connected tile groups where test(t) holds. */
export function groups(W, test) {
  const N = W * W, seen = new Uint8Array(N), sizes = [];
  for (let s = 0; s < N; s++) {
    if (seen[s] || !test(s)) continue;
    let c = 0; const q = [s]; seen[s] = 1;
    while (q.length) {
      const t = q.pop(), x = t % W; c++;
      for (const u of [t - 1, t + 1, t - W, t + W]) {
        if (u < 0 || u >= N || seen[u] || (u === t - 1 && x === 0) || (u === t + 1 && x === W - 1) || !test(u)) continue;
        seen[u] = 1; q.push(u);
      }
    }
    sizes.push(c);
  }
  return sizes.sort((a, b) => b - a);
}

/**
 * land: share of tiles that are dry; flat: share of land that is level (buildable);
 * bigLow: share of the gentle land (slope <= 1) in its largest connected piece;
 * maxH, edgeWater (share of edge tiles that are water), islands (land pieces >= 30 tiles),
 * steepNearRiver: share of tiles within 3 of a river that are steep.
 */
export function stats(m) {
  const W = m.w, N = W * W, gentleT = new Uint8Array(N);
  let land = 0, flat = 0, gentle = 0, maxH = 0, edgeW = 0, edgeN = 0, rock = 0, rough = 0;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const t = y * W + x, [lo, hi] = m.tileRange(x, y), water = m.flags[t] & FLAG.water;
    if (x === 0 || y === 0 || x === W - 1 || y === W - 1) { edgeN++; if (water) edgeW++; }
    maxH = Math.max(maxH, hi);
    if (water) continue;
    land++;
    if (lo === hi) flat++; else rough++;
    if (m.ground[t] === 1) rock++;
    if (hi - lo <= 1) { gentle++; gentleT[t] = 1; }
  }
  let near = 0, steep = 0;
  for (let y = 3; y < W - 3; y++) for (let x = 3; x < W - 3; x++) {
    const t = y * W + x;
    if (m.flags[t] & FLAG.water) continue;
    let close = false;
    for (let d = -3; d <= 3 && !close; d++) close = !!(m.flags[t + d] & FLAG.river) || !!(m.flags[t + d * W] & FLAG.river);
    if (!close) continue;
    near++; const [lo, hi] = m.tileRange(x, y); if (hi - lo >= 2) steep++;
  }
  return {
    land: land / N, flat: flat / land, bigLow: (groups(W, t => gentleT[t])[0] || 0) / gentle, maxH,
    edgeWater: edgeW / edgeN, islands: groups(W, t => !(m.flags[t] & FLAG.water)).filter(s => s >= 30).length,
    rivers: m.genInfo.riverTiles, lakes: m.genInfo.lakes, rock, rough, steepNearRiver: near ? steep / near : 0,
  };
}
