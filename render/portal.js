// The mouth of a tunnel (PLAN §90): a stone front set into the hill, with a ring of wedge stones, a keystone, pilasters, a cornice and a
// parapet. What is seen through the opening is worked out along the line of sight: the ballast, sleepers and rails running on into the dark
// between brick walls. It lies just behind the front, so the hill never shows through and a train that enters is gone.
import { C, hash } from './voxel.js';
import { MEASURE } from './measures.js';
import { WIDE, TOP, sidesOf, wings } from './mouth.js';

const ramp = a => a.map(C), mod = (a, n) => ((a % n) + n) % n;
const STONE = ramp(['#3a3937', '#504d49', '#67635d', '#7e7972', '#96918a', '#aea8a0']), SOOT = ramp(['#0d0d0f', '#17161a', '#221f22', '#2f2a2a', '#3f3733', '#52463f', '#655850']);
const R = 6.7, RING = 2.2, IRON = ramp(['#121317', '#24262c', '#3b3e47', '#5f636e', '#8e939e', '#b4b8c2', '#c4c8d0']);

/** At s along the span, facing out along out (1 or -1). P: the solids of render/bridges.js. */
export function portal(g, P, s, out, taken) {
  const { S, pen } = P, z0 = g.deck(s), spring = z0 + 8, top = z0 + TOP, face = s, back = s - out * 3, s0 = Math.min(face, back), s1 = Math.max(face, back);
  const toUs = out * (P.u[0] + P.u[1]) > 0.01, li = toUs ? P.LIT.s[out > 0 ? 1 : 0] + 0.22 : 0.6, open = (d, z) => Math.abs(d) < R && z < spring + Math.sqrt(Math.max(0, R * R - d * d));
  const [left, right] = sidesOf(g, s, out, taken);
  P.range(-left, right, d => {
    for (let z = z0 - 3; z < top; z += pen.step) {
      if (open(d, z)) continue;
      const rr = Math.hypot(d, Math.max(0, z - spring)), a = Math.atan2(z - spring, d), wedge = z > spring && rr < R + RING, jamb = z <= spring && Math.abs(d) < R + RING, key = wedge && Math.abs(a - Math.PI / 2) < 0.16; let tex;
      if (key) tex = 0.17; else if (wedge) { const n = a / (Math.PI / 13), e = mod(n, 1) * (Math.PI / 13) * rr; tex = 0.07 + (e < 1 / S ? -0.2 : S > 1 ? (hash(Math.floor(n), 3) - 0.5) * 0.12 : 0) + (rr > R + RING - 1 / S ? -0.16 : S > 1 && rr < R + 1 / S ? 0.1 : 0); }
      else if (jamb) { const y = mod(z - spring, 2.6); tex = 0.05 + (y < 1 / S ? -0.2 : S > 1 ? (hash(Math.floor((z - spring) / 2.6), d > 0 ? 1 : 2) - 0.5) * 0.14 + (Math.abs(d) > R + RING - 1 / S ? -0.14 : 0) : 0); }
      else tex = P.stone(d, z, 2);
      P.dot(face, d, z, STONE, li + tex - (z < spring + R + 5 && rr < R + RING + 3 && z > spring + R ? 0.06 : 0), 0.1);                                 // soot over the mouth
    }
  });
  const slab = (e, d0, d1, lo, hi) => P.box(Math.min(back, face + out * e), Math.max(back, face + out * e), d0, d1, () => lo, () => hi, STONE, 0.06, P.cut);
  P.box(s0, s1, -left, right, () => top - 1, () => top, STONE, 0.08);
  slab(0.7, -left - (left < WIDE ? 0 : 0.7), right + (right < WIDE ? 0 : 0.7), z0 + 17.2, z0 + 18.4); slab(0.5, -left - (left < WIDE ? 0 : 0.5), right + (right < WIDE ? 0 : 0.5), top, top + 1);                                     // cornice, coping
  for (const sg of [-1, 1]) { const w = sg > 0 ? right : left, a = w < WIDE ? sg * w - 1.1 : sg > 0 ? WIDE - 1.6 : -WIDE - 0.6, b = a + 2.2; P.box(Math.min(back, face + out * 0.7), Math.max(back, face + out * 0.7), a, b, (q, d) => Math.min(z0, g.ground(q, d)) - 3, () => top + 0.6, STONE, 0.08, P.stone); slab(1.1, a - 0.4, b + 0.4, top + 0.5, top + 1.7); }
  wings(g, P, s, out, taken, STONE, li, toUs);
  if (!toUs) return;
  // inside: a step of the line of sight goes back by `in_`, sideways by `side` and down by 1
  const in_ = Math.abs(P.u[0] + P.u[1]), side = -(P.nv[0] + P.nv[1]), { BED, HALF, GAUGE, RAIL_W, RAIL_UP, SL_HALF, SL_W, SLEEPER } = MEASURE;
  P.range(-R - 0.3, R + 0.3, d => {
    for (let z = z0 - 0.5; z < spring + R + 0.3; z += pen.step) {
      if (!open(d * 0.955, z - 0.2)) continue;
      const floor = Math.max(0, z - z0 - BED), wall = side > 0.01 ? (R - d) / side : side < -0.01 ? (d + R) / -side : Infinity, t = Math.min(floor, wall), deep = t * in_, D = d + side * t, Z = z - t, up = z - z0 - BED - RAIL_UP, rail = up > -0.5 && up < wall && Math.abs(Math.abs(d + side * up) - GAUGE) <= RAIL_W * 0.4; let v;
      if (rail) v = 6.4; else if (floor <= wall) { const a = Math.abs(D); v = a < SL_HALF && mod(deep, SLEEPER) < SL_W ? 2 : a < HALF ? 3.8 + (hash(Math.floor(D / 0.9), Math.floor(deep / 0.9)) - 0.5) * 1.2 : 1.6; }
      else v = 2.9 + (mod(Z, 2) < 1 / S || mod(deep + (Math.floor(Z / 2) & 1) * 2, 4) < 1 / S ? -0.9 : 0);
      v = v * Math.max(0, 1 - (rail ? up * in_ : deep) / 17) + 0.2; if (pen.dark) v *= 0.8;
      const [X, Y] = g.at(face - out * 0.35, d); if (pen.at(X, Y, z, S > 1 ? 3 : 0)) pen.ink((rail ? IRON : SOOT)[Math.max(0, Math.min(6, Math.floor(v)))]);
    }
  });
}
