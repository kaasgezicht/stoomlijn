// Building prices, from data/prices.json (see sim/data.js for what each one means).
import { PRICES } from '../data.js';

export const COSTS = PRICES;
/** When earthworks count as heavy (amber): levels moved in all, or the deepest cut or fill. */
export const HEAVY = PRICES.heavy;
/** More changed corners than this is refused (one build may not reshape a whole valley). */
export const MAX_EARTH_CORNERS = PRICES.maxEarthCorners;
