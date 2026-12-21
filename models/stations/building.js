// Modular station parts (D1, PLAN §2.3, §2.5): the building is put together per tile from two
// ends, repeating bays and an entrance, so any length looks right; a halt has a timber shelter;
// a nameboard on the platform; an island platform tile between two tracks. Each part is one tile
// long along x, at the tile centre; the platform (and the track) is on the -y side. Ground at z=0
// for buildings, rail height for platform parts. 16 units per tile.
import { P, box, cylZ } from '../../render/voxel.js';
import { brick } from '../kit.js';
import { platform } from './platform.js';

const D = 5;                  // half depth of the building (y)
const WALL = 10;              // eaves height
const RIDGE = 5.8;            // roof rise

/** Wall material: buff brick, stone plinth and cornice, sash windows at the x centres in `wins` (both long faces). */
function wall(wins) {
  return (X, Y, Z) => {
    if (Z < 1) return 'stone';
    if (Z > WALL - 0.7) return 'stone';
    if (Math.abs(Y) > D - 0.6) for (const c of wins) {
      const d = Math.abs(X - c);
      if (d < 1.2 && Z > 3.4 && Z < 7.4) return 'glass';
      if (d < 1.7 && ((Z > 2.8 && Z <= 3.4) || (Z >= 7.4 && Z < 8.1))) return 'stone';
    }
    return brick(X + Y, Z, 'buff', 'buffB');
  };
}
const roofMat = (X, Y, Z) => (Z > WALL + 0.6 + RIDGE - 0.8 ? 'ridge' : 'slate');
/** A gabled roof along x from x0 to x1 (eaves over the walls). */
const roof = (x0, x1) => P([x0, -D - 0.7, WALL + 0.6, x1, D + 0.7, WALL + 0.6 + RIDGE], (X, Y, Z) => Z - WALL - 0.6 <= RIDGE * (1 - Math.abs(Y) / (D + 0.7)), roofMat);

/** A middle bay: two windows each side, the roof running through. */
export function bayPart() {
  return [box(-8, 8, -D, D, 0, WALL, wall([-4, 4])), box(-8, 8, -D - 0.4, D + 0.4, WALL - 0.6, WALL + 0.6, 'stone'), roof(-8, 8)];
}

/** An end: the wall closes at the far x side with a gable, a window in it, and a chimney. dir -1: closed at -x. */
export function endPart(dir = -1) {
  const e = 6.4, [x0, x1] = dir < 0 ? [-e, 8] : [-8, e], m = X => X * -dir;        // m: distance towards the open side
  const gableWall = (X, Y, Z) => {
    if (Math.abs(X - dir * e) < 0.6 && Math.abs(Y) < 1.2 && Z > 3.4 && Z < 7.4) return 'glass';
    return wall([-dir * 0.8])(X, Y, Z);
  };
  const gable = P([x0, -D, WALL, x1, D, WALL + RIDGE], (X, Y, Z) => Z - WALL <= RIDGE * (1 - Math.abs(Y) / D) && m(X) < -e + 1.2, (X, Y, Z) => brick(Y, Z, 'buff', 'buffB'));
  const [r0, r1] = dir < 0 ? [-e - 0.6, 8] : [-8, e + 0.6];
  return [
    box(x0, x1, -D, D, 0, WALL, gableWall), box(x0 - (dir < 0 ? 0.4 : 0), x1 + (dir > 0 ? 0.4 : 0), -D - 0.4, D + 0.4, WALL - 0.6, WALL + 0.6, 'stone'),
    gable, roof(r0, r1),
    box(dir * (e - 2.2) - 1.1, dir * (e - 2.2) + 1.1, -1.1, 1.1, WALL + 3, WALL + RIDGE + 3.2, (X, Y, Z) => brick(X, Z, 'brick', 'brickB')),
    box(dir * (e - 2.2) - 1.5, dir * (e - 2.2) + 1.5, -1.5, 1.5, WALL + RIDGE + 3.2, WALL + RIDGE + 3.8, 'stone'),
  ];
}

/** The entrance: double door to the platform under a cross gable with the nameboard. */
export function doorPart() {
  const w = wall([]), front = (X, Y, Z) => {
    if (Y < -D + 0.6 && Math.abs(X) < 1.7 && Z < 6.6) return 'door';
    if (Y < -D + 0.6 && Math.abs(X) < 2.3 && Z < 7.2) return 'stone';
    if (Math.abs(Y) > D - 0.6 && Math.abs(X) > 4 && Math.abs(X) < 6 && Z > 3.4 && Z < 7.4) return 'glass';
    return w(X, Y, Z);
  };
  const gh = 7, gz = WALL + 0.6;                                                     // the cross gable faces the platform
  return [
    box(-8, 8, -D, D, 0, WALL, front), box(-8, 8, -D - 0.4, D + 0.4, WALL - 0.6, WALL + 0.6, 'stone'), roof(-8, 8),
    P([-gh, -D - 1.2, WALL, gh, 0, gz + gh], (X, Y, Z) => Z - WALL <= gh * (1 - Math.abs(X) / gh) && Y < -D + 0.4, (X, Y, Z) => brick(X, Z, 'buff', 'buffB')),
    P([-gh - 0.7, -D - 1.6, gz, gh + 0.7, 0, gz + gh + 0.4], (X, Y, Z) => Z - gz <= (gh + 0.4) * (1 - Math.abs(X) / (gh + 0.7)) && Z - gz >= (gh + 0.4) * (1 - Math.abs(X) / (gh + 0.7)) - 1.6, roofMat),
    box(-3.2, 3.2, -D - 1.0, -D - 0.6, 7.6, 9.2, (X, Y, Z) => (Math.abs(X) > 2.9 || Z < 7.9 || Z > 8.9 ? 'black' : 'white')),
  ];
}

/** A halt's timber shelter: back and side walls, open to the platform, a lean-to roof, a bench. */
export function shelter() {
  const plank = (X, Y, Z) => (Math.round(Z * 2) % 3 === 0 ? 'choc' : 'wood');
  return [
    box(-5, 5, 2.6, 3.6, 0, 7, plank), box(-5, -4, -2.6, 3.6, 0, 6.4, plank), box(4, 5, -2.6, 3.6, 0, 6.4, plank),
    P([-5.6, -3.6, 6, 5.6, 4.2, 8.4], (X, Y, Z) => Math.abs(Z - (6.4 + (Y + 3.6) * 0.27)) < 0.6, 'roof'),
    box(-3.6, 3.6, 1.2, 2.6, 2, 2.6, 'wood'), box(-3.4, -2.8, 1.4, 2.4, 0, 2, 'black'), box(2.8, 3.4, 1.4, 2.4, 0, 2, 'black'),
  ];
}

/** A platform segment with the nameboard (white with a black frame) on two posts at its back. */
export function platformBoard() {
  return [
    ...platform().slice(0, 2),
    cylZ(-3.4, 7.1, 0.35, 3.4, 9.6, 'black'), cylZ(3.4, 7.1, 0.35, 3.4, 9.6, 'black'),
    box(-4.4, 4.4, 6.8, 7.3, 7.4, 9.8, (X, Y, Z) => (Math.abs(X) > 4 || Z < 7.8 || Z > 9.4 ? 'black' : 'white')),
  ];
}

/** An island platform tile between two tracks: flagstones, a lamp and a bench in the middle. */
export function island() {
  return [
    box(-8, 8, -8, 8, -1, 3.4, (X, Y, Z) => (Z > 2.9 ? (((Math.floor((X + 100) / 4) + Math.floor((Y + 100) / 3)) & 1) ? 'flag1' : 'flag2') : 'stone')),
    cylZ(-4, 0, 0.4, 3.4, 12, 'black'), box(-4.9, -3.1, -0.9, 0.9, 12, 13.6, 'lamp'), box(-5.1, -2.9, -1.1, 1.1, 13.6, 14.2, 'black'),
    box(1, 6, -0.7, 0.7, 4.8, 5.4, 'wood'), box(1.4, 1.9, -0.5, 0.5, 3.4, 4.8, 'black'), box(5.1, 5.6, -0.5, 0.5, 3.4, 4.8, 'black'),
  ];
}
