// Makes one sprite of a detailed model (models/detailed.js) for 2x, the store (S 2) or the closest zoom (S 4): the body at one of HEADINGS headings, the
// shadow it throws on level ground, and how its body shades its running gear. Runs in workers/sprite.worker.js and in tests.
import { solid, draw, shadowOf } from './detail.js';
import { LG } from './voxel.js';
import { PALETTE } from '../models/palette.js';
import { DETAILED } from '../models/detailed.js';
import { RECIPES } from '../models/sites/index.js';
import { partOf } from '../models/parts.js';
import { LOOKS } from '../models/scenery/looks.js';
import { plantAt } from '../models/scenery/year.js';
import { drawPlant } from './foliage.js';
import { drawRock, ROCK } from './boulder.js';

export const S = 4;                          // pixels a world unit
export const HEADINGS = 128;                 // so the ends of an engine move 2 pixels at most from one to the next
const KEEP = 60e6;                           // cells of filled grids kept: 3 engines at S 4 (three bytes each), any number at S 2
const CELL = 2;                              // cells a unit in the table of shade on the gear
const grids = new Map();

export const headingsAt = s => (s < 4 ? HEADINGS / 2 : HEADINGS);
/** A building's name here (or that of a part of a works): '@kind/look/dress'. It has four headings. */
export const siteName = (kind, v, d) => `@${kind}/${v}/${d}`;
const partsOf = (name, s) => { if (name[0] !== '@') return (partOf(name) || DETAILED[name]).body(s); const [kind, v, d] = name.slice(1).split('/'); return RECIPES[kind](+v, s, +d); };
/** How many headings a model has at s pixels a unit: a building 4, a part of a station its own, what runs on rails many. */
export const turnsOf = (name, s) => (name[0] === '~' ? 1 : name[0] === '@' ? 4 : partOf(name)?.turns || headingsAt(s));
export const headingOf = (th, n = HEADINGS) => ((Math.round(th / (2 * Math.PI) * n) % n) + n) % n;

function gridOf(name, S) {
  const key = `${name} ${S}`; let g = grids.get(key); grids.delete(key);
  if (!g) { g = solid(partsOf(name, S), PALETTE, S); const p = partOf(name); if (p) { g.clip = p.clip; g.soft = p.soft; } }
  grids.set(key, g); let n = 0; for (const q of grids.values()) n += q.g.length;
  for (const [k, q] of grids) { if (n <= KEEP || k === key) break; grids.delete(k); n -= q.g.length; }
  return g;
}

/** Cut away what is empty all round. */
export function crop({ w, h, ox, oy, col, dep, snow }) {
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dep[y * w + x] > -Infinity) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; y1 = y + 1; }
  const W = Math.max(1, x1 - x0), H = Math.max(1, y1 - y0), c = new Uint32Array(W * H), d = new Float32Array(W * H).fill(-Infinity), s = snow && new Uint8Array(W * H);
  for (let y = 0; y < H && y0 + y < h; y++) { const a = (y0 + y) * w + x0; c.set(col.subarray(a, a + W), y * W); d.set(dep.subarray(a, a + W), y * W); if (s) s.set(snow.subarray(a, a + W), y * W); }
  return { w: W, h: H, ox: ox + x0, oy: oy + y0, col: c, dep: d, ...(s ? { snow: s } : {}) };
}

/** For each side of the engine, where on it (x, z) the body keeps the sun away: { x0, nx, nz, on: Uint8Array } with side 1 (+y) after side 0. */
export function shadeOf(m, th) {
  const { g, nx, ny, nz, o, st } = m, c = Math.cos(th), s = Math.sin(th), dx = LG[0] * c + LG[1] * s, dy = -LG[0] * s + LG[1] * c, dz = LG[2];
  const gx = Math.ceil(nx * st * CELL), gz = Math.ceil(9.5 * CELL), on = new Uint8Array(2 * gx * gz);
  for (const side of [0, 1]) for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) {
    let x = (i + 0.5) / CELL / st, y = ((side ? 5.1 : -5.1) - o[1]) / st, z = ((j + 0.5) / CELL - o[2]) / st;
    for (let n = 0; n < 160; n++) { x += dx; y += dy; z += dz; if (x < 0 || y < 0 || x >= nx || y >= ny || z >= nz) break; if (z >= 0 && n > 2 && g[((z | 0) * ny + (y | 0)) * nx + (x | 0)]) { on[(side * gz + j) * gx + i] = 1; break; } }
  }
  return { x0: o[0], nx: gx, nz: gz, on };
}
const NOTHING = { w: 0, h: 0, ox: 0, oy: 0, on: new Uint8Array(0) };
const NONE = { x0: 0, nx: 0, nz: 0, on: new Uint8Array(0) };
/** Read that table softly: 0..1. */
export const darkOf = t => (side, x, z) => {
  const u = (x - t.x0) * CELL - 0.5, v = z * CELL - 0.5, i = Math.floor(u), j = Math.floor(v), at = (a, b) => (a < 0 || a >= t.nx || b >= t.nz ? 0 : t.on[(side * t.nz + Math.max(0, b)) * t.nx + a]), f = u - i, g = v - j;
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
};

/** The body of a model at heading k of n, s pixels a unit. */
export function makeSprite(name, k, s = S, n = turnsOf(name, s)) {
  if (name[0] === '~') { const [id, step] = name.slice(1).split('.').map(Number); if (id >= ROCK) return { spr: crop(drawRock(id - ROCK, s)), ground: NOTHING, shade: NONE, th: 0 }; const th = LOOKS[id].th, p = drawPlant(plantAt(id, step), s, th, id); return { spr: crop(p), ground: NOTHING, shade: NONE, th }; }      // a tree: its shadow is in the land's image
  const g = gridOf(name, s), th = k * 2 * Math.PI / n, part = partOf(name);
  return { spr: crop(draw(g, th, PALETTE, part?.style, name[0] === '@' || (!!part && !part.glass))), ground: part?.glass ? NOTHING : shadowOf(g, th, part?.floor), shade: part || name[0] === '@' ? NONE : shadeOf(g, th), th };
}
export const bytesOf = m => m.spr.w * m.spr.h * (m.spr.snow ? 9 : 8) + m.ground.on.length + m.shade.on.length;
export const buffersOf = m => [m.spr.col.buffer, m.spr.dep.buffer, ...(m.spr.snow ? [m.spr.snow.buffer] : []), ...(m.ground.on.length ? [m.ground.on.buffer] : []), ...(m.shade.on.length ? [m.shade.on.buffer] : [])];
