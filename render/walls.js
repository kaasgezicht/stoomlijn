// Retaining walls (PLAN §84): stone faces where a line lies above water or land that couldn't be moved, instead of a
// bank of earth. A wall stands at the shoulder of the bed: a coping, courses of blocks with their joints, darker and
// green towards the water. Made land too steep for earth (render/terrain.js) gets the same stone. Pure JS (chunk workers).
import { C, hash } from './voxel.js';
import { TILE, GROUND } from '../sim/map.js';
import { ashlar, mod } from './surfaces.js';
import { MEASURE } from './measures.js';

const ramp = a => a.map(C);
export const WALL = ramp(['#33322f', '#4a4742', '#625e57', '#7a756c', '#928c81', '#aba597']);
const WET = ramp(['#1f2a24', '#2c3a2f', '#3b4a3a', '#4c5a46', '#5f6b53', '#737d63']);
const FOAM = C('#b8e0f2');
const COURSE = 4, BLOCK = 9, STEEP = 3;               // units high and long; levels of fall over a tile from which made land is faced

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

/** The masonry of walls at S pixels a unit. */
export const stones = (u, z, S, joint) => (S > 1 ? ashlar(u, z, COURSE, BLOCK, S, joint) : masonry(u, z));

export const BANK_MAX = 20;                           // widest a bank spreads beyond the shoulder (world units): higher than that, a wall
/** What stands beside a raised line at (x, y), its bed at height `bed`: null where the land is as high; else { extra: how high, wall: [left, right], wet(side) }. */
export function sidesAt(landZ, wetAt, x, y, nx, ny, bed) {
  const extra = Math.min(BANK_MAX, bed - MEASURE.DROP - landZ(x, y)); if (extra <= 0) return null;
  const edge = MEASURE.HALF + MEASURE.SHOULDER, from = (sg, r) => wetAt(x + sg * nx * r, y + sg * ny * r);
  return { extra, wall: [-1, 1].map(sg => extra > 1.5 && (extra === BANK_MAX || from(sg, edge + 3) || from(sg, edge + extra) || from(sg, edge + 12))), wet: sg => from(sg, edge + 2) };
}

/** One upright strip of a wall at the point (x, y) of the bed's edge, facing (nx, ny), from its top (which runs in under the ballast) down to the land. pen: render/pen.js; cap: only its coping, past a corner. */
export function wallStrip(pen, landZ, x, y, nx, ny, top, wet, cap = false) {
  const { S, step, lit } = pen, u = -ny * x + nx * y, T = 1.6, cop = lit(0, 0, 1) + 0.05, face = lit(nx, ny, 0) * 0.75 + 0.36, cut = mod(u, BLOCK) < (S > 2 ? 0.3 : S > 1 ? 0.5 : 1) ? -0.2 : S > 1 ? (hash(Math.floor(u / BLOCK), 3) - 0.5) * 0.1 : 0;
  for (let t = -1.7; t <= T; t += step) if (pen.at(x + nx * t, y + ny * t, top + 0.7)) pen.top(x + nx * t, y + ny * t, pen.stone(WALL, cop + cut + (S > 1 && t > T - 1 / S ? 0.1 : 0)));
  if (cap || nx + ny < -0.01) return;                   // turned away: only its coping shows
  const X = x + nx * T, Y = y + ny * T, foot = landZ(X, Y), high = foot + 3.2 + hash(Math.floor(u / 3), 7) * 1.6;
  for (let z = foot - 1; z < top + 0.7; z += step) {
    const lip = z > top - 1; if (!pen.at(X - (lip ? 0 : nx * 0.7), Y - (lip ? 0 : ny * 0.7), z)) continue;
    if (wet && z < foot + 0.9) { pen.ink(FOAM); continue; }
    pen.ink(pen.stone(wet && z < high ? WET : WALL, face + (lip ? 0.16 + (S > 1 ? cut : 0) - (S > 1 && z < top - 1 + 1 / S ? 0.2 : 0) : z > top - 2 ? -0.2 : stones(u, z, S))));
  }
}

/** The two halves of a made slope too steep for earth, faced with stone (render/terrain.js leaves them out of a bare image). c: its corner heights N, E, S, W in units. */
export function faceTile(pen, X0, Y0, c) {
  const P = [[X0, Y0, c[0]], [X0 + TILE, Y0, c[1]], [X0 + TILE, Y0 + TILE, c[2]], [X0, Y0 + TILE, c[3]]], halves = c[0] === c[2] && c[1] !== c[3] ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]], { S, lit } = pen;
  for (const t of halves) {
    const [a, b, e] = t.map(i => P[i]), u = b.map((v, i) => v - a[i]), v = e.map((q, i) => q - a[i]); let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0]; const l = Math.hypot(nx, ny, nz) * Math.sign(nz || 1); nx /= l; ny /= l; nz /= l;
    if (nz >= 0.8) continue;
    const alongX = Math.abs(nx) < Math.abs(ny), li = lit(nx, ny, nz) * 0.75 + 0.3, sx = q => (q[0] - q[1]) * S, sy = q => ((q[0] + q[1]) / 2 - q[2]) * S, ax = sx(a), ay = sy(a), bx = sx(b) - ax, by = sy(b) - ay, ex = sx(e) - ax, ey = sy(e) - ay, area = bx * ey - by * ex; if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.floor(ay + Math.min(0, by, ey)), y1 = Math.ceil(ay + Math.max(0, by, ey)); y < y1; y++) for (let x = Math.floor(ax + Math.min(0, bx, ex)), x1 = Math.ceil(ax + Math.max(0, bx, ex)); x < x1; x++) {
      const qx = x + 0.5 - ax, qy = y + 0.5 - ay, p = (qx * ey - qy * ex) / area, q = (bx * qy - by * qx) / area; if (p < -0.004 || q < -0.004 || p + q > 1.004) continue;
      const X = a[0] + u[0] * p + v[0] * q, Y = a[1] + u[1] * p + v[1] * q, Z = a[2] + u[2] * p + v[2] * q; if (pen.at(X, Y, Z, 0.8)) pen.ink(pen.stone(WALL, li + stones(alongX ? X : Y, Z, S, S > 2 ? 0.42 : 0.62)));
    }
  }
}
