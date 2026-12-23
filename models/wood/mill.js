// The sawmill at work (H2, PLAN §42): the places of its saw in the site's frame (models/sites/works/: centred,
// x along the track, the back row at y -32..-16), and the parts drawn per frame by render/gantry.js: the log
// carriage, a trunk, and the saw's blade.
import { P, box } from '../../render/voxel.js';
import { cylY } from '../locos/motion.js';
import { bar } from './gantry.js';
import { log } from './logs.js';

/** y: the carriage's rails; saw: the blade; out, in: where the carriage takes a trunk and how far it goes in; stack: where trunks lie ready; mouth: the shed's open end; pipe: the engine's steam. */
export const MILL = { y: -21.5, saw: { x: 18, y: -17.7, z: 5 }, out: 45, in: 2, stack: { x: 45, y: -28 }, mouth: 14, pipe: [-54, -24, 30.5], deck: 3.4 };
export const TRUNK_R = 2.1, TRUNK_LEN = 21;

/** The log carriage: a timber frame bound with iron on eight small wheels, two headblocks that grip the trunk, the rack that draws it. */
export function carriage(S) {
  const z = MILL.deck, t = S >= 4 ? 0.3 : 0.5, out = [];
  for (const y of [-1.8, 1.8]) out.push(box(-10, 10, y - 0.6, y + 0.6, z - 1.2, z, (X, Y, Z) => (S >= 4 && Z > z - 0.3 && Math.abs(Y - y) < 0.13 ? 'timberD' : 'timberL')), box(-10.2, 10.2, y < 0 ? -2.6 : 2.4, y < 0 ? -2.4 : 2.6, z - 1, z - 0.2, 'castI'));
  for (const x of [-9.5, -3.2, 0, 3.2, 9.5]) out.push(box(x - 0.5, x + 0.5, -2.4, 2.4, z - 1.1, z - 0.1, 'timberD'));
  out.push(box(-10, 10, -0.4, 0.4, z - 1.7, z - 1, X => (S >= 2 && ((X + 40) % 1) < 0.5 ? 'soot' : 'bright')));
  for (const x of [-6.5, 6.5]) {
    out.push(box(x - 0.8, x + 0.8, -2.8, 2.8, z, z + 0.7, 'paintG'), box(x - 0.6, x + 0.6, 2.1, 2.8, z, z + 4, 'paintG'), bar([x, 2.4, z + 3.8], [x, 1.2, z + 4.7], 0.3, 'bright'), box(x - 0.6, x + 0.6, -2.8, -2.3, z, z + 1.8, 'paintG'));
    if (S >= 2) out.push(cylY(x + 1.4, z + 2, 1.1, 2.7, 2.7 + t, 'verm'), cylY(x + 1.4, z + 2, 0.35, 2.7, 3.2, 'brass'));
  }
  for (const x of [-8.4, -4.6, 4.6, 8.4]) for (const y of [-1.9, 1.9]) out.push(cylY(x, 1.9, 1.1, y - 0.35, y + 0.35, 'castI'), ...(S >= 2 ? [cylY(x, 1.9, 0.35, y - 0.5, y + 0.5, 'brass')] : []));
  return out;
}
export const trunk = S => log(S, TRUNK_LEN, TRUNK_R, 1);
/** The circular saw, half in its bench: teeth that lean into the cut, a polished rim, its collar. ph turns it by one tooth of sixteen. */
export function saw(S, ph = 0) {
  const R = 5.6, n = 16, turn = ph * 2 * Math.PI / n, w = S >= 4 ? 0.2 : S >= 2 ? 0.25 : 0.45;
  const tooth = (X, Z) => { const a = (Math.atan2(Z, X) + turn) * n / (2 * Math.PI); return ((a % 1) + 1) % 1; };
  return [P([-R, -w, -R, R, w, R], (X, Y, Z) => Math.hypot(X, Z) <= R - 1 + tooth(X, Z), (X, Y, Z) => { const d = Math.hypot(X, Z); return d < 1.7 ? 'castI' : d > R - 1.1 ? 'bright' : S >= 4 && Math.abs(d - 3.2) < 0.13 ? 'steelg' : 'lead'; }, () => [0, 1, 0]), cylY(0, 0, 1.5, -0.6, 0.6, 'castI'), cylY(0, 0, 0.6, -0.9, 0.9, 'brass')];
}

/** Steps of one trunk's trip (three in a day, so it stands ready at the end of each day), and its parts. */
export const TRIP = 100;
const ease = f => f * f * (3 - 2 * f), part = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
/** The saw at p (0..1) of a trip: { x (carriage), log ([x, y, z] or null), cut (sawing now) }. */
export function millPose(p) {
  const roll = ease(part(p, 0.02, 0.14)), go = part(p, 0.16, 0.64), x = p < 0.7 ? MILL.out + (MILL.in - MILL.out) * go : MILL.in + (MILL.out - MILL.in) * ease(part(p, 0.7, 0.97));
  const log = p > 0 && p < 0.68 ? [x, MILL.stack.y + (MILL.y - MILL.stack.y) * roll, (MILL.deck + 0.7) * Math.min(1, roll * 3)] : null, L = TRUNK_LEN / 2;
  return { x, log, cut: !!log && roll === 1 && x - L < MILL.saw.x && x + L > MILL.saw.x };
}
