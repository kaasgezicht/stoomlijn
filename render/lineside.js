// Water towers and coal stages (PLAN §47): the arm or chute swings out while a train stands there, runs,
// and goes back at the end. Drawing only, from the place's `from` and `to` steps.
import { TILE } from '../sim/map.js';

const SWING = 10;                                 // steps to swing out or back

/** A place's phase (0..5) at step t. */
export function placePhase(world, o, t) {
  const tr = o.by && world.trains.list.get(o.by); if (!tr || tr.work !== o.type || tr.served !== o.id) return 0;
  const f = Math.min((t - o.from) / SWING, (o.to - t) / SWING);
  return f < 0.2 ? 0 : f < 0.55 ? 1 : f < 0.9 ? 2 : f < 1.2 ? 3 : 4 + Math.floor(t / 2) % 2;
}
/** add(name, th, X, Y, Z, phase) as in render/trains.js. */
export function linesideSprites(world, alpha, add) {
  for (const o of world.lineside.list.values()) {
    const ph = placePhase(world, o, world.tick + alpha), Z = world.map.corner(o.x, o.y) * 8;
    add(`line.${o.type}`, Math.atan2(o.ty - o.y, o.tx - o.x) - Math.PI / 2, (o.x + 0.5) * TILE, (o.y + 0.5) * TILE, Z, ph / 6);
  }
}
