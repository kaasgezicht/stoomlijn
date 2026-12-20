// Building prices (shown with every ghost; nothing is spent until money arrives in D4, and G3
// balances them). Track per tile of length; work on a tile that already has track (a switch or
// a crossing) costs extra; earthworks per level moved at one corner; clearing trees or rocks.
export const COSTS = {
  track: 100,         // per tile of track (a diagonal half is √½ tile)
  joint: 150,         // a piece on a tile that already has track: switch or crossing work
  earth: 12,          // per level of land cut or filled at one corner
  clear: 6,           // per tile cleared of trees or rocks
  refund: 0.5,        // share of the track price returned on demolishing
};

/** When earthworks count as heavy (amber): levels moved in all, or the deepest cut or fill. */
export const HEAVY = { volume: 40, depth: 4 };
/** More changed corners than this is refused (one build may not reshape a whole valley). */
export const MAX_EARTH_CORNERS = 3000;
