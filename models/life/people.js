// The passengers in the detailed style (PLAN §89), for 2x and 4x: gentlemen in frock coats with toppers, bowlers and caps, ladies in
// long skirts with flowered hats. As tall and in the same colours as their 1x pixel art (models/scenery/people.js), of which there is
// one for each. They face +x, their feet at z = 0. Every person has a stand and WALK steps of a walk.
import { P, box, cylZ, sph, hash } from '../../render/voxel.js';
import { pipe } from '../locos/plates.js';
import { PEOPLE_COLOURS as PC } from '../scenery/people.js';

export const KINDS = 24, WALK = 4;
const at = (list, r) => Math.floor(r * list.length) % list.length;
/** What person k wears: { lady, hat, flower, dress | coat, trousers } as places in PEOPLE_COLOURS. */
export function dressOf(k) {
  const r = j => hash(k * 31 + 7, j), lady = r(1) < 0.5;
  return lady ? { lady, hat: at(PC.hat, r(2)), flower: at(PC.flower, r(3)), dress: at(PC.dress, r(4)) } : { lady, hat: at(PC.hat, r(2)), coat: at(PC.coat, r(4)), trousers: at(PC.trousers, r(5)) };
}
/** An upright part, round about (cx, y 0): its half length and half width at each height, [[z, a, b, cx], ...] from below. */
function turned(rings, m) {
  const A = Math.max(...rings.map(r => r[1] + Math.abs(r[3] || 0))), B = Math.max(...rings.map(r => r[2]));
  const of = z => { let i = 0; while (i < rings.length - 2 && z > rings[i + 1][0]) i++; const p = rings[i], q = rings[i + 1], f = Math.max(0, Math.min(1, (z - p[0]) / (q[0] - p[0]))); return [p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f, (p[3] || 0) + ((q[3] || 0) - (p[3] || 0)) * f, (p[1] - q[1]) / (q[0] - p[0])]; };
  return P([-A, -B, rings[0][0], A, B, rings[rings.length - 1][0]], (X, Y, Z) => { const [a, b, c] = of(Z); return ((X - c) / a) ** 2 + (Y / b) ** 2 < 1; }, m, (X, Y, Z) => { const [a, b, c, s] = of(Z); return [(X - c) / a, Y / b * 1.1, s]; });
}
const HEAD = 0.86;

/** Person k; step null: standing, 0..WALK - 1: walking. */
export function person(S, k, step = null) {
  const d = dressOf(k), r = j => hash(k * 17 + 3, j), fine = S > 2, a = step === null ? null : step / WALK * 2 * Math.PI, sw = a === null ? 0 : Math.sin(a), up = a === null ? 0 : Math.abs(Math.cos(a)) * 0.25, out = [];
  const arm = (y, coat, hand, sh, fw, low) => { const h = [fw, y * 1.12, low], el = [(sh[0] + fw) / 2 - 0.35, y * 1.22, (sh[2] + low) / 2]; out.push(...pipe([sh, el, h], fine ? 0.42 : 0.46, coat), sph(...h, 0.4, hand)); return h; };
  if (d.lady) {
    const c = `dress${d.dress}`, D = `${c}D`, hem = sw * 0.25, fold = (X, Y) => fine && Math.cos(Math.atan2(Y, X) * 11) > 0.55;
    if (a !== null) for (const y of [-0.6, 0.6]) out.push(box(0.6 + sw * y * 1.6, 1.9 + sw * y * 1.6, y - 0.35, y + 0.35, 0, 0.5, 'soot'));
    // the skirt: full at the hem, a bustle behind, folds, a band near the ground
    out.push(turned([[0.15 + up, 1.95, 1.75, -0.15 + hem], [1.6 + up, 1.5, 1.4, -0.15 + hem * 0.6], [3.9 + up, 1.2, 1.1, -0.25], [5.3 + up, 0.7, 0.74, 0]], (X, Y, Z) => (Z < 0.75 + up || (S > 1 && Z > 1.25 + up && Z < 1.55 + up) || fold(X, Y) ? D : c)), sph(-0.95, 0, 4.4 + up, 0.75, c));
    out.push(turned([[5.2 + up, 0.68, 0.72], [6.3 + up, 1.05, 1, 0.1], [7.2 + up, 0.75, 1.15], [7.6 + up, 0.4, 0.5]], (X, Y, Z) => (Z < 5.5 + up ? D : X > 0.55 && Math.abs(Y) < 0.42 && Z > 5.8 + up ? 'linen' : fine && X > 0.4 && Math.abs(Y) < 0.6 ? D : c)));
    const z = 8.25 + up, bag = r(1) < 0.45, sun = !bag && r(1) < 0.75; for (const y of [-1, 1]) out.push(sph(0, y * 1.05, 7 + up, 0.52, c));
    const h = arm(1, c, 'glove', [0, 1.05, 6.95 + up], 0.75 + sw * 0.6, 4.7 + up); arm(-1, c, 'glove', [0, -1.05, 6.95 + up], sun ? 1.3 : 0.75 - sw * 0.6, 4.7 + up);
    if (bag) out.push(box(h[0] - 0.55, h[0] + 0.55, h[1] - 0.3, h[1] + 0.35, h[2] - 1.3, h[2] - 0.35, 'mahogD')); if (sun) out.push(...pipe([[1.35, -1.12, 5.2 + up], [1.75, -1.12, 0.3]], fine ? 0.17 : 0.25, 'cut'), ...pipe([[1.42, -1.12, 4.2 + up], [1.66, -1.12, 1.4]], fine ? 0.3 : 0.35, D));
    out.push(sph(0.05, 0, z, HEAD, 'skin'), sph(-0.3, 0, z + 0.15, 0.84, `hair${k % 3}`), sph(-0.95, 0, z + 0.1, 0.5, `hair${k % 3}`), ...face(S, z, 0.05));
    const hat = `hat${d.hat}`; out.push(turned([[z + 0.62, 1.2, 1.3, -0.35], [z + 0.86, 1.2, 1.3, -0.4]], hat), turned([[z + 0.8, 0.76, 0.8, -0.35], [z + 1.45, 0.6, 0.62, -0.45]], (X, Y, Z) => (Z < z + 1.05 ? `flower${d.flower}` : hat)), sph(0.1, 0.6, z + 1.2, 0.46, `flower${d.flower}`), sph(-0.45, 0.75, z + 1.25, 0.36, `flower${d.flower}`));
    return out;
  }
  const c = `coat${d.coat}`, D = `${c}D`, t = `trousers${d.trousers}`, kind = ['topper', 'bowler', 'cap'][Math.floor(r(2) * 3)], z = 8.25 + up, long = kind !== 'cap';
  for (const y of [-0.55, 0.55]) { const f = sw * Math.sign(y) * 1.45, lift = a === null ? 0 : Math.max(0, Math.cos(a) * Math.sign(y)) * 0.5; out.push(...pipe([[0, y, 4.6 + up], [f * 0.55 + 0.15, y, 2.4 + lift * 0.6], [f, y, 0.5 + lift]], fine ? 0.5 : 0.56, t), box(f - 0.45, f + 0.95, y - 0.4, y + 0.4, lift, 0.55 + lift, 'soot')); }
  const lapel = (X, Y, Z) => (X < 0.35 ? (fine && long && Z < 5.6 + up && X < -0.6 && Math.abs(Y) < 0.13 ? D : c) : Z > 6.3 + up && Math.abs(Y) < (Z - 6 - up) * 0.36 ? (Math.abs(Y) < 0.17 && Z < 7.35 + up ? 'tie' : 'linen') : fine && Math.abs(Y) < 0.13 ? D : fine && Math.abs(Math.abs(Y) - 0.35) < 0.14 && Math.abs((Z * 1.25) % 1 - 0.5) < 0.2 && Z < 6.2 + up ? 'brass' : c);
  out.push(turned([[(long ? 2.9 : 4) + up, long ? 1.25 : 1.05, 1.35, -0.1], [5.1 + up, 0.92, 1.12], [6.6 + up, 1.05, 1.4, 0.05], [7.35 + up, 0.75, 1.3], [7.7 + up, 0.42, 0.55]], lapel));
  const h = arm(1.3, c, 'skin', [0, 1.3, 7 + up], 0.45 - sw * 0.9, 4.25 + up); arm(-1.3, c, 'skin', [0, -1.3, 7 + up], r(3) < 0.35 ? 1.2 : 0.45 + sw * 0.9, 4.25 + up);
  if (r(3) < 0.35) out.push(...pipe([[1.35, -1.46, 4.5 + up], [1.7, -1.46, 0.1]], fine ? 0.16 : 0.25, 'mahogD'), sph(1.35, -1.46, 4.65 + up, 0.27, 'brass')); else if (r(3) > 0.65) out.push(box(h[0] - 1.15, h[0] + 1.15, h[1] - 0.35, h[1] + 0.4, h[2] - 1.9, h[2] - 0.35, (X, Y, Z) => (fine && (Math.abs(Math.abs(X - h[0]) - 0.6) < 0.14 || Z > h[2] - 0.6) ? 'mahogD' : 'mahog')));
  out.push(sph(0.05, 0, z, HEAD, 'skin'), sph(-0.22, 0, z + 0.05, 0.84, `hair${k % 3}`), ...face(S, z, 0.05)); if (r(4) < 0.6) out.push(r(4) < 0.3 ? sph(0.45, 0, z - 0.45, 0.58, `hair${k % 3}`) : box(0.7, 1.02, -0.4, 0.4, z - 0.4, z - 0.16, `hair${k % 3}`));
  const hat = `hat${d.hat}`, band = z0 => (X, Y, Z) => (Z < z0 ? 'hatBand' : hat);
  if (kind === 'topper') out.push(cylZ(-0.12, 0, 1.1, z + 0.52, z + 0.75, hat), turned([[z + 0.65, 0.8, 0.8, -0.12], [z + 1.3, 0.72, 0.72, -0.15], [z + 1.85, 0.8, 0.8, -0.18]], band(z + 0.9)));
  else if (kind === 'bowler') out.push(cylZ(-0.12, 0, 1.12, z + 0.5, z + 0.72, hat), turned([[z + 0.6, 0.84, 0.84, -0.12], [z + 1.1, 0.78, 0.78, -0.14], [z + 1.5, 0.45, 0.45, -0.16]], band(z + 0.9)));
  else out.push(turned([[z + 0.42, 0.9, 0.92, -0.12], [z + 0.78, 1.05, 1.05, -0.12], [z + 1.08, 0.65, 0.65, -0.15]], hat), box(0.6, 1.25, -0.55, 0.55, z + 0.45, z + 0.65, hat));
  return out;
}
/** Eyes, at 4x. */
const face = (S, z, x) => (S > 2 ? [-0.32, 0.32].map(y => box(x + 0.66, x + 0.92, y - 0.12, y + 0.12, z + 0.02, z + 0.27, 'hatBand')) : []);
