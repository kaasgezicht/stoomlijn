// The land's rocks, in the coarse style until V12 (render/trees.js).
import { P } from '../../render/voxel.js';

/** The demo's rock (two lumps); big makes a boulder. */
export const rock = (s, big = 1) => [
  P([-3 * big, -2.4 * big, -0.5, 3 * big, 2.4 * big, 2.4 * big], (X, Y, Z) => (X / (3 * big)) ** 2 + (Y / (2.4 * big)) ** 2 + ((Z + 0.4) / (2.6 * big)) ** 2 <= 1 + 0.15 * Math.sin(X * 2 + s), 'rock'),
  P([1.5 * big, 0, -0.5, 4.4 * big, 2.4 * big, 1.6 * big], (X, Y, Z) => ((X - 3 * big) / (1.4 * big)) ** 2 + ((Y - 1.2 * big) / (1.2 * big)) ** 2 + ((Z + 0.2) / (1.6 * big)) ** 2 <= 1, 'rock'),
];
