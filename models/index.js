// Every model that goes into the atlas, one pixel a unit. angles: 32 for rolling stock (any heading), 4 for buildings (quarter
// turns); phases: animation frames, phase 0..1. Rolling stock, loads and farm machines have no recipe of their own here: they are
// made smaller from models/detailed.js (`small`, PLAN §87), `dist` how far they roll in all their phases together.
// Add a model here and run node tools/bake-atlas.js. loco.tank and coach.demo are the demo's engine and coach (atlas scene only).
import { tankLoco } from './locos/tank.js';
import { demoStation } from './stations/demo.js';
import { MACHINES } from './machines.js';
import { STOCK } from '../sim/data.js';
import { CRANE } from './locos/cranetank.js';
import { signal } from './signals.js';
import { demoCoach } from './wagons/democoach.js';

const TAU = 2 * Math.PI, small = (phases = 1, dist = 0) => ({ small: true, angles: 32, phases, dist });
const all = (names, make) => Object.fromEntries(names.map(n => [n, make(n)]));
/** An engine: one turn of its driving wheels in eight. Tenders and wagons: half a turn of theirs in four (after that they look the same). */
const rolls = small(4, Math.PI * 2.2), engines = Object.values(STOCK.locos).flatMap(l => l.parts.map(p => [p.model, p.model.startsWith('loco') ? small(8, TAU * l.wheel) : rolls]));

export const MODELS = {
  'loco.tank': { recipe: tankLoco, angles: 32 },
  'coach.demo': { recipe: demoCoach, angles: 8 },
  ...Object.fromEntries(['block', 'path', 'oneway'].map(k => [`signal.${k}`, { recipe: ph => signal(k, ph * 4 / 3), angles: 8, phases: 4 }])),      // the arm goes up
  ...Object.fromEntries(['block', 'path'].map(k => [`signal.${k}2`, { recipe: ph => { const n = Math.round(ph * 16); return signal(k, (n >> 2) / 3, (n & 3) / 3); }, angles: 8, phases: 16 }])),      // for both directions: four steps of each arm
  ...Object.fromEntries(engines), 'loco.crane': small(8, TAU * CRANE.R),      // the repair engine, not in data/stock.json before step S3
  ...all(['coach', 'timber', 'hopper', 'works'].map(k => `wagon.${k}`), () => rolls),
  // what comes in four pictures of its own (name#0 to #3): loads by how full, the men at the trolley, hay waggons
  ...all(['load.coal', 'load.iron', 'crew.trolley', 'farm.cart', 'farm.straw'], () => small(4)),
  ...all(['load.bundle', 'farm.plough', 'farm.drill', 'farm.mower'], () => small()),
  'farm.engine': small(4, TAU * 4 / 12), 'farm.combine': small(4, TAU * 3.4 / 6),
  // all that moves at the works, yards and beside the track (PLAN §78), in the detailed style at one pixel a unit
  ...Object.fromEntries(Object.entries(MACHINES).filter(([, d]) => !d.still).map(([k, d]) => [k, { recipe: (ph = 0) => d.body(1, ph), angles: 4, phases: d.phases || 1, detail: true }])),
  'station.ashby': { angles: 4, recipe: () => demoStation({ len: 48, br: 'brick', br2: 'brickB', band: 'stone', clock: true, name: 'ASHBY', colM: 'col', flower: 'flowerR' }) },
  'station.merevale': { angles: 4, recipe: () => demoStation({ len: 40, br: 'buff', br2: 'buffB', band: 'brick', clock: false, name: 'MERE VALE', colM: 'colR', flower: 'flowerY' }) },
};

/** Heading of angle index k for a model with n angles (radians, about z). */
export const angleOf = (k, n) => k * 2 * Math.PI / n;
