// Signals in the world (E2, PLAN §27.4): the semaphores as sprites, their arms moving to what they show;
// on each post a lamp that can be told at every zoom (PLAN §105); while the tool is on, arrow marks; the block overlay of the Signals tool: every block
// its own colour, one with a train in it red and dashed.
import { pxLine, pxEdge, pxPoly, pxDisc } from './marks.js';
import { TILE } from '../sim/map.js';
import { MID, PIECES, headingOut, HEAD } from '../sim/track/bits.js';
import { toScreen } from './ghost.js';
import { pieceLine } from './wearline.js';
import { held } from '../sim/rail/path.js';

const LEFT = 6.4;                                          // world units from the track's middle (models/signals.js)
export const BLOCK_COLOURS = ['#3a9cf5', '#ffd94a', '#5a34c8', '#a8f5da'], BUSY = '#ff4a3a';

const spot = (w, g) => [(g.x + MID[g.s][0]) * TILE, (g.y + MID[g.s][1]) * TILE, w.track.sideZ(g.x, g.y, g.s, PIECES[g.p].layer) * 2];
/** The unit vector a train at signal g runs along. */
function ahead(g) { const [x, y] = HEAD[headingOut(g.p, g.s)], l = Math.hypot(x, y); return [x / l, y / l]; }

const arms = new WeakMap();                                // signal -> how far its arm is up (0..1)
/** add(kind, heading, go (0..1), X, Y, Z) for each; seen(X, Y, Z): is it on the screen? */
export function signalSprites(world, add, seen) {
  for (const g of world.signals.list.values()) {
    const at = spot(world, g); if (!seen(...at)) continue;
    const go = world.signals.shows(g).go ? 1 : 0, was = arms.get(g) ?? go, now = Math.max(was - 0.12, Math.min(was + 0.12, go));
    arms.set(g, now);
    add(g.kind, headingOut(g.p, g.s) * Math.PI / 4, now, ...at);
  }
}

/** Green: go; yellow: free, it clears when a train comes; red: something is in the way. Each lighter than the next, and red has a bar: not by colour alone. */
export const LAMPS = { go: '#4dff8e', wait: '#ffc42e', stop: '#e8261c' };
export const lampOf = (world, g) => { const s = world.signals.shows(g); return s.go ? 'go' : s.wait ? 'wait' : 'stop'; };
/** The lamps, on top of the posts, over the finished picture: as bright at night. */
export function drawLamps(ctx, world, cam) {
  if (cam.isMap) return;
  const r = Math.max(4, 2 * Math.round(1.6 * cam.vis) + 2);
  for (const g of world.signals.list.values()) {
    const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), [x, y] = toScreen(cam, X + dy * LEFT, Y - dx * LEFT, Z + (g.kind === 'block' ? 26.5 : 33.5)); if (x < -20 || y < -20 || x > cam.W + 20 || y > cam.H + 20) continue;
    const l = lampOf(world, g), X0 = Math.round(x / 2) * 2, Y0 = Math.round(y / 2) * 2, b = Math.round(r / 4) * 2; pxDisc(ctx, x, y, r, LAMPS[l]); if (r < 6) continue;
    ctx.fillStyle = '#ffffff'; if (l === 'stop') ctx.fillRect(X0 - b, Y0 - 2, 2 * b, r > 8 ? 4 : 2); else ctx.fillRect(X0 - b, Y0 - b, 2, 2);
  }
}

/** Where a signal is on the screen, for tapping it: [{ g, x, y }]. */
export function signalSpots(world, cam) {
  return [...world.signals.list.values()].map(g => { const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), [x, y] = toScreen(cam, X + dy * LEFT, Y - dx * LEFT, Z + 14); return { g, x, y }; });
}

/** An arrow beside the track, from the signal's foot the way it is for. */
export function signalMark(ctx, world, cam, g, fill) {
  const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), cx = X + dy * LEFT * 1.5, cy = Y - dx * LEFT * 1.5, at = k => toScreen(cam, cx + dx * k, cy + dy * k, Z);
  const [x, y] = at(0), [x1, y1] = at(1), l = Math.hypot(x1 - x, y1 - y), ux = (x1 - x) / l, uy = (y1 - y) / l, r = Math.max(8, 7 * cam.vis), w = Math.max(4, 2 * Math.round(1.2 * cam.vis)), from = 0.6 * r, tip = 5 * r, neck = 3 * r;
  const p = (a, b) => [x + ux * a - uy * b, y + uy * a + ux * b], h = w / 2;
  pxPoly(ctx, [p(from, -h), p(neck, -h), p(neck, -r), p(tip, 0), p(neck, r), p(neck, h), p(from, h)], fill);
}

let made = '', colours = new Map(), owner = null;
/** Block number -> colour, blocks that meet at a signal in different ones. */
function colouring(world) {
  const sig = world.signals, parts = sig.parts();
  if (made === sig.made && owner === world) return colours;
  const near = new Map(), join = (a, b) => { if (a !== b) near.set(a, (near.get(a) || new Set()).add(b)); };
  for (const g of sig.list.values()) { const q = sig.beyond(g); if (!q) continue; const a = parts.get(world.claims.key(g)), b = parts.get(world.claims.key(q)); join(a, b); join(b, a); }
  colours = new Map(); made = sig.made; owner = world;
  for (const b of new Set(parts.values())) { const used = [...(near.get(b) || [])].map(o => colours.get(o)); colours.set(b, BLOCK_COLOURS.find(c => !used.includes(c)) || BLOCK_COLOURS[0]); }
  return colours;
}

export function drawBlocks(ctx, world, cam) {
  const col = colouring(world), parts = world.signals.parts(), busy = new Set(), W = world.map.w, lines = new Map();
  for (const tr of world.trains.list.values()) { for (const q of tr.path.slice(held(tr))) busy.add(parts.get(world.claims.key(q))); for (const k of tr.res) busy.add(parts.get(k)); }
  for (const [k, b] of parts) {
    const t = Math.floor(k / 12), [sx, sy] = toScreen(cam, (t % W) * TILE, Math.floor(t / W) * TILE, 0);
    if (sx < -40 || sx > cam.W + 40 || sy < -40 || sy > cam.H + 300 * cam.vis) continue;
    const c = busy.has(b) ? BUSY : col.get(b); if (!lines.has(c)) lines.set(c, []);
    lines.get(c).push(pieceLine(world, cam, k));
  }
  ctx.save();
  const w = Math.max(2, 3.5 * cam.vis);
  for (const list of lines.values()) for (const q of list) pxEdge(ctx, q, w);
  for (const [c, list] of lines) for (const q of list) { pxLine(ctx, q, c, w); if (c === BUSY) pxLine(ctx, q, '#ffffff', Math.max(2, w - 4), { dash: [4, 6] }); }
  ctx.restore();
}
