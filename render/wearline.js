// The track's wear as coloured lines over the world and the map view (PLAN §26.6): pale blue (light) by
// way of yellow and orange to dark red (worn out), each darker than the one before so that every eye can order them, and white-edged blue for what a repair train is to mend.
// Shown while a repair train's Repair panel is open; one stretch of it while the panel Track is (PLAN §118.6).
import { pxLine, pxEdge, pxRing } from './marks.js';
import { PIECES, MID } from '../sim/track/bits.js';
import { TILE } from '../sim/map.js';
import { Wear } from '../sim/track/wear.js';
import { TRACK } from '../sim/data.js';
import { toScreen } from './ghost.js';

export const WEAR_COLOURS = ['#eefaff', '#ffd94a', '#ff8a2a', '#c01830'];
const PICKED = '#4ab4ff';

/** A piece's ends on the screen: [[x, y], [x, y]]. */
export function pieceLine(world, cam, key) {
  const [x, y, p] = Wear.piece(world, key), l = PIECES[p].layer;
  return PIECES[p].sides.map(s => toScreen(cam, (x + MID[s][0]) * TILE, (y + MID[s][1]) * TILE, world.track.sideZ(x, y, s, l) * 2 + 3));
}
/** Every piece worn enough to mend that is on the screen: [{ key, line }]. */
export function wornOnScreen(world, cam) {
  const out = [];
  for (const key of world.wear.tonnes.keys()) {
    if (world.wear.of(key) < TRACK.repair.least) continue;
    const line = pieceLine(world, cam, key), [x, y] = line[0];
    if (x > -40 && y > -40 && x < cam.W + 40 && y < cam.H + 40) out.push({ key, line });
  }
  return out;
}

/** The pieces with these keys that are on the screen, new ones too: [{ key, line }]. */
export function piecesOnScreen(world, cam, keys) { return keys.map(key => ({ key, line: pieceLine(world, cam, key) })).filter(({ line: [a, b] }) => Math.max(a[0], b[0]) > -20 && Math.max(a[1], b[1]) > -20 && Math.min(a[0], b[0]) < cam.W + 20 && Math.min(a[1], b[1]) < cam.H + 20); }

/** list: the pieces to show (without one: all that are worn); here: the tapped one, with a gold ring. */
export function drawWear(ctx, world, cam, list = wornOnScreen(world, cam), here = null) {
  ctx.save();
  const w = Math.max(2, 4 * cam.vis), stroke = ({ line }, colour, width) => pxLine(ctx, line, colour, width);
  const picked = list.filter(q => world.repair.by(q.key));
  for (const q of list) pxEdge(ctx, q.line, w);
  for (const q of picked) pxEdge(ctx, q.line, w + 4, '#ffffff');
  for (const q of picked) stroke(q, PICKED, w + 4);
  for (const q of list) stroke(q, WEAR_COLOURS[world.wear.stage(q.key)], world.repair.by(q.key) ? Math.max(2, w - 2) : w);
  const at = here !== null && list.find(q => q.key === here);
  if (at) { const [[a, b], [c, d]] = at.line, x = (a + c) / 2, y = (b + d) / 2, r = Math.max(14, 12 * cam.vis); pxRing(ctx, x, y, r + 2, r / 2 + 2, 8, '#100c10'); pxRing(ctx, x, y, r, r / 2, 4, '#ffd94a'); }
  ctx.restore();
}
