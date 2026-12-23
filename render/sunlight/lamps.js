// What shines in a finished frame (render/light.js: found by exact colour) as lamps in the world: each clump of shining
// pixels becomes one lamp at its place in space, so its light falls on the ground and walls around it (PLAN §80).
// The pixels get their lit colour and a mark in their alpha, so that the shader leaves them as they are.
export const AS_IS = 0xfd, WATER = 0xfc;                    // alphas: shown untouched; a water pixel (reflections)
export const LAMP_SIZE = 8, MAX_LAMPS = 300;                // numbers a lamp: X Y Z radius, r g b, how wide its halo is
const CELL = 8;                                             // world units a clump measures
//             pixels' weight, r, g, b, radius, halo; by kind (render/light.js)
const KINDS = { 2: [0.05, 1, 0.66, 0.3, 40, 7], 4: [0.05, 1, 0.66, 0.3, 40, 7], 3: [0.05, 1, 0.66, 0.3, 40, 7], 5: [0.7, 1, 0.78, 0.44, 58, 12], 6: [0.5, 1, 0.46, 0.14, 60, 10], 7: [0.1, 1, 0.12, 0.06, 13, 6], 8: [0.1, 0.15, 1, 0.4, 13, 6] };

/** Mark what shines in `frame` (its corner at ox, oy in its own pixels; u: world units a pixel) at a step of Light.stepOf, and
 *  return the lamps: a Float32Array of LAMP_SIZE numbers each; `count` of them. fire(X, Y): how bright a fire is now. */
export function lampsOf(light, frame, step, ox, oy, u, fire = () => 1) {
  light.tables(step);
  const { W, H, FD } = frame, px = frame.I32 || (frame.I32 = new Int32Array(frame.FB.buffer)), { keys, of, on, kind, lit, mul: M } = light, cells = new Map(), area = u * u;
  for (let k = 0, n = W * H, was = 0; k < n; k++) {
    const c = px[k]; if (c === was) continue;               // most pixels do not shine, and often the last one was the same
    const h = Math.imul(c, M) >>> 20;
    if (keys[h] !== c || !on[of[h]]) { was = c; continue; }
    const e = of[h]; px[k] = (lit[e] & 0xffffff) | (AS_IS << 24);
    const K = KINDS[kind[e]]; if (!K) continue;
    const x = (k % W + 0.5 + ox) * u, y = ((k / W | 0) + 0.5 + oy) * u, D = FD[k], id = Math.floor(x / CELL) * 65536 + Math.floor(y / CELL) + kind[e] / 16;
    let q = cells.get(id); if (!q) cells.set(id, q = [0, 0, 0, 0, K]);
    q[0]++; q[1] += x; q[2] += y; q[3] += D;
  }
  let list = [...cells.values()];
  if (list.length > MAX_LAMPS) list = list.sort((a, b) => b[0] * b[4][0] - a[0] * a[4][0]).slice(0, MAX_LAMPS);
  const out = lampsOf.out; let o = 0;
  for (const [n, sx, sy, sd, K] of list) {
    const x = sx / n, y = sy / n, D = sd / n, Z = (D - 2 * y) / 3, X = (D - Z + x) / 2, Y = (D - Z - x) / 2;
    const f = Math.min(1, n * area * K[0]) * (K === KINDS[6] ? fire(X, Y) : 1);
    out.set([X + 3, Y + 3, Z + 1, K[4], K[1] * f, K[2] * f, K[3] * f, K[5]], o); o += LAMP_SIZE;      // just before the wall it is in
  }
  return { data: out, count: list.length };
}
lampsOf.out = new Float32Array(MAX_LAMPS * LAMP_SIZE);
