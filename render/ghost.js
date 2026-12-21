// Build overlays drawn on the screen over the finished frame (not depth tested): the ghost of a
// plan coloured by its status, the gold rings at open track ends, the build head with its arrow,
// and the tile under the demolish cursor. Also picking: screen point -> tile on the land.
import { TILE, LEVEL_Z } from '../sim/map.js';
import { PIECES, MID, HEAD } from '../sim/track/bits.js';
import { spanPieces } from '../sim/track/spans.js';
import { tilePoints, headLeaving } from '../sim/build/pieces.js';

const Q = 2;                                        // world units per quarter level
export const STATUS_FILL = { green: 'rgba(70, 215, 95, 0.45)', amber: 'rgba(240, 175, 40, 0.5)', red: 'rgba(230, 60, 50, 0.5)' };
export const STATUS_LINE = { green: '#bff5c5', amber: '#ffe1a0', red: '#ffc0b8' };
const GOLD = '#f2c14e';

/** World point (units) -> screen px for camera cam. */
export function toScreen(cam, X, Y, Z) {
  return [cam.W / 2 + (X - Y - cam.x) * cam.vis, cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis];
}

/** Side midpoint s of tile (x, y) in world units at height z (quarter levels). */
export const pointWorld = (x, y, s, z) => [(x + MID[s][0]) * TILE, (y + MID[s][1]) * TILE, z * Q];

/** Land height (world units) at world point X, Y: bilinear over the tile's corners. */
export function landAt(map, X, Y) {
  const u = Math.max(0, Math.min(map.w - 1e-6, X / TILE)), v = Math.max(0, Math.min(map.h - 1e-6, Y / TILE));
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const c = (x, y) => map.corner(x, y);
  return ((c(i, j) * (1 - a) + c(i + 1, j) * a) * (1 - b) + (c(i, j + 1) * (1 - a) + c(i + 1, j + 1) * a) * b) * LEVEL_Z;
}

/** The land point under screen px (px, py): { X, Y, x, y } (tile), or null off the map. */
export function pick(map, cam, px, py) {
  const [wx, wy] = cam.toWorld(px, py);
  // walk down the view ray from above the highest land: the first point at or under the land is it
  for (let Z = 32 * LEVEL_Z; Z >= -LEVEL_Z; Z -= 1) {
    const X = (wx + 2 * (wy + Z)) / 2, Y = (2 * (wy + Z) - wx) / 2;
    if (X < 0 || Y < 0 || X >= map.w * TILE || Y >= map.h * TILE) continue;
    if (landAt(map, X, Y) >= Z) return { X, Y, x: Math.floor(X / TILE), y: Math.floor(Y / TILE) };
  }
  return null;
}

/** Fill a quad along a piece (half width hw, world units) between two world points. */
function band(ctx, cam, A, B, hw) {
  const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy), nx = -dy / l * hw, ny = dx / l * hw;
  const p = [[A[0] + nx, A[1] + ny, A[2]], [B[0] + nx, B[1] + ny, B[2]], [B[0] - nx, B[1] - ny, B[2]], [A[0] - nx, A[1] - ny, A[2]]].map(q => toScreen(cam, ...q));
  ctx.beginPath(); ctx.moveTo(...p[0]); for (const q of p.slice(1)) ctx.lineTo(...q); ctx.closePath(); ctx.fill();
}

function line(ctx, cam, A, B, off) {
  const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy), nx = -dy / l * off, ny = dx / l * off;
  const a = toScreen(cam, A[0] + nx, A[1] + ny, A[2]), b = toScreen(cam, B[0] + nx, B[1] + ny, B[2]);
  ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
}

/** Draw planned pieces [{ x, y, p, za, zb }] in a status colour; tiles in `bad` get a red edge. */
export function drawPlan(ctx, cam, pieces, status, bad = [], map = null) {
  ctx.save();
  ctx.fillStyle = STATUS_FILL[status]; ctx.strokeStyle = STATUS_LINE[status]; ctx.lineWidth = Math.max(1, cam.vis);
  for (const q of pieces) {
    const [sa, sb] = PIECES[q.p].sides, A = pointWorld(q.x, q.y, sa, q.za + 0.75), B = pointWorld(q.x, q.y, sb, q.zb + 0.75);
    band(ctx, cam, A, B, 6.6);
    line(ctx, cam, A, B, 3); line(ctx, cam, A, B, -3);
  }
  ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = Math.max(2, 2 * cam.vis);
  for (const { x, y } of bad) if (x >= 0) tileOutline(ctx, cam, x, y, null, map);
  ctx.restore();
}

/** An iso ring around a world point, radius r (world units). */
function ring(ctx, cam, X, Y, Z, r, colour, width) {
  const [cx, cy] = toScreen(cam, X, Y, Z);
  ctx.strokeStyle = colour; ctx.lineWidth = width;
  ctx.beginPath(); ctx.ellipse(cx, cy, r * cam.vis * 1.41, r * cam.vis * 0.71, 0, 0, Math.PI * 2); ctx.stroke();
}

/** Gold rings at the open ends [{ x, y, side, z }] (heads leaving the end), and where they are on screen. */
export function drawRings(ctx, cam, ends) {
  ctx.save();
  const out = [];
  for (const e of ends) {
    const P = pointWorld(e.x, e.y, e.side, e.z + 1);
    ring(ctx, cam, ...P, 7, 'rgba(0,0,0,0.5)', Math.max(3, 3 * cam.vis));
    ring(ctx, cam, ...P, 7, GOLD, Math.max(1.5, 1.5 * cam.vis));
    out.push(toScreen(cam, ...P));
  }
  ctx.restore();
  return out;
}

/** The build head: a white ring at its point and an arrow along its heading. */
export function drawHead(ctx, cam, head) {
  if (!head) return;
  ctx.save();
  const P = pointWorld(head.x, head.y, head.side, head.z + 1), d = HEAD[head.h];
  ring(ctx, cam, ...P, 7, '#ffffff', Math.max(2, 2 * cam.vis));
  const a = toScreen(cam, ...P), b = toScreen(cam, P[0] + d[0] * 14, P[1] + d[1] * 14, P[2]);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, 2 * cam.vis);
  ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), k = 6 * Math.max(1, cam.vis);
  ctx.beginPath(); ctx.moveTo(...b);
  ctx.lineTo(b[0] - k * Math.cos(ang - 0.5), b[1] - k * Math.sin(ang - 0.5));
  ctx.lineTo(b[0] - k * Math.cos(ang + 0.5), b[1] - k * Math.sin(ang + 0.5)); ctx.closePath();
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.restore();
}

/** Outline tile (x, y) on the land (demolish cursor), or flat at height `map` when it is a number (world units); fill optional. */
export function tileOutline(ctx, cam, x, y, fill, map = null) {
  const z = (i, j) => (typeof map === 'number' ? map : map ? map.corner(i, j) * LEVEL_Z : 0);
  const p = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([i, j]) => toScreen(cam, i * TILE, j * TILE, z(i, j) + 1));
  ctx.beginPath(); ctx.moveTo(...p[0]); for (const q of p.slice(1)) ctx.lineTo(...q); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.stroke();
}

/** Tunnels as dotted centre lines from portal to portal (they are hidden in the hill). */
export function drawTunnels(ctx, cam, spans, colour) {
  ctx.save();
  ctx.lineWidth = Math.max(2, 2 * cam.vis); ctx.setLineDash([3 * Math.max(1, cam.vis), 4 * Math.max(1, cam.vis)]);
  for (const sp of spans) {
    if (sp.kind !== 'tunnel') continue;
    const lay = spanPieces(sp); if (!lay) continue;
    const f = lay.pieces[0], l = lay.pieces[lay.pieces.length - 1];
    const a = toScreen(cam, ...pointWorld(f.x, f.y, f.sIn, sp.z + 2)), b = toScreen(cam, ...pointWorld(l.x, l.y, l.sOut, sp.z + sp.g * sp.n + 2));
    for (const [c, wd] of [['rgba(0,0,0,0.55)', 2], [colour, 0]]) {
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.5, 1.5 * cam.vis) + wd;
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    }
  }
  ctx.restore();
}

/** On a line: a head at the tile's point nearest screen (px, py), leaving the tile (a branch). */
export function lineHead(w, cam, hit, px, py) {
  let best = null;
  for (const q of tilePoints(w.track, hit.x, hit.y)) {
    const [x, y] = toScreen(cam, ...pointWorld(hit.x, hit.y, q.s, w.track.sideZ(hit.x, hit.y, q.s)));
    const d = Math.hypot(x - px, y - py);
    if (!best || d < best.d) best = { d, q };
  }
  return headLeaving(w.track, hit.x, hit.y, best.q.p, best.q.s);
}
