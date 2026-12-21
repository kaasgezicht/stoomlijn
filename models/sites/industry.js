// The industries' first buildings (B3): static, drawn into the terrain chunks. Their moving
// machinery (cranes, tubs, chutes, conveyors) arrives with the station steps; the sawmill's and
// workshop's yards are left clear for the wood station's gantry and log piles (render/gantry.js).
// Frame: centred on the footprint, len along x, depth along y; the track row is the last
// 16 units of +y (nearest the camera) and stays clear; machinery stands behind it.
import { P, box, cylX, cylZ, cone, sph, prismX, hash3 } from '../../render/voxel.js';
import { brick } from '../kit.js';
import { roofY } from './houses.js';

const T = 16;
const bk = (u, z) => brick(u, z, 'brick', 'brickB');
/** Shed with a gabled roof along x. */
const shed = (x0, x1, y0, y1, zt, wall, roof, rh = 7) => [
  box(x0, x1, y0, y1, -2, zt, wall), prismX(x0, x1, y0, y1, zt, zt + rh, typeof wall === 'string' ? wall : 'timber'),
  P([x0 - 1, y0 - 1.2, zt - 0.8, x1 + 1, y1 + 1.2, zt + rh + 0.8], (X, Y, Z) => {
    const yc = (y0 + y1) / 2, hw = (y1 - y0) / 2 + 1.2, t = zt - 0.8 + (rh + 1.6) * (1 - Math.abs(Y - yc) / hw); return Z <= t && Z > t - 1.6;
  }, roof)];
/** A heap (cone with a lumpy top). */
const heap = (x, y, r, h, m) => P([x - r, y - r, -1, x + r, y + r, h], (X, Y, Z) => {
  const d = Math.hypot(X - x, Y - y) / r; return Z <= h * (1 - d) + Math.sin(X * 1.3) * Math.sin(Y * 1.7) * 0.8;
}, m);
/** Logs stacked along x in a pyramid: rows of logs of radius r. */
const logPile = (x0, x1, yc, rows, r = 1.6) => {
  const out = [];
  for (let k = 0; k < rows; k++) for (let i = 0; i < rows - k; i++) {
    const y = yc + (i - (rows - k - 1) / 2) * 2 * r, z = r + k * r * 1.7;
    out.push(cylX(y, z, r, x0 + k, x1 - k, (X, Y, Z) => (Math.abs(X - x0 - k) < 0.6 || Math.abs(X - x1 + k) < 0.6 ? 'wood' : 'trunk')));
  }
  return out;
};
/** A tall round brick chimney from z0 to z1. */
const stack = (x, y, r, z0, z1) => [cylZ(x, y, r + 1, z0, z0 + 6, 'brickB'), cone(x, y, z0 + 6, z1, r, r * 0.75, (X, Y, Z) => bk(Math.atan2(Y - y, X - x) * r, Z)),
  cylZ(x, y, r * 0.9, z1, z1 + 1.5, 'black')];
/** A wheel standing in the x-z plane (winding wheels), centre (x, y, z). */
const wheelXZ = (x, y, z, r) => P([x - r, y - 0.6, z - r, x + r, y + 0.6, z + r], (X, Y, Z) => (X - x) ** 2 + (Z - z) ** 2 <= r * r,
  (X, Y, Z) => { const d = Math.hypot(X - x, Z - z), a = Math.atan2(Z - z, X - x); return d > r - 0.8 || d < 0.9 || Math.abs(((a * 6 / Math.PI) % 2 + 2) % 2 - 1) < 0.25 ? 'iron' : null; });

export function sawmill() {
  // the mill shed fills the back row; the yard rows in front stay clear for the gantry's log piles (render/gantry.js)
  const hx = 4 * T, back = -2 * T;
  return [
    ...shed(-hx + 3, hx - 18, back + 2, back + 15, 12, (x, y, z) => (Math.floor((x + 99) / 1.5) % 2 ? 'timber' : 'wood'), 'roof', 6),
    box(-hx + 22, -hx + 34, back + 14.6, back + 15.4, 0, 9, 'black'), box(-hx + 60, -hx + 70, back + 14.6, back + 15.4, 0, 8, 'black'),   // saw doors to the yard
    cylZ(-hx + 10, back + 8, 1.6, 18, 30, 'iron'), cylZ(-hx + 10, back + 8, 2.2, 29, 30.5, 'black'),   // steam pipe
    heap(hx - 8, back + 8, 6, 4.5, 'sawdust'),
    box(hx - 16, hx - 13, back + 2, back + 14, 0, 1, 'iron'),                                       // the log carriage's rails
  ];
}

export function workshop() {
  // workshop and chimney in the back row, sawn timber stacked beside it; the yard row in front is the gantry's
  const hx = 3 * T, back = -1.5 * T;
  return [
    ...shed(-hx + 2, hx - 26, back + 2, back + 14.5, 10, (x, y, z) => (y > back + 14 && Math.abs(x + hx - 24) < 4 && z < 8 ? 'door' : bk(x + y, z)), 'slate', 6),
    ...stack(hx - 20, back + 8, 2.2, 14, 32),
    box(hx - 14, hx - 2, back + 3, back + 6, 0, 4.5, 'wood'), box(hx - 14, hx - 3, back + 8, back + 11, 0, 6, 'wood'), box(hx - 13, hx - 2, back + 12, back + 14.5, 0, 3, 'wood'),
  ];
}

export function coalmine() {
  const hx = 4 * T, back = -2 * T, fx = -hx + 44, fy = back + 14;       // the headframe over the shaft
  const pr = [
    ...shed(-hx + 2, -hx + 30, back + 2, back + 22, 12, (x, y, z) => bk(x + y, z), 'slate'),        // engine house
    ...stack(-hx + 10, back + 26, 2.6, 0, 58),
    box(fx - 7, fx + 7, fy - 7, fy + 7, -2, 3, 'stone'),                                             // shaft collar
  ];
  for (const sx of [-5, 5]) for (const sy of [-5, 5]) {                                             // four legs leaning in
    pr.push(P([fx - 7, fy - 7, 0, fx + 7, fy + 7, 40],
      (X, Y, Z) => { const t = Z / 40, cx = fx + sx * (1.1 - 0.6 * t), cy = fy + sy * (1.1 - 0.6 * t); return Math.abs(X - cx) < 0.7 && Math.abs(Y - cy) < 0.7; }, 'timber'));
  }
  for (const z of [12, 24, 34]) pr.push(box(fx - 5.5, fx + 5.5, fy - 5.5, fy + 5.5, z, z + 0.8, (X, Y) => (Math.abs(Math.abs(X - fx) - 5) < 1 || Math.abs(Math.abs(Y - fy) - 5) < 1 ? 'timber' : null)));
  pr.push(P([fx - 22, fy - 1, 0, fx - 2, fy + 1, 38], (X, Y, Z) => Math.abs(Z - (X - fx + 22) * 1.8) < 1.2, 'timber'));   // back stay
  pr.push(wheelXZ(fx, fy - 2.6, 40, 5.5), wheelXZ(fx, fy + 2.6, 40, 5.5), box(fx - 1, fx + 1, fy - 3.6, fy + 3.6, 39, 41, 'iron'));
  pr.push(box(hx - 34, hx - 12, back + 16, back + 30, 6, 18, (x, y, z) => (z < 7 ? 'timber' : 'wood')));       // the loading bunker
  for (const [x, y] of [[hx - 33, back + 17], [hx - 13, back + 17], [hx - 33, back + 29], [hx - 13, back + 29]]) pr.push(box(x - 0.8, x + 0.8, y - 0.8, y + 0.8, 0, 6, 'timber'));
  pr.push(heap(hx - 10, back + 6, 9, 12, 'spoil'));
  return pr;
}

export function ironmine() {
  const hx = 3.5 * T, back = -2 * T, ax = -hx + 18;                      // the adit in the hillside behind
  const portal = (x, y, z) => {
    const u = x - ax, d = u * u + (z - 7) ** 2;
    if (Math.abs(u) < 4 && (z < 7 || d < 16)) return y > back + 4 ? null : 'black';
    return 'stone';
  };
  const pr = [box(ax - 8, ax + 8, back, back + 5, -2, 15, portal), box(ax - 9, ax + 9, back, back + 6, 15, 16.5, 'stone')];
  for (let x = ax + 2; x < hx - 22; x += 6) pr.push(box(x - 0.6, x + 0.6, back + 10, back + 11.2, 0, 10, 'timber'));   // ore tub trestle
  pr.push(box(ax - 2, hx - 22, back + 9.5, back + 11.7, 10, 11, 'timber'), box(ax - 2, hx - 22, back + 9.8, back + 10.3, 11, 11.6, 'iron'), box(ax - 2, hx - 22, back + 10.9, back + 11.4, 11, 11.6, 'iron'));
  pr.push(box(hx - 30, hx - 4, back + 14, back + 30, 6, 15, (x, y, z) => ((Math.floor(x + 99) % 6) < 0.8 ? 'timber' : 'rust')));  // ore bins
  for (const [x, y] of [[hx - 29, back + 15], [hx - 5, back + 15], [hx - 29, back + 29], [hx - 5, back + 29], [hx - 17, back + 15], [hx - 17, back + 29]]) pr.push(box(x - 0.8, x + 0.8, y - 0.8, y + 0.8, 0, 6, 'timber'));
  pr.push(...shed(-hx + 30, -hx + 52, back + 16, back + 30, 10, 'rust', 'roof', 5), heap(-hx + 10, back + 22, 8, 7, 'ore'));
  return pr;
}

export function factory() {
  const hx = 5 * T, back = -2 * T, bx = -hx + 52, by = back + 16;        // the blast furnace
  const pr = [
    cone(bx, by, 0, 14, 9, 9, 'brickB'), cone(bx, by, 14, 36, 9, 6, (X, Y, Z) => (Math.floor(Z) % 6 === 0 ? 'iron' : 'brick')), cylZ(bx, by, 5, 36, 44, 'iron'),
    box(bx + 8, bx + 30, by - 1.2, by + 1.2, 0, 1, 'iron'),
    P([bx + 4, by - 1.4, 0, bx + 34, by + 1.4, 40], (X, Y, Z) => Math.abs(Z - (bx + 34 - X) * 1.3) < 1.4, 'iron'),   // skip hoist incline
  ];
  for (let k = 0; k < 3; k++) pr.push(cylZ(-hx + 10 + k * 13, back + 10, 5, 0, 34, 'iron'), sph(-hx + 10 + k * 13, back + 10, 34, 5, 'iron'));   // hot-blast stoves
  pr.push(...shed(bx - 14, bx + 4, back + 26, back + 32, 9, (x, y, z) => bk(x, z), 'roof', 4));                  // casting shed
  pr.push(...stack(hx - 20, back + 6, 3, 0, 62), ...stack(hx - 8, back + 6, 2.4, 0, 52));
  pr.push(box(bx + 26, hx - 30, back + 2, back + 14, -2, 10, (x, y, z) => bk(x + y, z)), prismX(bx + 26, hx - 30, back + 2, back + 14, 10, 15, 'slateB'));
  pr.push(heap(bx + 36, back + 26, 8, 7, 'coal'), heap(bx + 56, back + 26, 8, 7, 'ore'));                         // the stockpiles
  return pr;
}
