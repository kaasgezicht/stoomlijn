// Stations and depots (PLAN §2.1, §2.2, §19; D1). A station is a class (halt or station), an axis,
// a run of len tiles along it starting at (x, y), and 1-2 track lanes: offsets across the axis from
// that line (`tracks`; up to 4 at a junction station, 8 at a grand one). Each lane is plain level straight track with a platform on one side; two
// lanes next to each other have platforms on their outer sides, two lanes one tile apart share an
// island platform on the tile between them. The building (a station) or shelter (a halt) stands in
// the building lane beside the outer platform on the station's `side`, as long as those tiles are
// free (else it moves to the other side, or is left out). Station tracks stay ordinary track: trains
// run through them like any other. A depot stands on the last piece of a track end, in any direction.
// The track and island tiles can't be changed until the station is taken away (`blocks`).
// Planning (where a tap or drag puts a station, and joining) is in stationplan.js, names in
// stationnames.js, the building's place in stationsite.js, longer and shorter in stationsize.js. Money (FT1): a station's price (stationCost) and a depot's are paid when built
// ('money' when the cash isn't there); taking one away gives back MONEY.refund of it.
import { placeBill } from '../stores.js';
import { STATION_CLASSES, MONEY, UPKEEP } from '../data.js';
import { PIECES, DX, DY, opposite } from '../track/bits.js';
import { FLAG } from '../map.js';
import { cellAt, originOf, laneStep, wingTiles, slanting } from './lie.js';
import { stationName, industryOf } from './stationnames.js';
import { planStation, stationCost } from './stationplan.js';
import { planLevelled } from './levelplan.js';
import { relayPrice } from '../build/relay.js';
import { openEnds } from '../build/pieces.js';
import { concTiles } from './terminus.js';
import { pickSite, planSite, siteTiles, claimSite, groundWork } from './stationsite.js';

export const NAME_MAX = 28;

/** Tile of a station's lane at offset o, i tiles along it. */
export const laneTile = (s, o, i) => (s.axis > 1 ? laneCell(s, o, i).slice(0, 2) : s.axis ? [s.x + o, s.y + i] : [s.x + i, s.y + o]);
/** The same with its piece: [x, y, p]. */
export function laneCell(s, o, i) { const [k, c] = originOf(s); return cellAt(s.axis, k + i, c + o * laneStep(s.axis)); }

/**
 * How a station's lanes lie: { lanes: [{ o, side }] in order (side: +1/-1, where the lane's platform is; 0:
 * none, not a station that can be), islands: the offsets of the platforms between lanes 2 tiles apart, bo:
 * the building lane's offset, bside }. A lane next to an island uses it; the outer lanes else have theirs outside.
 */
export function layoutOf(s) {
  const t = [...s.tracks].sort((a, b) => a - b), n = t.length;
  if (n === 1) return { lanes: [{ o: t[0], side: s.side }], islands: [], bo: t[0] + s.side, bside: s.side };
  const lanes = t.map((o, i) => ({ o, side: t[i + 1] - o === 2 ? 1 : o - t[i - 1] === 2 ? -1 : i === 0 ? -1 : i === n - 1 ? 1 : 0 }));
  return { lanes, islands: t.slice(1).filter((o, i) => o - t[i] === 2).map(o => o - 1), bo: s.side > 0 ? t[n - 1] + 1 : t[0] - 1, bside: s.side };
}
/** Does every lane have a platform? */
export const lanesFit = s => layoutOf(s).lanes.every(l => l.side);

/** The building's parts along the station, from its length: 'shelter', 'house', or ends, bays and a door; a grand station's ends in its clock tower. */
export function buildingParts(cls, n) {
  if (cls === 'halt') return ['shelter'];
  if (n === 1) return ['house'];
  if (n === 2) return ['endL', 'endR'];
  const door = (n - 1) >> 1;
  return Array.from({ length: n }, (_, i) => (cls === 'grand' && n > 3 && i === n - 1 ? 'tower' : i === 0 ? 'endL' : i === n - 1 ? 'endR' : i === door ? 'door' : 'bay'));
}

export class Stations {
  /** @param {import('../world.js').World} world */
  constructor(world) {
    this.world = world;
    world.track.taken = (x, y) => this.blocks(x, y);        // for the Route tool's search
    const m = world.map;
    this.w = m.w; this.h = m.h;
    this.list = new Map();           // id -> station { id, name, cls, axis (lie.js), x, y, half, len (pieces of track), side, tracks: [offsets], ind (industry id or -1), own (renamed), site (stationsite.js), conc (the end with a concourse, terminus.js) }
    this.depots = new Map();         // id -> { id, x, y, p (piece), out (side the trains leave through) }
    this.tileOf = new Map();         // tile index -> station id (track, island and concourse tiles)
    this.depotOf = new Map();        // tile index -> depot id
    this.next = 1; this.named = 0;
    this.version = 0;                // goes up with every station that comes, goes or changes
  }

  get track() { return this.world.track; }
  t(x, y) { return y * this.w + x; }
  stationAt(x, y) { return this.list.get(this.tileOf.get(this.t(x, y))) || null; }
  depotAt(x, y) { return this.depots.get(this.depotOf.get(this.t(x, y))) || null; }
  /** Does a station or depot stand on tile (x, y)? (Its track can't be changed.) */
  blocks(x, y) { const t = this.t(x, y); return this.tileOf.has(t) || this.depotOf.has(t); }

  /** Is tile (x, y) plain level track, only piece `axis` (0, 1: along the grid; 2-5: a slanting one), no span over it? */
  straight(x, y, axis) {
    const tr = this.track;
    if (!tr.inside(x, y) || tr.bitsAt(x, y) !== 1 << axis) return false;
    const [a, b] = tr.pieceZ(x, y, axis);
    return a === b;
  }
  /** Track height of a straight tile (quarter levels). */
  zAt(x, y, axis) { return this.track.pieceZ(x, y, axis)[0]; }

  /** The height of station s's rails (s may be a plan; quarter levels). */
  railZ(s) { return this.zAt(...laneCell(s, s.tracks[0], 0)); }

  /** Track tiles of a station (every lane), or of one lane at offset o. */
  tiles(s, o = null) {
    const os = o === null ? s.tracks : [o], out = [];
    for (const k of os) for (let i = 0; i < s.len; i++) out.push(laneTile(s, k, i));
    return out;
  }
  /** Island platform tiles (none unless two lanes lie one tile apart). */
  islandTiles(s) { return layoutOf(s).islands.flatMap(o => this.tiles(s, o)); }

  /** All its tiles that can't be changed: track, islands, concourse. */
  held(s) { return [...this.tiles(s), ...this.islandTiles(s), ...concTiles(s), ...wingTiles(s)]; }

  /** The building: { tiles: [[x, y, part]], side } (stationsite.js), or null when there is no room for one. */
  building(s) {
    if (!s.site) return null;
    if (slanting(s.axis)) return { tiles: siteTiles(s, s.site).map(t => [...t, '']), side: s.site.side, head: 0 };      // its parts: render/slant.js
    const big = s.cls === 'junction' || s.cls === 'grand' ? `${s.cls}.` : '', parts = buildingParts(s.cls, s.site.n).map(p => (p === 'house' ? p : big + p));
    return { tiles: siteTiles(s, s.site).map((t, i) => [...t, parts[i]]), side: s.site.side, head: s.site.head };
  }

  /** Plan and place in one go (tests, console): a tap at (x, y), len tiles if given. */
  add(x, y, len, cls = 'station', separate = false) { return this.build(planStation(this, { x, y, len, cls, separate })); }
  plan(spec) { return this.afford(planLevelled(this, spec)); }
  /** A plan with the price and the goods (bill) it takes; what the company can't pay turns it red ('money', 'wood', 'iron'). */
  afford(p) {
    const { money: m, stores } = this.world;
    if (!p || p.why || !m) return p;
    p = this.priced(p);
    const why = m.can(p.cost) ? stores.short(p.bill) : 'money';
    return why ? { ...p, why } : p;
  }
  /** A plan with its price, goods and the building's place worked out (once). A higher class takes the goods it needs more. */
  priced(p) {
    const { costs } = this.world.money, old = this.list.get(p.id);
    if (!p.bill) {
      const bill = {}, was = old && placeBill(old.cls, costs), now = placeBill(p.result.cls, costs);
      if (!old || old.cls !== p.result.cls) for (const k in now) { const n = now[k] - (was?.[k] || 0); if (n > 0) bill[k] = n; }
      p = { ...p, cost: this.world.money.cost(p.cost), bill };
      if (p.relay) { const r = relayPrice(this.world.builder, p.relay); p.relayCost = r.cost; p.cost += r.cost; for (const k in r.bill) bill[k] = (bill[k] || 0) + r.bill[k]; }
    }
    return p.sited ? p : { ...p, sited: true, result: { ...p.result, site: planSite(p.view || this, p.result, old).site } };
  }
  /** Take a station's or depot's goods, or give the refund's share back. */
  goods(cls, times) { this.world.stores?.take(placeBill(cls, this.world.money.costs * Math.abs(times)), Math.sign(times)); }

  /** Place a station from a plan (stationplan.js). Returns the station, or { why } for a red plan. */
  build(p) {
    if (p?.relay) return { why: p.why || 'notLevel' };          // the builder lays the line level first
    p = this.afford(p);
    if (!p || p.why) return p || { why: 'noTrack' };
    this.world.money?.book('build', -p.cost); if (p.bill) this.world.stores.take(p.bill);
    const r = p.result;
    if (p.id) {
      const s = this.list.get(p.id); this.unput(s);
      Object.assign(s, { cls: r.cls, x: r.x, y: r.y, half: r.half || 0, len: r.len, side: r.side, tracks: [...r.tracks], conc: r.conc || 0 });
      if (s.ind < 0 || p.kind === 'shorten') s.ind = industryOf(this.world, s);
      this.settle(s); this.put(s); return s;
    }
    const s = { id: this.next++, name: '', cls: r.cls, axis: r.axis, x: r.x, y: r.y, half: r.half || 0, len: r.len, side: r.side, tracks: [...r.tracks], ind: -1, own: false, site: null, conc: 0 };
    s.ind = industryOf(this.world, s);
    s.name = stationName(this.world, s, this);
    this.settle(s); this.put(s);
    return s;
  }
  /** Rename a station (the player's own name; empty gives the name back from its place). */
  rename(id, name) {
    const s = this.list.get(id); if (!s) return false;
    const n = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    s.own = !!n; s.name = ''; s.name = n || stationName(this.world, s, this);
    this.changed = true; return true;
  }
  /** Find station s's building its place and level it (s is off the map now); landed: what was there, for undo. */
  settle(s) { const { site, land } = pickSite(this, s); this.landed = groundWork(this, s, site, land); s.site = site; }
  /** The building looks for its place again (tests: another side). */
  resite(s) { this.unput(s); this.settle(s); this.put(s); }
  put(s) {
    this.version++;
    this.list.set(s.id, s);
    for (const [x, y] of this.held(s)) this.tileOf.set(this.t(x, y), s.id);
    claimSite(this, s, true); this.changed = true;
  }
  unput(s) { this.version++; for (const [x, y] of this.held(s)) this.tileOf.delete(this.t(x, y)); claimSite(this, s, false); }
  remove(id) {
    const s = this.list.get(id); if (!s) return false;
    this.world.money?.book('build', this.world.money.cost(stationCost(s) * MONEY.refund)); this.goods(s.cls, -MONEY.refund);
    this.drop(id); return true;
  }
  /** Take a station off the map (no money moves). */
  drop(id) { this.unput(this.list.get(id)); this.list.delete(id); this.changed = true; this.world.orders?.forget(id); }

  /**
   * Plan a depot on tile (x, y): the only piece there, at an open track end.
   * Returns { x, y, p, out } or { why }.
   */
  planDepot(x, y) {
    const tr = this.track, b = tr.bitsAt(x, y);
    if (!b) return { why: 'noTrack' };
    const p = PIECES.findIndex(q => q.bit === b && q.layer === 0);
    if (p < 0) return { why: 'depotPlain' };
    if (this.blocks(x, y)) return { why: 'taken' };
    const [sa, sb] = PIECES[p].sides, g = this.world.graph;
    const open = s => g.point(x, y, s, p).kind === 'end';
    const ea = open(sa), eb = open(sb);
    if (ea === eb) return { why: ea ? 'depotAlone' : 'depotEnd' };
    const { money: m, stores } = this.world, why = m && (m.can(m.cost(MONEY.depot)) ? stores.short(placeBill('depot', m.costs)) : 'money');
    if (why) return { why };
    return { x, y, p, out: ea ? sb : sa };
  }
  /** The open track ends (pieces.js openEnds) where a depot can stand, whatever the cash and goods. */
  depotEnds() {
    return openEnds(this.track, this.world.graph).filter(({ from: [x, y] }) => { const { why } = this.planDepot(x, y); return !why || ['money', 'wood', 'iron'].includes(why); });
  }
  addDepot(x, y) {
    const p = this.planDepot(x, y);
    if (p.why) return p;
    const d = { id: this.next++, ...p, shed: false };
    this.world.money?.book('build', -this.world.money.cost(MONEY.depot)); this.goods('depot', 1);
    this.putDepot(d);
    return d;
  }
  putDepot(d) { this.depots.set(d.id, d); this.depotOf.set(this.t(d.x, d.y), d.id); this.changed = true; this.world.orders?.depotChanged(d.id); }
  dropDepot(id) { const d = this.depots.get(id); if (d) { this.depotOf.delete(this.t(d.x, d.y)); this.depots.delete(id); this.changed = true; this.world.orders?.depotChanged(id); } }
  /** Build the engine shed on a depot (PLAN §48). Returns null, or why not. */
  addShed(id) {
    const d = this.depots.get(id), { money: m, stores } = this.world, bill = placeBill(UPKEEP.shed.bill, m.costs), c = m.cost(UPKEEP.shed.price);
    if (!d || d.shed) return 'taken';
    const why = m.can(c) ? stores.short(bill) : 'money'; if (why) return why;
    m.book('build', -c); stores.take(bill); d.shed = true; return null;
  }
  removeDepot(id) {
    const d = this.depots.get(id); if (!d) return false;
    if (d.shed) { this.world.money.book('build', this.world.money.cost(UPKEEP.shed.price * MONEY.refund)); this.goods(UPKEEP.shed.bill, -MONEY.refund); }
    this.world.money?.book('build', this.world.money.cost(MONEY.depot * MONEY.refund)); this.goods('depot', -MONEY.refund);
    this.dropDepot(id); return true;
  }
  /** The tile a depot's trains leave into. */
  depotExit(d) { return [d.x + DX[d.out], d.y + DY[d.out], opposite(d.out)]; }

  /** Save v21: stations as [id, name, cls, axis, x, y, len, side, tracks, ind, own, site: [a, n, side, stair 0/1, head] | 0 (no room) | null (an older save: looked for on loading), conc, half (since v50, only when 1)]. */
  export() {
    return { next: this.next, named: this.named,
      stations: [...this.list.values()].map(s => [s.id, s.name, s.cls, s.axis, s.x, s.y, s.len, s.side, [...s.tracks], s.ind, s.own ? 1 : 0, s.site ? [s.site.a, s.site.n, s.site.side, s.site.stair ? 1 : 0, s.site.head] : 0, s.conc, ...(s.half ? [1] : [])]),
      depots: [...this.depots.values()].map(d => [d.id, d.x, d.y, d.p, d.out, d.shed ? 1 : 0]) };
  }
  import(o) {
    if (!o) return;
    this.next = o.next; this.named = o.named;
    for (const [id, name, cls, axis, x, y, len, side, tracks, ind, own, at, conc, half = 0] of o.stations) {
      if (!STATION_CLASSES[cls] || !Array.isArray(tracks) || !tracks.length) throw new Error(`station ${id} is damaged`);
      if (![0, 1, 2, 3].includes(axis) || ![0, 1].includes(half) || (axis < 2 && half) || (axis > 1 && (conc || tracks.length > 1)) || ![-1, 0, 1].includes(conc) || (at && !(at.length === 5 && at.every(Number.isInteger) && at[0] >= 0 && at[1] > 0 && at[0] + at[1] <= (at[4] ? Math.max(...tracks) - Math.min(...tracks) + 1 : len) && Math.abs(at[2]) === 1 && (!at[4] || at[4] === conc)))) throw new Error(`station ${id} is damaged`);
      this.put({ id, name, cls, axis, x, y, half, len, side, tracks: [...tracks], ind, own: !!own, site: at ? { a: at[0], n: at[1], side: at[2], stair: !!at[3], head: at[4] } : null, conc });
    }
    for (const [id, x, y, p, out, shed] of o.depots) { this.depots.set(id, { id, x, y, p, out, shed: !!shed }); this.depotOf.set(this.t(x, y), id); }
    // an older save: the buildings stand where they stood, on the land as it was
    for (const [id, , , , , , , , , , , at] of o.stations) if (at === null) { const s = this.list.get(id); this.unput(s); s.site = pickSite(this, s, false).site; this.put(s); }
  }
}
