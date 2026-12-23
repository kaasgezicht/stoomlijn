// The works of an industry are put together from parts (PLAN §77), each a sprite of its own: a whole ironworks at four pixels a unit
// would be a grid of a gigabyte. at: [column, row, tiles long, tiles deep] on the site at rot 0; its recipe is written in the site's
// frame and moved here to the middle of those tiles, which own its pixels (render/objects.js).
import { shift } from './parts.js';
import * as SAW from './sawmill.js';
import * as SHOP from './workshop.js';
import * as COAL from './coalmine.js';
import * as IRON from './ironmine.js';
import * as WORKS from './ironworks.js';

const site = (len, depth, parts) => ({ len, depth, parts });
export const SITES = {
  sawmill: site(8, 4, { shed: [SAW.shed, 0, 0, 5, 1], saw: [SAW.saw, 5, 0, 3, 1] }),
  workshop: site(6, 3, { shop: [SHOP.shop, 0, 0, 3, 1], pit: [SHOP.pit, 3, 0, 3, 1] }),
  coalmine: site(8, 4, { winder: [COAL.winder, 0, 0, 2, 2], boilers: [COAL.boilers, 0, 1, 3, 1], headframe: [COAL.headframe, 1, 0, 3, 2], lamps: [COAL.lamps, 3, 0, 3, 1], way: [COAL.way, 3, 0, 3, 2], hopper: [COAL.hopper, 5, 0, 3, 2] }),
  ironmine: site(7, 4, { cliff: [IRON.cliff, 0, 0, 6, 1], portal: [IRON.portal, 0, 0, 2, 3], way: [IRON.way, 1, 0, 5, 2], crusher: [IRON.crusher, 3, 0, 2, 1], hopper: [IRON.hopper, 5, 0, 2, 2] }),
  factory: site(10, 4, { stoves: [WORKS.stoves, 0, 0, 3, 1], furnace: [WORKS.furnace, 2, 0, 2, 2], hoist: [WORKS.hoist, 3, 0, 3, 2], castHouse: [WORKS.castHouse, 1, 1, 2, 1], engine: [WORKS.engine, 5, 0, 3, 1], mill: [WORKS.mill, 7, 0, 3, 2], stackA: [WORKS.stackA, 8, 0, 1, 1], stackB: [WORKS.stackB, 9, 0, 1, 1] }),
};
/** 'sawmill.shed' -> { len, depth, dx, dy (its middle from the site's, world units), recipe(v, S) }. */
export const PARTS = Object.fromEntries(Object.entries(SITES).flatMap(([kind, { len, depth, parts }]) => Object.entries(parts).map(([k, [f, i, j, l, d]]) => {
  const dx = (i + l / 2 - len / 2) * 16, dy = (j + d / 2 - depth / 2) * 16;
  return [`${kind}.${k}`, { len: l, depth: d, dx, dy, recipe: (v, S = 1) => shift(f(S), -dx, -dy) }];
})));
