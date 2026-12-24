// Draws what carries the track into an image, a world point at a time (PLAN §90): into a chunk image at one pixel a unit, or into loose squares at two or four,
// where only the squares with something in them take memory. pen.at(X, Y, Z) says whether that point is the nearest at its pixel so far;
// pen.ink(colour) then paints it, pen.pick and pen.stone choose the colour by its light. Pure JS (chunk workers, Node tests).
import { hash, bay, LG } from './voxel.js';
import { stoneAt } from './walls.js';
import { capAt } from './snow.js';

export const lit = (nx, ny, nz) => 0.3 + 0.8 * Math.max(0, nx * LG[0] + ny * LG[1] + nz * LG[2]);
const STEPS = { 1: 0.35, 2: 0.25, 4: 0.14 };          // units between samples: no holes
const twice = new WeakMap(), half = (a, b) => ((a & 0xfefefe) >>> 1) + ((b & 0xfefefe) >>> 1), mix = (a, b) => (half(a, half(a, b)) | 0xff000000) >>> 0;
/** A ramp with twice as many steps, half as high. */
function doubled(r) { let d = twice.get(r); if (!d) { d = r.flatMap((c, i) => [i ? mix(c, r[i - 1]) : c, i + 1 < r.length ? mix(c, r[i + 1]) : c]); twice.set(r, d); } return d; }
const step = (r, v) => r[v < 0 ? 0 : v >= r.length ? r.length - 1 : Math.floor(v)];

class Pen {
  constructor(S, box, inShade) { this.S = S; this.step = STEPS[S]; this.lit = lit; this.box = box; this.inShade = inShade; this.px = this.py = this.k = 0; this.dark = false; this.cover = 0; }
  /** Paint the top at (X, Y): snow (cover, 0..1) where it lies, else colour c. */
  top(X, Y, c) { this.ink(capAt(this.cover, X, Y, this.dark) || c); }
  pick(r, li, rough) {
    if (this.dark) li = this.S > 1 ? 0.33 + (li - 0.3) * 0.5 : 0.3 + (li - 0.3) * 0.4;
    if (this.S > 1) return step(doubled(r), ((li - 0.28) / 0.86 * r.length - 0.8) * 2);
    li += (hash(this.px, this.py) - 0.5) * rough; return step(r, (li - 0.28) / 0.86 * r.length - 0.8 + (bay(this.px, this.py) - 0.5) * 0.6);
  }
  stone(r, li) { if (this.S === 1) return stoneAt(r, li, this.dark); if (this.dark) li = 0.3 + (li - 0.3) * 0.45; return step(doubled(r), ((li - 0.3) / 0.8 * (r.length - 1) + 0.5) * 2); }
}

/** Into a chunk image: b its bounds, box [X0, Y0, X1, Y1] the land it answers for. */
export class ChunkPen extends Pen {
  constructor(b, col, dep, wat, box, inShade) { super(1, box, inShade); Object.assign(this, { b, col, dep, wat }); }
  at(X, Y, Z, near = 0) {
    const q = this.box, b = this.b; if (X < q[0] || Y < q[1] || X >= q[2] || Y >= q[3]) return false;
    const x = Math.floor(X - Y), y = Math.floor((X + Y) / 2 - Z), ix = x - b.x, iy = y - b.y, D = X + Y + Z + near; if (ix < 0 || iy < 0 || ix >= b.w || iy >= b.h) return false;
    const k = iy * b.w + ix; if (D <= this.dep[k]) return false;
    this.dep[k] = D; this.wat[k] = 0; this.k = k; this.px = x; this.py = y; this.dark = this.inShade(X, Y, Z); return true;
  }
  ink(c) { this.col[this.k] = c; }
}

const BIT = 6; export const SIDE = 1 << BIT;                        // squares of 64 x 64 pixels
/** Into loose squares, S pixels a unit. */
export class FinePen extends Pen {
  constructor(S, box, inShade) { super(S, box, inShade); this.squares = new Map(); this.last = null; this.key = NaN; }
  at(X, Y, Z, near = 0) {
    const q = this.box; if (X < q[0] || Y < q[1] || X >= q[2] || Y >= q[3]) return false;
    const { S } = this, x = Math.floor((X - Y) * S), y = Math.floor(((X + Y) / 2 - Z) * S), key = (x >> BIT) * 0x100000 + (y >> BIT);
    if (key !== this.key) { this.key = key; this.last = this.squares.get(key); if (!this.last) this.squares.set(key, this.last = { x: x >> BIT << BIT, y: y >> BIT << BIT, col: new Uint32Array(SIDE * SIDE), dep: new Float32Array(SIDE * SIDE).fill(-Infinity) }); }
    const t = this.last, k = (y - t.y) * SIDE + x - t.x, D = X + Y + Z + near; if (D <= t.dep[k]) return false;
    t.dep[k] = D; this.k = k; this.px = x; this.py = y; this.dark = this.inShade(X, Y, Z); return true;
  }
  ink(c) { this.last.col[this.k] = c; }
}

/** Where each row of a square has something: rows[2y] first, rows[2y + 1] last + 1. */
export function rowsIn(dep, w, h) { const rows = new Int16Array(2 * h); for (let y = 0; y < h; y++) { let a = y * w, b = a + w; while (a < b && dep[a] === -Infinity) a++; while (b > a && dep[b - 1] === -Infinity) b--; if (b > a) { rows[2 * y] = a - y * w; rows[2 * y + 1] = b - y * w; } } return rows; }

/** Lay such squares, made at `from` pixels a unit, into a frame of S whose corner is pixel (ox, oy). */
export function layPieces(frame, pieces, from, S, ox, oy) {
  const { W, H, FB, FD } = frame, up = S > from ? S / from : 1, down = from > S ? from / S : 1, side = SIDE * up / down;
  for (const t of pieces) {
    const bx = t.x * up / down - ox, by = t.y * up / down - oy; if (bx >= W || by >= H || bx + side <= 0 || by + side <= 0) continue;
    for (let y = Math.max(0, -by), y1 = Math.min(side, H - by); y < y1; y++) {
      const v = Math.floor(y * down / up), row = v * SIDE, r0 = t.rows[2 * v] * up / down, r1 = t.rows[2 * v + 1] * up / down;
      for (let x = Math.max(Math.floor(r0), -bx), x1 = Math.min(Math.ceil(r1), W - bx), q = (by + y) * W + bx + x; x < x1; x++, q++) { const k = row + (up === 1 ? x * down : Math.floor(x / up)), d = t.dep[k]; if (d > FD[q]) { FD[q] = d; FB[q] = t.col[k]; } }
    }
  }
}
