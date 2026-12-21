// The track's wear as coloured lines over the world and the map view (PLAN §26.6): green (light) by
// way of yellow and orange to red (worn out), and white-edged blue for what a repair train is to mend.
// Shown while a repair train's Repair panel is open.
import { PIECES, MID } from '../sim/track/bits.js';
import { TILE } from '../sim/map.js';
import { Wear } from '../sim/track/wear.js';
import { TRACK } from '../sim/data.js';
import { toScreen } from './ghost.js';

export const WEAR_COLOURS = ['#7fd35a', '#ffe05a', '#ff9b3a', '#ff4a3a'];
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

export function drawWear(ctx, world, cam) {
  ctx.save(); ctx.lineCap = 'round';
  const w = Math.max(2, 4 * cam.vis), list = wornOnScreen(world, cam), stroke = ({ line: [a, b] }, colour, width) => { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); };
  const picked = list.filter(q => world.repair.by(q.key));
  for (const q of list) stroke(q, 'rgba(20, 20, 20, 0.6)', w + 2);
  for (const q of picked) stroke(q, '#ffffff', w * 1.5 + 3);
  for (const q of picked) stroke(q, PICKED, w * 1.5 + 1);
  for (const q of list) stroke(q, WEAR_COLOURS[world.wear.stage(q.key)], world.repair.by(q.key) ? w * 0.6 : w);
  ctx.restore();
}
