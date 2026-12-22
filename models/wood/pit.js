// The wood workshop at work (H3, PLAN §43): the saw pit in the site's frame (models/sites/industry.js workshop: centred, x along
// the track, the back row at y -24..-8), and its parts drawn per frame by render/woodwork.js: a trunk on the trestles, the
// long pit saw, the boards.
import { box, cylX } from '../../render/voxel.js';

/** x: the pit's middle; y: of the trunk; top: the trestles' height; half: half the trunk; skid: where a trunk starts; stack: the day's boards; chimney: its mouth. */
export const PIT = { x: 15, y: -17, top: 8.5, half: 8, skid: -10.5, stack: { x: 38, y: -12 }, chimney: [-34, -15.5, 33] };
export const PIT_R = 1.7, BOARD_H = 1.5;

/** A trunk for the pit, its underside at z = 0. */
export const pitTrunk = () => [cylX(0, PIT_R, PIT_R, -PIT.half, PIT.half, X => (Math.abs(X) > PIT.half - 0.6 ? 'wood' : 'trunk'))];
/** Three boards side by side. */
export const boards = () => [-2.5, 0, 2.5].map((y, k) => box(-PIT.half + k * 0.6, PIT.half - 0.8 + k * 0.4, y - 1.1, y + 1.1, 0, BOARD_H - 0.2, k === 1 ? 'sawdust' : 'wood'));
/** The pit saw: a long upright blade across the trunk, held in a wooden frame with a handle at both ends; z = 0 its middle. */
export const pitSaw = () => [box(-1.3, 1.3, -0.35, 0.35, -7, 7, 'steel'), ...[-1, 1].flatMap(s => [box(-0.8, 0.8, s * 3.4 - 0.7, s * 3.4 + 0.7, -7, 7, 'timber'),
  box(-0.9, 0.9, -4.6, 4.6, s * 7.6 - 0.8, s * 7.6 + 0.8, 'timber')])];

const ease = f => f * f * (3 - 2 * f), part = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
/** The pit at p (0..1) of a trunk's trip: { log ([x, y, z] or null), boards (the same), saw ([x, z] from the trunk's middle, or null), cut (sawing now) }; strokes: up and down a trip. */
export function pitPose(p, strokes = 20) {
  if (!(p > 0)) return { log: null, boards: null, saw: null, cut: false };
  const up = ease(part(p, 0, 0.1)), along = part(p, 0.14, 0.86), off = part(p, 0.88, 1), cut = p > 0.14 && p < 0.86;
  const mid = [PIT.x, PIT.skid + (PIT.y - PIT.skid) * up, PIT.top * Math.min(1, up * 1.5)], go = ease(off);
  return { log: p < 0.88 ? mid : null, boards: p < 0.88 ? null : [PIT.x + (PIT.stack.x - PIT.x) * go, PIT.y + (PIT.stack.y - PIT.y) * go, PIT.top],
    saw: p > 0.1 && p < 0.88 ? [(along * 2 - 1) * (PIT.half - 1.2), cut ? 1.8 * Math.sin(p * strokes * 2 * Math.PI) : 0] : null, cut };
}
