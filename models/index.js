// Every model that goes into the atlas. angles: 32 for rolling stock (any heading),
// 4 for buildings (quarter turns); phases: animation frames, recipe(phase 0..1) per frame.
// The finer sprites for 2x, 4x and the store come from models/detailed.js (PLAN §70).
// Add a model here and run node tools/bake-atlas.js. loco.tank and coach.demo are the demo's engine and coach (atlas scene only).
import { tankLoco } from './locos/tank.js';
import { coachSmall, longCoachSmall } from './wagons/coach.js';
import { timberSmall, longTimberSmall, bundle } from './wagons/timber.js';
import { hopperSmall, bigHopperSmall, hopperLoad, bigLoad } from './wagons/hopper.js';
import { demoStation } from './stations/demo.js';
import { mixedSmall, mixedTenderSmall } from './locos/mixed.js';
import { tank242Small } from './locos/tankengine.js';
import { goodsSmall, goodsTenderSmall } from './locos/goods.js';
import { heavySmall, heavyTenderSmall } from './locos/heavy.js';
import { expressLoco, expressTender } from './locos/express.js';
import { terrierSmall } from './locos/terrier.js';
import { stirlingSmall, stirlingTenderSmall } from './locos/stirling.js';
import { s36Small, s36TenderSmall } from './locos/s36.js';
import { mallardSmall, mallardTenderSmall } from './locos/mallard.js';
import { worksSmall } from './wagons/works.js';
import { MACHINES } from './machines.js';
import { engineSmall } from './farm/engine.js';
import { combineSmall } from './farm/combine.js';
import { ploughSmall, drillSmall, mowerSmall, cartSmall } from './farm/tools.js';
import { signal } from './signals.js';
import { demoCoach } from './wagons/democoach.js';
import { crewTrolley } from './lineside/trolley.js';

const kinds = (name, f) => Object.fromEntries([['coal', 'coal'], ['iron', 'ore']].map(([k, colour]) => [`${name}.${k}`, f(colour)]));

export const MODELS = {
  'loco.tank': { recipe: tankLoco, angles: 32 },
  'coach.demo': { recipe: demoCoach, angles: 8 },
  'wagon.coach': { recipe: ph => coachSmall('third', ph), angles: 32, phases: 4 },
  'wagon.brake': { recipe: ph => coachSmall('brake', ph), angles: 32, phases: 4 },
  'wagon.first': { recipe: ph => coachSmall('first', ph), angles: 32, phases: 4 },
  'loco.tankengine': { recipe: tank242Small, angles: 32, phases: 8 },
  'loco.mixed': { recipe: mixedSmall, angles: 32, phases: 8 },
  'tender.mixed': { recipe: mixedTenderSmall, angles: 32, phases: 8 },
  ...Object.fromEntries(['block', 'path', 'oneway'].map(k => [`signal.${k}`, { recipe: ph => signal(k, ph * 4 / 3), angles: 8, phases: 4 }])),      // the arm goes up
  'loco.goods': { recipe: goodsSmall, angles: 32, phases: 8 }, 'tender.goods': { recipe: goodsTenderSmall, angles: 32, phases: 8 },      // the goods engines (§54)
  'loco.heavy': { recipe: heavySmall, angles: 32, phases: 8 }, 'tender.heavy': { recipe: heavyTenderSmall, angles: 32, phases: 8 },
  'loco.express': { recipe: expressLoco, angles: 32, phases: 8 }, 'tender.express': { recipe: expressTender, angles: 32, phases: 8 },      // §55, and the long wagons
  'loco.terrier': { recipe: terrierSmall, angles: 32, phases: 8 }, 'loco.stirling': { recipe: stirlingSmall, angles: 32, phases: 8 }, 'tender.stirling': { recipe: stirlingTenderSmall, angles: 32, phases: 8 },      // engines after real ones (§71, §72)
  'loco.s36': { recipe: s36Small, angles: 32, phases: 8 }, 'tender.s36': { recipe: s36TenderSmall, angles: 32, phases: 8 }, 'loco.mallard': { recipe: mallardSmall, angles: 32, phases: 8 }, 'tender.mallard': { recipe: mallardTenderSmall, angles: 32, phases: 8 },
  'wagon.longCoach': { recipe: ph => longCoachSmall('third', ph), angles: 32, phases: 4 }, 'wagon.longFirst': { recipe: ph => longCoachSmall('first', ph), angles: 32, phases: 4 },
  'wagon.longTimber': { recipe: longTimberSmall, angles: 32, phases: 4 }, 'wagon.bigHopper': { recipe: bigHopperSmall, angles: 32, phases: 4 },
  ...kinds('load.big', m => ({ recipe: ph => bigLoad(m, ph), angles: 32, phases: 4 })),
  'crew.trolley': { recipe: ph => crewTrolley(ph), angles: 32, phases: 4 },      // the rescue (§48)
  'wagon.works': { recipe: worksSmall, angles: 32, phases: 4 },     // the repair train's (§26.6)
  'wagon.timber': { recipe: timberSmall, angles: 32, phases: 4 },
  'load.bundle': { recipe: () => bundle(), angles: 32 },
  // coal and iron (PLAN §25): hoppers and their loads
  'wagon.hopper': { recipe: hopperSmall, angles: 32, phases: 4 },
  ...kinds('load', m => ({ recipe: ph => hopperLoad(m, ph), angles: 32, phases: 4 })),
  // the farms' machines (PLAN §79)
  'farm.engine': { recipe: engineSmall, angles: 32, phases: 4 }, 'farm.combine': { recipe: combineSmall, angles: 32, phases: 4 }, 'farm.plough': { recipe: ploughSmall, angles: 32 }, 'farm.drill': { recipe: drillSmall, angles: 32 }, 'farm.mower': { recipe: mowerSmall, angles: 32 },
  'farm.cart': { recipe: ph => cartSmall('hay', ph), angles: 32, phases: 4 }, 'farm.straw': { recipe: ph => cartSmall('straw', ph), angles: 32, phases: 4 },
  // all that moves at the works, yards and beside the track (PLAN §78), in the detailed style at one pixel a unit
  ...Object.fromEntries(Object.entries(MACHINES).filter(([, d]) => !d.still).map(([k, d]) => [k, { recipe: (ph = 0) => d.body(1, ph), angles: 4, phases: d.phases || 1, detail: true }])),
  'station.ashby': { angles: 4, recipe: () => demoStation({ len: 48, br: 'brick', br2: 'brickB', band: 'stone', clock: true, name: 'ASHBY', colM: 'col', flower: 'flowerR' }) },
  'station.merevale': { angles: 4, recipe: () => demoStation({ len: 40, br: 'buff', br2: 'buffB', band: 'brick', clock: false, name: 'MERE VALE', colM: 'colR', flower: 'flowerY' }) },
};

/** Heading of angle index k for a model with n angles (radians, about z). */
export const angleOf = (k, n) => k * 2 * Math.PI / n;
