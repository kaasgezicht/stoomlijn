// Patrick Stirling's eight-foot Single, Great Northern No. 1 of 1870 (PLAN §71), after photographs of the real one: one pair of
// driving wheels taller than a man under a slotted splasher, a running plate that swings up over their cranks, big cylinders
// between the bogie wheels, a long boiler without a dome, a brass trumpet over the safety valves, a small cab; green with lined
// panels, a red buffer beam. Its valve gear is inside. Tender: six wheels behind outside frames. S: pixels a world unit.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { rod, spoked, smallTurn } from './motion.js';
import { both, side, every, rivets, letters, textWidth, pipe, panel, turned, flaredBox, boxDoor, pegs, hook, bust, coalHeap } from './plates.js';

const R = 5.4, DX = -3.4, BZ = 9.9, FP = 5.7, one = letters('1'), NOW = textWidth('1') * 2;     // its number; a small No before it would break up at an angle
export const STIRLING = { drivers: [DX], R, rc: 1.55, L: 7.2, cyl: [6.2, 9.8], cz: 5.7, rcyl: 1.75, yc: 5, yw: 3.4, small: [[11, 2.6, 10], [5.2, 2.6, 10], [-12, 2.75, 11]], spokes: 20, paint: 'gnr', flute: 'bright' };
export const STIRLING_TENDER = { yw: 3.4, small: [[-6.2, 2.7, 10], [0, 2.7, 10], [6.2, 2.7, 10]], paint: 'gnr' };
/** The running plate's height along the engine: up and over the driving axle. */
const plateZ = x => { const t = Math.max(0, 1 - Math.abs(x - DX) / 5.2); return FP + 2.7 * t * t * (3 - 2 * t); };
const lined = (S, u, v, ...at) => panel(u, v, ...at, 'gnr', 'gnrD', S > 1 ? 'line' : 'gnr', 0.25);

function boiler(S) {
  const bands = [1, 4.6, 8.2], skin = X => { const b = bands.map(q => Math.abs(X - q)); return S > 2 && b.some(q => q > 0.13 && q < 0.4) ? 'line' : b.some(q => q < 0.42) ? 'coal' : 'gnr'; };
  return [
    cylX(0, BZ, 2.85, -9.2, 9, skin), box(-9, -4.6, -2.85, 2.85, 6, BZ, 'gnr'),
    flaredBox(8.8, 12.2, BZ, 3, 5.4, 4.6, (X, Y, Z) => (S > 2 && (rivets(Y + Z, X - 9.1, 0.75) || rivets(Y + Z, X - 11.9, 0.75)) ? 'rivet' : 'soot')), cylX(0, BZ, 3.1, 11.9, 12.3, 'soot'), ...boxDoor(12.2, BZ, 2.55, S, 'soot', 'bright', -1.3),
    ...(S > 1 ? pipe([-60, -36, -12, 12, 36, 60].map(a => [12.4, 3.3 * Math.sin(a / 57.3), BZ + 3.3 * Math.cos(a / 57.3)]), 0.14, 'bright') : []),
    turned(10.6, 0, [[12.5, 2], [13.1, 1.4], [13.7, 1.15], [17.6, 1.05]], 'soot'), turned(10.6, 0, [[17.4, 1.1], [17.7, 1.5], [18.1, 1.55], [18.4, 1.4]], 'soot', 17.8), cylZ(10.6, 0, 0.95, 17.6, 18, 'coal'),       // chimney
    turned(-6.6, 0, [[12.3, 1.6], [12.8, 1.3], [13.6, 1], [14.8, 0.75], [15.4, 0.8], [15.7, 1.1], [15.95, 1.1]], 'brass', 15.5),                                    // the trumpet over the safety valves
    ...both(s => [
      ...(S > 1 ? [...pipe([[12.2, s * 2.75, BZ + 2.05], [-9.4, s * 2.75, BZ + 2.05]], 0.15, 'bright'), ...[9, 4.6, 0, -4.4].map(x => box(x - 0.13, x + 0.13, ...side(s, 1.9, 2.95), BZ + 1.85, BZ + 2.25, 'brass'))] : []),
      ...(S > 2 ? [box(5.6, 6.3, ...side(s, 2.7, 3.4), 8.6, 9.6, 'brass'), ...pipe([[6, s * 3.2, 8.6], [5.6, s * 3.3, 7.2], [3.8, s * 3.3, 6.4]], 0.15, 'copper')] : []),                       // clack valve and its pipe
    ]),
  ];
}

/** The great splasher: a half disc beside the boiler with slots cut round it, through which the spokes show. */
const splasher = S => both(s => {
  const N = 9, r1 = 6.15, y0 = S > 1 ? 4.05 : 3.8, y1 = 4.35, slot = (X, Z) => { const dx = X - DX, dz = Z - R, d = Math.hypot(dx, dz), t = Math.atan2(dz, dx) / Math.PI * (N + 1), k = Math.round(t); return k >= 1 && k <= N && d > 3.6 && d < 5.35 && Math.abs(t - k) * Math.PI / (N + 1) * d < 0.13 * d && Z > plateZ(X) + 0.5; };
  return [
    P([DX - r1, side(s, y0, y1)[0], FP + 1.5, DX + r1, side(s, y0, y1)[1], R + r1], (X, Y, Z) => {
      const dx = X - DX, dz = Z - R, d = Math.hypot(dx, dz); if (d > r1 || Z < plateZ(X)) return false; if (S < 2) return true;
      return !slot(X, Z);
    }, (X, Y, Z) => { const dx = X - DX, dz = Z - R, d = Math.hypot(dx, dz); if (S < 2) return d > 5.5 || Math.round(Math.atan2(dz, dx) / Math.PI * 12 + 40) & 1 ? 'gnr' : 'gnrD'; return d > 5.75 ? 'brass' : 'gnr'; }),
    P([DX - 5.5, side(s, 3.75, y0)[0], FP + 1, DX + 5.5, side(s, 3.75, y0)[1], R + 5.5], (X, Y, Z) => Math.hypot(X - DX, Z - R) < 5.5 && Z > plateZ(X), 'black'),                  // the dark within
    P([DX - r1, side(s, 2.6, y1)[0], FP + 1.5, DX + r1, side(s, 2.6, y1)[1], R + r1], (X, Y, Z) => { const d = Math.hypot(X - DX, Z - R); return d < r1 && d > r1 - 0.3 && Z > plateZ(X); }, 'gnr', (X, Y, Z) => [X - DX, 0, Z - R]),       // its top
    // the sandbox before it
    P([2.2, side(s, 2.7, 4.3)[0], FP, 5, side(s, 2.7, 4.3)[1], 9.4], null, (X, Y, Z) => (s * Y > 4 ? lined(S, X, Z, 2.5, 4.7, FP + 0.5, 9.1) : X > 4.7 ? lined(S, s * Y, Z, 2.8, 4.1, FP + 0.5, 9.1) : 'gnrD')),
  ];
});

function cab(S) {
  const x0 = -14.8, x1 = -9.2, thin = S > 1 ? 4.3 : 3.9, roof = Y => 15.2 - Math.abs(Y / 4.7) ** 3 * 1.5, eye = (Y, Z) => Math.hypot(Math.abs(Y) - 2.5, Z - 13);
  // the side sheet: high in front, cut away in a curve behind
  const top = X => (X > -11.6 ? 14 : 10.4 + 3.6 * Math.sqrt(Math.max(0, 1 - ((-11.6 - X) / 2.4) ** 2)));
  return [
    ...both(s => [
      P([x0, side(s, thin, 4.6)[0], FP, x1, side(s, thin, 4.6)[1], 14], (X, Y, Z) => Z < Math.max(X < -14 ? 10.4 : 0, top(X)), (X, Y, Z) => {
        const u = s > 0 ? X + 12 + NOW / 2 : NOW / 2 - 12 - X; if (S > 2 && one(u / 2, (Z - 7) / 2)) return 'sigyellow'; if (S === 2 && Math.abs(X + 12) < NOW / 2 && Z > 7.8 && Z < 8.6 && every(X, 1, 0.5)) return 'sigyellow';
        return Z > top(X) - 0.3 ? 'brass' : Z < 10 ? lined(S, X, Z, x0 + 0.4, x1 - 0.4, FP + 0.5, 9.9) : X > -11.6 ? lined(S, X, Z, -11.5, x1 - 0.4, 9, 13.6) : 'gnr';
      }),
      ...(S > 1 ? [...pipe([[x0 + 0.1, s * 4.8, 6.4], [x0 + 0.1, s * 4.8, 11.4]], 0.16, 'bright'), ...bust(-13.2, s * 2.7, 8.9, s, s > 0 ? { cap: 'overall' } : {})] : []),
      box(-14.8, -13.4, ...side(s, 4, 5), 2.6, 2.9, 'soot'), box(-14.8, -14.5, ...side(s, 4, 4.3), 2.6, FP, 'soot'), box(-13.7, -13.4, ...side(s, 4, 4.3), 2.6, FP, 'soot'),
    ]),
    P([x1 - 0.3, -4.6, FP, x1, 4.6, 15.2], (X, Y, Z) => Z < roof(Y), (X, Y, Z) => { const e = eye(Y, Z); return e < 0.8 ? 'glass' : e < 1.15 ? 'brass' : S > 2 && Z > roof(Y) - 0.55 && Z < roof(Y) - 0.3 ? 'line' : 'gnr'; }),
    P([-12.4, -4.7, 13.4, x1 + 0.2, 4.7, 15.5], (X, Y, Z) => Z < roof(Y) + 0.3 && Z > roof(Y) - 0.1, (X, Y) => (X > x1 || Math.abs(Y) > 4.5 || X < -12.1 ? 'gnrD' : S > 2 && rivets(Y, X + 10.8) ? 'gnrD' : 'gnr'), (X, Y) => [0, Math.sign(Y) * (Y / 4.7) ** 2 * 5, 5]),
    box(x0, x1, -4.3, 4.3, FP, 7.2, 'wood'), box(-10, x1 - 0.2, -2.6, 2.6, 7, 12.6, (X, Y, Z) => (Math.abs(Y) < 0.8 && Z > 7.8 && Z < 9.2 ? 'fire' : Math.hypot(Y - 1.3, Z - 11.6) < 0.55 || Math.hypot(Y + 1.2, Z - 11.8) < 0.4 ? 'white' : Math.abs(Z - 10.6) < 0.15 ? 'brass' : 'soot')),
  ];
}

function frames(S) {
  const f = S > 1, o = STIRLING, [c0, c1] = o.cyl;
  return [
    box(-15, 14.6, -2.3, 2.3, 3.2, FP + 0.4, 'coal'), P([-10, -2.3, 5, 2, 2.3, 8.2], (X, Y, Z) => Z < plateZ(X), 'coal'),
    box(14.2, 14.9, -5, 5, 3.9, 6, (X, Y, Z) => { if (X < 14.7) return 'soot'; const q = 4.2 - Y; return S > 2 && (letters('No')(q - 1.9, Z - 4.35) || letters('1')(q - 5.4, Z - 4.35)) ? 'sigyellow' : S > 2 ? panel(Y, Z, -4.7, 4.7, 4.1, 5.8, 'verm', 'soot', 'line', 0.2, 0.3) : 'verm'; }),
    ...pegs(14.9, 1, 5, 3.4, 1.9, 'soot'), ...hook(14.9, 1, 4.9, S), box(-15.6, -15, -4.4, 4.4, 4.4, FP, 'soot'),
    ...(f ? [cylX(0, 7.2, 0.7, 13.4, 14.2, 'soot'), cylX(0, 7.2, 0.55, 14.1, 14.5, 'lamp')] : [cylX(0, 7.2, 0.8, 13.4, 14.5, 'lamp')]), cylZ(13.8, 0, 0.3, FP, 6.6, 'soot'),
    ...both(s => [
      P([-15, side(s, 2.3, 4.8)[0], FP - 0.4, 14.6, side(s, 2.3, 4.8)[1], 8.6], (X, Y, Z) => Math.abs(Z - plateZ(X) + 0.15) < 0.25, 'soot', X => [-(plateZ(X + 0.2) - plateZ(X - 0.2)) / 0.4, 0, 1]),                       // running plate
      P([-15, side(s, 4.6, 4.95)[0], FP - 1, 14.6, side(s, 4.6, 4.95)[1], 8.6], (X, Y, Z) => Z < plateZ(X) + 0.1 && Z > plateZ(X) - 0.75, (X, Y, Z) => (f && Math.abs(Z - plateZ(X) + 0.5) < 0.13 ? 'line' : 'coal')),             // its edge
      ...(S > 1 ? [turned(13.6, s * 3.4, [[FP, 0.3], [6.9, 0.2]], 'bright')] : []),
      // the guard plates on the front platform, their hollow edge lined
      P([12.3, side(s, 2.9, 3.2)[0], FP, 14.4, side(s, 2.9, 3.2)[1], 8.4], (X, Y, Z) => (Z - FP) < 2.7 - 2.6 * Math.sqrt(Math.max(0, 1 - ((14.6 - X) / 2.3) ** 2)) + 0.2 && Z < 8.4, (X, Y, Z) => (S > 2 && Z - FP > 2.35 - 2.6 * Math.sqrt(Math.max(0, 1 - ((14.6 - X) / 2.3) ** 2)) + 0.2 ? 'line' : 'soot')),
      rod(14.3, 4, 14, 0.8, ...side(s, 3, 3.4), 0.28, 'soot'),
      // the cylinder, its casing running up into the smokebox
      cylX(s * o.yc, o.cz, o.rcyl, c0, c1, 'soot'), P([c0 + 0.3, side(s, 3, 6.6)[0], o.cz, c1 - 0.3, side(s, 3, 6.6)[1], 8.4], (X, Y, Z) => s * Y < 3.2 + 3.4 * Math.max(0, 1 - (Z - 5.9) / 2.4) ** 1.7, 'soot', () => [0, s, 1]),
      cylX(s * o.yc, o.cz, o.rcyl + 0.2, c1 - 0.4, c1 + 0.1, 'iron'), cylX(s * o.yc, o.cz, o.rcyl + 0.12, c0 - 0.1, c0 + 0.3, 'iron'), cylX(s * o.yc, o.cz, o.rcyl * 0.6, c1, c1 + 0.35, 'bright'), cylX(s * o.yc, o.cz, 0.45, c0 - 0.4, c0, 'brass'),
      ...(S > 2 ? [30, 90, 150, 210, 270, 330].map(a => cylX(s * o.yc + 1.5 * Math.cos(a / 57.3), o.cz + 1.5 * Math.sin(a / 57.3), 0.18, c1, c1 + 0.3, 'bright')) : []),
      ...[-1.05, 0.8].map(d => box(1, c0, ...side(s, 4.4, 4.9), o.cz + d, o.cz + d + 0.25, 'iron')), box(0.7, 1.1, ...side(s, 2.3, 4.9), o.cz - 1.3, FP + 1, 'coal'),            // slide bars
      // the bogie's frame: a plate that dips between its wheels, green with a lined edge
      P([6, side(s, 3.95, 4.2)[0], 1.7, 10.2, side(s, 3.95, 4.2)[1], 4.4], (X, Y, Z) => Z > 2 + ((X - 8.1) / 2.1) ** 2 * 1.6, (X, Y, Z) => (S > 1 && Z < 2.35 + ((X - 8.1) / 2.1) ** 2 * 1.6 ? 'line' : 'gnrD')),
      rod(DX - 5.9, 3, DX - 5.6, 6, ...side(s, 3, 3.6), 0.3, 'coal'), P([DX - 6.3, side(s, 3, 3.8)[0], 3, DX - 5.4, side(s, 3, 3.8)[1], 6], (X, Y, Z) => { const d = Math.hypot(X - DX, Z - R); return d > 5.5 && d < 6.1; }, 'wood'),          // brake
    ]),
  ];
}
export const stirling = (S = 4) => [...frames(S), ...boiler(S), ...splasher(S), ...cab(S)];

export function stirlingTender(S = 4) {
  const F = 10, H = 10.6, gnr = letters('G  N  R'), W = textWidth('G  N  R') * 2, cs = [-6.2, 0, 6.2];
  return [
    box(-F, F, -2.3, 2.3, 3, FP, 'coal'), box(-F - 0.2, F + 0.2, -5, 5, FP - 0.3, FP + 0.1, 'soot'),
    box(-F + 0.2, F - 0.3, -4.5, 4.5, FP, H, (X, Y, Z) => {
      if (Z > H - 0.25) return Math.abs(Y) > 4.25 || X < 0.45 - F ? 'gnrD' : S > 2 && rivets(X, Math.abs(Y) - 3.9) ? 'rivet' : 'soot';
      if (X < -F + 0.45) return lined(S, Y, Z, -4.1, 4.1, FP + 0.5, H - 0.6); if (X > F - 0.6) return 'gnrD';
      const u = Y > 0 ? X + W / 2 : W / 2 - X; if (S > 2 && gnr(u / 2, (Z - 6.95) / 2)) return 'sigyellow'; if (S === 2 && Z > 7.8 && Z < 8.7 && [-1, 0, 1].some(k => Math.abs(X - k * (W / 2 - 0.4)) < 0.5)) return 'sigyellow';
      return lined(S, X, Z, 0.7 - F, F - 0.8, FP + 0.5, H - 0.6);
    }),
    ...both(s => [
      P([-F + 0.2, side(s, 4.3, 4.9)[0], H - 0.1, F - 0.3, side(s, 4.3, 4.9)[1], H + 0.9], (X, Y, Z) => Math.abs(s * Y - 4.4 - (Z - H) ** 2 * 0.45) < 0.2, 'gnrD'),                    // the flared top
      // outside frames with an opening round each axle
      P([-F, side(s, 4.3, 4.6)[0], 1.9, F, side(s, 4.3, 4.6)[1], FP - 0.2], (X, Y, Z) => { const d = Math.min(...cs.map(c => Math.abs(X - c))), k = Math.min(...[-3.1, 3.1].map(c => Math.hypot(X - c, (Z - 3.6) * 0.8))); return Z > (d < 1.1 ? 1.9 : 3) && k > 1.1; }, (X, Y, Z) => (S > 2 && rivets(X, Z - 5, 0.75) ? 'rivet' : 'coal')),
      ...cs.flatMap(c => [box(c - 0.8, c + 0.8, ...side(s, 4.5, 5), 2, 3.4, 'soot'), box(c - 0.45, c + 0.45, ...side(s, 4.9, 5.15), 2.2, 3.1, 'bright'), rod(c - 1.9, 4.2, c, 4.7, ...side(s, 4.6, 5), 0.22, 'rivet'), rod(c + 1.9, 4.2, c, 4.7, ...side(s, 4.6, 5), 0.22, 'rivet')]),
      ...(S > 1 ? [...pipe([[F - 0.4, s * 4.8, 6.4], [F - 0.4, s * 4.8, 10.8]], 0.16, 'bright'), ...pipe([[-F + 0.3, s * 4.8, 6.4], [-F + 0.3, s * 4.8, 10.6]], 0.16, 'bright')] : []),
      box(F - 1.8, F - 0.4, ...side(s, 4.4, 5.4), 2.7, 3, 'soot'), box(-F + 0.4, -F + 1.8, ...side(s, 4.4, 5.4), 2.7, 3, 'soot'),
      cylX(s * 3.2, 7.2, 0.6, -F - 0.5, -F + 0.2, 'soot'), cylX(s * 3.2, 7.2, 0.48, -F - 0.7, -F - 0.4, 'lamp'),
    ]),
    box(-F - 0.6, -F, -5, 5, 3.9, FP + 0.2, (X, Y, Z) => (S > 2 && X < -F - 0.4 ? panel(Y, Z, -4.7, 4.7, 4.1, 5.7, 'verm', 'soot', 'line', 0.2, 0.3) : 'verm')), ...pegs(-F - 0.6, -1, 5, 3.4, 1.7, 'soot'), ...hook(-F - 0.6, -1, 4.9, S), box(F, F + 0.8, -0.5, 0.5, 4, 4.8, 'iron'),
    ...coalHeap(-4.6, F - 0.8, 3.9, H - 0.4, H + 2.1, 5), box(-9, -5.4, -2.6, 2.6, H - 0.1, H + 0.9, (X, Y, Z) => (Z > H + 0.7 || S < 2 ? 'soot' : 'gnrD')), cylZ(-7.2, 0, 0.8, H + 0.8, H + 1.3, 'soot'), box(-7.6, -6.8, -0.12, 0.12, H + 1.2, H + 1.5, 'brass'),        // toolbox, filler
  ];
}

const turn = phase => phase * Math.PI * 2;
/** The small sprites: the same with their wheels at a phase of the driving wheels' turn. */
export const stirlingSmall = (phase = 0) => [...stirling(1), ...both(s => {
  const o = STIRLING, a = turn(phase) + (s > 0 ? 0 : Math.PI / 2), px = DX + o.rc * Math.cos(-a), pz = R + o.rc * Math.sin(-a), hx = px + Math.sqrt(o.L ** 2 - (pz - o.cz) ** 2);
  return [spoked(DX, s * o.yw, R, a, { spokes: 16, cw: Math.PI, colour: 'gnr', half: 0.5 }), ...o.small.map(([x, r]) => spoked(x, s * o.yw, r, turn(phase) * smallTurn(R, r, 10), { spokes: 10, colour: 'gnr', half: 0.5 })),
    rod(px, pz, hx, o.cz, ...side(s, 4.1, 4.8), 0.4, 'steel'), rod(hx, o.cz, o.cyl[0], o.cz, ...side(s, 4.3, 4.7), 0.25, 'steel'), box(hx - 0.7, hx + 0.7, ...side(s, 4.1, 4.9), o.cz - 0.7, o.cz + 0.7, 'steel')];
})];
export const stirlingTenderSmall = (phase = 0) => [...stirlingTender(1), ...both(s => STIRLING_TENDER.small.map(([x, r]) => spoked(x, s * 3.4, r, turn(phase) * smallTurn(R, r, 10), { spokes: 10, colour: 'gnr', half: 0.5 })))];
