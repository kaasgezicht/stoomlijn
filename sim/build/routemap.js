// The part of the world a route search needs (PLAN §4.2, §9.3), cut out so it can go to a worker:
// a box of tiles with its corner heights, flags, track bits and where no track may go (houses,
// industry yards, stations, depots). It answers in world coordinates,
// like TileMap and Track, so the search runs the same on the page, in a worker and in tests.

import { FLAG } from '../map.js';
import { industryTiles } from './plan.js';
import { razable } from './bridges.js';

/** Cut the box [x0, y0, x1, y1] (tiles, inclusive) out of track's world: a plain, transferable object. */
export function cutRoute(track, x0, y0, x1, y1) {
  const map = track.map;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(map.w - 1, x1); y1 = Math.min(map.h - 1, y1);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, vw = w + 1;
  const heights = new Uint8Array(vw * (h + 1)), flags = new Uint16Array(w * h), bits = new Uint16Array(w * h), block = new Uint8Array(w * h), ind = industryTiles(map);
  for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) heights[y * vw + x] = map.corner(x0 + x, y0 + y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { flags[y * w + x] = map.flagsAt(x0 + x, y0 + y); bits[y * w + x] = track.bitsAt(x0 + x, y0 + y);
    const no = ind.get((y0 + y) * map.w + x0 + x) === 'industry' || track.taken?.(x0 + x, y0 + y);
    block[y * w + x] = no ? 1 : flags[y * w + x] & FLAG.built ? (razable(map, x0 + x, y0 + y) ? 2 : 1) : 0; }
  return { x0, y0, w, h, W: map.w, H: map.h, heights, flags, bits, block, steel: !!map.steel };
}

/** The box as a map and a track for the search: inside, corner, flagsAt, bitsAt in world coordinates. */
export class RouteMap {
  constructor(cut) {
    Object.assign(this, cut);
    this.vw = cut.w + 1;
    this.map = this;            // so code written for a Track (track.map) runs on it too
  }
  /** On the box, off the world's edge row (track may not go there). */
  inside(x, y) { return x >= this.x0 && y >= this.y0 && x < this.x0 + this.w && y < this.y0 + this.h && x >= 1 && y >= 1 && x < this.W - 1 && y < this.H - 1; }
  corner(x, y) { return this.heights[(y - this.y0) * this.vw + x - this.x0]; }
  flagsAt(x, y) { return this.flags[(y - this.y0) * this.w + x - this.x0]; }
  /** No track here at all (a house, an industry yard, a station, a depot). */
  blocked(x, y) { return this.block[(y - this.y0) * this.w + x - this.x0] === 1; }
  /** A house that would have to come down. */
  house(x, y) { return this.block[(y - this.y0) * this.w + x - this.x0] === 2; }
  bitsAt(x, y) { return x < this.x0 || y < this.y0 || x >= this.x0 + this.w || y >= this.y0 + this.h ? 0 : this.bits[(y - this.y0) * this.w + x - this.x0]; }
}

/** The box a search from (ax, ay) to (bx, by) may use: both ends with room to wind around. */
export function routeBox(ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay), m = Math.round(Math.max(24, d * 0.35));
  return [Math.min(ax, bx) - m, Math.min(ay, by) - m, Math.max(ax, bx) + m, Math.max(ay, by) + m];
}
