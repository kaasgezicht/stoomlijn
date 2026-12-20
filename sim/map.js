// The world's terrain: heights at tile corners, a ground type and flags per tile.
// About 4 bytes per tile: 2048x2048 = 4.2 MB heights + 4.2 MB ground + 8.4 MB flags.
//
// Tile (x, y) has corners N=(x,y) E=(x+1,y) S=(x+1,y+1) W=(x,y+1), so neighbouring
// tiles share corners and the surface has no gaps. Heights are levels 0..MAX_LEVEL;
// one level is 8 world units (8 px) up, a tile is 16 units across.
export const MAX_LEVEL = 31;
export const LEVEL_Z = 8;
export const TILE = 16;
export const CHUNK = 16;              // render chunk size in tiles

export const GROUND = { grass: 0, rock: 1, sand: 2, snow: 3, water: 4, earth: 5 };
export const FLAG = { water: 1, river: 2, lake: 4 };   // more flags (track, building, ...) arrive with their steps

export class TileMap {
  constructor(w, h) {
    if (w % CHUNK || h % CHUNK) throw new Error(`map size must be a multiple of ${CHUNK}`);
    this.w = w; this.h = h;
    this.vw = w + 1;                                   // corner grid width
    this.heights = new Uint8Array((w + 1) * (h + 1));
    this.ground = new Uint8Array(w * h);
    this.flags = new Uint16Array(w * h);
    this.cw = w / CHUNK; this.ch = h / CHUNK;
    this.listeners = [];
    // what the player changed since generation (saves store only these)
    this.editedCorners = new Set();
    this.editedGround = new Set();
  }

  /** A map around existing arrays (e.g. made by the generator in a worker). */
  static fromArrays(w, h, heights, ground, flags) {
    const m = new TileMap(w, h);
    if (heights.length !== m.heights.length || ground.length !== m.ground.length || flags.length !== m.flags.length) throw new Error('map arrays have the wrong size');
    m.heights = heights; m.ground = ground; m.flags = flags;
    return m;
  }

  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  /** Height of corner (x, y), 0 <= x <= w, 0 <= y <= h. */
  corner(x, y) { return this.heights[y * this.vw + x]; }
  /** Corner heights of tile (x, y) as [N, E, S, W]. */
  tileCorners(x, y) { return [this.corner(x, y), this.corner(x + 1, y), this.corner(x + 1, y + 1), this.corner(x, y + 1)]; }
  groundAt(x, y) { return this.ground[y * this.w + x]; }
  flagsAt(x, y) { return this.flags[y * this.w + x]; }
  /** Lowest and highest corner of a tile. */
  tileRange(x, y) { const c = this.tileCorners(x, y); return [Math.min(...c), Math.max(...c)]; }

  /** Change one corner; tells listeners which chunks need redrawing. */
  setCorner(x, y, level) {
    const i = y * this.vw + x;
    this.heights[i] = Math.max(0, Math.min(MAX_LEVEL, level));
    this.editedCorners.add(i);
    this.changed(x - 1, y - 1, x, y);
  }
  setGround(x, y, g) { const i = y * this.w + x; this.ground[i] = g; this.editedGround.add(i); this.changed(x, y, x, y); }

  /** The player's terrain edits as compact arrays: [index delta, value, ...] in index order. */
  exportEdits() {
    const pack = (set, arr) => { const out = []; let prev = 0; for (const i of [...set].sort((a, b) => a - b)) { out.push(i - prev, arr[i]); prev = i; } return out; };
    return { corners: pack(this.editedCorners, this.heights), ground: pack(this.editedGround, this.ground) };
  }

  /** Apply edits from exportEdits() to a freshly generated map. Throws on bad data. */
  applyEdits(e) {
    const unpack = (list, arr, set, max) => {
      if (!Array.isArray(list) || list.length % 2) throw new Error('terrain edits are damaged');
      let i = 0;
      for (let k = 0; k < list.length; k += 2) {
        i += list[k];
        const v = list[k + 1];
        if (!Number.isInteger(i) || i < 0 || i >= arr.length || !Number.isInteger(v) || v < 0 || v > max) throw new Error('terrain edits are damaged');
        arr[i] = v; set.add(i);
      }
    };
    unpack(e.corners, this.heights, this.editedCorners, MAX_LEVEL);
    unpack(e.ground, this.ground, this.editedGround, 255);
  }

  /** Tiles x0..x1, y0..y1 changed: notify with the chunk range. */
  changed(x0, y0, x1, y1) {
    const c0x = Math.max(0, Math.floor(x0 / CHUNK)), c0y = Math.max(0, Math.floor(y0 / CHUNK));
    const c1x = Math.min(this.cw - 1, Math.floor(x1 / CHUNK)), c1y = Math.min(this.ch - 1, Math.floor(y1 / CHUNK));
    for (const f of this.listeners) f(c0x, c0y, c1x, c1y);
  }
  onChange(f) { this.listeners.push(f); }

  /** Copy of the data one render chunk needs (corners incl. its far edge, ground per tile). */
  chunkData(cx, cy) {
    const n = CHUNK, x0 = cx * n, y0 = cy * n;
    const heights = new Uint8Array((n + 1) * (n + 1)), ground = new Uint8Array(n * n);
    for (let j = 0; j <= n; j++) heights.set(this.heights.subarray((y0 + j) * this.vw + x0, (y0 + j) * this.vw + x0 + n + 1), j * (n + 1));
    for (let j = 0; j < n; j++) ground.set(this.ground.subarray((y0 + j) * this.w + x0, (y0 + j) * this.w + x0 + n), j * n);
    return { cx, cy, x0, y0, n, heights, ground, edgeE: x0 + n === this.w, edgeS: y0 + n === this.h };
  }

  /** Short hash of all terrain, for determinism tests. */
  hash() {
    let h = 2166136261;
    for (const arr of [this.heights, this.ground, this.flags]) for (let i = 0; i < arr.length; i += 7) h = Math.imul(h ^ arr[i], 16777619);
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}
