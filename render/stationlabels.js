// The stations' names, floating over them as small signs (PLAN §59): a pixel sign on a pole's tip, drawn over the finished
// picture, so it hides nothing of the platforms. From 1/2 up; further out the stations are too small and the signs are gone.
import { pxText, RIM } from './marks.js';
import { TILE } from '../sim/map.js';
import { toScreen } from './ghost.js';

const ROOF = { halt: 24, junction: 50, grand: 74, wood: 50, bulk: 46 }, HOUSE = 34;       // how high a sign floats, by class (world units)
const FROM = 0.3, FULL = 0.45;                                                    // the scale where a sign appears, and where it is all there
let shown = [];

/** How much of the signs there is at a scale: 0 (gone) to 1. */
export const labelAlpha = vis => Math.max(0, Math.min(1, (vis - FROM) / (FULL - FROM)));

/** The point a station's sign hangs over (screen px): above the middle of its platforms and its roof. */
export function labelSpot(world, cam, s) {
  const st = world.stations, os = s.tracks, tiles = [Math.min(...os), Math.max(...os)].map(o => { const t = st.tiles(s, o); return [t[0], t[t.length - 1]]; }).flat(), n = tiles.length;
  const X = (tiles.reduce((a, t) => a + t[0], 0) / n + 0.5) * TILE, Y = (tiles.reduce((a, t) => a + t[1], 0) / n + 0.5) * TILE;
  return toScreen(cam, X, Y, world.track.pieceZ(...st.tiles(s, os[0])[0], s.axis)[0] * 2 + (ROOF[s.cls] ?? HOUSE));
}

export function drawLabels(ctx, world, cam) {
  const a = cam.isMap ? 0 : labelAlpha(cam.vis); shown = [];
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = "18.7px 'Jersey 10', system-ui, sans-serif";
  for (const s of world.stations.list.values()) {
    const [x, y] = labelSpot(world, cam, s); if (x < -160 || y < -20 || x > cam.W + 160 || y > cam.H + 60) continue;
    const h = Math.round(ctx.measureText(s.name).width / 4 + 3) * 2, X = Math.round(x / 2) * 2, Y = Math.round(y / 2) * 2 - 26;
    ctx.fillStyle = RIM; ctx.fillRect(X - h, Y - 2, 2 * h, 26); ctx.fillRect(X - h - 2, Y, 2 * h + 4, 22);        // rim, plate, a lighter upper edge, the tip
    ctx.fillRect(X - 6, Y + 22, 12, 4); ctx.fillRect(X - 4, Y + 24, 8, 4);
    ctx.fillStyle = '#26467a'; ctx.fillRect(X - h, Y, 2 * h, 22); ctx.fillRect(X - 4, Y + 20, 8, 4); ctx.fillRect(X - 2, Y + 22, 4, 4);
    ctx.fillStyle = '#5f86c8'; ctx.fillRect(X - h, Y, 2 * h, 2);
    pxText(ctx, s.name, X, Y + 12, '#fff6dc');
    shown.push({ s, x0: X - h - 2, y0: Y - 2, x1: X + h + 2, y1: Y + 28 });
  }
  ctx.restore();
}

/** The station whose sign was drawn at (px, py), or null: a tap on the sign opens it. */
export const labelAt = (px, py) => shown.find(b => px >= b.x0 && px <= b.x1 && py >= b.y0 && py <= b.y1)?.s || null;
