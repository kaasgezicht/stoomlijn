// The study's house (PLAN §68): a small Victorian villa on one tile, red brick with pale bands and corner stones, a bay
// window under a gable with carved boards, a porch, sash windows with curtains, a slate roof, a garden behind railings.
// The front faces +x. S: pixels a world unit.
import { P, box, cylZ, hash3 } from '../../render/voxel.js';
import { bricks, sash, gauged, quoin, slateRoofX, slateRoofY, stack, railings } from '../sites/parts.js';

const X0 = -5.6, X1 = 3.6, Y0 = -5.4, Y1 = 5.4, EAVES = 13.4, RIDGE = 18.6;
const UP = [{ c: -2.7, z0: 8.6, w: 2.1, h: 3.5, look: 1 }, { c: 2.9, z0: 8.6, w: 2.1, h: 3.5, arch: 0.3 }];
const SIDE = [{ c: -3.1, z0: 2.6, w: 2.3, h: 3.7, arch: 0.3 }, { c: 1.2, z0: 2.6, w: 2.3, h: 3.7, arch: 0.3, look: 1 }, { c: -3.1, z0: 8.6, w: 2.1, h: 3.4, arch: 0.3, look: 2 }, { c: 1.2, z0: 8.6, w: 2.1, h: 3.4, arch: 0.3 }];

function wall(S) {
  return (X, Y, Z) => {
    const front = X > X1 - 0.7, side = Y > Y1 - 0.7, u = front ? Y : X, d = front ? X1 - X : side ? Y1 - Y : 1, list = front ? UP : side ? SIDE : [];
    for (const w of list) {
      const m = sash(u, Z, d, S, w); if (m !== undefined) return m;
      if (S >= 2) { const a = gauged(u, Z, S, w); if (a) return a; }
      if (Math.abs(u - w.c) < w.w / 2 + 0.4 && Z < w.z0 && Z > w.z0 - 0.5) return 'ashlar';
    }
    if (Z < 1.4) return S >= 4 && Z > 1.1 ? 'ashlar' : 'wallB';
    if (S >= 2 && (quoin(Y1 - Y, Z) && (front || side) && quoin(X1 - X, Z + 1.25))) return 'ashlar';
    if (S >= 2 && side && quoin(X - X0, Z)) return 'ashlar';
    if (Z > 7.2 && Z < 7.8) return 'ashlar';
    if (S >= 4 && Z > 6.5 && Z < 7) return 'wallY';
    if (S >= 4 && Z > EAVES - 0.9) return Math.floor((u + 40) / 0.5) & 1 ? 'wallY' : 'wallRd';      // a row of bricks on edge under the eaves
    return bricks(u, Z, S);
  };
}

/** The bay on the ground floor: three lights, slanted sides, a lead roof with a moulding. */
function bay(S) {
  const c = -2.7, half = 2.5, D = 1.9, inn = (X, Y, g = 0) => Math.abs(Y - c) <= half - Math.max(0, X - X1 - g * 0.5) * 0.55 + g && X <= X1 + D + g;
  const n = (X, Y) => (X > X1 + D - 0.3 && Math.abs(Y - c) < half - D * 0.55 ? [1, 0, 0] : [0.5, Math.sign(Y - c), 0]);
  const part = (z0, z1, g, m) => P([X1 - 0.2, c - half - g, z0, X1 + D + g, c + half + g, z1], (X, Y) => inn(X, Y, g), m, (X, Y, Z, e) => (Z > z1 - e ? [0, 0, 1] : n(X, Y)));
  const light = (X, Y, Z) => {
    if (Z < 2.4) return Z < 1.4 ? 'wallB' : bricks(Y, Z, S);
    if (Z < 2.9 || Z > 6.3) return 'ashlar';
    const f = X > X1 + D - 0.45, w = half - D * 0.55;
    if (f) { const a = Math.abs(Y - c); if (a > w - 0.3) return 'ashlar'; if (a < 0.16 || (S >= 4 && Math.abs(Z - 4.7) < 0.14)) return 'paintW'; return S >= 4 && a > w - 0.75 && Z > 3.6 ? 'blind' : 'glass'; }
    if (X < X1 + 0.35 || X > X1 + D - 0.75) return 'ashlar';
    return S >= 4 && Math.abs(Z - 4.7) < 0.14 ? 'paintW' : 'glass';
  };
  return [part(0, 6.9, 0, light), part(2.35, 2.75, 0.2, 'ashlar'), part(6.8, 7.3, 0.35, 'ashlar'), part(7.3, 7.6, 0.1, 'lead'), ...(S >= 4 ? [0, 1, 2, 3, 4, 5].map(i => box(X1 + D - 0.3, X1 + D + 0.1, c - 1.75 + i * 0.65, c - 1.5 + i * 0.65, 7.6, 8.2, 'castI')) : []), ...(S >= 4 ? [box(X1 + D - 0.3, X1 + D + 0.1, c - 1.75, c + 1.75, 8.2, 8.4, 'castI')] : [])];
}

/** The gable over the bay with its carved boards and finial. */
function gable(S) {
  const c = -2.7, hw = 3.1, z0 = EAVES - 0.4, z1 = 18, k = (z1 - z0) / hw, F = X1 + 0.9;
  const under = (Y, Z, o = 0) => Z <= z1 - o - Math.abs(Y - c) * k;
  return [
    P([X1 - 3, c - hw + 0.4, z0, X1, c + hw - 0.4, z1], (X, Y, Z) => under(Y, Z, 0.4), (X, Y, Z) => {
      const r = Math.hypot(Y - c, Z - 14.6);
      if (S >= 2 && X > X1 - 0.7 && r < 0.75) return X > X1 - 0.3 ? null : S >= 4 && (Math.abs(Y - c) < 0.13 || Math.abs(Z - 14.6) < 0.13) ? 'paintW' : 'glass';
      if (S >= 2 && r < 1.15) return 'ashlar';
      return S >= 4 && Math.floor((Y + 40) / 1.25 + Math.floor(Z / 1.25) * 0.5) % 2 && Math.abs((Z / 1.25) % 1 - 0.5) < 0.3 ? 'wallY' : bricks(Y, Z, S);
    }, (X) => (X > X1 - 0.8 ? [1, 0, 0] : [0, 0, 1])),
    ...slateRoofX(c, hw + 0.4, X1 - 7, F, z0 - 0.5, z1 + 0.5, S, 0.5),
    // the boards: a scalloped lower edge
    P([F - 0.35, c - hw - 0.5, z0 - 1.6, F + 0.1, c + hw + 0.5, z1 + 0.4], (X, Y, Z) => { const t = z1 + 0.35 - Math.abs(Y - c) * k - Z, l = Math.abs(Y - c); return t > 0 && t < (S >= 4 ? 0.75 + 0.5 * Math.abs(Math.sin(l * Math.PI / 1.1)) : 1.1); }, 'paintW', () => [1, 0, 0]),
    ...(S >= 2 ? [box(F - 0.3, F + 0.05, c - 0.16, c + 0.16, z1 - 2.6, z1 + 1.8, 'paintW'), box(F - 0.3, F + 0.05, c - 1, c + 1, z1 - 2.2, z1 - 1.9, 'paintW')] : []),
  ];
}

/** The front door: panels, a light above, a tiled porch on turned posts, two steps. */
function door(S) {
  const c = 2.9, F = X1, D = 2.3;
  const leaf = (X, Y, Z) => {
    const a = Math.abs(Y - c);
    if (a > 1.05 || Z > 6.6) return 'ashlar';
    if (Z > 5.6) return Z < 5.8 || a > 0.85 ? 'paintW' : 'glass';
    if (a > 0.9) return 'paintW';
    if (S >= 4) { const v = (Z - 0.8) % 2.4, p = Math.abs(a - 0.45); if (Z > 3.3 && Z < 3.6 && Y > c + 0.45 && Y < c + 0.75) return 'brass'; if (v > 0.35 && v < 2 && p < 0.26) return 'paintG'; return 'paintG'; }
    return 'paintG';
  };
  const post = y => [box(F + D - 0.45, F + D - 0.1, y - 0.17, y + 0.17, 0.4, 6.4, 'paintW'), ...(S >= 4 ? [box(F + D - 0.55, F + D, y - 0.28, y + 0.28, 0.4, 1.1, 'paintW'), box(F + D - 0.55, F + D, y - 0.28, y + 0.28, 5.2, 5.5, 'paintW')] : [])];
  const roof = P([F - 0.2, c - 2, 6.2, F + D + 0.3, c + 2, 8.2], (X, Y, Z) => { const t = 8.1 - (X - F) * 0.62; return Z <= t && Z > t - 0.6; }, (X, Y) => (S >= 4 && (Math.floor((Y + 40) / 0.5) & 1) ? 'slateVd' : 'slateV'), (X, Y, Z, e) => (Y > c + 2 - e ? [0, 1, 0] : [0.55, 0, 0.83]));
  return [box(F - 0.2, F + 0.12, c - 1.35, c + 1.35, 0.6, 7, leaf), ...(S >= 4 ? [box(F + 0.1, F + 0.26, c - 0.7, c - 0.2, 1.4, 2.9, 'paintG'), box(F + 0.1, F + 0.26, c + 0.2, c + 0.7, 1.4, 2.9, 'paintG'), box(F + 0.1, F + 0.26, c - 0.7, c - 0.2, 3.8, 5.2, 'paintG'), box(F + 0.1, F + 0.26, c + 0.2, c + 0.7, 3.8, 5.2, 'paintG')] : []),
    box(F, F + D, c - 1.7, c + 1.7, 0, 0.45, 'flagV'), box(F, F + D - 0.7, c - 1.4, c + 1.4, 0.4, 0.85, 'flagV'), ...post(c - 1.6), ...post(c + 1.6), roof,
    box(F + D - 0.1, F + D + 0.3, c - 2, c + 2, 6.1, 6.6, 'paintW'), ...(S >= 4 ? [box(F + 1, F + 1.5, c - 0.2, c + 0.2, 5.6, 6.3, 'lamp')] : [])];
}

function garden(S) {
  const G = 7.6, leaf = (x0, x1, y0, y1, h, s) => P([x0, y0, 0, x1, y1, h + 0.4], (X, Y, Z) => Z <= h + 0.35 * Math.sin(X * 2.3 + s) * Math.cos(Y * 1.9 + s), (X, Y, Z) => (S >= 4 && Z > h - 0.6 && hash3(X * 2, Y * 2, s) > 0.9 ? 'flowerR' : 'hedge'));
  const low = (x0, x1, y0, y1) => [box(x0, x1, y0, y1, -1, 0.9, (X, Y, Z) => bricks(X + Y, Z, S)), box(x0 - 0.12, x1 + 0.12, y0 - 0.12, y1 + 0.12, 0.9, 1.2, 'ashlar')];
  const pier = (x, y) => [box(x - 0.5, x + 0.5, y - 0.5, y + 0.5, -1, 3, (X, Y, Z) => bricks(X + Y, Z, S)), box(x - 0.7, x + 0.7, y - 0.7, y + 0.7, 3, 3.5, 'ashlar')];
  return [
    box(X1, G, 1.9, 3.9, -0.6, 0.12, (X, Y) => (S >= 4 && (Math.floor(X + 40) + Math.floor(Y + 40)) & 1 ? 'wallB' : 'flagV')),
    ...low(G - 0.3, G + 0.2, -7.4, 1.4), ...low(G - 0.3, G + 0.2, 4.4, 7.4), ...low(X1 - 9, G, 7, 7.4), ...(S >= 2 ? [...railings('y', G - 0.05, -7.2, 1, 1.1, S), ...railings('y', G - 0.05, 4.9, 7, 1.1, S)] : []), ...pier(G, 1.5), ...pier(G, 4.3), ...pier(G, 7.2),
    leaf(X1 + 2.6, G - 0.6, -7, 0.8, 1.7, 1), leaf(X1 + 1.4, G - 0.6, 4.9, 6.7, 1.4, 3), leaf(-6.2, X1 - 1, 5.9, 6.8, 1.1, 5),
  ];
}

export function villa(S = 4) {
  const w = wall(S), hw = (X1 - X0) / 2, xc = (X0 + X1) / 2, k = (RIDGE - EAVES) / hw;
  return [
    box(X0 - 0.2, X1 + 0.2, Y0, Y1 + 0.2, -2, 1.1, 'wallB'), box(X0, X1, Y0, Y1, 0, EAVES, w),
    P([X0, Y1 - 0.7, EAVES, X1, Y1, RIDGE], (X, Y, Z) => Z <= RIDGE - 0.3 - Math.abs(X - xc) * k, (X, Y, Z) => { const o = { c: xc, z0: 14, w: 1.2, h: 1.9, arch: 0.4 }; return sash(X, Z, Y1 - Y, S, o) ?? ((S >= 2 && gauged(X, Z, S, o)) || bricks(X, Z, S)); }, () => [0, 1, 0]),
    ...slateRoofY(xc, hw + 0.9, Y0 - 0.4, Y1 + 0.7, EAVES - 0.8, RIDGE + 0.4, S),
    P([X0 - 1, Y1 + 0.35, EAVES - 2.4, X1 + 1, Y1 + 0.8, RIDGE + 0.4], (X, Y, Z) => { const l = Math.abs(X - xc), t = RIDGE + 0.35 - l * k - Z; return l <= hw + 0.9 && t > 0 && t < (S >= 4 ? 0.75 + 0.5 * Math.abs(Math.sin(l * Math.PI / 1.1)) : 1.1); }, 'paintW', () => [0, 1, 0]),
    ...(S >= 2 ? [box(X1 + 0.7, X1 + 1.1, 0.8, Y1 + 0.5, EAVES - 0.9, EAVES - 0.45, 'castI'), cylZ(X1 + 0.25, Y1 - 0.4, 0.2, 0.4, EAVES - 0.6, 'castI')] : [box(X1 + 0.6, X1 + 1.1, 0.8, Y1 + 0.5, EAVES - 1, EAVES - 0.3, 'castI')]),
    ...stack(xc - 0.3, Y0 + 1.9, 15, 23.2, S), ...stack(xc - 0.3, Y1 - 2.4, 15.5, 22.6, S, { hx: 0.75, hy: 1.1, n: 2 }),
    ...bay(S), ...gable(S), ...door(S), ...garden(S),
  ];
}
