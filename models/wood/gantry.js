// The wood stations' crane (PLAN §3, §23): its sizes and places (its looks: crane.js; the bundle of logs:
// models/wagons/timber.js). Frame: x along the runway (and
// the track), y across with the track's middle at y = 0, the camera side at +y and the yard at -y;
// z up from the track's height. 16 units per tile. The gantry's bridge stands on two legs: the
// front legs just outside the track (y = FRONT_Y), the back legs behind the yard rows.
import { P } from '../../render/voxel.js';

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
/** A squared post or box leg between two points of different height: cut level at every height, r half its width. m may see how far along (0..1) as its fourth argument. */
export const post = (a, b, r, m) => { const x = Z => a[0] + (b[0] - a[0]) * (Z - a[2]) / (b[2] - a[2]), y = Z => a[1] + (b[1] - a[1]) * (Z - a[2]) / (b[2] - a[2]);
  return P([Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]), Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2])], (X, Y, Z) => Math.abs(X - x(Z)) <= r && Math.abs(Y - y(Z)) <= r, typeof m === 'function' ? (X, Y, Z) => m(X - x(Z), Y - y(Z), Z) : m,
    (X, Y, Z, e) => { const u = X - x(Z), v = Y - y(Z); return r - Math.abs(u) < r - Math.abs(v) ? [Math.sign(u), 0, 0] : [0, Math.sign(v), 0]; }); };
