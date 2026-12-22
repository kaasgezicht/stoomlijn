// Villages as they grow (G1, PLAN §37): which buildings stand on a village's plots at each level
// (data/villages.json), and houses that make way for track. The footprint is the generator's square
// (sim/gen/village.js) and never widens: a higher level fills more of the plots along the lanes and
// puts bigger buildings on them. A building stands level at its tile's highest corner, on a
// foundation, so growing moves no land. Track, stations with `clear` tiles around them, water and
// other buildings stay free. A village grows by what trains bring (PLAN §38): points for its passengers and for
// goods brought to a works nearby; once a day a village with enough of them reaches the next level. The same village, level and surroundings give the same buildings.
import { Rng } from './rng.js';
import { FLAG, GROUND } from './map.js';
import { VILLAGES as C } from './data.js';
import { catchment } from './rail/stationnames.js';
import { siteAll } from './rail/stationsite.js';

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];          // rot -> the way the front door faces
const HOUSE_ID = 1e7;                                      // ids of buildings put up in play: this + the tile
const SHADOW = 3;                                          // tiles a building's shadow reaches
export const CITY = C.levels.length - 1;

/** How far a village has grown: 0 hamlet, 1 village, 2 town, 3 city. */
export const villageLevel = v => v.level || 0;
const tilesOf = (m, o) => { const out = []; for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) out.push((o.y + j) * m.w + o.x + i); return out; };

/** A building of a kind whose front middle is plot (x, y) facing rot; wider and deeper ones reach back and aside. */
function place(id, kind, x, y, rot, v, z, w) {
  const K = C.kinds[kind], [dx, dy] = DIRS[rot], a = K.len - 1, b = K.depth - 1;
  const xs = [x, x - dx * a, x + Math.abs(dy) * b], ys = [y, y - dy * a, y + Math.abs(dx) * b];
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return { id: HOUSE_ID + y0 * w + x0, kind, x: x0, y: y0, w: rot & 1 ? K.depth : K.len, h: rot & 1 ? K.len : K.depth, rot, z, v, site: `v${id}` };
}

const middle = v => [Math.round(v.cx ?? v.x + v.w / 2), Math.round(v.cy ?? v.y + v.h / 2)];

export class Villages {
  /** @param {import('./world.js').World} world */
  constructor(world) { this.world = world; this.changed = new Set(); this.points = new Map(); }          // ids of villages that differ from the generated ones; village id -> growth points

  get list() { return this.world.map.sites?.villages || []; }
  houses(v) { const m = this.world.map, s = `v${v.id}`; return m.objects.filter(o => o.site === s); }

  /** Tiles that stay free for stations: their own (tracks, platforms, building) and `clear` round them; near village v only. */
  reserved(v) {
    const { map: m, stations: st } = this.world, out = new Set(), hit = (x, y) => { for (let j = -C.clear; j <= C.clear; j++) for (let i = -C.clear; i <= C.clear; i++) out.add((y + j) * m.w + x + i); };
    for (let y = v.y - C.clear; y < v.y + v.h + C.clear; y++) for (let x = v.x - C.clear; x < v.x + v.w + C.clear; x++) if (st.blocks(x, y)) hit(x, y);
    for (const s of st.list.values()) for (const [x, y] of siteAll(s, s.site)) hit(x, y);
    return out;
  }

  /** May a village building stand on tile (x, y) of its square? `own`: tiles of the village's houses that will be replaced; kept: see reserved(). */
  free(x, y, own, kept) {
    const { map: m, track } = this.world, t = y * m.w + x, g = m.ground[t];
    if (m.flags[t] & FLAG.water || g === GROUND.lane || g === GROUND.street || track.bitsAt(x, y)) return false;
    if ((m.flags[t] & FLAG.built && !own.has(t)) || kept.has(t)) return false;
    const [lo, hi] = m.tileRange(x, y); return hi - lo <= 1;
  }

  /** The buildings of village v at a level, as things stand now. Changes nothing. */
  plan(v, level) {
    const m = this.world.map, L = C.levels[level], rng = new Rng(`${this.world.seed}/village/${v.id}/${level}`), old = this.houses(v), kept = this.reserved(v);
    const own = new Set(old.flatMap(o => tilesOf(m, o))), used = new Set(), out = [];
    const inside = (x, y) => x >= v.x && y >= v.y && x < v.x + v.w && y < v.y + v.h;
    const put = (kind, x, y, rot, look) => {
      const o = place(v.id, kind, x, y, rot, look, 0, m.w), ts = tilesOf(m, o); let lo = 99, hi = 0;
      for (const t of ts) {
        const tx = t % m.w, ty = (t - tx) / m.w; if (used.has(t) || !inside(tx, ty) || !this.free(tx, ty, own, kept)) return false;
        const [a, b] = m.tileRange(tx, ty); lo = Math.min(lo, a); hi = Math.max(hi, b);
      }
      if (hi - lo > 1) return false;
      o.z = hi; out.push(o); for (const t of ts) used.add(t); return true;
    };
    // the plots, from the middle out; those with a house first of their ring, so a hamlet's places stay built on
    const plots = [];
    for (let k = 0; k < v.plots.length; k += 3) {
      const [x, y, rot] = v.plots.slice(k, k + 3), jitter = rng.next();
      if (this.free(x, y, own, kept)) plots.push({ x, y, rot, d: Math.hypot(x + 0.5 - v.cx, y + 0.5 - v.cy) + jitter - (own.has(y * m.w + x) ? 1.5 : 0) });
    }
    plots.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    for (const o of old) if (C.kinds[o.kind].keep) { out.push({ ...o }); for (const t of tilesOf(m, o)) used.add(t); }      // church and town hall stay
    for (const kind of L.one) if (!out.some(o => o.kind === kind)) plots.some(p => put(kind, p.x, p.y, p.rot, rng.int(C.kinds[kind].looks)));
    const want = Math.max(old.length, Math.round(plots.length * L.fill)), core = want * L.core;
    const pick = mix => { let r = rng.next() * Object.values(mix).reduce((a, b) => a + b, 0); for (const k in mix) if ((r -= mix[k]) < 0) return k; return Object.keys(mix)[0]; };
    let n = 0;
    for (const p of plots) {
      if (n >= want) break;
      const kind = pick(n < core ? L.middle : L.edge), looks = C.kinds[kind].looks, any = rng.int(looks);
      // a terrace is one row: the same look along its street
      if (used.has(p.y * m.w + p.x) || put(kind, p.x, p.y, p.rot, kind === 'terrace' ? ((p.rot & 1 ? p.y : p.x) + p.rot) % looks : any)) n++;
    }
    return out;
  }

  /** Rebuild village v at a level (the undo list ends there: the land under it is another now). */
  grow(v, level) {
    level = Math.max(0, Math.min(CITY, level));
    const m = this.world.map, houses = this.plan(v, level);
    v.level = level; this.set(v, houses);
    if (level >= 2) for (let y = v.y; y < v.y + v.h; y++) for (let x = v.x; x < v.x + v.w; x++) if (m.groundAt(x, y) === GROUND.lane) m.setGround(x, y, GROUND.street);
    this.world.builder.undoList.length = 0;
  }

  /** Points towards the next level, 0-1 (1 for a city). */
  progress(v) { const l = villageLevel(v); return l >= CITY ? 1 : Math.min(1, Math.max(0, ((this.points.get(v.id) || 0) - C.grow[l]) / (C.grow[l + 1] - C.grow[l]))); }
  /** Points a village has at a level. */
  pointsFor(level) { return C.grow[level]; }
  /** Points for a village (or less than 0: a setback, never below 0 in all). Returns by how much they changed. */
  gain(v, n) { const was = this.points.get(v.id) || 0, now = Math.max(0, was + n); this.points.set(v.id, now); return now - was; }
  /** n passengers got on or off at station s, which serves the villages vs. */
  served(s, vs, n) {
    if (n <= 0) return;
    for (const v of vs) { if (this.world.goals.serve(v)) this.world.news.add('first', v.name, middle(v)); this.gain(v, n * this.world.ratings.factor(s) / vs.length); }
  }
  /** t tonnes were brought to industry ind (a works): the nearest village shares in it. */
  goods(ind, t) {
    const i = this.world.map.sites.industries.find(q => q.id === ind); let best = null, bd = C.goodsReach; if (!i) return;
    for (const v of this.list) { const d = Math.hypot(v.cx - i.x - i.w / 2, v.cy - i.y - i.h / 2); if (d < bd) { bd = d; best = v; } }
    if (best) this.gain(best, t * C.goods);
  }
  /** Once a day: who has grown? One level at a time (a village without plots, as in tests, can't). */
  day() {
    for (const v of this.list) {
      const l = villageLevel(v); if (l >= CITY || !v.plots || (this.points.get(v.id) || 0) < C.grow[l + 1]) continue;
      this.grow(v, l + 1); this.world.news.add('grew', v.name, middle(v), l + 1);
    }
  }

  /** Village v has exactly these buildings now. */
  set(v, houses, flags = true) {
    houses = houses.map(o => ({ ...o, id: HOUSE_ID + o.y * this.world.map.w + o.x }));       // the same ids as after loading
    const m = this.world.map, old = this.houses(v), site = `v${v.id}`, now = new Set(houses.flatMap(o => tilesOf(m, o)));
    m.setObjects(m.objects.filter(o => o.site !== site).concat(houses));
    if (flags) {
      for (const t of old.flatMap(o => tilesOf(m, o))) if (!now.has(t)) m.setFlags(t % m.w, Math.floor(t / m.w), m.flags[t] & ~FLAG.built);
      for (const t of now) m.setFlags(t % m.w, Math.floor(t / m.w), (m.flags[t] & ~(FLAG.treeMask | FLAG.kindMask | FLAG.rockMask)) | FLAG.built);
    }
    v.level = villageLevel(v); v.built = houses.reduce((n, o) => n + C.kinds[o.kind].homes, 0);
    this.changed.add(v.id); this.world.stations.version++;                 // passengers are counted anew
    m.changed(v.x - SHADOW, v.y - SHADOW, v.x + v.w + SHADOW, v.y + v.h + SHADOW);
  }

  /** Take houses down for track. Their village likes the stations there less: returns what restore() needs. */
  raze(houses) {
    const out = { houses: houses.map(o => ({ ...o })), cross: [], lost: [] }, by = new Map();
    for (const o of houses) by.set(o.site, [...(by.get(o.site) || []), o]);
    for (const [site, gone] of by) {
      const v = this.list.find(q => `v${q.id}` === site), ids = new Set(gone.map(o => o.id));
      this.set(v, this.houses(v).filter(o => !ids.has(o.id)));
      if (this.points.get(v.id)) out.lost.push([v.id, this.gain(v, -C.setback * gone.length * C.grow[Math.min(CITY, villageLevel(v) + 1)])]);
      for (const s of this.world.stations.list.values()) if (catchment(this.world, s).villages.includes(v)) { const d = this.world.ratings.shift(s.id, -C.anger * gone.length); if (d) out.cross.push([s.id, d]); }
    }
    return out;
  }
  /** Undo raze(). */
  restore({ houses, cross, lost }) {
    for (const [id, d] of lost) this.points.set(id, this.points.get(id) - d);
    for (const v of this.list) { const back = houses.filter(o => o.site === `v${v.id}`); if (back.length) this.set(v, [...this.houses(v), ...back]); }
    for (const [id, d] of cross) this.world.ratings.shift(id, -d);
  }

  /** { list: [[village, level, [x, y, rot, kind, look, z, ...]]] for the villages that changed (x, y: the footprint's corner), points: [[village, points]] }. */
  export() { return { points: [...this.points].sort((a, b) => a[0] - b[0]), list: this.list.filter(v => this.changed.has(v.id)).map(v => [v.id, villageLevel(v), this.houses(v).flatMap(o => [o.x, o.y, o.rot, o.kind, o.v, o.z])]) }; }
  /** The map's edits already carry the houses' flags. */
  import({ list, points }) {
    const m = this.world.map;
    for (const [id, n] of points) { if (!Number.isFinite(n) || n < 0) throw new Error(`the growth of village ${id} is damaged`); if (this.list.some(v => v.id === id)) this.points.set(id, n); }
    for (const [id, level, h] of list) {
      const v = this.list.find(q => q.id === id); if (!v) continue;          // made by an older world generator
      if (!C.levels[level] || !Array.isArray(h) || h.length % 6) throw new Error(`village ${id} is damaged`);
      const houses = [];
      for (let k = 0; k < h.length; k += 6) {
        const [x, y, rot, kind, look, z] = h.slice(k, k + 6), K = C.kinds[kind];
        if (!K || ![x, y, rot, look, z].every(Number.isInteger) || !DIRS[rot] || look < 0 || look >= K.looks || !m.inside(x, y) || !m.inside(x + K.len, y + K.len)) throw new Error(`a house of village ${id} is damaged`);
        houses.push({ id: HOUSE_ID + y * m.w + x, kind, x, y, w: rot & 1 ? K.depth : K.len, h: rot & 1 ? K.len : K.depth, rot, z, v: look, site: `v${id}` });
      }
      v.level = level; this.set(v, houses, false);
    }
  }
}
