// Buildings of villages, towns and cities (PLAN §37; footprints and looks in data/villages.json):
// house, inn, terrace, shop, city block, church, town hall. All from the same parts: storeys of
// windows on a wall (`front`), roofs, chimneys. Models stand on z = 0 with a foundation below it
// (they stand level on sloping tiles); the front faces +x; terraces, shops and blocks fill the
// width of their tile, so neighbours in a row join.
import { P, box, cylZ, sph, hash3 } from '../../render/voxel.js';
import { brick, pyramid } from '../kit.js';
import { roofY } from './houses.js';

const BASE = -9;                       // foundations reach a level down
const mat = (a, b) => (a.startsWith('brick') || a.startsWith('buff') ? (u, z) => brick(u, z, a, b) : () => a);
const base = (x0, x1, y0, y1) => box(x0, x1, y0, y1, BASE, 0.5, 'stone');

/** A sash window centred at c with its sill at z0 in a wall (u along it); null outside it. */
const sash = (u, z, c, z0, w = 1.2, h = 3.6, trim = 'white') => {
  const d = Math.abs(u - c);
  if (d <= w && z >= z0 && z <= z0 + h) return Math.abs(z - z0 - h / 2) < 0.3 ? 'white' : 'glass';
  if (d <= w + 0.5 && z >= z0 - 0.7 && z <= z0 + h + 0.7) return trim;
  return null;
};
/** A door with a fanlight. */
const doorAt = (u, z, c, m = 'door') => {
  const d = Math.abs(u - c);
  if (d < 1.2 && z < 6.8) return z > 5.6 ? 'glass' : m;
  return d < 1.7 && z < 7.4 ? 'white' : null;
};

/**
 * Walls x0..x1, y0..y1 up to zt: storeys of `fl` high with windows at `cols` (front and back) and
 * `ends` (the sides), a string course between them; ground(u, z): the front's ground floor
 * (doors, shop windows), null where there is just wall.
 */
function walls({ x0, x1, y0, y1, zt, fl = 8, cols, ends = [], wall, trim = 'white', course = null, ground = () => null, from = 0 }) {
  const m = mat(...wall);
  return box(x0, x1, y0, y1, 0, zt, (x, y, z) => {
    if (z < 1) return 'stone';
    const n = Math.floor(z / fl), up = z - n * fl, front = x > x1 - 0.6, back = x < x0 + 0.6, side = !front && !back, u = side ? x : y;
    if (course && n > 0 && up < 0.7) return course;
    if (front && n === 0) { const g = ground(y, z); if (g) return g; }
    if ((front ? n >= from : true) && z < zt - 1) for (const c of side ? ends : cols) { const q = sash(u, up, c, 2.6, 1.2, 3.4, trim); if (q) return q; }
    return m(u, z);
  });
}
const gables = (x0, x1, y0, y1, z0, z1, wall) => {
  const m = mat(...wall), xc = (x0 + x1) / 2, hw = (x1 - x0) / 2;
  return P([x0, y0, z0, x1, y1, z1], (X, Y, Z) => Z - z0 <= (z1 - z0) * (1 - Math.abs(X - xc) / hw), (X, Y, Z) => m(X, Z));
};
const stack = (x, y, z0, z1, pots = 2) => [box(x - 1.3, x + 1.3, y - 1.8, y + 1.8, z0, z1, (X, Y, Z) => brick(Math.abs(X - x) > 0.8 ? Y : X, Z, 'brick', 'brickB')),
  box(x - 1.7, x + 1.7, y - 2.2, y + 2.2, z1, z1 + 0.8, 'stone'), ...Array.from({ length: pots }, (_, i) => cylZ(x, y - 1 + i * 2, 0.6, z1 + 0.8, z1 + 2.6, 'terra'))];
const bush = (x, y, r, flower) => sph(x, y, r * 0.8, r, (X, Y, Z) => (hash3(X * 2, Y * 2, Z * 2) > 0.7 ? flower : 'leafB'));

/** Village house: two storeys, a door between two windows, a front garden. */
export function house(v) {
  const [wall, roof] = [[['brick', 'brickB'], 'slate'], [['stone', 'stone'], 'slateB'], [['white', 'white'], 'terra'], [['buff', 'buffB'], 'slate']][v];
  const x0 = -6, x1 = 4, y = 6, zt = 15;
  return [base(x0, x1, -y, y), walls({ x0, x1, y0: -y, y1: y, zt, fl: 7.5, cols: [-3.6, 3.6], ends: [-1], wall, course: 'stone', ground: (u, z) => doorAt(u, z, 0) }),
    gables(x0, x1, -y, y, zt, zt + 6, wall), roofY(x0 - 1, x1 + 1, -y - 0.8, y + 0.8, zt - 0.8, zt + 6.6, roof),
    ...stack(-1, -y + 1.8, zt + 1, zt + 9), ...stack(-1, y - 1.8, zt + 1, zt + 9),
    box(x1, x1 + 2, -2, 2, 7.4, 8, 'slateB'), box(6.6, 7.2, -7.5, -1.8, -1, 2.4, 'leaf'), box(6.6, 7.2, 1.8, 7.5, -1, 2.4, 'leaf'), bush(5.4, -4.6, 1.3, 'flowerR'), bush(5.4, 4.6, 1.3, v & 1 ? 'flowerY' : 'flowerW')];
}

/** Inn: black beams on white over a stone ground floor, lit windows, a hanging sign and a bench. */
export function inn(v) {
  const x0 = -6.5, x1 = 4.5, y = 7.4, zt = 16, beam = 'timber';
  const upper = (X, Y, Z) => {
    const face = X > x1 - 0.6 || X < x0 + 0.6, u = face ? Y : X, up = Z - 8;
    if (up < 0.9 || up > 7.1) return beam;
    for (const c of face ? [-4.6, 0, 4.6] : [-1]) { const q = sash(u, up, c, 2.2, 1.3, 3, beam); if (q) return q; }
    return Math.abs(((u + 40 + 2.3) % 4.6) - 2.3) < 0.45 && Math.abs(up - 4) > 2.4 || Math.abs(up - 4) < 0.35 ? beam : 'white';
  };
  return [base(x0, x1, -y, y), walls({ x0, x1, y0: -y, y1: y, zt: 8, cols: [-4.6, 0, 4.6], ends: [-1], wall: v ? ['brick', 'brickB'] : ['stone', 'stone'], ground: (u, z) => doorAt(u, z, 0, 'wood') || (Math.abs(u) > 2 && z > 2 && z < 6 && Math.abs(Math.abs(u) - 4.6) < 1.7 ? 'lamp' : null) }),
    box(x0 - 0.5, x1 + 0.8, -y, y, 8, zt, (X, Y, Z) => upper(X > x1 ? x1 : X, Y, Z)), gables(x0, x1, -y, y, zt, zt + 7, ['white', 'white']), roofY(x0 - 1.2, x1 + 1.6, -y - 0.6, y + 0.6, zt - 0.8, zt + 7.6, v ? 'terra' : 'thatch'),
    ...stack(-1, -y + 2, zt + 2, zt + 10), ...stack(-1, y - 2, zt + 2, zt + 10),
    box(x1, 7.6, 7, 7.5, 12, 12.6, 'black'), box(5.6, 7.6, 7, 7.5, 8.4, 11.8, (X, Y, Z) => (Math.abs(Z - 10.1) < 1 && Math.abs(X - 6.6) < 0.6 ? 'brass' : 'board')),
    box(5.6, 7, -6.4, -2.6, 1.4, 2, 'wood'), box(5.8, 6.8, -6, -5.6, -1, 1.4, 'wood'), box(5.8, 6.8, -3.4, -3, -1, 1.4, 'wood'), cylZ(6.4, 3.4, 1.1, -1, 2.4, 'wood')];
}

/** Terrace: two narrow houses under one long roof; look 0..3 (its street has it all along). */
export function terrace(v) {
  const wall = [['brick', 'brickB'], ['buff', 'buffB'], ['brickB', 'brick'], ['stone', 'stone']][v], x0 = -6, x1 = 5, zt = v === 1 ? 23 : 16;
  const doors = ['door', 'red', 'board', 'door'], pr = [base(x0, x1, -8, 8)];
  pr.push(walls({ x0, x1, y0: -8, y1: 8, zt, fl: zt > 20 ? 7.7 : 8, cols: [-6, -2.2, 2, 5.8], ends: [-0.5], wall, trim: v === 3 ? 'coping' : 'white', course: v & 1 ? 'coping' : null,
    ground: (u, z) => doorAt(u, z, -6, doors[v]) || doorAt(u, z, 2, doors[(v + 1) % 4]) || sash(u, z, -2.2, 2, 1.7, 4) || sash(u, z, 5.8, 2, 1.7, 4) }));
  pr.push(gables(x0, x1, -8, 8, zt, zt + 5.5, wall), roofY(x0 - 0.8, x1 + 0.8, -8, 8, zt - 0.8, zt + 6, v === 2 ? 'terra' : v ? 'slateB' : 'slate'));
  pr.push(...stack(-0.5, -6, zt + 2, zt + 8.6), ...stack(-0.5, 2, zt + 2, zt + 8.6), box(x1, x1 + 1.6, -7.4, -4.6, -1, 1, 'stone'), box(x1, x1 + 1.6, 0.6, 3.4, -1, 1, 'stone'));
  pr.push(box(6.8, 7.2, -4, -0.2, -1, 2.6, (X, Y, Z) => (Z > 2 || ((Y + 40) % 1.5) < 0.6 ? 'black' : null)), box(6.8, 7.2, 4, 7.8, -1, 2.6, (X, Y, Z) => (Z > 2 || ((Y + 40) % 1.5) < 0.6 ? 'black' : null)));
  return pr;
}

/** A row of shop windows with a door, its name board above. */
const shopfront = (u, z, c, frame, half = 7) => {
  const d = Math.abs(u - c);
  if (d > half) return null;
  if (z > 6.6) return z < 8.4 ? (z > 7 && z < 8 && d < half - 1.4 && hash3(Math.floor(u), 3, 1) > 0.35 ? 'brass' : frame) : null;
  if (d < 1.1) return z < 5.8 ? (z < 2 ? frame : 'glass') : frame;
  return z < 1.8 || Math.abs(((d - 1.1) % 2.9) - 0.2) < 0.3 ? frame : 'glass';
};
/** A striped awning over the front at x. */
const awning = (x, y0, y1, a, z = 7.2) => P([x, y0, z - 1.6, x + 2.8, y1, z + 0.6], (X, Y, Z) => Math.abs(Z - (z - (X - x) * 0.5)) < 0.6, (X, Y) => (((Y + 40) % 2.6) < 1.3 ? a : 'white'));

/** Town shop with a home above. */
export function shop(v) {
  const wall = [['buff', 'buffB'], ['brick', 'brickB'], ['white', 'white'], ['stone', 'stone']][v], frame = ['door', 'board', 'red', 'choc'][v], x0 = -7, x1 = 5, zt = v & 1 ? 24.4 : 17;
  const pr = [base(x0, x1, -8, 8), walls({ x0, x1, y0: -8, y1: 8, zt, fl: 8.4, cols: [-5, 0, 5], ends: [-1], wall, course: 'coping', ground: (u, z) => shopfront(u, z, 0, frame) }), awning(x1, -6.8, 6.8, ['green', 'red', 'board', 'choc'][v])];
  if (v & 1) pr.push(box(x0 - 0.3, x1 + 0.8, -8, 8, zt, zt + 1.4, 'coping'), box(x0 + 1, x1 - 1, -8, 8, zt + 1.4, zt + 2, 'slate'));
  else pr.push(gables(x0, x1, -8, 8, zt, zt + 6, wall), roofY(x0 - 0.8, x1 + 0.8, -8, 8, zt - 0.8, zt + 6.6, v ? 'terra' : 'slate'));
  pr.push(...stack(-3, 5.6, zt + 1, zt + (v & 1 ? 6 : 8)), box(5.8, 7.2, -7, -5.4, -1, 1.4, 'wood'), box(5.9, 7.1, -6.9, -5.5, 1.4, 2, v & 1 ? 'flowerY' : 'flowerR'));
  return pr;
}

/** City block: three or four storeys and a mansard with dormers, shops at the street (looks 0..5). */
export function block(v) {
  const wall = [['stone', 'stone'], ['brick', 'brickB'], ['buff', 'buffB']][v % 3], n = v < 3 ? 4 : 3, fl = 8.2, zt = n * fl, x0 = -7.5, x1 = 6, frame = ['board', 'door', 'choc'][v % 3];
  const roof = v % 3 === 2 ? 'verdi' : 'slate', x = X => Math.min(X - x0, x1 - X);
  const pr = [base(x0, x1, -8, 8), walls({ x0, x1, y0: -8, y1: 8, zt, fl, cols: [-6, -2, 2, 6], ends: [-4, 0, 3.4], wall, trim: v % 3 ? 'coping' : 'white', course: 'coping',
    ground: (u, z) => (v & 1 ? shopfront(u, z, 0, frame) : shopfront(u, z, -4, frame, 3.4) || shopfront(u, z, 4, frame, 3.4)) })];
  pr.push(box(x0 - 0.5, x1 + 1, -8, 8, zt, zt + 1.2, 'coping'));
  pr.push(P([x0, -8, zt + 1.2, x1, 8, zt + 8.4], (X, Y, Z) => x(X) >= (Z - zt - 1.2) * 0.35, (X, Y, Z) => {      // the mansard, windows in its steep side
    const d = Math.min(...[-6, -2, 2, 6].map(c => Math.abs(Y - c)));
    return x(X) < 3.4 && Z > zt + 2.4 && Z < zt + 6 && d < 1.4 ? (d < 0.9 && Z < zt + 5.4 ? 'glass' : 'white') : Z > zt + 7.6 && x(X) > 3 ? 'canopy' : roof;
  }));
  if (v % 3 === 0) for (const c of [-4, 4]) pr.push(box(x1, x1 + 1.5, c - 3.4, c + 3.4, fl, fl + 0.7, 'coping'), box(x1 + 1.1, x1 + 1.5, c - 3.4, c + 3.4, fl + 0.7, fl + 2.6, (X, Y, Z) => (Z > fl + 2.1 || ((Y + 40) % 1.4) < 0.6 ? 'black' : null)));
  else pr.push(awning(x1, -7, 7, ['', 'green', 'red'][v % 3]));
  pr.push(...stack(-4, -5.6, zt + 7, zt + 12), ...stack(-4, 5.6, zt + 7, zt + 12));
  return pr;
}

/** Church, two tiles back from the street: a nave with pointed windows, the tower at the front (look 1: a flat top with a flagpole). */
export function church(v) {
  const hy = 5.6, a = -15, b = 4, zt = 13, wall = v ? 'coping' : 'stone', pointed = (u, z, c, z0, w, h) => {
    const d = Math.abs(u - c), top = z0 + h;
    if (z < z0 - 0.7 || d > w + 0.7 || z > top + (w + 0.7 - d) * 1.5) return null;
    return d <= w && z >= z0 && z <= top + (w - d) * 1.5 ? (Math.abs(u - c) < 0.3 ? 'coping' : 'glass') : 'white';
  };
  const nave = (x, y, z) => (z < 1.4 ? 'rock' : Math.abs(y) > hy - 0.6 ? [-12, -7.4, -2.8, 1.8].map(c => pointed(x, z, c, 4, 1.1, 4)).find(Boolean) || wall : pointed(y, z, 0, 4.5, 2.2, 5) || wall);
  const tx = 9, th = 5, tt = 36, tower = (x, y, z) => {
    const side = Math.abs(y) > th - 0.6, u = side ? x - tx : y;
    if (z < 1.4) return 'rock';
    if (Math.abs(z - 15) < 0.5 || Math.abs(z - 26) < 0.5) return 'coping';
    if (!side && x > tx && Math.abs(y) < 2.2 && z < 8 - Math.abs(y)) return Math.abs(y) < 1.6 && z < 7 - Math.abs(y) ? 'wood' : 'coping';
    if (z > 18 && z < 24) { const d = Math.hypot(u, z - 21); if (d < 2.4) return d > 1.9 || (Math.abs(u) < 0.4 && z > 21) || (Math.abs(z - 21) < 0.4 && u > 0) ? 'black' : 'white'; }
    return pointed(u, z, 0, 28.5, 1.1, 3) || wall;
  };
  const pr = [base(a, tx + th, -hy, hy), box(a, b, -hy, hy, 0, zt, nave), P([a, -hy, zt, b, hy, zt + 8], (X, Y, Z) => Z - zt <= 8 * (1 - Math.abs(Y) / hy), wall),
    P([a - 0.6, -hy - 1, zt - 0.8, b, hy + 1, zt + 8.8], (X, Y, Z) => { const t = zt - 0.8 + 9.4 * (1 - Math.abs(Y) / (hy + 1)); return Z <= t && Z > t - 1.8; }, 'slate'),
    box(tx - th, tx + th, -th, th, 0, tt, tower), box(tx - th - 0.5, tx + th + 0.5, -th - 0.5, th + 0.5, tt, tt + 1, 'coping')];
  for (const x of [-9.7, -5.1, -0.5]) for (const s of [-1, 1]) pr.push(box(x - 0.6, x + 0.6, s > 0 ? hy : -hy - 1.4, s > 0 ? hy + 1.4 : -hy, BASE, 9, wall));     // buttresses
  if (v) for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) pr.push(pyramid(tx + i * 4.4, j * 4.4, 1, tt + 1, tt + 6, 'coping'));
  else pr.push(pyramid(tx, 0, 4.6, tt + 1, tt + 22, 'slateB'));
  if (v) pr.push(cylZ(tx, 0, 0.35, tt + 1, tt + 14, 'white'), box(tx, tx + 5, -0.2, 0.2, tt + 10.4, tt + 13.6, 'red'));
  else pr.push(cylZ(tx, 0, 0.35, tt + 21, tt + 24.5, 'brass'));
  return pr;
}

/** Town hall, two by two tiles: a columned porch on steps, a balustrade, a copper dome with a clock. */
export function townhall() {
  const x0 = -14, x1 = 9, y = 14, zt = 25, fl = 12;
  const wall = (X, Y, Z) => {
    const face = X > x1 - 0.6 || X < x0 + 0.6, u = face ? Y : X + 2.5, up = Z % fl, d = Math.abs(((u + 46) % 4.6) - 2.3);
    if (Z < 2) return 'rock';
    if (Z > 24 || (Z > fl && up < 1)) return 'coping';
    if (X > x1 - 0.6 && Math.abs(Y) < 2 && Z < 9) return Math.abs(Y) < 1.5 && Z < 8.4 ? 'door' : 'coping';
    if (Math.abs(u) < 12.4 && up > 3 && up < 9.4) { if (d < 1.1 && up > 3.6 && up < 8.8) return Math.abs(up - 6.4) < 0.3 ? 'white' : 'glass'; if (d < 1.6) return 'coping'; }
    return Math.floor(up / 2) & 1 && Z < fl ? 'stone' : 'coping';
  };
  const pr = [base(x0, x1 + 5.5, -y, y), box(x0, x1, -y, y, 0, zt, wall), box(x0 - 0.7, x1 + 0.7, -y - 0.7, y + 0.7, zt, zt + 1, 'stone')];
  const rail = (X, Y, Z) => (Z > zt + 3 || ((X + Y + 80) % 2) < 1 ? 'coping' : null);
  pr.push(box(x1 - 0.8, x1, -y, y, zt + 1, zt + 3.6, rail), box(x0, x0 + 0.8, -y, y, zt + 1, zt + 3.6, rail), box(x0, x1, y - 0.8, y, zt + 1, zt + 3.6, rail), box(x0, x1, -y, -y + 0.8, zt + 1, zt + 3.6, rail));
  pr.push(P([x0 + 1, -y + 1, zt + 1, x1 - 1, y - 1, zt + 5], (X, Y, Z) => Math.min(X - x0 - 1, x1 - 1 - X, y - 1 - Math.abs(Y)) * 0.7 >= Z - zt - 1, 'verdi'));
  // the porch
  for (let k = 0; k < 3; k++) pr.push(box(x1, x1 + 6 - k * 1.1, -8.4 + k * 0.4, 8.4 - k * 0.4, k ? k * 0.8 - 0.1 : -1, (k + 1) * 0.8, 'coping'));
  for (const c of [-6.4, -3.4, 3.4, 6.4]) pr.push(cylZ(x1 + 2.6, c, 0.95, 2.4, 17, 'white'));
  pr.push(box(x1, x1 + 4, -7.8, 7.8, 17, 18.6, 'coping'), P([x1, -7.8, 18.6, x1 + 4, 7.8, 22.6], (X, Y, Z) => Z - 18.6 <= 4 * (1 - Math.abs(Y) / 7.8), (X, Y, Z) => (Z - 18.6 > 4 * (1 - Math.abs(Y) / 7.8) - 0.9 ? 'coping' : 'stone')));
  // the clock tower
  const cx = -2.5, h = 4.6, top = zt + 18;
  pr.push(box(cx - h, cx + h, -h, h, zt, top, (X, Y, Z) => {
    const u = Math.abs(Y) > h - 0.6 ? X - cx : Y, d = Math.hypot(u, Z - zt - 12);
    if (d < 2.9) return d > 2.3 || (Math.abs(u) < 0.4 && Z > zt + 12) || (Math.abs(Z - zt - 12) < 0.4 && u > 0 && u < 1.6) ? 'black' : 'white';
    return Z > top - 1 || Math.abs(Z - zt - 7) < 0.4 || Math.abs(u) > h - 1 ? 'coping' : 'stone';
  }), sph(cx, 0, top, 4.4, 'verdi'), cylZ(cx, 0, 1.3, top + 4, top + 7, 'coping'), sph(cx, 0, top + 7, 1.3, 'verdi'), cylZ(cx, 0, 0.35, top + 8, top + 12, 'brass'));
  return pr;
}
