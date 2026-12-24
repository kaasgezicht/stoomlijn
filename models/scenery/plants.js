// Trees and undergrowth (PLAN §81), each to be known by its outline alone. A recipe gives { parts, crown } for
// render/foliage.js; r(k) are its own random numbers, so every shape of a kind differs; age 0 young, 1 grown, 2 old.
// Units: a tile is 16, a person 6, a house 24 to 30. plants.test.js holds them to 38 high and 13 to the side.
import { limb, clump } from '../../render/foliage.js';
import { hash } from '../../render/voxel.js';
import { leafRamp, BARK, DOTS } from './leaves.js';

const TAU = Math.PI * 2, GOLD = 2.39996;
/** Points spread evenly over a round shape, from its top down to part `low` (-1..1) of its height. */
const over = (n, low, f) => { for (let i = 0; i < n; i++) { const z = 1 - (1 - low) * (i + 0.5) / n, a = i * GOLD, q = Math.sqrt(Math.max(0, 1 - z * z)); f(Math.cos(a) * q, Math.sin(a) * q, z, i); } };
const bark = seed => (t, a, z) => (hash(Math.floor(a * 4 + seed), Math.floor(z * 0.7)) > 0.62 ? 1 : 0);      // furrows that run up
const birchBark = seed => (t, a, z) => (hash(Math.floor(z * 1.6) + seed, 3) > 0.72 && Math.abs(a - hash(Math.floor(z * 1.6), seed) + 0.5) < 0.6 ? 3 : z < 2.2 && hash(Math.floor(a * 3), Math.floor(z * 2)) > 0.4 ? 3 : 0);
const roots = (r, R, ramp, up = 1.8) => [0, 1, 2].map(i => { const a = r(i + 70) * 2 + i * 2.1; return limb([Math.cos(a) * R * 1.8, Math.sin(a) * R * 1.8, -0.4], [0, 0, R * up], R * 0.35, R * 0.75, ramp); });

/** Rounded heads of leaves on limbs: heads [[x, y, z, r, flat]]; per: clumps a head; size: a clump's radius. */
function crownOf(parts, heads, leaf, { per = 16, size = 2, low = -0.55, r, ...o }) {
  for (const [i, [x, y, z, R, flat = 0.8]] of heads.entries()) over(per, low, (a, b, c, k) => {
    const q = 0.86 + 0.2 * r(i * 40 + k), X = x + a * R * q, Y = y + b * R * q, Z = z + c * R * flat * q;
    if (heads.some(([u, v, w, S, f = 0.8], j) => j !== i && ((X - u) / S) ** 2 + ((Y - v) / S) ** 2 + ((Z - w) / (S * f)) ** 2 < 0.62)) return;      // inside another head
    parts.push(clump(X, Y, Z, size * (0.82 + 0.4 * r(i * 40 + k + 17)), leaf, o));
  });
}
const crown = (z, r, h) => ({ x: 0, y: 0, z, r, h });

export const PLANTS = {
  /** Broad and low on heavy limbs, in separate heads: wider than high when it stands alone. */
  oak(r, age, leaf) {
    const k = [0.58, 0.8, 0.92][age], wide = 6.3 * k, z = 6 + 6.5 * k, R = 1.5 * k, parts = [limb([0, 0, -1], [0.3, 0.2, z - 2], R, R * 0.8, BARK.brown, bark(1)), ...roots(r, R, BARK.brown)], heads = [[0, 0, z + 4.4 * k, 4.6 * k, 0.75]], n = age ? 5 : 4;
    for (let i = 0; i < n; i++) { const a = i * TAU / n + r(i) * 0.7, d = wide * (0.8 + 0.3 * r(i + 9)), h = z + (r(i + 20) - 0.4) * 3.6 * k; heads.push([Math.cos(a) * d, Math.sin(a) * d, h, (3.3 + r(i + 30) * 1.3) * k, 0.72]); parts.push(limb([0, 0, z - 3.6 * k], [Math.cos(a) * d * 0.8, Math.sin(a) * d * 0.8, h - 1], R * 0.62, R * 0.25, BARK.brown)); }
    if (age === 2) { const a = r(50) * TAU; parts.push(limb([Math.cos(a) * 4, Math.sin(a) * 4, z + 4], [Math.cos(a) * 7.6, Math.sin(a) * 7.6, z + 9.5], 0.5, 0.16, BARK.dead)); }      // a dead limb stands out of an old one
    crownOf(parts, heads, leaf, { per: 15, size: 2.05 * Math.sqrt(k), r, leaf: 0.8 }); return { parts, crown: crown(z + 1, wide * 1.5, 7.5 * k) };
  },
  /** A tall smooth dome close to the ground, on a smooth grey trunk. */
  beech(r, age, leaf) {
    const k = [0.58, 0.84, 1][age], z = 14.5 * k + 1, W = 6.7 * k, H = 11 * k, R = 1.25 * k, parts = [limb([0, 0, -1], [0, 0, z], R, R * 0.6, BARK.grey), ...roots(r, R, BARK.grey)];
    over(Math.round(66 + 26 * k), -0.82, (a, b, c, i) => { const q = 0.88 + 0.2 * r(i), t = c < 0 ? 1 + c * 0.22 : 1 - c * 0.12; parts.push(clump(a * W * q * t, b * W * q * t, z + 2 * k + c * H * q, (1.75 + 0.8 * r(i + 90)) * Math.sqrt(k), leaf, { leaf: 0.6, loose: 0.3 })); });
    return { parts, crown: crown(z + 2 * k, W, H) };
  },
  /** Slender and airy on a white trunk, its twigs hanging. */
  birch(r, age, leaf) {
    const k = [0.6, 0.86, 1][age], H = 26 * k, lean = (r(1) - 0.5) * 2.6 * k, at = z => lean * (z / H) ** 1.6, parts = [limb([0, 0, -1], [at(H * 0.55), 0, H * 0.55], 0.72 * k, 0.55 * k, BARK.white, birchBark(5), true), limb([at(H * 0.55), 0, H * 0.55], [at(H * 0.97), 0, H * 0.97], 0.55 * k, 0.14, BARK.white, null, true)], n = Math.round(22 + 9 * k);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, z = H * (0.36 + 0.62 * t), a = i * GOLD + r(i) * 0.8, d = k * 5 * Math.sin(Math.PI * (0.13 + 0.82 * (1 - t))) * (0.6 + 0.55 * r(i + 50)), x = at(z) + Math.cos(a) * d, y = Math.sin(a) * d;
      if (i % 2 === 0) parts.push(limb([at(z), 0, z - 1], [x, y, z + 0.8], 0.22 * k, 0.12, BARK.grey));
      for (let j = 0; j < 4; j++) parts.push(clump(x + (r(i * 9 + j) - 0.5) * 2 * k, y + (r(i * 9 + j + 4) - 0.5) * 2 * k, z + 0.9 - j * 0.85 * k, (1.12 - j * 0.14) * k, leaf, { leaf: 0.45, loose: 0.6, up: 0.8, hang: 1.5, lift: 0.04 - j * 0.02 })); }
    return { parts, crown: crown(H * 0.66, 5 * k, H * 0.4) };
  },
  /** A column. */
  poplar(r, age, leaf) {
    const k = [0.62, 0.86, 1][age], H = 34 * k, parts = [limb([0, 0, -1], [0, 0, H * 0.5], 0.95 * k, 0.4, BARK.grey, bark(2))], n = Math.round(54 * k + 14);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, z = H * (0.09 + 0.9 * t), a = i * GOLD, d = k * 2.7 * Math.min(1, t * 6, (1 - t) * 2.1 + 0.05) * (0.75 + 0.4 * r(i)); parts.push(clump(Math.cos(a) * d, Math.sin(a) * d, z, (1.15 + 0.5 * r(i + 60)) * Math.sqrt(k), leaf, { leaf: 0.5, tall: 1.4, loose: 0.42, hang: 1.15 })); }
    return { parts, crown: crown(H * 0.52, 3.2 * k, H * 0.5) };
  },
  /** A round head from which curtains of twigs hang almost to the ground. */
  willow(r, age, leaf) {
    const k = [0.6, 0.85, 1][age], z = 13.5 * k, W = 6.6 * k, R = 1.35 * k, parts = [limb([0, 0, -1], [0.5, -0.3, z - 1], R, R * 0.6, BARK.brown, bark(3)), ...roots(r, R, BARK.brown)], n = Math.round(16 + 6 * k);
    over(Math.round(24 * k + 8), 0.05, (a, b, c, i) => parts.push(clump(a * W * 0.9, b * W * 0.9, z + c * 5.6 * k, (1.9 + 0.5 * r(i)) * k, leaf, { leaf: 0.5, tall: 1.8, hang: 1.35, loose: 0.4 })));
    for (let i = 0; i < n; i++) { const a = i * TAU / n + r(i + 30) * 0.3, d = W * (0.94 + 0.16 * r(i + 60)), low = 1.6 + 5 * r(i + 90) ** 1.5 * k; for (let h = z + 1.4 * k, j = 0; h > low; h -= 1.5 * k, j++) parts.push(clump(Math.cos(a) * (d + 0.25 * Math.min(4, j)), Math.sin(a) * (d + 0.25 * Math.min(4, j)), h, (1.15 - 0.05 * j) * k, leaf, { leaf: 0.45, tall: 2.6, hang: 1.9, loose: 0.45, lift: j % 2 ? 0.03 : -0.02 })); }
    return { parts, crown: crown(z - 1, W, 8.5 * k) };
  },
  /** A wide full dome with candles of blossom. */
  chestnut(r, age, leaf) {
    const k = [0.6, 0.85, 1][age], z = 11.5 * k + 1, W = 7.2 * k, H = 8.6 * k, R = 1.4 * k, parts = [limb([0, 0, -1], [0, 0, z], R, R * 0.7, BARK.brown, bark(4)), ...roots(r, R, BARK.brown)];
    over(Math.round(38 * k + 14), -0.75, (a, b, c, i) => { const q = 0.9 + 0.2 * r(i), x = a * W * q, y = b * W * q, Z = z + 2.6 * k + c * H * q, s = (2.15 + 0.7 * r(i + 70)) * Math.sqrt(k); parts.push(clump(x, y, Z, s, leaf, { leaf: 1, loose: 0.34 }));
      if (age && c > -0.35 && r(i + 140) > 0.3) for (const [h, g] of [[0, 0.62], [0.9, 0.5], [1.7, 0.34]]) parts.push(clump(x * 1.05 + 0.7, y * 1.05 + 0.7, Z + s * 0.72 + h, g, DOTS.white, { leaf: 0.3, loose: 0.1, lift: 0.22 })); });
    return { parts, crown: crown(z + 2.6 * k, W, H) };
  },
  /** Small, low and round, with fruit (or in blossom). */
  apple(r, age, leaf, { bloom = false } = {}) {
    const k = [0.7, 0.9, 1][age], z = 6.6 * k, parts = [limb([0, 0, -1], [0.4 * (r(1) - 0.5), 0.3, z], 0.72 * k, 0.5 * k, BARK.grey, bark(5))], heads = [[0, 0, z + 2.4 * k, 3.1 * k, 0.8]];
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + r(i) * 0.9, d = 2.9 * k; heads.push([Math.cos(a) * d, Math.sin(a) * d, z + (0.6 + 1.6 * r(i + 8)) * k, 2.5 * k, 0.85]); parts.push(limb([0, 0, z - 2.6 * k], [Math.cos(a) * d * 0.8, Math.sin(a) * d * 0.8, z], 0.42 * k, 0.2, BARK.grey)); }
    crownOf(parts, heads, leaf, { per: 13, size: 1.45 * k, r, leaf: 0.55, dot: bloom ? DOTS.pink : DOTS.apple, many: bloom ? 0.5 : 0.07 }); return { parts, crown: crown(z + 1.5 * k, 5.4 * k, 4.4 * k) };
  },
  /** A thorn of the field's edge, white with may blossom or green. */
  thorn(r, age, leaf, { bloom = true } = {}) {
    const k = [0.6, 0.85, 1][age], z = 5 * k, parts = [0, 1, 2].map(i => limb([0, 0, -1], [Math.cos(i * 2.1 + r(i)) * 2.2 * k, Math.sin(i * 2.1 + r(i)) * 2.2 * k, z + 1], Math.max(0.37, 0.42 * k), 0.2, BARK.brown)), heads = [[0, 0, z + 2.8 * k, 2.9 * k, 0.9]];
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + r(i + 4); heads.push([Math.cos(a) * 2.5 * k, Math.sin(a) * 2.5 * k, z + (r(i + 8) * 2.6 - 0.6) * k, 2.3 * k, 0.9]); }
    crownOf(parts, heads, leaf, { per: 12, size: 1.3 * k, r, low: -0.8, leaf: 0.5, dot: bloom ? DOTS.white : null, many: 0.48 }); return { parts, crown: crown(z + 1.5 * k, 4.8 * k, 4.8 * k) };
  },
  /** A tall bare trunk, orange higher up, with a few flat plates of needles at the top. */
  pine(r, age, leaf) {
    const k = [0.6, 0.86, 1][age], H = 28 * k, lean = (r(1) - 0.5) * 4 * k, at = z => lean * (z / H) ** 2, parts = [limb([0, 0, -1], [at(H * 0.45), 0, H * 0.45], 1.05 * k, 0.8 * k, BARK.brown, bark(6)), limb([at(H * 0.45), 0, H * 0.45], [at(H * 0.93), 0, H * 0.93], 0.8 * k, 0.28 * k, BARK.red, null, true)], n = age ? 6 : 4, turn = r(3) * TAU;
    for (let i = 0; i < n; i++) { const top = i === n - 1, t = i / (n - 1), a = turn + i * 2.6 + r(i) * 0.7, z = H * (0.5 + 0.47 * t), d = k * (top ? 0.4 : (5.4 - 2.6 * t) * (0.8 + 0.35 * r(i + 9))), x = at(z) + Math.cos(a) * d, y = Math.sin(a) * d, R = k * (top ? 2.9 : 2.1 + 0.9 * r(i + 20));
      parts.push(limb([at(z - 2.4 * k), 0, z - 2.4 * k], [x, y, z - 0.2], 0.34 * k, 0.17, BARK.red, null, true)); over(age ? 15 : 10, -0.1, (u, v, w, j) => parts.push(clump(x + u * R, y + v * R, z + w * R * 0.36, (0.95 + 0.3 * r(i * 20 + j)) * Math.sqrt(k), leaf, { leaf: 0.42, tall: 1.1, loose: 0.5, up: 0.85, hang: 0.55, lift: 0.03 }))); }
    return { parts, crown: crown(H * 0.78, 6 * k, H * 0.26) };
  },
  /** A dark steeple in tiers, each drooping over the next, down to the ground. */
  spruce(r, age, leaf) {
    const k = [0.55, 0.82, 1][age], H = 32 * k, parts = [limb([0, 0, -1], [0, 0, H * 0.94], 0.95 * k, 0.1, BARK.brown)], tiers = Math.round(6 + 5 * k);
    for (let i = 0; i < tiers; i++) { const t = i / tiers, z = H * (0.13 + 0.85 * t), R = k * 6 * (1 - t) ** 0.85 + 0.3, n = Math.max(4, Math.round(R * 2.1)), o = { leaf: 0.4, tall: 1.5, loose: 0.42, up: 0.7, hang: 1.15 };
      for (let j = 0; j < n; j++) { const a = (j + (i & 1) * 0.5) * TAU / n + r(i) * 0.6, q = 0.84 + 0.3 * r(i * 20 + j); for (const [f, g, dip, up] of [[0.4, 0.36, 0, 0], [0.72, 0.27, 0.2, 0.03], [1, 0.17, 0.36, 0.09]]) parts.push(clump(Math.cos(a) * R * q * f, Math.sin(a) * R * q * f, z - R * dip * q, Math.max(0.42, R * g), leaf, { ...o, lift: up })); } }
    parts.push(limb([0, 0, H * 0.92], [0, 0, H - 0.4], 0.3, 0.12, leaf)); return { parts, crown: crown(H * 0.45, 6 * k, H * 0.55) };
  },
  /** A light, open cone: its trunk shows through. */
  larch(r, age, leaf) {
    const k = [0.58, 0.84, 1][age], H = 30 * k, parts = [limb([0, 0, -1], [0, 0, H * 0.97], 0.85 * k, 0.12, BARK.red, bark(7), true)], tiers = Math.round(5 + 4 * k);
    for (let i = 0; i < tiers; i++) { const t = i / tiers, z = H * (0.2 + 0.78 * t), R = k * 5.4 * (1 - t) ** 0.8 + 0.3, n = Math.max(3, Math.round(R * 1.15));
      for (let j = 0; j < n; j++) { const a = (j + (i & 1) * 0.5) * TAU / n + r(i) * 1.4, q = 0.72 + 0.45 * r(i * 20 + j), x = Math.cos(a) * R * q, y = Math.sin(a) * R * q; parts.push(limb([0, 0, z + 0.4], [x, y, z - R * 0.12 + 0.5], 0.18 * k, 0.1, BARK.brown));
        for (const [f, g] of [[0.45, 0.2], [0.75, 0.2], [1, 0.15]]) parts.push(clump(x * f, y * f, z - R * 0.12 * f, Math.max(0.42, R * g), leaf, { leaf: 0.4, tall: 1.3, loose: 0.5, up: 0.5, hang: 1.5, lift: 0.04 * f })); } }
    parts.push(limb([0, 0, H * 0.95], [0, 0, H - 0.4], 0.28, 0.12, leaf)); return { parts, crown: crown(H * 0.5, 5 * k, H * 0.5) };
  },
  /** Dead: bare, broken limbs. */
  dead(r, age) {
    const k = [0.6, 0.8, 1][age], H = 17 * k, lean = (r(1) - 0.5) * 3, parts = [limb([0, 0, -1], [lean, 0, H], 1.15 * k, 0.45 * k, BARK.dead, bark(8)), ...roots(r, 1.15 * k, BARK.dead)];
    for (let i = 0; i < 6; i++) { const a = i * 2.4 + r(i), z = H * (0.42 + 0.1 * i), l = k * (6.5 - i * 0.6) * (0.6 + 0.5 * r(i + 9)), x = lean * z / H + Math.cos(a) * l * 0.7, y = Math.sin(a) * l * 0.7; parts.push(limb([lean * z / H, 0, z], [x, y, z + l * 0.6], 0.45 * k, 0.2 * k, BARK.dead)); for (const s of [-1, 1]) if (r(i * 3 + s + 30) > 0.35) parts.push(limb([x, y, z + l * 0.6], [x + Math.cos(a + s) * l * 0.35, y + Math.sin(a + s) * l * 0.35, z + l * 0.95], 0.2 * k, 0.1, BARK.dead)); }
    return { parts, crown: crown(H * 2, 6, 6), bare: true };
  },
  // ---- undergrowth ----
  bramble(r, age, leaf) { const parts = []; for (let i = 0; i < 11 + age * 3; i++) { const a = i * GOLD, d = Math.sqrt(i) * 1.05; parts.push(clump(Math.cos(a) * d, Math.sin(a) * d * 0.8, 1.1 + r(i) * 1.5 - d * 0.12, 1.15 + r(i + 20) * 0.6, leaf, { leaf: 0.5, loose: 0.45, dot: i % 3 ? DOTS.pink : DOTS.berry, many: 0.1 })); } return { parts, crown: crown(0.8, 4.4, 3) }; },
  gorse(r, age, leaf) { const parts = []; for (let i = 0; i < 10 + age * 3; i++) { const a = i * GOLD, d = Math.sqrt(i) * 0.86; parts.push(clump(Math.cos(a) * d, Math.sin(a) * d, 1.6 + r(i) * 2 - d * 0.25, 1.05 + r(i + 20) * 0.5, leaf, { leaf: 0.45, tall: 1.3, loose: 0.5, dot: DOTS.yellow, many: 0.44 })); } return { parts, crown: crown(1.2, 3.4, 3.4) }; },
  fern(r, age, leaf) { const parts = [], n = 7 + age; for (let i = 0; i < n; i++) { const a = i * TAU / n + r(i) * 0.5, l = 2.3 + r(i + 9) * 1.1; for (let j = 1; j <= 5; j++) { const t = j / 5, d = l * t, z = 0.4 + Math.sin(t * 2.5) * 1.9; parts.push(clump(Math.cos(a) * d, Math.sin(a) * d, z, 0.62 * (1.15 - t * 0.7), leaf, { leaf: 0.35, loose: 0.35, lift: 0.05 })); } } return { parts, crown: crown(0.6, 3.4, 2) }; },
  hedge(r, age, leaf) { const parts = []; for (let i = 0; i < 26; i++) { const x = -5.6 + (i % 13) * 0.93, up = i >= 13; parts.push(clump(x, (r(i) - 0.5) * 0.9, up ? 3.1 + r(i + 40) * 0.8 : 1.2, 1.35, leaf, { leaf: 0.5, loose: 0.3, dot: DOTS.white, many: 0.05 })); } return { parts, crown: crown(1.8, 6, 2.6) }; },
  sapling(r, age, leaf) { const parts = [limb([0, 0, -0.6], [0.3, 0, 5.4], 0.26, 0.14, BARK.brown)]; for (let i = 0; i < 9; i++) { const a = i * GOLD, z = 2.8 + i * 0.52, d = 1.5 * Math.sin(Math.PI * (0.15 + 0.8 * i / 9)); parts.push(clump(Math.cos(a) * d + 0.2, Math.sin(a) * d, z, 0.85, leaf, { leaf: 0.5, loose: 0.45 })); } return { parts, crown: crown(4.8, 2, 2.6), bare: true }; },
  stump(r) { const R = 1.3 + r(1) * 0.5, parts = [limb([0, 0, -0.6], [0, 0, 1], R * 1.1, R, BARK.brown, bark(9)), ...roots(r, R, BARK.brown, 0.1)]; for (let i = 0; i < 4; i++) parts.push(clump(0, 0, 1.6 + i * 0.16, R * (1 - i * 0.24), BARK.wood, { up: 0.42, hang: 0.3, loose: 0, leaf: 0.3, lift: i % 2 ? -0.14 : 0.12 })); return { parts, crown: crown(20, 4, 4) }; },
  log(r) { const l = 4.2 + r(1) * 1.6, R = 0.95 + r(2) * 0.3, parts = [limb([-l, 0, R * 0.8], [l, 0.6, R * 0.8], R, R * 0.8, BARK.brown, bark(10)), limb([l + 0.35, 0.62, R * 0.8], [l + 0.5, 0.62, R * 0.8], R * 0.66, R * 0.6, BARK.wood), limb([l * 0.3, 0, R], [l * 0.5, -1.4, 3], 0.32, 0.18, BARK.brown)]; for (let i = 0; i < 4; i++) parts.push(clump(-l + 1.4 + i * 1.7, 0.1, R * 1.55, 0.7, leafRamp('thorn'), { leaf: 0.4, loose: 0.5, lift: -0.08 })); return { parts, crown: crown(1, 8, 4) }; },
  reed(r, age, leaf) { const parts = []; for (let i = 0; i < 24; i++) { const a = i * GOLD, d = Math.sqrt(i) * 0.75, x = Math.cos(a) * d, y = Math.sin(a) * d, h = 3.6 + r(i) * 3, b = (r(i + 20) - 0.5) * 2.2; parts.push(limb([x, y, -0.6], [x + b * 0.4, y, h * 0.6], 0.3, 0.24, leaf, () => (i % 3) - 2), limb([x + b * 0.4, y, h * 0.6], [x + b, y + b * 0.4, h], 0.24, 0.1, leaf, () => (i % 3) - 3)); if (i % 5 === 0) parts.push(limb([x + b * 0.94, y + b * 0.37, h - 0.2], [x + b, y + b * 0.4, h + 1], 0.33, 0.3, DOTS.tail)); } return { parts, crown: crown(16, 5, 5), bare: true }; },
};
/** Whose leaves a kind has, when not its own; golden ones are birches and larches that turn early. */
const LEAF_OF = { hedge: 'thorn', sapling: 'beech' };

/** Whose leaves a look has. */
export const leafOf = (kind, look = {}) => look.leaf || LEAF_OF[kind] || kind;

/** The parts of plant `kind` in shape v at an age; look: { season, leaf (another kind's leaves), bloom }; leaves: their ramp, when not that of summer (year.js). */
export function grow(kind, v = 0, age = 1, look = {}, leaves = null) {
  const r = k => hash(v * 131 + 7 + kind.length * 1009, k * 37 + 11);
  return PLANTS[kind](r, age, leaves || leafRamp(leafOf(kind, look), look.season), look);
}
