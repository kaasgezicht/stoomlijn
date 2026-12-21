// A train's round over the world and the map view (PLAN §26.5): a gold line along the track it uses
// (orange where other trains use it too) and a numbered badge at each stop. Shown while its Route
// panel is open.
import { MID, otherSide } from '../sim/track/bits.js';
import { TILE } from '../sim/map.js';
import { toScreen } from './ghost.js';

/** edges: Map id -> graph edge; shared: Set of edge ids; stops: [{ at: [X, Y, Z], n: '1 · 3' }]. */
export function drawRoute(ctx, world, cam, edges, shared, stops) {
  ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
  const w = Math.max(3, 4 * cam.vis), path = e => {
    ctx.beginPath();
    e.pieces.forEach(([x, y, p, s], i) => {
      const o = otherSide(p, s), l = p >= 6 ? 1 : 0;
      for (const [k, side] of [[0, s], [1, o]]) {
        if (k === 0 && i) continue;
        const at = toScreen(cam, (x + MID[side][0]) * TILE, (y + MID[side][1]) * TILE, world.track.sideZ(x, y, side, l) * 2 + 3);
        if (k) ctx.lineTo(...at); else ctx.moveTo(...at);
      }
    });
    ctx.stroke();
  };
  for (const [style, width] of [['rgba(20, 20, 20, 0.6)', w + 3], [null, w]]) for (const [id, e] of edges) {
    ctx.strokeStyle = style || (shared.has(id) ? '#ff9b4a' : '#ffd770'); ctx.lineWidth = width; path(e);
  }
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const { at, n } of stops) {
    const [x, y0] = toScreen(cam, ...at), y = y0 - 24, half = Math.max(11, ctx.measureText(n).width / 2 + 7);
    ctx.fillStyle = '#ffd770'; ctx.strokeStyle = '#1c2226'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y0 - 4); ctx.lineTo(x - 5, y + 9); ctx.lineTo(x + 5, y + 9); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.roundRect(x - half, y - 11, half * 2, 22, 11); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1c2226'; ctx.fillText(n, x, y + 1);
  }
  ctx.restore();
}
