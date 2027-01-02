// Trains that get nowhere, marked in the world and on the map (E3b, PLAN §31): a stepped red disc with "!" over
// each, and for trains that wait on each other in a circle a dashed arrow from each to the one it waits for. A gold disc: trains keep backing up there (PLAN §132.1).
import { pxRimmed, pxArrow, pxDisc, RED, GOLD, RIM } from './marks.js';
import { pointBack } from '../sim/rail/path.js';
import { toScreen } from './ghost.js';


export function drawAlerts(ctx, world, cam) {
  const spot = id => { const tr = world.trains.list.get(id); if (!tr) return null; const [X, Y, Z] = pointBack(world.track, tr, Math.min(1, tr.len / 2)); const [x, y] = toScreen(cam, X, Y, Z + 26); return { x, y: y - 6 }; };
  const often = world.stuck.backs.often; if (!world.stuck.list.length && !often.length) return;
  ctx.save();
  const r = Math.max(8, Math.min(13, 11 * cam.vis));
  for (const a of world.stuck.list) if (a.kind === 'circle') a.ids.forEach((id, i) => {
    const p = spot(id), q = spot(a.ids[(i + 1) % a.ids.length]); if (!p || !q) return;
    const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < r * 2.6) return;
    const ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, ox = -uy * 5, oy = ux * 5;          // beside each other, there and back
    const A = [p.x + ux * r + ox, p.y + uy * r + oy], B = [q.x - ux * (r + 5) + ox, q.y - uy * (r + 5) + oy];
    pxRimmed(ctx, [A, B], RED, 2, { dash: [8, 6] }); pxArrow(ctx, ...B, ux, uy, 7, RED);
  });
  for (const a of world.stuck.list) for (const id of a.ids) {
    const p = spot(id); if (!p || p.x < -20 || p.y < -20 || p.x > cam.W + 20 || p.y > cam.H + 20) continue;
    pxDisc(ctx, p.x, p.y, r + 1, RED); ctx.fillStyle = '#fff'; const X = Math.round(p.x / 2) * 2, Y = Math.round(p.y / 2) * 2; ctx.fillRect(X - 2, Y - 6, 4, 8); ctx.fillRect(X - 2, Y + 4, 4, 2);
  }
  for (const p of often) {                                   // where trains keep backing up for each other (backs.js)
    const [x, y] = toScreen(cam, (p.x + 0.5) * 16, (p.y + 0.5) * 16, world.map.corner(p.x, p.y) * 8 + 32); if (x < -20 || y < -20 || x > cam.W + 20 || y > cam.H + 20) continue;
    pxDisc(ctx, x, y, r + 1, GOLD); ctx.fillStyle = RIM; const X = Math.round(x / 2) * 2, Y = Math.round(y / 2) * 2; ctx.fillRect(X - 2, Y - 6, 4, 8); ctx.fillRect(X - 2, Y + 4, 4, 2);
  }
  ctx.restore();
}
