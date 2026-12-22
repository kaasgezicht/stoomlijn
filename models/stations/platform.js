// Station parts (D1), one tile long along x, the platform on the +y side of the track (the game
// turns them to the other side or axis). Origin: tile centre at rail height. 16 units per tile.
import { P, box, cylZ } from '../../render/voxel.js';
import { brick } from '../kit.js';

/** A platform segment: brick face, stone coping, a lamp post at one end. */
export function platform() {
  return [
    box(-8, 8, 4.4, 8, -1, 2.8, (X, Y, Z) => (Y < 4.9 ? brick(X, Z + 4, 'brick', 'brickB') : 'stone')),
    box(-8, 8, 4.2, 5.2, 2.8, 3.4, 'coping'),
    cylZ(-5, 7, 0.4, 3.4, 12, 'black'), box(-5.9, -4.1, 6.1, 7.9, 12, 13.6, 'lamp'), box(-6.1, -3.9, 5.9, 8.1, 13.6, 14.2, 'black'),
  ];
}

/** A canopy over a platform segment: two columns and a ridged roof (narrow, it never hides trains). */
export function canopy() {
  return [
    ...platform().slice(0, 2),
    cylZ(-4, 7, 0.5, 3.4, 13, 'col'), cylZ(4, 7, 0.5, 3.4, 13, 'col'),
    P([-8, 4.6, 13, 8, 9, 15.4], (X, Y, Z) => Z - 13 <= 2.4 * (1 - Math.abs(Y - 6.8) / 2.2), (X, Y, Z) => (Math.round(X) % 3 ? 'canopy' : 'canopyB')),
    box(-8, 8, 4.4, 4.8, 12.4, 13, 'white'),                                                      // valance
  ];
}

/** The station house on the tile beside the platform: brick, slate roof, chimney, door to the platform. */
export function stationHouse() {
  const wall = (X, Y, Z) => {
    if (Y < -4.3 && Math.abs(X) < 1.3 && Z < 7.5) return 'door';
    if (Math.abs(Y) > 4.3 && Z > 4 && Z < 7.5 && [(-4.5), 4.5].some(c => Math.abs(X - c) < 1.2)) return 'glass';
    return brick(X + Y, Z, 'buff', 'buffB');
  };
  return [
    box(-6.5, 6.5, -4.8, 4.8, 0, 9, wall),
    box(-7, 7, -5.3, 5.3, 9, 9.6, 'stone'),
    P([-7.2, -5.6, 9.6, 7.2, 5.6, 15], (X, Y, Z) => Z - 9.6 <= 5.4 * (1 - Math.abs(Y) / 5.6), 'slate'),
    box(3, 5, -1, 1, 12, 17, (X, Y, Z) => brick(X, Z, 'brick', 'brickB')), box(2.6, 5.4, -1.4, 1.4, 17, 17.6, 'stone'),
    box(-2.5, 2.5, -6.2, -4.8, 6.5, 8.5, 'board'),
  ].map(p => ({ ...p, b: [p.b[0], p.b[1] - 0, p.b[2], p.b[3], p.b[4], p.b[5]] }));
}

/** The engine shed over a depot tile: open at +x, brick sides, a smoke vent on the roof. */
export function depotShed() {
  const side = (X, Y, Z) => (Z > 5 && Z < 9 && Math.abs(((X + 16) % 5) - 2.5) < 1 ? 'glass' : brick(X, Z, 'brick', 'brickB'));
  return [
    box(-8, 8, -7.5, -5.5, 0, 12, side), box(-8, 8, 5.5, 7.5, 0, 12, side),
    box(-8, -6.5, -5.5, 5.5, 0, 12, (X, Y, Z) => brick(Y, Z, 'brick', 'brickB')),
    P([-8.4, -8, 12, 8.4, 8, 18], (X, Y, Z) => Z - 12 <= 6 * (1 - Math.abs(Y) / 8), 'slate'),
    box(6.8, 8, -5.5, 5.5, 10.5, 12, 'wood'),                                                     // door lintel
    box(-3, 3, -1.2, 1.2, 17, 20, 'black'), box(-3.6, 3.6, -1.8, 1.8, 20, 20.6, 'black'),         // smoke vent
  ];
}

/** The depot upgraded to an engine shed (PLAN §48): higher, with tall arched windows, a glazed lantern along the roof, a chimney and a water tank. */
export function engineShed() {
  const wall = (X, Y, Z) => (Z > 4 && Z < 12.5 - Math.abs(((X + 16) % 5) - 2.5) * 0.8 && Math.abs(((X + 16) % 5) - 2.5) < 1.4 ? (Math.abs(((X + 16) % 5) - 2.5) < 0.3 ? 'cream' : 'glass') : Z < 2 ? 'stone' : brick(X, Z, 'brick', 'brickB'));
  return [
    box(-8, 8, -7.8, -5.5, 0, 15, wall), box(-8, 8, 5.5, 7.8, 0, 15, wall),
    box(-8, -6.5, -5.5, 5.5, 0, 15, (X, Y, Z) => brick(Y, Z, 'brick', 'brickB')),
    box(-8.2, 8.2, -8, 8, 14.4, 15.4, 'stone'),
    P([-8.4, -8, 15.4, 8.4, 8, 21], (X, Y, Z) => Z - 15.4 <= 5.6 * (1 - Math.abs(Y) / 8), 'slate'),
    box(-6.5, 6.5, -2.2, 2.2, 19, 22.4, (X, Y, Z) => (Z > 20 && Z < 22 && Math.abs(((X + 16) % 2) - 1) < 0.75 ? 'glass' : 'cream')),
    P([-7, -3, 22.4, 7, 3, 24.4], (X, Y, Z) => Z - 22.4 <= 2 * (1 - Math.abs(Y) / 3), 'slate'),
    box(6.8, 8, -5.5, 5.5, 12.6, 14.4, 'timber'), box(7.4, 8.2, -5.8, -5.2, 0, 13, 'cream'), box(7.4, 8.2, 5.2, 5.8, 0, 13, 'cream'),
    box(-7.6, -5.4, 4.4, 6.6, 15, 27, (X, Y, Z) => brick(X + Y, Z, 'brick', 'brickB')), box(-7.9, -5.1, 4.1, 6.9, 26, 27, 'stone'), box(-7, -6, 5, 6, 27, 28.4, 'black'),
  ];
}
