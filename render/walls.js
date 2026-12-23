// Retaining walls (PLAN §84): stone faces where a line lies above water or land that couldn't be moved, instead of a
// bank of earth. A wall stands at the shoulder of the bed: a coping, courses of blocks with their joints, darker and
// green towards the water. Made land too steep for earth (render/terrain.js) gets the same stone. Pure JS (chunk workers).
import { C, hash } from './voxel.js';
import { TILE, GROUND } from '../sim/map.js';

const ramp = a => a.map(C);
export const WALL = ramp(['#33322f', '#4a4742', '#625e57', '#7a756c', '#928c81', '#aba597']);
const WET = ramp(['#1f2a24', '#2c3a2f', '#3b4a3a', '#4c5a46', '#5f6b53', '#737d63']);
const FOAM = C('#b8e0f2');
const COURSE = 4, BLOCK = 9, STEEP = 3;               // units high and long; levels of fall over a tile from which made land is faced
const mod = (a, n) => ((a % n) + n) % n;

/** Light change of the masonry at u along the wall and height z: joints, and stones a little different from each other. */
export function masonry(u, z) {
  const row = Math.floor(z / COURSE), v = u + (row & 1) * BLOCK / 2, stone = Math.floor(v / BLOCK);
  return mod(z, COURSE) < 1 || mod(v, BLOCK) < 1 ? -0.2 : mod(z, COURSE) > COURSE - 1 ? 0.07 : (hash(stone, row) - 0.5) * 0.14;
}
/** A stone's colour by its light, without the grain of earth and grass: joints stay sharp. */
export const stoneAt = (r, li, shade) => { if (shade) li = 0.3 + (li - 0.3) * 0.45; const i = Math.round((li - 0.3) / 0.8 * (r.length - 1)); return r[i < 0 ? 0 : i >= r.length ? r.length - 1 : i]; };
/** Is a made slope with this fall over its tile (levels) faced with stone? Beside water sooner. */
export const faced = (ground, steep, wet) => ground === GROUND.earth && steep >= (wet ? 2 : STEEP);

/** Which tiles are water, from chunk data d (with its margin): (X, Y) in world units. */
export function waterOf({ x0, y0, n, mg, M = 0 }) {
  const an = n + 2 * M;
  return mg ? (X, Y) => { const i = Math.floor(X / TILE) - x0 + M, j = Math.floor(Y / TILE) - y0 + M; return i >= 0 && j >= 0 && i < an && j < an && mg[j * an + i] === GROUND.water; } : () => false;
}

/** One upright strip of a wall at the point (x, y) of the bed's edge, facing (nx, ny), from its top down to the land. */
export function wallStrip({ put, lit, landZ }, x, y, nx, ny, top, step, wet) {
  const u = -ny * x + nx * y, T = 1.6, cop = lit(0, 0, 1) + 0.05, face = lit(nx, ny, 0) * 0.75 + 0.36;
  for (let t = 0; t <= T; t += step) put(x + nx * t, y + ny * t, top + 0.7, (px, py, sh) => stoneAt(WALL, cop + (mod(u, BLOCK) < 1 ? -0.2 : 0), sh));
  if (nx + ny < -0.01) return;                          // turned away: only its coping shows
  const X = x + nx * T, Y = y + ny * T, foot = landZ(X, Y);
  for (let z = foot - 1; z < top + 0.7; z += step) {
    const lip = z > top - 1, tide = wet && z < foot + 3.2 + hash(Math.floor(u / 3), 7) * 1.6, foam = wet && z < foot + 0.9;
    put(X - (lip ? 0 : nx * 0.7), Y - (lip ? 0 : ny * 0.7), z, (px, py, sh) => foam ? FOAM : stoneAt(tide ? WET : WALL, face + (lip ? 0.16 : z > top - 2 ? -0.2 : masonry(u, z)), sh));
  }
}
