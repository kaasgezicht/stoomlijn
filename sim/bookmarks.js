// The player's own places on the map (M1, PLAN §97): { name, x, y } in tiles, in the order they were saved. The game
// itself does nothing with them; they are kept in the save so that they are there on every device.
export const PLACES_MOST = 20, PLACE_NAME = 32;

export class Bookmarks {
  constructor(world) { this.world = world; this.list = []; }
  /** Save a place. Returns false if there are already as many as fit, or it has no name or lies off the map. */
  add(name, x, y) {
    name = String(name).trim().slice(0, PLACE_NAME); x = Math.floor(x); y = Math.floor(y);
    if (!name || this.list.length >= PLACES_MOST || !this.world.map.inside(x, y)) return false;
    this.list.push({ name, x, y }); return true;
  }
  remove(i) { return this.list.splice(i, 1).length > 0; }
  export() { return this.list.map(b => [b.name, b.x, b.y]); }
  import(o) {
    this.list = o.map(([name, x, y]) => {
      if (typeof name !== 'string' || !Number.isInteger(x) || !Number.isInteger(y) || !this.world.map.inside(x, y)) throw new Error('the saved places are damaged');
      return { name, x, y };
    });
  }
}
