// The wood stations' machinery in the world (PLAN §23), as sprites for the depth compositor: the
// runway rails along the station, the travelling bridge where the crane stands now, its trolley
// (the drum turns while it hoists), the hoist ropes down to the grab (drawn here, as long as they
// are), the grab opening and closing, the bundle it carries, the log piles in the yard, and the
// bundles on the timber wagons. Drawing only: the pose comes from world.gantry (between steps by
// alpha), the piles from the yard's stock, the wagon loads from the train's loads.
import { TILE } from '../sim/map.js';
import { CARGO, STOCK } from '../sim/data.js';
import { WOOD_TYPES } from '../sim/rail/industries.js';
import { slotsOf, pileOf } from '../sim/rail/gantry.js';
import { FRONT_Y, TROLLEY_Z, BUNDLE_H, DECK_Z, backY } from '../models/wood/gantry.js';
import { MILL, TRIP, millPose } from '../models/wood/mill.js';
import { landAt } from './ghost.js';
import { C } from './voxel.js';

export const TH = axis => (axis ? 3 * Math.PI / 2 : 0);                  // the model's +y (camera side) to the station's front
const ROPE_X = 1.4, ROPE_TOP = TROLLEY_Z + 0.9, ROPE_BOTTOM = BUNDLE_H + 6.6;
const ROPE = C('#2a2622'), ROPE_LIT = C('#5a5248');                // wire rope, a glint every fourth pixel

const ropes = new Map();
/** A hoist rope h pixels long as a billboard sprite (each pixel's depth is its height). */
export function rope(h) {
  h = Math.max(1, Math.round(h));
  let s = ropes.get(h);
  if (!s) {
    const col = new Uint32Array(h), dep = new Float32Array(h);
    for (let y = 0; y < h; y++) { col[y] = (y & 3) === 1 ? ROPE_LIT : ROPE; dep[y] = h - y - 0.5; }
    s = { w: 1, h, ox: 0, oy: -h, col, dep };
    ropes.set(h, s);
  }
  return s;
}

/** A station-like frame for an industry's track row: { axis, x, y, len } (for piles with no station). */
function rowOf(site) {
  const [x0, y0, x1, y1] = site.track, axis = y0 === y1 ? 0 : 1;
  return { axis, x: Math.min(x0, x1), y: Math.min(y0, y1), len: Math.abs(axis ? y1 - y0 : x1 - x0) + 1 };
}

/** World point of (a along, c across towards the yard) in frame s. */
export const at = (s, a, c) => (s.axis ? [(s.x + 0.5 - c) * TILE, (s.y + a) * TILE] : [(s.x + a) * TILE, (s.y + 0.5 - c) * TILE]);

/**
 * Every wood sprite: add(name, th, X, Y, Z, phase) for atlas sprites, raw(spr, X, Y, Z) for the ropes.
 * cars(train) gives a train's cars as drawn now (render/trains.js carsOf); near(X, Y, Z): worth drawing?
 */
export function woodSprites(world, alpha, add, raw, cars, near = () => true) {
  const ind = world.industries, sites = world.map.sites.industries || [], byInd = new Map();
  for (const s of world.stations.list.values()) if (s.cls === 'wood') byInd.set(s.ind, s);
  for (const site of sites) {
    const i = WOOD_TYPES.includes(site.type) && ind.get(site.id); if (!i) continue;
    if (site.type === 'sawmill') mill(world, site, i, alpha, add, near);
    const s = byInd.get(site.id), f = s || rowOf(site), th = TH(f.axis);
    const base = s ? world.track.pieceZ(s.x, s.y, s.axis)[0] * 2 : null;
    const n = ind.bundles(i), slots = slotsOf(world, f, i);
    slots.forEach((p, k) => {
      const m = pileOf(n, k); if (!m) return;
      const [X, Y] = at(f, p.a, p.c), Z = base ?? landAt(world.map, X, Y);
      for (let j = 0; j < m; j++) add('load.bundle', th + (((k * 7 + j * 3) % 5) - 2) * 0.02, X, Y, Z + j * BUNDLE_H);
    });
    if (s) crane(world, s, i, base, th, alpha, add, raw);
  }
  for (const t of world.trains.list.values()) {
    const loads = world.gantry.loads.get(t.id); if (!loads) continue;
    const cs = cars(t), nl = cs.length - t.wagons.length;
    loads.forEach((l, wi) => {
      if (STOCK.wagons[t.wagons[wi]].cargo !== 'wood') return;
      const c = cs[nl + wi], m = Math.round(l.t / CARGO.bundle); if (!c || !m) return;
      for (let j = 0; j < m; j++) add('load.bundle', c.th, c.X, c.Y, c.Z + DECK_Z + j * BUNDLE_H);
    });
  }
}

const trips = new WeakMap();
/** How far a sawmill's carriage is on its trip (0..1; 0: it stands ready). A trip begun is finished, then it goes on only while the mill saws. */
export function tripOf(world, ind, alpha = 0) {
  let all = trips.get(world); if (!all) trips.set(world, all = new Map());
  const t = world.tick + alpha, n = Math.floor(t / TRIP), on = all.get(ind.id);
  if (!on || on.n !== n) all.set(ind.id, { n, run: world.industries.sawing(ind) });
  return all.get(ind.id).run ? t / TRIP - n : 0;
}
/** World point of a site-frame point (models/bulk/layout.js) of an industry site. */
export function siteFrame(site) {
  const cx = (site.x + site.w / 2) * TILE, cy = (site.y + site.h / 2) * TILE;
  return site.rot ? (x, y) => [cx + y, cy - x] : (x, y) => [cx + x, cy + y];
}
/** The log carriage, its trunk and the saw. */
function mill(world, site, ind, alpha, add, near) {
  const pos = siteFrame(site), [cx, cy] = pos(0, 0), Z = landAt(world.map, cx, cy); if (!near(cx, cy, Z)) return;
  const th = TH(site.rot ? 1 : 0), p = tripOf(world, ind, alpha), q = millPose(p), put = (name, x, y, z, ph = 0) => add(name, th, ...pos(x, y), Z + z, ph);
  put('mill.carriage', q.x, MILL.y, 0.9); if (q.log) put('mill.trunk', q.log[0], q.log[1], q.log[2] + 0.9);
  put('mill.saw', MILL.saw.x, MILL.saw.y, MILL.saw.z, p > 0 ? Math.floor((world.tick + alpha) * 1.7 % 4) / 4 : 0);
}

/** The runway, bridge, trolley, ropes, grab and carried bundle of wood station s. */
function crane(world, s, ind, base, th, alpha, add, raw) {
  const rows = CARGO[ind.type].rows, c0 = -FRONT_Y / TILE, c1 = -backY(rows) / TILE, plusEnd = s.axis ? 0 : s.len - 1;
  for (let i = 0; i < s.len; i++) for (const c of [c0, c1]) {
    const [X, Y] = at(s, i + 0.5, c), end = i === 0 || i === s.len - 1;
    add(end ? 'gantry.railEnd' : 'gantry.rail', end && i !== plusEnd ? th + Math.PI : th, X, Y, base);
  }
  const p = world.gantry.pose(s.id, alpha) || { a: s.len / 2, c: 1, z: 31, g: 0, carry: false };
  const [BX, BY] = at(s, p.a, 0), [X, Y] = at(s, p.a, p.c);
  add(`gantry.bridge${rows}`, th, BX, BY, base);
  const drum = p.z / 3 - Math.floor(p.z / 3);
  add('gantry.trolley', th, X, Y, base, Math.floor(drum * 4) / 4);
  add('gantry.grab', th, X, Y, base + p.z, Math.round(p.g * 3) / 4);
  if (p.carry) add('load.bundle', th, X, Y, base + p.z);
  const len = ROPE_TOP - p.z - ROPE_BOTTOM;
  if (len > 0) for (const dx of [-ROPE_X, ROPE_X]) {
    const ox = s.axis ? 0 : dx, oy = s.axis ? -dx : 0;            // model x runs along the station
    raw(rope(len), X + ox, Y + oy, base + p.z + ROPE_BOTTOM);
  }
}
