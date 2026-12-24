// Smoke from the chimneys of houses (PLAN §95): in the morning and the evening, in winter all day, in summer from the kitchens only. The pots are
// found in the buildings' own recipes, so the smoke leaves where a chimney is. Goes to render/steam.js, like the smoke of the farms.
import { BUILDINGS } from '../models/sites/index.js';
import { thingsOf } from './objects.js';
import { landAt, toScreen } from './ghost.js';
import { hash } from './voxel.js';
import { TILE } from '../sim/map.js';

const HOMES = new Set(['cottage', 'house', 'inn', 'terrace', 'shop', 'block', 'farmhouse', 'townhall']), MOST = 16, tops = new Map();
/** The highest chimney pot of a building, [x, y, z] in its own frame, or null. */
export function potOf(kind, v, dress) {
  const key = `${kind}/${v}/${dress}`; if (tops.has(key)) return tops.get(key); let best = null;
  for (const { b, m, f } of BUILDINGS[kind](v, 1, dress)) if (m === 'crest' && f && b[3] - b[0] < 1.2 && b[4] - b[1] < 1.2 && b[5] - b[2] > 1 && (!best || b[5] > best[2])) best = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, b[5]];
  tops.set(key, best); return best;
}
/** Which part of the houses has a fire lit at an hour (null: day) and a step of the year. */
export function lit(hour, stage = 8) { const h = hour ?? 12, cold = stage >= 16 || stage <= 1 ? 1 : stage >= 14 || stage <= 3 ? 0.6 : 0.25, meal = (h > 5.8 && h < 9) || (h > 16.5 && h < 21.5) ? 0.45 : 0; return h < 5.4 || h > 22.8 ? cold * 0.3 : Math.min(1, cold * 0.75 + meal); }

export class Hearths {
  constructor() { this.list = []; this.at = -1; }
  /** The chimneys in sight: looked for twice a second. */
  find(map, cam, now) {
    if (now - this.at < 0.5 && now >= this.at && map === this.map) return this.list; this.at = now; this.map = map; this.list = [];
    if (cam.isMap || cam.vis < 0.4) return this.list; const ax = (cam.y + cam.x / 2) / TILE, ay = (cam.y - cam.x / 2) / TILE, far = Math.ceil((cam.W / 2 + cam.H) / cam.vis / 2 / TILE) + 8;
    for (const o of map.objectsIn(Math.max(0, Math.floor(ax - far)), Math.max(0, Math.floor(ay - far)), Math.min(map.w - 1, Math.ceil(ax + far)), Math.min(map.h - 1, Math.ceil(ay + far)))) {
      if (!HOMES.has(o.kind)) continue; const [th] = thingsOf(o, () => 0), p = potOf(th.kind, th.v, th.dress); if (!p) continue; const c = [1, 0, -1, 0][th.rot], s = [0, 1, 0, -1][th.rot], X = th.X + p[0] * c - p[1] * s, Y = th.Y + p[0] * s + p[1] * c, Z = th.Z + p[2], [x, y] = toScreen(cam, X, Y, Z);
      if (x > -40 && y > -40 && x < cam.W + 40 && y < cam.H + 80) this.list.push({ X, Y, Z, who: hash(o.x * 3 + 1, o.y * 5 + 2) });
    }
    return this.list;
  }
  /** Puffs for dt seconds; R: random numbers. */
  puffs(map, cam, dt, R, hour, stage, now) {
    const on = this.find(map, cam, now).filter(q => q.who < lit(hour, stage)), few = Math.min(1, MOST / Math.max(1, on.length)), out = [];
    for (const { X, Y, Z } of on) if (R() < dt * 3 * few) out.push({ kind: 'hearth', X, Y, Z, vz: 6 + R() * 2, vx: 1.2, life: 2.6 + R() * 1.4, r: 0.55 + R() * 0.3, grow: 1.3 });
    return out;
  }
}
