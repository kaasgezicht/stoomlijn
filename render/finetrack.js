// The track for 2x and 4x (PLAN §69, §90), two or four pixels a world unit: ballast in separate stones, sleepers with grain and
// ends, chairs with their bolts, rails with a bright head. Every piece shape (its grade, the tangents at its ends, its wear)
// is drawn once, on its own tile, and then laid over the coarser track of the chunk image, whose pixels it finds by the mark
// they carry (render/track.js). Anything nearer than those, a hill or a bridge, stays in front.
import { TILE, CHUNK } from '../sim/map.js';
import { piecesOf } from '../sim/track/bits.js';
import { LG, hash, even } from './voxel.js';
import { view, courseOf, curveOf, trackLook, nearJoint, OVER, WEEDS, MEASURE, TRACK_LIT, TRACK_DARK } from './track.js';
import { rowsIn } from './pen.js';
import { inShade } from './light.js';
import { PALETTE } from '../models/palette.js';

const STEPS = { 2: 0.25, 4: 0.14 }, PAD = 2, MAX = 200;       // units between samples by pixels a unit; tiles round a chunk; shapes kept (150 KB each at 4x)
const NEW = { 2: 20, 4: 6 };                                                // shapes drawn in one frame at most: the others wait a frame, the coarser track shows
const LOG = Math.log2(CHUNK);
const NEARER = 8;                                             // depth by which something else is another thing, not the coarser track itself
const { BED, HALF, SHOULDER, DROP, SLEEPER, SL_W, SL_HALF, SL_UP, GAUGE, RAIL_UP } = MEASURE;
const SL = OVER[2], RL = OVER[3];
const IRON = PALETTE.MAT[PALETTE.MI.iron].r;
const lit = (nx, ny, nz) => 0.52 + 0.56 * Math.max(0, nx * LG[0] + ny * LG[1] + nz * LG[2]);

/** One piece shape as a sprite with its origin at its tile's corner, height of its first end: { w, h, ox, oy, col, dep }. q.out: the rail that is lifted out (1: left of its course, -1: right). */
export function shapeSprite(q, p, S = 4) {
  const STEP = STEPS[S], CELL = S > 2 ? 0.85 : 1.35, flat = !!q.sp;
  const L = trackLook(q.wear, q.made), { pts, acc } = curveOf(q), N = pts.length - 1, len = acc[N], dz = q.zb - q.za, n = Math.max(1, Math.round(len / SLEEPER)), gap = len / n, seed = p * 31 + 7;
  const reach = flat ? HALF + 0.7 : HALF + SHOULDER + 1.6, ox = -TILE * S - 12 * S, oy = Math.floor((-Math.max(0, dz) - BED - RAIL_UP - 8) * S), w = 2 * (TILE + 12) * S, h = Math.ceil((TILE + 8 + Math.abs(dz)) * S) - oy;
  const col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity), part = new Uint8Array(w * h);
  const put = (X, Y, Z, c, over = 0) => { const x = Math.floor((X - Y) * S) - ox, y = Math.floor(((X + Y) / 2 - Z) * S) - oy; if (x < 0 || y < 0 || x >= w || y >= h) return; const k = y * w + x, D = X + Y + Z; if (D > dep[k]) { dep[k] = D; col[k] = c; part[k] = over; } };
  const of = (r, li) => r[Math.max(0, Math.min(r.length - 1, Math.floor(li * r.length)))];
  // stones: cells of 0.8 units, each with a middle of its own; the gap between two is dark
  const stone = (X, Y, li) => {
    const u = X / CELL, v = Y / CELL, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, id = 0;
    for (let y = j - 1; y <= j + 1; y++) for (let x = i - 1; x <= i + 1; x++) { const hx = hash(x * 3 + seed, y * 5), hy = hash(x * 7, y * 3 + seed), d = Math.hypot(x + 0.2 + hx * 0.6 - u, y + 0.2 + hy * 0.6 - v); if (d < a) { b = a; a = d; id = hash(x * 11 + 3, y * 13 + seed); } else if (d < b) b = d; }
    if (L.weeds && hash(Math.floor(X / 1.4) + seed, Math.floor(Y / 1.4) * 3) < L.weeds) return WEEDS[Math.floor(id * 3)];
    return of(L.ballast, li + (id - 0.5) * 0.3 - (b - a < (S > 2 ? 0.1 : 0.16) ? 0.26 : 0));
  };
  const bed = seedOf => flat ? HALF : 8 + hash(seedOf, seed) * 1.1;                                          // where the stones end: some lie further out
  let seg = 0;
  for (let s = STEP / 2; s < len; s += STEP) {
    while (seg < N - 1 && acc[seg + 1] < s) seg++;
    const f = (s - acc[seg]) / (acc[seg + 1] - acc[seg]), cx = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * f, cy = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * f;
    let tx = pts[seg + 1][0] - pts[seg][0], ty = pts[seg + 1][1] - pts[seg][1]; const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
    const nx = -ty, ny = tx, top = dz * s / len + BED, at = ((s % gap) + gap) % gap / gap * SLEEPER, no = Math.floor(s / gap), tone = (hash(no + seed, p) - 0.5) * 0.24, on = at < SL_W;
    for (let d = -reach; d <= reach; d += STEP) {
      const a = Math.abs(d), sg = d < 0 ? -1 : 1, X = cx + nx * d, Y = cy + ny * d;
      // past its edge the coarser track must go: the pixel says which way the land is (see draw)
      if (a > bed(Math.floor(s / 0.7) * 2 + (sg > 0 ? 1 : 0))) { const ux = sg * (nx - ny), uy = sg * (nx + ny) / 2, l = Math.hypot(ux, uy); put(X, Y, top - (a - HALF) * DROP / SHOULDER, (Math.round(ux / l * 7) + 8) | ((Math.round(uy / l * 7) + 8) << 4)); continue; }
      if (a > HALF) { const l = Math.hypot(DROP / SHOULDER, 1); put(X, Y, top - (a - HALF) * DROP / SHOULDER, stone(X, Y, lit(sg * nx * DROP / SHOULDER / l, sg * ny * DROP / SHOULDER / l, 1 / l) - 0.3)); continue; }
      if (on && a < SL_HALF) {                                                          // a sleeper: grain along it, a dark edge, paler ends
        const grain = (hash(Math.floor(at / 0.3) + no * 5, Math.floor(d / 1.7) + seed) - 0.5) * 0.2, edge = at < 0.2 || at > SL_W - 0.25 ? -0.2 : a > SL_HALF - 0.3 ? 0.1 : 0;
        put(X, Y, top + SL_UP, of(L.sleeper, 0.62 + tone + grain + edge), SL);
        for (let z = top; z < top + SL_UP; z += STEP) put(X, Y, z, L.sleeper[0], SL);
        const r = a - GAUGE;
        if (Math.abs(r) < 1.05 && at > 0.35 && at < SL_W - 0.4) put(X, Y, top + SL_UP + 0.15, Math.abs(Math.abs(r) - 0.8) < 0.16 && Math.abs(at - SL_W / 2) < 0.22 ? IRON[4] : IRON[Math.abs(r) < 0.6 ? 1 : 2], SL);      // the chair and its bolts
      } else put(X, Y, top, stone(X, Y, lit(0, 0, 1) - 0.3 - (on ? 0 : at < SL_W + 0.35 && a < SL_HALF ? 0.2 : 0)));
    }
    // and above the crest of its far side, where the slope beyond is out of sight
    if (!flat) for (const sg of [-1, 1]) for (let z = 0; z < 1.6; z += STEP) { const X = cx + nx * sg * HALF, Y = cy + ny * sg * HALF, x = Math.floor((X - Y) * S) - ox, y = Math.floor(((X + Y) / 2 - top - z) * S) - oy, k = y * w + x; if (y >= 0 && dep[k] === -Infinity) { dep[k] = X + Y + top - 6; col[k] = 24; } }
    for (const g of [-GAUGE, GAUGE]) if (!(q.out * g > 0)) {                                                 // a rail: foot, web, head
      for (let r = -0.5; r <= 0.5; r += STEP) {
        const X = cx + nx * (g + r), Y = cy + ny * (g + r), a = Math.abs(r);
        put(X, Y, top + 0.55, L.rail[1], RL);
        if (a < 0.4) for (let z = top + RAIL_UP - 0.4; z <= top + RAIL_UP; z += STEP) put(X, Y, z, L.rail[z > top + RAIL_UP - STEP ? (a < 0.26 ? 4 : 3) : 2], RL);
        if (a < 0.2) for (let z = top + 0.5; z < top + RAIL_UP - 0.4; z += STEP) put(X, Y, z, L.rail[0], RL);
      }
    }
  }
  return { w, h, ox, oy, col, dep, part, rows: rowsIn(dep, w, h) };
}

export class FineTrack {
  constructor(map) { this.map = map; this.shapes = new Map(); this.chunks = new Map(); this.mask = new Uint8Array(0); this.waiting = 0; map.onChange((x0, y0, x1, y1) => { for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) this.chunks.delete(`${x},${y}`); }); }

  /** The pieces of a chunk: [{ X, Y, Z (its sprite's origin), key, q, p }]. */
  piecesIn(cx, cy) {
    const key = `${cx},${cy}`; let list = this.chunks.get(key); if (list) return list;
    list = []; const x0 = cx * CHUNK, y0 = cy * CHUNK, track = this.map.track?.area(x0, y0, CHUNK, PAD);
    if (track) {
      const v = view({ track, x0, y0 });
      for (let y = y0; y < y0 + CHUNK; y++) for (let x = x0; x < x0 + CHUNK; x++) { const bits = v.bitsAt(x, y); if (bits) for (const p of piecesOf(bits)) {
        const q = courseOf(v, x, y, p); if (!q) continue;
        list.push({ both: nearJoint(v, x, y), X: x * TILE, Y: y * TILE, Z: q.za, q, p, key: [p % 6, q.sa, q.sb, q.zb - q.za, ...q.ta.map(t => t.toFixed(3)), ...q.tb.map(t => t.toFixed(3)), q.wear, q.made, q.sp ? 1 : 0].join() });
      } }
    }
    if (this.chunks.size > 60) this.chunks.clear();
    this.chunks.set(key, list); return list;
  }

  /** Pieces a repair train works on (render/mending.js patch): over the track that is drawn already, a rail taken out (bare, side) and, dot by dot (fade: 0..1), what it is when new. Only
   *  pixels that show that very piece change, so nothing before it or beside it does. */
  mend(frame, S, ox, oy, list) {
    const { W, H, FB, FD } = frame;
    for (const m of list) {
      const e = this.piecesIn(m.x >> LOG, m.y >> LOG).find(e => e.X === m.x * TILE && e.Y === m.y * TILE && e.p === m.p); if (!e) continue;
      const shape = (key, q) => { let s = this.shapes.get(S + key); if (!s) { if (this.shapes.size >= MAX) this.shapes.delete(this.shapes.keys().next().value); s = shapeSprite(q, e.p, S); this.shapes.set(S + key, s); } return s; };
      const was = shape(e.key, e.q), bare = m.bare ? shape(`${e.key} out${m.side}`, { ...e.q, out: m.side }) : was, fresh = m.fade > 0 ? shape(`${e.key} new`, { ...e.q, wear: 0 }) : bare;
      const bx = Math.round((e.X - e.Y - ox) * S + was.ox), by = Math.round(((e.X + e.Y) / 2 - e.Z - oy) * S + was.oy), dOff = e.X + e.Y + e.Z;
      for (let y = Math.max(0, -by); y < was.h && by + y < H; y++) for (let x = Math.max(was.rows[2 * y], -bx), x1 = Math.min(was.rows[2 * y + 1], W - bx); x < x1; x++) {
        const k = y * was.w + x, c = was.col[k]; if (c < 256) continue; const s = m.fade > 0 && even(x, y) < m.fade ? fresh : bare, to = s.col[k]; if (to === c || to < 256) continue;
        const o = (by + y) * W + bx + x, now = FB[o], dark = now !== c; if (dark && now !== inShade(c)) continue;
        FB[o] = dark ? inShade(to) : to; FD[o] = s.dep[k] + dOff;
      }
    }
  }

  /** Lay it into `frame` (S pixels a unit, its origin at world pixel ox, oy) over the chunks [[cx, cy], ...]. */
  draw(frame, S, ox, oy, chunks) {
    const { W, H, FB, FD } = frame; if (this.mask.length !== W * H) this.mask = new Uint8Array(W * H); else this.mask.fill(0);
    const mask = this.mask; const land = []; let fresh = 0; this.waiting = 0;
    for (const [cx, cy] of chunks) for (const e of this.piecesIn(cx, cy)) {
      const sx = (e.X - e.Y - ox) * S, sy = ((e.X + e.Y) / 2 - e.Z - oy) * S; if (sx < -30 * S || sy < -34 * S || sx > W + 30 * S || sy > H + 34 * S) continue;
      let s = this.shapes.get(S + e.key);
      if (!s) { if (fresh >= NEW[S]) { this.waiting++; continue; } fresh++; if (this.shapes.size >= MAX) this.shapes.delete(this.shapes.keys().next().value); s = shapeSprite(e.q, e.p, S); this.shapes.set(S + e.key, s); }
      const bx = sx + s.ox, by = sy + s.oy, dOff = e.X + e.Y + e.Z, { rows } = s;
      for (let y = Math.max(0, -by); y < s.h && by + y < H; y++) for (let x0 = Math.max(rows[2 * y], -bx), x1 = Math.min(rows[2 * y + 1], W - bx), x = x0, k = y * s.w + x0, o = (by + y) * W + bx + x0; x < x1; x++, k++, o++) {
        const d = s.dep[k]; if (d === -Infinity) continue;
        const D = d + dOff, was = FB[o] >>> 24, mine = mask[o], up = e.both ? s.part[k] : 0;            // mask: 1 lit, 2 dark; above that how far it lies over another track's stones (OVER)
        if (mine ? D + up <= FD[o] + (mine >> 2) : was === TRACK_LIT || was === TRACK_DARK ? Math.abs(D - FD[o]) > NEARER : D <= FD[o]) continue;
        const c = s.col[k];
        if (c < 256) {                                                            // outside: the land beyond it
          if (mine || (was !== TRACK_LIT && was !== TRACK_DARK)) continue;
          for (let i = 1; i < 7; i++) { const u = bx + x + ((c & 15) - 8) * i, v = by + y + ((c >> 4) - 8) * i; if (u < 0 || v < 0 || u >= W || v >= H) break; const o2 = v * W + u, w2 = FB[o2] >>> 24; if (w2 !== TRACK_LIT && w2 !== TRACK_DARK && !mask[o2]) { land.push(o, FB[o2]); break; } }
          continue;
        }
        const dark = mine ? (mine & 3) === 2 : was === TRACK_DARK; mask[o] = (dark ? 2 : 1) | up << 2;
        FD[o] = D; FB[o] = dark ? inShade(c) : c;
      }
    }
    for (let i = 0; i < land.length; i += 2) if (!mask[land[i]]) FB[land[i]] = land[i + 1];
    return this.waiting;
  }
}
