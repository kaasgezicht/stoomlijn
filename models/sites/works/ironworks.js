// The ironworks (PLAN §25, §46, §77): the blast furnace on its columns, three hot-blast stoves, the skip's incline, the casting house
// with its sand beds, the blowing engine's house, the rolling mill under north lights, two chimneys. Moving parts: models/bulk/.
import { P, box, bar, both, cone, cylZ, cylX, hash, hall, vent, chimney, sign, heap, barrel, wallLamp, flywheel, thin, win } from './parts.js';
import { bricks, skin, slates } from '../parts.js';
import { shell, wallOf } from '../walls.js';
import { cylY } from '../../locos/motion.js';
import { WORKS } from '../../bulk/layout.js';

const { x: bx, y: by } = WORKS.furnace, K = WORKS.skip, TOP = WORKS.throat;
/** Riveted plates round (x, y): courses with a seam each, upright seams that jump, rust below the seams. */
const plates = (S, x, y, m, h = 4.4, n = 7) => (X, Y, Z) => { const r = Math.floor((Z + 40) / h), v = (Z + 40) - r * h, a = ((Math.atan2(Y - y, X - x) / (2 * Math.PI) + 1.5 + (r & 1) / (2 * n)) * n) % 1; if (S < 2) return v < 0.5 ? `${m}D` : m; if (v < (S >= 4 ? 0.3 : 0.5)) return `${m}D`; return S >= 4 && a < 0.03 ? `${m}D` : m; };
const round = (X0, Y0) => (X, Y) => [X - X0, Y - Y0, 0];
/** A round gallery with a rail. */
const gallery = (S, x, y, r, z, h = 2.8) => { const out = [cylZ(x, y, r, z - 0.6, z, 'castI')]; if (S >= 2) { const t = S >= 4 ? 0.25 : 0.5; out.push(P([x - r, y - r, z, x + r, y + r, z + h], (X, Y, Z) => { const d = Math.hypot(X - x, Y - y), a = ((Math.atan2(Y - y, X - x) + 9) * r) % 2.4; return d <= r && d > r - t && (Z > z + h - t || Math.abs(Z - z - h / 2) < t / 2 || a < t); }, 'castI', round(x, y))); } return out; };

export function furnace(S) {
  const out = [], H1 = 14, H2 = 37, R1 = 8.6, R2 = 5.8, rAt = z => R1 + (R2 - R1) * (z - H1) / (H2 - H1), m = plates(S, bx, by, 'oxide');
  out.push(cylZ(bx, by, 10.2, -2, 0.9, 'wallB'), cone(bx, by, 0, H1, 6.4, 6.8, (X, Y, Z) => (Math.abs(((Z + 0.3) % 3.4) - 0.3) < 0.25 && S >= 2 ? 'castI' : skin('red', Math.atan2(Y - by, X - bx) * 6.4, Z, S))));
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, x = bx + 8.8 * Math.cos(a), y = by + 8.8 * Math.sin(a); out.push(cylZ(x, y, thin(S, 0.6), 0, H1, 'paintG'), ...(S >= 2 ? [cylZ(x, y, 1.05, 0.8, 1.9, 'paintG'), cylZ(x, y, 1, H1 - 1.2, H1, 'paintG')] : [])); }
  // the blast main round the hearth and its tuyeres, the taphole's arch to the front
  out.push(P([bx - 9, by - 9, 7.6, bx + 9, by + 9, 10.4], (X, Y, Z) => (Math.hypot(X - bx, Y - by) - 7.9) ** 2 + (Z - 9) ** 2 < 1.1, 'steelg', (X, Y, Z) => { const d = Math.hypot(X - bx, Y - by) || 1, q = d - 7.9; return [(X - bx) / d * q, (Y - by) / d * q, Z - 9]; }));
  if (S >= 2) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; out.push(bar([bx + 7.8 * Math.cos(a), by + 7.8 * Math.sin(a), 8.4], [bx + 6.2 * Math.cos(a), by + 6.2 * Math.sin(a), 4.6], 0.5, 'steelg')); }
  out.push(box(bx - 1.8, bx + 1.8, by + 5.4, by + 7.2, 0, 4.6, (X, Y, Z) => (Math.abs(X - bx) < 1 && Z < 3 ? (Z < 1.4 ? 'fire' : 'soot') : 'ashlar')), cylZ(bx, by, 9.4, H1 - 0.2, H1 + 1.4, 'castI'));
  out.push(P([bx - R1, by - R1, H1 + 1, bx + R1, by + R1, H2], (X, Y, Z) => Math.hypot(X - bx, Y - by) <= rAt(Z), m, round(bx, by)), ...[H1 + 5, H1 + 12, H1 + 19].map(z => cylZ(bx, by, rAt(z) + 0.35, z, z + 0.7, 'castI')), ...gallery(S, bx, by, 8.8, H2 + 0.6));
  if (S >= 2) for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; out.push(bar([bx + 8.2 * Math.cos(a), by + 8.2 * Math.sin(a), H2], [bx + 6 * Math.cos(a), by + 6 * Math.sin(a), H2 - 3], thin(S, 0.2), 'castI')); }
  // the throat: open on top, the flames stand in it; the gas pipe that goes down to the stoves
  out.push(P([bx - 5, by - 5, H2, bx + 5, by + 5, TOP], (X, Y, Z) => { const d = Math.hypot(X - bx, Y - by); return d < 5 && (d > 3.7 || Z < TOP - 4); }, (X, Y, Z) => (Z > TOP - 0.8 ? 'castI' : Math.hypot(X - bx, Y - by) < 4 ? 'soot' : m(X, Y, Z)), (X, Y, Z, e) => (Z > TOP - e ? [0, 0, 1] : Math.hypot(X - bx, Y - by) < 4.1 ? [bx - X, by - Y, 0] : [X - bx, Y - by, 0])));
  out.push(bar([bx - 4, by - 3.6, H2 + 4], [bx - 10.4, by - 6.4, H2 + 6], 1.4, 'steelg'), bar([bx - 10.4, by - 6.4, H2 + 6], [bx - 10.4, by - 6.4, 20], 1.4, 'steelg'), cylZ(bx - 10.4, by - 6.4, 2.8, 14, 22, (X, Y, Z) => (((Z + 1) % 4) < 0.4 ? 'castI' : 'steelg')), cone(bx - 10.4, by - 6.4, 9, 14, 0.8, 2.8, 'steelg'), ...[-1.9, 1.9].map(d => box(bx - 10.8 + d, bx - 10.2 + d, by - 6.7, by - 6.1, 0, 14, 'castI')));
  return out;
}

export function stoves(S) {
  const out = [], y = -23.4, H = 33, m = plates(S, 0, 0, 'steelg', 5.2, 5); out.push(box(-77.6, -40.6, y - 6.2, y + 6.2, -2, 1.2, (X, Y, Z) => (Z > 0.7 ? 'ashlar' : 'wallR')));
  [-71, -59, -47].forEach((x, n) => {
    out.push(cylZ(x, y, 5, 1, H, (X, Y, Z) => m(X - x, Y - y, Z + n * 1.7)), P([x - 5, y - 5, H, x + 5, y + 5, H + 4.4], (X, Y, Z) => ((X - x) / 5) ** 2 + ((Y - y) / 5) ** 2 + ((Z - H) / 4.4) ** 2 <= 1, 'steelg', (X, Y, Z) => [(X - x) / 25, (Y - y) / 25, (Z - H) / 19.4]), cylZ(x, y, 5.3, H - 0.7, H, 'castI'), cylZ(x, y, 5.4, 1, 2, 'castI'), cylZ(x, y, 1, H + 3.6, H + 5.6, 'castI'));
    out.push(cylY(x, 5.4, 1.5, y + 4, y + 5.8, 'castI'), ...(S >= 2 ? [cylY(x, 5.4, 1, y + 5.7, y + 5.9, 'brass'), box(x - 0.2, x + 0.2, y + 5, y + 5.4, 7, 11, 'castI')] : []));
    if (S >= 4) { for (const d of [-3.1, -2.1]) out.push(box(x + d, x + d + 0.25, y + 4.1, y + 4.5, 2, H, 'castI')); for (let z = 2.6; z < H; z += 1) out.push(box(x - 3.1, x - 1.9, y + 4.2, y + 4.5, z, z + 0.25, 'castI')); }
  });
  // the hot blast main along their feet, over to the furnace; a footway between their tops
  out.push(cylX(y + 6.2, 12, 1.3, -74, -37, (X) => (S >= 2 && ((X + 90) % 6) < 0.5 ? 'castI' : 'steelg')), ...[-71, -59, -47].map(x => bar([x, y + 4.6, 12], [x, y + 6.2, 12], 1, 'steelg')), ...[-65, -53, -41].map(x => box(x - 0.4, x + 0.4, y + 5.8, y + 6.6, 0, 11, 'castI')), bar([-37, y + 6.2, 12], [-35.6, by, 9], 1.2, 'steelg'));
  out.push(box(-72, -46, y - 1, y + 1, H + 0.6, H + 1, 'castI')); if (S >= 2) { const t = thin(S, 0.12); out.push(box(-72, -46, y + 1 - t, y + 1 + t, H + 3.4, H + 3.4 + 2 * t, 'castI')); for (let x = -65.6; x < -46; x += 2.4) out.push(box(x, x + 2 * t, y + 1 - t, y + 1 + t, H + 0.8, H + 3.5, 'castI')); }
  return out;
}

/** The skip's incline: two lattice girders with rails on them, on trestles of iron, the pit at its foot. */
export function hoist(S) {
  const out = [], k = (K.z1 - K.z0) / (K.x1 - K.x0), zAt = x => K.z0 + k * (x - K.x0), w = thin(S, 0.2), x0 = K.x1 - 1, x1 = K.x0 + 2.4, D = 3;
  for (const d of [-1.7, 1.7]) out.push(P([x0, by + d - w, -1, x1, by + d + w, K.z1 + 2], (X, Y, Z) => { const v = zAt(X) - Z; if (Z < 0 || v < -0.4 || v > D) return false; if (v < 0.5 || v > D - 0.5) return true; const u = ((X + 90) * 1.5 % 3) / 3, q = (v - 0.5) / (D - 1); return Math.abs(u - q) < (S >= 4 ? 0.14 : 0.2) || Math.abs(1 - u - q) < (S >= 4 ? 0.14 : 0.2); }, 'steelg', () => [0, 1, 0]), P([x0, by + d - 0.35, 0, x1, by + d + 0.35, K.z1 + 2], (X, Y, Z) => { const v = Z - zAt(X); return v >= -0.4 && v < 0.5; }, 'castI', () => [k, 0, -1].map(q => -q)));
  for (let x = x0 + 1; x < x1 - 3; x += S >= 2 ? 2.4 : 5) out.push(box(x - 0.25, x + 0.25, by - 1.7, by + 1.7, zAt(x) - 0.9, zAt(x) - 0.4, 'castI'));
  for (const x of [K.x0 - 9, K.x0 - 19]) { const z = zAt(x) - D; for (const d of [-1, 1]) out.push(bar([x, by + d * 1.7, z], [x, by + d * 3.6, -0.5], 0.55, 'steelg'), box(x - 1, x + 1, by + d * 3.6 - 1, by + d * 3.6 + 1, -1, 0.9, 'ashlar')); for (const f of [0.35, 0.7]) out.push(box(x - 0.3, x + 0.3, by - 3.2 + f, by + 3.2 - f, z * f - 0.3, z * f + 0.3, 'castI')); if (z > 12) out.push(bar([x + 0.4, by - 2.9, z * 0.35], [x + 0.4, by + 2.2, z * 0.7], w, 'castI')); }
  return [...out, box(K.x0 - 3.6, K.x0 + 5, by - 4, by + 4, -1.4, 1.8, (X, Y, Z) => (Z > 0.7 && Math.abs(X - K.x0 - 0.7) < 3.4 && Math.abs(Y - by) < 3 ? null : Math.abs(X - K.x0 - 0.7) < 3.4 && Math.abs(Y - by) < 3 ? 'soot' : 'wallB'))];
}

/** The casting house, open in arches to the yard and to the furnace: sand beds with pigs of iron, a louvred ridge. */
export function castHouse(S) {
  const b = { x0: -59, x1: -36.6, y0: -13.4, y1: -1.2 }, H = 10, R = 5, yc = (b.y0 + b.y1) / 2, arch = (u, z, w, top) => Math.abs(u) < w && z > 0 && z < top - (u / w) ** 2 * 2.6, bays = [-55, -47.8, -40.6];
  const open = (X, Y, Z) => (Y > b.y1 - 1.2 && X < b.x1 - 0.8 && bays.some(c => arch(X - c, Z, 2.8, 8))) || (X > b.x1 - 1.2 && arch(Y - yc, Z, 4.6, 8.8)), rim = (q, u, z) => { if (q === 'r' && bays.some(c => arch(u - c, z, 3.5, 9))) return S >= 4 && ((u * 1.3 + z + 60) % 1.2) < 0.3 ? 'wallR' : 'ashlar'; if (q === 'f' && arch(u - yc, z, 5.3, 9.8)) return 'ashlar'; return undefined; };
  const out = hall(S, { ...b, H, R, open, extra: rim, corner: 'ashlar', bands: [[H - 0.5, H, 'ashlar']], on: { b: [win(-9.6, 3, 2.4, 5), win(-5, 3, 2.4, 5)] } });
  out.push(box(b.x0 + 1, b.x1 - 0.6, b.y0 + 1, b.y1 - 1, -1, 0.7, 'sawdust')); for (let x = b.x0 + 2; x < b.x1 - 3; x += 1.6) for (const y of [b.y1 - 5.4, b.y1 - 3]) out.push(box(x, x + 0.8, y, y + 1.8, 0.6, 1.4, 'castI'));
  return [...out, ...vent(S, -55, -41, yc, H + R + 0.4, 1.6, 2.2), ...wallLamp(S, -51.4, b.y1, 7)];
}

/** The blowing engine's house: tall windows, the beam's end and its rod in the gable, the wheel in its slot. */
export function engine(S) {
  const b = { x0: 14.6, x1: 39.4, y0: -31, y1: -19.4 }, H = 18, R = 6.6, yc = (b.y0 + b.y1) / 2, w = c => win(c, 3.6, 3.2, 10.4);
  const eye = (q, u, z) => { if (q !== 'f' && q !== 'b') return undefined; const r = Math.hypot(u - yc, z - H - 1.6); return r > 1.7 ? undefined : r > 1.2 ? 'ashlar' : 'glass'; };
  return [...hall(S, { ...b, H, R, kind: 'yellow', extra: eye, corner: null, piers: [15.2, 23.2, 30.8, 38.8], bands: [[H - 2.4, H - 1.8, 'wallR'], [2.6, 3.1, 'wallR'], [H - 0.6, H, 'ashlar']], on: { r: [w(19.2), w(27), w(34.8)], f: [win(-28, 3.6, 2.6, 9), win(-22.4, 3.6, 2.6, 9)], b: [win(-28, 3.6, 2.6, 9), win(-22.4, 3.6, 2.6, 9)] } }), ...vent(S, 20, 34, yc, H + R + 0.4),
    cylX(yc, 7, 1.2, 5, b.x0 + 0.5, 'steelg'), bar([5, yc, 7], [5, yc, 0], 1.2, 'steelg'), ...barrel(S, 41, b.y1 + 0.4)];
}

/** The rolling mill: a saw-toothed roof, its glass to one side, great doors, the name on its wall. */
export function mill(S) {
  const b = { x0: 45.4, x1: 77.6, y0: -19.4, y1: -3 }, H = 11.4, n = 4, w = (b.x1 - b.x0) / n, h = 6, out = [];
  const tooth = X => { const u = ((X - b.x0) / w) % 1; return u < 0.84 ? u / 0.84 * h : (1 - u) / 0.16 * h; };
  const wall = wallOf(S, { ...b, kind: 'red', home: false, corner: null, plinth: [1.6, 'wallB'], bands: [[2.4, 2.9, 'wallY'], [H - 1, H - 0.4, 'wallY']], on: { r: [win(49.4, 3.6, 3.2, 5), win(73.6, 3.6, 3.2, 5), win(57.4, 3.6, 3.2, 5), { t: 'door', c: 65.6, w: 6, h: 8.2, paint: 'paintG', plank: true, light: false }], f: [-16, -11.2, -6.4].map(c => win(c, 3.6, 3, 5)), b: [-16, -11.2, -6.4].map(c => win(c, 3.6, 3, 5)) } });
  out.push(...shell({ ...b, z1: H, foot: -2 }, wall)); for (const y of [b.y0, b.y1 - 1]) out.push(P([b.x0, y, H, b.x1, y + 1, H + h], (X, Y, Z) => Z - H < tooth(X), (X, Y, Z) => (tooth(X) - Z + H < 0.8 ? 'ashlar' : bricks(X, Z, S)), () => [0, y === b.y0 ? -1 : 1, 0]));
  out.push(P([b.x0 - 0.2, b.y0 + 0.6, H, b.x1 + 0.2, b.y1 - 0.6, H + h + 0.4], (X, Y, Z) => { const t = tooth(Math.min(b.x1 - 0.01, Math.max(b.x0, X))) + 0.1; return Z - H <= t && Z - H > t - 2.4; }, (X, Y, Z) => { const u = ((X - b.x0) / w) % 1; if (u >= 0.82) { const v = (Y + 60) % 1.8; return Z - H < 0.8 || Z - H > h - 0.7 || v < (S >= 4 ? 0.25 : S >= 2 ? 0.5 : 0.4) ? 'paintW' : 'glass'; } return slates(Y, (0.84 - u) * w * 1.2, S); }, (X) => (((X - b.x0) / w) % 1 < 0.83 ? [-h / (0.84 * w), 0, 1] : [1, 0, 0.25])));
  for (const x of [0, 1, 2, 3, 4].map(k => b.x0 + k * w)) out.push(box(x - 0.6, x + 0.6, b.y1, b.y1 + 0.45, 0, H, (X, Y, Z) => (Z < 1.6 ? 'wallB' : Z > H - 0.8 ? 'ashlar' : bricks(X, Z, S))));
  return [...out, sign(S, 'IRONWORKS', 61.4, b.y1 + 0.46, 11.6, 0.5, { bg: 'paintB', fg: 'paintW' }), ...wallLamp(S, 69.6, b.y1 + 0.1, 9), box(70.8, 76.4, b.y1 + 0.6, b.y1 + 2.4, 0, 1.6, (X, Y, Z) => (S >= 2 && ((Z + 0.01) % 0.8) < 0.3 ? 'soot' : 'steelg'))];
}
export const stackA = S => chimney(S, 58, -26, 3.2, 61.6, { base: 11 });
export const stackB = S => chimney(S, 71, -26, 2.8, 51.6, { base: 11 });
