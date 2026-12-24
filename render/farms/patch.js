// A piece of worked ground on the screen (PLAN §79). Its cells, half a unit wide, have a height, so corn stands up, furrows have ridges
// and swaths lie on the stubble; a pixel looks along its ray for the first cell it meets. Only what changed is drawn again: behind a
// machine a few hundred pixels a frame, a whole field when the season moves on (in slices, see render/farms/index.js).
import { LEVEL_Z, TILE } from '../../sim/map.js';
import { surface } from '../trees.js';
import { RAMPS } from './cover.js';
import { mul, LG, bay } from '../voxel.js';
import { shadowField, FAINT, FULL } from '../terrainfx.js';
import { shadowAt } from '../props.js';
import { greenAt } from '../season.js';

const TALL = 6, IN_SHADE = 0xfe, DIM = 128;                                               // no cell stands higher; how a chunk marks a field's pixel in shadow (render/terrain.js); how a patch marks its own
const BIAS = 1.3;                                                              // a pixel's depth is right to a step of its ray; so much in front of the land under it
const UNDER = 1.5;                                                             // so far below a cell's ground is inside the hill, not a step of the ray
const STEPS = 1.3;                                                             // and the land has one depth for a whole pixel of its own: on a slope that much too near
const darker = l => l.map(r => r && r.map(c => mul(c, 0.6, 0.64, 0.76)));
let LIGHT = RAMPS, DARK = darker(RAMPS), year;
/** The green of the fields goes with the grass around them (render/season.js). */
export function fieldsAt(stage) { if (stage === year) return; year = stage; LIGHT = RAMPS.map((r, i) => (i === 3 || i === 7 || i === 8 ? greenAt(r, stage, 0.75) : r)); DARK = darker(LIGHT); }

/** Ground of w x h tiles from tile (tx, ty) of a map. */
export class Patch {
  /** later: its heights are not worked out yet; `for (const _ of patch.shape(map, w, h))` does that, a row of tiles at a time. */
  constructor(map, tx, ty, w, h, later = false) {
    const nx = this.nx = w * TILE * 2, ny = this.ny = h * TILE * 2; this.tx = tx; this.ty = ty; this.X = tx * TILE; this.Y = ty * TILE; this.w = w * TILE; this.h = h * TILE;
    this.z = new Float32Array(nx * ny); this.top = new Float32Array(nx * ny); this.m = new Uint8Array(nx * ny); this.l = new Float32Array(nx * ny); this.lean = new Float32Array(w * h * 2); this.tw = w; this.lo = Infinity; this.hi = -Infinity; this.pics = new Map(); this.used = 0;
    if (!later) for (const _ of this.shape(map, w, h));
  }
  * shape(map, w, h) {
    const flat = LG[2], { nx, tx, ty } = this;
    for (let j = 0; j < h; j++, yield) for (let i = 0; i < w; i++) {
      const c = map.tileCorners(tx + i, ty + j), [a, b, e, d] = c; this.lo = Math.min(this.lo, ...c.map(v => v * LEVEL_Z)); this.hi = Math.max(this.hi, ...c.map(v => v * LEVEL_Z));
      // how much lighter each half of the tile is for the way it leans
      const lit = (gx, gy) => { const n = Math.hypot(gx, gy, 1); return ((-gx * LG[0] - gy * LG[1] + LG[2]) / n - flat) * 5; }, k = LEVEL_Z / TILE; this.lean[(j * w + i) * 2] = lit((b - a) * k, (d - a) * k); this.lean[(j * w + i) * 2 + 1] = lit((e - d) * k, (e - b) * k);
      for (let y = 0; y < TILE * 2; y++) for (let x = 0; x < TILE * 2; x++) this.z[(j * TILE * 2 + y) * nx + i * TILE * 2 + x] = surface(a, b, e, d, (x + 0.5) / TILE / 2, (y + 0.5) / TILE / 2) * LEVEL_Z;
    }
    this.top.set(this.z);
  }
  set(k, x, y, v) {
    if (!v) { this.m[k] = 0; this.top[k] = this.z[k]; return; }
    const T = TILE * 2, i = Math.floor(x / T), j = Math.floor(y / T), half = (x % T) + (y % T) > T ? 1 : 0; this.m[k] = v[1]; this.top[k] = this.z[k] + v[0]; this.l[k] = v[2] + this.lean[(j * this.tw + i) * 2 + half];
  }
  /** Which of its cells lie in the shadow of the land: of a single tile that is no field, for a field's ground is marked in the chunk image. */
  shadeBy(map) {
    const { nx, ny, z } = this, SF = shadowField(map.areaData(this.tx, this.ty, 1)), t = SF.map(s => s * LEVEL_Z); this.dark = null; for (const p of this.pics.values()) p.row = 0;
    if (Math.max(...t) - this.lo <= FAINT * LEVEL_Z) return; const d = this.dark = new Uint8Array(nx * ny);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const k = y * nx + x, q = (shadowAt(SF, 1, (x + 0.5) / nx, (y + 0.5) / ny) - z[k] / LEVEL_Z - FAINT) / (FULL - FAINT); d[k] = q > bay(x, y) ? DIM : 0; }      // its edge is soft: more and more cells
  }
  /** The picture for S pixels a unit, an empty one at first. */
  pic(S) {
    let p = this.pics.get(S); if (p) return p;
    const x0 = Math.floor(-this.h * S), x1 = Math.ceil(this.w * S), y0 = Math.floor(-(this.hi + TALL) * S), y1 = Math.ceil(((this.w + this.h) / 2 - this.lo) * S), w = x1 - x0, h = y1 - y0;
    p = { S, x0, y0, w, h, m: new Uint8Array(w * h), dep: new Float32Array(w * h).fill(-Infinity), rows: new Int32Array(2 * h), row: 0 };
    // where a row can have anything at all
    for (let y = 0; y < h; y++) { const v0 = (y0 + y) / S + this.lo, v1 = (y0 + y + 1) / S + this.hi + TALL, s = v => [Math.max(-2 * v, 2 * v - 2 * this.h), Math.min(2 * v, 2 * this.w - 2 * v)]; let a = 1e9, b = -1e9; for (const v of [v0, v1, Math.max(v0, Math.min(v1, this.h / 2)), Math.max(v0, Math.min(v1, this.w / 2))]) { const [p0, q0] = s(v); a = Math.min(a, p0); b = Math.max(b, q0); } p.rows[2 * y] = Math.max(0, Math.floor(a * S) - x0 - 1); p.rows[2 * y + 1] = Math.min(w, Math.ceil(b * S) - x0 + 1); if (p.rows[2 * y + 1] < p.rows[2 * y]) p.rows[2 * y] = p.rows[2 * y + 1] = 0; }
    this.pics.set(S, p); return p;
  }
  /** Draw pixels [ax, bx) x [ay, by) of a picture anew. */
  paint(p, ax, ay, bx, by) {
    const { S, x0, y0, w } = p, { nx, ny, top, z, m, l } = this, step = S > 1 ? 0.25 : 0.5, zt = this.hi + TALL, far = S < 1;
    for (let y = Math.max(0, ay); y < Math.min(p.h, by); y++) for (let x = Math.max(p.rows[2 * y], ax), e = Math.min(p.rows[2 * y + 1], bx); x < e; x++) {
      const u = (x0 + x + 0.5) / S, v = (y0 + y + 0.5) / S, q = y * w + x; let t = Math.min(zt, this.w - v - u / 2, this.h - v + u / 2), low = Math.max(this.lo - 0.5, -v - u / 2, -v + u / 2), hit = 0, out = true;
      for (let first = true; t > low; t -= step, first = false) {
        const X = Math.floor((v + t + u / 2) * 2), Y = Math.floor((v + t - u / 2) * 2); if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue;
        const k = Y * nx + X; if (out) { out = false; if (t < z[k] - UNDER) break; }                  // it comes in at the edge below the ground: the land in front hides that
        if (top[k] < t || !m[k]) { if (!m[k] && t <= z[k]) break; continue; }
        // the sun comes from -x and a little +y: what stands there takes it away; a face below a top is darker
        const over = top[k] - t, sun = X > 2 && Y < ny - 1 ? top[k + nx - 3 + (X > 3 ? 0 : 1)] - z[k + nx - 3 + (X > 3 ? 0 : 1)] - (top[k] - z[k]) : 0;
        let c = l[k]; if (far) c = 2.6 + (c - 2.6) * 0.55; else { const lean = over > step * 1.6 ? Math.abs(z[Math.min(k + 1, z.length - 1)] - z[k]) + Math.abs(z[Math.min(k + nx, z.length - 1)] - z[k]) : 0; if (over > step * 1.6 + (lean < 2 ? lean : 0) || (first && over > 0.3)) c -= 1.1 + Math.min(1, over * 0.35) - ((X * 7 + Y * 3) % 5 === 0 ? 0.7 : 0); if (sun > 0.7) c -= Math.min(1.5, sun * 0.6); }
        hit = 1 + ((m[k] - 1) << 3) + Math.max(0, Math.min(5, Math.round(c))) + (this.dark ? this.dark[k] : 0); p.dep[q] = 2 * v + 3 * Math.min(t, top[k]) + BIAS; break;
      }
      p.m[q] = hit; if (!hit) p.dep[q] = -Infinity;
    }
  }
  /** Draw anew where cells [i0, i1] x [j0, j1] may show. */
  repaint(p, i0, j0, i1, j1) {
    const { S } = p, a = i0 / 2, b = (i1 + 1) / 2, c = j0 / 2, d = (j1 + 1) / 2; let lo = Infinity, hi = -Infinity;
    const T = TILE * 2, along = (a, b) => { const l = [a, b]; for (let v = Math.ceil(a / T) * T; v <= b; v += T) l.push(v - 1, v); return l.filter(v => v >= a); };      // the land bends at the edges of tiles: a hill in the middle counts too
    for (const j of along(j0, Math.min(this.ny - 1, j1))) for (const i of along(i0, Math.min(this.nx - 1, i1))) { const v = this.z[j * this.nx + i]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    this.paint(p, Math.floor((a - d) * S) - p.x0 - 1, Math.floor(((a + c) / 2 - hi - TALL) * S) - p.y0 - 1, Math.ceil((b - c) * S) - p.x0 + 1, Math.ceil(((b + d) / 2 - lo + UNDER) * S) - p.y0 + 1);
  }
  /** Lay a picture into a frame whose left top corner is pixel (ox, oy) of the world at its scale; done: the shadows of buildings already there.
   *  At the edge of a field the land below is another tile's, without a mark: then the pixels a little further in say it (near). */
  lay(frame, p, ox, oy, done = null) {
    const { W, H, FB, FD } = frame, shady = !frame.sunless, bx = Math.round((this.X - this.Y) * p.S) + p.x0 - ox, by = Math.round((this.X + this.Y) / 2 * p.S) + p.y0 - oy, off = this.X + this.Y, near = Math.max(1, Math.ceil(p.S * 1.5)), { w, m, dep, rows } = p;
    for (let y = Math.max(0, -by), n = Math.min(p.h, H - by); y < n; y++) {
      const a = Math.max(rows[2 * y], -bx), b = Math.min(rows[2 * y + 1], W - bx);
      for (let k = y * w + a, e = y * w + b, q = (by + y) * W + bx + a; k < e; k++, q++) {
        const own = m[k], v = own & 127; if (!v) continue; const D = dep[k] + off; if (D + STEPS <= FD[q]) continue;
        const c = ((own !== v && shady) || (FB[q] >>> 24) === IN_SHADE || (!this.dark && ((FB[q + near] >>> 24) === IN_SHADE || (FB[q + near * W] >>> 24) === IN_SHADE)) || (done && done[q] & 4) ? DARK : LIGHT)[((v - 1) >> 3) + 1][(v - 1) & 7]; FD[q] = D; FB[q] = c;
      }
    }
  }
  get bytes() { let n = this.nx * this.ny * 13; for (const p of this.pics.values()) n += p.m.length * 5; return n; }
}
