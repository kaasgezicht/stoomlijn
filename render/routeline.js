// A train's round over the world and the map view (PLAN §26.5): a gold line along the track it uses
// (orange where other trains use it too) and a numbered badge at each stop. Shown while its Route
// panel is open.
import { pxLine, pxEdge, pxPlate, GOLD } from './marks.js';
import { MID, otherSide } from '../sim/track/bits.js';
import { TILE } from '../sim/map.js';
import { toScreen } from './ghost.js';

export const SHARED = '#ff6a1e';
/** edges: Map id -> graph edge; shared: Set of edge ids; stops: [{ at: [X, Y, Z], n: '1 · 3' }]. */
export function drawRoute(ctx, world, cam, edges, shared, stops) {
  ctx.save();
  const w = Math.max(2, 4 * cam.vis), lines = [...edges].map(([id, e]) => {
    const pts = [];
    e.pieces.forEach(([x, y, p, s], i) => { for (const [k, side] of [[0, s], [1, otherSide(p, s)]]) if (k || !i) pts.push(toScreen(cam, (x + MID[side][0]) * TILE, (y + MID[side][1]) * TILE, world.track.sideZ(x, y, side, p >= 6 ? 1 : 0) * 2 + 3)); });
    return [pts, shared.has(id) ? SHARED : GOLD];
  });
  for (const [pts] of lines) pxEdge(ctx, pts, w); for (const [pts, colour] of lines) pxLine(ctx, pts, colour, w);
  for (const { at, n } of stops) pxPlate(ctx, n, ...toScreen(cam, ...at));
  ctx.restore();
}
