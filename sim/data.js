// Game content from data/*.json (CLAUDE.md: content is data). One import per file, with the JSON
// import attribute: it works the same in the page, in Node and in workers (workers/load.js turns
// a stamped .json into a module). Everything here is frozen: the sim reads it, never changes it.
import prices from '../data/prices.json' with { type: 'json' };
import stock from '../data/stock.json' with { type: 'json' };
import names from '../data/names.json' with { type: 'json' };

const freeze = o => { for (const v of Object.values(o)) if (v && typeof v === 'object') freeze(v); return Object.freeze(o); };

/**
 * Building prices (shown with every ghost; nothing is spent until money arrives in D4, and G3
 * balances them). track: per tile of track (a diagonal half is √½ tile); joint: a piece on a tile
 * that already has track (switch or crossing work); earth: per level cut or filled at one corner;
 * clear: per tile cleared of trees or rocks; water: per tile of water filled or dug (Terraform); refund: share of the track price back on demolishing;
 * heavy: when earthworks turn the ghost amber (levels moved in all, or the deepest cut or fill);
 * maxEarthCorners: more changed corners than this is refused (one build may not reshape a valley).
 * bridges: per type the price per tile of length, the longest span (pieces) and the highest deck
 * above the ground (levels); tunnel: per tile, per portal (two), longest; long: spans longer than
 * this (pieces) make the ghost amber.
 */
export const PRICES = freeze(prices);

/**
 * Rolling stock (D2). Per loco and wagon: parts [{ model (atlas name), len (tiles over buffers) }],
 * mass (t), and for locos te (starting tractive effort, kN), power (kW at the rail), vmax (km/h),
 * brake (m/s², service braking); price. maxWagons per train; gap (tiles) between cars.
 */
export const STOCK = freeze(stock);
/** Station names, handed out in order (villages get names later, G1). */
export const NAMES = freeze(names);
