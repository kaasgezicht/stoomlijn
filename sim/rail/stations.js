// Stations and depots (PLAN §2.1, D1). A station is a straight run of 2..8 tiles of plain, level
// track along one axis; the platform is drawn on one side inside the tiles, a small building on the
// tile beside the middle when it is free. Station tracks stay ordinary track: trains run through
// them like any other. A depot stands on the last tile of a track end (an axis piece): trains are
// bought there and leave it into the line. Both are saved; the track under them can't be changed
// until they are taken away (the builder asks `blocks`).
import { NAMES } from '../data.js';
import { PIECES, BIT, DX, DY, opposite } from '../track/bits.js';
import { FLAG } from '../map.js';

export const MIN_LEN = 2, MAX_LEN = 8, DEFAULT_LEN = 4;

export class Stations {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    const m = world.map;
    this.w = m.w; this.h = m.h;
    this.list = new Map();           // id -> { id, name, axis (0: along x, 1: along y), x, y (first tile), len, side (+1/-1: platform side) }
    this.depots = new Map();         // id -> { id, x, y, axis, out (side the trains leave through) }
    this.tileOf = new Map();         // tile index -> station id
    this.depotOf = new Map();        // tile index -> depot id
    this.next = 1; this.named = 0;
  }

  get track() { return this.world.track; }
  t(x, y) { return y * this.w + x; }
  stationAt(x, y) { return this.list.get(this.tileOf.get(this.t(x, y))) || null; }
  depotAt(x, y) { return this.depots.get(this.depotOf.get(this.t(x, y))) || null; }
  /** Does a station or depot stand on tile (x, y)? (Its track can't be changed.) */
  blocks(x, y) { const t = this.t(x, y); return this.tileOf.has(t) || this.depotOf.has(t); }

  /** Is tile (x, y) plain level straight track along axis (only that piece, no span over it)? */
  straight(x, y, axis) {
    const tr = this.track;
    if (!tr.inside(x, y) || tr.bitsAt(x, y) !== (axis ? BIT.Y : BIT.X)) return false;
    const [a, b] = tr.pieceZ(x, y, axis);
    return a === b;
  }

  /**
   * Plan a station around tapped tile (x, y): the straight level run through it along its axis,
   * up to len tiles centred on the tap. Returns { x, y, axis, len, side, z } or { why }.
   */
  plan(x, y, len = DEFAULT_LEN) {
    const tr = this.track, b = tr.bitsAt(x, y);
    if (!b) return { why: 'noTrack' };
    const axis = b === BIT.X ? 0 : b === BIT.Y ? 1 : -1;
    if (axis < 0) return { why: 'notStraight' };
    if (!this.straight(x, y, axis)) return { why: 'notLevel' };
    if (this.blocks(x, y)) return { why: 'taken' };
    const z = tr.pieceZ(x, y, axis)[0], dx = axis ? 0 : 1, dy = axis ? 1 : 0;
    const ok = (i, j) => this.straight(i, j, axis) && tr.pieceZ(i, j, axis)[0] === z && !this.blocks(i, j);
    let lo = 0, hi = 0;                      // run from the tap: tiles before and after it
    while (lo + hi + 1 < len) {
      const back = ok(x - dx * (lo + 1), y - dy * (lo + 1)), fwd = ok(x + dx * (hi + 1), y + dy * (hi + 1));
      if (!back && !fwd) break;
      if (fwd && (hi <= lo || !back)) hi++; else lo++;
    }
    const n = lo + hi + 1;
    if (n < MIN_LEN) return { why: 'tooShort' };
    const sx = x - dx * lo, sy = y - dy * lo;
    // the platform goes on the side whose neighbour tiles have no track (else +1)
    const free = sd => { for (let i = 0; i < n; i++) { const ax = sx + dx * i + (axis ? sd : 0), ay = sy + dy * i + (axis ? 0 : sd); if (tr.bitsAt(ax, ay)) return false; } return true; };
    const side = free(1) ? 1 : free(-1) ? -1 : 1;
    return { x: sx, y: sy, axis, len: n, side, z };
  }

  /** Tiles of a station (or plan). */
  tiles(s) { return Array.from({ length: s.len }, (_, i) => [s.x + (s.axis ? 0 : i), s.y + (s.axis ? i : 0)]); }

  /** The tile beside the middle of a station where its building stands, or null when it is not free. */
  buildingTile(s) {
    const mid = (s.len - 1) >> 1, [x, y] = this.tiles(s)[mid], bx = x + (s.axis ? s.side : 0), by = y + (s.axis ? 0 : s.side);
    const m = this.world.map;
    if (!m.inside(bx, by) || this.track.bitsAt(bx, by) || this.blocks(bx, by)) return null;
    if (m.flags[by * m.w + bx] & (FLAG.water | FLAG.built)) return null;
    return [bx, by];
  }

  /** Place a station from a tapped tile. Returns the station or { why }. */
  add(x, y, len = DEFAULT_LEN) {
    const p = this.plan(x, y, len);
    if (p.why) return p;
    const id = this.next++, name = NAMES[this.named++ % NAMES.length] + (this.named > NAMES.length ? ` ${Math.ceil(this.named / NAMES.length)}` : '');
    const s = { id, name, axis: p.axis, x: p.x, y: p.y, len: p.len, side: p.side };
    this.put(s);
    return s;
  }
  put(s) { this.list.set(s.id, s); for (const [x, y] of this.tiles(s)) this.tileOf.set(this.t(x, y), s.id); this.changed = true; }
  remove(id) {
    const s = this.list.get(id); if (!s) return false;
    for (const [x, y] of this.tiles(s)) this.tileOf.delete(this.t(x, y));
    this.list.delete(id); this.changed = true; return true;
  }

  /** Plan a depot on tile (x, y): an axis piece at an open track end. Returns { x, y, axis, out } or { why }. */
  planDepot(x, y) {
    const tr = this.track, b = tr.bitsAt(x, y);
    if (!b) return { why: 'noTrack' };
    if (b !== BIT.X && b !== BIT.Y) return { why: 'depotStraight' };
    if (this.blocks(x, y)) return { why: 'taken' };
    const axis = b === BIT.Y ? 1 : 0, [sa, sb] = PIECES[axis].sides, g = this.world.graph;
    const open = s => g.point(x, y, s, axis).kind === 'end';
    const ea = open(sa), eb = open(sb);
    if (ea === eb) return { why: ea ? 'depotAlone' : 'depotEnd' };
    return { x, y, axis, out: ea ? sb : sa };
  }
  addDepot(x, y) {
    const p = this.planDepot(x, y);
    if (p.why) return p;
    const d = { id: this.next++, ...p };
    this.depots.set(d.id, d); this.depotOf.set(this.t(x, y), d.id); this.changed = true;
    return d;
  }
  removeDepot(id) {
    const d = this.depots.get(id); if (!d) return false;
    this.depotOf.delete(this.t(d.x, d.y)); this.depots.delete(id); this.changed = true; return true;
  }
  /** The tile a depot's trains leave into. */
  depotExit(d) { return [d.x + DX[d.out], d.y + DY[d.out], opposite(d.out)]; }

  export() {
    return { next: this.next, named: this.named,
      stations: [...this.list.values()].map(s => [s.id, s.name, s.axis, s.x, s.y, s.len, s.side]),
      depots: [...this.depots.values()].map(d => [d.id, d.x, d.y, d.axis, d.out]) };
  }
  import(o) {
    if (!o) return;
    this.next = o.next; this.named = o.named;
    for (const [id, name, axis, x, y, len, side] of o.stations) this.put({ id, name, axis, x, y, len, side });
    for (const [id, x, y, axis, out] of o.depots) { this.depots.set(id, { id, x, y, axis, out }); this.depotOf.set(this.t(x, y), id); }
  }
}
