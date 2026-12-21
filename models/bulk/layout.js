// Where the coal and iron machinery stands on its site (PLAN §25), shared by the static buildings
// (models/sites/industry.js) and the moving parts (render/bulk.js). Site frame: centred on the
// footprint, x along the track row, y across (the track's middle at y = 24, the yard behind it).
export const BUNKER_Z = 13, TUB_Z = 36, WHEEL_Z = 54;     // bunker floor, tub track, winding wheels' axle (world units)
export const TRACK_Y = 24;
/** shaft: the headframe or adit mouth; bunker: its box; rise: the height the tubs start from. */
export const MINE = {
  coalmine: { shaft: { x: -18, y: -17 }, bunker: { x0: 30, x1: 54, y0: -24, y1: -3 }, rise: TUB_Z },
  ironmine: { shaft: { x: -42, y: -14 }, bunker: { x0: 24, x1: 50, y0: -24, y1: -3 }, rise: 2 },
};
/** The factory: furnace, skip incline (from x0, z0 up to x1, z1), piles and the conveyors to them. */
export const WORKS = {
  furnace: { x: -28, y: -16 }, throat: 45,
  skip: { x0: 12, z0: 1, x1: -22, z1: 44 },
  piles: { coal: { x: 6, y: -3 }, iron: { x: 28, y: -3 } },
};
/** The loading gallery beside the track, seen from the track (y = 0 its middle): heights and the arm. */
export const GALLERY = { y: -15, floor: 30, spoutTop: 31, spoutUp: 26, spoutDown: 17 };
/** Chimneys that smoke while the place works: [x, y, height]. */
export const STACKS = { coalmine: [[-57, -5, 63]], ironmine: [], factory: [[58, -26, 63], [71, -26, 53]] };
