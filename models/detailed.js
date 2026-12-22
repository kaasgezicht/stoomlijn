// The models for the closest zoom (PLAN §69): what stands still as a voxel recipe for render/detail.js, drawn in a worker,
// and what moves as parts for render/live.js. Models without an entry here are shown from the baked atlas, enlarged.
//   body() -> voxel parts · gear(dist) -> live parts for the distance rolled (world units)
import { expressLoco, expressTender, GEAR, TENDER_GEAR } from './locos/express.js';
import { liveGear } from './locos/gear.js';

export const DETAILED = {
  'loco.express': { body: () => expressLoco(0, true, true), gear: d => liveGear(GEAR, d) },
  'tender.express': { body: () => expressTender(0, true, true), gear: d => liveGear(TENDER_GEAR, d) },
};
