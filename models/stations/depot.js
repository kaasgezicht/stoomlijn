// The depots (PLAN §48, §76): engine sheds over one tile of track, open at +x, their back at -x. Origin: the tile's middle
// at the rails. The doorway is as high as the tallest engine (22 units over the rails' bed, PLAN §122.8), up into the gable; a lean-to at the back holds the
// buffer stop. The small one of brick with a louvred smoke vent; the engine shed higher, with a lantern, tank and chimney.
import { P, box, cylZ } from '../../render/voxel.js';
import { roof, bricks, quoin, stack, skin } from '../sites/parts.js';
import { wallOf, bargeboard, gutter } from '../sites/walls.js';
import { both, louvre, words } from './base.js';

const SPRING = 19.6, RISE = 3;                            // where the arch over the track begins, and how high it rises
const IN = 5.6;                                           // half the width inside: an engine is 5.1
/** Both walls with their piers and windows, the back, the front's piers and the arch over the track. */
function hall(S, { H, OUT = 7.7, wins, kind = 'red', R, w = 2.4, h, z0, arch = 1.1, sign: text }) {
  const o = { x0: -8, x1: 8, y0: -OUT, y1: OUT }, win = c => ({ c, z0, w, h, arch, head: 'gauged', paint: 'castI', look: 2, glass: 'glass' });
  const m = wallOf(S, { ...o, kind, on: { r: wins.map(win), l: wins.map(win), b: [{ ...win(-3), z0: z0 + 0.6 }, { ...win(3), z0: z0 + 0.6 }] }, corner: 'ashlar', plinth: [1.6, 'wallB'], home: false, bands: [[H - 1.6, H - 1.1, 'wallY'], [H - 0.6, H, 'ashlar']] });
  const top = H + R, say = words(S, text), spring = SPRING;
  // the front: an opening with a flat arch, brick up into the gable, a round vent and the name in it
  const face = P([7, -OUT, 0, 8, OUT, top - 0.6], (X, Y, Z) => Z <= top - 0.7 - Math.abs(Y) * R / (OUT + 0.6) && !(Math.abs(Y) < IN && Z < spring + RISE * Math.sqrt(1 - (Y / IN) ** 2)), (X, Y, Z) => {
    const a = Math.abs(Y), e = spring + RISE * Math.sqrt(Math.max(0, 1 - (Y / IN) ** 2)), v = Z - SPRING - RISE - 1.9; if (Z < 1.6) return 'wallB';
    if (a < IN + 0.9 && Z > spring - 0.4 && Z < e + 1.1) return S >= 4 && Math.floor((Y + 40) / 0.6) & 1 ? 'wallRd' : 'ashlar'; if (S >= 2 && quoin(OUT - a, Z)) return 'ashlar'; if (S >= 2 && a > IN && quoin(a - IN, Z)) return 'ashlarD';
    if (S >= 2 && Math.abs(v) < 0.95 && a < text.length * 0.5 + 0.7) return Math.abs(v) > 0.72 || say(-Y, v) ? 'gilt' : 'paintB'; const r = Math.hypot(Y, Z - SPRING - RISE - 4.1); return r < 1.1 ? (r > 0.8 ? 'ashlar' : louvre(Z, S, 'castI')) : skin(kind, Y, Z, S); }, () => [1, 0, 0]);
  const thick = (y0, y1) => box(-8, 8, y0, y1, 0, H, m);
  return [thick(-OUT, -IN), thick(IN, OUT), box(-8, -7, -OUT, OUT, 0, H, m), face, ...both(d => [box(-8, 8, d > 0 ? IN : -OUT, d > 0 ? OUT : -IN, -6, 0.2, 'wallB'), ...[-7.4, ...wins.slice(1).map((c, i) => (c + wins[i]) / 2), 7.4].map(x => box(x - 0.55, x + 0.55, d > 0 ? OUT : -OUT - 0.45, d > 0 ? OUT + 0.45 : -OUT, 0, H - 1.8, (X, Y, Z) => (Z > H - 2.4 ? 'ashlar' : bricks(X, Z, S)))), ...gutter('x', d * (OUT + 0.7), -8.4, 8.4, H + 0.1, S, [d * 0, 0])]).filter(p => p.b[5] - p.b[2] < H + 9),
    P([-8, -OUT, H, -7, OUT, top - 0.6], (X, Y, Z) => Z <= top - 0.7 - Math.abs(Y) * R / (OUT + 0.6), (X, Y, Z) => skin(kind, Y, Z, S), () => [-1, 0, 0]),
    ...roof({ axis: 'x', c: 0, hw: OUT + 0.8, a: -8.6, b: 8.6, z0: H, z1: top, S, cover: 'slate' }), ...bargeboard('x', 0, OUT + 0.8, 8.6, H, top + 0.1, S, { plain: true }), ...bargeboard('x', 0, OUT + 0.8, -8.6, H, top + 0.1, S, { plain: true, out: -1 }),
    // the lean-to round the buffer stop
    P([-10.8, -IN, -6, -8, IN, 7.4], (X, Y, Z) => Z <= 7.4 + (X + 8) * 0.7, (X, Y, Z) => (Z < 1.6 ? 'wallB' : S >= 2 && quoin(IN - Math.abs(Y), Z) ? 'ashlar' : bricks(Math.abs(Y) > IN - 0.6 ? X : Y, Z, S)), (X, Y, Z) => (Z > 7 + (X + 8) * 0.7 ? [-0.57, 0, 0.82] : X < -10.4 ? [-1, 0, 0] : [0, Math.sign(Y), 0])),
    P([-11.2, -IN - 0.5, 4.6, -8, IN + 0.5, 8.2], (X, Y, Z) => { const t = 7.6 + (X + 8) * 0.7; return Z <= t + 0.5 && Z > t; }, 'slate', () => [-0.57, 0, 0.82]),
    // doors folded back, soot in the dark behind
    ...both(d => [box(8, 11.4, d * (IN + 0.75) - 0.25, d * (IN + 0.75) + 0.25, 0.3, spring + 0.4, (X, Y, Z) => (S >= 2 && (((X + 40) % 0.85) < 0.25 ? 'soot' : [2, 10, 18].some(z => Math.abs(Z - z) < 0.3) ? 'castI' : 0)) || 'paintG')])];
}
/** Louvres along the ridge that let the smoke out. */
const vent = (S, x0, x1, z, w = 1.6, h = 2) => [box(x0, x1, -w, w, z - 1.4, z + h, (X, Y, Z) => (Math.abs(Y) > w - 0.4 ? louvre(Z, S) : 'oak')), ...roof({ axis: 'x', c: 0, hw: w + 0.7, a: x0 - 0.6, b: x1 + 0.6, z0: z + h - 0.2, z1: z + h + 1.5, S, t: 0.4, cover: 'lead' })];

export function depotShed(S) {
  const H = 23.4, R = 5.6;
  return [...hall(S, { H, R, wins: [-5, 0, 5], h: 12, z0: 4.4, sign: 'DEPOT' }), ...vent(S, -5, 4, H + R), ...(S >= 2 ? [box(-6.8, -4.6, 8.4, 9.6, -1, 1.6, 'oak'), box(-6.6, -4.8, 8.6, 9.4, 1.5, 2, 'coal'), cylZ(5.2, 9, 0.8, -1, 2.2, 'oak'), cylZ(5.2, 9, 0.86, 0.4, 0.7, 'castI')] : [])];
}

/** The depot upgraded to an engine shed: higher, a glazed lantern along the roof, a chimney and a water tank. */
export function engineShed(S) {
  const H = 25.4, R = 5.8, t = S >= 4 ? 0.3 : 0.5, L = H + R;
  return [...hall(S, { H, R, wins: [-5.2, 0, 5.2], w: 3, h: 14, z0: 4.4, arch: 1.4, sign: 'ENGINES' }),
    box(-6.6, 6.6, -2.4, 2.4, L - 2, L + 2, (X, Y, Z) => (Z < L - 1.1 || Z > L + 1.7 || ((X + 40.4) % 1.65) < t || (Math.abs(X) > 6.3 && ((Y + 40) % 1.6) < t) ? 'paintW' : 'glass')), ...roof({ axis: 'x', c: 0, hw: 3.2, a: -7.2, b: 7.2, z0: L + 1.8, z1: L + 4.2, S, t: 0.5, cover: 'slate' }), ...vent(S, -2.4, 2.4, L + 4.2, 0.8, 1.2),
    ...stack(-6.4, 6.3, H - 2, H + R + 7, S, { hx: 1, hy: 1, n: 1, kind: 'red' }),
    // the tank on its brackets at the front corner
    box(3, 8, -10.6, -7.7, 10.6, 15, (X, Y, Z) => (S >= 4 && (((X + 40) % 1.6) < 0.25 || Math.abs(Z - 12.8) < 0.13) ? 'castI' : 'paintM')), box(2.8, 8.2, -10.8, -7.6, 14.8, 15.2, 'castI'), ...[3.6, 7.2].map(x => P([x - 0.25, -10.4, 7.6, x + 0.25, -7.7, 10.6], (X, Y, Z) => Z - 7.6 > (-7.7 - Y) * 1.05, 'castI'))];
}
