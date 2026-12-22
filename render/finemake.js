// Makes one sprite of a detailed model (models/detailed.js) for the closest zoom: the body at one of HEADINGS headings, the
// shadow it throws on level ground, and how its body shades its running gear. Runs in workers/sprite.worker.js and in tests.
import { solid, draw, shadowOf } from './detail.js';
import { LG } from './voxel.js';
import { PALETTE } from '../models/palette.js';
import { DETAILED } from '../models/detailed.js';

export const S = 4;                          // pixels a world unit
export const HEADINGS = 128;                 // so the ends of an engine move 2 pixels at most from one to the next
const KEEP = 3;                              // filled grids kept (about 20 MB each)
const CELL = 2;                              // cells a unit in the table of shade on the gear
const grids = new Map();

export const thOf = k => k * 2 * Math.PI / HEADINGS;
export const headingOf = th => ((Math.round(th / (2 * Math.PI) * HEADINGS) % HEADINGS) + HEADINGS) % HEADINGS;

function gridOf(name, S) {
  const key = `${name} ${S}`; let g = grids.get(key); grids.delete(key);
  if (!g) { g = solid(DETAILED[name].body(S), PALETTE, S); if (grids.size >= KEEP) grids.delete(grids.keys().next().value); }
  grids.set(key, g); return g;
}

/** Cut away what is empty all round. */
function crop({ w, h, ox, oy, col, dep }) {
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dep[y * w + x] > -Infinity) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; y1 = y + 1; }
  const W = Math.max(1, x1 - x0), H = Math.max(1, y1 - y0), c = new Uint32Array(W * H), d = new Float32Array(W * H).fill(-Infinity);
  for (let y = 0; y < H && y0 + y < h; y++) { const a = (y0 + y) * w + x0; c.set(col.subarray(a, a + W), y * W); d.set(dep.subarray(a, a + W), y * W); }
  return { w: W, h: H, ox: ox + x0, oy: oy + y0, col: c, dep: d };
}

/** For each side of the engine, where on it (x, z) the body keeps the sun away: { x0, nx, nz, on: Uint8Array } with side 1 (+y) after side 0. */
function shadeOf(m, th) {
  const { g, nx, ny, nz, o, st } = m, c = Math.cos(th), s = Math.sin(th), dx = LG[0] * c + LG[1] * s, dy = -LG[0] * s + LG[1] * c, dz = LG[2];
  const gx = Math.ceil(nx * st * CELL), gz = Math.ceil(9.5 * CELL), on = new Uint8Array(2 * gx * gz);
  for (const side of [0, 1]) for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) {
    let x = (i + 0.5) / CELL / st, y = ((side ? 5.1 : -5.1) - o[1]) / st, z = ((j + 0.5) / CELL - o[2]) / st;
    for (let n = 0; n < 160; n++) { x += dx; y += dy; z += dz; if (x < 0 || y < 0 || x >= nx || y >= ny || z >= nz) break; if (z >= 0 && n > 2 && g[((z | 0) * ny + (y | 0)) * nx + (x | 0)]) { on[(side * gz + j) * gx + i] = 1; break; } }
  }
  return { x0: o[0], nx: gx, nz: gz, on };
}
/** Read that table softly: 0..1. */
export const darkOf = t => (side, x, z) => {
  const u = (x - t.x0) * CELL - 0.5, v = z * CELL - 0.5, i = Math.floor(u), j = Math.floor(v), at = (a, b) => (a < 0 || a >= t.nx || b >= t.nz ? 0 : t.on[(side * t.nz + Math.max(0, b)) * t.nx + a]), f = u - i, g = v - j;
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
};

/** The body of a model at heading k of n, s pixels a unit (the bake makes those for 2x with it: tools/bake-atlas.js). */
export function makeSprite(name, k, s = S, n = HEADINGS) {
  const g = gridOf(name, s), th = k * 2 * Math.PI / n;
  return { spr: crop(draw(g, th, PALETTE)), ground: shadowOf(g, th), shade: shadeOf(g, th), th };
}
export const bytesOf = m => m.spr.w * m.spr.h * 8 + m.ground.on.length + m.shade.on.length;
export const buffersOf = m => [m.spr.col.buffer, m.spr.dep.buffer, m.ground.on.buffer, m.shade.on.buffer];
