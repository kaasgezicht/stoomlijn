// What carries the track at 2 or 4 pixels a unit (PLAN §90): retaining walls, slopes faced with stone, bridges, tunnel mouths and buffer stops of one chunk, as
// loose squares. The chunk image shown under them at those zooms leaves them out (`bare`, render/terrain.js); render/chunks.js asks a worker
// for both and keeps them. Everything is drawn by the same code as in a chunk image, only finer. Pure JS.
import { TILE, LEVEL_Z, GROUND } from '../sim/map.js';
import { LAYER, piecesOf } from '../sim/track/bits.js';
import { FinePen, SIDE, rowsIn } from './pen.js';
import { MEASURE } from './measures.js';
import { landOf } from './terrainfx.js';
import { waterOf, wallStrip, sidesAt, faced, faceTile } from './walls.js';
import { drawSpans } from './bridges.js';
import { takenOf } from './mouth.js';
import { bufferStop } from './bufferstop.js';
import { view, courseOf, curveOf, deadEnd, trackLook } from './track.js';

const { BED, HALF, SHOULDER, DROP } = MEASURE, PAD = 2;
/** Is this ground a slope to be faced with stone? tile (i, j) of chunk data d. */
export function facedTile(d, i, j) {
  const { n, heights: h, ground } = d, vn = n + 1, a = h[j * vn + i], b = h[j * vn + i + 1], c = h[(j + 1) * vn + i + 1], e = h[(j + 1) * vn + i]; if (ground[j * n + i] !== GROUND.earth) return null;
  const steep = Math.max(a, b, c, e) - Math.min(a, b, c, e); if (steep < 2) return null;
  const M = d.M || 0, an = n + 2 * M, wet = (x, y) => (d.mg ? d.mg[(y + M) * an + x + M] === GROUND.water : false);
  return faced(GROUND.earth, steep, steep > 1 && (wet(i, j - 1) || wet(i + 1, j) || wet(i, j + 1) || wet(i - 1, j))) ? [a, b, c, e].map(v => v * LEVEL_Z) : null;
}

/** All of a chunk's: [{ x, y (pixels of the world at S), col, dep }], squares of 64. inShade(X, Y, Z); cover: how much snow lies (render/snow.js). */
export function structures(d, S, inShade, cover = 0) {
  const { x0, y0, n } = d, box = [x0 * TILE, y0 * TILE, (x0 + n) * TILE, (y0 + n) * TILE], pen = new FinePen(S, box, inShade), landZ = landOf(d), wet = waterOf(d); pen.cover = cover;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = facedTile(d, i, j); if (c) faceTile(pen, (x0 + i) * TILE, (y0 + j) * TILE, c); }
  if (d.track) {
    const v = view(d);
    for (let y = y0 - PAD; y < y0 + n + PAD; y++) for (let x = x0 - PAD; x < x0 + n + PAD; x++) for (const p of piecesOf(v.bitsAt(x, y))) {
      const q = courseOf(v, x, y, p); if (!q) continue;
      if (p < LAYER) walls(pen, landZ, wet, q, x * TILE, y * TILE);
      ends(pen, landZ, wet, v, q, x, y, p);
    }
    drawSpans(v.spans, pen, landZ, wet, takenOf(d, v));
  }
  for (const t of pen.squares.values()) t.rows = rowsIn(t.dep, SIDE, SIDE); return [...pen.squares.values()];
}

function walls(pen, landZ, wet, q, ox, oy) {
  const { pts, acc } = curveOf(q), N = pts.length - 1, len = acc[N], E = HALF + SHOULDER, at = (i, f = 0) => { const a = pts[i], b = pts[Math.min(N, i + 1)], c = i < N ? i : N - 1, l = acc[c + 1] - acc[c]; return [a[0] + (b[0] - a[0]) * f + ox, a[1] + (b[1] - a[1]) * f + oy, -(pts[c + 1][1] - pts[c][1]) / l, (pts[c + 1][0] - pts[c][0]) / l]; };
  let any = false; for (let i = 0; i <= N && !any; i += 4) { const [x, y, nx, ny] = at(i), s = sidesAt(landZ, wet, x, y, nx, ny, q.za + (q.zb - q.za) * acc[i] / len + BED); any = !!s && (s.wall[0] || s.wall[1]); }
  if (!any) return;
  for (let s = pen.step / 2, i = 0; s < len; s += pen.step) {
    while (i < N - 1 && acc[i + 1] < s) i++; const [x, y, nx, ny] = at(i, (s - acc[i]) / (acc[i + 1] - acc[i])), bed = q.za + (q.zb - q.za) * s / len + BED, on = sidesAt(landZ, wet, x, y, nx, ny, bed); if (!on) continue;
    for (const [k, sg] of [[0, -1], [1, 1]]) if (on.wall[k]) wallStrip(pen, landZ, x + sg * nx * E, y + sg * ny * E, sg * nx, sg * ny, bed - DROP, on.wet(sg));
  }
}

/** The buffer stops of a piece that ends somewhere. */
export function ends(pen, landZ, wet, v, q, x, y, p) {
  for (const [s, at, z, t] of [[q.sa, q.A, q.za, [-q.ta[0], -q.ta[1]]], [q.sb, q.B, q.zb, q.tb]]) {
    if (!deadEnd(v, x, y, p, s)) continue; const X = at[0] + x * TILE, Y = at[1] + y * TILE, on = sidesAt(landZ, wet, X - t[0], Y - t[1], -t[1], t[0], z + BED);
    bufferStop(pen, landZ, [X, Y], z + BED, t, on && (on.wall[0] || on.wall[1]) ? { wet: on.wet(1) || on.wet(-1) } : null, trackLook(q.wear).ballast);
  }
}
