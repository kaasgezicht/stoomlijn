// The models for the closest zoom (PLAN §69): what stands still as a voxel recipe for render/detail.js, drawn in a worker,
// and what moves as parts for render/live.js. Models without an entry here are shown from the baked atlas, enlarged.
//   body(S) -> voxel parts for S pixels a unit · gear(dist) -> live parts for the distance rolled (world units)
import { GEAR, TENDER_GEAR } from './locos/express.js';
import { dr01 } from './locos/dr01.js';
import { dr01Tender } from './locos/dr01tender.js';
import { terrier, TERRIER } from './locos/terrier.js';
import { stirling, stirlingTender, STIRLING, STIRLING_TENDER } from './locos/stirling.js';
import { s36, s36Tender, S36, S36_TENDER } from './locos/s36.js';
import { mallard, mallardTender, MALLARD, MALLARD_TENDER } from './locos/mallard.js';
import { tank242, TANK } from './locos/tankengine.js';
import { mixed, mixedTender, MIXED, MIXED_TENDER } from './locos/mixed.js';
import { goods, goodsTender, GOODS, GOODS_TENDER } from './locos/goods.js';
import { heavy, heavyTender, HEAVY, HEAVY_TENDER } from './locos/heavy.js';
import { liveGear } from './locos/gear.js';

export const DETAILED = {
  'loco.tankengine': { body: S => tank242(S), gear: d => liveGear(TANK, d) },
  'loco.mixed': { body: S => mixed(S), gear: d => liveGear(MIXED, d) },
  'tender.mixed': { body: S => mixedTender(S), gear: d => liveGear(MIXED_TENDER, d) },
  'loco.goods': { body: S => goods(S), gear: d => liveGear(GOODS, d) },
  'tender.goods': { body: S => goodsTender(S), gear: d => liveGear(GOODS_TENDER, d) },
  'loco.heavy': { body: S => heavy(S), gear: d => liveGear(HEAVY, d) },
  'tender.heavy': { body: S => heavyTender(S), gear: d => liveGear(HEAVY_TENDER, d) },
  'loco.s36': { body: S => s36(S), gear: d => liveGear(S36, d) },
  'tender.s36': { body: S => s36Tender(S), gear: d => liveGear(S36_TENDER, d) },
  'loco.mallard': { body: S => mallard(S), gear: d => liveGear(MALLARD, d) },
  'tender.mallard': { body: S => mallardTender(S), gear: d => liveGear(MALLARD_TENDER, d) },
  'loco.stirling': { body: S => stirling(S), gear: d => liveGear(STIRLING, d) },
  'tender.stirling': { body: S => stirlingTender(S), gear: d => liveGear(STIRLING_TENDER, d) },
  'loco.terrier': { body: S => terrier(S), gear: d => liveGear(TERRIER, d) },
  'loco.express': { body: S => dr01(S), gear: d => liveGear(GEAR, d) },
  'tender.express': { body: S => dr01Tender(S), gear: d => liveGear(TENDER_GEAR, d) },
};
