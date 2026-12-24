// People in the lanes of the villages (PLAN §95): each comes out of a door, walks a way through the lanes and goes back in. Drawing only: the
// way follows from the village, their number, how many times they went out before, and the clock. Few in the evening and in rain, none by night.
import { hash } from './voxel.js';
import { figure, KINDS } from './people.js';
import { surface } from './trees.js';
import { TILE, LEVEL_Z, GROUND, FLAG } from '../sim/map.js';
import { lightHour } from '../sim/clock.js';
import { weatherAt } from '../sim/weather.js';

const SPEED = 8, ROUND = 60, FAR = 14, SIDE = 4.6, MOST = 28;      // units a second; seconds between two outings; tiles walked before turning back; how far off the middle; most people
const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** The lanes of a village one can walk on, as they are now: { tiles: Set of y * w + x, doors: [tile] } (tiles beside a building). */
export function lanesOf(world, v) {
  const m = world.map, T = world.track, tiles = new Set(), doors = [];
  for (let y = v.y; y < v.y + v.h; y++) for (let x = v.x; x < v.x + v.w; x++) if (m.inside(x, y) && (m.groundAt(x, y) === GROUND.lane || m.groundAt(x, y) === GROUND.street) && !(m.flagsAt(x, y) & (FLAG.built | FLAG.water)) && !T.bitsAt(x, y)) tiles.add(y * m.w + x);
  for (const t of tiles) if (D.some(([a, b]) => m.inside(t % m.w + a, Math.floor(t / m.w) + b) && m.flagsAt(t % m.w + a, Math.floor(t / m.w) + b) & FLAG.built)) doors.push(t);
  return { tiles, doors };
}

/** The way person i takes when going out for the r-th time: [tile, ...] from their door. */
export function wayOf({ tiles, doors }, w, i, r) {
  if (!doors.length) return []; const q = i * 131 + r * 17, way = [doors[Math.floor(hash(q, 3) * doors.length)]]; let from = -1;
  for (let k = 0; k < FAR; k++) { const t = way[way.length - 1], on = [0, 1, 2, 3].filter(d => tiles.has(t + D[d][0] + D[d][1] * w) && d !== (from + 2) % 4); if (!on.length) break; const straight = from >= 0 && on.includes(from) && hash(q + k, 5) < 0.6; from = straight ? from : on[Math.floor(hash(q + k, 6) * on.length)]; way.push(t + D[from][0] + D[from][1] * w); }
  return way;
}

/** Where someone is s units along a way there and back: { X, Y, th }, or null when home. They keep to their left, so two who meet pass. */
export function along(way, w, s) {
  const n = way.length - 1, all = 2 * n * TILE; if (n < 1 || s < 0 || s >= all) return null;
  const back = s >= n * TILE, u = (back ? all - s : s) / TILE, k = Math.min(n - 1, Math.floor(u)), f = u - k, at = t => [(t % w + 0.5) * TILE, (Math.floor(t / w) + 0.5) * TILE], [ax, ay] = at(way[k]), [bx, by] = at(way[k + 1]), g = back ? -1 : 1, dx = (bx - ax) / TILE * g, dy = (by - ay) / TILE * g;
  // the side they walk on turns with the way: half of the turn on either side of the corner
  const turn = (i, j) => { if (i < 0 || j >= way.length) return null; const [p, q] = at(way[i]), [r, o] = at(way[j]); return [(r - p) / TILE * g, (o - q) / TILE * g]; }, next = f > 0.5 ? turn(k + 1, k + 2) : turn(k - 1, k), z = Math.abs(f - 0.5); let ox = dy, oy = -dx;
  if (next) { ox += (next[1] - dy) * z; oy += (-next[0] + dx) * z; }
  return { X: ax + (bx - ax) * f + ox * SIDE, Y: ay + (by - ay) * f + oy * SIDE, th: Math.atan2(dy, dx) };
}

/** How many of the people are about at a step of the clock (0..1). */
export function busy(seed, tick) { const h = lightHour(tick), day = Math.max(0, Math.min(1, (h - 5.8) / 1.6, (22.6 - h) / 3.2)), w = weatherAt(seed, tick); return day * (1 - 0.65 * Math.max(w.rain, w.snow * 0.7)); }

const kept = new WeakMap();
/** Everyone in the lanes as sprites: add(figure, X, Y, Z). near(X, Y, Z, tiles): is that in sight? ticks: the clock, with its fraction. */
export function villagerSprites(world, near, ticks, add) {
  const m = world.map, t = ticks / 10; let mem = kept.get(m); if (!mem) { kept.set(m, mem = new Map()); m.onChange(() => mem.clear()); }
  for (const v of m.sites.villages || []) {
    if (!near(v.cx * TILE, v.cy * TILE, m.corner(v.cx, v.cy) * LEVEL_Z, v.w)) continue;
    let l = mem.get(v.id); if (!l || ticks - l.at > 600 || ticks < l.at) mem.set(v.id, l = { ...lanesOf(world, v), at: ticks, ways: new Map() }); if (!l.doors.length) continue;
    const n = Math.min(MOST, 8 + Math.floor((v.built || 0) * 0.6));
    for (let i = 0; i < n; i++) {
      const id = v.id * 64 + i, q = t + hash(id, 1) * ROUND, r = Math.floor(q / ROUND), out = (q - r * ROUND); if ((i + 0.5) / n > busy(world.seed, Math.max(0, (r * ROUND - hash(id, 1) * ROUND) * 10))) continue;
      const key = `${i},${r}`; let way = l.ways.get(key); if (!way) l.ways.set(key, way = wayOf(l, m.w, id, r)); const speed = SPEED * (0.8 + hash(id, 2) * 0.35), p = along(way, m.w, out * speed); if (!p) continue;
      const x = Math.floor(p.X / TILE), y = Math.floor(p.Y / TILE); if (!m.inside(x, y)) continue;
      add(figure(Math.floor(hash(id, 4) * KINDS), p.th, out * speed / 9), p.X, p.Y, surface(...m.tileCorners(x, y), p.X / TILE - x, p.Y / TILE - y) * LEVEL_Z);
    }
  }
}
