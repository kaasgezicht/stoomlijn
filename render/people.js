// Passengers in the world (FT1): the waiting crowd as little people on the platforms (billboards
// composited with depth, full size only), and the fares a train is paid ("+£240") rising over it
// in the pixel font. Drawing only: who stands where follows from the station and a person's
// number, so nothing is stored; the crowd shows up to PER_TILE people a platform tile.
import { toSprite } from './animals.js';
import { hash } from './voxel.js';
import { PEOPLE_ART, PEOPLE_COLOURS as PC } from '../models/scenery/people.js';
import { layoutOf } from '../sim/rail/stations.js';
import { TILE } from '../sim/map.js';
import { textWidth, glyphAt } from './font.js';
import { toScreen } from './ghost.js';

export const PER_TILE = 4;
const KINDS = 24, PLATFORM_TOP = 3.4, ACROSS = 6.2;      // world units: platform height and its middle from the track
const POP_S = 4, POP_RISE = 30;                           // pop-up: game seconds shown, world units risen

const pick = (a, r) => a[Math.floor(r * a.length) % a.length];
/** Person kind k: { stand, step } × [facing right, left]. */
const SPR = Array.from({ length: KINDS }, (_, k) => {
  const r = j => hash(k * 31 + 7, j), lady = r(1) < 0.5;
  const pal = lady ? { h: pick(PC.hat, r(2)), f: pick(PC.flower, r(3)), s: PC.skin, d: pick(PC.dress, r(4)), l: PC.white }
    : { h: pick(PC.hat, r(2)), s: PC.skin, c: pick(PC.coat, r(4)), w: PC.white, t: pick(PC.trousers, r(5)) };
  const art = PEOPLE_ART[lady ? 'lady' : 'man'];
  return { stand: [toSprite(art.stand, pal, false), toSprite(art.stand, pal, true)], step: [toSprite(art.step, pal, false), toSprite(art.step, pal, true)] };
});

/**
 * The waiting crowd of station s as sprites: add(spr, X, Y, Z). n: how many wait; t: seconds
 * (now and then someone shifts their feet).
 */
export function crowdSprites(world, s, n, t, add) {
  const st = world.stations, lanes = layoutOf(s).lanes, show = Math.min(n, PER_TILE * s.len * lanes.length);
  for (let k = 0; k < show; k++) {
    const r = j => hash(s.id * 977 + k, j), lane = lanes[k % lanes.length], tiles = st.tiles(s, lane.o);
    const [x, y] = tiles[Math.floor(r(1) * tiles.length) % tiles.length];
    const along = (r(2) - 0.5) * 13, across = lane.side * (ACROSS + (r(3) - 0.5) * 2.2);
    const X = (x + 0.5) * TILE + (s.axis ? across : along), Y = (y + 0.5) * TILE + (s.axis ? along : across);
    const Z = world.track.pieceZ(x, y, s.axis)[0] * 2 + PLATFORM_TOP;
    const kind = SPR[Math.floor(r(4) * KINDS) % KINDS], fidget = Math.sin(t * 0.9 + r(5) * 40) > 0.97;
    add((fidget ? kind.step : kind.stand)[r(6) < 0.5 ? 0 : 1], X, Y, Z);
  }
}

/**
 * The fares just paid, rising over their trains: draw on the screen canvas. pos(trainId) gives the
 * loco's world position { X, Y, Z } or null. Pop-ups are timed in game steps, so they pause with
 * the game.
 */
export function drawPopups(ctx, world, cam, pos) {
  const pops = world.money.popups, tick = world.tick, life = POP_S * 10;
  const px = Math.max(2, Math.round(2.5 * cam.vis));                  // whole screen pixels per font pixel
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
