// The train shed (PLAN §35, §76): iron ribs over spans of 1 to 3 tiles, glass between them, a glazed screen at both ends,
// lattice girders and columns along the sides. One tile along x, the span's middle at y 0, origin at rail height. The glass
// is a sprite of its own that only tints what is under it (render/stations.js), so the trains stay in view.
import { P, box } from '../../render/voxel.js';
import { OVER, bracket, column, FLOOR as F, both } from './base.js';

const SPRING = 23;                                     // where the arches start: clear of the engines' chimneys
const rise = w => 3 + w * 3;
/** Height of the arch at y over a span of w tiles, and the way it faces. */
const arch = (y, w) => SPRING + rise(w) * Math.sqrt(Math.max(0, 1 - (y / (w * 8)) ** 2));
const normal = w => (X, Y, Z) => [0, Y / (w * 8) ** 2, Math.max(0.02, Z - SPRING) / rise(w) ** 2];
const web = (u, v, S, p = 1.6) => S < 4 || Math.abs(((u + v + 80) % p) - p / 2) < 0.16 || Math.abs(((u - v + 80) % p) - p / 2) < 0.16;      // the lattice between two flanges

/** A tile of the roof: the rib at its -x end, purlins, glazing bars, the smoke vent along the crown. */
export function rib(S, w) {
  const h = w * 8, top = SPRING + rise(w), t = S >= 4 ? 0.13 : 0.25, over = (f, r = t, up = 0.5) => P([-OVER, f * h - r, arch(f * h, w) - 0.6, OVER, f * h + r, arch(f * h, w) + up], (X, Y, Z) => Math.abs(Z - arch(Y, w)) < up, 'paintG', normal(w));
  const deep = y => (S < 2 ? 0.7 : 1.7) + 1.5 * Math.abs(y / h) ** 3;
  const out = [P([-8, -h, SPRING, -8 + (S >= 4 ? 0.5 : 0.6), h, top + 0.6], (X, Y, Z) => { const a = arch(Y, w), d = a + 0.5 - Z; if (d < 0 || d > deep(Y)) return false; return d < 0.55 || d > deep(Y) - 0.45 || (S >= 2 && web(Y, d, S)); }, 'paintG', (X, Y, Z, e) => (X < -8 + e ? [-1, 0, 0] : arch(Y, w) + 0.5 - Z < 0.4 ? normal(w)(X, Y, Z) : [1, 0, 0]))];
  for (const f of [-0.86, -0.62, -0.32, 0.32, 0.62, 0.86]) if (S >= 2 || Math.abs(f) === 0.62) out.push(over(f));
  if (S >= 2) for (let x = -8 + 16 / (S >= 4 ? 6 : 3); x < 7.9; x += 16 / (S >= 4 ? 6 : 3)) out.push(P([x - t * 0.7, -h, SPRING, x + t * 0.7, h, top + 0.3], (X, Y, Z) => { const d = arch(Y, w) + 0.25 - Z; return d > 0 && d < 0.3 + 1.2 * Math.abs(Y / h) ** 6; }, 'paintGo', normal(w)));
  // the vent: louvred sides under a little lead roof
  out.push(...both(d => [box(-OVER, OVER, d * 1.5 - 0.2, d * 1.5 + 0.2, top - 0.3, top + 1.5, (X) => (S >= 2 && ((X + 40) % (S >= 4 ? 1 : 2)) < 0.4 ? 'soot' : 'paintG'))]), P([-OVER, -2.1, top + 1.4, OVER, 2.1, top + 2.5], (X, Y, Z) => Z <= top + 2.4 - Math.abs(Y) * 0.4, (X) => (S >= 2 && ((X + 40) % 4) < 0.3 ? 'leadL' : 'lead'), (X, Y) => [0, Math.sign(Y) * 0.4, 1]));
  return out;
}
export const glass = (S, w) => [P([-OVER, -w * 8, SPRING, OVER, w * 8, SPRING + rise(w)], (X, Y, Z) => { const t = arch(Y, w); return Z <= t && Z > t - (S >= 4 ? 0.5 : 1) - 1.2 * Math.abs(Y / w / 8) ** 6; }, 'pane', normal(w))];
/** The screen that closes an end: glass in the arch above the trains; and its bars, a fan of them, with a toothed foot. */
export const screen = (S, w) => [P([-8, -w * 8, SPRING - 0.6, -7.5, w * 8, SPRING + rise(w)], (X, Y, Z) => Z <= arch(Y, w), 'pane', () => [-1, 0, 0])];
export function bars(S, w) {
  const h = w * 8, r = rise(w), t = S >= 4 ? 0.14 : S >= 2 ? 0.25 : 0.4;
  return [P([-8.3, -h, SPRING - 2, -7.6, h, SPRING + r + 1], (X, Y, Z) => {
    const a = arch(Y, w), v = Z - SPRING; if (Z > a + 0.9) return false;
    if (Z > a - 0.5) return true; if (v < 0) return v > -0.9 || (S >= 2 ? v > -1.3 - 0.5 * (1 - Math.abs((((Y + 80) % 1.2) / 1.2) - 0.5) * 2) : v > -1.6);
    if (X < -8.1) return false; const p = Math.hypot(Y / h, v / r), k = (Math.atan2(v / r, Y / h) / Math.PI * 4 * w * 2 + 0.5) % 1;
    return Math.abs(p - 0.62) * r < t || (S >= 2 && Math.abs(p - 0.3) * r < t) || (p > (S >= 4 ? 0.3 : 0.62) && Math.abs(k - 0.5) * Math.PI * Math.hypot(Y, v) / (8 * w) < t);
  }, (X, Y, Z) => (Z > arch(Y, w) - 0.1 || Z < SPRING - 0.9 ? 'paintW' : 'paintG'), () => [-1, 0, 0])];
}
/** The gutter girder between two spans or along an outer side, with or without its column. */
export const girder = (S, post) => [
  P([-OVER, -0.4, SPRING - 3, OVER, 0.4, SPRING - 0.4], (X, Y, Z) => Z > SPRING - 1 || Z < SPRING - 2.5 || S < 2 || web(X, Z, S), 'paintG', () => [0, 1, 0]), box(-OVER, OVER, -1.1, 1.1, SPRING - 0.6, SPRING + 0.4, (X, Y, Z) => (Z > SPRING + 0.2 && Math.abs(Y) < 0.7 ? 'lead' : 'paintG')),
  ...(post ? [...column(S, -7.5, 0, -1.5, SPRING - 0.6, 'paintG', S >= 4 ? 0.55 : 0.7), box(-8.3, -6.7, -0.8, 0.8, -1.5, F + 1.2, 'paintG'), bracket(S, 'x', -7.5, 0, SPRING - 2.6, 4.4, 1), bracket(S, 'x', -7.5, 0, SPRING - 2.6, 4.4, -1)] : [])];
