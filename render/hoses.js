// The brake hoses of a company with stronger brakes (S6, PLAN §118.7): one hangs at each end of every engine and wagon, a red tap over a black hose, and
// where two cars meet they are joined under the coupling. At 2x and 4x, straight into the picture; further out they would be less than a pixel.

import { before } from './doorcut.js';

const EMPTY = { w: 0, h: 0, ox: 0, oy: 0, col: new Uint32Array(0), dep: new Float32Array(0) };
const RED = 0xff3a34c8, HOSE = [0xff2a2220, 0xff4a4240], OUT = 1.6, WIDE = 3.4, TOP = 3.4, HANG = 3.2;      // ABGR; units from the middle of the car (WIDE: where two meet, so that it is seen), over its origin, how far it hangs down

/** Points of a hose that hangs from (x, y, z) to (x1, y1, z1), `sag` below the straight line in its middle, from an origin. */
const hang = (a, b, sag, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)]; });

/** Draw one into a frame of S pixels a unit, its origin at (x, y), depth d. pts: along it, in units; taps: the points that carry one. */
export function drawHose(frame, S, x, y, d, pts, taps) {
  const { W, H, FB, FD } = frame, dot = (px, py, D, c, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = px + i, v = py + j, k = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && D > FD[k]) { FD[k] = D; FB[k] = c; } } };
  const at = ([X, Y, Z]) => [Math.round(x + (X - Y) * S), Math.round(y + ((X + Y) / 2 - Z) * S), d + X + Y + Z + 1];
  for (const p of pts) { const q = at(p), n = S / 2 + 1; dot(q[0] - (n >> 1), q[1], q[2], HOSE[0], n, n); if (S > 2) dot(q[0], q[1], q[2] + 0.1, HOSE[1], 1, 1); }
  for (const p of taps) { const q = at(p), n = S / 2 + 1; dot(q[0] - (n >> 1), q[1] - (n >> 1), q[2] + 0.2, RED, n, n); }
}

/** The hoses of a train (cars: render/trains.js carsOf), into the world view's `extra`; plane: none behind it (doorcut.js). */
export function hoseSprites(cars, out, plane = null) {
  const end = (c, e, out = OUT, on = 1) => { const t = c.th, side = Math.cos(t) - Math.sin(t) >= 0 ? 1 : -1, a = e * (c.len * 8 + on); return [c.X + Math.cos(t) * a - Math.sin(t) * out * side, c.Y + Math.sin(t) * a + Math.cos(t) * out * side, c.Z + TOP]; };
  const put = (a, b, sag) => { if (plane && (before(plane, a[0], a[1]) < 0 || before(plane, b[0], b[1]) < 0)) return; const o = a, rel = p => [p[0] - o[0], p[1] - o[1], p[2] - o[2]], pts = hang([0, 0, 0], rel(b), sag, 40), taps = sag ? [[0, 0, 0], rel(b)] : [[0, 0, 0]]; out.push({ name: 'hose', spr: EMPTY, live: (f, x, y, d, s) => drawHose(f, s, x, y, d, pts, taps), X: o[0], Y: o[1], Z: o[2] }); };
  const low = p => [p[0], p[1], p[2] - HANG];
  cars.forEach((c, i) => { const n = cars[i + 1], b = n ? end(c, -1, WIDE, -1) : end(c, -1); if (!i) { const a = end(c, 1); put(a, low(a), 0); } if (n) put(b, end(n, 1, WIDE, -1), HANG); else put(b, low(b), 0); });
}
