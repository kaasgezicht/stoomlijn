// Walls with their openings in the detailed style (PLAN §68, §75): sash and casement windows, doors, pointed windows, in brick,
// stone, whitewash or boards, with quoins, bands and a plinth. S: pixels a world unit. A building's front faces +x; its faces
// are f (front, +x), b (back), r (+y) and l (-y); u runs along a wall (y on front and back, x on the sides).
import { P, box, hash } from '../../render/voxel.js';
import { sash, gauged, skin, quoin } from './parts.js';

const T = 1;                                          // how thick a wall is drawn: no one sees further in
/** A number 0..n-1 from a seed: the small differences between one house and the next. */
export const pick = (seed, n, k = 0) => Math.floor(hash(seed * 7 + 3, k * 13 + 5) * n);
/** Which glass a window of a home has: when it goes dark (render/light.js). */
const homeGlass = r => (r < 0.22 ? 'glassD' : r < 0.6 ? 'glassE' : r < 0.94 ? 'glassL' : 'glass');

/** A casement of narrow lights with bars, in a wooden frame. */
function casement(u, z, d, S, { c, z0, w = 2.4, h = 2.4, paint = 'paintW', look = 0, glass = 'glass' }) {
  const x = Math.abs(u - c), half = w / 2, v = z - z0; if (x > half || v < 0 || v > h) return undefined;
  if (d < 0.3) return null;
  const fr = S >= 4 ? 0.25 : S >= 2 ? 0.3 : 0.5, n = Math.max(1, Math.round(w / 1.25)), l = ((u - c + half) / w * n) % 1 * w / n, near = Math.min(l, w / n - l);
  if (x > half - fr || v < fr || v > h - fr || (n > 1 && S >= 2 && near < fr / 2)) return paint;
  if (S >= 4 && Math.abs(v - h * 0.55) < 0.13) return paint;
  return S >= 4 && look !== 2 && x > half - fr - 0.4 ? 'blind' : glass;
}
/** A panelled or boarded door under a light, in its frame; w and h with the frame. */
function door(u, z, d, S, { c, z0 = 0, w = 2.4, h = 6.6, paint = 'paintG', light = true, plank = false, frame = 'paintW', glass = 'glass' }) {
  const x = Math.abs(u - c), half = w / 2, v = z - z0; if (x > half || v < 0 || v > h) return undefined;
  const fr = S >= 2 ? 0.3 : 0.5, sill = light ? h - 1.4 : h - fr;
  if (x > half - fr || v > h - fr) return d < 0.15 ? null : frame;
  if (light && v > sill) return v < sill + fr ? frame : d < 0.4 ? null : S >= 4 && x < 0.13 ? frame : glass;
  if (d < 0.4) return null;
  if (S >= 4 && !plank && v > sill * 0.5 && v < sill * 0.5 + 0.4 && u > c + half - fr - 0.4 && d < 0.6) return 'brass';
  if (plank) return S >= 2 && ((u + 40) % 0.75) < 0.25 && d < 0.65 ? null : paint;
  if (S >= 4 && d < 0.65 && Math.abs(x - (half - fr) / 2) < (half - fr) / 2 - 0.22 && ((v > 0.4 && v < sill * 0.42) || (v > sill * 0.54 && v < sill - 0.3))) return null;
  return paint;
}
/** A pointed window of a church, tracery in it. */
function pointed(u, z, d, S, { c, z0, w = 2.2, h = 4, glass = 'glass', paint = 'ashlar' }) {
  const x = Math.abs(u - c), half = w / 2, v = z - z0, top = r => h + Math.sqrt(Math.max(0, (w + r) ** 2 - (x + half) ** 2)) * 0.95, rim = S >= 2 ? 0.5 : 0.6;
  if (x > half + rim || v < -0.5 || v > top(rim) || (x > half && v > h && v > top(rim))) return undefined;
  if (x > half || v < 0 || v > top(0)) return paint;
  if (d < 0.4) return null;
  if (w > 1.5 && x < (S >= 4 ? 0.14 : 0.3)) return paint;
  if (S >= 4 && w > 1.5 && Math.abs(Math.hypot(x - half * 0.5, v - h) - half * 0.55) < 0.13 && v > h) return paint;
  return S >= 4 && v < h && ((v + 20) % 1) < 0.13 ? 'lead' : glass;
}
/** Any window at one pixel a unit: glass, a pale line at its left and over it; so small there is no room for more, and at night it is what shines. */
function tiny(u, z, { c, z0, w = 2, h = 3.6, paint = 'paintW', glass = 'glass' }) {
  const x = u - c, half = Math.max(1, w / 2), v = z - z0; if (Math.abs(x) > half || v < 0 || v > h) return undefined;
  return v > h - 0.5 || (w > 2.6 && Math.abs(x) < 0.3) ? paint : glass;
}
const KIND = { sash, case: casement, door, pointed };

/** What an opening and its surround look like at (u, z), d behind the wall's face; undefined where there is only wall. */
function opening(o, u, z, d, S) {
  if (Math.abs(u - o.c) > (o.w || 2) / 2 + 1.2 || z < o.z0 - 1 || z > o.z0 + (o.h || 3.6) + 4) return undefined;
  const m = S < 2 && o.t !== 'door' ? tiny(u, z, o) : KIND[o.t || 'sash'](u, z, d, S, o); if (m !== undefined) return m;
  if (o.head === 'gauged' && S >= 2) { const a = gauged(u, z, S, o, o.dark, o.pale); if (a) return a; }
  const x = Math.abs(u - o.c), half = (o.w || 2) / 2, top = o.z0 + (o.h || 3.6);
  if ((o.head === 'stone' || o.head === 'wood') && z > top && z < top + 0.8 && x < half + 0.5) return o.head === 'wood' ? 'oak' : 'ashlar';
  if (o.head === 'frame' && S >= 2 && x < half + 0.45 && z > o.z0 && z < top + 0.5) return 'ashlar';
  if (o.sill !== false && o.t !== 'door' && z < o.z0 && z > o.z0 - 0.5 && x < half + 0.4) return o.sill || 'ashlar';
  return undefined;
}

/**
 * The material of a building's walls. { x0, x1, y0, y1 }; kind (parts.js skin); on: { f, b, r, l } lists of openings; bands:
 * [[z0, z1, material]]; plinth: [height, material]; corner: the material of its quoins; extra(face, u, z): anything else.
 */
export function wallOf(S, { x0, x1, y0, y1, kind, on = {}, bands = [], plinth = [1.4, 'wallB'], corner = null, extra = null, seed = 0, home = true }) {
  let k = 0; const dress = o => { const r = hash(seed * 11 + 5, ++k * 7); return { look: Math.floor(r * 30) % 3, glass: home ? homeGlass(hash(seed * 5 + 1, k * 17)) : 'glass', ...o }; };
  const faces = Object.fromEntries(['f', 'r', 'b', 'l'].map(q => [q, (on[q] || []).map(dress)]));
  return (X, Y, Z) => {
    const dF = x1 - X, dB = X - x0, dR = y1 - Y, dL = Y - y0, d = Math.min(dF, dB, dR, dL); if (d > T) return plinth[1];
    const q = d === dF ? 'f' : d === dR ? 'r' : d === dB ? 'b' : 'l', side = q === 'r' || q === 'l', u = side ? X : Y;
    for (const o of faces[q]) { const m = opening(o, u, Z, d, S); if (m !== undefined) return m; }
    if (extra) { const m = extra(q, u, Z, d); if (m !== undefined) return m; }
    if (Z < plinth[0]) return plinth[1];
    if (corner && S >= 2) { const a = side ? Math.min(dF, dB) : Math.min(dR, dL); if (quoin(a, Z + (side ? 1.25 : 0))) return corner; }
    for (const [a, b, m] of bands) if (Z > a && Z < b && (S >= 4 || b - a > 0.4)) return typeof m === 'function' ? m(u) : m;
    return skin(kind, u, Z, S);
  };
}
/** Four walls up to z1, with their foundation, of material m (wallOf). */
export const shell = ({ x0, x1, y0, y1, z0 = 0, z1, foot = -9 }, m) => [box(x1 - T, x1, y0, y1, z0, z1, m), box(x0, x0 + T, y0, y1, z0, z1, m), box(x0 + T, x1 - T, y1 - T, y1, z0, z1, m), box(x0 + T, x1 - T, y0, y0 + T, z0, z1, m), ...(foot < 0 && z0 <= 0 ? [box(x0, x1, y0, y1, foot, 0.2, 'wallB')] : []), box(x0 + T, x1 - T, y0 + T, y1 - T, z1 - 0.5, z1, 'lead')];
/** The gable ends under a roof with its ridge along `axis`: triangles from the eaves z0 to z1. ends: which of them. */
export function gables({ x0, x1, y0, y1 }, z0, z1, m, axis = 'y', ends = [0, 1]) {
  const Y = axis === 'y', [a, b, p, q] = Y ? [x0, x1, y0, y1] : [y0, y1, x0, x1], c = (a + b) / 2, k = (z1 - z0) / ((b - a) / 2);
  return ends.map(e => { const l0 = e ? q - T : p, l1 = e ? q : p + T, n = e ? 1 : -1; return P(Y ? [a, l0, z0, b, l1, z1] : [l0, a, z0, l1, b, z1], (X, Yy, Z) => Z <= z1 - Math.abs((Y ? X : Yy) - c) * k, m, () => (Y ? [0, n, 0] : [n, 0, 0])); });
}
/** Carved boards along the edge of a gable at l (its outer face): scalloped, with a finial. axis: that of the ridge. */
export function bargeboard(axis, c, hw, l, z0, z1, S, { m = 'paintW', plain = false, out = 1 } = {}) {
  const k = (z1 - z0) / hw, a = Math.min(l, l + 0.4 * out), b = Math.max(l, l + 0.4 * out), Y = axis === 'y', deep = u => (S >= 4 && !plain ? 0.65 + 0.45 * Math.abs(Math.sin(u * Math.PI / 1.1)) : plain ? 0.7 : 1);
  return [P(Y ? [c - hw, a, z0 - 1, c + hw, b, z1] : [a, c - hw, z0 - 1, b, c + hw, z1], (X, Yy, Z) => { const u = Math.abs((Y ? X : Yy) - c), t = z1 - u * k - Z; return t > 0 && t < deep(u); }, m, () => (Y ? [0, out, 0] : [out, 0, 0])),
    ...(S >= 2 && !plain ? [Y ? box(c - 0.16, c + 0.16, a, b, z1 - 1.8, z1 + 1.5, m) : box(a, b, c - 0.16, c + 0.16, z1 - 1.8, z1 + 1.5, m)] : [])];
}
/** A gutter under the eaves along `axis` and a pipe down the wall at its end. */
export const gutter = (axis, u, a, b, z, S, pipe = null) => (S < 2 ? [] : [axis === 'y' ? box(u - 0.2, u + 0.2, a, b, z - 0.4, z, 'castI') : box(a, b, u - 0.2, u + 0.2, z - 0.4, z, 'castI'), ...(pipe ? [box(pipe[0] - 0.15, pipe[0] + 0.15, pipe[1] - 0.15, pipe[1] + 0.15, 0.3, z - 0.2, 'castI')] : [])]);
