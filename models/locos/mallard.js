// The LNER's A4 of 1938, 4468 Mallard (PLAN §72), after photographs of it, Bittern and Dominion of Canada: Gresley's streamlined
// express engine, the fastest of all steam engines. A wedge of a nose in black that bends back in a parabola, garter blue behind it
// with a white and red line between, side skirts shaped like a wing over the wheels, a double chimney with the chime whistle before
// it, a cab with slanting windows; claret wheels. S: pixels a world unit (1: the small sprites, with wheels).
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { rod, motion, spoked, smallTurn } from './motion.js';
import { both, side, every, rivets, letters, textWidth, pipe, bust, coalHeap, hook } from './plates.js';

const NAME = 'MALLARD', name = letters(NAME), NW = textWidth(NAME), NUM = '4468', num = letters(NUM), UW = textWidth(NUM), CW = UW * 1.4, PW = NW * 1.25, BLUE = 'garter';
export const MALLARD = { drivers: [-1.7, 7, -10.4], R: 4.3, rc: 1.75, L: 10.8, cyl: [12.6, 16.4], cz: 4.9, rcyl: 1.7, yc: 4.4, link: [3.4, 7.2], yw: 3.1, small: [[17.2, 2, 10], [12.4, 2, 10], [-16.8, 2.35, 10]], spokes: 18, paint: 'claret', flute: 'bright' };
export const MALLARD_TENDER = { yw: 3.3, small: [-8.4, -3, 2.4, 7.8].map(x => [x, 2.5, 11]), paint: 'claret' };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), T0 = 17.6;
/** The casing's top along the engine: level, then down over the nose; its half width; the roundness of its shoulders. */
const top = x => T0 - Math.max(0, -6 - x) * 0.03 - 10.2 * clamp((x - 12.6) / 7.4, 0, 1.2) ** 1.75, half = x => 4.75 - 1.85 * clamp((x - 11.5) / 8.4, 0, 1) ** 1.4, round = x => 4.6 - 3.6 * clamp((x - 11) / 6, 0, 1);
const width = (X, Z) => { const t = top(X), h = half(X), c = Math.min(round(X), h), v = Z - (t - c); return v <= 0 ? h : v >= c ? -1 : h - c + Math.sqrt(c * c - v * v); };
/** The deck over the skirts, and their lower edge: a wing's outline. */
const deck = x => (x > 7 ? 9.7 - 2 * ((x - 7) / 12.4) ** 2 : 9.7 - 3.2 * clamp((7 - x) / 22, 0, 1) ** 1.5), hem = x => (x > 11.4 ? 3.9 + Math.max(0, x - 17.4) ** 2 * 0.16 : x > 8.6 ? 3.9 + 2.8 * ((11.4 - x) / 2.8) ** 1.5 : 6.7);
/** Where the black of the nose begins, at each height. */
const edge = z => 14.4 - 4.8 * clamp((z - 12.6) / 5, 0, 1) ** 2 - 4.6 * clamp((12 - z) / 2.4, 0, 1.2) ** 2.4;

function casing(S) {
  const f = S > 2, seams = [-7.625, -3.625, 0.375, 4.375, 8.125];
  const skin = (X, Y, Z) => {
    const e = edge(Z) - X;
    if (e < 0) return f && X > 14 && Math.abs(Math.abs(Y) - half(X) + 1) < 0.13 && every(Z, 0.75) ? 'rivet' : f && Math.abs(Y) < 2.3 && (Math.abs(Z - 12.4) < 0.13 || Math.abs(Z - 8.4) < 0.13) ? 'coal' : 'soot';
    if (S > 1 && e < (f ? 0.22 : 0.35)) return 'red'; if (S > 1 && e < (f ? 0.55 : 0.8)) return 'white';
    return f && seams.some(x => Math.abs(X - x) < 0.12) ? 'garterD' : BLUE;
  };
  const n = (X, Y, Z) => { const e = 0.2, w = width(X, Z), wx = (width(X + e, Z) - width(X - e, Z)) / (2 * e), wz = (width(X, Z + e) - width(X, Z - e)) / (2 * e), up = (top(X - e) - top(X + e)) / (2 * e);
    return Math.abs(Y) > w - 0.45 && Z < top(X) - 0.3 ? [Math.max(0, -wx), Math.sign(Y), Math.max(0, Math.min(6, -wz))] : [up, 0, 1]; };
  return [
    P([-13.4, -4.8, 6.4, 20, 4.8, T0], (X, Y, Z) => Math.abs(Y) <= width(X, Z), skin, n), box(19, 20.1, -2.9, 2.9, 3.8, 7.6, (X, Y, Z) => (f && X > 19.9 && num(UW / 2 - Y, Z - 6) ? 'sigyellow' : f && X > 19.9 && rivets(Y, Z - 7.3) ? 'rivet' : 'soot')),
    // the double chimney in its fairing, higher in front; the chime whistle
    P([8.6, -1.6, 16.6, 13.9, 1.6, 20.4], (X, Y, Z) => { const u = (X - 11.2) / 2.6, h = 1.25 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)) + Math.max(0, 17.9 - Z) * 0.35; return Math.abs(Y) < h && Z < 19.6 + u * 0.55 && !(Z > 19 + u * 0.55 && Math.abs(Y) < h - 0.35 && Math.abs(u) < 0.86); }, (X, Y, Z) => (X < 9.4 && Z < 17.6 ? BLUE : 'soot'), (X, Y, Z) => (Z > 19.5 + (X - 11.2) * 0.2 ? [0, 0, 1] : [(X - 11.2) * 0.35, Y, 0.1])),
    cylZ(14.4, 0, 0.3, 16.4, 17.6, 'brass'), cylZ(14.4, 0, 0.48, 17.4, 18.9, 'brass'),
    ...(f ? [cylZ(-4.6, 0.5, 0.3, 17.4, 18, 'brass'), cylZ(-4.6, -0.5, 0.3, 17.4, 18, 'brass'), box(15.4, 15.7, -0.12, 0.12, 14.6, 16.6, 'bright'), box(20, 20.3, -0.12, 0.12, 7.4, 8.6, 'bright')] : []),
    ...both(s => [
      ...(S > 1 ? [...pipe([[13.2, s * 3.9, 14.9], [11.4, s * 4.3, 15.5], [-12.4, s * 4.3, 15.5]], 0.17, 'bright'), ...[10, 5, 0, -5, -10].map(x => box(x - 0.13, x + 0.13, ...side(s, 3.6, 4.5), 15.3, 15.8, 'bright'))] : []),
      // the name, in brass letters on black
      box(3.2, 3.2 + PW + 0.8, ...side(s, 4.6, S > 1 ? 4.95 : 5.1), 12.1, 14.5, (X, Y, Z) => { const u = s > 0 ? X - 3.6 : 3.6 + PW - X; return f ? (name(u / 1.25, (Z - 12.52) / 1.25) || u < -0.2 || u > PW + 0.2 || Z < 12.25 || Z > 14.35 ? 'brass' : 'coal') : S === 2 ? (Z > 12.9 && Z < 13.9 && u > 0 && u < PW && every(X, 1, 0.5) ? 'brass' : 'coal') : Z > 13 && Z < 13.7 ? 'brass' : 'coal'; }),
      ...(f ? [[1.4, 11.2], [6.6, 11], [-2.6, 11.2], [9.6, 11]].map(([x, z]) => box(x - 0.8, x + 0.8, ...side(s, 4.6, 4.85), z - 0.5, z + 0.5, (X, Y, Z) => (Math.abs(X - x) > 0.6 || Math.abs(Z - z) > 0.3 ? 'garterD' : BLUE))) : []),
      ...(f ? [P([-4.2, side(s, 4.6, 4.9)[0], 12, -3, side(s, 4.6, 4.9)[1], 14], (X, Y, Z) => Math.hypot((X + 3.6) / 0.6, (Z - 13) / 0.85) < 1, (X, Y, Z) => (Math.hypot((X + 3.6) / 0.6, (Z - 13) / 0.85) > 0.6 ? 'brass' : 'coal'))] : []),                                    // the record's plaque
      // the skirt and the deck over it
      P([-15, side(s, S > 1 ? 5.25 : 4.9, 5.6)[0], 3, 19.6, side(s, S > 1 ? 5.25 : 4.9, 5.6)[1], 9.8], (X, Y, Z) => Z < deck(X) && Z > hem(X), (X, Y, Z) => (f && (rivets(X, Z - deck(X) + 0.45) || [11.6, 15.2, 2.8, -5].some(x => rivets(Z, X - x)) || (X > 11.6 && rivets(X, Z - hem(X) - 0.4))) ? 'garterD' : S > 1 && Z < hem(X) + 0.25 ? 'claret' : S > 1 && Z > deck(X) - (f ? 0.2 : 0.35) ? 'garterD' : BLUE), (X, Y, Z) => [0, s, Z > deck(X) - 0.4 ? 0.8 : 0.05]),
      P([-15, side(s, 2.5, 5.5)[0], 6, 19.8, side(s, 2.5, 5.5)[1], 9.8], (X, Y, Z) => Math.abs(Z - deck(X) + 0.15) < 0.3 && s * Y < 5.5, (X, Y) => (X > 9 && s * Y < 5.2 ? (f && every(X, 0.75) ? 'coal' : 'soot') : BLUE), X => [Math.max(0, deck(X - 0.3) - deck(X + 0.3)) * 1.6, 0, 1]),
      // its round front end, with the buffer standing out of it
      P([18.4, side(s, 2.7, 5.6)[0], 3.7, 20.6, side(s, 2.7, 5.6)[1], 8], (X, Y, Z) => ((X - 18.4) / 2.1) ** 2 + (Math.max(0, Math.abs(s * Y - 4.15) - 0.5) / 0.95) ** 2 + (Math.max(0, Math.abs(Z - 5.8) - 0.6) / 1.5) ** 2 < 1, BLUE, (X, Y, Z) => [(X - 18.4) * 0.8, (Y - s * 4.15) * 0.8, (Z - 5.6) * 0.45]),
      cylX(s * 3.8, 5.2, 0.62, 20, 21.4, BLUE), cylX(s * 3.8, 5.2, 1.2, 21.3, 21.7, 'bright'), ...(f ? [cylX(s * 3.8, 5.2, 0.3, 21.65, 21.8, 'iron')] : []),
      cylX(s * 4.1, 8.4, 0.62, 18.8, 19.8, 'white'), cylX(s * 4.1, 8.4, S > 1 ? 0.48 : 0.62, 19.7, 20.1, 'lamp'), cylZ(19.3, s * 4.1, 0.3, 8.9, 9.7, 'white'),                                                     // white lamps
      rod(19.4, 3.6, 19.2, 0.7, ...side(s, 2.8, 3.2), 0.28, 'soot'),
    ]),
    ...hook(20.1, 1, 4.9, S),
  ];
}

function cab(S) {
  const x0 = -19.6, x1 = -13.4, f = S > 2, roof = Y => 17.5 - Math.abs(Y / 5) ** 2.6 * 1.7, front = Y => x1 + 1.9 * (1 - Math.abs(Y) / 5.1);
  const win = (X, Z) => Z > 12.4 && Z < 15 && X > -19 && X < -14.2 + (15 - Z) * 0.55, rim = (X, Z) => Z < 12.65 || Z > 14.75 || X < -18.75 || X > -14.5 + (15 - Z) * 0.55 || Math.abs(X + 16.7) < 0.17;
  return [
    ...both(s => [
      box(x0, x1 + 0.3, ...side(s, S > 1 ? 4.8 : 4.5, 5.1), 6.4, 16.2, (X, Y, Z) => { if (win(X, Z)) return rim(X, Z) ? 'brass' : X > -16.7 ? 'glass' : null; const u = s > 0 ? X + 16.5 + CW / 2 : CW / 2 - 16.5 - X; return f && num(u / 1.4, (Z - 9.5) / 1.4) ? 'sigyellow' : S === 2 && Math.abs(X + 16.5) < CW / 2 && Z > 9.8 && Z < 10.6 && every(X, 1, 0.5) ? 'sigyellow' : f && rivets(Z, X - x1 - 0.1) ? 'garterD' : BLUE; }),
      ...(f ? [P([-17, side(s, 5, 5.2)[0], 7.4, -16, side(s, 5, 5.2)[1], 8.6], (X, Y, Z) => Math.hypot(X + 16.5, Z - 8) < 0.45, 'brass')] : []), ...(S > 1 ? bust(-18, s * 4.2, 11.4, s, s > 0 ? {} : { cap: 'overall' }) : []),
      ...pipe([[x0 + 0.1, s * 5.3, 6.8], [x0 + 0.1, s * 5.3, 14.4]], 0.16, 'bright'), box(-19.4, -18, ...side(s, 4.6, 5.5), 2.8, 3.1, 'soot'), box(-19.4, -19.1, ...side(s, 4.6, 4.9), 2.8, 6.4, 'soot'), box(-18.3, -18, ...side(s, 4.6, 4.9), 2.8, 6.4, 'soot'),
    ]),
    P([x1 - 0.5, -5.1, 9, x1 + 2, 5.1, 17.6], (X, Y, Z) => X < front(Y) && X > front(Y) - 0.6 && Z < roof(Y) && Math.abs(Y) > 2, (X, Y, Z) => (Math.abs(Y) > 3 && Math.abs(Y) < 4.75 && Z > 13.4 && Z < 15.6 ? (Math.abs(Y) < 3.25 || Math.abs(Y) > 4.5 || Z < 13.65 || Z > 15.35 ? 'brass' : 'glass') : BLUE), (X, Y) => [1, Math.sign(Y) * 0.4, 0]),
    P([x0 - 1.3, -5.2, 15.4, x1 + 2, 5.2, 17.9], (X, Y, Z) => Z < roof(Y) + 0.3 && Z > roof(Y) - 0.15 && X < front(Y) + 0.1, (X, Y) => (f && (rivets(Y, X + 15.6) || rivets(Y, X + 19.8)) ? 'rivet' : Math.abs(Y) > 4.9 ? BLUE : 'black'), (X, Y) => [0, Math.sign(Y) * Math.abs(Y / 5) ** 1.6 * 5, 5]),
    box(-18.6, -15.4, -1.6, 1.6, 17.5, 18, (X, Y) => (Math.abs(Y) < 0.13 || Math.abs(Y) > 1.35 || X < -18.35 || X > -15.65 ? 'rivet' : 'black')), box(x0, x1, -4.8, 4.8, 6.4, 8.6, 'wood'), box(-14.6, x1, -2.9, 2.9, 8.4, 15, (X, Y, Z) => (Math.abs(Y) < 0.9 && Z > 9.4 && Z < 11 ? 'fire' : Math.hypot(Y - 1.4, Z - 13.4) < 0.6 || Math.hypot(Y + 1.2, Z - 13.7) < 0.5 ? 'white' : Math.abs(Z - 12.2) < 0.15 ? 'brass' : 'soot')),
  ];
}

const frames = S => [
  box(-19.6, 19.6, -2.3, 2.3, 2.6, 7, 'coal'), P([-15.6, -4.4, 4.4, -8, 4.4, 8], (X, Y, Z) => Math.abs(Y) < 4.4 - Math.max(0, 7 - Z) * 0.9, 'coal'), box(12.6, 17, -2.6, 2.6, 1.7, 2.6, 'coal'),
  ...both(s => [
    cylX(s * MALLARD.yc, MALLARD.cz, MALLARD.rcyl - 0.6, 12.6, 16.4, 'coal'), ...[-1, 0.75].map(d => box(6, 12.8, ...side(s, 4, 4.5), 4.9 + d, 5.15 + d, 'iron')),
    ...MALLARD.drivers.map(x => P([x - 5, side(s, 2.7, 3.4)[0], 2.6, x - 4.1, side(s, 2.7, 3.4)[1], 5.6], (X, Y, Z) => { const d = Math.hypot(X - x, Z - 4.3); return d > 4.4 && d < 5; }, 'rivet')), ...pipe([[-15, s * 2.6, 2], [6, s * 2.6, 2]], 0.2, 'soot'),
    ...(S > 2 ? pipe([[14.2, s * 4.4, 2.3], [17.8, s * 4.4, 2.3], [18.4, s * 4.4, 3.4]], 0.13, 'iron') : []), ...pipe([[-19, s * 4.2, 4.6], [-15, s * 4.2, 4.8]], 0.3, 'iron'), box(-18.2, -15.2, ...side(s, 3.4, 4), 1.6, 5.4, (X, Y, Z) => (Math.abs(X + 16.8) < 0.8 && Z < 3.2 ? 'rivet' : 'coal')),
  ]),
];
export const mallard = (S = 4) => [...frames(S), ...casing(S), ...cab(S)];

/** The corridor tender: high smooth sides, rounded at the top; four axles in outside frames. */
export function mallardTender(S = 4) {
  const F = 11.6, H = 15.6, f = S > 2, lner = letters('L  N  E  R'), W = textWidth('L  N  E  R') * 2, cs = MALLARD_TENDER.small.map(p => p[0]), w = Z => 5.1 - Math.max(0, Z - 13.6) ** 2 * 0.3;
  return [
    box(-F, F, -2.3, 2.3, 2.9, 6, 'coal'), box(-F - 0.2, F + 0.2, -5, 5, 5.7, 6.2, 'soot'),
    P([-F, -5.1, 6.2, F - 0.4, 5.1, H], (X, Y, Z) => Math.abs(Y) < w(Z) && !(Z > 13 && X > -5 && X < F - 1 && Math.abs(Y) < w(Z) - 0.5) && !(X > F - 1.4 && Z > 14.4), (X, Y, Z) => {
      if (X > F - 0.7) return 'soot'; if (X < 0.3 - F) return f && (rivets(Y, Z - 6.8) || rivets(Y, Z - 14.6)) ? 'garterD' : Math.abs(Y) < 1.2 && Z < 13.6 ? (Math.abs(Y) > 0.9 || Z > 13.3 ? 'garterD' : 'soot') : BLUE; if (Z > H - 0.3 || Math.abs(Y) < w(Z) - 0.6) return 'soot';
      const u = Y > 0 ? X + W / 2 : W / 2 - X; if (f && lner(u / 2, (Z - 9.4) / 2)) return 'sigyellow'; if (S === 2 && Z > 9.6 && Z < 11.4 && [-1.5, -0.5, 0.5, 1.5].some(k => Math.abs(X - k * W / 3.6) < 0.5)) return 'sigyellow';
      return f && (rivets(X, Z - 6.7) || [-6, 0, 6].some(x => Math.abs(X - x) < 0.1)) ? 'garterD' : BLUE;
    }, (X, Y, Z) => (X < 0.4 - F ? [-1, 0, 0] : Z > H - 0.3 && Math.abs(Y) < 3.6 ? [0, 0, 1] : [0, Math.sign(Y), Math.max(0, Z - 13.6) * 0.8])),
    ...coalHeap(-4.8, F - 1.2, 4, 12.6, 17.1, 9), cylZ(-8.6, 0, 0.9, H - 0.2, H + 0.3, 'rivet'),
    ...both(s => [
      P([-F, side(s, 4.2, 4.5)[0], 2.2, F, side(s, 4.2, 4.5)[1], 5.8], (X, Y, Z) => { const d = Math.min(...cs.map(c => Math.abs(X - c))); return Z > (d < 1 ? 2.2 : 3.6 + Math.max(0, 1.6 - d) * -0.9); }, (X, Y, Z) => (f && rivets(X, Z - 5.4, 0.75) ? 'rivet' : 'soot')),
      ...cs.flatMap(c => [box(c - 0.75, c + 0.75, ...side(s, 4.4, 4.95), 1.8, 3.3, 'soot'), box(c - 0.42, c + 0.42, ...side(s, 4.85, 5.1), 2.1, 3, 'bright'), rod(c - 1.9, 4.1, c, 4.6, ...side(s, 4.5, 4.95), 0.24, 'rivet'), rod(c + 1.9, 4.1, c, 4.6, ...side(s, 4.5, 4.95), 0.24, 'rivet')]),
      ...(S > 1 ? pipe([[F - 0.5, s * 5.3, 6.6], [F - 0.5, s * 5.3, 14]], 0.15, 'bright') : []), box(F - 1.9, F - 0.4, ...side(s, 4.7, 5.4), 2.8, 3.1, 'soot'), box(F - 0.7, F - 0.4, ...side(s, 4.7, 5), 2.8, 5.8, 'soot'),
      cylX(s * 3.7, 5.2, 0.8, -F - 0.9, -F - 0.5, 'soot'), cylX(s * 3.7, 5.2, 0.55, -F - 1.7, -F - 0.8, 'soot'), cylX(s * 3.7, 5.2, 1.2, -F - 2, -F - 1.6, 'bright'), cylX(s * 3.7, 7.6, 0.6, -F - 0.7, -F, 'white'), cylX(s * 3.7, 7.6, 0.48, -F - 0.9, -F - 0.6, 'lamp'),
    ]),
    box(-F - 0.6, -F, -5, 5, 3.9, 6.2, 'verm'), ...hook(-F - 0.6, -1, 4.9, S), box(F, F + 0.8, -0.5, 0.5, 4, 4.8, 'iron'),
  ];
}

/** The small sprites: the same with their wheels at a phase of the driving wheels' turn. */
export const mallardSmall = (phase = 0) => [...mallard(1), ...motion({ ...MALLARD, small: MALLARD.small.map(([x, r]) => [x, r]), phase, yr: 3.5, paint: 'soot', spoke: 'claret' })];
export const mallardTenderSmall = (phase = 0) => [...mallardTender(1), ...both(s => MALLARD_TENDER.small.map(([x, r]) => spoked(x, s * 3.3, r, phase * Math.PI * 2 * smallTurn(MALLARD.R, r, 10), { spokes: 10, colour: 'claret', half: 0.5 })))];
