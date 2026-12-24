// Animals in the world (B3, PLAN §95): sheep or cows in the farm pastures, hens in the yards, rabbits beside the villages, ducks on
// ponds (or on their ice), deer in clearings by the woods. Drawing only: where an animal is follows from its id and the time alone
// (walk to a spot in its zone, then graze or rest), so nothing is stored or simulated, and
// animals off screen cost nothing. At 1x they are the demo's pixel art, at 2x and 4x models/life/animals.js.
import { C, mul, hash } from './voxel.js';
import { ANIMAL_ART } from '../models/scenery/animals.js';
import { surface } from './trees.js';
import { finestOf } from './life.js';
import { TILE, LEVEL_Z, GROUND, FLAG } from '../sim/map.js';
import { inShade } from './light.js';
import { iceAt, coverAt } from './snow.js';
import { smaller } from './lod.js';

/** A billboard sprite (origin at its feet, depth rising towards the top rows); flip mirrors it. */
export function toSprite(rows, pal, flip) {
  const h = rows.length, w = rows[0].length, col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = rows[y][flip ? w - 1 - x : x];
    if (ch !== '.' && pal[ch]) { col[y * w + x] = C(pal[ch]); dep[y * w + x] = h - y - 0.5; }
  }
  return { w, h, ox: -(w >> 1), oy: -h, col, dep };
}
const SPR = {};
for (const [kind, art] of Object.entries(ANIMAL_ART)) {
  SPR[kind] = {};
  for (const [pose, rows] of Object.entries(art)) if (pose !== 'pal') SPR[kind][pose] = [toSprite(rows, art.pal, false), toSprite(rows, art.pal, true)];
}
// each kind: how fast it goes (units a second), how often it sets out, its shadow at 1x, how it stands at 2x and 4x until the right pose is made
const WAYS = { sheep: [4.5, 12, 6, 'sheep.stand'], rabbit: [16, 5, 4, 'rabbit.sit'], duck: [3.2, 7, 0, 'duck.swim'], cow: [3, 17, 7, 'cow0.stand'], deer: [6, 11, 5, 'doe.stand'], hen: [6, 3.5, 2, 'hen0.stand'] };
const HERDS = 40, WILD = 5;                           // a cell of so many tiles has a herd of deer, if there is a clearing by a wood in it; tiles a side of their ground
const FROZEN = 0.9, HALF = 0.2;                       // so much of the ponds under ice (render/snow.js): ducks walk on it; keep to the open middle

/** Are the 5 x 5 tiles from (x, y) free of water, fields, pastures and farmyards, for rabbits? */
function meadow(map, x, y) {
  if (!map.inside(x, y) || !map.inside(x + 5, y + 5)) return false;
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (map.flagsAt(x + i, y + j) & 1 || OTHER.has(map.groundAt(x + i, y + j))) return false;
  return !(map.sites.farms || []).some(f => x < f.x + f.w && x + 5 > f.x && y < f.y + f.h && y + 5 > f.y);
}
/** Open grass before a wood, for deer: no trees on it nor in front of it, where they would hide it; at least six tiles with trees behind it. */
function clearing(map, x, y) {
  const at = (a, b) => (map.inside(a, b) ? map.flagsAt(a, b) : FLAG.water); if (!map.inside(x + WILD, y + WILD) || map.groundAt(x, y) !== GROUND.grass) return false; let trees = 0;
  for (let j = 0; j < WILD; j++) for (let i = 0; i < WILD; i++) if (at(x + i, y + j) & (FLAG.water | FLAG.treeMask | FLAG.site | FLAG.built)) return false;
  for (let d = 0; d < 5; d++) for (let i = 0; i <= d + 1; i++) for (const [a, b] of [[x + WILD + d, y + WILD + d - i], [x + WILD + d - i, y + WILD + d]]) if (!(at(a, b) & FLAG.water) && at(a, b) & FLAG.treeMask) return false;
  for (let d = -2; d < WILD; d++) for (const [a, b] of [[x + d, y - 1], [x + d, y - 2], [x - 1, y + d], [x - 2, y + d]]) if (!(at(a, b) & FLAG.water) && at(a, b) & FLAG.treeMask) trees++;
  return trees >= 6;
}
const OTHER = new Set([GROUND.water, GROUND.wheat, GROUND.plough, GROUND.yard, GROUND.street]);

/** The herd of deer of a cell of the land, in any of its clearings: a large map has thousands, so they are looked for as they come into view. */
export function deerIn(map, cx, cy) {
  if (hash(cx + 5, cy + 3) >= 0.85) return []; let best = null, most = -1; const X = cx * HERDS, Y = cy * HERDS, by = (map.sites?.villages || []).filter(v => v.cx > X - 22 && v.cx < X + HERDS + 22 && v.cy > Y - 22 && v.cy < Y + HERDS + 22);
  for (let y = Y; y < Y + HERDS; y += 3) for (let x = X; x < X + HERDS; x += 3) { const h = hash(x + 9, y + 17); if (h > most && !by.some(v => Math.hypot(v.cx - x, v.cy - y) < 22) && clearing(map, x, y)) { best = [x, y]; most = h; } }
  if (!best) return []; const [x, y] = best, zone = [x * TILE + 3, y * TILE + 3, (x + WILD) * TILE - 3, (y + WILD) * TILE - 3], first = 1e5 + (cy * 64 + cx) * 8;
  return Array.from({ length: 2 + Math.floor(hash(x, y) * 4) }, (_, k) => ({ kind: 'deer', id: first + k, zone, z: null, ph: hash(first + k, 77), first: k === 0 }));
}

/** Every animal of a map (wild: the deer too): [{ kind, id, zone: [X0, Y0, X1, Y1] (world units), z (level for ducks) }]. */
export function herds(map, wild = true) {
  const out = [], s = map.sites || {}, T = TILE;
  const add = (kind, n, zone, z = null) => { for (let k = 0; k < n; k++) out.push({ kind, id: out.length, zone, z, ph: hash(out.length, 77), first: k === 0 }); };
  for (const [x, y, w, h] of s.pastures || []) add(hash(x + 3, y + 8) < 0.45 ? 'cow' : 'sheep', 3 + Math.floor(hash(x, y) * 3), [x * T + 4, y * T + 4, (x + w) * T - 4, (y + h) * T - 4]);
  for (const [x, y, w, h] of s.ponds || []) add('duck', 2 + Math.floor(hash(y, x) * 3), [x * T + 4, y * T + 4, (x + w) * T - 4, (y + h) * T - 4], map.corner(x, y));
  for (const v of s.villages || []) {                 // a meadow on one side of the village
    const first = Math.floor(hash(v.x, v.y) * 4), at = [0, 1, 2, 3].map(i => (first + i) % 4).map(side => [v.x + [v.w + 1, -6, 2, 2][side], v.y + [2, 2, v.h + 1, -6][side]]).find(([x, y]) => meadow(map, x, y));
    if (!at) continue; const [x, y] = at;
    add('rabbit', 2 + Math.floor(hash(v.y, v.x) * 2), [x * T, y * T, (x + 5) * T, (y + 5) * T]);
  }
  for (const f of s.farms || []) {                    // hens in the yard, before the barn
    const o = (map.objects || []).find(o => o.kind === 'barn' && o.x >= f.x && o.x < f.x + f.w && o.y >= f.y && o.y < f.y + f.h); if (!o) continue;
    const y = o.y > f.y + f.h / 2 ? o.y - 1 : o.y + 1, free = [[o.x, o.y - 1], [o.x + 1, o.y - 1], [o.x, y], [o.x + 1, y]].filter(([a, b]) => map.inside(a, b) && !(map.flagsAt(a, b) & (FLAG.built | FLAG.water))), at = free[Math.floor(hash(o.x, o.y) * free.length)];
    if (at) add('hen', 3 + Math.floor(hash(o.y, o.x) * 4), [at[0] * T + 2, at[1] * T + 2, (at[0] + 1) * T - 2, (at[1] + 1) * T - 2]);
  }
  if (wild) for (let cy = 0; cy * HERDS < map.h; cy++) for (let cx = 0; cx * HERDS < map.w; cx++) out.push(...deerIn(map, cx, cy));
  return out;
}

/** Which sprites a kind goes by: a herd has cows of one colour or the other, one stag, hens brown and white. */
const looks = a => (a.kind === 'cow' ? `cow${hash(a.zone[0], a.zone[1]) < 0.4 ? 1 : 0}` : a.kind === 'deer' ? (a.first ? 'stag' : 'doe') : a.kind === 'hen' ? `hen${a.id % 3 ? 0 : 1}` : a.kind);
const FEEDS = { sheep: 'graze', cow: 'graze', deer: 'graze', hen: 'peck' };

/** Where animal a is at time t (seconds), ice: how much of the ponds is frozen: { X, Y, lift (units above the ground), spr (1x), name (for 2x and 4x), th }. */
export function animalAt(a, t, ice = 0) {
  const [SPEED, P] = WAYS[a.kind], tt = t + a.ph * P * 9, k = Math.floor(tt / P), f = tt - k * P, afloat = a.kind === 'duck' && ice < FROZEN; let [x0, y0, x1, y1] = a.zone;
  if (afloat && ice > HALF) { const x = (x1 - x0) / 3.2, y = (y1 - y0) / 3.2; x0 += x; x1 -= x; y0 += y; y1 -= y; }
  const spot = j => [x0 + hash(a.id * 7 + 1, j) * (x1 - x0), y0 + hash(a.id * 7 + 2, j) * (y1 - y0)];
  const [ax, ay] = spot(k - 1), [bx, by] = spot(k), d = Math.hypot(bx - ax, by - ay);
  const walk = Math.max(0.01, d / Math.max(SPEED, d / (P * 0.6)));
  const moving = f < walk, u = Math.min(1, f / walk), X = ax + (bx - ax) * u, Y = ay + (by - ay) * u;
  const left = (bx - ax) - (by - ay) < 0 ? 1 : 0, look = looks(a);
  let pose, lift = 0, name;
  if (a.kind === 'rabbit') { pose = moving ? 'hop' : 'sit'; if (moving) lift = Math.round(Math.abs(Math.sin(Math.PI * f / 0.34)) * 3); name = `rabbit.${pose}`; }
  else if (afloat) { pose = 'swim'; lift = Math.sin(tt * 2.4 + a.ph * 9) > 0.6 ? 1 : 0; name = !moving && Math.sin(tt * 1.1 + a.ph * 31) > 0.7 ? 'duck.dip' : 'duck.swim'; }
  else {
    const pace = a.kind === 'hen' || a.kind === 'duck' ? 7 : 4, up = a.kind === 'deer' ? 0.1 : a.kind === 'hen' ? 0.2 : -0.6;      // how often it lifts its head
    pose = moving ? ((Math.floor(tt * pace) & 1) ? 'walk' : 'stand') : a.kind === 'cow' && hash(a.id, k) > 0.6 ? 'lie' : FEEDS[a.kind] && Math.sin(tt * (a.kind === 'hen' ? 5 : 0.7) + a.ph * 9) > up ? FEEDS[a.kind] : 'stand';
    name = moving ? `${look}.${['walk0', 'stand', 'walk1', 'stand'][Math.floor(tt * pace) & 3]}` : `${look}.${pose}`;
  }
  return { X, Y, lift, spr: SPR[look][pose][left], name, th: Math.atan2(by - ay, bx - ax) };
}

/** Is it out? Cows stay in the barn while snow lies, hens by night. */
export const isOut = (kind, stage, hour) => !(kind === 'cow' && coverAt(stage) > 0) && !(kind === 'hen' && hour !== null && (hour < 5.5 || hour > 20.5));

export class Animals {
  constructor(map) { this.map = map; this.list = herds(map, false); this.wild = new Map(); this.stage = undefined; this.hour = null; this.gone = new Map(); map.onChange(() => this.gone.clear()); }      // (`fine` in draw: render/finesprites.js, for 2x and 4x)

  /** Ground height (world units) under a point. */
  groundZ(X, Y) {
    const m = this.map, tx = Math.min(m.w - 1, Math.max(0, Math.floor(X / TILE))), ty = Math.min(m.h - 1, Math.max(0, Math.floor(Y / TILE)));
    const [n, e, s, w] = m.tileCorners(tx, ty);
    return surface(n, e, s, w, X / TILE - tx, Y / TILE - ty) * LEVEL_Z;
  }

  /** Those whose ground may be in a view of W x H world pixels at (ox, oy): what people keep, and the deer of the cells there. */
  * around(ox, oy, W, H) {
    yield* this.list; const c = HERDS * TILE, m = this.map, l = ox - 60, r = ox + W + 60, t = oy - 60, b = oy + H + 300, cell = (v, n) => Math.max(0, Math.min(Math.ceil(n / HERDS) - 1, Math.floor(v / c)));
    for (let y = cell(t - r / 2, m.h), y1 = cell(b - l / 2, m.h); y <= y1; y++) for (let x = cell(t + l / 2, m.w), x1 = cell(b + r / 2, m.w); x <= x1; x++) { const at = y * 4096 + x; let d = this.wild.get(at); if (!d) this.wild.set(at, d = deerIn(m, x, y)); yield* d; }
  }

  /** The animals about where one looks. */
  inEar(cam) { return cam.isMap ? [] : [...this.around(cam.x - 320, cam.y - 260, 640, 260)].filter(a => this.there(a)); }

  /** Is it there now? Not if it is in its barn, nor where the player has laid a railway through its ground. */
  there(a) {
    if (!isOut(a.kind, this.stage, this.hour)) return false; if (a.kind !== 'deer' && a.kind !== 'rabbit') return true;
    let g = this.gone.get(a.zone); if (g === undefined) { const [x0, y0, x1, y1] = a.zone.map(v => Math.floor(v / TILE)), T = this.map.track; g = false; if (T) for (let y = y0; y <= y1 && !g; y++) for (let x = x0; x <= x1; x++) if (T.bitsAt(x, y)) { g = true; break; } this.gone.set(a.zone, g); }
    return !g;
  }

  /** How many may be in a view (world px). */
  near(ox, oy, W, H) { let n = 0; for (const a of this.around(ox, oy, W, H)) { const [x0, y0, x1, y1] = a.zone; const x = (x0 + x1 - y0 - y1) / 2 - ox, y = (x0 + x1 + y0 + y1) / 4 - oy; if (x > -120 && x < W + 120 && y > -60 && y < H + 300 && this.there(a)) n++; } return n; }

  /** Draw the animals that fall in the frame (origin ox, oy in its own pixels of k units; m pixels a unit when closer than 1x). Returns how many. */
  draw(frame, ox, oy, t, m = 1, fine = null, mask = null, k = 1) {
    const { FB, FD } = frame, W = frame.W / m * k, H = frame.H / m * k, ice = iceAt(this.stage); ox *= k; oy *= k;
    let drawn = 0;
    for (const a of this.around(ox, oy, W, H)) {
      const [x0, y0, x1, y1] = a.zone, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const sx0 = cx - cy - ox, sy0 = (cx + cy) / 2 - oy;                 // quick test at level 0, with room for hills
      if (sx0 < -120 || sx0 > W + 120 || sy0 < -60 || sy0 > H + 300 || !this.there(a)) continue;
      const p = animalAt(a, t, ice), Z = a.z !== null ? a.z * LEVEL_Z : this.groundZ(p.X, p.Y);
      const sx = p.X - p.Y - ox, sy = (p.X + p.Y) / 2 - Z - oy;
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      if (k > 1) { frame.comp(smaller(p.spr, k), sx / k, sy / k, p.X + p.Y + Z + 1.5); drawn++; continue; }
      const swims = p.name === 'duck.swim' || p.name === 'duck.dip', q = m > 1 && fine ? finestOf(fine, [p.name, WAYS[a.kind][3]], p.th, m) : null;
      if (q) {
        const u = m / q.S, x = sx * m, y = sy * m, d = p.X + p.Y + Z; if (!swims) frame.shadow(q.ground, x, y, Z, m, oy, inShade, mask, u);
        frame.compUp(q.spr, x, y - p.lift * m * (swims ? 0.4 : 1), d + 1.5, u); drawn++; continue;
      }
      const rx = a.kind === 'duck' && !swims ? 3 : WAYS[a.kind][2];
      if (rx) {                                                           // a soft shadow on the ground under it
        const D = p.X + p.Y + Z, gx = Math.round((sx + 1.5) * m), gy = Math.round((sy + 0.25) * m), h = m > 1 ? 1.5 * m : 1, w = rx * m;
        for (let dy = -h; dy <= h; dy++) for (let dx = -w; dx <= w; dx++) {
          if (m > 1 ? (dx / w) ** 2 + (dy / h) ** 2 > 1 : dy && Math.abs(dx) >= rx) continue;
          const X = gx + dx, Y = gy + dy;
          if (X < 0 || Y < 0 || X >= frame.W || Y >= frame.H) continue;
          const q = Y * frame.W + X;
          if (Math.abs(FD[q] - D) < 6) FB[q] = mul(FB[q], 0.66, 0.7, 0.84);
        }
      }
      frame.compUp(p.spr, sx * m, (sy - p.lift) * m, p.X + p.Y + Z + 1.5, m);
      drawn++;
    }
    return drawn;
  }
}
