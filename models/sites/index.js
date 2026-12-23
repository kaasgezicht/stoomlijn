// The buildings in the detailed style (PLAN §75): kind -> recipe(v: which look, S: pixels a world unit, d: which of its small
// differences). Drawn into the land at 1x and further out (render/objects.js), as sprites of their own at 2x and 4x
// (render/buildings.js). Models stand on z = 0, centred on their footprint; the front faces +x.
import { cottage } from './cottages.js';
import { house, farmhouse } from './houses.js';
import { inn } from './inn.js';
import { terrace, shop } from './street.js';
import { block } from './block.js';
import { church, townhall } from './civic.js';
import { barn, fencePiece } from './farm.js';
import { SITES, PARTS } from './works/index.js';

export const BUILDINGS = { cottage, house, inn, terrace, shop, block, church, townhall, farmhouse, barn, fence: fencePiece };
/** Everything render/finemake.js can make: those, and the parts the works are put together from ('factory.furnace', works/index.js). */
export const RECIPES = { ...BUILDINGS, ...Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [k, p.recipe])) };
export { SITES, PARTS };
export const DRESSES = 3;                    // how many ways each look is dressed: doors, gardens, curtains, some walls and roofs
