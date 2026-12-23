// The models for the closest zoom (PLAN §69): what stands still as a voxel recipe for render/detail.js, drawn in a worker,
// and what moves as parts for render/live.js. Models without an entry here are shown from the baked atlas, enlarged.
//   body(S) -> voxel parts for S pixels a unit · gear(dist) -> live parts for the distance rolled (world units)
import { GEAR, TENDER_GEAR } from './locos/express.js';
import { dr01 } from './locos/dr01.js';
import { dr01Tender } from './locos/dr01tender.js';
import { terrier, TERRIER } from './locos/terrier.js';
import { stirling, stirlingTender, STIRLING, STIRLING_TENDER } from './locos/stirling.js';
import { liveGear } from './locos/gear.js';

export const DETAILED = {
  'loco.stirling': { body: S => stirling(S), gear: d => liveGear(STIRLING, d) },
  'tender.stirling': { body: S => stirlingTender(S), gear: d => liveGear(STIRLING_TENDER, d) },
  'loco.terrier': { body: S => terrier(S), gear: d => liveGear(TERRIER, d) },
  'loco.express': { body: S => dr01(S), gear: d => liveGear(GEAR, d) },
  'tender.express': { body: S => dr01Tender(S), gear: d => liveGear(TENDER_GEAR, d) },
};
