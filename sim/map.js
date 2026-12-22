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
export const MARGIN = 17;             // tiles around a chunk its drawing looks at (shadows reach 16)

// lane: village dirt lane; wheat, plough: farm fields (rows along x, or y with FLAG.rowsY); yard: industry ground; street: a town's cobbled lane
export const GROUND = { grass: 0, rock: 1, sand: 2, snow: 3, water: 4, earth: 5, lane: 6, wheat: 7, plough: 8, yard: 9, street: 10 };
// Tile flags. Rivers keep their flow direction (0..7, k * 45 degrees from +x towards +y);
// trees: count 0..3 and kind (0 broadleaf, 1 pine, 2 bush, 3 yellow broadleaf); rocks: count 0..3;
// site: the tile belongs to a village, farm or industry (kept free of trees and rocks);
// built: a building stands on it (map.objects).
export const TRACK_PAD = 3;                          // tiles of track around a chunk its renderer sees
export const FLAG = { water: 1, river: 2, lake: 4, rowsY: 8, flowShift: 4, flowMask: 0x70, treeShift: 8, treeMask: 0x300, kindShift: 10, kindMask: 0xc00,
  rockShift: 12, rockMask: 0x3000, site: 0x4000, built: 0x8000 };
export const OBJ_PAD = 4;             // tiles around an area whose buildings are sent along (their shadows reach in)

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
    this.editedFlags = new Set();                      // trees and rocks cleared by building (C2)
    this.generated = new Map();                        // set -> Map(index -> the generated value), to drop edits undone
    // what the generator placed (from the seed, like the trees): buildings and the sites they belong to
    this.objects = [];                // { id, kind, x, y, w, h (footprint in tiles), rot (quarter turns), z (level), v (variant) }
    this.sites = { villages: [], industries: [], farms: [], pastures: [], ponds: [] };
    this.objIndex = null;             // chunk "cx,cy" -> objects whose footprint meets it
  }

  /** Set the generator's buildings and sites (plain data, e.g. from the worker). */
  setSites(objects, sites) { this.objects = objects; this.sites = sites; this.objIndex = null; }

  /** Other buildings now (villages grow, houses go), kept in id order. */
  setObjects(list) { this.objects = list.sort((a, b) => a.id - b.id); this.objIndex = null; }

  /** The objects whose footprint meets tiles x0..x1, y0..y1 (inclusive). */
  objectsIn(x0, y0, x1, y1) {
    if (!this.objIndex) {
      this.objIndex = new Map();
      for (const o of this.objects) {
        for (let cy = Math.floor(o.y / CHUNK); cy <= Math.floor((o.y + o.h - 1) / CHUNK); cy++)
          for (let cx = Math.floor(o.x / CHUNK); cx <= Math.floor((o.x + o.w - 1) / CHUNK); cx++) {
            const k = `${cx},${cy}`; (this.objIndex.get(k) || this.objIndex.set(k, []).get(k)).push(o);
          }
      }
    }
    const out = new Set();
    for (let cy = Math.max(0, Math.floor(y0 / CHUNK)); cy <= Math.min(this.ch - 1, Math.floor(y1 / CHUNK)); cy++)
      for (let cx = Math.max(0, Math.floor(x0 / CHUNK)); cx <= Math.min(this.cw - 1, Math.floor(x1 / CHUNK)); cx++)
        for (const o of this.objIndex.get(`${cx},${cy}`) || []) if (o.x <= x1 && o.y <= y1 && o.x + o.w > x0 && o.y + o.h > y0) out.add(o);
    return [...out].sort((a, b) => a.id - b.id);
  }

  /** The village building on tile (x, y), or null. */
  houseAt(x, y) { return this.objectsIn(x, y, x, y).find(o => /^v\d+$/.test(o.site || '')) || null; }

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
    this.edit(this.editedCorners, this.heights, y * this.vw + x, Math.max(0, Math.min(MAX_LEVEL, level)));
    this.changed(x - 1, y - 1, x, y);
  }
  /** Change a tile's flags (scenery cleared by building); recorded for the save. */
  setFlags(x, y, f) { const i = y * this.w + x; if (this.flags[i] === f) return; this.edit(this.editedFlags, this.flags, i, f); this.changed(x, y, x, y); }
  setGround(x, y, g) { const i = y * this.w + x; if (this.ground[i] === g) return; this.edit(this.editedGround, this.ground, i, g); this.changed(x, y, x, y); }

  /** Set arr[i] = v and note it in `set`, unless v is the generated value again (then the edit is dropped). */
  edit(set, arr, i, v) {
    let gen = this.generated.get(set);
    if (!gen) this.generated.set(set, (gen = new Map()));
    if (!set.has(i)) gen.set(i, arr[i]);
    arr[i] = v;
    if (gen.get(i) === v) { set.delete(i); gen.delete(i); } else set.add(i);
  }

  /** The player's terrain edits as compact arrays: [index delta, value, ...] in index order. */
  exportEdits() {
    const pack = (set, arr) => { const out = []; let prev = 0; for (const i of [...set].sort((a, b) => a - b)) { out.push(i - prev, arr[i]); prev = i; } return out; };
    return { corners: pack(this.editedCorners, this.heights), ground: pack(this.editedGround, this.ground), flags: pack(this.editedFlags, this.flags) };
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
        this.edit(set, arr, i, v);
      }
    };
    unpack(e.corners, this.heights, this.editedCorners, MAX_LEVEL);
    unpack(e.ground, this.ground, this.editedGround, 255);
    unpack(e.flags || [], this.flags, this.editedFlags, 0xffff);
  }

  /** Tiles x0..x1, y0..y1 changed: notify with the chunk range. */
  changed(x0, y0, x1, y1) {
    const c0x = Math.max(0, Math.floor(x0 / CHUNK)), c0y = Math.max(0, Math.floor(y0 / CHUNK));
    const c1x = Math.min(this.cw - 1, Math.floor(x1 / CHUNK)), c1y = Math.min(this.ch - 1, Math.floor(y1 / CHUNK));
    for (const f of this.listeners) f(c0x, c0y, c1x, c1y);
  }
  onChange(f) { this.listeners.push(f); }

  /** Copy of the data one render chunk needs (see areaData). */
  chunkData(cx, cy) { return { cx, cy, ...this.areaData(cx * CHUNK, cy * CHUNK, CHUNK) }; }

  /**
   * The data to draw the n x n tiles from (x0, y0): corner heights incl. the far edge, ground
   * per tile, and a margin of MARGIN tiles around them (heights, ground, flags; clamped at the
   * map edge; flags are 0 off the map) for shadows cast from outside and for neighbours.
   */
  areaData(x0, y0, n) {
    const heights = new Uint8Array((n + 1) * (n + 1)), ground = new Uint8Array(n * n);
    for (let j = 0; j <= n; j++) heights.set(this.heights.subarray((y0 + j) * this.vw + x0, (y0 + j) * this.vw + x0 + n + 1), j * (n + 1));
    for (let j = 0; j < n; j++) ground.set(this.ground.subarray((y0 + j) * this.w + x0, (y0 + j) * this.w + x0 + n), j * n);
    const M = MARGIN, an = n + 2 * M, cl = (v, hi) => (v < 0 ? 0 : v > hi ? hi : v);
    const mh = new Uint8Array((an + 1) * (an + 1)), mg = new Uint8Array(an * an), mf = new Uint16Array(an * an);
    for (let j = 0; j <= an; j++) for (let i = 0; i <= an; i++) mh[j * (an + 1) + i] = this.heights[cl(y0 - M + j, this.h) * this.vw + cl(x0 - M + i, this.w)];
    for (let j = 0; j < an; j++) for (let i = 0; i < an; i++) {
      const y = y0 - M + j, x = x0 - M + i, t = cl(y, this.h - 1) * this.w + cl(x, this.w - 1);
      mg[j * an + i] = this.ground[t];
      mf[j * an + i] = x === cl(x, this.w - 1) && y === cl(y, this.h - 1) ? this.flags[t] : 0;   // nothing stands off the map
    }
    const objs = this.objectsIn(x0 - OBJ_PAD, y0 - OBJ_PAD, x0 + n - 1 + OBJ_PAD, y0 + n - 1 + OBJ_PAD);
    const track = this.track ? this.track.area(x0, y0, n, TRACK_PAD) : null;
    return { x0, y0, n, heights, ground, edgeE: x0 + n === this.w, edgeS: y0 + n === this.h, M, mh, mg, mf, objs, track };
  }

  /** Short hash of all terrain, for determinism tests. */
  hash() {
    let h = 2166136261;
    for (const arr of [this.heights, this.ground, this.flags]) for (let i = 0; i < arr.length; i += 7) h = Math.imul(h ^ arr[i], 16777619);
    const s = JSON.stringify([this.objects, this.sites]);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}
