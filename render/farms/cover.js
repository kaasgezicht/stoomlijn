// What lies on every half unit of a field (PLAN §79): how high it stands, which colours it has and how light it is, from how far each job
// has come there and from the time of the year. The field is kept as a grid of such cells for all zooms; render/farms/patch.js draws it.
import { C, hash } from '../voxel.js';
import { smooth } from '../terrainfx.js';
import { SNOW } from '../snow.js';

const R = a => a.map(C);
/** The colours, dark to light. */
export const RAMPS = [null,
  R(['#2b1b12', '#3b2719', '#4e3422', '#62432c', '#785538', '#8f6a49']),       // 1 earth just turned
  R(['#4a3423', '#5d4530', '#73583e', '#8a6c4e', '#a08261', '#b69a78']),       // 2 earth harrowed and dry
  R(['#1f4a20', '#2c6128', '#3d7a31', '#53943c', '#70ae4b', '#93c763']),       // 3 young corn
  R(['#6b4c14', '#8f6a1d', '#b48a2a', '#d0a73c', '#e6c257', '#f5dc85']),       // 4 ripe corn
  R(['#6d5a2c', '#8b753c', '#a78f4f', '#c0a864', '#d5c080', '#e8d8a2']),       // 5 stubble
  R(['#8f7430', '#b0923f', '#ceb055', '#e3c96d', '#f1dd8e', '#fbeeb6']),       // 6 straw
  R(['#1d4d2a', '#2a6632', '#3b7f3a', '#529744', '#6eb052', '#92c96b']),       // 7 grass for hay
  R(['#4c6b2c', '#618138', '#789847', '#90ae58', '#a9c36d', '#c3d78a']),       // 8 mown
  R(['#5b6a2e', '#7a8440', '#989b52', '#b3b065', '#c9c47c', '#ddd89a']),       // 9 hay, half dry
  R(['#8a4a6a', '#a8608a', '#c67fa6', '#dba0c0', '#ecc3d8', '#f8e2ee']),       // 10 clover in flower
  R(['#a9a58c', '#c4c1a8', '#dcdac6', '#eceadb', '#f6f5ec', '#ffffff']),       // 11 daisies
  R(['#4b3b27', '#5f4c34', '#756042', '#8b7551', '#a18a64', '#b7a07a']),       // 12 a lane's ruts
  R(['#4a5a1c', '#65732a', '#838c38', '#a3a347', '#bdb65a', '#d5cd78']),       // 13 corn that turns
  SNOW,                                                                         // 14 snow (render/snow.js)
];
const clamp = v => (v < 0 ? 0 : v > 1 ? 1 : v), frac = v => v - Math.floor(v);
export const STEPS = 6;                                                        // times a month the growth shows

/** Everything the cells need to know of a moment: ages and growth, in steps. */
export function season(corn, month) {
  const t = Math.floor(month * STEPS) / STEPS;
  return corn ? { corn, up: clamp((t - 1.3) / 2.7), ripe: clamp((t - 3.7) / 1.1), under: clamp((t - 7.4) / 5) * 0.55 } : { corn, up: 0.3 + 0.7 * clamp((t + 0.2) / 2.5), dry: clamp((t - 3.1) / 0.6), again: clamp((t - 4.4) / 3.5), old: clamp((t - 9.5) / 2), old0: 0.55 * clamp(1 - t / 1.5) };
}

let h = 0, m = 0, l = 0;                                                       // the cell's answer: height, colours, how light
const put = (a, b, c) => { h = a; m = b; l = c; };
/** Two pressed lines behind the wheels, d units from the middle. */
const wheels = (v, d) => Math.abs(Math.abs(v) - d) < 0.8;

const furrow = (v, b, x, y, old) => {
  const u = frac(v / (b / 4) + 100), r = hash(x >> 1, y >> 1), k = 1 - old * 0.6;
  put((u < 0.3 ? 0 : u < 0.62 ? 0.7 : 1.15) * k, old > r + 0.15 ? 2 : 1, u < 0.3 ? 0.7 : u < 0.62 ? 2.5 : 3.6 - old * 0.3);
  if (r < 0.1) { h += 0.45; l += 0.9; } else if (r > 0.93) { h = Math.max(0, h - 0.4); l -= 1; }
};
const sown = (v, x, y) => { const u = frac(v / 2 + 100); put(u < 0.35 ? 0 : 0.35, 2, (u < 0.35 ? 1.9 : 3.3) + (hash(x >> 1, y >> 1) - 0.5) * 0.9); if (wheels(v, 3.2)) { h = 0; l -= 1; } };
const corn = (v, x, y, s) => {
  const u = frac(v / 2 + 100), r = hash(x, y), q = hash(x >> 1, y >> 1), wide = 0.42 + s.up * 0.75;
  if (u > wide || (s.up < 0.35 && r > 0.45 + s.up * 1.6)) { if (s.up < 0.6) { sown(v, x, y); return; } put(0.6, s.ripe > 0.7 ? 4 : s.ripe > 0.2 ? 13 : 3, 0.6); return; }
  const soft = smooth(x / 26, y / 26), turn = s.ripe * 2 - soft * 0.7 - q * 0.3, gold = s.ripe > 0.98 || turn > 1 ? 4 : turn > 0.05 ? 13 : 3, tall = 0.5 + 3.6 * s.up ** 1.2;
  put(tall * (0.88 + 0.2 * q) + (soft - 0.5) * 0.7 * s.up, gold, 2.7 + (soft - 0.5) * 1.6 + (r - 0.5) * 1.5 + s.up * 0.3 - (u > 0.75 ? 0.7 : 0));
};
const stubble = (v, x, y, s, swath) => {
  const u = frac(v / 2 + 100), r = hash(x, y), q = hash(x >> 1, y >> 1);
  if (swath && Math.abs(v) < 2.5 + (q - 0.5) * 1.2) { put(0.7 + 1.5 * (1 - (v / 3.2) ** 2) + r * 0.5, 6, 2.2 + r * 2.4); return; }
  put(u < 0.5 && r < 0.86 ? 0.95 : 0.15, 5, u < 0.5 ? 3.3 + (r - 0.5) * 1.6 : 1.6 + q); if (wheels(v, 5)) { h = 0.1; l = 1.6 + r; }
  if (s.under > hash(x >> 1, (y >> 1) + 900) * 0.9 + 0.05) { m = 7; h = 0.6; l = 2.6 + r * 1.4; }
  if (!swath && q > 0.965) { m = 6; l = 4; h = 0.8; }                            // straws left lying
};
const ley = (x, y, s) => {
  const soft = smooth(x / 22, y / 22), q = hash(x >> 1, y >> 1), r = hash(x, y), f = hash((x >> 1) + 77, (y >> 1) + 5); put(0.3 + 2.3 * s.up * (0.7 + 0.5 * soft) + q * 0.5, 7, 2.6 + (soft - 0.5) * 2.4 + (q - 0.5) * 1.7 + (r - 0.5) * 0.6);
  if (s.old0 > q) { m = 5; l -= 0.4; } if (s.up > 0.7 && f < 0.045 * (soft + 0.4)) { m = f < 0.02 ? 11 : 10; l = 3; h += 0.3; }
};
const mown = (v, b, x, y, s) => {
  const q = hash(x >> 1, y >> 1), r = hash(x, y); if (Math.abs(v) < 2 + (q - 0.5)) { put(0.5 + 1.2 * (1 - (v / 2.6) ** 2) + r * 0.4, s.dry > 0.99 ? 6 : s.dry > 0.4 ? 9 : 7, 2 + r * 2.3); return; }
  put(0.25, 8, 2.9 + (q - 0.5) * 1.2 + (Math.abs(v) > b / 2 - 0.6 ? -0.9 : 0)); if (wheels(v, 3.4)) { h = 0; l -= 0.8; }
};
const again = (v, x, y, s) => { const q = hash(x >> 1, y >> 1), soft = smooth(x / 22, y / 22); put(0.3 + s.again * 0.7, 0, 0); const g = s.again > soft * 0.7 + q * 0.3; m = g ? 7 : 8; l = (g ? 3.5 : 2.3) + (soft - 0.5) * 1.4 + (q - 0.5) * 1.1; if (s.again < 0.3 && wheels(v, 4)) l -= 0.9; };

/** The cell c = (x, y) of a field: did (units along its way each job has come), sw (the way of driving of each job), s from season(). */
export function cellOf(c, x, y, did, sw, s) {
  if (s.corn) {
    if (did.straw > sw.straw.when[c]) stubble(sw.reap.side[c], x, y, s, false);
    else if (did.reap > sw.reap.when[c]) stubble(sw.reap.side[c], x, y, s, true);
    else if (did.sow > sw.sow.when[c]) { if (s.up > 0.01) corn(sw.sow.side[c], x, y, s); else sown(sw.sow.side[c], x, y); }
    else furrow(sw.plough.side[c], sw.plough.wide, x, y, 0.9);
  } else if (did.plough > sw.plough.when[c]) furrow(sw.plough.side[c], sw.plough.wide, x, y, s.old);
  else if (did.hay > sw.hay.when[c]) again(sw.hay.side[c], x, y, s);
  else if (did.mow > sw.mow.when[c]) mown(sw.mow.side[c], sw.mow.wide, x, y, s);
  else ley(x, y, s);
  return [h, m, l];
}
/** Rough grass, on what is left of a field that is no longer worked there. */
export function roughOf(x, y) { const q = hash(x >> 1, y >> 1), r = hash(x, y), soft = smooth(x / 9, y / 9); return [0.3 + soft * 1.6 + q * 0.6, q > 0.95 ? 11 : soft > 0.62 ? 8 : 7, 2.7 + (soft - 0.5) * 1.6 + (r - 0.5) * 1.4]; }
/** A lane worn by wheels: d units from the middle of the way. */
export function rutOf(d, x, y) {
  const a = Math.abs(d), q = hash(x >> 1, y >> 1), r = hash(x, y); if (a > 4.6 + (q - 0.5) * 2.2) return null;
  if (Math.abs(a - 3.2) < 1 + (q - 0.5) * 0.7) put(0.05, 12, 2.2 + r * 1.2); else if (a < 1.9 && q < 0.72) return null; else if (q < 0.4) return null; else put(0.1, 12, 3.1 + r);
  return [h, m, l];
}
