// The study's station front (PLAN §68), two tiles long along x, after English country stations of the 1860s: red brick with
// pale bands, round-headed windows under striped arches, a gable with a clock, and over the platform a glazed canopy of
// ridges and furrows with a toothed edge, on iron columns with brackets. The platform and the track are on the +y side.
import { P, box, cylZ, cylX, prismX } from '../../render/voxel.js';
import { bricks, quoin, slateRoofX, slateRoofY, stack } from '../sites/parts.js';

const L = 15.5, Y0 = -7, Y1 = 0.6, H = 12.6, RIDGE = 18, FLOOR = 1.7, EDGE = 7.6;      // building Y0..Y1, platform to EDGE
const OPEN = [-12.6, -9, 9, 12.6].map(c => ({ c, z0: FLOOR + 2.4, w: 2.3, h: 4.4 })), DOORS = [-4.6, 0, 4.6];
const both = f => [-1, 1].flatMap(f);

/** A round-headed opening in wall coordinates: distance outside its edge (negative: inside). */
const round = (u, z, c, w, z0, spring) => { const x = Math.abs(u - c), r = w / 2; return z < spring ? Math.max(x - r, z0 - z) : Math.hypot(x, z - spring) - r; };

function wall(S) {
  const arch = (u, z, c, w, spring) => (S < 4 ? 'ashlar' : Math.floor((Math.atan2(z - spring, u - c) + 9) / (0.62 / (w / 2 + 0.4))) & 1 ? 'wallRd' : 'ashlar');
  return (X, Y, Z) => {
    const front = Y > Y1 - 0.8, d = front ? Y1 - Y : 9;
    if (front) {
      for (const o of OPEN) {
        const spring = o.z0 + o.h - o.w / 2, e = round(X, Z, o.c, o.w, o.z0, spring);
        if (e < 0) { if (d < 0.35) return null; if (S < 2) return 'glass'; if (e > -0.28 || Math.abs(X - o.c) < 0.13 || Math.abs(Z - o.z0 - 2) < 0.15 || (S >= 4 && Math.abs(Z - spring) < 0.13)) return 'paintW'; return 'glass'; }
        if (Z > spring && e < 0.75) return arch(X, Z, o.c, o.w, spring);
        if (Z < o.z0 && Z > o.z0 - 0.5 && Math.abs(X - o.c) < o.w / 2 + 0.4) return 'ashlar';
      }
      for (const c of DOORS) {
        const w = c ? 2.6 : 3.2, spring = FLOOR + 5.2, e = round(X, Z, c, w, FLOOR, spring), x = Math.abs(X - c);
        if (e < 0) {
          if (d < 0.45) return null; if (e > -0.28 || Math.abs(Z - FLOOR - 4.6) < 0.18) return 'paintW'; if (Z > FLOOR + 4.7) return S >= 4 && x < 0.13 ? 'paintW' : 'glass';
          if (x < 0.13) return 'castI'; const v = Z - FLOOR; if (v > 2.2 && v < 4 && x > 0.35 && x < w / 2 - 0.55) return 'glass';
          return S >= 4 && v > 0.5 && v < 1.8 && x > 0.35 && x < w / 2 - 0.55 && (v < 0.65 || x < 0.5) ? 'castI' : 'paintM';
        }
        if (Z > spring && e < 0.75) return arch(X, Z, c, w, spring);
        if (S >= 4 && e < 0.4) return 'ashlar';
      }
    }
    if (Z < FLOOR + 1) return S >= 4 && Z > FLOOR + 0.7 ? 'ashlar' : 'wallB';
    if (S >= 2 && (front || X > L - 0.8) && quoin(L - Math.abs(X), Z) && (X < 0 || quoin(Y1 - Y, Z + 1))) return 'ashlar';
    const band = Z - FLOOR - 5.1; if (band > 0 && band < 0.5) return 'ashlar';
    if (S >= 4 && band > 0.9 && band < 1.4) return 'wallY';
    if (Z > H - 0.9) return S < 4 || Z > H - 0.45 ? 'ashlar' : Math.floor((X + Y + 60) / 0.5) & 1 ? 'wallY' : 'wallRd';
    return bricks(X + Y, Z, S);
  };
}

/** The clock's gable over the middle doors. */
function gable(S) {
  const hw = 4, z0 = H, z1 = 18.8, F = Y1 + 0.5, k = (z1 - z0) / hw, cz = z0 + 2.5;
  const face = (X, Y, Z) => {
    const r = Math.hypot(X, Z - cz);
    if (r < 1.5) { if (r > 1.25) return 'castI'; const a = Math.abs(X), up = Z - cz; if ((a < 0.15 && up > -0.1 && up < 1) || (Math.abs(up) < 0.15 && X > -0.1 && X < 0.7)) return 'castI'; return S >= 4 && r > 0.95 && Math.abs(((Math.atan2(up, X) / Math.PI * 6 + 12.5) % 1) - 0.5) < 0.16 ? 'castI' : 'coping'; }
    if (r < 2) return 'ashlar';
    if (Z < z0 + 0.5) return 'ashlar';
    return S >= 4 && Math.floor(X / 0.7 + Z / 0.7 + 60) % 3 === 0 && Math.floor(Z / 0.5) % 2 ? 'wallY' : bricks(X, Z, S);
  };
  return [
    P([-hw, Y1 - 5, z0 - 0.2, hw, F, z1], (X, Y, Z) => Z <= z1 - 0.3 - Math.abs(X) * k, face, (X, Y) => (Y > F - 0.6 ? [0, 1, 0] : [Math.sign(X), 0, 0])),
    ...slateRoofY(0, hw + 0.5, Y0 + 3.6, F + 0.5, z0 - 0.4, z1 + 0.4, S, 0.5),
    P([-hw - 0.5, F + 0.3, z0 - 1.5, hw + 0.5, F + 0.7, z1 + 0.4], (X, Y, Z) => { const l = Math.abs(X), t = z1 + 0.4 - l * (z1 - z0 + 0.8) / (hw + 0.5) - Z; return t > 0 && t < (S >= 4 ? 0.8 + 0.5 * Math.abs(Math.sin(l * Math.PI / 1.1)) : 1.1); }, 'paintW', () => [0, 1, 0]),
    ...(S >= 2 ? [box(-0.17, 0.17, F + 0.3, F + 0.65, z1 - 1.6, z1 + 2, 'paintW')] : []),
  ];
}

/** The canopy: glazed ridges across the platform between iron gutters, a toothed board along its edge. */
function canopy(S) {
  const L = 7.5, z = 9.9, E = Y1 + 4.6, W = 2 * L / 6, saw = X => 1.25 * (1 - Math.abs((((X + L) / W) % 1 + 1) % 1 - 0.5) * 2);
  const out = [P([-L, Y1, z, L, E, z + 1.6], (X, Y, Z) => { const t = z + 0.3 + saw(X); return Z <= t && Z > t - 0.35; }, (X, Y) => (Math.abs(Y - E) < 0.4 || saw(X) < 0.2 || saw(X) > 1.05 || (S >= 4 && ((Y + 40) % 1.5) < 0.25) ? 'paintG' : 'pane'), (X) => { const u = (((X + L) / W) % 1 + 1) % 1; return [u < 0.5 ? -0.6 : 0.6, 0, 0.8]; }),
    box(-L, L, E - 0.4, E, z - 0.4, z + 0.3, 'paintG')];
  // the toothed board, along the edge and at both ends
  const tooth = (u, v) => { const p = ((u + 60) % 0.75) / 0.75; return v < 0.95 + (S >= 4 ? 0.55 * (1 - Math.abs(p - 0.5) * 2) : 0.4); };
  out.push(P([-L, E, z - 1.4, L, E + 0.3, z + 1.6], (X, Y, Z) => (Z > z ? Z <= z + 0.3 + saw(X) : tooth(X, z + 0.2 - Z)), (X, Y, Z) => (S >= 4 && Z < z - 0.55 && Z > z - 0.8 ? 'paintM' : 'paintW'), () => [0, 1, 0]));
  out.push(...both(s => [P([s > 0 ? L : -L - 0.3, Y1, z - 1.4, s > 0 ? L + 0.3 : -L, E + 0.3, z + 0.4], (X, Y, Z) => tooth(Y, z + 0.2 - Z), 'paintW', () => [s, 0, 0])]));
  for (const x of [-6.6, 6.6]) {
    const y = E - 0.8, r = S >= 4 ? 0.26 : 0.35;
    out.push(cylZ(x, y, r, FLOOR, z, 'paintG'), box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, FLOOR, FLOOR + 1, 'paintG'), box(x - 0.5, x + 0.5, y - 0.5, y + 0.5, z - 3, z - 2.7, 'paintG'));
    if (S >= 4) out.push(cylZ(x, y, 0.4, FLOOR + 1, FLOOR + 1.3, 'brass'), cylZ(x, y, 0.4, z - 2.7, z - 2.45, 'brass'));
    if (S >= 2) for (const s of [-1, 1]) out.push(P([s > 0 ? x : x - 2.4, y - 0.13, z - 2.6, s > 0 ? x + 2.4 : x, y + 0.13, z], (X, Y, Z) => { const a = Math.abs(X - x), v = z - Z, e = Math.hypot(a - 2.4, v - 2.6); return (e > 2.35 && e < 2.75) || (S >= 4 && Math.hypot(a - 0.75, v - 0.75) < 0.62 && Math.hypot(a - 0.75, v - 0.75) > 0.32); }, 'paintG', () => [0, 1, 0]));
  }
  return out;
}

/** What stands on the platform: a bench, trunks on a barrow, lamps, posters, flowers, the name. */
function life(S) {
  const F = FLOOR, out = [];
  const bench = x => [box(x - 1.9, x + 1.9, 1.4, 2.4, F + 1, F + 1.25, 'wood'), box(x - 1.9, x + 1.9, 1.2, 1.45, F + 1.5, F + 2.4, 'wood'), ...[-1.6, 1.4].map(d => box(x + d, x + d + 0.25, 1.2, 2.4, F, F + 1, 'castI'))];
  out.push(...bench(-10.8), ...bench(9.6));
  out.push(box(12.4, 14.2, 3.6, 4.8, F, F + 1.2, 'wood'), box(12.7, 13.9, 3.7, 4.7, F + 1.2, F + 2, 'choc'), box(11, 11.9, 3.8, 4.6, F, F + 1.2, 'paintM'), ...(S >= 4 ? [box(13, 13.2, 3.6, 4.85, F, F + 2.05, 'brass')] : []));
  const lamp = x => [cylZ(x, EDGE - 1.2, S >= 4 ? 0.2 : 0.3, F, F + 7, 'paintG'), box(x - 0.55, x + 0.55, EDGE - 1.75, EDGE - 0.65, F + 7, F + 8.3, S >= 4 ? (X, Y) => (Math.abs(X - x) > 0.4 && Math.abs(Y - EDGE + 1.2) > 0.4 ? 'castI' : 'lamp') : 'lamp'), box(x - 0.7, x + 0.7, EDGE - 1.9, EDGE - 0.5, F + 8.3, F + 8.6, 'castI'), box(x - 0.3, x + 0.3, EDGE - 1.5, EDGE - 0.9, F + 8.6, F + 9.2, 'castI')];
  out.push(...lamp(-10.4), ...lamp(10.4));
  // the name board on two posts, white on blue
  const nb = 0; out.push(box(nb - 3, nb + 3, EDGE - 2.3, EDGE - 2.05, F + 2.2, F + 3.9, (X, Y, Z) => { const v = Z - F - 2.2, a = Math.abs(X - nb); return a > 2.75 || v < 0.25 || v > 1.45 ? 'paintW' : S >= 4 && v > 0.5 && v < 1.2 && a < 2.3 && letters(X - nb + 2.3, v - 0.5) ? 'paintW' : 'paintB'; }), ...both(s => [box(nb + s * 2.6 - 0.15, nb + s * 2.6 + 0.15, EDGE - 2.6, EDGE - 2.3, F, F + 4.2, 'paintW')]));
  if (S >= 4) for (const x of [-7, 7]) out.push(box(x - 0.75, x + 0.75, Y1, Y1 + 0.13, F + 2.2, F + 4.4, (X, Y, Z) => (Math.abs(X - x) > 0.6 || Z < F + 2.35 || Z > F + 4.25 ? 'castI' : Z > F + 3.6 ? 'paintM' : Z > F + 3 ? 'blind' : Math.floor(Z / 0.25) & 1 ? 'blind' : 'paintB')));
  for (const x of [-14.4, 14.4]) out.push(box(x - 0.7, x + 0.7, 1.2, 2.6, F, F + 0.9, 'crest'), P([x - 0.8, 1.1, F + 0.8, x + 0.8, 2.7, F + 2.1], (X, Y, Z) => Math.hypot(X - x, Y - 1.9, (Z - F - 1.1) * 0.9) < 0.95, (X, Y, Z) => ((Math.floor(X * 4) * 7 + Math.floor(Y * 4) * 5 + Math.floor(Z * 4) * 3) % 5 ? 'hedge' : 'flowerR')));
  return out;
}
/** ASHBY in letters of 3 x 5 cells, a cell a quarter unit wide; u from the left, v from below. */
function letters(u, v) {
  const G = { A: [2, 5, 7, 5, 5], S: [7, 4, 7, 1, 7], H: [5, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], Y: [5, 5, 2, 2, 2] }, c = Math.floor(u / 0.235), r = 4 - Math.floor(v / 0.14), g = G['ASHBY'[Math.floor(c / 4)]];
  return !!g && c % 4 < 3 && r >= 0 && r < 5 && !!((g[r] >> (2 - c % 4)) & 1);
}

export function stationFront(S = 4) {
  const yc = (Y0 + Y1) / 2, hw = (Y1 - Y0) / 2;
  const deck = (X, Y, Z) => (Y > EDGE - 0.9 ? 'paintW' : Y > EDGE - 1.6 && S >= 4 ? 'flagVd' : S >= 2 && ((Math.floor((X + 60) / 1.6) * 7 + Math.floor((Y + 60) / 1.6) * 5) % 4 === 0) ? 'flagVd' : 'flagV');
  return [
    box(-16, 16, Y1 - 1, EDGE, -2, FLOOR, (X, Y, Z) => (Z > FLOOR - 0.3 ? deck(X, Y, Z) : bricks(X + Y, Z, S))), box(-16, 16, EDGE - 0.1, EDGE + 0.3, FLOOR - 0.4, FLOOR, 'ashlar'),
    box(-L, L, Y0, Y1, -2, H, wall(S)), box(-L - 0.3, L + 0.3, Y0 - 0.3, Y1 + 0.3, H, H + 0.4, 'ashlar'),
    ...both(s => [P([s > 0 ? L - 0.8 : -L, Y0, H, s > 0 ? L : -L + 0.8, Y1, RIDGE], (X, Y, Z) => Z <= RIDGE - 0.3 - Math.abs(Y - yc) * (RIDGE - H) / hw, (X, Y, Z) => { const r = Math.hypot(Y - yc, Z - 14.6); return r < 0.9 ? (r < 0.65 ? 'glass' : 'ashlar') : bricks(Y, Z, S); }, () => [s, 0, 0]),
      P([s > 0 ? L + 0.4 : -L - 0.8, Y0 - 0.9, H - 1.4, s > 0 ? L + 0.8 : -L - 0.4, Y1 + 0.9, RIDGE + 0.5], (X, Y, Z) => { const l = Math.abs(Y - yc), t = RIDGE + 0.45 - l * (RIDGE - H + 0.8) / (hw + 0.8) - Z; return t > 0 && t < 0.8 + 0.5 * Math.abs(Math.sin(l * Math.PI / 1.1)); }, 'paintW', () => [s, 0, 0])]),
    ...slateRoofX(yc, hw + 0.8, -L - 0.7, L + 0.7, H - 0.3, RIDGE + 0.5, S),
    ...stack(-10.8, yc - 0.6, 15, 22.6, S, { hx: 1.4, hy: 0.8, n: 2 }), ...stack(10.8, yc - 0.6, 15, 22.6, S, { hx: 1.4, hy: 0.8, n: 2 }),
    ...gable(S), ...canopy(S), ...life(S),
  ];
}
