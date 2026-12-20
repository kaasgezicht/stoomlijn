// The ghost of a plan drawn as real track (PLAN §4.3): the same curves, ballast, sleepers, rails
// and banks as built track (render/track.js), tinted green, amber or red, as a sprite with depth.
// The world view composites it with the depth test, so hills in front hide it; the hidden parts
// show as an outline in the status colour. Pure JS (no canvas).
import { drawTrack } from './track.js';
import { TILE } from '../sim/map.js';
import { NONE } from '../sim/track/track.js';
import { overlay } from '../sim/build/plan.js';

const PAD = 2;                                     // tiles of track around the plan that shape its curves
const TINT = { green: [70, 215, 95], amber: [240, 175, 40], red: [230, 60, 50] };
const MIXT = 0.55;                                 // share of the status colour in each pixel
/** Outline colour (ABGR) of the hidden parts, per status. */
export const GHOST_XRAY = Object.fromEntries(Object.entries(TINT).map(([k, [r, g, b]]) =>
  [k, (0xff000000 | (Math.min(255, b + 90) << 16) | (Math.min(255, g + 90) << 8) | Math.min(255, r + 90)) >>> 0]));

/**
 * A sprite { w, h, ox, oy, col, dep } of planned pieces [{ x, y, p, za, zb }] on track `track`,
 * with its origin at world (0, 0, 0): composite it at screen (-ox_frame, -oy_frame), depth offset 0.
 * Returns null for no pieces.
 */
export function ghostSprite(track, pieces, status, spans = []) {
  if (!pieces.length) return null;
  const map = track.map, o = overlay(track);
  for (const q of pieces) o.add(q.x, q.y, q.p, q.za, q.zb);
  let tx0 = Infinity, ty0 = Infinity, tx1 = -Infinity, ty1 = -Infinity, zmax = 0;
  for (const q of pieces) {
    tx0 = Math.min(tx0, q.x); ty0 = Math.min(ty0, q.y); tx1 = Math.max(tx1, q.x); ty1 = Math.max(ty1, q.y);
    zmax = Math.max(zmax, q.za, q.zb);
  }
  const n = Math.max(tx1 - tx0, ty1 - ty0) + 1, x0 = tx0, y0 = ty0, pad = PAD, an = n + 2 * pad;
  // the chunk-data shape drawTrack reads: track bits and side heights around the area, land corners
  const N = an * an, bits = new Uint16Array(N), zE = new Uint8Array(N).fill(NONE), zS = new Uint8Array(N).fill(NONE);
  const zE1 = new Uint8Array(N).fill(NONE), zS1 = new Uint8Array(N).fill(NONE);
  for (let j = 0; j < an; j++) for (let i = 0; i < an; i++) {
    const x = x0 - pad + i, y = y0 - pad + j;
    if (!map.inside(x, y)) continue;
    const k = j * an + i;
    bits[k] = o.bitsAt(x, y); zE[k] = o.sideZ(x, y, 0); zS[k] = o.sideZ(x, y, 1); zE1[k] = o.sideZ(x, y, 0, 1); zS1[k] = o.sideZ(x, y, 1, 1);
  }
  const M = 1, vn = n + 2 * M + 1, mh = new Uint8Array(vn * vn);
  for (let j = 0; j < vn; j++) for (let i = 0; i < vn; i++) {
    const cx = Math.max(0, Math.min(map.w, x0 - M + i)), cy = Math.max(0, Math.min(map.h, y0 - M + j));
    mh[j * vn + i] = map.corner(cx, cy);
  }
  const d = { x0, y0, n, M, mh, track: { bits, zE, zS, zE1, zS1, an, pad, spans } };
  // screen bounds of the area (world units = level-0 pixels): sx = X - Y, sy = (X + Y) / 2 - Z
  const X0 = x0 * TILE, Y0 = y0 * TILE, X1 = X0 + n * TILE, Y1 = Y0 + n * TILE, ZT = zmax * 2 + 12;
  const b = { x: Math.floor(X0 - Y1) - 1, y: Math.floor((X0 + Y0) / 2 - ZT) - 1 };
  b.w = Math.ceil(X1 - Y0) - b.x + 2; b.h = Math.ceil((X1 + Y1) / 2 + 2) - b.y + 2;
  const col = new Uint32Array(b.w * b.h), dep = new Float32Array(b.w * b.h).fill(-Infinity), wat = new Uint8Array(b.w * b.h);
  const planned = new Set(pieces.map(q => `${q.x},${q.y},${q.p}`));
  drawTrack(d, b, col, dep, wat, () => false, 0, (x, y, p) => planned.has(`${x},${y},${p}`));
  const [tr, tg, tb] = TINT[status] || TINT.red;
  for (let k = 0; k < col.length; k++) {
    if (dep[k] === -Infinity) continue;
    const c = col[k], r = c & 255, g = (c >> 8) & 255, bl = (c >> 16) & 255;
    const m = (a, t) => Math.round(a * (1 - MIXT) + t * MIXT);
    col[k] = (0xff000000 | (m(bl, tb) << 16) | (m(g, tg) << 8) | m(r, tr)) >>> 0;
  }
  return { w: b.w, h: b.h, ox: b.x, oy: b.y, col, dep };
}
