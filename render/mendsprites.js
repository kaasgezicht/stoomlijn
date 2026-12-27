// What render/mending.js works out, as entries of the world view's `extra`: the crane and the rail on its hook with their shadows, the men, the piece of
// track without its rail (finetrack.js mend). At 2x and 4x straight into the picture; at 1x small sprites.
import { hasJib, jibSprite, drawJib, jibShadow, railSprite, drawRail, railShadow } from './jib.js';
import { finestOf, lively, sizeOf } from './life.js';
import { toSprite } from './animals.js';
import { CREW_PIX, CREW_COLOURS, pixOf } from '../models/life/crew.js';
import { MEASURE } from './track.js';

export const CREW = CREW_COLOURS.map(pal => Object.fromEntries(Object.entries(CREW_PIX).map(([k, art]) => [k, [toSprite(art, pal, false), toSprite(art, pal, true)]])));
const EMPTY = { w: 0, h: 0, ox: 0, oy: 0, col: new Uint32Array(0), dep: new Float32Array(0) }, RAIL_Z = 1.5;                                          // an engine's middle over the height of its track

/** m: from mendOf; c: the car with the crane (trains.js carsOf), or null. */
export function mendSprites(m, c, res, close, out) {
  const S = sizeOf(res);
  if (c && hasJib(c.model)) {
    const { X, Y, Z, th } = c, ground = Z - RAIL_Z, e = { name: 'jib', spr: jibSprite(c.model, m.pose, th), X, Y, Z, pose: m.pose };
    if (S > 1) { e.live = (f, x, y, d, s) => drawJib(f, c.model, m.pose, th, x, y, d, s); e.cast = { ground: jibShadow(m.pose, th, RAIL_Z, S), S, X, Y, Z: ground }; }
    out.push(e);
  }
  if (m.rail) {
    const { X, Y, Z, th, k, fresh, up } = m.rail, e = { name: 'rail', spr: railSprite(fresh, th, k), X, Y, Z };
    if (S > 1) { e.live = (f, x, y, d, s) => drawRail(f, fresh, th, k, x, y, d, s); if (up > 0.5) { const g = Z - up - MEASURE.BED; e.cast = { ground: railShadow(th, up + MEASURE.BED, S), S, X, Y, Z: g }; } }
    out.push(e);
  }
  if (m.patch && S > 1) out.push({ mends: m.patch, spr: EMPTY, live: () => {}, X: 0, Y: 0, Z: 0 });
  for (const p of m.men) {
    const spr = CREW[p.m % 2][pixOf(p.pose)][Math.cos(p.th) - Math.sin(p.th) >= 0 ? 0 : 1], name = `crew${p.m % 2}.${p.pose}`, still = `crew${p.m % 2}.stand`;
    out.push({ ...lively(spr, S > 1 ? finestOf(close, [name, still], p.th, S) : null, p.X, p.Y, p.Z), name: 'crew', man: p });
  }
}
