// The small sprites of what rolls (PLAN §87): the detailed model, body and running gear, drawn at two pixels a unit without its lettering
// and finest parts, then made half as large. For the baker and tests; the finer sizes are render/finemake.js.
import { solid, draw } from './detail.js';
import { drawLive } from './live.js';
import { shadeOf, darkOf, crop } from './finemake.js';
import { shrink } from './lod.js';
import { PALETTE } from '../models/palette.js';
import { DETAILED } from '../models/detailed.js';

const DETAIL = 1.5;                          // the size the recipes are asked for: over 1 the body as at 2x, below 2 no letters
const grids = new Map();
const gridOf = name => { let g = grids.get(name); if (!g) { if (grids.size > 7) grids.clear(); grids.set(name, g = solid(DETAILED[name].body(DETAIL), PALETTE, 2)); } return g; };

/** The sprites of a model (its name in DETAILED) at heading th, one for each distance rolled in `dists`. */
export function smallSprites(name, th, dists = [0]) {
  const g = gridOf(name), body = crop(draw(g, th, PALETTE)), dark = darkOf(shadeOf(g, th)), M = 16;      // room for wheels that stand out from the body
  const W = body.w + 2 * M, H = body.h + 2 * M, x = M - body.ox, y = M - body.oy;
  return dists.map(dist => {
    const f = { W, H, FB: new Uint32Array(W * H), FD: new Float32Array(W * H).fill(-Infinity) };
    for (let j = 0; j < body.h; j++) for (let i = 0; i < body.w; i++) { const k = j * body.w + i, q = (j + M) * W + i + M; f.FB[q] = body.col[k]; f.FD[q] = body.dep[k]; }
    drawLive(f, DETAILED[name].gear(dist, !name.startsWith('loco')), th, x, y, 0, 2, PALETTE, dark);
    return crop(shrink({ w: W, h: H, ox: -x, oy: -y, col: f.FB, dep: f.FD }, 2, true));
  });
}
/** A model as the atlas has it (models/index.js: phases, dist): the sprite of each of its phases. */
export const phasesOf = (name, { phases = 1, dist = 0 }, th) => (DETAILED[name]
  ? smallSprites(name, th, Array.from({ length: phases }, (_, k) => k / phases * dist)) : Array.from({ length: phases }, (_, k) => smallSprites(`${name}#${k}`, th)[0]));
