// Coal and iron in the world (PLAN §3, §25), as sprites for the depth compositor. Drawing only:
// everything is read from the simulation, so it looks the same whenever you look.
// - A mine's cycle follows `prog` (one tub each): the empty tub comes back, the cage takes it down
//   and brings a full one up (the winding wheels turn with it; at the iron mine it climbs out of the
//   adit instead), the tub runs to the bunker and tips.
// - A mine's station: the gallery with its belt, the chute carriage where the machine stands, the
//   spout as far down as it is, coal or iron falling while it pours.
// - A factory: the pit under the track, the conveyor of what is being unloaded, a stockpile each for
//   coal and iron, and while it is in blast the skip running up, the fire, and the iron tapped at the end.
// - The loads in the hopper wagons.
import { TILE } from '../sim/map.js';
import { CARGO, STOCK } from '../sim/data.js';
import { TICKS_PER_DAY } from '../sim/clock.js';
import { baysOf, bayCap, bayFill } from '../sim/rail/bays.js';
import { MINES } from '../sim/rail/industries.js';
import { MINE, WORKS, GALLERY, TUB_Z, WHEEL_Z, TRACK_Y } from '../models/bulk/layout.js';
import { TIPS } from '../models/bulk/mine.js';
import { TUBE_LEN } from '../models/bulk/loading.js';
import { TH, at } from './gantry.js';
import { rope, stream } from './machines.js';
import { siteFrame } from './woodwork.js';
import { landAt } from './ghost.js';

const lerp = (a, b, f) => a + (b - a) * f, part = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const ease = f => f * f * (3 - 2 * f), frac = v => v - Math.floor(v);
const CAGE_LOW = -14, SPOKE = 5.6 * Math.PI / 3, PIT_Y = 16.5;
/** Parts of a mine's cycle: tub back, cage down, cage up, tub out, tipping from the last one on. */
const CYCLE = [0.25, 0.4, 0.6, 0.85];

/** add(name, th, X, Y, Z, phase) for atlas sprites, raw(f, X, Y, Z) for what falls (render/machines.js); cars(train) as drawn now; near(X, Y, Z): worth drawing? */
export function bulkSprites(world, alpha, add, raw, cars, near) {
  const byInd = new Map(), t = world.tick + alpha;
  for (const s of world.stations.list.values()) if (s.cls === 'bulk') byInd.set(s.ind, s);
  for (const site of world.map.sites.industries || []) {
    const mine = MINES[site.type], ind = (mine || site.type === 'factory') && world.industries.get(site.id); if (!ind) continue;
    const pos = siteFrame(site), [cx, cy] = pos(0, 0), Z = landAt(world.map, cx, cy);
    if (!near(cx, cy, Z)) continue;
    const th = TH(site.rot ? 1 : 0), c = CARGO[site.type], put = (name, x, y, z, ph = 0, h = z) => add(name, th, ...pos(x, y), Z + z, ph, h);
    const dp = mine ? c.make / c.skip / TICKS_PER_DAY : 1 / c.heat, p = ind.prog > 0 ? Math.max(0, ind.prog - (1 - alpha) * dp) : 0;
    const s = byInd.get(site.id), m = s && world.bulk.machines.get(s.id), base = s ? world.track.pieceZ(s.x, s.y, s.axis)[0] * 2 : Z;
    if (mine) {
      winding(MINE[site.type], site.type, mine, p, put, (spr, x, y, z) => raw(spr, ...pos(x, y), Z + z));
      if (s) loading(world, s, m, mine, alpha, t, base, th, add, raw, pos, MINE[site.type].bunker);
    } else works(world, s, m, ind, p, t, put, base, th, add, alpha, raw);
  }
  for (const tr of world.trains.list.values()) {
    const loads = world.gantry.loads.get(tr.id); if (!loads?.some(l => l.k)) continue;
    const cs = cars(tr), nl = cs.length - tr.wagons.length;
    loads.forEach((l, wi) => {
      const spec = STOCK.wagons[tr.wagons[wi]], q = cs[nl + wi];
      if (spec.cargo !== 'bulk' || !q) return; const bays = baysOf(spec);
      bays.forEach((o, b) => { const f = bayFill(spec, l.t, b); if (f * bayCap(spec) > 0.3) add(`load.${bays.length > 1 ? 'big.' : ''}${l.k}`, q.th, q.X + Math.cos(q.th) * o * TILE, q.Y + Math.sin(q.th) * o * TILE, q.Z, Math.min(3, Math.floor(f * 3.999)) / 4); });
    });
  }
}

/** Wheels, rope, cage and tub of a mine at p (0..1) of its cycle. */
function winding(g, type, kind, p, put, raw) {
  const { x: sx, y: sy } = g.shaft, x1 = g.bunker.x0, [a, b, c, d] = CYCLE, shaft = type === 'coalmine';
  const zAt = x => (shaft ? TUB_Z : lerp(g.rise, TUB_Z, part(x, sx + 3, x1 + 3)));
  if (shaft) {
    const down = p < b ? ease(part(p, a, b)) : 1 - ease(part(p, b, c)), z = lerp(TUB_Z, CAGE_LOW, down);
    const ph = frac(z / SPOKE);
    put('mine.wheel', sx, sy - 2.6, WHEEL_Z, ph); put('mine.wheel', sx, sy + 2.6, WHEEL_Z, (1 - ph) % 1);
    if (z > -7) {
      put('mine.cage', sx, sy, z);
      if (p > a && p < c) put(p < b ? 'mine.tub' : `mine.tub.${kind}`, sx, sy, z + 0.8);
    }
    const foot = Math.max(3, z + 8.4); raw(rope(WHEEL_Z - 5 - foot), sx, sy, foot);
  }
  if (p > a && p < c) return;                                            // underground, or in the cage
  const q = part(p, d, 1), out = p >= c, x = out ? lerp(sx, x1, ease(part(p, c, d))) : lerp(x1, sx, ease(part(p, 0, a)));
  // it tips smoothly, stays over while it empties, and comes back
  const lean = p < d ? 0 : ease(q < 0.5 ? part(q, 0, 0.3) : 1 - part(q, 0.7, 1)), tip = lean > 0.03 ? (1 + Math.max(1, Math.round(lean * (TIPS - 2)))) / TIPS : 0, run = !shaft && x < x1 - 1 && x > sx + 4 ? 1 / TIPS : 0;
  put(out && q < 0.5 ? `mine.tub.${kind}` : 'mine.tub', x, sy, zAt(x), tip || run);
  if (q > 0.25 && q < 0.75) raw(stream(kind, 5, q * 4), x1 + 6, sy, TUB_Z - 4);
}

/** The loading gallery of a mine's station s, its chute carriage and the falling coal or iron. */
function loading(world, s, m, kind, alpha, t, base, th, add, raw, pos, bunker) {
  for (let i = 0; i < s.len; i++) add(`bulk.gallery.${kind}`, th, ...at(s, i + 0.5, 0), base);
  add('bulk.feeder', th, ...pos((bunker.x0 + bunker.x1) / 2, TRACK_Y + GALLERY.y), base);
  const a = m ? lerp(m.pa, m.a, alpha) : s.len / 2, z = m ? lerp(m.pz, m.z, alpha) : 0, [X, Y] = at(s, a, 0);
  add('bulk.carriage', th, X, Y, base);
  const zb = lerp(GALLERY.spoutUp, GALLERY.spoutDown, z), slip = (GALLERY.spoutTop - TUBE_LEN - zb) / 2; for (let k = 0; k < 3; k++) add(`bulk.tube${k}`, th, X, Y, base + GALLERY.spoutTop - k * slip, 0, null);
  if (!m?.f) return;
  const tr = world.trains.list.get(m.train), l = tr && world.gantry.loadsOf(tr)[m.wi]; if (!l) return;
  const top = 9 + 6 * bayFill(STOCK.wagons[tr.wagons[m.wi]], l.t, m.bay);       // the heap rises to meet it
  if (GALLERY.spoutDown - top > 1) raw(stream(kind, GALLERY.spoutDown - top + 1, t * 0.25, 2.4), X, Y, base + top);
}

/** A factory: pit and conveyors (with a station), stockpiles, and the furnace at p (0..1) of its heat. */
function works(world, s, m, ind, p, t, put, base, th, add, alpha, raw) {
  const cap = world.industries.cap(ind), f = WORKS.furnace, k = WORKS.skip;
  const tr = m?.f && world.trains.list.get(m.train), now = tr ? world.gantry.loadsOf(tr)[m.wi]?.k : null;
  if (s) for (let i = 0; i < s.len; i++) add('bulk.pit', th, ...at(s, i + 0.5, 0), base);
  const open = s && m?.train && m.wi >= 0 ? lerp(m.pz, m.z, alpha) : 0;                          // the doors of the wagon over the pit, and what runs out
  if (open > 0.05) add('bulk.doors', th, ...at(s, m.a, 0), base, Math.min(7, Math.round(open * 7)) / 8, null);
  if (now) for (const d of [-2.8, 2.8]) raw(stream(now, 5, t * 0.25), ...at(s, m.a + d / TILE, -8 / TILE), base);
  for (const [kind, have] of [['coal', ind.stock], ['iron', ind.iron]]) {
    const q = WORKS.piles[kind];
    if (s) { put('works.conveyor', q.x, PIT_Y, 0); put(`works.belt.${kind}`, q.x, PIT_Y, 0, now === kind ? t * 0.12 : 0, null); }
    if (have > 0.5) put(`works.pile.${kind}`, q.x, q.y, 0, Math.min(7, Math.floor(have / cap * 7.999)) / 8);
  }
  const trip = p * 3, u = frac(trip), h = ind.prog > 0 ? ease(u < 0.5 ? part(u, 0, 0.42) : 1 - part(u, 0.58, 1)) : 0;   // three skips a heat
  put(u < 0.5 && ind.prog > 0 ? `works.skip.${Math.floor(trip) ? 'iron' : 'coal'}` : 'works.skip', lerp(k.x0, k.x1, h), f.y, lerp(k.z0, k.z1, h) + 0.5);
  if (!(ind.prog > 0)) return;
  put('works.flame', f.x, f.y, WORKS.throat - 4, t * 0.13, null);
  if (p > 0.72) put('works.tap', f.x, f.y + 10, 0, t * 0.1);
}
