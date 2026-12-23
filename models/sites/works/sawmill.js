// The sawmill (PLAN §42, §77): a brick engine house with its tall pipe, the long shed of weathered boards under red tiles, open to
// the yard so that shafts, belts and benches show, and the saw's own canopy with the log carriage's rails out to the trunks.
// Moving parts and their places: models/wood/mill.js.
import { P, box, cylX, cylZ, bar, both, hall, vent, sign, heap, planks, barrel, wallLamp, flywheel, thin, win } from './parts.js';
import { roof, boards } from '../parts.js';
import { bargeboard, gutter } from '../walls.js';
import { cylY } from '../../locos/motion.js';
import { MILL, TRUNK_R, TRUNK_LEN } from '../../wood/mill.js';

const M = MILL, Y0 = -30, Y1 = -17, YC = (Y0 + Y1) / 2, EAVE = 11.6, TOP = 18;
const wood = (u, z, S) => boards(z, S, 'wboard', 1.25);
/** A pulley on the shaft with its belt down to a machine. */
const belt = (S, x, r, z) => [cylX(YC + 2, 9.4, r, x - 0.5, x + 0.5, 'paintM'), ...both(d => [bar([x, YC + 2 + d * r, 9.4], [x, YC + 3.4 + d * 0.7, z], thin(S, 0.2), 'mahogD')])];

export function shed(S) {
  const x0 = -42, x1 = M.mouth, bays = [-42, -31, -20, -9, 2, x1], pipe = M.pipe;
  const inside = (X, Y, Z) => Y > Y1 - 1 && Z > 0 && bays.slice(0, 5).some((b, i) => i !== 1 && X > b + 0.7 && X < bays[i + 1] - 0.7 && Z > (i === 3 ? 4.4 : 0.2) && Z < 9.6);
  const out = [box(x0, x1, Y0, Y0 + 1, -2, EAVE, (X, Y, Z) => wood(X, Z, S)), box(x0, x1, Y1 - 1, Y1, -2, EAVE, (X, Y, Z) => (inside(X, Y, Z) ? null : wood(X, Z, S))), box(x0, x1, Y0, Y1, -1, 0.75, 'plankD')];
  for (const b of bays) out.push(box(b - 0.6, b + 0.6, Y1 - 1, Y1 + 0.3, -1, EAVE, 'oak'), ...both(d => [bar([b, Y1 - 0.4, 6.4], [b + d * 2.6, Y1 - 0.4, 9.6], 0.35, 'oak')]).filter(p => p.b[0] > x0 - 0.6 && p.b[3] < x1 + 0.7));
  out.push(box(x0, x1, Y1 - 0.8, Y1 + 0.4, 9.6, 10.6, 'oak'));
  // the end over the saw: boards in the gable, open below
  out.push(P([x1 - 1, Y0, EAVE - 1, x1, Y1, TOP], (X, Y, Z) => Z < TOP - 0.4 - Math.abs(Y - YC) * (TOP - EAVE) / 7.2, (X, Y, Z) => (Math.abs(Y - YC) < 1.6 && Z > 13 && Z < 15.6 ? (Math.abs(Y - YC) > 1.25 || Z > 15.2 ? 'paintW' : 'glass') : boards(Y, S, 'wboard', 1.25)), () => [1, 0, 0]));
  out.push(...roof({ axis: 'x', c: YC, hw: 7.8, a: x0, b: x1 + 0.4, z0: EAVE - 0.4, z1: TOP + 0.4, S, cover: 'tile' }), ...vent(S, -26, -6, YC, TOP + 0.2), ...gutter('x', Y1 + 1.4, x0, x1, EAVE - 0.3, S));
  // the sliding doors of the second bay; what is at work in the others: a shaft under the beams, belts, a planing bench, a frame of planks
  out.push(box(-30.4, -20.6, Y1 - 0.2, Y1 + 0.35, 0.3, 9.4, (X, Y, Z) => (Math.abs(X + 25.5) < 0.15 ? 'soot' : S >= 2 && (Math.abs(Z - 2) < 0.3 || Math.abs(Z - 7.6) < 0.3) ? 'paintGo' : boards(X, S, 'paintGo', 1) === 'paintGoD' ? 'paintGd' : 'paintGo')));
  out.push(cylX(YC + 2, 9.4, thin(S, 0.3), x0, x1, 'bright'), ...belt(S, -37, 1.7, 3.6), ...belt(S, -13, 1.5, 3.4), ...belt(S, 7, 1.7, 3.8));
  out.push(box(-40.4, -33, Y1 - 6, Y1 - 2.2, 2.4, 3.2, 'steelg'), ...[-39.8, -34].map(x => box(x, x + 0.8, Y1 - 5.6, Y1 - 2.6, 0, 2.4, 'castI')), box(-41, -34.4, Y1 - 4.8, Y1 - 3.4, 3.2, 3.6, 'cut'), cylX(Y1 - 4.1, 3.4, 1.1, -36.8, -36.4, 'steelg'));
  out.push(...both(d => [box(-14.6 + d * 2.6, -13.9 + d * 2.6, Y1 - 5, Y1 - 4.3, 0, 7.4, 'paintGo')]), box(-17.6, -10.8, Y1 - 5, Y1 - 4.3, 7.4, 8.2, 'paintGo'), box(-19, -10, Y1 - 5.6, Y1 - 3.6, 2.6, 3.4, 'cut'));
  out.push({ ...planks(S, -8, 1, Y1 - 5, Y1 - 1.2, 5.6) }, box(3.4, 12.6, Y1 - 6, Y1 - 2, 2.6, 3.4, 'plank'), ...[4, 11].map(x => box(x, x + 0.8, Y1 - 5.6, Y1 - 2.4, 0, 2.6, 'oak')), cylX(Y1 - 4, 3.6, 1.4, 6.8, 7.2, 'bright'));
  out.push(sign(S, 'SAW MILL', -25.5, YC + 7.7, 11.4, 0.375, { bg: 'paintG', fg: 'gilt' }), ...wallLamp(S, -9, Y1 + 0.3, 7.6));
  // the engine house: its gable to the yard, a tall window, the flywheel's slot, the pipe through its roof
  const e = { x0: -61.5, x1: -42, y0: -31, y1: -16.4 }, zE = 13, xc = (e.x0 + e.x1) / 2;
  out.push(...hall(S, { ...e, H: zE, R: 6.4, kind: 'red', piers: [-61, -42.6], on: { r: [win(-57.6, 3, 2.8, 7), win(-46, 3, 2.8, 7), { t: 'door', c: xc, w: 3, h: 8, paint: 'paintGo', plank: true }], b: [win(-27, 4, 2.4, 6), win(-20.6, 4, 2.4, 6)] } }));
  out.push(cylZ(pipe[0], pipe[1], 1.5, 15, pipe[2] - 0.6, (X, Y, Z) => (S >= 2 && ((Z + 0.4) % 4) < 0.4 ? 'castI' : 'soot')), cylZ(pipe[0], pipe[1], 2, 15, 17.6, 'ashlarD'), cylZ(pipe[0], pipe[1], 2.1, pipe[2] - 1.6, pipe[2], 'castI'), cylZ(pipe[0], pipe[1], 1.2, pipe[2] - 0.2, pipe[2] + 0.02, 'soot'), ...(S >= 4 ? both(d => [bar([pipe[0], pipe[1], 26], [pipe[0] + d * 6, pipe[1], 17.6], 0.12, 'castI')]) : []));
  return [...out, ...barrel(S, -41, Y1 + 1.6), ...barrel(S, -39.2, Y1 + 1.9, 1.9)];
}

/** The saw's end: canopy, bench, rails, the trunks that wait, sawdust. */
export function saw(S) {
  const out = [], x0 = M.mouth, xp = x0 + 12, log = (y, z, dx, seed) => { const a = M.stack.x - TRUNK_LEN / 2 + dx, b = a + TRUNK_LEN; return [cylX(y, z, TRUNK_R, a, b, (X, Y, Z) => { const r = Math.hypot(Y - y, Z - z); if (X > a + 0.3 && X < b - 0.3) return S >= 2 && ((Math.atan2(Z - z, Y - y) * 5 + Math.sin(X * 0.4 + seed) + 40) % 2) < 0.5 ? 'barkD' : 'bark'; return r > TRUNK_R - 0.35 ? 'bark' : S >= 4 && (Math.abs(r - 1) < 0.13 || r < 0.2) ? 'cutD' : 'cut'; })]; };
  out.push(...roof({ axis: 'x', c: YC, hw: 7.8, a: x0 + 0.2, b: xp + 1.4, z0: EAVE - 0.4, z1: TOP + 0.4, S, cover: 'tile' }), ...bargeboard('x', YC, 7.8, xp + 1.4, EAVE - 0.4, TOP + 0.5, S, {}));
  for (const y of [Y0 + 0.6, Y1 - 0.3]) out.push(box(xp - 0.6, xp + 0.6, y - 0.6, y + 0.6, -1, EAVE, 'oak'), box(xp - 1, xp + 1, y - 1, y + 1, -1, 1, 'ashlar'), bar([xp, y, 7.6], [xp - 3.2, y, EAVE - 0.6], 0.35, 'oak'), box(x0, xp + 0.6, y - 0.4, y + 0.4, EAVE - 1.2, EAVE - 0.3, 'oak'));
  out.push(box(xp - 0.5, xp + 0.5, Y0, Y1, EAVE - 1.2, EAVE - 0.3, 'oak'), box(xp - 0.3, xp + 0.3, YC - 0.3, YC + 0.3, EAVE - 0.4, TOP - 0.6, 'oak'));
  // the bench the blade stands in: iron top on timber, a guard, the pulley that drives it
  const { x, y } = M.saw; out.push(box(x - 7, x + 7, y - 1.4, y + 1.5, 2.6, 3.6, (X, Y, Z) => (Math.abs(Y - y) < 0.7 && Math.abs(X - x) < 6.3 && Z > 3 ? 'soot' : 'steelg')), ...[-6.4, -2, 2, 5.6].map(d => box(x + d, x + d + 0.8, y - 1.1, y + 1.2, 0, 2.6, 'oak')), box(x - 6.4, x + 6.4, y + 0.9, y + 1.2, 0.4, 2.2, (X, Y, Z) => boards(Z, S, 'plank', 1)), cylY(x, 1.7, 1.2, y + 1.3, y + 1.9, 'paintM'));
  for (const d of [-1.9, 1.9]) out.push(box(x0 - 2, 58, M.y + d - 0.3, M.y + d + 0.3, 0.6, 1.1, 'bright')); for (let u = x0; u < 58; u += S >= 2 ? 2.5 : 4) out.push(box(u, u + 1, M.y - 3, M.y + 3, -0.4, 0.7, 'oak'));
  out.push(...log(-30, TRUNK_R, 0, 1), ...log(-26.2, TRUNK_R, 0.6, 4), ...log(-28.1, TRUNK_R + 3.4, -0.4, 7), ...[37, 53].map(u => box(u - 0.6, u + 0.6, -32, -24, -0.6, 0.6, 'oak')), ...(S >= 2 ? [box(36.7, 37.2, -24.1, -23.6, 0, 3.4, 'oak'), box(52.8, 53.3, -24.1, -23.6, 0, 3.4, 'oak')] : []));
  return [...out, heap(S, x0 + 17, -27.2, 4.4, 4.4, 'sawdust', 'cut', 2), ...barrel(S, 60.4, -29.6)];
}
