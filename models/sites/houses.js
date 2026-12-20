// Village and farm buildings (drawn into the terrain chunks, not baked): cottages in six
// looks, a farmhouse, a barn with a haystack, fence pieces and the demo's rocks.
// Models stand on z = 0, centred on their footprint; the front (door) faces +x.
import { P, box, cylZ, cone, sph, hash3 } from '../../render/voxel.js';
import { brick } from '../kit.js';

/** Gabled roof along y over x0..x1 (ridge at the middle), eaves at z0, ridge at z1. */
export const roofY = (x0, x1, y0, y1, z0, z1, m) => {
  const xc = (x0 + x1) / 2, hw = (x1 - x0) / 2;
  return P([x0, y0, z0, x1, y1, z1], (X, Y, Z) => { const t = z0 + (z1 - z0) * (1 - Math.abs(X - xc) / hw); return Z <= t && Z > t - 1.6; }, m);
};
/** Gable wall ends (triangles) under a roofY. */
const gablesY = (x0, x1, y0, y1, z0, z1, m) => {
  const xc = (x0 + x1) / 2, hw = (x1 - x0) / 2;
  return P([x0, y0, z0, x1, y1, z1], (X, Y, Z) => Z - z0 <= (z1 - z0) * (1 - Math.abs(X - xc) / hw), m);
};

/** A small chimney with a pot, its top at z1. */
const chimney = (x, y, z1, m) => [box(x - 1.5, x + 1.5, y - 1.3, y + 1.3, z1 - 9, z1, m), box(x - 1.9, x + 1.9, y - 1.7, y + 1.7, z1, z1 + 0.8, 'stone'), cylZ(x, y, 0.7, z1 + 0.8, z1 + 2.4, 'terra')];

// wall, second wall colour, roof, storeys (1 = 9 high, 1.5 = 12 high)
const LOOKS = [
  ['brick', 'brickB', 'slate', 1], ['stone', 'stone', 'slateB', 1.5], ['white', 'white', 'thatch', 1],
  ['buff', 'buffB', 'terra', 1.5], ['cream', 'cream', 'thatch', 1], ['brickB', 'brick', 'terra', 1],
];

/** A window (glass with a white frame) in wall coordinate u (along the wall) and z; null outside. */
const win = (u, z, c, z0, w = 1.4, h = 2.4) => {
  const du = Math.abs(u - c);
  if (du <= w && z >= z0 && z <= z0 + h) return du < 0.35 || Math.abs(z - z0 - h / 2) < 0.3 ? 'white' : 'glass';
  if (du <= w + 0.6 && z >= z0 - 0.6 && z <= z0 + h + 0.6) return 'white';
  return null;
};

/** Cottage look v (0..5). */
export function cottage(v) {
  const [a, b, roof, st] = LOOKS[v % LOOKS.length], zt = st > 1 ? 12 : 9, hx = 5, hy = 4.5;
  const wall = (x, y, z) => {
    const bk = a.startsWith('brick') ? brick(x > hx - 0.6 ? y : x, z, a, b) : a;
    if (z < 1) return 'stone';
    if (x > hx - 0.6) {                                       // the front: door and two windows
      if (Math.abs(y) < 1.3 && z < 6.4) return Math.abs(y) < 1.1 && z < 6 ? 'door' : 'white';
      return win(y, z, -3, 3.2) || win(y, z, 3, 3.2) || (st > 1 && win(y, z, 0, 8)) || bk;
    }
    if (y > hy - 0.6) return win(x, z, 0, 3.2) || bk;
    return bk;
  };
  const pr = [box(-hx, hx, -hy, hy, -2, zt, wall), gablesY(-hx, hx, -hy, hy, zt, zt + 6, a.startsWith('brick') ? b : a),
    roofY(-hx - 1.2, hx + 1.2, -hy - 0.8, hy + 0.8, zt - 0.8, zt + 6.6, roof)];
  pr.push(...chimney(0, -hy + 1.6, zt + 8.5, a === 'white' || a === 'cream' ? 'brick' : b));
  if (v % 2 === 0) pr.push(box(hx, hx + 3, -4.4, -2.2, 0, 2, 'wood'), sph(hx + 1.5, -3.3, 2.6, 1.4, (X, Y, Z) => (hash3(X * 2, Y * 2, Z * 2) > 0.6 ? 'flowerR' : 'leafB')));
  return pr;
}

/** Two-storey farmhouse (v: 0 stone, 1 white, 2 brick) with a porch. */
export function farmhouse(v) {
  const a = ['stone', 'white', 'brick'][v % 3], hx = 5.5, hy = 6, zt = 13;
  const wall = (x, y, z) => {
    if (z < 1) return 'stone';
    if (x > hx - 0.6) {
      if (Math.abs(y) < 1.3 && z < 6.4) return Math.abs(y) < 1.1 && z < 6 ? 'door' : 'white';
      return win(y, z, -3.5, 3.2) || win(y, z, 3.5, 3.2) || win(y, z, -3.5, 8.6) || win(y, z, 3.5, 8.6) || (a === 'brick' ? brick(y, z, 'brick', 'brickB') : a);
    }
    if (y > hy - 0.6) return win(x, z, -2, 3.2) || win(x, z, 2, 8.6) || (a === 'brick' ? brick(x, z, 'brick', 'brickB') : a);
    return a === 'brick' ? brick(x, z, 'brick', 'brickB') : a;
  };
  return [box(-hx, hx, -hy, hy, -2, zt, wall), gablesY(-hx, hx, -hy, hy, zt, zt + 6, a === 'brick' ? 'brickB' : a),
    roofY(-hx - 1, hx + 1, -hy - 1, hy + 1, zt - 0.8, zt + 6.6, 'slate'),
    ...chimney(0, hy - 1.6, zt + 9, 'brick'),
    box(hx, hx + 2.6, -2.4, 2.4, 6.8, 7.4, 'slateB'), cylZ(hx + 2.2, -2, 0.35, 0, 6.8, 'wood'), cylZ(hx + 2.2, 2, 0.35, 0, 6.8, 'wood')];
}

/** Barn, two tiles along x (v: 0 timber with a slate roof, 1 red planks with a tiled roof), with a haystack. */
export function barn(v) {
  const wallM = v ? 'red' : 'timber', roof = v ? 'terra' : 'roof', hx = 12, hy = 5.5, zt = 11;
  const wall = (x, y, z) => {
    if (z < 1) return 'stone';
    if (y > hy - 0.6 && Math.abs(x + 3) < 3.4 && z < 9) return Math.abs(x + 3) < 3 && z < 8.6 ? ((Math.abs(x + 3) + z) % 4 < 0.7 ? 'cream' : 'wood') : 'cream';
    return Math.floor((x + y + 40) / 1.5) % 2 ? wallM : (v ? 'colR' : 'timber');
  };
  return [box(-hx, hx - 6, -hy, hy, -2, zt, wall), P([-hx, -hy, zt, hx - 6, hy, zt + 7], (X, Y, Z) => Z - zt <= 7 * (1 - Math.abs(Y) / hy), wallM),
    P([-hx - 1, -hy - 1.2, zt - 0.8, hx - 5, hy + 1.2, zt + 7.8], (X, Y, Z) => { const t = zt - 0.8 + 8.6 * (1 - Math.abs(Y) / (hy + 1.2)); return Z <= t && Z > t - 1.6; }, roof),
    cone(hx - 1.5, 0, -1, 9, 4.6, 1.2, 'hay'), sph(hx - 1.5, 0, 9, 1.6, 'hay')];
}

/** A fence piece one tile long along x (posts every 8, two rails), from the demo. */
export const fencePiece = () => {
  const pr = [];
  for (let x = -8; x <= 8.1; x += 8) pr.push(box(x - 0.6, x + 0.6, -0.6, 0.6, -2, 6.2, 'wood'));
  pr.push(box(-8, 8, -0.3, 0.3, 2.4, 3.2, 'wood'), box(-8, 8, -0.3, 0.3, 4.6, 5.4, 'wood'));
  return pr;
};

/** The demo's rock (two lumps); big makes a boulder. */
export const rock = (s, big = 1) => [
  P([-3 * big, -2.4 * big, -0.5, 3 * big, 2.4 * big, 2.4 * big], (X, Y, Z) => (X / (3 * big)) ** 2 + (Y / (2.4 * big)) ** 2 + ((Z + 0.4) / (2.6 * big)) ** 2 <= 1 + 0.15 * Math.sin(X * 2 + s), 'rock'),
  P([1.5 * big, 0, -0.5, 4.4 * big, 2.4 * big, 1.6 * big], (X, Y, Z) => ((X - 3 * big) / (1.4 * big)) ** 2 + ((Y - 1.2 * big) / (1.2 * big)) ** 2 + ((Z + 0.2) / (1.6 * big)) ** 2 <= 1, 'rock'),
];
