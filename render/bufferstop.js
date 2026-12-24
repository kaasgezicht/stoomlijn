// Where a line ends (PLAN §90): its ballast slopes down, a raised line gets its end wall, and a buffer stop stands on the rails: a red beam with
// two buffers before timber posts that lean on struts. Pure JS (chunk workers).
import { C, hash } from './voxel.js';
import { MEASURE } from './measures.js';
import { grain, mod } from './surfaces.js';
import { wallStrip } from './walls.js';

const { HALF, SHOULDER, DROP } = MEASURE, EDGE = HALF + SHOULDER, ramp = a => a.map(C);
const TIMBER = ramp(['#2c241e', '#3d3128', '#4f4034', '#614f40', '#73604e', '#86715c']), IRON = ramp(['#1d1f24', '#33363d', '#4d515a', '#6d727d', '#959ba6']);

export const RED = ramp(['#3d0d0d', '#6a1717', '#962424', '#bb3a30', '#dd6450']);      // the beam

/** at: the end point [X, Y]; top: of its ballast; t: outwards along the line; wall: null, or { wet } for a raised line on walls; stones: the ballast's ramp. */
export function bufferStop(pen, landZ, at, top, t, wall, stones) {
  const { S, step, lit } = pen, nx = -t[1], ny = t[0], up = lit(0, 0, 1);
  const place = (s, d) => [at[0] + t[0] * s + nx * d, at[1] + t[1] * s + ny * d];
  // the ballast's end
  for (let s = 0; s <= SHOULDER; s += step) for (let d = -EDGE; d <= EDGE; d += step) {
    const out = Math.max(s, Math.abs(d) - HALF), sg = d < 0 ? -1 : 1, k = DROP / SHOULDER / Math.hypot(DROP / SHOULDER, 1), [X, Y] = place(s, d), end = s >= Math.abs(d) - HALF; if (!pen.at(X, Y, top - out * DROP / SHOULDER)) continue;
    const c = 0.85, q = hash(Math.floor(X / c), Math.floor(Y / c) * 3); pen.ink(pen.pick(stones, lit(k * (end ? t[0] : sg * nx), k * (end ? t[1] : sg * ny), 0.77) - 0.08 + (S > 1 ? (q - 0.5) * 0.34 : 0), 0.3));
  }
  if (wall) {
    for (let d = -EDGE - 1.6; d <= EDGE + 1.6; d += step) wallStrip(pen, landZ, ...place(SHOULDER, d), t[0], t[1], top - DROP, wall.wet, Math.abs(d) > EDGE + 0.9);
    for (const sg of [-1, 1]) for (let s = 0; s <= SHOULDER + 1.6; s += step) wallStrip(pen, landZ, ...place(s, sg * EDGE), sg * nx, sg * ny, top - DROP, wall.wet, s > SHOULDER + 0.9);
  }
  const dots = (s, d, z, r, li, rough = 0.08) => { const [X, Y] = place(s, d); if (pen.at(X, Y, z)) pen.ink(pen.pick(r, li, rough)); }, rim = 1 / S;
  const solid = (s0, s1, d0, d1, z0, z1, r, tex = () => 0, lean = 0) => {
    for (let z = z0; z <= z1 + step / 2; z += step) for (let s = s0; s <= s1 + step / 2; s += step) for (let d = d0; d <= d1 + step / 2; d += step) {
      const roof = z > z1 - step / 2, a = s < s0 + step / 2, b = s > s1 - step / 2, l = d < d0 + step / 2, m = d > d1 - step / 2; if (!roof && !a && !b && !l && !m) continue;
      const f = roof ? [0, 0, 1] : a ? [-t[0], -t[1], 0] : b ? [t[0], t[1], 0] : m ? [nx, ny, 0] : [-nx, -ny, 0]; dots(s + lean * (z1 - z), d, z, r, lit(...f) + (S > 1 ? tex(s, d, z) + (z > z1 - rim && !roof ? 0.1 : 0) : 0));
    }
  };
  for (const d of [-3.8, 2.3]) {
    solid(-2.7, -1.4, d, d + 1.5, top, top + 4.6, TIMBER, (s, q, z) => grain(z, q + s, S));
    solid(-1.6, -0.6, d + 0.2, d + 1.3, top, top + 3.6, TIMBER, (s, q, z) => grain(z, q, S), 0.75);
  }
  solid(-3.8, -2.7, -5, 5, top + 2.8, top + 4.8, RED, (s, d, z) => (Math.abs(Math.abs(d) - 3) < 0.35 ? -0.25 : 0) + (z < top + 2.8 + rim ? -0.12 : 0) + (mod(d + 5, 10) < rim ? -0.1 : 0));
  if (S > 1) for (const d of [-3, 3]) for (let a = -1; a <= 1; a += step) for (let b = -1; b <= 1; b += step) { const r = Math.hypot(a, b); if (r > 1) continue; for (let s = -4.8; s < -3.7; s += step) if (s < -4.8 + 0.4 || r < 0.5) dots(s, d + a, top + 3.8 + b, IRON, (s < -4.8 + step ? lit(-t[0], -t[1], 0) : lit(0, 0, 1) - 0.25 + b * 0.25) + (r > 0.7 ? 0.1 : 0)); }
}
