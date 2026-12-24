// Animals in the world (B3): sheep in the farm pastures, rabbits beside the villages, ducks on
// ponds. Drawing only: where an animal is follows from its id and the time alone
// (walk to a spot in its zone, then graze or rest), so nothing is stored or simulated, and
// animals off screen cost nothing. At 1x they are the demo's pixel art, at 2x and 4x models/life/animals.js.
import { C, mul, hash } from './voxel.js';
import { ANIMAL_ART } from '../models/scenery/animals.js';
import { surface } from './trees.js';
import { finestOf } from './life.js';
import { TILE, LEVEL_Z, GROUND } from '../sim/map.js';
import { inShade } from './light.js';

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
const SPEED = { sheep: 4.5, rabbit: 16, duck: 3.2 }, PERIOD = { sheep: 12, rabbit: 5, duck: 7 };
const STILL = { sheep: 'sheep.stand', rabbit: 'rabbit.sit', duck: 'duck.swim' };
const SHADOW = { sheep: 6, rabbit: 4, duck: 0 };

/** Are the 5 x 5 tiles from (x, y) free of water, fields, pastures and farmyards, for rabbits? */
function meadow(map, x, y) {
  if (!map.inside(x, y) || !map.inside(x + 5, y + 5)) return false;
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (map.flagsAt(x + i, y + j) & 1 || OTHER.has(map.groundAt(x + i, y + j))) return false;
  return !(map.sites.farms || []).some(f => x < f.x + f.w && x + 5 > f.x && y < f.y + f.h && y + 5 > f.y);
}
const OTHER = new Set([GROUND.water, GROUND.wheat, GROUND.plough, GROUND.yard, GROUND.street]);

/** Every animal of a map: [{ kind, id, zone: [X0, Y0, X1, Y1] (world units), z (level for ducks) }]. */
export function herds(map) {
  const out = [], s = map.sites || {}, T = TILE;
  const add = (kind, n, zone, z = null) => { for (let k = 0; k < n; k++) out.push({ kind, id: out.length, zone, z, ph: hash(out.length, 77) }); };
  for (const [x, y, w, h] of s.pastures || []) add('sheep', 3 + Math.floor(hash(x, y) * 3), [x * T + 4, y * T + 4, (x + w) * T - 4, (y + h) * T - 4]);
  for (const [x, y, w, h] of s.ponds || []) add('duck', 2 + Math.floor(hash(y, x) * 3), [x * T + 4, y * T + 4, (x + w) * T - 4, (y + h) * T - 4], map.corner(x, y));
  for (const v of s.villages || []) {                 // a meadow on one side of the village
    const first = Math.floor(hash(v.x, v.y) * 4), at = [0, 1, 2, 3].map(i => (first + i) % 4).map(side => [v.x + [v.w + 1, -6, 2, 2][side], v.y + [2, 2, v.h + 1, -6][side]]).find(([x, y]) => meadow(map, x, y));
    if (!at) continue; const [x, y] = at;
    add('rabbit', 2 + Math.floor(hash(v.y, v.x) * 2), [x * T, y * T, (x + 5) * T, (y + 5) * T]);
  }
  return out;
}

/** Where animal a is at time t (seconds): { X, Y, lift (units above the ground), spr (1x), name (for 2x and 4x), th }. */
export function animalAt(a, t) {
  const P = PERIOD[a.kind], tt = t + a.ph * P * 9, k = Math.floor(tt / P), f = tt - k * P, [x0, y0, x1, y1] = a.zone;
  const spot = j => [x0 + hash(a.id * 7 + 1, j) * (x1 - x0), y0 + hash(a.id * 7 + 2, j) * (y1 - y0)];
  const [ax, ay] = spot(k - 1), [bx, by] = spot(k), d = Math.hypot(bx - ax, by - ay);
  const walk = Math.max(0.01, d / Math.max(SPEED[a.kind], d / (P * 0.6)));
  const moving = f < walk, u = Math.min(1, f / walk), X = ax + (bx - ax) * u, Y = ay + (by - ay) * u;
  const left = (bx - ax) - (by - ay) < 0 ? 1 : 0;
  let pose, lift = 0, name;
  if (a.kind === 'sheep') pose = moving ? ((Math.floor(tt * 4) & 1) ? 'walk' : 'stand') : (Math.sin(tt * 0.7 + a.ph * 9) > -0.6 ? 'graze' : 'stand');
  else if (a.kind === 'rabbit') { pose = moving ? 'hop' : 'sit'; if (moving) lift = Math.round(Math.abs(Math.sin(Math.PI * f / 0.34)) * 3); }
  else { pose = 'swim'; lift = Math.sin(tt * 2.4 + a.ph * 9) > 0.6 ? 1 : 0; }
  if (a.kind === 'sheep') name = moving ? ['sheep.walk0', 'sheep.stand', 'sheep.walk1', 'sheep.stand'][Math.floor(tt * 4) & 3] : `sheep.${pose}`;
  else name = a.kind === 'rabbit' ? `rabbit.${pose}` : !moving && Math.sin(tt * 1.1 + a.ph * 31) > 0.7 ? 'duck.dip' : 'duck.swim';
  return { X, Y, lift, spr: SPR[a.kind][pose][left], name, th: Math.atan2(by - ay, bx - ax) };
}

export class Animals {
  constructor(map) { this.map = map; this.list = herds(map); }      // (`fine` in draw: render/finesprites.js, for 2x and 4x)

  /** Ground height (world units) under a point. */
  groundZ(X, Y) {
    const m = this.map, tx = Math.min(m.w - 1, Math.max(0, Math.floor(X / TILE))), ty = Math.min(m.h - 1, Math.max(0, Math.floor(Y / TILE)));
    const [n, e, s, w] = m.tileCorners(tx, ty);
    return surface(n, e, s, w, X / TILE - tx, Y / TILE - ty) * LEVEL_Z;
  }

  /** How many may be in a view (world px). */
  near(ox, oy, W, H) { let n = 0; for (const { zone: [x0, y0, x1, y1] } of this.list) { const x = (x0 + x1 - y0 - y1) / 2 - ox, y = (x0 + x1 + y0 + y1) / 4 - oy; if (x > -120 && x < W + 120 && y > -60 && y < H + 300) n++; } return n; }

  /** Draw the animals that fall in the frame (origin ox, oy in world px; m pixels a unit, not zoomed out). Returns how many. */
  draw(frame, ox, oy, t, m = 1, fine = null, mask = null) {
    const { FB, FD } = frame, W = frame.W / m, H = frame.H / m;
    let drawn = 0;
    for (const a of this.list) {
      const [x0, y0, x1, y1] = a.zone, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const sx0 = cx - cy - ox, sy0 = (cx + cy) / 2 - oy;                 // quick test at level 0, with room for hills
      if (sx0 < -120 || sx0 > W + 120 || sy0 < -60 || sy0 > H + 300) continue;
      const p = animalAt(a, t), Z = a.z !== null ? a.z * LEVEL_Z : this.groundZ(p.X, p.Y);
      const sx = p.X - p.Y - ox, sy = (p.X + p.Y) / 2 - Z - oy;
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      const q = m > 1 && fine ? finestOf(fine, [p.name, STILL[a.kind]], p.th, m) : null;
      if (q) {
        const u = m / q.S, x = sx * m, y = sy * m, d = p.X + p.Y + Z; if (a.kind !== 'duck') frame.shadow(q.ground, x, y, Z, m, oy, inShade, mask, u);
        frame.compUp(q.spr, x, y - p.lift * m * (a.kind === 'duck' ? 0.4 : 1), d + 1.5, u); drawn++; continue;
      }
      const rx = SHADOW[a.kind];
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
