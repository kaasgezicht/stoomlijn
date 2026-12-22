// The industries' first buildings (B3): static, drawn into the terrain chunks. Their moving
// parts are drawn per frame: the wood yards' gantry and log piles (render/gantry.js), the mines'
// wheels, cage and tubs and the factory's conveyors, stockpiles, skip and fire (render/bulk.js), at
// the places in models/bulk/layout.js; the row next to the track stays clear for the machinery.
// Frame: centred on the footprint, len along x, depth along y; the track row is the last
// 16 units of +y (nearest the camera) and stays clear; machinery stands behind it.
import { P, box, cylX, cylZ, cone, sph, prismX } from '../../render/voxel.js';
import { brick } from '../kit.js';
import { bar } from '../wood/gantry.js';
import { MILL, TRUNK_R, TRUNK_LEN } from '../wood/mill.js';
import { PIT } from '../wood/pit.js';
import { MINE, WORKS, BUNKER_Z, TUB_Z, WHEEL_Z } from '../bulk/layout.js';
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
/** A tall round brick chimney from z0 to z1. */
const stack = (x, y, r, z0, z1) => [cylZ(x, y, r + 1, z0, z0 + 6, 'brickB'), cone(x, y, z0 + 6, z1, r, r * 0.75, (X, Y, Z) => bk(Math.atan2(Y - y, X - x) * r, Z)),
  cylZ(x, y, r * 0.9, z1, z1 + 1.5, 'black')];
export function sawmill() {
  // the back row: the mill shed, open at its +x end where the saw stands, the carriage's rails out to a stack of trunks (moving
  // parts: models/wood/mill.js). The yard rows in front stay clear for the gantry's log piles (render/gantry.js)
  const hx = 4 * T, back = -2 * T, M = MILL, logs = (y, z, dx = 0) => cylX(y, z, TRUNK_R, M.stack.x - TRUNK_LEN / 2 + dx, M.stack.x + TRUNK_LEN / 2 + dx, (X) => (Math.abs(X - M.stack.x - dx) > TRUNK_LEN / 2 - 0.6 ? 'wood' : 'trunk'));
  return [
    ...shed(-hx + 3, M.mouth, back + 2, back + 15, 12, (x, y, z) => (x > M.mouth - 1 && z < 10 && y > back + 4 && y < back + 13.6 ? 'black' : Math.floor((x + 99) / 1.5) % 2 ? 'timber' : 'wood'), 'roof', 6),
    box(-hx + 22, -hx + 34, back + 14.6, back + 15.4, 0, 9, 'black'), box(-hx + 50, -hx + 60, back + 14.6, back + 15.4, 0, 8, 'black'),   // doors to the yard
    cylZ(M.pipe[0], M.pipe[1], 1.6, 18, 30, 'iron'), cylZ(M.pipe[0], M.pipe[1], 2.2, 29, 30.5, 'black'),   // steam pipe
    P([M.mouth, back + 1.5, 13, M.mouth + 13, back + 15.4, 20.6], (X, Y, Z) => { const t = 12 + 7.4 * (1 - Math.abs(Y - back - 8.5) / 7.2); return Z <= t && Z > t - 1.6; }, 'roof'),   // the roof runs on over the saw
    ...[back + 2.6, back + 14.4].map(y => box(M.mouth + 11.4, M.mouth + 12.4, y - 0.5, y + 0.5, 0, 13.4, 'timber')),
    box(M.saw.x - 7, M.saw.x + 7, M.saw.y - 1.2, M.saw.y + 1.3, 0, 3.6, 'timber'),                     // the saw bench
    ...[-1.9, 1.9].map(d => box(M.mouth - 2, hx - 6, M.y + d - 0.4, M.y + d + 0.4, 0, 0.9, 'iron')),   // the carriage's rails
    logs(-30, TRUNK_R), logs(-26.2, TRUNK_R, 0.6), logs(-28.1, TRUNK_R + 3.4, -0.4),
    heap(M.mouth + 17, back + 5, 4.6, 5, 'sawdust'),
  ];
}
export function workshop() {
  // the back row: the brick workshop with its chimney, the saw pit under its trestles, sawn timber at the end (moving parts:
  // models/wood/pit.js); the yard row in front is the gantry's
  const hx = 3 * T, back = -1.5 * T, { x: px, y: py, top, half, chimney: [cx, cy, cz] } = PIT;
  return [
    ...shed(-hx + 2, px - half - 5, back + 2, back + 14.5, 10, (x, y, z) => (y > back + 14 && Math.abs(x + hx - 24) < 4 && z < 8 ? 'door' : bk(x + y, z)), 'slate', 6),
    ...stack(cx, cy, 2.2, 10, cz - 1.5),
    box(px - half - 1, px + half + 1, py - 4, py + 4, -0.5, 0.15, 'black'),                                // the pit
    ...[-1, 1].flatMap(s => [box(px - half - 2, px + half + 2, py + s * 4.6 - 0.6, py + s * 4.6 + 0.6, 0, 0.9, 'timber'), box(px + s * (half - 1.5) - 0.6, px + s * (half - 1.5) + 0.6, py - 5, py + 5, top - 1.2, top, 'timber'),
      ...[-1, 1].map(q => bar([px + s * (half - 1.5), py + q * 3, top - 1], [px + s * (half - 1.5), py + q * 5, 0], 0.6, 'timber'))]),   // its kerb and the trestles
    box(hx - 17, hx - 2, back + 2, back + 5, 0, 5, 'wood'), box(hx - 16, hx - 3, back + 5.4, back + 7.6, 0, 3, 'wood'), box(hx - 17, hx - 3, PIT.stack.y - 3.6, PIT.stack.y + 3.6, -0.5, 0.1, 'timber'),
  ];
}

/** A timber trestle along x with a tub track: from (x0, z0) to (x1, z1), at y. */
function tubway(x0, z0, x1, z1, y) {
  const zAt = x => z0 + (z1 - z0) * (x - x0) / (x1 - x0), out = [];
  const deck = (a, b, h0, h1, m) => P([x0, y + a, Math.min(z0, z1) + h0, x1, y + b, Math.max(z0, z1) + h1], (X, Y, Z) => { const d = Z - zAt(X); return d >= h0 && d <= h1; }, m);
  out.push(deck(-2.6, 2.6, -1.4, 0, 'timber'), deck(-1.9, -1.4, 0, 0.6, 'iron'), deck(1.4, 1.9, 0, 0.6, 'iron'));
  for (let x = x0 + 5; x < x1 - 1; x += 9) {
    for (const s of [-1, 1]) out.push(bar([x, y + s * 2, zAt(x) - 1], [x, y + s * 3.4, 0], 0.6, 'timber'));
    if (zAt(x) > 14) out.push(bar([x, y - 2.8, zAt(x) * 0.5], [x, y + 2.8, zAt(x) * 0.5], 0.45, 'timber'));
  }
  return out;
}
/** The loading bunker on legs: x0..x1, y0..y1, body from BUNKER_Z to the tubs' height, open at the top. */
function bunker(x0, x1, y0, y1, wall, fill) {
  const out = [box(x0, x1, y0, y1, BUNKER_Z, TUB_Z - 1, (x, y, z) => (Math.min(x - x0, x1 - x, y - y0, y1 - y) < 1.2 || z < BUNKER_Z + 2 ? wall(x, y, z) : z < TUB_Z - 5 ? fill : null))];
  for (const x of [x0 + 1, (x0 + x1) / 2, x1 - 1]) for (const y of [y0 + 1, y1 - 1]) out.push(box(x - 0.9, x + 0.9, y - 0.9, y + 0.9, 0, BUNKER_Z, 'timber'));
  for (const y of [y0 + 1, y1 - 1]) out.push(bar([x0 + 1, y, 1], [(x0 + x1) / 2, y, BUNKER_Z], 0.45, 'timber'), bar([x1 - 1, y, 1], [(x0 + x1) / 2, y, BUNKER_Z], 0.45, 'timber'));
  return out;
}

export function coalmine() {
  const hx = 4 * T, back = -2 * T, { x: fx, y: fy } = MINE.coalmine.shaft, H = WHEEL_Z;   // the headframe over the shaft
  const pr = [
    ...shed(-hx + 2, -hx + 26, back + 2, back + 22, 13, (x, y, z) => (y > back + 21 && Math.abs(((x + 200) % 8) - 4) < 1.4 && z > 4 && z < 10 ? 'glass' : bk(x + y, z)), 'slate'),   // winding house
    ...stack(-hx + 7, back + 27, 2.6, 0, 62),
    ...shed(-hx + 11, -hx + 27, back + 22.5, back + 31, 7, (x, y, z) => (y > back + 30 && Math.abs(x + hx - 19) < 2.4 && z < 6 ? 'black' : bk(x + y, z)), 'roof', 4),   // boiler house, its fire door to the yard
    ...shed(-2, 22, back + 1, back + 10, 9, (x, y, z) => (y > back + 9 && z > 3 && z < 7 && Math.abs(((x + 200) % 6) - 3) < 1.3 ? 'glass' : bk(x + y, z)), 'slate', 5),   // lamp room, behind the tubs
    box(fx - 8, fx + 8, fy - 8, fy + 8, -2, 3, (x, y, z) => (z > 1 && Math.max(Math.abs(x - fx), Math.abs(y - fy)) < 4.5 ? 'black' : 'stone')),   // shaft collar
  ];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) pr.push(bar([fx + sx * 7, fy + sy * 7, 0], [fx + sx * 3.2, fy + sy * 3.6, H - 1], 0.8, 'timber'));   // four legs leaning in
  for (const z of [14, 28, 42]) { const r = 7 - 3.6 * z / H; pr.push(box(fx - r, fx + r, fy - r, fy + r, z, z + 0.9, (X, Y) => (Math.max(Math.abs(X - fx), Math.abs(Y - fy)) > r - 1 ? 'timber' : null))); }
  pr.push(bar([fx - 24, fy - 2.6, 0], [fx - 3, fy - 2.6, H - 2], 1, 'timber'), bar([fx - 24, fy + 2.6, 0], [fx - 3, fy + 2.6, H - 2], 1, 'timber'));       // back stays to the winding house
  pr.push(box(fx - 4.4, fx + 4.4, fy - 5, fy + 5, H - 1.4, H - 0.4, (X, Y) => (Math.abs(Y - fy) > 1.4 && Math.abs(Y - fy) < 3.8 && Math.abs(X - fx) < 3 ? null : 'timber')));   // wheel platform
  const b = MINE.coalmine.bunker;
  pr.push(...tubway(fx + 5, TUB_Z, b.x0 + 3, TUB_Z, fy), ...bunker(b.x0, b.x1, b.y0, b.y1, x => ((Math.floor(x + 99) % 5) < 1 ? 'timber' : 'wood'), 'coal'));
  pr.push(heap(hx - 6, back + 7, 7, 9, 'spoil'), heap(4, back + 25, 5, 3, 'spoil'));
  return pr;
}

export function ironmine() {
  const hx = 3.5 * T, back = -2 * T, { x: ax, y: ay } = MINE.ironmine.shaft;      // the adit in the hillside behind
  const portal = (x, y, z) => {
    const u = y - ay, d = u * u + (z - 8) ** 2;
    if (Math.abs(u) < 4.2 && (z < 8 || d < 17.6)) return x < ax - 1 ? 'black' : null;
    return (Math.floor(z / 2.5) + Math.floor((y + 99) / 4)) % 2 ? 'stone' : 'rock';
  };
  const pr = [box(-hx + 1, ax + 3, ay - 9, ay + 9, -2, 15, portal), box(-hx, ax + 4, ay - 10, ay + 10, 15, 16.5, 'stone'),
    P([-hx, ay - 11, 16, ax + 2, ay + 11, 23], (X, Y, Z) => (Z - 16) / 7 < 1 - ((X + hx) / (ax + hx + 2)) ** 2 * 0.7 - ((Y - ay) / 11) ** 2 * 0.6 + 0.12 * Math.sin(X * 1.1 + Y), 'rock')];
  // the cutting: a bank of bare rock along the back, high over the adit and running down past the crusher house, so the
  // adit goes into the hill that rises behind the site
  const top = x => 25 - 17 * Math.max(0, Math.min(1, (x + 30) / 56)) ** 0.8 + 1.1 * Math.sin(x * 0.45) + 0.7 * Math.sin(x * 1.3);
  const face = (x, z) => back + (x < ax + 5 ? 13 : 9) + 1.2 * Math.sin(x * 0.55) - 1.9 * Math.floor((z + 1.6 * Math.sin(x * 0.31) + Math.sin(x * 0.9)) / 4.5);   // in ledges
  pr.push(P([-hx, back, -2, hx - 28, back + 14, 28], (X, Y, Z) => Z <= top(X) - (Y - back) * 0.12 && Y <= Math.max(back + 2, face(X, Z)), (X, Y, Z) => (Math.sin(X * 0.23 + Z * 0.5) + Math.sin(X * 0.7 - Z * 0.3) > 0.9 ? 'stone' : 'rock')));
  const b = MINE.ironmine.bunker;
  for (const x of [b.x0 + 5, (b.x0 + b.x1) / 2, b.x1 - 5]) pr.push(bar([x, b.y1 - 0.5, BUNKER_Z + 3], [x, b.y1 + 4, BUNKER_Z - 2], 1.5, 'iron'));   // pocket chutes
  pr.push(...tubway(ax + 3, 2, b.x0 + 3, TUB_Z, ay), ...bunker(b.x0, b.x1, b.y0, b.y1, x => ((Math.floor(x + 99) % 6) < 1 ? 'timber' : 'rust'), 'ore'));
  pr.push(...shed(-7, 17, back + 8, back + 15, 9, (x, y, z) => (y > back + 14 && z > 3 && z < 7 && Math.abs(((x + 200) % 7) - 3.5) < 1.4 ? 'glass' : 'rust'), 'roof', 4), heap(-hx + 9, back + 25, 7, 6, 'ore'));                          // crusher house
  pr.push(box(b.x1 - 6, b.x1 - 1, b.y0 - 5, b.y0 + 1, 0, TUB_Z + 7, (x, y, z) => (z > TUB_Z + 1 && z < TUB_Z + 5 ? 'glass' : 'timber')), box(b.x1 - 7, b.x1, b.y0 - 6, b.y0 + 2, TUB_Z + 7, TUB_Z + 8, 'roof'));   // the haulage hut
  return pr;
}

export function factory() {
  const hx = 5 * T, back = -2 * T, { x: bx, y: by } = WORKS.furnace, k = WORKS.skip;       // the blast furnace
  const pr = [
    cone(bx, by, 0, 14, 9, 9, (X, Y, Z) => (Z > 3 && Z < 7 && Y > by + 5 && Math.abs(X - bx) < 2.4 ? 'black' : bk(Math.atan2(Y - by, X - bx) * 9, Z))),
    cone(bx, by, 14, 38, 9, 6, (X, Y, Z) => (Math.floor(Z) % 6 === 0 ? 'iron' : 'brick')), cylZ(bx, by, 7.4, 38, 39.5, 'iron'),
    P([bx - 5, by - 5, 39.5, bx + 5, by + 5, WORKS.throat], (X, Y) => { const d = Math.hypot(X - bx, Y - by); return d < 5 && d > 3.6; }, 'iron'),
    bar([k.x0, by - 1.7, k.z0], [k.x1, by - 1.7, k.z1], 0.6, 'iron'), bar([k.x0, by + 1.7, k.z0], [k.x1, by + 1.7, k.z1], 0.6, 'iron'),                 // skip hoist incline
    bar([k.x0 - 9, by, 0], [k.x0 - 9, by, 14], 0.8, 'iron'), bar([k.x0 - 18, by, 0], [k.x0 - 18, by, 29], 0.8, 'iron'),
  ];
  for (let n = 0; n < 3; n++) pr.push(cylZ(-hx + 9 + n * 12, back + 9, 5, 0, 34, (X, Y, Z) => (Math.floor(Z) % 8 === 0 ? 'black' : 'iron')), sph(-hx + 9 + n * 12, back + 9, 34, 5, 'iron'));   // hot-blast stoves
  pr.push(...shed(bx - 30, bx - 6, back + 20, back + 31, 9, (x, y, z) => (y > back + 30 && Math.abs(((x + 200) % 8) - 4) < 2.4 && z < 7 ? 'black' : bk(x, z)), 'roof', 5));        // casting shed
  pr.push(...stack(hx - 22, back + 6, 3, 0, 62), ...stack(hx - 9, back + 6, 2.4, 0, 52));
  pr.push(...shed(hx - 34, hx - 3, back + 13, back + 29, 10, (x, y, z) => (y > back + 28 && Math.abs(((x + 200) % 7) - 3.5) < 1.3 && z > 3 && z < 8 ? 'glass' : bk(x + y, z)), 'slateB', 6));   // rolling mill
  return pr;
}
