// The farms at work (PLAN §79): for every farm in sight what its fields look like now and where its machines are. All of it follows from
// the map and the tick (plan.js), so nothing is stored, and farms out of sight cost nothing. The world view asks for the moment (update),
// lays the ground into its frame (lay) and takes the machines with its other sprites (sprites); the smoke goes to render/steam.js (puffs).
import { TILE, CHUNK, LEVEL_Z } from '../../sim/map.js';
import { planFarm, tripsOf, tripsInPieces, crewsAt, workOn, sweepOf, sweepInPieces, sizeOf, JOBS } from './plan.js';
import { along, smoothPath } from './ground.js';
import { season, cellOf, rutOf, roughOf, STEPS } from './cover.js';
import { Patch } from './patch.js';
import { onCell, snowNow } from '../snow.js';
import { surface } from '../trees.js';
import { CHIMNEY } from '../../models/farm/engine.js';
import { STACK } from '../../models/farm/combine.js';
import { DETAILED, detailOf } from '../../models/detailed.js';

const ENGINE_STACK = [CHIMNEY[0], 0, CHIMNEY[1]], COMBINE_STACK = [STACK[0], 0.4, STACK[1]];
const BUDGET = 2.5, PLAN = 1, KEEP = 24 * 1048576;                                         // ms a frame for fields that change as a whole and for farms new in sight; bytes of fields kept
const now = () => (typeof performance === 'undefined' ? 0 : performance.now());

/** The order in which the cells of a way of driving are done. */
const orders = new WeakMap();
export const orderOf = sw => { let o = orders.get(sw); if (!o) {
  const at = v => Math.round(v * 2) + 1, { when } = sw; let top = 0; for (const v of when) top = Math.max(top, at(v)); const n = new Uint32Array(top + 2); o = new Uint32Array(when.length);      // they are half units along the way: so many to each, and all in their place
  for (const v of when) n[at(v) + 1]++; for (let i = 1; i < n.length; i++) n[i] += n[i - 1]; when.forEach((v, c) => { o[n[at(v)]++] = c; }); orders.set(sw, o);
} return o; };

class Field {
  constructor(map, f, q) {
    this.f = f; this.q = q; this.patch = new Patch(map, f.ground.x + q.x, f.ground.y + q.y, q.w, q.h, true); this.key = null; this.version = 0; this.busy = false; this.fill = -1;
    const [l, w] = sizeOf(q); this.sw = Object.fromEntries(JOBS.map(j => [j.kind, sweepOf(l, w, j.wide)])); this.l = l * 2; this.w = w * 2; this.seen = {};
  }
  /** A cell of a way of driving -> column and row in the field's grid. */
  place(c) { let a = c % this.l, b = Math.floor(c / this.l); const { q } = this; if (q.fa) a = this.l - 1 - a; if (q.fc) b = this.w - 1 - b; return q.along ? [b, a] : [a, b]; }
  /** Bring it to a tick for pictures of S pixels a unit. until: when to stop working on it. */
  update(tick, S, until) {
    const w = workOn(this.f, this.q, tick), key = `${w.corn} ${Math.floor(tick / 36000)} ${Math.floor(w.month * STEPS)} ${snowNow()}`, p = this.patch.pic(S), P = this.patch; let changed = false;
    this.busy = Object.values(w.did).some(v => v >= 0 && v < Infinity);
    if (key !== this.key) { if (now() > until) return false; this.s = season(w.corn, w.month); this.snow = snowNow(); this.key = key; this.did = w.did; this.fill = 0; }
    if (this.fill >= 0) {                                                        // the season has moved on: every cell anew, as many a frame as there is time for; the picture stays the old one until then
      const n = this.l * this.w; do for (let c = this.fill, e = this.fill = Math.min(n, c + 1000); c < e; c++) { const [x, y] = this.place(c), k = y * P.nx + x; P.set(k, x, y, onCell(cellOf(c, x, y, this.did, this.sw, this.s), P.X + x / 2, P.Y + y / 2, this.snow)); } while (this.fill < n && now() < until);
      if (this.fill < n) return false; this.fill = -1; this.seen = {}; for (const [k, v] of Object.entries(this.did)) this.seen[k] = this.count(k, v);
      for (const q of P.pics.values()) q.row = 0; this.version++;
    } else {
      this.did = w.did;
      for (const [k, v] of Object.entries(w.did)) {
        const n = this.count(k, v), o = orderOf(this.sw[k]); if (n <= (this.seen[k] || 0)) continue; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
        for (let i = this.seen[k] || 0; i < n; i++) { const c = o[i], [x, y] = this.place(c); P.set(y * P.nx + x, x, y, onCell(cellOf(c, x, y, w.did, this.sw, this.s), P.X + x / 2, P.Y + y / 2, this.snow)); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        this.seen[k] = n; for (const q of P.pics.values()) if (q === p) P.repaint(q, x0, Math.max(0, y0 - 1), Math.min(P.nx - 1, x1 + 4), y1); else q.row = 0; changed = true;
      }
    }
    if (p.row < p.h) { const was = p.row; do { P.paint(p, 0, p.row, p.w, p.row + 8); p.row += 8; } while (p.row < p.h && now() < until); changed = p.row > was; if (changed) this.version++; }
    return changed;
  }
  count(k, v) { const o = orderOf(this.sw[k]), when = this.sw[k].when; if (v < 0) return 0; let a = 0, b = o.length; while (a < b) { const m = (a + b) >> 1; if (when[o[m]] < v) a = m + 1; else b = m; } return a; }
}

export class Farms {
  constructor(map) {
    this.map = map; this.farms = new Map(); this.shown = []; this.sig = ''; this.tick = 0; this.waiting = 0; this.now = 0; this.off = false;
    map.onChange((x0, y0, x1, y1) => { for (const [id, f] of this.farms) { const g = f.farm; if (g.x < (x1 + 1) * CHUNK && g.x + g.w >= x0 * CHUNK && g.y < (y1 + 1) * CHUNK && g.y + g.h >= y0 * CHUNK) this.farms.delete(id); else if (g.x < (x1 + 2) * CHUNK && g.x + g.w >= (x0 - 1) * CHUNK && g.y < (y1 + 2) * CHUNK && g.y + g.h >= (y0 - 1) * CHUNK) for (const p of f.lanes) p.stale = true; } });      // (a hill close by may shade it otherwise now)
  }
  /** Farms that may show in a rectangle of the world in full-size pixels. */
  inView(x0, y0, x1, y1) {
    return (this.map.sites?.farms || []).filter(f => { const X = f.x * TILE, Y = f.y * TILE, W = f.w * TILE, H = f.h * TILE, z = this.map.corner(f.x + 4, f.y + 4) * LEVEL_Z; return X + W - Y > x0 && X - Y - H < x1 && (X + Y + W + H) / 2 - z + 24 > y0 && (X + Y) / 2 - z - 40 < y1; });
  }
  /** A farm, worked out whole. */
  get(farm) { const f = this.start(farm); while (f.work) this.more(f); return f; }
  start(farm) { let f = this.farms.get(farm.id); if (!f) { f = { farm, plan: null, fields: [], lanes: [], used: 0 }; f.work = this.steps(f); this.farms.set(farm.id, f); } return f; }
  /** The next piece of the work on it: some milliseconds in all, so in pieces, between which a frame can pass. */
  more(f) { if (f.work.next().done) f.work = null; }
  *steps(f) {
    const plan = planFarm(this.map, f.farm); if (!plan) return; yield;
    for (const odd of [0, 1]) yield* tripsInPieces(plan, odd);
    for (const q of plan.fields) for (const j of JOBS) { yield* sweepInPieces(...sizeOf(q), j.wide); orderOf(sweepOf(...sizeOf(q), j.wide)); yield; }
    const fields = []; for (const q of plan.fields) { const v = new Field(this.map, plan, q); fields.push(v); yield; yield* v.patch.shape(this.map, q.w, q.h); }
    const lanes = yield* lanesOf(this.map, plan); f.lanes = lanes; f.fields = fields; f.plan = plan;
  }
  /** Bring what lies in view [x0, y0, x1, y1] (full-size pixels) to a tick, for S pixels a unit. Returns whether the picture changes. */
  update(tick, view, S) {
    if (this.off) { const had = this.shown.length > 0; this.shown = []; this.sig = 'off'; return had; }
    this.tick = tick; this.S = S; const beat = S < 1 ? 8 : S === 1 ? 3 : 1, ground = Math.floor(tick / beat) * beat;        // a changed field means composing the picture again: less often where less shows
    this.now++; const begin = now(), until = begin + BUDGET, was = this.sig; let changed = false; this.shown = []; this.waiting = 0;
    for (const farm of this.inView(...view)) {
      const f = this.start(farm); f.used = this.now; if (f.work && now() < begin + PLAN) do this.more(f); while (f.work && now() < begin + PLAN);
      if (f.work) { this.waiting++; continue; } this.shown.push(f);
      for (const q of f.fields) { const c = q.update(ground, S, until); if (c && q.busy) changed = true; if (q.fill >= 0 || q.key === null || q.patch.pic(S).row < q.patch.pic(S).h) this.waiting++; }
      for (const p of f.lanes) { if (p.stale) { p.stale = false; p.shadeBy(this.map); } const c = p.pic(S); if (c.row < c.h) { p.paint(c, 0, 0, c.w, c.h); c.row = c.h; } }
    }
    this.sig = this.shown.map(f => `${f.farm.id}${f.fields.map(q => `:${q.version}${q.busy ? 'b' : ''}`).join('')}`).join(); this.trim();
    return changed || was !== this.sig;
  }
  trim() {
    if (this.now % 30) return; const size = f => [...f.fields.map(q => q.patch), ...f.lanes].reduce((n, p) => n + p.bytes, 0); let all = 0; for (const f of this.farms.values()) all += size(f); this.bytes = all;
    for (const f of [...this.farms.values()].sort((a, b) => a.used - b.used)) {
      if (f.used === this.now) { for (const p of [...f.fields.map(q => q.patch), ...f.lanes]) for (const S of p.pics.keys()) if (S !== this.S && all > KEEP) { all -= p.pics.get(S).m.length * 5; p.pics.delete(S); } continue; }
      if (all <= KEEP) break; all -= size(f); this.farms.delete(f.farm.id);
    }
  }
  /** Lay the ground into a frame whose corner is pixel (ox, oy) at this scale. which: 'still' (nobody at work there), 'busy' or 'all'. */
  lay(frame, ox, oy, which = 'all', done = null) {
    for (const f of this.shown) {
      if (which !== 'busy') for (const p of f.lanes) p.lay(frame, p.pic(this.S), ox, oy, done);
      for (const q of f.fields) if (which === 'all' || q.busy === (which === 'busy')) q.patch.lay(frame, q.patch.pic(this.S), ox, oy, done);
    }
  }
  /** The machines in sight as the world view takes its sprites (atlas: render/atlas.js, res: pixels a unit of the frame, cam: for what is made ahead). */
  sprites(atlas, res, cam = null) {
    const out = []; if (!atlas || this.off) return out;
    for (const f of this.shown) for (const m of f.crew = this.machines(f)) {
      const ph = m.name === 'farm.engine' ? m.run / (2 * Math.PI * 4 / 12) : m.name === 'farm.combine' ? m.run / (2 * Math.PI * 3.4 / 6) : m.load ? Math.min(0.99, m.load) : 0, name = m.straw ? 'farm.straw' : m.name, base = { name, spr: atlas.sprite(name, m.th, ph), X: m.X, Y: m.Y, Z: m.Z };
      const n = detailOf(name, ph), { made: four, fine, two } = atlas.close.shown(n, m.th, res), q = four || two; if (cam?.middle(m.X, m.Y, m.Z)) atlas.close.ahead(n, m.th, res); if (!q) { out.push(base); continue; }
      out.push({ ...base, made: four, fine, gear: () => DETAILED[n].gear(m.run), cast: { ground: q.ground, over: [-4, 6], S: four ? 4 : 2, X: m.X, Y: m.Y, Z: m.Z } });
    }
    return out;
  }
  /** Smoke, dust and chaff of the machines in sight for dt seconds, as render/steam.js takes its puffs; R: random numbers. */
  puffs(dt, R) {
    const out = [], stood = this.tick === this.puffed && !this.posing; this.puffed = this.tick; if (stood) return out;      // the game is paused (posing: a scene that holds the moment)
    for (const f of this.shown) for (const m of f.crew || []) {
      const { crew } = m, big = m.name === 'farm.combine', c = Math.cos(m.th), s = Math.sin(m.th), put = (x, y, z, p) => out.push({ X: m.X + c * x - s * y, Y: m.Y + s * x + c * y, Z: m.Z + z, ...p }), often = n => R() < dt * n; if (!crew.moving) continue;
      if (m.name === 'farm.engine' && often(crew.working ? 5 : 3.5)) put(...ENGINE_STACK, { kind: 'smoke', vz: 9, vx: 3, life: 1.5 + R(), r: 1.2 + R() * 0.8, grow: 2.6 });
      if (big && often(5)) put(...COMBINE_STACK, { kind: 'smoke', vz: 9, vx: 3, life: 1.5 + R(), r: 1.3 + R() * 0.8, grow: 2.8 });
      if (!crew.working) continue; const kind = crew.trip.job.kind;
      if (big) { if (often(14)) put(-12 - R() * 3, (R() - 0.5) * 5, 5 + R() * 2, { kind: 'dust', vx: -c * 5 + (R() - 0.5) * 9, vy: -s * 5 + (R() - 0.5) * 9, vz: 3 + R() * 4, life: 0.5 + R() * 0.3, r: 0.5 }); if (often(4)) put(13, (R() - 0.5) * 14, 2, { kind: 'chaff', vz: 3, vx: 2, life: 0.9 + R() * 0.5, r: 1, grow: 2 }); }
      else if (m.name !== 'farm.engine' && often(kind === 'plough' || kind === 'sow' ? 4 : 2.5)) put(-7, (R() - 0.5) * 12, 0.8, { kind: kind === 'plough' || kind === 'sow' ? 'earth' : 'chaff', vz: 2.5, vx: 1.5, life: 0.9 + R() * 0.6, r: 0.8 + R() * 0.5, grow: 1.8 });
    }
    return out;
  }
  /** The traction engines and combines in sight that are under way, for the ear. */
  running() { return this.shown.flatMap(f => (f.crew || []).filter(m => m.crew.moving && (m.name === 'farm.engine' || m.name === 'farm.combine'))); }
  groundZ(X, Y) { const m = this.map, x = Math.max(0, Math.min(m.w - 1, Math.floor(X / TILE))), y = Math.max(0, Math.min(m.h - 1, Math.floor(Y / TILE))); return surface(...m.tileCorners(x, y), X / TILE - x, Y / TILE - y) * LEVEL_Z; }
  /** Where a crew's machines are: [{ name, X, Y, Z, th, run (how far it has rolled), load, crew }], the engine first. */
  machines(f) {
    const out = [], X0 = f.farm.x * TILE, Y0 = f.farm.y * TILE; if (!f.plan) return out;
    for (const c of crewsAt(f.plan, this.tick)) {
      const r = c.trip || { path: f.plan.rest?.[c.stand] || ((f.plan.rest ||= [])[c.stand] = restOf(f.plan.stands[c.stand])), s: 0 }, s = c.trip ? c.s : r.path.length;
      const on = (name, back, half, extra = {}) => {                             // `back` behind the engine's middle, resting on the way `half` before and behind its own
        const a = along(r.path, s - back + half), b = along(r.path, s - back - half), X = X0 + (a[0] + b[0]) / 2, Y = Y0 + (a[1] + b[1]) / 2, za = this.groundZ(X0 + a[0], Y0 + a[1]), zb = this.groundZ(X0 + b[0], Y0 + b[1]); out.push({ name, X, Y, Z: (za + zb) / 2, th: Math.atan2(a[1] - b[1], a[0] - b[0]), run: s, crew: c, farm: f, ...extra });
      };
      if (c.combine) on('farm.combine', 0, 5); else { on('farm.engine', 0, 4); if (c.trip?.job.tool) on(c.trip.job.tool, c.trip.job.tool === 'farm.cart' ? 19 : 16, 3, c.trip.job.tool === 'farm.cart' ? { load: c.load, straw: c.trip.job.kind === 'straw' } : {}); }
    }
    return out;
  }
}
/** A stand's own end, for a machine that has not been out. */
const restOf = home => smoothPath(home, 0, 0.5);

/** The lanes the wheels have worn outside the fields: a patch for each tile. */
function* lanesOf(map, plan) {
  const g = plan.ground, seen = new Set(), W = g.w * TILE * 2, H = g.h * TILE * 2, near = new Float32Array(W * H).fill(99), used = new Set(), tiles = new Map();      // near: how far each cell lies from the middle of a way
  for (const odd of [0, 1]) for (const r of tripsOf(plan, odd)) {
    const k = `${r.field.id} ${r.stand}`; if (r.done || seen.has(k)) continue; seen.add(k); const p = r.path;
    for (let i = 1; i < p.n; i++) {
      if (i % 150 === 0) yield;
      if (i * p.step > r.s1 + 6 && i * p.step < r.s2 - 6) continue; const dx = p.x[i] - p.x[i - 1], dy = p.y[i] - p.y[i - 1], l = Math.hypot(dx, dy) || 1;
      for (let v = -6; v <= 6; v += 0.5) { const x = Math.floor((p.x[i] - dy / l * v) * 2), y = Math.floor((p.y[i] + dx / l * v) * 2), a = Math.abs(v); if (x < 0 || y < 0 || x >= W || y >= H) continue; const q = y * W + x; if (a < near[q]) { near[q] = a; used.add((y >> 5) * g.w + (x >> 5)); } }
    }
    yield;
  }
  for (const t of used) {
    const tx = t % g.w, ty = (t - tx) / g.w; if (!g.pass(tx, ty) || plan.fields.some(q => tx >= q.x && ty >= q.y && tx < q.x + q.w && ty < q.y + q.h)) continue; const p = new Patch(map, g.x + tx, g.y + ty, 1, 1); tiles.set(`${tx} ${ty}`, p);
    for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const x = tx * 32 + i, y = ty * 32 + j, d = near[y * W + x], v = d < 99 && rutOf(d, x, y); if (v) p.set(j * p.nx + i, i, j, v); }
    yield;
  }
  for (const p of tiles.values()) { p.shadeBy(map); yield; }
  for (const [x, y] of g.spare) { const p = new Patch(map, g.x + x, g.y + y, 1, 1); for (let j = 0; j < p.ny; j++) for (let i = 0; i < p.nx; i++) p.set(j * p.nx + i, i, j, roughOf(p.tx * 32 + i, p.ty * 32 + j)); tiles.set(`${x} ${y}`, p); yield; }
  return [...tiles.values()];
}
