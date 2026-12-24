// The fine texture of each ground for the closer zooms (PLAN §88): a tile of 128 x 64 world units, drawn once at 2 or 4 pixels a unit, that
// says how much lighter or darker than its surroundings every pixel is (in 1/64 of a tenth of a step of the ramp) or gives it a colour of its own (flowers).
// Marks lie in clumps with plain ground between them, never as noise. Places wrap round, so tiles join. Pure JS.
import { hash, C } from './voxel.js';
import { GROUND } from '../sim/map.js';
import { BANK_GROUND } from './track.js';
import { LITTER } from './season.js';
import { ICE_GROUND } from './snow.js';

export const UW = 128, UH = 64, STEP = 640;            // units of a tile; a whole step of a ramp
export const OWN = 20000;                              // from here on: colour number of OWN_COLOURS
export const OWN_COLOURS = ['#f4f1e0', '#f2c53a', '#e9a9c4', '#c95a4a', '#8f78c8', '#2f5a2e'].map(C);      // daisies, buttercups, clover, poppies, bluebells, their leaves
const BLOOM = [[1, 6.5], [1.4, 5], [2.8, 7], [3, 6], [0.8, 2.6], [0.6, 7.2]];                  // from which month to which (0: March)
/** Does flower colour k show in this month? */
export const blooms = (k, month) => month >= BLOOM[k][0] && month < BLOOM[k][1];

const sheet = S => { const w = UW * S, h = UH * S, a = new Int16Array(w * h); return { S, w, h, a, add(x, y, v) { const k = ((y % h) + h) % h * w + ((x % w) + w) % w; if (a[k] < OWN) a[k] += v; }, set(x, y, v) { a[((y % h) + h) % h * w + ((x % w) + w) % w] = v; } }; };
/** n places over the tile, in loose groups: f(x, y, i, r) in pixels, r(j) its own numbers 0..1. */
function strew(s, n, seed, group, f) {
  for (let i = 0; i < n; i++) { const g = Math.floor(i / group), r = j => hash(i * 7 + seed, j * 13 + 5), R = j => hash(g * 11 + seed + 3, j), spread = group > 1 ? 9 : 0;
    f(Math.floor((R(1) * UW + (r(1) - 0.5) * spread * 2) * s.S), Math.floor((R(2) * UH + (r(2) - 0.5) * spread) * s.S), i, r); }
}

function grass(s) {
  const { S } = s;
  if (S === 4) {
    strew(s, 620, 3, 5, (x, y, i, r) => {               // tufts: blades fanning out of a dark foot
      const n = 3 + Math.floor(r(3) * 3);
      for (let b = 0; b < n; b++) { const lean = b - (n - 1) / 2, h = 3 + Math.floor(r(4 + b) * 3) - Math.abs(lean | 0), bx = x + b * 2;
        for (let q = 0; q < h; q++) s.add(bx + Math.round(lean * q * 0.28), y - q, q === 0 ? -620 : q === h - 1 ? 760 : q > h / 2 ? 430 : -120); }
      for (let q = -1; q < n * 2; q++) s.add(x + q, y + 1, -430);
    });
    strew(s, 420, 17, 6, (x, y, i, r) => { const l = 2 + Math.floor(r(3) * 2); for (let q = 0; q < l; q++) s.add(x + (r(4) < 0.5 ? q >> 1 : 0), y - q, r(5) < 0.55 ? -560 : 520); });      // single blades
    strew(s, 150, 29, 7, (x, y, i, r) => {              // flowers on their stalks, a kind to a group
      const kind = Math.floor(hash(Math.floor(i / 7), 77) * 5), y0 = y - 2; s.set(x, y0, OWN + kind); s.set(x + 1, y0, OWN + kind); if (r(4) < 0.6) { s.set(x, y0 - 1, OWN + kind); s.set(x + 1, y0 - 1, OWN + kind); } s.set(x, y0 + 1, OWN + 5); s.set(x, y0 + 2, OWN + 5);
    });
  } else {
    strew(s, 520, 3, 5, (x, y, i, r) => { const n = 2 + Math.floor(r(3) * 2); for (let b = 0; b < n; b++) { s.add(x + b * 2, y, -520); s.add(x + b * 2, y - 1, 420); if (r(5 + b) < 0.4) s.add(x + b * 2, y - 2, 560); } });
    strew(s, 150, 29, 7, (x, y, i) => { const kind = Math.floor(hash(Math.floor(i / 7), 77) * 5); s.set(x, y - 1, OWN + kind); s.set(x, y, OWN + 5); });
  }
}
/** Stones lying about: a light top left, a dark foot. */
function pebbles(s, n, seed, size, group = 3, up = 700, down = -900) {
  strew(s, n, seed, group, (x, y, i, r) => {
    const a = Math.max(1, Math.round((size[0] + r(3) * (size[1] - size[0])) * s.S / 2)), b = Math.max(1, Math.round(a * 0.62));
    for (let v = -b; v <= b; v++) for (let u = -a; u <= a; u++) { const e = (u / (a + 0.3)) ** 2 + (v / (b + 0.3)) ** 2; if (e <= 1) s.add(x + u, y + v, v + u * 0.4 > b * 0.45 ? down * 0.45 : up * (v - u * 0.3 < -b * 0.2 ? 1 : 0.45)); else if (e < 1.9 && v > 0) s.add(x + u, y + v, down); }
  });
}
/** Short strokes: ripples, cracks, ruts. dx, dy: their way. */
function strokes(s, n, seed, len, v, [dx, dy], wobble, under = 0, group = 4) {
  strew(s, n, seed, group, (x, y, i, r) => { const l = Math.round((len[0] + r(3) * (len[1] - len[0])) * s.S), way = r(6) < 0.5 ? 1 : wobble.both ? -1 : 1; let oy = 0;
    for (let q = 0; q < l; q++) { if (hash(i * 3 + seed, q >> 2) < wobble.p) oy += hash(i, q >> 2) < 0.5 && q % 4 === 0 ? 1 : 0; const X = x + Math.round(q * dx) * way, Y = y + Math.round(q * dy) + oy; s.add(X, Y, v); if (under) s.add(X, Y + 1, under); } });
}
/** Broken into slabs of about du x dv units: each a little lighter or darker, a crack along most of their edges. */
function slabs(s, du, dv, seed, tone, crack) {
  const { S, w, h } = s, nu = Math.round(UW / du), nv = Math.round(UH / dv), cw = w / nu, ch = h / nv, mod = (a, n) => ((a % n) + n) % n;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = Math.floor(x / cw), j = Math.floor(y / ch); let a = 1e9, b = 1e9, id = 0, ib = 0;
    for (let q = j - 1; q <= j + 1; q++) for (let p = i - 1; p <= i + 1; p++) { const I = mod(p, nu), J = mod(q, nv), n = J * nu + I, X = (p + 0.15 + hash(n, seed) * 0.7) * cw - x, Y = (q + 0.15 + hash(seed, n + 7) * 0.7) * ch - y, D = (X / cw) ** 2 + (Y / ch) ** 2; if (D < a) { b = a; ib = id; a = D; id = n; } else if (D < b) { b = D; ib = n; } }
    const gap = Math.sqrt(b) - Math.sqrt(a), open = hash(Math.min(id, ib), Math.max(id, ib)) < 0.62;
    s.add(x, y, open && gap < 0.09 * 2 / Math.sqrt(S) ? crack : open && gap < 0.2 ? tone * 0.5 : (hash(id, seed + 1) - 0.5) * tone);
  }
}
/** Soft unevenness, a few units across, so that the border between two shades is ragged instead of drawn with a compass. */
function rough(s, amount, su, sv, seed) {
  const { S, w, h } = s, nu = Math.round(UW / su), nv = Math.round(UH / sv), L = (i, j) => hash(((i % nu) + nu) % nu + seed, ((j % nv) + nv) % nv);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w * nu, v = y / h * nv, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; s.add(x, y, ((L(i, j) * (1 - a) + L(i + 1, j) * a) * (1 - b) + (L(i, j + 1) * (1 - a) + L(i + 1, j + 1) * a) * b - 0.5) * amount); }
}
const PAINT = {
  [LITTER](s) { rough(s, 760, 1.6, 1, 33); strew(s, 1500, 13, 6, (x, y, i, r) => { const v = r(3) < 0.4 ? 900 : r(3) < 0.7 ? 420 : -700, n = s.S === 4 ? 2 : 1; for (let a = 0; a <= n; a++) for (let b = 0; b < n; b++) s.add(x + a - (b & 1), y + b, v); if (v > 0) s.add(x, y + n, -500); }); },
  [BANK_GROUND](s) { rough(s, 620, 3.4, 1.6, 23); rough(s, 380, 1.1, 0.7, 61); grass(s); pebbles(s, 60, 19, [0.5, 1.2], 6, 420, -620); },
  [GROUND.grass](s) { rough(s, 420, 3.2, 1.4, 3); rough(s, 300, 1.2, 0.8, 51); grass(s); },
  [GROUND.sand](s) { rough(s, 300, 4, 1.6, 5); strokes(s, 110, 5, [3, 9], 420, [1, 0.12], { p: 0.4 }, -420); pebbles(s, 70, 9, [0.5, 1.1], 5, 500, -900); },
  [GROUND.rock](s) { slabs(s, 7, 3.4, 11, 520, -760); strokes(s, 60, 5, [1, 3], -700, [0.9, 0.42], { p: 0.5, both: true }, 420, 3); pebbles(s, 110, 9, [0.8, 2], 5, 520, -760); },
  [GROUND.snow](s) { rough(s, 260, 5, 2, 6); strokes(s, 60, 5, [4, 10], -330, [1, 0.1], { p: 0.4 }, 260); },
  [ICE_GROUND](s) { rough(s, 420, 9, 3, 14); rough(s, 160, 1.6, 0.8, 15); slabs(s, 26, 13, 31, 260, 480); strokes(s, 40, 5, [3, 9], 420, [1, 0.35], { p: 0.3, both: true }, -200, 3); },
  [GROUND.earth](s) { rough(s, 700, 2, 1.2, 7); pebbles(s, 240, 9, [0.5, 1.3], 4, 480, -620); strokes(s, 60, 5, [2, 5], -520, [1, 0.3], { p: 0.5, both: true }); },
  [GROUND.lane](s) { rough(s, 620, 3, 1.4, 8); pebbles(s, 190, 9, [0.5, 1.2], 4, 560, -620); strokes(s, 80, 5, [3, 8], -430, [1, 0.5], { p: 0.1, both: true }, 260); },
  [GROUND.yard](s) { rough(s, 700, 5, 2.2, 9); rough(s, 420, 1.1, 0.8, 15); pebbles(s, 260, 9, [0.4, 1], 5, 470, -560); pebbles(s, 60, 41, [0.6, 1.2], 6, -500, -1100); strokes(s, 26, 5, [8, 18], -360, [1, 0.5], { p: 0.05, both: true }, 260, 2); },
  [GROUND.street](s) {                                   // setts: rows 8/3 units wide along x, each row a third further on, so that levels of 8 units join
    const { S, w, h } = s;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = (x + 0.5) / S / 2 + (y + 0.5) / S, Y = (y + 0.5) / S - (x + 0.5) / S / 2, v = Y / (8 / 3), row = Math.floor(v), fy = (v - row) * 8 / 3, u = X + (((row % 3) + 3) % 3) * 4 / 3, col = Math.floor(u / 4), fx = u - col * 4, gap = S === 4 ? 0.36 : 0.6;
      const c = ((col % 16) + 16) % 16, q = ((row % 24) + 24) % 24; s.add(x, y, fx < gap || fy < gap ? -900 : (fx < gap + 0.45 || fy > 8 / 3 - 0.4 ? 420 : 0) + (hash(c, q) - 0.5) * 760);
    }
  },
};
const made = new Map();
/** The texture of a ground at S pixels a unit: { w, h, a }. */
export function textureOf(g, S) { const key = g * 8 + S; let s = made.get(key); if (!s) { s = sheet(S); PAINT[g]?.(s); made.set(key, s); } return s; }
