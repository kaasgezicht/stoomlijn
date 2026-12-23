// Water towers and coal stages (PLAN §47): the arm or chute swings out while a train stands there, runs,
// and goes back at the end. Drawing only, from the place's `from` and `to` steps.
import { TILE } from '../sim/map.js';
import { worldAt } from '../sim/rail/path.js';
import { trolleyAt } from '../sim/rail/rescue.js';
import { PLACE, chuteUp } from '../models/lineside/places.js';
import { stream } from './machines.js';

const TOP = PLACE.top, END = PLACE.hinge.z + Math.sin(chuteUp(1)) * PLACE.len;      // what it falls on; the chute's lip
const SWING = 10;                                 // steps to swing out or back

const ease = f => f * f * (3 - 2 * f);
/** A place at step t: { out: how far its arm or chute is over the track (0..1), run: it gives water or coal now }. */
export function placePose(world, o, t) {
  const tr = o.by && world.trains.list.get(o.by); if (!tr || tr.work !== o.type || tr.served !== o.id) return { out: 0, run: false };
  const f = Math.min((t - o.from) / SWING, (o.to - t) / SWING); return { out: ease(Math.max(0, Math.min(1, f))), run: f >= 1.1 };
}
/** add(name, th, X, Y, Z, phase, height), raw(f, X, Y, Z) as in render/trains.js. */
export function linesideSprites(world, alpha, add, raw) {
  for (const o of world.lineside.list.values()) {
    const t = world.tick + alpha, { out, run } = placePose(world, o, t), Z = world.map.corner(o.x, o.y) * 8, th = Math.atan2(o.ty - o.y, o.tx - o.x) - Math.PI / 2, X = (o.x + 0.5) * TILE, Y = (o.y + 0.5) * TILE;
    const at = d => [X - Math.sin(th) * d, Y + Math.cos(th) * d];                 // d units towards the track
    add(`line.${o.type}`, th, X, Y, Z);
    if (o.type === 'water') { add('line.water.arm', th, X, Y, Z, Math.round(out * 15) / 16); if (run) raw(stream('water', PLACE.pipe.z - 3 - TOP, t * 0.3, 1.5), ...at(PLACE.track), Z + TOP); }
    else { if (run) add('line.coal.run', th, X, Y, Z, t * 0.18); else add('line.coal.chute', th, X, Y, Z, Math.round(out * 9) / 10); if (run) raw(stream('coal', END - TOP, t * 0.25, 3), ...at(PLACE.hinge.y + Math.cos(chuteUp(1)) * PLACE.len + 0.4), Z + TOP); }
  }
}
/** The crew's trolley on its way to train t, and standing by it while they work. */
export function trolleySprite(world, t, alpha, add) {
  const q = t.rescue && trolleyAt(t, 1 - alpha); if (!q) return;
  const a = worldAt(world.track, q, q.d - 0.3), b = worldAt(world.track, q, q.d + 0.3);
  add('crew.trolley', Math.atan2(b[1] - a[1], b[0] - a[0]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, q.moving ? (world.tick + alpha) / 12 % 1 : 0);
}
