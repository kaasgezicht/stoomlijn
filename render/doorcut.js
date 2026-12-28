// A train in the door of a depot (PLAN §122.5): what of it is past the inside of the building's far wall is cut off its sprites, pixel by pixel, so that
// nothing shows behind or through the building; cars that are wholly in there are not drawn. A pixel knows its place: where it lies in the picture and its
// depth (x + y + z) give x, y and z back.
import { otherSide } from '../sim/track/bits.js';

const BACK = 7;                                      // from the middle of the building to the inside of its back wall (models/stations/depot.js)

/** Where train tr ends in a depot: { X, Y, nx, ny } (a place on the plane, the direction that is seen), or null. At a track end only, or while it rolls through the door. place: depotPart (render/trains.js). */
export function planeOf(world, tr, place) {
  const st = world.stations; if (!st.depots.size) return null;
  for (const q of tr.inside > 0 ? [tr.path.at(-1)] : tr.inside < 0 ? [tr.path[0]] : [tr.path.at(-1), ...tr.path.slice(0, 3)]) {
    const d = st.depotAt(q.x, q.y); if (!d || d.p !== q.p || (!tr.inside && world.graph.point(d.x, d.y, otherSide(d.p, d.out), d.p).kind !== 'end')) continue;      // track goes on behind it: a train may stand on that
    const o = place(world, d), nx = Math.cos(o.th), ny = Math.sin(o.th); return { X: o.X - nx * BACK, Y: o.Y - ny * BACK, nx, ny };
  }
  return null;
}
/** How far a place is on the side that is seen (units; below 0: hidden). */
export const before = (p, X, Y) => (X - p.X) * p.nx + (Y - p.Y) * p.ny;
/** Is a car (its middle X, Y and length in tiles) wholly behind the plane? Then, or cut by it: 'gone', 'cut' or ''. */
export function carAt(p, c) { const a = before(p, c.X, c.Y), h = c.len * 8 + 3; return a < -h ? 'gone' : a < h ? 'cut' : ''; }

const kept = new WeakMap();
/** Sprite spr (S pixels a unit) without its pixels for which nx x + ny y < c, from its origin. The last one is kept: a train that stands there keeps its picture. */
function cutSprite(spr, S, nx, ny, c) {
  const key = `${nx.toFixed(3)} ${ny.toFixed(3)} ${c.toFixed(2)}`, was = kept.get(spr); if (was?.key === key) return was.out;
  const { w, h, ox, oy } = spr, dep = spr.dep.slice(), out = { ...spr, dep, runs: undefined };
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    if (dep[k] === -Infinity) continue; const u = (x + ox + 0.5) / S, v = (y + oy + 0.5) / S, a = v + (dep[k] - 2 * v) / 3;
    if (nx * (a + u / 2) + ny * (a - u / 2) < c) dep[k] = -Infinity;
  }
  kept.set(spr, { key, out }); return out;
}
/** A shadow on the ground (render/detail.js shadowOf), the same way: all of it lies on the ground under its origin. */
function cutShadow(g, S, nx, ny, c) {
  if (!g?.w) return g; const on = g.on.slice();
  for (let y = 0, k = 0; y < g.h; y++) for (let x = 0; x < g.w; x++, k++) if (on[k]) { const u = (x + g.ox + 0.5) / S, a = (y + g.oy + 0.5) / S; if (nx * (a + u / 2) + ny * (a - u / 2) < c) on[k] = 0; }
  return { ...g, on, runs: undefined };
}

const WIDE = 48;                                     // units: no part drawn straight into the picture reaches further from its origin
/** What is drawn straight into the picture (the crane of the repair engine): drawn, then what is behind the plane put back as it was. */
const cutLive = (live, nx, ny, c) => (f, sx, sy, d, S) => {
  const { W, H, FB, FD } = f, x0 = Math.max(0, Math.floor(sx - WIDE * S)), x1 = Math.min(W, Math.ceil(sx + WIDE * S)), y0 = Math.max(0, Math.floor(sy - WIDE * S)), y1 = Math.min(H, Math.ceil(sy + WIDE * S)), rows = [];
  for (let y = y0; y < y1; y++) rows.push([FB.slice(y * W + x0, y * W + x1), FD.slice(y * W + x0, y * W + x1)]);
  live(f, sx, sy, d, S);
  for (let y = y0; y < y1; y++) for (let x = x0, k = y * W + x0; x < x1; x++, k++) {
    const [col, dep] = rows[y - y0]; if (FD[k] === dep[x - x0]) continue; const u = (x - sx + 0.5) / S, v = (y - sy + 0.5) / S, a = v + (FD[k] - d - 2 * v) / 3;
    if (nx * (a + u / 2) + ny * (a - u / 2) < c) { FB[k] = col[x - x0]; FD[k] = dep[x - x0]; }
  }
};

/** An entry of the world view's `extra` with what is behind plane p cut off. */
export function cutEntry(s, p) {
  const c = -before(p, s.X, s.Y), { nx, ny } = p, out = { ...s, spr: s.spr?.w ? cutSprite(s.spr, s.S || 1, nx, ny, c) : s.spr };
  if (s.fine) out.fine = cutSprite(s.fine, 2, nx, ny, c);
  if (s.made) out.made = { ...s.made, spr: cutSprite(s.made.spr, 4, nx, ny, c), ground: cutShadow(s.made.ground, 4, nx, ny, c) };
  if (s.gear) out.cut = [nx, ny, c];
  if (s.live) out.live = cutLive(s.live, nx, ny, c);
  if (s.cast) out.cast = { ...s.cast, ground: cutShadow(s.cast.ground, s.cast.S, nx, ny, -before(p, s.cast.X, s.cast.Y)) };
  return out;
}
