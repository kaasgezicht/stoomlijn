// What all wagons and coaches stand on (PLAN §74): solebars and headstocks with buffers, axleguards with their boxes and leaf
// springs, or two bogies; brakes; and the wheels, as live gear and for the small sprites. Units as in kit.js: 4.4 a metre
// across and up; wheels on z = 0, their middle R above it, the floor on z = 4.7.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { wheel } from '../kit.js';
import { beam } from '../locos/british.js';
import { both, side, pipe, rivets, letters, textWidth, every } from '../locos/plates.js';

export const R = 2.2, FLOOR = 4.7, YW = 3.4;

/** The live wheels at xs; disc: wooden (Mansell) wheels, else spoked. */
export const wheels = (xs, { r = R, paint = 'castI', disc = false } = {}) => ({ yw: YW, small: xs.map(x => [x, r, 8]), paint, disc });
export const wheelsSmall = (xs, ph, r = R) => both(s => xs.map(x => wheel(x, s * 3.6, r, ph * Math.PI / 4)));
export const bogieAxles = (xs, base = 2.9) => xs.flatMap(x => [x - base, x + base]);

/** Leaves of a spring over an axlebox at x: the longest on top, its ends in shoes. */
const spring = (S, x, s, z, half, m) => (S < 2 ? [] : [...[0, 1, 2].map(i => P([x - half + i * 0.6, side(s, 4.45, 4.9)[0], z - 0.1, x + half - i * 0.6, side(s, 4.45, 4.9)[1], z + 1.6], (X, Y, Z) => { const q = z + 0.55 - i * 0.26 + (X - x) ** 2 * 0.14; return Z > q && Z < q + 0.26; }, i === 1 ? 'castI' : m)),
  box(x - 0.3, x + 0.3, ...side(s, 4.45, 5), z - 0.1, z + 0.85, 'soot'), ...[-half, half].map(d => box(x + d - 0.2, x + d + 0.2, ...side(s, 4.45, 4.95), z + 1, z + 1.75, 'soot'))]);
const axlebox = (S, x, s, r) => [box(x - 0.65, x + 0.65, ...side(s, 4.1, 4.9), r - 0.65, r + 0.65, 'soot'), ...(S > 1 ? [box(x - 0.42, x + 0.42, ...side(s, 4.85, 5.1), r - 0.4, r + 0.4, 'castI')] : [])];

/** Solebars from -L to L, headstocks with buffers, hooks and hoses; `paint` of the frame. */
export const frame = (S, L, { paint = 'soot', head = paint, len = 1.7, mark = 'white' } = {}) => [
  box(-L + 0.6, L - 0.6, -2.4, 2.4, 3.3, 4.5, 'coal'),
  ...both(s => [box(-L + 0.6, L - 0.6, ...side(s, 3.95, 4.45), 3.4, FLOOR, (X, Y, Z) => (S > 2 && (rivets(X, Z - 4.4, 1.5) || rivets(X, Z - 3.7, 1.5)) ? 'rivet' : paint)),
    ...(S > 1 ? [box(-1.1, 1.1, ...side(s, 4.4, 4.6), 3.65, 4.45, (X, Y, Z) => (Math.abs(X) > 0.85 || Math.abs(Z - 4.05) > 0.25 || (S > 2 && every(X, 0.5)) ? 'soot' : mark))] : [])]),                       // the builder's plate
  ...beam(S, L, 1, 4.9, { paint: head, house: 'soot', len, zb: 4.3, bottom: 3.2, line: head, r: 0.9 }), ...beam(S, -L, -1, 4.9, { paint: head, house: 'soot', len, zb: 4.3, bottom: 3.2, line: head, r: 0.9 }),
];

/** Axleguards of a four-wheeled vehicle at xs, brake blocks inside the wheels, the rod between them. */
export const guards = (S, xs, { m = 'castI', half = 2.5 } = {}) => [
  ...both(s => xs.flatMap(x => [
    P([x - 2, side(s, 4.05, 4.3)[0], 1.5, x + 2, side(s, 4.05, 4.3)[1], 3.6], (X, Y, Z) => { const a = Math.abs(X - x), o = 0.65 + (Z - 1.5) * 0.6; return a < o && (Z < 2.9 || a > o - 0.5); }, 'soot'),
    ...axlebox(S, x, s, R), ...spring(S, x, s, R + 0.45, half, m)])),
  ...(S > 1 ? both(s => [...pipe([[xs[0] + 2, s * 4.2, 1.65], [xs[1] - 2, s * 4.2, 1.65]], 0.16, 'castI'),
    ...xs.map((x, i) => { const d = i ? -1 : 1; return P([Math.min(x + d * (R + 0.15), x + d * (R + 0.95)), side(s, 3, 3.8)[0], 1.2, Math.max(x + d * (R + 0.15), x + d * (R + 0.95)), side(s, 3, 3.8)[1], 3.2], (X, Y, Z) => Math.hypot(X - x, Z - R) < R + 0.75 && Math.hypot(X - x, Z - R) > R + 0.12, 'rivet'); })]) : []),
];

/** A long hand brake lever along the side, in its guide, from its shaft in the middle. */
export const lever = (S, s, x0, x1) => (S < 2 ? [] : [...pipe([[x0, s * 4.95, 2], [x0 + (x1 - x0) * 0.3, s * 4.95, 2.6], [x1, s * 5, 2.9]], 0.2, 'castI'), cylZ(x1, s * 5, 0.28, 2.7, 3.1, 'white'), box(x1 - Math.sign(x1 - x0) * 1.2 - 0.12, x1 - Math.sign(x1 - x0) * 1.2 + 0.12, ...side(s, 4.8, 5.2), 1.7, 3.8, 'castI'),
  P([x0 - 0.5, side(s, 3.2, 5)[0], 1.5, x0 + 0.5, side(s, 3.2, 5)[1], 2.5], (X, Y, Z) => Math.hypot(X - x0, Z - 2) < 0.4, 'castI')]);

/** A four-wheeled bogie with its middle at x: plate frames dipping between the wheels, boxes, springs, bolster. */
export const bogie = (S, x, base = 2.9, m = 'soot') => [
  box(x - 0.9, x + 0.9, -3, 3, 2, 4.6, 'coal'),
  ...both(s => [
    P([x - base - 1.3, side(s, 4, 4.3)[0], 1.7, x + base + 1.3, side(s, 4, 4.3)[1], 3.7], (X, Y, Z) => { const a = Math.abs(X - x); return Z < 3.7 - Math.max(0, a - base - 0.4) * 0.9 && Z > (a > base - 0.9 ? 2 : 2 + Math.min(0.75, (base - 0.9 - a) * 0.9)) && !(a > 0.95 && a < 1.45 && Z < 3.2 && Z > 2.9); }, (X, Y, Z) => (S > 2 && rivets(X - x, Z - 3.45, 0.75) ? 'rivet' : m)),
    box(x - 0.85, x + 0.85, ...side(s, 4.2, 4.75), 3.05, 3.4, 'castI'), box(x - 0.85, x + 0.85, ...side(s, 4.2, 4.75), 1.7, 2, 'castI'),
    ...(S > 1 ? [-0.45, 0.45].flatMap(d => [cylZ(x + d, s * 4.45, 0.36, 2, 3.05, (X, Y, Z) => (every(Z, 0.5, 0.25) ? 'coal' : 'ash'))]) : [box(x - 0.8, x + 0.8, ...side(s, 4.2, 4.7), 2, 3, 'castI')]),
    ...[x - base, x + base].flatMap(a => [...axlebox(S, a, s, R), ...(S > 1 ? [box(a - 0.18, a + 0.18, ...side(s, 4.3, 4.7), R + 0.6, 3.7, 'castI')] : [])]),
  ]),
];

/** A truss rod under a long frame between x0 and x1, its queen posts at ±q. */
export const truss = (S, x, q, m = 'castI') => both(s => [...pipe([[-x, s * 4.2, 3.4], [-q, s * 4.2, 2.1], [q, s * 4.2, 2.1], [x, s * 4.2, 3.4]], S > 1 ? 0.18 : 0.3, m), ...[-q, q].map(a => box(a - 0.22, a + 0.22, ...side(s, 4, 4.4), 2, 3.5, m))]);

/** Letters on both sides: (X, Y, Z) -> is there ink; middle at (x, z), size 1 is five pixels high at 4x; flip: x
 *  from the left as one reads. Its left end keeps to quarters of a unit. Keep a lettered side at y = 4.5 or 4.75: at 4.625 its rows fall between the pixels at an angle. Below 4x a stroke where they are. */
export const words = (S, text, x, z, size = 1, flip = false) => {
  const ink = letters(text), w = textWidth(text) * size;
  return (X, Y, Z) => { const s = Y > 0 ? 1 : -1, u = s * X - Math.round(((flip ? 1 : s) * x - w / 2) * 4) / 4, v = Z - z + 0.625 * size; if (u < 0 || u > w || v < 0 || v > 1.25 * size) return false; return S > 2 || size >= 2 ? S > 1 && ink(u / size, v / size) : S > 1 && Math.abs(v - 0.625 * size) < 0.26 * size && !every(u, size, 0.3 * size); };
};
