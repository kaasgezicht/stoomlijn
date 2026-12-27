// The semaphore signals in the detailed style (PLAN §89), for 2x and 4x: as large as those of models/signals.js, with what a real one has:
// a tapered post with a finial on a stone foot, a ladder with its hoop, an arm on its casting with the red and the green glass before the
// lamp, the rod and the weight that pull it. The track runs along +x, the post stands to its left, the arm points away from it.
import { P, box, cylZ, sph } from '../../render/voxel.js';
import { pipe } from '../locos/plates.js';
import { TALLER, about } from '../signals.js';

const Y0 = -6.4, ARM = 9.5; export const RISE = 5;                  // the steps of an arm from level to 45 degrees

function arm(S, h, a, face, band) {
  const c = Math.cos(a), s = Math.sin(a), along = (Y, Z) => (Y0 - Y) * c + (Z - h) * s, up = (Y, Z) => (Z - h) * c - (Y0 - Y) * s, at = (u, v) => [Y0 - u * c + v * s, h + u * s + v * c], e = S > 2 ? 0.22 : 0, out = [];
  // the arm, a little wider at its end, bent over at its edges
  out.push(P([-1.35, Y0 - ARM - 1, h - 2, -0.85, Y0 + 0.8, h + ARM + 1.8], (X, Y, Z) => { const u = along(Y, Z); return u > 0.4 && u < ARM && Math.abs(up(Y, Z)) < 1.15 + u * 0.035; },
    (X, Y, Z) => { const u = along(Y, Z), v = Math.abs(up(Y, Z)); return u > ARM - 3.5 && u < ARM - 1.9 ? band : e && v > 0.95 + u * 0.035 ? `${face}D` : face; }));
  const [ly, lz] = [Y0 + 1.75, h], lit = a > 0.4 ? 'siggreen' : 'siglit';
  out.push(box(-0.35, 1.1, ly - 0.7, ly + 0.7, h - 0.9, h + 0.75, 'castI'), box(0, 0.75, ly - 0.35, ly + 0.35, h + 0.75, h + 1.15, 'castI'), box(1.1, 1.3, ly - 0.45, ly + 0.45, h - 0.55, h + 0.4, lit), box(-0.1, 0.85, ly + 0.7, ly + 0.9, h - 0.55, h + 0.4, lit), cylZ(0.4, ly, 0.25, h + 1.1, h + 1.45, 'castI'));      // the lamp
  // the casting with its two glasses: the one before the lamp shines
  for (const [u, v, m] of [[-1.75, 0, a > 0.4 ? 'glassG' : lit], [-1.35, 1.6, a > 0.4 ? lit : 'glassG']]) { const [y, z] = at(u, v), on = Math.hypot(y - ly, z - lz) < 1.05; out.push(P([-1.3, y - 1, z - 1, -0.75, y + 1, z + 1], (X, Y, Z) => Math.hypot(Y - y, Z - z) < 1, (X, Y, Z) => (Math.hypot(Y - y, Z - z) > 0.72 ? 'castI' : on ? lit : m === 'glassG' ? 'glassG' : 'glassR'))); }
  out.push(P([-1.5, Y0 - 0.75, h - 0.75, -0.6, Y0 + 0.75, h + 0.75], (X, Y, Z) => Math.hypot(Y - Y0, Z - h) < 0.7, 'castI')); return out;
}
/** kind: block, path, oneway; go: 0 (stop, level) .. 1 (up); back: of one for both directions the arm for trains the other way, else null. */
export function semaphore(S, kind, go = 0, back = null) {
  const two = kind !== 'block', top = (two ? 31 : 24) + (back === null ? 0 : TALLER), fine = S > 2, taper = z => 0.95 - 0.3 * (z / top), out = [];
  out.push(box(-2, 2, Y0 - 2, Y0 + 2, -3, 1.6, 'ashlar'), box(-1.6, 1.6, Y0 - 1.6, Y0 + 1.6, 1.6, 2.3, 'ashlar'));
  out.push(P([-1, Y0 - 1, 1.4, 1, Y0 + 1, top], (X, Y, Z) => Math.max(Math.abs(X), Math.abs(Y - Y0)) < taper(Z), (X, Y, Z) => (Z < 5.2 ? 'castI' : 'paintW')));
  out.push(box(-1.05, 1.05, Y0 - 1.05, Y0 + 1.05, top, top + 0.5, 'castI'), cylZ(0, Y0, 0.45, top + 0.5, top + 1, 'sigred'), sph(0, Y0, top + 1.5, 0.75, 'sigred'), cylZ(0, Y0, 0.24, top + 2.1, top + 2.9, 'sigred'));
  // the ladder at the back, the stay that holds it, a hoop round the lampman
  const lad = z => 3.4 - 1.9 * (z / top), end = top - 1.5, w = fine ? 0.17 : 0.25; for (const y of [-0.75, 0.75]) out.push(...pipe([[lad(0), Y0 + y, 0], [lad(end), Y0 + y, end]], w, 'castI'));
  for (let z = 1.6; z < end; z += S > 1 ? 1.5 : 3) out.push(box(lad(z) - w, lad(z) + w, Y0 - 0.75, Y0 + 0.75, z - w, z + w, 'castI')); for (const z of [top * 0.35, top * 0.72]) out.push(box(1, lad(z), Y0 - 0.2, Y0 + 0.2, z - 0.18, z + 0.18, 'castI'));
  // the balance weight low on the post, and the rod up to each arm: up with the weight's fall
  const wy = Y0 + 1.1, arms = g => {
    const a = g * Math.PI / 4, drop = g * 0.9, l = [...pipe([[-0.4, Y0, 6.4], [-0.4, wy + 1.9, 6.4 - drop + 0.4]], 0.25, 'castI'), P([-1, wy + 1.5, 5.3 - drop, 0.2, wy + 2.7, 7 - drop], null, 'castI')];
    if (S > 1) l.push(...pipe([[-0.8, wy, 6.4], [-0.8, wy, top - 4]], fine ? 0.13 : 0.2, 'castI'));
    return [...l, ...arm(S, top - 3, a, 'sigred', 'paintW'), ...(two ? arm(S, top - 11, a, 'sigyellow', 'castI') : [])];
  };
  out.push(...arms(go)); if (back !== null) out.push(...arms(back).map(about));
  if (kind === 'oneway') out.push(P([-1.4, Y0 - 3, 7, -0.9, Y0 + 3, 13], (X, Y, Z) => Math.hypot(Y - Y0, Z - 10) < 2.9, (X, Y, Z) => (Math.hypot(Y - Y0, Z - 10) > 2.35 ? 'castI' : 'paintW')));
  return out;
}
