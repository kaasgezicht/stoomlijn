// Signals in the world (E2, PLAN §27.4): the semaphores as sprites, their arms moving to what they show;
// zoomed out, and for the tool's plan, arrow marks; the block overlay of the Signals tool: every block
// its own colour, one with a train in it red and dashed.
import { TILE } from '../sim/map.js';
import { MID, PIECES, headingOut, HEAD } from '../sim/track/bits.js';
import { toScreen } from './ghost.js';
import { pieceLine } from './wearline.js';

const LEFT = 6.4;                                          // world units from the track's middle (models/signals.js)
export const BLOCK_COLOURS = ['#4ab4ff', '#ffd94a', '#b78cff', '#5fe0b0'], BUSY = '#ff4a3a';

const spot = (w, g) => [(g.x + MID[g.s][0]) * TILE, (g.y + MID[g.s][1]) * TILE, w.track.sideZ(g.x, g.y, g.s, PIECES[g.p].layer) * 2];
/** The unit vector a train at signal g runs along. */
function ahead(g) { const [x, y] = HEAD[headingOut(g.p, g.s)], l = Math.hypot(x, y); return [x / l, y / l]; }

const arms = new WeakMap();                                // signal -> how far its arm is up (0..1)
/** seen(X, Y, Z): is it on the screen? */
export function signalSprites(world, add, seen) {
  for (const g of world.signals.list.values()) {
    const at = spot(world, g); if (!seen(...at)) continue;
    const go = world.signals.shows(g).go ? 1 : 0, was = arms.get(g) ?? go, now = Math.max(was - 0.12, Math.min(was + 0.12, go));
    arms.set(g, now);
    add(`signal.${g.kind}`, headingOut(g.p, g.s) * Math.PI / 4, ...at, now > 0.99 ? 0.8 : now * 0.75);
  }
}

/** Where a signal is on the screen, for tapping it: [{ g, x, y }]. */
export function signalSpots(world, cam) {
  return [...world.signals.list.values()].map(g => { const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), [x, y] = toScreen(cam, X + dy * LEFT, Y - dx * LEFT, Z + 14); return { g, x, y }; });
}

/** An arrow beside the track, pointing the way the signal is for. */
export function signalMark(ctx, world, cam, g, fill) {
  const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), cx = X + dy * LEFT * 1.6, cy = Y - dx * LEFT * 1.6;
  const [x, y] = toScreen(cam, cx, cy, Z), [x1, y1] = toScreen(cam, cx + dx, cy + dy, Z), l = Math.hypot(x1 - x, y1 - y), ux = (x1 - x) / l, uy = (y1 - y) / l, r = Math.max(5, 6 * cam.vis);
  ctx.beginPath(); ctx.moveTo(x + ux * r * 1.6, y + uy * r * 1.6); ctx.lineTo(x - ux * r - uy * r, y - uy * r + ux * r); ctx.lineTo(x - ux * r * 0.4, y - uy * r * 0.4); ctx.lineTo(x - ux * r + uy * r, y - uy * r - ux * r); ctx.closePath();
  ctx.lineWidth = 2; ctx.strokeStyle = '#141414'; ctx.stroke(); ctx.fillStyle = fill; ctx.fill();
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
  for (const tr of world.trains.list.values()) { for (const q of tr.path) busy.add(parts.get(world.claims.key(q))); for (const k of tr.res) busy.add(parts.get(k)); }
  for (const [k, b] of parts) {
    const t = Math.floor(k / 12), [sx, sy] = toScreen(cam, (t % W) * TILE, Math.floor(t / W) * TILE, 0);
    if (sx < -40 || sx > cam.W + 40 || sy < -40 || sy > cam.H + 300 * cam.vis) continue;
    const c = busy.has(b) ? BUSY : col.get(b); if (!lines.has(c)) lines.set(c, []);
    lines.get(c).push(pieceLine(world, cam, k));
  }
  ctx.save(); ctx.lineCap = 'butt';
  const w = Math.max(2, 3.5 * cam.vis), draw = (list, style, width) => { ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath(); for (const [a, b] of list) { ctx.moveTo(...a); ctx.lineTo(...b); } ctx.stroke(); };
  for (const [c, list] of lines) {
    draw(list, 'rgba(20, 20, 20, 0.55)', w + 2); draw(list, c, w);
    if (c === BUSY) { ctx.setLineDash([5, 6]); draw(list, '#ffffff', w * 0.6); ctx.setLineDash([]); }
  }
  ctx.restore();
}
