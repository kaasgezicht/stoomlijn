// The wood workshop at work (H3, PLAN §43): the saw pit in the site's frame (models/sites/works/ workshop: centred, x along
// the track, the back row at y -24..-8), and its parts drawn per frame by render/woodwork.js: a trunk on the trestles, the
// long pit saw, the boards.
import { P, box, cylZ, sph } from '../../render/voxel.js';
import { pipe } from '../locos/plates.js';
import { log, boardRow } from './logs.js';

/** x: the pit's middle; y: of the trunk; top: the trestles' height; half: half the trunk; skid: where a trunk starts; stack: the day's boards; chimney: its mouth. */
export const PIT = { x: 15, y: -17, top: 8.5, half: 8, skid: -10.5, stack: { x: 38, y: -12 }, chimney: [-34, -15.5, 33] };
export const PIT_R = 1.7, BOARD_H = 1.5;

export const pitTrunk = S => log(S, 2 * PIT.half, PIT_R, 4);
export const boards = S => boardRow(S, PIT.half, BOARD_H - (S >= 4 ? 0.25 : 0.2));
/** The pit saw: a long blade that narrows downwards, coarse teeth on its front, the tiller on top, the box below; z = 0 its middle. */
export const pitSaw = S => {
  const w = S >= 4 ? 0.14 : S >= 2 ? 0.25 : 0.4, back = -1.1, front = z => 1.2 - (7 - z) * 0.05;
  return [P([back, -w, -7, 1.7, w, 7], (X, Y, Z) => X < front(Z) + (S >= 2 ? 0.45 * (((Z + 40) % 1) / 1) : 0), X => (S >= 2 && X < back + 0.4 ? 'steelg' : 'bright'), () => [0, 1, 0]),
    cylZ(0, 0, S >= 4 ? 0.22 : 0.4, 6.6, 8, 'castI'), box(-0.4, 0.4, -1.9, 1.9, 7.6, 8.3, 'cut'), box(-0.8, 0.8, -0.7, 0.7, -7.6, -6.2, 'timberL'), box(-0.4, 0.4, -1.7, 1.7, -8, -7.4, 'cut')];
};
/** Steps of a sawyer's stroke, and how far the saw goes either way. */
export const STROKE = 1.8, MEN = 8;
/** A sawyer who faces +x, his feet at z = 0, hands on a handle 2.5 before him that goes up and down with ph (0..1); above: the one on the trunk. */
export function sawyer(S, ph = 0, above = true) {
  const s = (Math.min(1, ph * MEN / (MEN - 1)) * 2 - 1) * STROKE, mid = above ? 7.95 - PIT_R : 10.2 - 7.7 + 2, h = mid + s, f = S > 1, out = [], coat = above ? 'creamV' : 'oxideL', lean = Math.max(-0.2, Math.min(1.1, (above ? 6.4 - h : h - 5) * 0.28)), hip = above ? 3.4 - Math.max(0, 5 - h) * 0.25 : 3.4;
  for (const y of [-0.75, 0.75]) out.push(...pipe([[lean * 0.2, y * 0.7, hip + 0.3], [0.5 - y * 0.5, y, hip * 0.55], [-y * 0.8, y, 0.5]], f ? 0.52 : 0.6, 'overall'), box(-y * 0.8 - 0.5, -y * 0.8 + 0.9, y - 0.4, y + 0.4, 0, 0.5, 'soot'));
  const z1 = hip + 3.4, at = z => lean * (z - hip) / 3.4; out.push(P([-1.4, -1.25, hip - 0.1, 2.4, 1.25, z1], (X, Y, Z) => ((X - at(Z)) / 0.95) ** 2 + (Y / 1.2) ** 2 < 1 - Math.max(0, Z - z1 + 0.6) * 0.7, (X, Y, Z) => (f && Z < hip + 0.35 ? 'mahogD' : S > 2 && Math.abs(Math.abs(Y) - 0.5) < 0.17 ? 'mahogD' : coat), (X, Y, Z) => [(X - at(Z)) * 1.4, Y, 0.25]));
  const hx = lean * 1.2, hz = z1 + 0.75; out.push(sph(hx, 0, hz, 0.82, 'skin'), ...(above ? [cylZ(hx, 0, 1.4, hz + 0.35, hz + 0.65, 'straw'), cylZ(hx, 0, 0.85, hz + 0.6, hz + 1.2, 'straw')] : [cylZ(hx, 0, 0.9, hz + 0.35, hz + 0.9, 'soot'), box(hx, hx + 1.3, -0.6, 0.6, hz + 0.3, hz + 0.55, 'soot')]));
  for (const y of [-1.25, 1.25]) { const sh = [lean * 0.95, y, z1 - 0.6], el = [1.3 + lean * 0.4, y * 1.2, (sh[2] + h) / 2 - 0.45]; out.push(...pipe([sh, el, [2.4, y * 0.9, h]], f ? 0.36 : 0.4, S > 2 ? 'skin' : coat), ...(f ? pipe([sh, [(sh[0] + el[0]) / 2, y * 1.1, (sh[2] + el[2]) / 2]], 0.42, coat) : []), sph(2.4, y * 0.9, h, 0.4, 'skin')); }
  return out;
}

const ease = f => f * f * (3 - 2 * f), part = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
/** The pit at p (0..1) of a trunk's trip: { log ([x, y, z] or null), boards (the same), saw ([x, z] from the trunk's middle, or null), cut (sawing now) }; strokes: up and down a trip. */
export function pitPose(p, strokes = 20) {
  if (!(p > 0)) return { log: null, boards: null, saw: null, cut: false };
  const up = ease(part(p, 0, 0.1)), along = part(p, 0.14, 0.86), off = part(p, 0.88, 1), cut = p > 0.14 && p < 0.86;
  const mid = [PIT.x, PIT.skid + (PIT.y - PIT.skid) * up, PIT.top * Math.min(1, up * 1.5)], go = ease(off);
  return { log: p < 0.88 ? mid : null, boards: p < 0.88 ? null : [PIT.x + (PIT.stack.x - PIT.x) * go, PIT.y + (PIT.stack.y - PIT.y) * go, PIT.top],
    saw: p > 0.1 && p < 0.88 ? [(along * 2 - 1) * (PIT.half - 3), cut ? STROKE * Math.sin(p * strokes * 2 * Math.PI) : 0] : null, cut };
}
