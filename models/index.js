// Every model that goes into the atlas. angles: 32 for rolling stock (any heading),
// 4 for buildings (quarter turns). Add a model here and run node tools/bake-atlas.js.
import { tankLoco } from './locos/tank.js';
import { coach } from './wagons/coach.js';
import { demoStation } from './stations/demo.js';

export const MODELS = {
  'loco.tank': { recipe: tankLoco, angles: 32 },
  'wagon.coach': { recipe: coach, angles: 32 },
  'station.ashby': { angles: 4, recipe: () => demoStation({ len: 48, br: 'brick', br2: 'brickB', band: 'stone', clock: true, name: 'ASHBY', colM: 'col', flower: 'flowerR' }) },
  'station.merevale': { angles: 4, recipe: () => demoStation({ len: 40, br: 'buff', br2: 'buffB', band: 'brick', clock: false, name: 'MERE VALE', colM: 'colR', flower: 'flowerY' }) },
};

/** Heading of angle index k for a model with n angles (radians, about z). */
export const angleOf = (k, n) => k * 2 * Math.PI / n;
