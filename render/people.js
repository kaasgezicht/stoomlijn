// Passengers in the world (FT1): the waiting crowd as little people on the platforms (billboards
// composited with depth, full size only), and the fares a train is paid ("+£240") rising over it
// in the pixel font. Drawing only: who stands where follows from the station and a person's
// number, so nothing is stored; people getting off and on walk between doors and platform; the crowd shows up to PER_TILE people a platform tile.
import { toSprite } from './animals.js';
import { hash } from './voxel.js';
import { KINDS, dressOf } from '../models/life/people.js';
import { PEOPLE_ART, PEOPLE_COLOURS as PC } from '../models/scenery/people.js';
import { layoutOf } from '../sim/rail/stations.js';
import { stairsOf } from './walkers.js';
import { MONEY } from '../sim/data.js';
import { TILE } from '../sim/map.js';
import { frameOf, partAngle, slanting } from '../sim/rail/lie.js';
import { textWidth, glyphAt } from './font.js';
import { toScreen } from './ghost.js';

export const PER_TILE = 4;
export { KINDS };
export const PLATFORM_TOP = 3.4, ACROSS = 6.2;      // world units: platform height and its middle from the track
const EVERY_S = 0.6, WALK_S = 1.4, WALK = 12;              // at the doors: someone every so often, their walk (s, world units)
const POP_S = 4, POP_RISE = 30;                           // pop-up: game seconds shown, world units risen

/** Person kind k: { stand, step } × [facing right, left]. */
export const SPR = Array.from({ length: KINDS }, (_, k) => {
  const { lady, hat, flower, dress, coat, trousers } = dressOf(k);
  const pal = lady ? { h: PC.hat[hat], f: PC.flower[flower], s: PC.skin, d: PC.dress[dress], l: PC.white } : { h: PC.hat[hat], s: PC.skin, c: PC.coat[coat], w: PC.white, t: PC.trousers[trousers] };
  const art = PEOPLE_ART[lady ? 'lady' : 'man'];
  return { stand: [toSprite(art.stand, pal, false), toSprite(art.stand, pal, true)], step: [toSprite(art.step, pal, false), toSprite(art.step, pal, true)] };
});

/** Person k looking along th (radians in the world), step (0..1) of a walk or null: what `add` below gets, for render/life.js. */
export function figure(k, th, step = null) { if (step !== null) step -= Math.floor(step); return { k, th, step, spr: SPR[k][step !== null && step % 0.5 >= 0.25 ? 'step' : 'stand'][Math.cos(th) - Math.sin(th) >= 0 ? 0 : 1] }; }

/**
 * The waiting crowd of station s as sprites: add(figure, X, Y, Z). n: how many wait; t: seconds
 * (now and then someone looks the other way).
 */
export function crowdSprites(world, s, n, t, add) {
  const st = world.stations, { lanes, islands } = layoutOf(s), stairs = stairsOf(s), show = Math.min(n, PER_TILE * s.len * lanes.length);
  if (slanting(s.axis)) return slantCrowd(world, s, n, t, add);
  for (let k = 0; k < show; k++) {
    const r = j => hash(s.id * 977 + k, j), lane = lanes[k % lanes.length], tiles = st.tiles(s, lane.o);
    const [x, y] = tiles[Math.floor(r(1) * tiles.length) % tiles.length];
    const isl = islands.includes(lane.o + lane.side), along = (r(2) - 0.5) * 13, across = lane.side * (isl ? 5.2 + r(3) * 9 : ACROSS + (r(3) - 0.5) * 2.2);      // on an island up to its middle
    if (stairs && Math.abs(across) > (isl ? 13 : 0)) { const u = (s.axis ? y - s.y : x - s.x) * TILE + 8 + along; if (u > stairs[0] && u < stairs[1]) continue; }
    const X = (x + 0.5) * TILE + (s.axis ? across : along), Y = (y + 0.5) * TILE + (s.axis ? along : across);
    const Z = world.track.pieceZ(x, y, s.axis)[0] * 2 + PLATFORM_TOP;
    const looks = r(6) < 0.45 ? (s.axis ? (lane.side > 0 ? 2 : 0) : lane.side > 0 ? 3 : 1) : Math.floor(r(7) * 4), away = Math.sin(t * 0.25 + r(5) * 40) > 0.9 ? 1 : 0;      // nearly half of them at the track
    add(figure(Math.floor(r(4) * KINDS) % KINDS, (looks + away) * Math.PI / 2), X, Y, Z);
  }
}

/** People at the doors of a train at such a platform. */
function slantDoors(world, s, tr, b, cars, alpha, add) {
  const { A, L, at } = frameOf(s), [ox, oy] = at(0, 0), per = MONEY.passengers.door / b.doors.length / 10, offT = b.off * per, endT = offT + b.on * per, now = (world.tick - 1 + alpha - b.t) / 10, Z = world.stations.railZ(s) * 2 + PLATFORM_TOP, th = Math.atan2(A[1], A[0]);
  for (const i of b.doors) {
    const c = cars[i]; if (!c) continue; const mid = (c.X - ox) * A[0] + (c.Y - oy) * A[1];
    for (let j = Math.max(0, Math.floor((now - WALK_S) / EVERY_S) - 1); j * EVERY_S < Math.min(endT, now + WALK_S); j++) {
      const r = n => hash(b.t * 31 + i * 7 + j * 131, tr.id * 17 + n), when = j * EVERY_S + r(1) * 0.3, out = when < offT, f = (out ? now - when : when - now) / WALK_S; if (f < 0 || f > 1 || when > endT) continue;
      const way = r(3) < 0.5 ? -1 : 1, u = Math.min(L - 2, Math.max(2, mid + (Math.floor(r(2) * 4) - 1.5) * 5.3 + way * WALK * f)), [X, Y] = at(u, s.side * (5.4 + 2 * Math.min(1, f * 3)));
      add(figure(Math.floor(r(4) * KINDS) % KINDS, th + ((way > 0) === out ? 0 : Math.PI), (now * 2.5 + r(5)) % 1), X, Y, Z);
    }
  }
}

/** The same on a platform that slants over the grid. */
function slantCrowd(world, s, n, t, add) {
  const { L, at } = frameOf(s), show = Math.min(n, Math.round(PER_TILE * L / TILE)), Z = world.stations.railZ(s) * 2 + PLATFORM_TOP, track = partAngle(s.axis, s.side) - Math.PI / 2;
  for (let k = 0; k < show; k++) {
    const r = j => hash(s.id * 977 + k, j), [X, Y] = at(1.5 + r(2) * (L - 3), s.side * (ACROSS + (r(3) - 0.5) * 2.2)), away = Math.sin(t * 0.25 + r(5) * 40) > 0.9 ? 1 : 0;
    add(figure(Math.floor(r(4) * KINDS) % KINDS, track + ((r(6) < 0.45 ? 0 : Math.floor(r(7) * 4)) + away) * Math.PI / 2), X, Y, Z);
  }
}

/**
 * People at the doors of a standing train (passengers.js `boarding`): a stream per coach along the
 * platform, out of its compartments and off along the platform, then in from it. cars: carsOf(tr).
 */
export function doorSprites(world, tr, cars, alpha, add) {
  const b = world.passengers.boarding.get(tr.id), s = b && world.stations.list.get(b.id); if (!s) return;
  if (slanting(s.axis)) return slantDoors(world, s, tr, b, cars, alpha, add);
  const head = tr.path[tr.path.length - 1], lane = layoutOf(s).lanes.find(l => (s.axis ? s.x + l.o === head.x : s.y + l.o === head.y)); if (!lane) return;
  const per = MONEY.passengers.door / b.doors.length / 10, offT = b.off * per, endT = offT + b.on * per, now = (world.tick - 1 + alpha - b.t) / 10;
  const lo = (s.axis ? s.y : s.x) * TILE + 2, hi = lo + s.len * TILE - 4, Z = world.track.pieceZ(head.x, head.y, s.axis)[0] * 2 + PLATFORM_TOP;
  for (const i of b.doors) {
    const c = cars[i]; if (!c) continue;
    for (let j = Math.max(0, Math.floor((now - WALK_S) / EVERY_S) - 1); j * EVERY_S < Math.min(endT, now + WALK_S); j++) {
      const r = n => hash(b.t * 31 + i * 7 + j * 131, tr.id * 17 + n), at = j * EVERY_S + r(1) * 0.3, out = at < offT;     // when this one is in the doorway
      const f = (out ? now - at : at - now) / WALK_S; if (f < 0 || f > 1 || at > endT) continue;                             // 0 in the doorway, 1 out on the platform
      const door = (s.axis ? c.Y : c.X) + (Math.floor(r(2) * 4) - 1.5) * 5.3, way = r(3) < 0.5 ? -1 : 1, along = Math.min(hi, Math.max(lo, door + way * WALK * f)), across = lane.side * (5.4 + 2 * Math.min(1, f * 3));
      const go = ((way > 0) === out ? 0 : Math.PI) + (s.axis ? Math.PI / 2 : 0);
      add(figure(Math.floor(r(4) * KINDS) % KINDS, go, (now * 2.5 + r(5)) % 1), s.axis ? (head.x + 0.5) * TILE + across : along, s.axis ? along : (head.y + 0.5) * TILE + across, Z);
    }
  }
}

/** Whole screen pixels a pixel of the letters: they grow with the view as far as 1x, and hardly after that. */
export const popSize = vis => Math.max(2, Math.min(4, Math.round(2.5 * Math.min(vis, 1) + Math.max(0, vis - 1) * 0.4)));

/**
 * The fares just paid, rising over their trains: draw on the screen canvas. pos(trainId) gives the
 * loco's world position { X, Y, Z } or null. Pop-ups are timed in game steps, so they pause with
 * the game.
 */
export function drawPopups(ctx, world, cam, pos) {
  const pops = world.money.popups, tick = world.tick, life = POP_S * 10;
  const px = popSize(cam.vis);
  for (const p of pops) {
    const age = (tick - p.tick) / life;
    if (age < 0 || age > 1) continue;
    const at = pos(p.train); if (!at) continue;
    const text = [p.amount > 0 && `+£${p.amount.toLocaleString('en')}`, p.goods && `+${Math.round(p.goods[1])}T ${p.goods[0].toUpperCase()}`].filter(Boolean).join(' '), w = textWidth(text);
    const [sx, sy] = toScreen(cam, at.X, at.Y, at.Z + 30 + age * POP_RISE);
    const x0 = Math.round(sx - w * px / 2), y0 = Math.round(sy);
    ctx.globalAlpha = age < 0.7 ? 1 : (1 - age) / 0.3;
    for (const [dx, dy, col] of [[1, 1, '#2a1a10'], [0, 0, '#ffd770']]) {
      ctx.fillStyle = col;
      for (let row = 0; row < 5; row++) for (let c = 0; c < w; c++) if (glyphAt(text, c, row)) ctx.fillRect(x0 + (c + dx) * px, y0 + (row + dy) * px, px, px);
    }
  }
  ctx.globalAlpha = 1;
}
