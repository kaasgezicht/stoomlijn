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
import { platform, canopy, stationHouse, depotShed, engineShed } from './stations/platform.js';
import { bayPart, endPart, doorPart, shelter, island, islandBare, islandCanopy, JUNCTION, VILLAGE, TOWN } from './stations/building.js';
import { deck, sideStairs, islandStairs, groundStairs } from './stations/footbridge.js';
import * as GRAND from './stations/grand.js';
import { expressLoco, expressTender } from './locos/express.js';
import { terrierSmall } from './locos/terrier.js';
import { stirlingSmall, stirlingTenderSmall } from './locos/stirling.js';
import { s36Small, s36TenderSmall } from './locos/s36.js';
import { mallardSmall, mallardTenderSmall } from './locos/mallard.js';
import { worksSmall } from './wagons/works.js';
import { gantryBridge, trolley, grab, runway } from './wood/gantry.js';
import { carriage as millCarriage, trunk, saw } from './wood/mill.js';
import { pitTrunk, boards, pitSaw } from './wood/pit.js';
import { signal } from './signals.js';
import { waterTower, coalStage } from './lineside/places.js';
import { demoCoach } from './wagons/democoach.js';
import { crewTrolley } from './lineside/trolley.js';
import * as BULK from './bulk/machines.js';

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
  'loco.goods': { recipe: goodsSmall, angles: 32, phases: 8 }, 'tender.goods': { recipe: goodsTenderSmall, angles: 32, phases: 8 },      // the goods engines (§54)
  'loco.heavy': { recipe: heavySmall, angles: 32, phases: 8 }, 'tender.heavy': { recipe: heavyTenderSmall, angles: 32, phases: 8 },
  'loco.express': { recipe: expressLoco, angles: 32, phases: 8 }, 'tender.express': { recipe: expressTender, angles: 32, phases: 8 },      // §55, and the long wagons
  'loco.terrier': { recipe: terrierSmall, angles: 32, phases: 8 }, 'loco.stirling': { recipe: stirlingSmall, angles: 32, phases: 8 }, 'tender.stirling': { recipe: stirlingTenderSmall, angles: 32, phases: 8 },      // engines after real ones (§71, §72)
  'loco.s36': { recipe: s36Small, angles: 32, phases: 8 }, 'tender.s36': { recipe: s36TenderSmall, angles: 32, phases: 8 }, 'loco.mallard': { recipe: mallardSmall, angles: 32, phases: 8 }, 'tender.mallard': { recipe: mallardTenderSmall, angles: 32, phases: 8 },
  'wagon.longCoach': { recipe: ph => longCoachSmall('third', ph), angles: 32, phases: 4 }, 'wagon.longFirst': { recipe: ph => longCoachSmall('first', ph), angles: 32, phases: 4 },
  'wagon.longTimber': { recipe: longTimberSmall, angles: 32, phases: 4 }, 'wagon.bigHopper': { recipe: bigHopperSmall, angles: 32, phases: 4 },
  ...kinds('load.big', m => ({ recipe: ph => bigLoad(m, ph), angles: 32, phases: 4 })),
  'station.platform': { recipe: platform, angles: 4 },
  'station.canopy': { recipe: canopy, angles: 4 },
  'station.house': { recipe: stationHouse, angles: 4 },
  'station.endL': { recipe: () => endPart(-1), angles: 4 },
  'station.endR': { recipe: () => endPart(1), angles: 4 },
  'station.bay': { recipe: () => bayPart(), angles: 4 },
  'station.door': { recipe: () => doorPart(), angles: 4 },
  'station.shelter': { recipe: shelter, angles: 4 },
  'station.island': { recipe: island, angles: 4 },
  'station.islandBare': { recipe: islandBare, angles: 4 },
  'station.islandCanopy': { recipe: islandCanopy, angles: 4 },
  'station.bare': { recipe: () => platform().slice(0, 2), angles: 4 },
  ...Object.fromEntries([['village', VILLAGE], ['town', TOWN]].flatMap(([k, S]) => [['endL', () => endPart(-1, S)], ['endR', () => endPart(1, S)], ['bay', () => bayPart(S)], ['door', () => doorPart(S)]].map(([p, recipe]) => [`station.${k}.${p}`, { recipe, angles: 4 }]))),
  'station.junction.endL': { recipe: () => endPart(-1, JUNCTION), angles: 4 },
  'station.junction.endR': { recipe: () => endPart(1, JUNCTION), angles: 4 },
  'station.junction.bay': { recipe: () => bayPart(JUNCTION), angles: 4 },
  'station.junction.door': { recipe: () => doorPart(JUNCTION), angles: 4 },
  // the grand station: its hall, clock tower and train shed (spans of 1 to 3 tiles, named in tenths); any terminus's concourse
  'station.grand.endL': { recipe: () => GRAND.hallEnd(-1), angles: 4 },
  'station.grand.endR': { recipe: () => GRAND.hallEnd(1), angles: 4 },
  'station.grand.bay': { recipe: GRAND.hallBay, angles: 4 },
  'station.grand.door': { recipe: GRAND.hallDoor, angles: 4 },
  'station.grand.tower': { recipe: GRAND.clockTower, angles: 4 },
  ...Object.fromEntries([1, 1.5, 2, 2.5, 3].flatMap(w => [['rib', 'shedRib'], ['glass', 'shedGlass'], ['screen', 'shedScreen'], ['bars', 'shedBars']].map(([k, f]) => [`shed.${k}.${w * 10}`, { recipe: () => GRAND[f](w), angles: 4 }]))),
  'shed.girder': { recipe: () => GRAND.shedGirder(false), angles: 4 },
  'shed.column': { recipe: () => GRAND.shedGirder(true), angles: 4 },
  'station.subway': { recipe: () => GRAND.subway(-2.6, 2.6), angles: 4 },
  'station.subwaySide': { recipe: () => GRAND.subway(5, 7.5), angles: 4 },
  'station.concourse': { recipe: () => GRAND.concourse(), angles: 4 },
  'station.concourseSeat': { recipe: () => GRAND.concourse('seat'), angles: 4 },
  'station.concourseKiosk': { recipe: () => GRAND.concourse('kiosk'), angles: 4 },
  'station.plinth': { recipe: GRAND.plinth, angles: 4 },
  'station.plinthWide': { recipe: GRAND.plinthWide, angles: 4 },
  // the footbridge, R: stairs to the model's +x, L: to -x
  ...Object.fromEntries([['deck', deck], ['side', sideStairs], ['island', islandStairs], ['ground', groundStairs]].flatMap(([k, f]) => [[`footbridge.${k}.R`, { recipe: () => f(1), angles: 4 }], [`footbridge.${k}.L`, { recipe: () => f(-1), angles: 4 }]])),
  ...Object.fromEntries(['block', 'path', 'oneway'].map(k => [`signal.${k}`, { recipe: ph => signal(k, ph * 4 / 3), angles: 8, phases: 4 }])),      // the arm goes up
  'line.water': { recipe: waterTower, angles: 4, phases: 6 }, 'line.coal': { recipe: coalStage, angles: 4, phases: 6 },      // beside the track (§47): the arm out, running
  'depot.shed': { recipe: depotShed, angles: 8 }, 'depot.engines': { recipe: engineShed, angles: 8 },
  'crew.trolley': { recipe: ph => crewTrolley(ph), angles: 32, phases: 4 },      // the rescue (§48)
  // wood stations (PLAN §23): the gantry for a yard of 1 or 2 rows, trolley (drum turning), grab (opening), logs
  'wagon.works': { recipe: worksSmall, angles: 32, phases: 4 },     // the repair train's (§26.6)
  'wagon.timber': { recipe: timberSmall, angles: 32, phases: 4 },
  'load.bundle': { recipe: () => bundle(), angles: 32 },
  'gantry.bridge1': { recipe: () => gantryBridge(1), angles: 4 },
  'gantry.bridge2': { recipe: () => gantryBridge(2), angles: 4 },
  'gantry.trolley': { recipe: trolley, angles: 4, phases: 4 },
  'gantry.grab': { recipe: grab, angles: 4, phases: 4 },
  'gantry.rail': { recipe: () => runway(false), angles: 4 },
  'gantry.railEnd': { recipe: () => runway(true), angles: 4 },
  'mill.carriage': { recipe: millCarriage, angles: 4 }, 'mill.trunk': { recipe: trunk, angles: 4 }, 'mill.saw': { recipe: saw, angles: 4, phases: 4 },     // the sawmill at work (§42)
  'pit.trunk': { recipe: pitTrunk, angles: 4 }, 'pit.boards': { recipe: boards, angles: 4 }, 'pit.saw': { recipe: pitSaw, angles: 4 },     // the wood workshop at work (§43)
  // coal and iron (PLAN §25): hoppers and their loads, loading gallery and chute, pit, mine and factory machinery
  'wagon.hopper': { recipe: hopperSmall, angles: 32, phases: 4 },
  ...kinds('load', m => ({ recipe: ph => hopperLoad(m, ph), angles: 32, phases: 4 })),
  ...kinds('bulk.gallery', m => ({ recipe: () => BULK.gallery(m), angles: 4 })),
  'bulk.carriage': { recipe: BULK.carriage, angles: 4 },
  'bulk.spout': { recipe: BULK.spout, angles: 4, phases: 4 },
  'bulk.feeder': { recipe: BULK.feeder, angles: 4 },
  'bulk.pit': { recipe: BULK.pit, angles: 4 }, 'bulk.doors': { recipe: BULK.doors, angles: 4, phases: 4 },
  'mine.wheel': { recipe: BULK.windingWheel, angles: 4, phases: 4 },
  'mine.cage': { recipe: BULK.cage, angles: 4 },
  'mine.tub': { recipe: ph => BULK.tub(null, ph), angles: 4, phases: 4 },
  ...kinds('mine.tub', m => ({ recipe: ph => BULK.tub(m, ph), angles: 4, phases: 4 })),
  ...kinds('works.conveyor', m => ({ recipe: ph => BULK.conveyor(m, ph), angles: 4, phases: 4 })),
  ...kinds('works.pile', m => ({ recipe: ph => BULK.pile(m, ph), angles: 4, phases: 8 })),
  'works.skip': { recipe: () => BULK.skipCar(null), angles: 4 },
  ...kinds('works.skip', m => ({ recipe: () => BULK.skipCar(m), angles: 4 })),
  'works.flame': { recipe: BULK.flame, angles: 1, phases: 4 },
  'works.tap': { recipe: BULK.tapping, angles: 4, phases: 2 },
  'station.ashby': { angles: 4, recipe: () => demoStation({ len: 48, br: 'brick', br2: 'brickB', band: 'stone', clock: true, name: 'ASHBY', colM: 'col', flower: 'flowerR' }) },
  'station.merevale': { angles: 4, recipe: () => demoStation({ len: 40, br: 'buff', br2: 'buffB', band: 'brick', clock: false, name: 'MERE VALE', colM: 'colR', flower: 'flowerY' }) },
};

/** Heading of angle index k for a model with n angles (radians, about z). */
export const angleOf = (k, n) => k * 2 * Math.PI / n;
