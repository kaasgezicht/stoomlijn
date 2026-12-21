// The wood stations' machinery (PLAN §3, §23): the travelling gantry crane, its trolley and log
// grab, the runway rails, a bundle of logs, and the timber wagon. Frame: x along the runway (and
// the track), y across with the track's middle at y = 0, the camera side at +y and the yard at -y;
// z up from the track's height. 16 units per tile. The gantry's bridge stands on two legs: the
// front legs just outside the track (y = FRONT_Y), the back legs behind the yard rows.
import { P, box, cylX, cylZ, sph } from '../../render/voxel.js';
import { wheel, buffers } from '../kit.js';

export const FRONT_Y = 9.6, GIRDER_Z = 36, GIRDER_H = 5, TROLLEY_Z = GIRDER_Z + GIRDER_H;
export const BUNDLE_LEN = 18, BUNDLE_H = 4.4, DECK_Z = 4.7;
export const backY = rows => -(rows + 0.45) * 16;

/** A thick line between two points as a voxel shape (radius r). */
export function bar(a, b, r, m) {
  const lo = [0, 1, 2].map(i => Math.min(a[i], b[i]) - r), hi = [0, 1, 2].map(i => Math.max(a[i], b[i]) + r);
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  return P([...lo, ...hi], (X, Y, Z) => {
    const t = Math.max(0, Math.min(1, ((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / L2));
    return (X - a[0] - d[0] * t) ** 2 + (Y - a[1] - d[1] * t) ** 2 + (Z - a[2] - d[2] * t) ** 2 <= r * r;
  }, m);
}

/** A lattice girder along y at x, from y0 to y1: top and bottom chords, Warren web. */
function girder(x, y0, y1) {
  const z0 = GIRDER_Z, z1 = GIRDER_Z + GIRDER_H, w = 0.7;
  return P([x - w, Math.min(y0, y1), z0, x + w, Math.max(y0, y1), z1], null, (X, Y, Z) => {
    if (Z < z0 + 0.9 || Z > z1 - 0.9) return 'colR';                       // chords
    const u = ((Y - Z) / GIRDER_H % 2 + 2) % 2, v = ((Y + Z) / GIRDER_H % 2 + 2) % 2;
    return u < 0.22 || v < 0.22 ? 'colR' : null;                          // diagonals, open between
  });
}

/** One end of the bridge: an A-frame of two legs, a brace, the end truck with two wheels on the rail. */
function legs(y) {
  const out = [];
  for (const s of [-1, 1]) out.push(bar([s * 3.3, y, GIRDER_Z + 0.5], [s * 7.6, y, 3.4], 0.85, 'colR'));
  out.push(box(-5.6, 5.6, y - 0.6, y + 0.6, 17.6, 19, 'colR'));             // brace
  out.push(bar([-3.3, y, GIRDER_Z - 1], [5.4, y, 18.3], 0.4, 'iron'), bar([3.3, y, GIRDER_Z - 1], [-5.4, y, 18.3], 0.4, 'iron'));   // cross ties
  out.push(box(-9.4, 9.4, y - 1.3, y + 1.3, 2.4, 4.4, 'colR'), box(-9.8, -9.2, y - 1.4, y + 1.4, 1.2, 4.6, 'black'), box(9.2, 9.8, y - 1.4, y + 1.4, 1.2, 4.6, 'black'));
  for (const x of [-6.2, 6.2]) out.push(wheel(x, y, 1.6));
  return out;
}

/** The travelling bridge for a yard of `rows` rows behind the track. */
export function gantryBridge(rows) {
  const yb = backY(rows), out = [];
  for (const x of [-3.3, 3.3]) out.push(girder(x, FRONT_Y + 1, yb - 1));
  for (const y of [FRONT_Y, yb]) out.push(box(-4.4, 4.4, y - 1.2, y + 1.2, GIRDER_Z - 1, GIRDER_Z + GIRDER_H + 0.4, 'colR'), ...legs(y));
  // a walkway with a handrail along the camera-facing girder, and a ladder up the back legs
  out.push(box(3.9, 5.6, FRONT_Y, yb, GIRDER_Z + GIRDER_H - 0.3, GIRDER_Z + GIRDER_H + 0.2, 'timber'));
  out.push(box(5.4, 5.7, FRONT_Y, yb, GIRDER_Z + GIRDER_H + 2.4, GIRDER_Z + GIRDER_H + 2.8, 'iron'));
  for (let y = FRONT_Y - 2; y > yb + 1; y -= 6) out.push(box(5.4, 5.7, y - 0.2, y + 0.2, GIRDER_Z + GIRDER_H, GIRDER_Z + GIRDER_H + 2.8, 'iron'));
  for (let z = 6; z < GIRDER_Z; z += 2.4) out.push(box(-8.6 + z * 0.12, -6.6 + z * 0.12, yb + 1.3, yb + 1.7, z, z + 0.45, 'iron'));
  // the driver's cab under the bridge by the back legs: timber, windows all round, a roof
  const cy = yb + 6.5;
  out.push(box(-3, 3, cy - 3.2, cy + 3.2, GIRDER_Z - 8, GIRDER_Z - 0.2, (X, Y, Z) =>
    (Z > GIRDER_Z - 5.6 && Z < GIRDER_Z - 2 && (Math.abs(Y - cy) < 2.2 || Math.abs(X) < 1.8) ? 'glass' : 'timber')));
  out.push(box(-3.5, 3.5, cy - 3.7, cy + 3.7, GIRDER_Z - 0.6, GIRDER_Z, 'roof'));
  out.push(box(-3.4, 3.4, cy - 3.6, cy + 3.6, GIRDER_Z - 8.6, GIRDER_Z - 8, 'black'));
  return out;
}

/** The trolley on top of the girders; ph turns the winding drum. */
export function trolley(ph = 0) {
  const z = TROLLEY_Z, ro = ph * Math.PI / 2;
  const out = [box(-4.2, 4.2, -3.2, 3.2, z + 0.8, z + 2, 'colR')];
  for (const x of [-3.3, 3.3]) for (const y of [-2.2, 2.2]) out.push(P([x - 0.5, y - 1.1, z - 0.2, x + 0.5, y + 1.1, z + 2], (X, Y, Z) => (Y - y) ** 2 + (Z - z - 0.9) ** 2 <= 1.1 * 1.1, 'iron'));
  out.push(P([-2.6, -2.2, z + 2, 2.6, 2.2, z + 6.4], (X, Y, Z) => Y * Y + (Z - z - 4.2) ** 2 <= 2.2 * 2.2,
    (X, Y, Z) => { const a = Math.atan2(Z - z - 4.2, Y) + ro; return Math.abs(X) > 2.1 ? 'colR' : (Math.floor(a * 4 / Math.PI + 8) & 1 ? 'iron' : 'steel'); }));
  out.push(box(-4.2, -2.8, -2.8, 2.8, z + 2, z + 7.4, 'black'), box(-4.6, -2.4, -3.2, 3.2, z + 7.4, z + 8, 'roof'));   // motor house
  out.push(cylX(0, z + 4.2, 0.6, 2.6, 3.4, 'brass'));
  return out;
}

/** The log grab: a spreader with two pairs of hooked tines; ph 0 open .. 0.75 closed. Origin: bottom of the held bundle. */
export function grab(ph = 0) {
  const shut = Math.min(1, ph / 0.75), out = [];
  out.push(box(-9.5, 9.5, -1, 1, BUNDLE_H + 2.4, BUNDLE_H + 3.8, 'colR'), box(-1.6, 1.6, -1.2, 1.2, BUNDLE_H + 3.8, BUNDLE_H + 6, 'colR'));
  for (const x of [-1.4, 1.4]) out.push(cylX(0, BUNDLE_H + 6.4, 0.7, x - 0.45, x + 0.45, 'iron'));   // rope sheaves (render/gantry.js hangs the ropes on them)
  const open = (1 - shut) * 0.95;                                         // radians the tines swing out
  for (const x of [-6.5, 6.5]) for (const s of [-1, 1]) {
    const pv = [s * 1.2, BUNDLE_H + 2.6], pts = [[s * 4.2, BUNDLE_H + 1.6], [s * 4.6, BUNDLE_H - 1.4], [s * 4.1, 1.2], [s * 2.6, -0.4], [s * 1.1, -0.7]];
    const rot = ([y, z]) => { const dy = y - pv[0], dz = z - pv[1], c = Math.cos(open * s), si = Math.sin(open * s); return [pv[0] + dy * c + dz * si, pv[1] - dy * si + dz * c]; };
    let prev = pv;
    for (const p of pts.map(rot)) { out.push(bar([x, prev[0], prev[1]], [x, p[0], p[1]], 0.55, 'iron')); prev = p; }
    out.push(sph(x, pv[0], pv[1], 0.9, 'black'));
  }
  return out;
}

/** A bundle of logs (3 below, 2 above), BUNDLE_LEN along x, with two chains round it. */
export function bundle() {
  const out = [], r = 1.25, L = BUNDLE_LEN / 2;
  const logs = [[-2.5, r, 0.4], [0, r, -0.6], [2.5, r, 0.2], [-1.25, r + 2.1, -0.3], [1.25, r + 2.1, 0.5]];
  for (const [y, z, dx] of logs) out.push(cylX(y, z, r, -L + dx, L + dx, (X, Y, Z) => (Math.abs(X - (-L + dx)) < 0.55 || Math.abs(X - (L + dx)) < 0.55 ? 'wood' : 'trunk')));
  for (const x of [-5, 5]) out.push(P([x - 0.3, -3.9, 0, x + 0.3, 3.9, 4.6], (X, Y, Z) => { const e = (Y / 3.9) ** 2 + ((Z - 2.2) / 2.45) ** 2; return e <= 1 && e >= 0.72; }, 'black'));
  return out;
}

/** The runway: a rail on a timber baulk, one tile long; end: a buffer block at +x. */
export const runway = (end = false) => [box(-8, 8, -1.1, 1.1, -0.6, 0.9, 'timber'), box(-8, 8, -0.35, 0.35, 0.9, 1.7, 'iron'),
  ...(end ? [box(6.6, 8, -1.3, 1.3, 0.9, 3.6, 'black'), box(6.2, 6.6, -0.9, 0.9, 1.6, 3, 'red')] : [])];

/** A four-wheeled timber (bolster) wagon, 1.35 tiles over buffers; ph turns the wheels. */
export function timberWagon(ph = 0) {
  const out = [box(-10, 10, -3.2, 3.2, 1.6, 3.4, 'black'), box(-10.4, 10.4, -4.4, 4.4, 3.4, DECK_Z, (X) => (Math.abs(((X + 20) % 2.6) - 1.3) < 0.12 ? 'timber' : 'wood'))];
  for (const x of [-5.5, 5.5]) {
    out.push(box(x - 0.9, x + 0.9, -4.6, 4.6, DECK_Z - 0.3, DECK_Z + 0.3, 'timber'));          // bolsters
    for (const y of [-4.3, 4.3]) out.push(box(x - 0.35, x + 0.35, y - 0.35, y + 0.35, DECK_Z, DECK_Z + 7.2, 'iron'));   // stanchions
  }
  out.push(box(10.4, 11, -4.4, 4.4, 2.4, 4.6, 'black'), box(-11, -10.4, -4.4, 4.4, 2.4, 4.6, 'black'));   // buffer beams
  out.push(...buffers(11, 1, 0.5, 0.9, 0.45, 0.9), ...buffers(-11, -1, 0.5, 0.9, 0.45, 0.9));
  out.push(box(-1.6, 1.6, 4.4, 4.6, 2, 3.3, 'white'), box(-7, 7, 3.6, 3.9, 1.4, 1.8, 'iron'));           // number plate, brake rod
  const ro = ph * Math.PI / 4;
  for (const y of [-3.6, 3.6]) out.push(wheel(-6, y, 2.6, ro), wheel(6, y, 2.6, ro));
  return out;
}
