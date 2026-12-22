// The sawmill at work (H2, PLAN §42): the places of its saw in the site's frame (models/sites/industry.js: centred,
// x along the track, the back row at y -32..-16), and the parts drawn per frame by render/gantry.js: the log
// carriage, a trunk, and the saw's blade.
import { P, box, cylX } from '../../render/voxel.js';

/** y: the carriage's rails; saw: the blade; out, in: where the carriage takes a trunk and how far it goes in; stack: where trunks lie ready; mouth: the shed's open end; pipe: the engine's steam. */
export const MILL = { y: -21.5, saw: { x: 18, y: -17.7, z: 5 }, out: 45, in: 2, stack: { x: 45, y: -28 }, mouth: 14, pipe: [-54, -24, 30.5], deck: 3.4 };
export const TRUNK_R = 2.1, TRUNK_LEN = 21;

/** The log carriage: a low truck with two headblocks that hold the trunk. */
export function carriage() {
  const z = MILL.deck, out = [box(-10, 10, -2.2, 2.2, z - 1.2, z, 'wood'), box(-10.4, 10.4, -2.4, -1.9, z - 1.6, z - 0.4, 'iron'), box(-10.4, 10.4, 1.9, 2.4, z - 1.6, z - 0.4, 'iron')];
  for (const x of [-6.5, 6.5]) {
    out.push(box(x - 0.8, x + 0.8, -2.6, 2.6, z, z + 0.7, 'colR'), box(x - 0.6, x + 0.6, 2.1, 2.8, z, z + 3.4, 'colR'));
    for (const y of [-1.9, 1.9]) out.push(P([x - 1.1, y - 0.4, 0.8, x + 1.1, y + 0.4, 3], (X, Y, Z) => (X - x) ** 2 + (Z - 1.9) ** 2 <= 1.2, 'black'));
  }
  return out;
}
/** A trunk along x, its underside at z = 0. */
export const trunk = () => [cylX(0, TRUNK_R, TRUNK_R, -TRUNK_LEN / 2, TRUNK_LEN / 2, X => (Math.abs(X) > TRUNK_LEN / 2 - 0.6 ? 'wood' : 'trunk'))];
/** The circular saw, half in its bench; ph turns it by a tooth. */
export function saw(ph = 0) {
  const R = 5.6, turn = ph * Math.PI / 4;
  return [P([-R - 0.6, -0.45, -R - 0.6, R + 0.6, 0.45, R + 0.6], (X, Y, Z) => {
    const a = Math.atan2(Z, X) + turn, tooth = ((a * 4 / Math.PI) % 1 + 1) % 1; return Math.hypot(X, Z) <= R - 0.9 + tooth * 1.5;
  }, (X, Y, Z) => (Math.hypot(X, Z) < 1.4 ? 'brass' : ((Math.atan2(Z, X) + turn) * 4 / Math.PI + 16) % 2 < 0.7 ? 'white' : 'steel'))];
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
