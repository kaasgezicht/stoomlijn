// The models for the closest zoom (PLAN §69): what stands still as a voxel recipe for render/detail.js, drawn in a worker,
// and what moves as parts for render/live.js. Models without an entry here are shown from the baked atlas, enlarged.
//   body(S) -> voxel parts for S pixels a unit · gear(dist) -> live parts for the distance rolled (world units)
import { dr01, GEAR } from './locos/dr01.js';
import { dr01Tender, TENDER_GEAR } from './locos/dr01tender.js';
import { terrier, TERRIER } from './locos/terrier.js';
import { stirling, stirlingTender, STIRLING, STIRLING_TENDER } from './locos/stirling.js';
import { s36, s36Tender, S36, S36_TENDER } from './locos/s36.js';
import { mallard, mallardTender, MALLARD, MALLARD_TENDER } from './locos/mallard.js';
import { tank242, TANK } from './locos/tankengine.js';
import { craneTank, CRANE, jib } from './locos/cranetank.js';
import { mixed, mixedTender, MIXED, MIXED_TENDER } from './locos/mixed.js';
import { goods, goodsTender, GOODS, GOODS_TENDER } from './locos/goods.js';
import { heavy, heavyTender, HEAVY, HEAVY_TENDER } from './locos/heavy.js';
import { coach, longCoach, COACH_WHEELS, LONG_WHEELS } from './wagons/coach.js';
import { timberWagon, longTimber, bundle, TIMBER_WHEELS, LONG_TIMBER_WHEELS } from './wagons/timber.js';
import { hopper, bigHopper, hopperLoad, bigLoad, HOPPER_WHEELS, BIG_HOPPER_WHEELS } from './wagons/hopper.js';
import { works, WORKS_WHEELS } from './wagons/works.js';
import { crewTrolley } from './lineside/trolley.js';
import { liveGear } from './locos/gear.js';
import { engine, engineGear } from './farm/engine.js';
import { combine, combineGear } from './farm/combine.js';
import { plough, ploughGear, drill, drillGear, mower, mowerGear, cart, cartGear } from './farm/tools.js';

const on = (body, gear) => ({ body, gear: (d, glint) => liveGear(gear, d, glint) });
/** Models that come in four pictures (`phases` in models/index.js): one entry each, name#0 to name#3. */
const four = (name, body) => Object.fromEntries([0, 1, 2, 3].map(i => [`${name}#${i}`, { body: S => body(i / 4, S), gear: () => [] }]));

/** A hay waggon for each of four loads. */
const carts = (name, hay) => Object.fromEntries([0, 1, 2, 3].map(i => [`${name}#${i}`, { body: S => cart(i / 4, S, hay), gear: cartGear }]));

export const DETAILED = {
  'farm.engine': { body: engine, gear: engineGear }, 'farm.combine': { body: combine, gear: combineGear }, 'farm.plough': { body: plough, gear: ploughGear }, 'farm.drill': { body: drill, gear: drillGear }, 'farm.mower': { body: mower, gear: mowerGear }, ...carts('farm.cart', 'hay'), ...carts('farm.straw', 'straw'),      // the farms (PLAN §79)
  'wagon.coach': on(S => coach('third', S), COACH_WHEELS), 'wagon.first': on(S => coach('first', S), COACH_WHEELS), 'wagon.brake': on(S => coach('brake', S), COACH_WHEELS),
  'wagon.longCoach': on(S => longCoach('third', S), LONG_WHEELS), 'wagon.longFirst': on(S => longCoach('first', S), LONG_WHEELS),
  'wagon.timber': on(timberWagon, TIMBER_WHEELS), 'wagon.longTimber': on(longTimber, LONG_TIMBER_WHEELS), 'load.bundle': { body: S => bundle(S), gear: () => [] },
  'wagon.hopper': on(hopper, HOPPER_WHEELS), 'wagon.bigHopper': on(bigHopper, BIG_HOPPER_WHEELS), 'wagon.works': on(works, WORKS_WHEELS),
  ...four('crew.trolley', crewTrolley), ...four('load.coal', (ph, S) => hopperLoad('coal', ph, S)), ...four('load.iron', (ph, S) => hopperLoad('ore', ph, S)), ...four('load.big.coal', (ph, S) => bigLoad('coal', ph, S)), ...four('load.big.iron', (ph, S) => bigLoad('ore', ph, S)),
  'loco.tankengine': { body: S => tank242(S), gear: d => liveGear(TANK, d) },
  'loco.crane': { body: S => craneTank(S), gear: d => liveGear(CRANE, d), jib },      // jib(pose, S): the crane on it, which turns by itself (render/jib.js)
  'loco.mixed': { body: S => mixed(S), gear: d => liveGear(MIXED, d) },
  'tender.mixed': { body: S => mixedTender(S), gear: (d, glint) => liveGear(MIXED_TENDER, d, glint) },
  'loco.goods': { body: S => goods(S), gear: d => liveGear(GOODS, d) },
  'tender.goods': { body: S => goodsTender(S), gear: (d, glint) => liveGear(GOODS_TENDER, d, glint) },
  'loco.heavy': { body: S => heavy(S), gear: d => liveGear(HEAVY, d) },
  'tender.heavy': { body: S => heavyTender(S), gear: (d, glint) => liveGear(HEAVY_TENDER, d, glint) },
  'loco.s36': { body: S => s36(S), gear: d => liveGear(S36, d) },
  'tender.s36': { body: S => s36Tender(S), gear: (d, glint) => liveGear(S36_TENDER, d, glint) },
  'loco.mallard': { body: S => mallard(S), gear: d => liveGear(MALLARD, d) },
  'tender.mallard': { body: S => mallardTender(S), gear: (d, glint) => liveGear(MALLARD_TENDER, d, glint) },
  'loco.stirling': { body: S => stirling(S), gear: d => liveGear(STIRLING, d) },
  'tender.stirling': { body: S => stirlingTender(S), gear: (d, glint) => liveGear(STIRLING_TENDER, d, glint) },
  'loco.terrier': { body: S => terrier(S), gear: d => liveGear(TERRIER, d) },
  'loco.express': { body: S => dr01(S), gear: d => liveGear(GEAR, d) },
  'tender.express': { body: S => dr01Tender(S), gear: (d, glint) => liveGear(TENDER_GEAR, d, glint) },
};
/** The entry's name for a model at phase ph (0..1): its own, or that of the picture nearest below. */
export const detailOf = (name, ph = 0) => (DETAILED[name] ? name : `${name}#${Math.floor(ph * 4 + 1e-6) % 4}`);
