// The grand station (PLAN §35, §76), after the red-brick termini of the 1870s: a tall hall with round-headed windows between
// stone piers, a clock tower at its end, a great arch over the doors; the concourse and subway stairs. Written with the
// platform at +x (base.js `front`). Origin: the tile's middle at rail height.
import { P, box, cylZ, sph, cone } from '../../render/voxel.js';
import { roof, skin, bricks, quoin } from '../sites/parts.js';
import { shell, gutter } from '../sites/walls.js';
import { steps, awning } from '../sites/front.js';
import { gasLamp } from '../sites/garden.js';
import { FLOOR as F, OVER, front, about, both, flags, dial, words, edging, louvre } from './base.js';
import { bench, luggage } from './platform.js';

const X1 = 5, H = 27, R = 6.6, HW = 6, END = 7;
/** Distance outside the edge of a round-headed opening (negative: inside). */
const round = (u, z, c, w, z0, spring) => { const x = Math.abs(u - c), r = w / 2; return z < spring ? Math.max(x - r, z0 - z) : Math.hypot(x, z - spring) - r; };
/** A round-headed window at depth d in the wall: stone surround, two lights and a ring of tracery; undefined outside it. */
function arched(u, z, d, S, { c, w = 4.2, z0 = F + 3.4, spring = 16.4, doors = 0 }) {
  const e = round(u, z, c, w, z0, spring), t = S >= 4 ? 0.14 : S >= 2 ? 0.26 : 0;
  if (e > 1) return z < z0 && z > z0 - 0.6 && Math.abs(u - c) < w / 2 + 0.7 && !doors ? 'ashlar' : undefined;
  if (e > 0) return S >= 4 && z > spring && Math.floor((Math.atan2(z - spring, u - c) + 9) / 0.24) & 1 ? 'wallY' : S >= 4 && e > 0.75 ? 'ashlarD' : 'ashlar';
  if (d < 0.4) return null;
  const x = Math.abs(u - c), v = z - z0;
  if (doors && v < doors) { const p = x % (w / 4); return x < t * 1.3 || v > doors - 0.4 || e > -0.3 ? 'paintW' : S >= 2 && (p < t || p > w / 4 - t) ? 'soot' : v > 2.6 && v < doors - 1 && p > 0.4 && p < w / 4 - 0.4 ? 'glass' : S >= 4 && v > 2 && v < 2.3 && p < 0.5 ? 'brass' : 'mahog'; }
  if (S < 2) return z > spring + w / 2 - 0.6 ? 'ashlar' : 'glass';
  if (e > -0.28 || x < t || Math.abs(z - spring) < t) return 'paintW';
  if (z > spring) { const r = Math.hypot(u - c, z - spring); return Math.abs(r - w * 0.27) < t || (r > w * 0.27 && Math.abs((((Math.atan2(z - spring, u - c) / Math.PI * 6) % 1) + 1) % 1 - 0.5) < 0.09) ? 'paintW' : 'glass'; }
  return Math.abs(((v + 0.1) % 3.2) - 1.6) < t ? 'paintW' : 'glass';
}
/** The hall's walls. wins: middles of its windows per face; piers: of its stone piers, front and back; door: the great arch. */
function walls(S, a, b, { wins, piers, ends = [], doors = null }) {
  return (X, Y, Z) => {
    const dF = X1 - X, dB = X + X1, dR = b - Y, dL = Y - a, d = Math.min(dF, dB, ends.includes(1) ? dR : 9, ends.includes(-1) ? dL : 9), side = d < Math.min(dF, dB), u = side ? X : Y, far = !side && dB < dF;
    if (Z < F + 0.5) return Z > F ? 'ashlar' : Z < 1.4 ? 'wallB' : skin('ashlar', u, Z, S);
    if (Z > H - 2.6) return Z > H - 0.9 ? 'ashlar' : Z > H - 1.5 ? (S >= 4 ? (Math.floor((u + 60) / 0.5) & 1 ? 'ashlar' : 'soot') : 'ashlarD') : S >= 2 && Z < H - 1.9 && Math.abs(((u + 60) % 2) - 1) < 0.5 ? 'wallY' : bricks(u, Z, S);
    if (side) { const m = arched(u, Z, d, S, { c: 0, w: 4 }); return m !== undefined ? m : S >= 2 && quoin(X1 - Math.abs(X), Z) ? 'ashlar' : Z > 17 && Z < 17.5 ? 'ashlar' : bricks(u, Z, S); }
    if (doors) { const m = arched(u, Z, d, S, doors); if (m !== undefined) return m; }
    for (const c of wins) { const m = arched(u, Z, d, S, { c }); if (m !== undefined) return m; }
    if (piers.some(p => Math.abs(Y - p) < 0.9)) return skin('ashlar', Y - (far ? 1 : 0), Z, S);
    return Z > 16.1 && Z < 16.7 ? 'ashlar' : S >= 4 && Z > 14.6 && Z < 15.1 ? 'wallY' : bricks(u, Z, S);
  };
}
function hall(S, { l = false, r = false, wins, piers, doors = null }) {
  const a = l ? -END : -OVER, b = r ? END : OVER, ends = [l && -1, r && 1].filter(Boolean), m = walls(S, a, b, { wins, piers, ends, doors });
  return [...shell({ x0: -X1, x1: X1, y0: a, y1: b, z1: H, foot: -8 }, m), ...both(d => piers.filter(p => p > a && p < b + 0.1).map(p => box(d > 0 ? X1 : -X1 - 0.5, d > 0 ? X1 + 0.5 : -X1, p - 0.75, p + 0.75, 0, H - 2.8, (X, Y, Z) => skin('ashlar', Y, Z, S)))),
    box(-X1 - 0.6, X1 + 0.6, a, b, H - 0.5, H + 0.3, 'ashlar'), box(X1 - 0.5, 8.2, a, b, -1.5, F, (X, Y, Z) => (Z > F - 0.4 ? flags(Y, X, S) : edging(X, Z, S))),
    ...roof({ axis: 'y', c: 0, hw: HW + 0.3, a, b, z0: H + 0.1, z1: H + R, S, cover: 'slate', crest: false }), ...both(d => gutter('y', d * (HW + 0.3), a, b, H + 0.5, S)),
    // a glazed lantern along the ridge
    box(-1.3, 1.3, a, b, H + R - 1.6, H + R + 0.6, (X, Y) => (S >= 2 && ((Y + 40) % 2) < (S >= 4 ? 0.3 : 0.5) ? 'paintW' : 'glass')), ...roof({ axis: 'y', c: 0, hw: 1.8, a, b, z0: H + R + 0.5, z1: H + R + 1.8, S, t: 0.3, cover: 'lead' }), ...(S >= 4 ? Array.from({ length: 11 }, (_, i) => box(-0.13, 0.13, -8 + i * 1.6, -7.6 + i * 1.6, H + R + 1.8, H + R + 2.4, 'castI')) : [])].filter(p => p.b[4] > a - 1.5 && p.b[1] < b + 1.5);
}
export const hallBay = S => front(hall(S, { wins: [-4, 4], piers: [-8, 0, 8] }));

/** A gable in steps and curves over the hall's end, its face at y g looking to `dir`, w thick, down to z0. */
const STEPS = [[HW + 0.4, 1.6], [4.6, 4.2], [3.4, 6.6], [2, 9.6], [1, 11]], stepped = y => { const s = STEPS.find(([w], i) => y > (STEPS[i + 1]?.[0] ?? -1)); return s && y <= HW + 0.4 ? s[1] : -9; };
function gable(S, g, dir, w = 1.2, z0 = H) {
  return [P([-HW - 0.4, Math.min(g, g - w * dir), z0, HW + 0.4, Math.max(g, g - w * dir), H + 11.4], (X, Y, Z) => (Z < H ? Math.abs(X) < X1 + 0.5 : Z - H < stepped(Math.abs(X))), (X, Y, Z) => {
    if (Z < H) return Z < 1.4 ? 'wallB' : Z < F + 0.5 || Math.abs(X) > X1 - 0.8 || (Z > 16.1 && Z < 16.7) ? 'ashlar' : bricks(X, Z, S);
    const e = stepped(Math.abs(X)) - (Z - H), r = Math.hypot(X, Z - H - 4.2); return e < 0.7 || stepped(Math.abs(X) + 0.55) < Z - H ? 'ashlar' : r < 1.9 ? (r > 1.6 || (S >= 4 && Math.abs((((Math.atan2(Z - H - 4.2, X) / Math.PI * 3) % 1) + 1) % 1 - 0.5) < 0.12) || r < 0.4 ? 'ashlar' : 'glass') : r < 2.4 ? 'wallY' : bricks(X, Z, S);
  }, () => [0, dir, 0])];
}

/** An end with a gable in steps and curves, a rose window in it. dir -1: closed at -x of the model. */
export function hallEnd(S, dir) {
  const g = dir * END;
  return front([...hall(S, { l: dir < 0, r: dir > 0, wins: [-dir * 1.5], piers: [dir * 5.4, -dir * 8] }),
    ...gable(S, g, dir),
    ...both(q => [cylZ(q * (HW - 0.2), g - 0.6 * dir, 0.35, H + 1.6, H + 3, 'ashlar'), sph(q * (HW - 0.2), g - 0.6 * dir, H + 3.5, 0.65, 'ashlar')]), sph(0, g - 0.6 * dir, H + 11.9, 0.75, 'ashlar'),
    ...(S >= 2 ? about(gasBeds(S)) : [])]);
}
const gasBeds = S => gasLamp(7, 0, S, 8.5);

/** The entrance: a great arch with a fan of glass over the doors, under a stone gable; steps and lamps to the street. */
export function hallDoor(S) {
  const say = words(S, 'STATION', S >= 4 ? 0.25 : 0.5), ped = d => { const p = [P([X1 - 1, -8, H, X1 + 0.7, 8, H + 6.6], (X, Y, Z) => Z - H <= 6.3 * (1 - Math.abs(Y) / 8), (X, Y, Z) => { const e = 6.3 * (1 - Math.abs(Y) / 8) - (Z - H), r = Math.hypot(Y, Z - H - 2.4); return e < 0.9 || Z < H + 0.6 ? 'ashlar' : r < 1.7 ? dial(-Y, Z - H - 2.4, 1.7, S, 'gilt') : r < 2.1 ? 'ashlar' : bricks(Y, Z, S); }, () => [1, 0, 0]), ...roof({ axis: 'x', c: 0, hw: 8.3, a: -0.4, b: X1 + 1, z0: H + 0.1, z1: H + 6.9, S, t: 0.4, cover: 'slate', crest: false })]; return d > 0 ? p : about(p); };
  const arch = { c: 0, w: 9.6, z0: F, spring: 14.6, doors: 6.6 };
  return front([...hall(S, { wins: [], piers: [-8, 8], doors: arch }), ...ped(1), ...ped(-1),
    ...about([...steps(X1, 0, 5, F, S, 3), box(X1 + 0.1, X1 + 0.5, -4.6, 4.6, 21.6, 23.6, (X, Y, Z) => (say(-Y, Z - 22.6) ? 'gilt' : 'paintB')), ...both(d => gasLamp(7.2, d * 6.6, S, 8.5))])]);
}

/** The clock tower: a dial on every side, a belfry with louvres, a green copper spire between pinnacles.
 *  sides: where the hall goes on. */
export function clockTower(S, sides = [-1, 1]) {
  const h = 6.6, D = 41, top = 47.5, bands = [6, 15.4, 24, 33.6];
  const face = (X, Y, Z) => {
    const dx = h - Math.abs(X), dy = h - Math.abs(Y), side = dy < dx, u = side ? X : X > 0 ? -Y : Y, a = Math.abs(u), d = Math.min(dx, dy); if (d > 1.2) return 'wallB';
    if (Z < F) return Z < 1.4 ? 'wallB' : skin('ashlar', u, Z, S);
    if (bands.some(z => Z > z && Z < z + 0.7) || Z > top - 0.8) return 'ashlar';
    if (Z > 34.3) { const q = dial(u, Z - D, 4, S, 'castI'); if (q) return q; const r = Math.hypot(u, Z - D); return r < 4.5 ? 'gilt' : a > h - 1.2 || r < 5 ? 'ashlar' : bricks(u, Z, S); }
    if (S >= 2 ? quoin(h - a, Z, 1.4, 0.8) : a > h - 1) return 'ashlar';
    if (Z > 24.7) { const e = Math.min(...[-2.2, 2.2].map(c => round(u, Z, c, 2.8, 26, 30.4))); return e < 0 ? (d < 0.4 ? null : louvre(Z, S)) : e < 0.7 ? 'ashlar' : bricks(u, Z, S); }
    for (const [z0, s] of [[F + 3, 12.2], [17, 21.4]]) { const m = arched(u, Z, d, S, { c: 0, w: 2.2, z0, spring: s }); if (m !== undefined) return m; }
    return bricks(u, Z, S);
  };
  const spire = Z => (h + 0.2) * (1 - (Z - top - 1.4) / 17) ** 1.15, ridge = (X, Y) => (S >= 4 && Math.abs(Math.abs(X) - Math.abs(Y)) < 0.3 ? 'copperL' : S >= 2 && ((Math.min(Math.abs(X), Math.abs(Y)) + 0.9) % 1.8) < 0.3 ? 'copperL' : 'copperV');
  // a gable wall closes the hall's roof against it
  return front([...sides.flatMap(d => gable(S, d * 8, d, 1.6, -8)), box(X1 - 0.5, 8.2, -8, 8, -1.5, F, (X, Y, Z) => (Z > F - 0.4 ? flags(Y, X, S) : edging(X, Z, S))), box(-h, h, -h, h, 0, top, face), box(-h, h, -h, h, -8, 0.2, 'wallB'), box(-h - 0.8, h + 0.8, -h - 0.8, h + 0.8, top, top + 0.7, 'ashlar'), box(-h - 0.4, h + 0.4, -h - 0.4, h + 0.4, top + 0.7, top + 1.4, 'ashlar'), ...(S >= 4 ? [box(-h - 0.5, h + 0.5, -h - 0.5, h + 0.5, top - 0.7, top, (X, Y) => (Math.floor((X + Y + 60) / 0.6) & 1 ? 'ashlar' : 'ashlarD'))] : []),
    P([-h, -h, top + 1.4, h, h, top + 18], (X, Y, Z) => Math.max(Math.abs(X), Math.abs(Y)) <= spire(Z), ridge, (X, Y) => (Math.abs(X) > Math.abs(Y) ? [Math.sign(X), 0, 0.45] : [0, Math.sign(Y), 0.45])),
    cylZ(0, 0, S >= 4 ? 0.18 : 0.3, top + 16, top + 22.5, 'castI'), sph(0, 0, top + 18.4, 0.8, 'gilt'), box(-0.13, 0.13, -1.4, 1.4, top + 20.6, top + 21, 'gilt'), box(-0.13, 0.13, 0.8, 1.6, top + 20.2, top + 21.4, 'gilt'),
    ...both(a => both(b => [box(a * (h - 0.4) - 0.8, a * (h - 0.4) + 0.8, b * (h - 0.4) - 0.8, b * (h - 0.4) + 0.8, top + 1.4, top + 3.6, 'ashlar'), cone(a * (h - 0.4), b * (h - 0.4), top + 3.6, top + 6.8, 0.8, 0.1, 'ashlar'), ...(S >= 2 ? [sph(a * (h - 0.4), b * (h - 0.4), top + 6.8, 0.35, 'gilt')] : [])]))]);
}

/** Stairs down to the subway in a platform tile, inside iron railings, a lamp and its name over them; y0..y1 across. */
export function subway(S, y0, y1) {
  const ym = (y0 + y1) / 2, w = S >= 4 ? 0.13 : 0.25, st = S >= 4 ? 0.6 : S >= 2 ? 1 : 2, say = words(S, 'SUBWAY'), out = [box(-6, 6, y0, y1, F - 0.3, F + 0.13, X => { const u = X + 6, i = Math.floor(u / 1.3); return i > 6 ? 'soot' : S >= 2 && u - i * 1.3 < 0.3 ? 'soot' : ['ashlar', 'ashlar', 'ashlarD', 'flagVd', 'lead', 'castI', 'castI'][i]; })];
  for (const y of [y0, y1]) { out.push(box(-6, 6.2, y - w, y + w, F + 2.7, F + 3, 'paintG'), box(-6, 6.2, y - w, y + w, F + 0.4, F + 0.6, 'paintG')); for (let x = -6; x < 6.2; x += st) out.push(box(x, x + 2 * w, y - w, y + w, F, F + 2.8, 'paintG')); out.push(box(-6.3, -5.8, y - 0.3, y + 0.3, F, F + 3.4, 'paintG'), sph(-6.05, y, F + 3.6, 0.35, 'brass')); }
  out.push(box(6, 6.2, y0, y1, F + 2.7, F + 3, 'paintG')); for (let y = y0; y < y1; y += st) out.push(box(6, 6.2, y, y + 2 * w, F, F + 2.8, 'paintG'));
  return [...out, ...both(d => [box(-6.2, -5.9, ym + d * (y1 - y0) / 2 - 0.15, ym + d * (y1 - y0) / 2 + 0.15, F + 3, F + 7.4, 'paintG')]), box(-6.3, -5.8, Math.min(y0, ym - 3.3), Math.max(y1, ym + 3.3), F + 5.9, F + 7.7, (X, Y, Z) => (Z < F + 6.13 || Z > F + 7.47 || say((X > -6.05 ? 1 : -1) * (Y - ym), Z - F - 6.8) ? 'paintW' : 'paintB')), ...gasLamp(6.1, ym, S, F + 7.5, F)];
}

/** A concourse tile at platform height: a pattern of flags; kind '' | 'seat' (a bench, luggage) | 'kiosk' (a bookstall). */
export function concourse(S, kind = '') {
  const pave = (X, Y) => { const u = Math.abs(((X + 8) % 8) - 4), v = Math.abs(((Y + 8) % 8) - 4), q = Math.max(u, v); return S < 2 ? 'flagV' : q > 3.6 ? 'ashlarD' : q < 0.8 ? 'wallR' : q < 1.2 ? 'ashlar' : flags(X, Y, S); };
  const out = [box(-8, 8, -8, 8, -1.5, F, (X, Y, Z) => (Z > F - 0.4 ? pave(X, Y) : Z > F - 0.9 ? 'ashlar' : edging(X + Y, Z, S)))], up = (parts, x, y) => parts.map(({ b, f, m, n }) => ({ b: [b[0] + x, b[1] + y, b[2] + F, b[3] + x, b[4] + y, b[5] + F], f: f && ((X, Y, Z) => f(X - x, Y - y, Z - F)), m: typeof m === 'function' ? (X, Y, Z) => m(X - x, Y - y, Z - F) : m, n: n && ((X, Y, Z, e) => n(X - x, Y - y, Z - F, e)) }));
  if (kind === 'seat') return [...out, ...up(bench(S, true), 2.5, 3), ...up(luggage(S, 0), -3.6, -3.4), ...up(gasLamp(0, 0, S, 8.6, 0), -6, 5)];
  if (kind !== 'kiosk') return out;
  const PAPER = ['paintW', 'blind', 'paintM', 'paintB', 'ochreV', 'paintGo'], say = words(S, 'BOOKS');
  const wall = (X, Y, Z) => { const v = Z - F, s = Math.abs(X) > 4.75, u = s ? Y : X; if (v < 2.4) return S >= 4 && ((u + 40) % 1.6) < 0.25 ? 'soot' : 'paintG'; if (v > 6.4 || Math.abs(u - (s ? 3 : 0)) > (s ? 2 : 4.4)) return 'paintG'; if (S < 2) return Math.floor(u + v + 40) % 3 ? 'paintW' : 'paintM'; const r = Math.floor((v - 2.4) / 1.35), q = Math.floor((u + 40) / 1); return (v - 2.4) % 1.35 < 0.25 ? 'oak' : ((u + 40) % 1) < 0.2 ? 'soot' : PAPER[(q * 7 + r * 3) % 6]; };
  return [...out, box(-5, 5, 0.8, 5.4, F, F + 7, wall), box(-5.2, 5.2, 0.4, 0.8, F + 2.1, F + 2.4, 'oak'), box(-5.2, 5.2, 5.4, 5.8, F + 2.1, F + 2.4, 'oak'), box(-5.3, 5.3, 0.5, 5.7, F + 7, F + 9, (X, Y, Z) => { const v = Z - F - 8, o = Y > 3 ? X : -X; return Y < 0.7 || Y > 5.5 ? (say(o, v) ? 'gilt' : 'paintG') : 'paintG'; }), ...roof({ axis: 'x', c: 3.1, hw: 3.4, a: -5.8, b: 5.8, z0: F + 8.8, z1: F + 11, S, hip: 3, t: 0.4, cover: 'lead' }),
    ...front(awning(S, -0.5, -5, 5, F + 7.2, 'paintW', { deep: 2.2, b: 'paintM', drop: 1.2 })), ...about(front(awning(S, 5.7, -5, 5, F + 7.2, 'paintW', { deep: 2.2, b: 'paintM', drop: 1.2 })))];
}
