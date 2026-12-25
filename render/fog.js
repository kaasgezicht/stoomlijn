// Fog over a finished frame (PLAN §94). Every pixel's place in the world follows from its depth (D = X + Y + Z, see sunlight/shaders.js), so
// fog lies by height above the land around: towers, crowns and chimneys stand out of it, valleys fill first. In dithered steps like the rest
// of the art; it drifts slowly. Pure JS.
import { even } from './voxel.js';
import { lightAt, dulled } from './light.js';
import { drift } from './snow.js';
import { LEVEL_Z, TILE } from '../sim/map.js';

const CELL = 8 * TILE, LEVELS = 20, MOST = 0.86;             // land is averaged over cells of 8 tiles; the thickest fog hides so much
export const DEEP = 34;                                      // units above the land at which it ends

const SLOW = 42, PATIENCE = 3;                               // under so many frames a second for so many seconds of fog: a plain veil will do
/** Its colour at an hour of the light, under a dull sky: [r, g, b]. */
export const fogColour = (hour, dull) => dulled(lightAt(hour ?? 12), dull).map((v, i) => Math.round([222, 228, 236][i] * (0.12 + 0.88 * v)));

export class Fog {
  /** Told the frames a second and the seconds since: a device that can't keep up gets one even veil (render/skyfall.js), from then on. */
  pace(fps, dt, much) { this.slow = much > 0.1 && fps < SLOW ? (this.slow || 0) + dt : 0; if (this.slow > PATIENCE) this.flat = true; }

  constructor(map) { this.map = map; this.base = null; map.onChange(() => { this.base = null; }); this.lut = new Int32Array(LEVELS * 768); }

  /** How high the land lies on average around the corners of a coarse grid. */
  heights() {
    if (this.base) return this.base; const { map } = this, w = Math.ceil(map.w / 8) + 1, h = Math.ceil(map.h / 8) + 1, v = new Float32Array(w * h), at = (x, y) => map.corner(Math.max(0, Math.min(map.w, x)), Math.max(0, Math.min(map.h, y)));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) v[j * w + i] = (at(i * 8, j * 8) * 2 + at(i * 8 - 4, j * 8) + at(i * 8 + 4, j * 8) + at(i * 8, j * 8 - 4) + at(i * 8, j * 8 + 4)) / 6 * LEVEL_Z;
    return this.base = { v, w, h };
  }
  baseAt(X, Y) {
    const { v, w, h } = this.heights(), x = Math.max(0, Math.min(w - 1.001, X / CELL)), y = Math.max(0, Math.min(h - 1.001, Y / CELL)), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = j * w + i;
    return (v[k] * (1 - a) + v[k + 1] * a) * (1 - b) + (v[k + w] * (1 - a) + v[k + w + 1] * a) * b;
  }

  /** Lay fog (0..1) in `frame`, whose corner is at ox, oy in its own pixels of u units; colour: [r, g, b] 0..255; t: seconds. The land under it and
   *  its drifting patches are looked up every 16 pixels and go over into each other between them: only the height is a pixel's own. */
  draw(frame, much, ox, oy, u, colour, t) {
    const { W, H, FD } = frame, px = frame.I32 || (frame.I32 = new Int32Array(frame.FB.buffer)), { lut } = this, half = u < 0.4 ? 2 : u < 1 ? 1 : 0, key = colour.join();
    if (key !== this.key) { this.key = key; for (let l = 0; l < LEVELS; l++) { const f = l / (LEVELS - 1) * MOST; for (let k = 0; k < 3; k++) for (let v = 0; v < 256; v++) lut[l * 768 + k * 256 + v] = Math.round(v * (1 - f) + colour[k] * f) << k * 8; } }
    const RUN = 16, n = Math.ceil(W / RUN) + 1, warm = colour[0] < 150 ? colour[0] * 1.5 : 1e9, top = LEVELS - 1, base = new Float32Array(n), patch = new Float32Array(n), dots = new Float32Array(4), fall = 0.9 / DEEP, rise = -0.35 * DEEP;      // warm: after dark, windows and lamps are seen through it
    for (let y = 0; y < H; y++) {
      const sy = (y + 0.5 + oy) * u, row = y * W; for (let i = 0; i < 4; i++) dots[i] = even((i + ox) >> half, (y + oy) >> half) - 0.5;
      if (y % 4 === 0) for (let i = 0; i < n; i++) { const Z = base[i] = this.ground(ox, i * RUN, sy + 2 * u, u), sx = (i * RUN + ox) * u; patch[i] = much * top * (0.48 + 0.62 * drift((sy + Z + sx / 2 + t * 5) * 0.45, (sy + Z - sx / 2 - t * 2) * 0.45)); }
      for (let i = 0; i + 1 < n; i++) {
        let g = base[i] * 3 + 2 * sy, p = patch[i]; const dg = (base[i + 1] - base[i]) * 3 / RUN, dp = (patch[i + 1] - p) / RUN;
        for (let x = i * RUN, end = Math.min(W, x + RUN); x < end; x++, g += dg, p += dp) {
          const k = row + x, high = (FD[k] - g) / 3; if (!(high > -1e6)) continue; const c = px[k];
          let q = p * (high >= DEEP ? 0.1 : high <= 0 ? 1 - (high < rise ? rise : high) * 0.4 / DEEP : 1 - high * fall); if ((c & 255) > warm) q *= 0.3;
          q += half ? even((x + ox) >> half, (y + oy) >> half) - 0.5 : dots[x & 3]; if (q < 1) continue;
          const o = (q >= top ? top : q | 0) * 768; px[k] = lut[o + (c & 255)] | lut[o + 256 + (c >>> 8 & 255)] | lut[o + 512 + (c >>> 16 & 255)] | c & 0xff000000;
        }
      }
    }
  }
  /** The average height of the land that shows at a place of the picture. */
  ground(ox, x, sy, u) { const sx = (x + ox) * u; let Z = 40; for (let i = 0; i < 2; i++) Z = this.baseAt(sy + Z + sx / 2, sy + Z - sx / 2); return Z; }
}
