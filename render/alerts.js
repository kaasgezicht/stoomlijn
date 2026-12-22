// Trains that get nowhere, marked in the world and on the map (E3b, PLAN §31): a red disc with "!" over
// each, and for trains that wait on each other in a circle a dashed arrow from each to the one it waits for.
import { pointBack } from '../sim/rail/path.js';
import { toScreen } from './ghost.js';

const RED = '#ff4a3a';

export function drawAlerts(ctx, world, cam) {
  const spot = id => { const tr = world.trains.list.get(id); if (!tr) return null; const [X, Y, Z] = pointBack(world.track, tr, Math.min(1, tr.len / 2)); const [x, y] = toScreen(cam, X, Y, Z + 26); return { x, y: y - 6 }; };
  if (!world.stuck.list.length) return;
  ctx.save(); ctx.lineCap = 'round';
  const r = Math.max(8, Math.min(13, 11 * cam.vis));
  for (const a of world.stuck.list) if (a.kind === 'circle') a.ids.forEach((id, i) => {
    const p = spot(id), q = spot(a.ids[(i + 1) % a.ids.length]); if (!p || !q) return;
    const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < r * 2.6) return;
    const ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, ox = -uy * 5, oy = ux * 5;          // beside each other, there and back
    const A = [p.x + ux * r + ox, p.y + uy * r + oy], B = [q.x - ux * (r + 5) + ox, q.y - uy * (r + 5) + oy];
    for (const [style, w] of [['rgba(20, 20, 20, 0.8)', 5], [RED, 2.5]]) {
      ctx.strokeStyle = ctx.fillStyle = style; ctx.lineWidth = w; ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(B[0] + ux * 5, B[1] + uy * 5); ctx.lineTo(B[0] - ux * 5 - uy * 5, B[1] - uy * 5 + ux * 5); ctx.lineTo(B[0] - ux * 5 + uy * 5, B[1] - uy * 5 - ux * 5); ctx.closePath(); if (w > 3) ctx.stroke(); else ctx.fill();
    }
  });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `bold ${Math.round(r * 1.5)}px system-ui, sans-serif`;
  for (const a of world.stuck.list) for (const id of a.ids) {
    const p = spot(id); if (!p || p.x < -20 || p.y < -20 || p.x > cam.W + 20 || p.y > cam.H + 20) continue;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = RED; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1b1b20'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText('!', p.x, p.y + 0.5);
  }
  ctx.restore();
}
