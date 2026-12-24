// The land at 2x and 4x in the pixels of the screen (PLAN §88). A chunk image has one pixel a unit, but each says how light the ground is there to
// a tenth of a step (the low codes of its `wat`, render/terrain.js). So between four neighbours the light is known in between: shades get
// smooth borders, two grounds meet in a slanting line instead of steps, and every ground its own fine texture (landtex.js). Water does the same with how
// bright each pixel is at this moment. What has no code (track, walls, rocks) stays as it is, enlarged.
import { RAMPS } from './terrain.js';
import { BANK_GROUND } from './track.js';
import { WATER_LEVELS, WATER_RAMP } from './water.js';
import { grassAt, greenAt, monthOf } from './season.js';
import { textureOf, OWN, OWN_COLOURS, blooms, STEP, UW, UH } from './landtex.js';
import { GROUND } from '../sim/map.js';
import { WATER } from './sunlight/lamps.js';
import { smooth } from './terrainfx.js';
import { scroll } from './greenery.js';

const BANK = BANK_GROUND + 1, HALF = STEP / 2, SHADED = 0xfe, WET = 31, PALE = 16;                // a field's pixel in shadow (terrain.js IN_SHADE); the number of water; colours a ramp may have
const table = new Uint32Array(4096), of = new Uint8Array(4096), pal = new Uint32Array(32 * PALE), top = new Uint8Array(32); let mul = 0x9e3779b1;
let ready = NaN, flowers = [];                                                                                      // which flowers are out
/** Every colour of the land -> its ground's number, in a table without collisions; and the colours each ground has at this step of the year. */
function prepare(season) {
  ready = season; flowers = OWN_COLOURS.map((_, k) => season === undefined || blooms(k, monthOf(season))); const now = { [GROUND.grass]: grassAt(season), [BANK_GROUND]: greenAt(RAMPS[BANK_GROUND], season) };
  const all = [], half = (a, b) => (((a & 0xfefefe) >>> 1) + ((b & 0xfefefe) >>> 1)) & 0xffffff;
  for (const [g, r] of Object.entries(RAMPS)) for (const [n, a] of [[+g + 1, 0xff], [+g + 17, SHADED]]) {
    if (n >= WET) continue; const mark = c => (c & 0xffffff | a << 24) >>> 0; top[n] = 2 * r.length - 1; const q = now[g] || r; if (q !== r) q.forEach(c => all.push([mark(c), n])); r.forEach(c => all.push([mark(c), n]));
    q.forEach((c, i, r) => { pal[n * PALE + 2 * i] = mark(i ? half(c, half(c, r[i - 1])) : c); pal[n * PALE + 2 * i + 1] = mark(i + 1 < r.length ? half(c, half(c, r[i + 1])) : c); });      // twice as many steps, half as high
  }
  WATER_RAMP.forEach((c, i) => { pal[WET * PALE + i] = c; }); top[WET] = WATER_RAMP.length - 1;
  for (; ; mul = (mul + 0x61c88647 * 2) | 1) { table.fill(0); if (all.every(([c, n]) => { const h = Math.imul(c, mul) >>> 20; if (table[h] && table[h] !== c) return false; table[h] = c; of[h] = n; return true; })) return; }
}

/** What each pixel of a frame of chunk images is: ground (0: something else) and lightness. */
function read(f, t, R, V) {
  const n = f.W * f.H, { FB, code } = f, lev = WATER_LEVELS[t];
  let c0 = 0, r0 = 0;
  for (let k = 0; k < n; k++) {
    const w = code[k]; if (w > 63) { R[k] = WET; V[k] = lev[w]; continue; } if (!w) { R[k] = V[k] = 0; continue; }
    const c = FB[k]; if (c !== c0) { const h = Math.imul(c, mul) >>> 20; c0 = c; r0 = table[h] === c ? of[h] : 0; } R[k] = r0; V[k] = w - 1;
  }
}

const WEIGHTS = new Map();
/** For each pixel of an m x m square between four middles: how much each counts, in 64ths. */
const weightsOf = m => { let w = WEIGHTS.get(m); if (!w) { w = new Uint8Array(m * m * 4); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = (2 * i + 1) * 4 / m, b = (2 * j + 1) * 4 / m; w.set([(8 - a) * (8 - b), a * (8 - b), (8 - a) * b, a * b], (j * m + i) * 4); } WEIGHTS.set(m, w); } return w; };

/** Move a W x H buffer dx, dy to the left and up; what comes in is `v`. */
function shift(a, W, H, dx, dy, v) { if (dx || dy) scroll(a, W, H, dx, dy, v); }

/** One view's fine land. What was drawn for the last picture is moved along; only squares whose four middles changed are drawn again: water that moves, land that came into sight. */
export class FineLand {
  constructor() { this.L = null; this.drawn = 0; }

  /** Lay frame f (one pixel a unit, its corner at world pixel ox, oy, with `code`) into `out`, m times as large; out.enlarge(f, m) came first. t: which picture of the water; marked: for the improved lighting. */
  draw(out, f, m, ox, oy, t, marked = false, season = undefined) {
    if (ready !== season) prepare(season);
    const { W: w, H: h } = f, { W, H } = out; let L = this.L;
    if (!L || L.W !== W || L.H !== H || L.m !== m || L.marked !== marked || L.season !== season) L = this.L = { W, H, m, marked, season, ox, oy, FB: new Uint32Array(W * H), R: new Uint8Array(w * h), V: new Uint8Array(w * h), r: new Uint8Array(w * h).fill(255), v: new Uint8Array(w * h) };
    const dx = ox - L.ox, dy = oy - L.oy;
    if (Math.abs(dx) >= w || Math.abs(dy) >= h) L.r.fill(255); else { shift(L.r, w, h, dx, dy, 255); shift(L.v, w, h, dx, dy, 0); shift(L.FB, W, H, dx * m, dy * m, 0); }
    L.ox = ox; L.oy = oy; read(f, t, L.R, L.V); this.squares(L, w, h, dx || dy);
    if (marked) this.slopes(out, f, m, L.R);
    [L.R, L.r] = [L.r, L.R]; [L.V, L.v] = [L.v, L.V];
    const A = L.FB, B = out.FB; for (let k = 0, n = A.length; k < n; k++) { const c = A[k]; if (c) B[k] = c; }
  }

  /** The improved lighting finds which way a bank faces from its depth: between four of its pixels that runs on evenly, not in steps. */
  slopes(out, f, m, R) {
    const { W: w, H: h, FD: D } = f, ws = weightsOf(m), half = m / 2;
    for (let y = 0; y < h - 1; y++) for (let k = y * w, e = k + w - 1, x = 0; k < e; k++, x++) {
      if (R[k] !== BANK || R[k + 1] !== BANK || R[k + w] !== BANK || R[k + w + 1] !== BANK) continue; const a = D[k], b = D[k + 1], c = D[k + w], d = D[k + w + 1]; if (Math.abs(a - d) + Math.abs(b - c) > 12) continue;
      for (let j = 0, q = 0; j < m; j++) for (let i = 0, o = (y * m + half + j) * out.W + x * m + half; i < m; i++, q += 4, o++) out.FD[o] = (a * ws[q] + b * ws[q + 1] + c * ws[q + 2] + d * ws[q + 3]) / 64;
    }
  }

  squares(L, w, h, moved) {
    const { W, H, m, FB, R, V, r, v: was, ox, oy } = L, ws = weightsOf(m), half = m / 2, TW = UW * m, TH = UH * m, texs = Array.from({ length: 32 }, (_, n) => (n && n < WET ? textureOf((n - 1) & 15, m).a : null)), WA = L.marked ? WATER << 24 : 0xff000000;
    const mod = (a, b) => ((a % b) + b) % b, x0 = mod(ox * m, TW), y0 = mod(oy * m, TH), votes = new Int32Array(32); this.drawn = 0;
    const colour = (n, v, X, Y) => {
      if (n === WET) { const i = (v / STEP) | 0; return ((pal[WET * PALE + (i > 9 ? 9 : i)] & 0xffffff) | WA) >>> 0; }
      const e = texs[n][((y0 + Y) % TH) * TW + (x0 + X) % TW];
      if (e >= OWN) { if (flowers[e - OWN] && v > 1900 && smooth((ox + X / m) / 46 + 7, (oy + Y / m) / 23) > 0.56) return OWN_COLOURS[e - OWN]; } else v += e;
      const i = v < 0 ? 0 : (v / HALF) | 0; return pal[n * PALE + (i > top[n] ? top[n] : i)];
    };
    for (let y = -1; y < h; y++) {
      const ya = Math.max(0, y) * w, yb = Math.min(h - 1, y + 1) * w, Y0 = y * m + half, j0 = Y0 < 0 ? -Y0 : 0, j1 = Math.min(m, H - Y0);
      for (let x = -1; x < w; x++) {
        const xa = x < 0 ? 0 : x, xb = x + 1 < w ? x + 1 : w - 1, a = ya + xa, b = ya + xb, c = yb + xa, d = yb + xb, ra = R[a], rb = R[b], rc = R[c], rd = R[d];
        const va = V[a], vb = V[b], vc = V[c], vd = V[d]; if (ra === r[a] && rb === r[b] && rc === r[c] && rd === r[d] && va === was[a] && vb === was[b] && vc === was[c] && vd === was[d] && !(moved && (x < 0 || y < 0 || x > w - 2 || y > h - 2))) continue;
        this.drawn++;
        const X0 = x * m + half, i0 = X0 < 0 ? -X0 : 0, i1 = Math.min(m, W - X0);
        if (!(ra | rb | rc | rd)) { for (let j = j0; j < j1; j++) FB.fill(0, (Y0 + j) * W + X0 + i0, (Y0 + j) * W + X0 + i1); continue; }
        if (ra === rb && ra === rc && ra === rd) {
          const tex = texs[ra], base = ra * PALE, last = top[ra];
          for (let j = j0; j < j1; j++) {
            const row = (Y0 + j) * W + X0, tr = ((y0 + Y0 + j) % TH) * TW;
            for (let i = i0, q = (j * m + i0) * 4; i < i1; i++, q += 4) {
              const v = va * ws[q] + vb * ws[q + 1] + vc * ws[q + 2] + vd * ws[q + 3];
              if (!tex) { const n = (v / STEP) | 0; FB[row + i] = ((pal[base + (n > 9 ? 9 : n)] & 0xffffff) | WA) >>> 0; continue; }
              const e = tex[tr + (x0 + X0 + i) % TW]; if (e >= OWN) { FB[row + i] = colour(ra, v, X0 + i, Y0 + j); continue; }
              const z = v + e, n = z < 0 ? 0 : (z / HALF) | 0; FB[row + i] = pal[base + (n > last ? last : n)];
            }
          }
          continue;
        }
        // grounds meet here: the one that weighs most; next to something else the pixel nearest to it keeps its own
        for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
          const q = (j * m + i) * 4, near = j < half ? (i < half ? ra : rb) : (i < half ? rc : rd); if (!near) { FB[(Y0 + j) * W + X0 + i] = 0; continue; }
          votes[ra] = votes[rb] = votes[rc] = votes[rd] = 0; votes[ra] += ws[q]; votes[rb] += ws[q + 1]; votes[rc] += ws[q + 2]; votes[rd] += ws[q + 3]; votes[0] = 0;
          let n = near; if (votes[ra] > votes[n]) n = ra; if (votes[rb] > votes[n]) n = rb; if (votes[rc] > votes[n]) n = rc; if (votes[rd] > votes[n]) n = rd;
          const v = ((ra === n ? va * ws[q] : 0) + (rb === n ? vb * ws[q + 1] : 0) + (rc === n ? vc * ws[q + 2] : 0) + (rd === n ? vd * ws[q + 3] : 0)) * 64 / votes[n];
          FB[(Y0 + j) * W + X0 + i] = colour(n, v, X0 + i, Y0 + j);
        }
      }
    }
  }
}
