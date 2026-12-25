// Light through the day (PLAN §58): a finished frame is graded with the colour of the hour, through tables. After dark,
// windows, lamps, signal lamps and fires shine: they are found by their exact colours (no other thing has them), so
// everything that shows such a pixel, a passing train too, is lit and throws a pool of warm light around it, in dithered
// steps. At full daylight nothing happens and it costs nothing. Pure JS: tested in Node.
import { C, mul, even } from './voxel.js';
import { PALETTE } from '../models/palette.js';

// hour, then how much red, green and blue is left
const KEYS = [[0, 0.33, 0.39, 0.66], [4.3, 0.33, 0.39, 0.66], [5.6, 0.62, 0.56, 0.74], [6.6, 0.95, 0.8, 0.74], [8, 1, 1, 1],
  [16.6, 1, 1, 1], [18.2, 1, 0.88, 0.7], [19.3, 0.93, 0.68, 0.6], [20.4, 0.56, 0.5, 0.74], [21.6, 0.33, 0.39, 0.66], [24, 0.33, 0.39, 0.66]];
/** The same under clouds: how dull it is, 0..1; less to see of it by night. */
export function dulled([r, g, b], dull) { const k = dull * Math.min(1, Math.max(0.35, (g - 0.3) / 0.6)); return [r * (1 - 0.36 * k), g * (1 - 0.29 * k), b * (1 - 0.18 * k)]; }
const GREY = [20, 25, 34];                                       // and the haze that takes the strength out of colours
export const DULLS = 12;                                         // steps of it
export const STEPS = 30;                                         // steps an hour: a new table each time

/** The light at an hour of the day (0..24): [r, g, b] left of every colour. */
export function lightAt(h) {
  h = ((h % 24) + 24) % 24;
  let i = 0; while (h >= KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t);
}

// ---- what shines ----
const KEEP = 1, NIGHT = 2, EVENING = 3, LATE = 4, LAMP = 5, FIRE = 6, RED = 7, GREEN = 8;
/** Is this kind of light on at this hour? Houses go dark one by one, and some wake early. */
export function shines(kind, h) {
  if (kind === KEEP || kind === RED || kind === GREEN || kind === FIRE) return true;
  if (kind === EVENING) return h > 18.6 && h < 22.3;
  if (kind === LATE) return h > 19.3 || h < 0.6 || (h > 5.2 && h < 7.1);
  return h > 18.2 || h < 7.2;
}
const WEIGHT = { [NIGHT]: 1, [EVENING]: 1, [LATE]: 1, [LAMP]: 3, [FIRE]: 3 };      // how much light it throws
/** Building windows: the last bit of a glass colour says which windows are lit when (nobody can see it by day). */
export const DARK_WINDOW = 0x10000, EVENING_WINDOW = 0x1, LATE_WINDOW = 0x100;
export const inShade = c => mul(c, 0.6, 0.64, 0.78);      // a building or tree in the shadow of the land
const ramp = n => PALETTE.MAT[PALETTE.MI[n]].r;
/** The same for a colour that may carry the mark of a window's hours, which it keeps. */
export const shaded = c => { for (const t of [EVENING_WINDOW, LATE_WINDOW, DARK_WINDOW]) if (GLASS.has((c ^ t) >>> 0)) return (inShade((c ^ t) >>> 0) ^ t) >>> 0; return inShade(c); };
export const GLASS = new Set([...ramp('glass'), ...ramp('glass').map(inShade)]);
const LIT = ['#d98b35', '#eaa045', '#f6b958', '#ffd27a', '#fff0b8'].map(C), LAMPLIT = ['#ffc868', '#ffd888', '#ffe6a6', '#fff2c8', '#ffffff'].map(C), DIAL = C('#ffe9b0');

/** Every colour that shines: [colour, kind, the colour it has when lit]. xray: outlines that stay as they are. */
export function shining(keep = []) {
  const out = keep.map(c => [c, KEEP, c]);
  const add = (name, kind, lit) => ramp(name).forEach((c, i) => out.push([c, kind, lit ? lit[i] : c]));
  ramp('glass').forEach((c, i) => { for (const g of [c, inShade(c)]) out.push([g, NIGHT, LIT[i]], [(g ^ EVENING_WINDOW) >>> 0, EVENING, LIT[i]], [(g ^ LATE_WINDOW) >>> 0, LATE, LIT[i]]); });
  ramp('dialV').forEach(c => out.push([c, NIGHT, DIAL]));      // evenly lit from behind
  add('lamp', LAMP, LAMPLIT); add('fire', FIRE); add('siglit', RED); add('siggreen', GREEN);
  return out.filter(([c], i) => out.findIndex(o => o[0] === c) === i);
}

const LEVELS = 12, WARM = [0.98, 0.8, 0.5];
const HALO = [[1, 0, 0.3], [-1, 0, 0.3], [0, 1, 0.3], [0, -1, 0.3], [1, 1, 0.14], [-1, 1, 0.14], [1, -1, 0.14], [-1, -1, 0.14], [2, 0, 0.12], [-2, 0, 0.12], [0, 2, 0.12], [0, -2, 0.12]];
const mix = (a, b, f) => { let c = 255 << 24; for (const s of [0, 8, 16]) c |= ((((a >>> s) & 255) * (1 - f) + ((b >>> s) & 255) * f) | 0) << s; return c; };

export class Light {
  constructor(keep = []) {
    // a hash table without collisions, so one look per pixel is enough
    const all = shining(keep);
    for (let m = 0x9e3779b1; ; m = (m + 0x61c88647 * 2) | 1) {
      this.mul = m | 0; this.keys = new Int32Array(4096); this.of = new Uint8Array(4096);
      if (all.every(([c], i) => { const k = Math.imul(c, this.mul) >>> 20; if (this.keys[k]) return false; this.keys[k] = c | 0; this.of[k] = i; return true; })) break;
    }
    this.kind = Uint8Array.from(all, a => a[1]); this.lit = Int32Array.from(all, a => a[2] | 0);
    this.step = -1; this.dull = this.was = 0; this.lut = new Int32Array(LEVELS * 768); this.at = new Int32Array(4096); this.grid = new Float32Array(0);
    this.seen = new Int32Array(4096); this.out = new Int32Array(4096);
  }

  /** The step of the light at an hour, or -1 by full daylight (nothing to do). */
  static stepOf(h) { return h === null || (h >= 8 && h <= 16.6) ? -1 : Math.floor(h * STEPS); }
  /** The step now, told how dull the sky is (0..1): under clouds there is work to do by day too. */
  under(h, dull) { this.dull = Math.round(dull * DULLS); const s = Light.stepOf(h); return s < 0 && this.dull ? Math.floor((h ?? 12) * STEPS) : s; }

  tables(step) {
    if (step === this.step && this.dull === this.was) return;
    this.step = step; this.was = this.dull; this.hour = step / STEPS;
    const d = this.dull / DULLS, day = lightAt(this.hour), amb = dulled(day, d);
    for (let l = 0; l < LEVELS; l++) for (let k = 0; k < 3; k++) {                    // level 0: the light of the hour; the others: how much brighter than that
      const f = l ? 1 + Math.max(0, WARM[k] / amb[k] - 1) * l / (LEVELS - 1) : amb[k], o = l * 768 + k * 256;
      for (let v = 0; v < 256; v++) this.lut[o + v] = Math.min(255, Math.round(l ? v * f : v * f * (1 - d * 0.1) + GREY[k] * d * day[k])) << (k * 8);
    }
    this.on = Uint8Array.from(this.kind, k => (shines(k, this.hour) ? 1 : 0));
    this.seen.fill(0);
  }

  /** Does this colour shine at step `step`? What does is seen through glass as it is (frame.js tint). */
  shiner(step) { this.tables(step); const { keys, of, on, mul } = this; return c => { const h = Math.imul(c, mul) >>> 20; return keys[h] === (c | 0) && on[of[h]] === 1; }; }

  /** Grade frame (its corner at ox, oy in level pixels) for a step of stepOf. level -1: double density, -2: four pixels a unit. */
  grade(frame, step, ox, oy, level) {
    if (step < 0) return;
    this.tables(step);
    const { W, H } = frame, px = frame.I32 || (frame.I32 = new Int32Array(frame.FB.buffer)), { lut, keys, of, on, kind, lit, seen, out } = this, M = this.mul, n = W * H;
    const S = level > 0 ? 4 : 8 << -level, half = Math.max(0, -level), sx = ((ox % S) + S) % S, sy = ((oy % S) + S) % S, gw = Math.ceil((W + sx) / S) + 3, gh = Math.ceil((H + sy) / S) + 3;
    if (this.grid.length < gw * gh) { this.grid = new Float32Array(gw * gh); this.tmp = new Float32Array(gw * gh); }
    const g = this.grid.fill(0), each = level > 0 ? 4 : 4 ** level;
    let at = this.at, found = 0, glow = false;
    // 1. every pixel in the light of the hour (a frame has few colours: the last answers are remembered), and what shines
    // is noted, its light added up in cells that stand still in the world
    for (let k = 0; k < n; k++) {
      const c = px[k], h = Math.imul(c, M) >>> 20;
      if (seen[h] === c) { px[k] = out[h]; continue; }
      if (keys[h] !== c || !on[of[h]]) {
        const v = px[k] = lut[c & 255] | lut[256 + ((c >>> 8) & 255)] | lut[512 + ((c >>> 16) & 255)] | (c & 0xff000000);
        if (c) { seen[h] = c; out[h] = v; }
        continue;
      }
      if (found + 2 > at.length) { const b = new Int32Array(at.length * 2); b.set(at); at = this.at = b; }
      at[found++] = k; at[found++] = of[h];
      const w = WEIGHT[kind[of[h]]];
      if (w) { g[((((k / W | 0) + sy) / S | 0) + 1) * gw + (((k % W) + sx) / S | 0) + 1] += w * each; glow = true; }
    }
    // 2. brighter and warmer around the lights
    if (glow) this.spread(gw, gh);
    if (glow) for (let y = 0; y < H; y++) {
      const v = (y + sy) / S + 0.5, j = v | 0, fv = v - j, r = j * gw, row = y * W;
      for (let i = (sx + S / 2) / S | 0, x = 0; x < W; i++) {
        const end = Math.min(W, (i + 1) * S - sx - S / 2), a = g[r + i] * (1 - fv) + g[r + i + gw] * fv, b = g[r + i + 1] * (1 - fv) + g[r + i + gw + 1] * fv;
        if (a + b > 0.02) for (; x < end; x++) {
          const u = (x + sx + S / 2) / S - i, q = (a + (b - a) * u) * (LEVELS - 1) + even((x + sx) >> half, (y + sy) >> half) - 0.5;
          if (q < 1) continue;
          const o = (q | 0) * 768, c = px[row + x];
          px[row + x] = lut[o + (c & 255)] | lut[o + 256 + ((c >>> 8) & 255)] | lut[o + 512 + ((c >>> 16) & 255)] | (c & 0xff000000);
        }
        x = end;
      }
    }
    // 3. what shines has its own colour; a signal lamp a small halo
    for (let q = 0; q < found; q += 2) {
      const k = at[q], e = at[q + 1], t = kind[e], x = k % W;
      if ((t === RED || t === GREEN) && level <= 0) for (const [dx, dy, f] of HALO) { const p = k + dx + dy * W; if (x + dx >= 0 && x + dx < W && p >= 0 && p < n) px[p] = mix(px[p], lit[e], f); }
    }
    for (let q = 0; q < found; q += 2) px[at[q]] = lit[at[q + 1]];
  }

  /** Blur the light over its neighbours and bend it into 0..1. */
  spread(gw, gh) {
    let a = this.grid, b = this.tmp;
    for (let pass = 0; pass < 2; pass++) for (const d of [1, gw]) {
      b.fill(0);
      for (let k = d; k < gw * gh - d; k++) b[k] = (a[k - d] + 2 * a[k] + a[k + d]) * 0.25;
      [a, b] = [b, a];
    }
    for (let k = 0; k < gw * gh; k++) if (a[k]) a[k] = 1 - Math.exp(-a[k] * 0.42);
  }
}
