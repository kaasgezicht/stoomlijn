// The travelling gantry crane of the wood stations in the detailed style (PLAN §23, §78): riveted lattice girders on two A-frames that
// run on rails, a steam winch on its trolley, a grab of curved tines, the runway. Sizes and frame: gantry.js. S: pixels a unit.
import { P, box, cylX, cylZ, sph, cone } from '../../render/voxel.js';
import { words } from '../stations/base.js';
import { FRONT_Y, GIRDER_Z, GIRDER_H, TROLLEY_Z, BUNDLE_H, backY, bar, post } from './gantry.js';

const M = 'paintM', two = f => [-1, 1].flatMap(f), thin = (S, r) => Math.max(r, S >= 4 ? 0.14 : S >= 2 ? 0.25 : 0.4);
const every = (v, n, w) => ((v % n) + n) % n < w;

/** A lattice girder along y at x: two chords of angle iron with rivets, crossed bars between posts. */
function girder(S, x, y0, y1) {
  const z0 = GIRDER_Z, z1 = GIRDER_Z + GIRDER_H, c = S >= 4 ? 0.75 : 0.9, w = S >= 4 ? 0.13 : S >= 2 ? 0.18 : 0.22;
  return [P([x - 0.5, y0, z0, x + 0.5, y1, z1], null, (X, Y, Z) => {
    if (Z < z0 + c || Z > z1 - c) return S >= 4 && every(Y, 1, 0.25) && Math.abs(Z < z0 + c ? Z - z0 - 0.38 : z1 - 0.38 - Z) < 0.13 ? 'rivet' : M;
    if (every(Y - y0, GIRDER_H, S >= 4 ? 0.4 : 0.6)) return M;
    const u = (((Y - y0 - Z + z0) / GIRDER_H) % 1 + 1) % 1, v = (((Y - y0 + Z - z0) / GIRDER_H) % 1 + 1) % 1; return Math.min(u, 1 - u) < w * 0.7 || Math.min(v, 1 - v) < w * 0.7 ? M : null;
  }), ...(S >= 2 ? [z0, z1 - 0.3].map(z => box(x - 0.8, x + 0.8, y0, y1, z, z + 0.3, M)) : [])];
}

/** A small flanged wheel on the runway's rail. */
const truckWheel = (S, x, y, r) => [P([x - r, y - 0.5, 0.9, x + r, y + 0.5, 0.9 + 2 * r], (X, Y, Z) => Math.hypot(X - x, Z - 0.9 - r) < r, (X, Y, Z) => { const d = Math.hypot(X - x, Z - 0.9 - r); return S >= 2 && d > r - 0.35 ? 'bright' : d < 0.45 ? 'brass' : 'castI'; }, () => [0, 1, 0])];

/** One end of the bridge: an A-frame with cross bars, gussets, and its truck on two wheels. */
function legs(S, y) {
  const out = [], top = GIRDER_Z + 0.5, at = z => 7.6 - 4.3 * (z - 3.4) / (top - 3.4), t = thin(S, 0.22);
  for (const s of [-1, 1]) out.push(post([s * 3.3, y, top], [s * 7.6, y, 3.4], S >= 4 ? 0.75 : 0.8, (u, v, Z) => (S >= 4 && every(Z, 1.25, 0.25) && Math.max(Math.abs(u), Math.abs(v)) > 0.5 && Math.min(Math.abs(u), Math.abs(v)) < 0.13 ? 'rivet' : M)));
  for (const z of [14, 25]) out.push(box(-at(z), at(z), y - 0.4, y + 0.4, z - 0.5, z + 0.5, M));
  for (const [a, b] of [[4.6, 13.4], [14.6, 24.4], [25.6, 35]]) for (const s of [-1, 1]) out.push(bar([s * at(a), y, a], [-s * at(b), y, b], t, 'castI'));
  if (S >= 2) for (const z of [14, 25]) for (const s of [-1, 1]) out.push(P([s * at(z) - 1.5, y - 0.55, z - 1.5, s * at(z) + 1.5, y + 0.55, z + 1.5], (X, Y, Z) => Math.abs(X - s * at(z)) + Math.abs(Z - z) < 1.5, (X, Y, Z) => (S >= 4 && Math.abs(Math.abs(X - s * at(z)) - 0.6) < 0.14 && Math.abs(Z - z) < 0.14 ? 'rivet' : M)));
  out.push(box(-9.4, 9.4, y - 1.1, y + 1.1, 2.6, 4.6, (X, Y, Z) => (S >= 4 && Math.abs(Z - 3.6) < 0.7 && Math.abs(X) < 5 ? 'lakeD' : M)));
  for (const s of [-1, 1]) out.push(box(s * 9.5 - 0.4, s * 9.5 + 0.4, y - 1.3, y + 1.3, 1.6, 4.8, 'oak'), ...truckWheel(S, s * 6.2, y, 1.6), box(s * 6.2 - 0.9, s * 6.2 + 0.9, y - 1.2, y + 1.2, 2.2, 3.4, 'castI'));
  return out;
}

/** The travelling bridge for a yard of `rows` rows behind the track. */
export function gantryBridge(S, rows) {
  const yb = backY(rows), out = [], y0 = yb - 1.6, y1 = FRONT_Y + 1.6, yc = Math.round((yb + FRONT_Y) * 2) / 4, H = GIRDER_Z + GIRDER_H, t = thin(S, 0.14), say = words(S, 'STOOMLIJN  5 T', 0.25);
  for (const x of [-3.3, 3.3]) out.push(...girder(S, x, y0, y1));
  for (const y of [FRONT_Y, yb]) {
    out.push(box(-3.4, 3.4, y - 0.8, y + 0.8, GIRDER_Z - 1, GIRDER_Z + 0.6, M), ...legs(S, y));
    for (const x of [-3.3, 3.3]) out.push(P([x - 0.6, y - 1.6, GIRDER_Z, x + 0.6, y + 1.6, H], null, (X, Y, Z) => (S >= 4 && every(Z, 1, 0.25) && Math.abs(Math.abs(Y - y) - 1.3) < 0.14 ? 'rivet' : M)));      // plates over the legs
    for (const s of [-1, 1]) { const d = y === yb ? 1 : -1; for (const x of [-3.3, 3.3]) out.push(bar([x, y, GIRDER_Z - 5], [x, y + d * 5, GIRDER_Z + 0.4], thin(S, 0.3), M)); if (s > 0) break; }
  }
  // rails for the trolley, and where it must stop
  for (const x of [-3.3, 3.3]) out.push(box(x - 0.3, x + 0.3, y0, y1, H, H + (S >= 4 ? 0.25 : 0.5), 'bright'), ...[y0, y1 - 0.8].map(y => box(x - 0.6, x + 0.6, y, y + 0.8, H, H + 1.4, 'verm')));
  // its plate on both sides, under the footway
  if (S >= 2) for (const s of [-1, 1]) out.push(box(Math.min(s * 3.8, s * 4.2), Math.max(s * 3.8, s * 4.2), yc - 8.6, yc + 8.6, GIRDER_Z + 1.4, GIRDER_Z + 3.6, (X, Y, Z) => (S >= 4 && say(-s * (Y - yc), Z - GIRDER_Z - 2.375) ? 'gilt' : Math.min(8.6 - Math.abs(Y - yc), Z - GIRDER_Z - 1.4, GIRDER_Z + 3.6 - Z) < (S >= 4 ? 0.25 : 0.4) ? 'gilt' : 'soot')));
  // a footway of planks on brackets with its rail, a ladder up the back legs
  out.push(box(4, 5.9, yb, FRONT_Y, H - 0.7, H, (X, Y) => (S >= 2 && every(Y, 1, S >= 4 ? 0.25 : 0.5) ? 'timberD' : 'timberL')));
  for (let y = yb + 1; y < FRONT_Y; y += 5) out.push(bar([3.8, y, H - 3.4], [5.7, y, H - 0.7], t, 'castI'), box(5.6, 5.6 + 2 * t, y - t, y + t, H, H + 3, 'castI'));
  out.push(box(5.6, 5.6 + 2 * t, yb, FRONT_Y, H + 3 - 2 * t, H + 3, 'castI')); if (S >= 4) out.push(box(5.6, 5.85, yb, FRONT_Y, H + 1.4, H + 1.65, 'castI'));
  if (S >= 2) { for (const x of [6.9, 8.4]) out.push(bar([x + 0.4, yb - 1, 4.6], [x - 3.4, yb - 1, H], S >= 4 ? 0.14 : 0.25, 'castI')); for (let z = 5.4; z < H; z += S >= 4 ? 1 : 2) { const x = 7.3 - 3.8 * (z - 4.6) / (H - 4.6); out.push(box(x, x + 1.5, yb - 1.15, yb - 0.85, z, z + 0.3, 'castI')); } }
  // the driver's cabin under the bridge: boards, windows all round, a roof of lead, a lamp
  const cy = yb + 6.8, z = GIRDER_Z - 8.4, a = 3.1, b = 3.4;
  out.push(box(-a, a, cy - b, cy + b, z, GIRDER_Z - 0.8, (X, Y, Z) => {
    const side = a - Math.abs(X) < b - Math.abs(Y - cy), u = side ? Y - cy : X, l = side ? b : a, v = Z - z; if (Math.min(a - Math.abs(X), b - Math.abs(Y - cy)) > 0.6 && v > 0.6) return null;
    if (v > 2.9 && v < 6.4 && Math.abs(u) < l - 0.6) return S >= 2 && (Math.abs(v - 4.8) < 0.14 || Math.abs(Math.abs(u) - 1.1) < 0.14) ? 'paintW' : 'glass';
    if (v > 2.6 && v < 6.7 && Math.abs(u) < l - 0.3) return 'paintW'; return S >= 4 && every(u, 0.75, 0.25) ? 'paintGd' : 'paintG';
  }), box(-a - 0.5, a + 0.5, cy - b - 0.5, cy + b + 0.5, GIRDER_Z - 1.2, GIRDER_Z - 0.6, 'lead'), box(-a - 0.2, a + 0.2, cy - b - 0.2, cy + b + 0.2, z - 0.5, z, 'castI'));
  for (const y of [cy - b, cy + b]) for (const x of [-3.3, 3.3]) out.push(box(x - 0.3, x + 0.3, y - 0.3, y + 0.3, GIRDER_Z - 1.2, GIRDER_Z + 0.4, 'castI'));
  for (const s of [-1, 1]) out.push(box(s * 3.9 - 0.45, s * 3.9 + 0.45, FRONT_Y - 0.5, FRONT_Y + 0.5, GIRDER_Z - 2, GIRDER_Z - 0.8, 'lamp'), box(s * 3.9 - 0.6, s * 3.9 + 0.6, FRONT_Y - 0.65, FRONT_Y + 0.65, GIRDER_Z - 0.9, GIRDER_Z - 0.5, 'castI'));
  return out;
}

/** The trolley on top of the girders: a frame on four wheels, the rope's drum with its great cog wheel, an upright boiler. ph turns the drum a quarter. */
export function trolley(S, ph = 0) {
  const z = TROLLEY_Z, ro = ph * Math.PI / 2, out = [], ax = z + 4.2, r = 2.1;
  for (const x of [-3.3, 3.3]) { out.push(box(x - 0.45, x + 0.45, -3.6, 3.6, z + 1, z + 2.2, M)); for (const y of [-2.4, 2.4]) out.push(cylX(y, z + 1.2, 1.1, x - 0.6, x + 0.6, 'castI'), ...(S >= 2 ? [cylX(y, z + 1.2, 0.4, x - 0.75, x + 0.75, 'brass')] : [])); }
  for (const y of [-3.3, 3.3]) out.push(box(-3.6, 3.6, y - 0.4, y + 0.4, z + 1, z + 2.2, M));
  out.push(box(-3.8, -0.9, -3.2, 3.2, z + 1.9, z + 2.4, (X, Y) => (S >= 2 && every(Y, 1, S >= 4 ? 0.25 : 0.5) ? 'timberD' : 'timberL')));
  // the drum, wound with rope, between two cheeks; the cog wheel with four spokes at its end
  out.push(cylX(0, ax, r - 0.3, -0.4, 2.7, X => (S >= 2 && every(X, S >= 4 ? 0.5 : 1, S >= 4 ? 0.25 : 0.5) ? 'soot' : 'ash')), ...[-0.6, 2.7].map(x => cylX(0, ax, r, x, x + 0.35, 'castI')));
  const R = 3; out.push(P([3.3, -R, ax - R, 3.9, R, ax + R], (X, Y, Z) => { const d = Math.hypot(Y, Z - ax), a = Math.atan2(Z - ax, Y) + ro, tooth = S >= 4 && every(a, Math.PI / 14, Math.PI / 28) ? 0 : 0.3; if (d > R - (S >= 2 ? tooth : 0)) return false; if (d > R - 0.8 || d < 0.7) return true; const q = every(a + 0.0001, Math.PI / 2, Math.PI / 2) ? ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2) - Math.PI / 4 : 0; return Math.abs(Math.sin(q)) * d < (S >= 4 ? 0.3 : 0.45); }, (X, Y, Z) => (Math.hypot(Y, Z - ax) < 0.7 ? 'brass' : 'castI'), () => [1, 0, 0]));
  for (const x of [-0.95, 3.05]) out.push(P([x - 0.2, -1.8, z + 2, x + 0.2, 1.8, ax + 0.6], (X, Y, Z) => Math.abs(Y) < 1.8 - (Z - z - 2) * 0.45, M));
  // the boiler: lagged, banded with brass, a chimney with its cap, a fire door
  const bx = -2.4; out.push(cylZ(bx, 0, 1.45, z + 2.4, z + 7, 'paintG'), cone(bx, 0, z + 7, z + 7.8, 1.5, 0.7, 'soot'), cylZ(bx, 0, 0.55, z + 7.6, z + 11, 'soot'), cylZ(bx, 0, 0.8, z + 10.4, z + 11, 'castI'), ...(S >= 2 ? [z + 3, z + 6.4].map(h => cylZ(bx, 0, 1.58, h, h + 0.3, 'brass')) : []), box(bx - 0.5, bx + 0.5, 1.2, 1.6, z + 3.5, z + 4.5, 'castI'), box(bx - 1.6, bx - 1.2, -0.5, 0.5, z + 3.5, z + 4.5, 'castI'));
  return out;
}

const PHASES = 8;
/** The log grab: a beam with its block of sheaves and two pairs of curved tines; ph 0 open .. 7/8 shut. Origin: the bottom of the bundle it holds. */
export function grab(S, ph = 0) {
  const shut = Math.min(1, ph * PHASES / (PHASES - 1)), out = [], H = BUNDLE_H, open = (1 - shut) * 0.95;
  out.push(box(-9.3, 9.3, -0.8, 0.8, H + 2.4, H + 3.8, (X, Y, Z) => (S >= 4 && every(X, 1.5, 0.25) && Math.abs(Z - H - 3.1) < 0.14 ? 'rivet' : S >= 2 && (Z > H + 3.5 || Z < H + 2.7) ? 'craneL' : 'crane')));
  for (const s of [-1, 1]) out.push(bar([s * 7, 0, H + 3.8], [s * 1, 0, H + 6], thin(S, 0.25), 'castI'));
  out.push(box(-1.9, 1.9, -0.9, 0.9, H + 5, H + 6.6, 'crane'), ...[-1.4, 1.4].flatMap(x => [cylX(0, H + 6.4, 0.95, x - 0.4, x + 0.4, 'castI'), cylX(0, H + 6.4, 0.35, x - 0.6, x + 0.6, 'brass')]));
  for (const x of [-6.5, 6.5]) {
    out.push(box(x - 0.8, x + 0.8, -1.5, 1.5, H + 2, H + 4, 'castI'));
    for (const s of [-1, 1]) {
      const pv = [s * 1.2, H + 2.6], pts = [[2.6, 2.5], [3.8, 1.6], [4.4, 0.2], [4.6, -1.4], [4.4, -2.6], [3.7, -3.8], [2.6, -4.7], [1.1, -5.1]].map(([y, z]) => [s * y, H + z]), c = Math.cos(open * s), si = Math.sin(open * s);
      let prev = pv; pts.map(([y, z]) => { const dy = y - pv[0], dz = z - pv[1]; return [pv[0] + dy * c + dz * si, pv[1] - dy * si + dz * c]; }).forEach((p, i) => { out.push(bar([x, ...prev], [x, ...p], S >= 4 ? 0.55 - i * 0.045 : 0.55, i > 5 ? 'bright' : 'castI')); prev = p; });
      out.push(sph(x, pv[0], pv[1], 0.7, 'brass'));
    }
  }
  return out;
}

/** The runway, one tile: a rail in chairs on a long baulk over cross timbers; end: a stop at +x. */
export const runway = (S, end = false) => [box(-18, end ? 8 : 18, -1.1, 1.1, -0.4, 0.9, (X, Y, Z) => (S >= 4 && Z > 0.6 && Math.abs(Math.sin(Y * 3 + Math.sin(X * 0.3))) < 0.12 ? 'timberD' : 'timberL')),
  box(-18, end ? 8 : 18, -0.3, 0.3, 0.9, 1.7, (X, Y, Z) => (Z > 1.4 ? 'bright' : 'castI')), ...(end ? [-14, -10, -6, -2, 2, 6] : [-14, -10, -6, -2, 2, 6, 10, 14]).flatMap(x => [box(x - 0.9, x + 0.9, -2.4, 2.4, -0.6, 0.6, 'timberD'), ...(S >= 2 ? [box(x - 0.4, x + 0.4, -0.7, 0.7, 0.9, 1.3, 'castI')] : [])]),
  ...(end ? [box(6.6, 8, -1.5, 1.5, 0.9, 4, 'oak'), box(6.1, 6.7, -1.1, 1.1, 1.8, 3.2, 'verm'), bar([7.4, 0, 3.2], [3.2, 0, 0.9], 0.45, 'oak')] : [])];
