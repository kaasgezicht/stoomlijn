// Signals in the world (E2, PLAN §27.4): the semaphores as sprites, their arms moving to what they show;
// on each post a lamp that can be told at every zoom (PLAN §105); while the tool is on, small arrows on the track (PLAN §120); the block overlay of the Signals tool: every block
// its own colour, one with a train in it red and dashed.
import { pxLine, pxEdge, pxPoly, pxDisc, pxRing } from './marks.js';
import { TILE } from '../sim/map.js';
import { MID, PIECES, headingOut, HEAD, otherSide } from '../sim/track/bits.js';
import { toScreen } from './ghost.js';
import { pieceLine } from './wearline.js';
import { held } from '../sim/rail/path.js';
import { nextJoint, partner } from '../sim/build/signalplan.js';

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
const HIGH = { block: 26.5, path: 33.5, oneway: 33.5 };    // its lamp over the rails
const lampAt = (world, cam, g) => { const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g); return toScreen(cam, X + dy * LEFT, Y - dx * LEFT, Z + HIGH[g.kind]); };

let rowOf = new Map(), rowMade = -1, rowWorld = null;
/** Signal -> the nearest signals before and after it on the track, a few joints on at most. */
function rows(world) {
  if (rowWorld === world && rowMade === world.graph.version) return rowOf;
  rowOf = new Map(); rowMade = world.graph.version; rowWorld = world;
  for (const g of world.signals.list.values()) { const l = []; for (const back of [true, false]) for (let q = nextJoint(world, g, back), n = 0; q && n < 4; q = nextJoint(world, q, back), n++) { const o = world.signals.get(q.x, q.y, q.p, q.s) || partner(world, q); if (o) { l.push(o); break; } } rowOf.set(g, l); }
  return rowOf;
}
/** How large the lamp of signal g is (half its width): never wider than the way to the next lamp, so that a row stays a row. */
export function lampSize(world, cam, g) {
  let r = Math.max(4, 2 * Math.round(1.6 * cam.vis) + 2); const [x, y] = lampAt(world, cam, g);
  for (const o of rows(world).get(g) || []) { const [a, b] = lampAt(world, cam, o); r = Math.min(r, Math.max(2, 2 * Math.floor(Math.hypot(a - x, b - y) / 4))); }
  return r;
}
/** The lamps, on top of the posts, over the finished picture: as bright at night. */
export function drawLamps(ctx, world, cam) {
  if (cam.isMap) return;
  for (const g of world.signals.list.values()) {
    const [x, y] = lampAt(world, cam, g); if (x < -20 || y < -20 || x > cam.W + 20 || y > cam.H + 20) continue;
    const r = lampSize(world, cam, g), l = lampOf(world, g), X0 = Math.round(x / 2) * 2, Y0 = Math.round(y / 2) * 2, b = Math.round(r / 4) * 2;
    if (r < 4) { ctx.fillStyle = LAMPS[l]; ctx.fillRect(X0 - r, Y0 - r, 2 * r, 2 * r); continue; }
    pxDisc(ctx, x, y, r, LAMPS[l]); if (r < 6) continue;
    ctx.fillStyle = '#ffffff'; if (l === 'stop') ctx.fillRect(X0 - b, Y0 - 2, 2 * b, r > 8 ? 4 : 2); else ctx.fillRect(X0 - b, Y0 - b, 2, 2);
  }
}

/** Where a signal is on the screen, for tapping it: [{ g, x, y (its middle), foot, lamp, arrow: the middle of its arrow }]. */
export function signalSpots(world, cam, list = world.signals.list.values()) {
  return [...list].map(g => {
    const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), at = z => toScreen(cam, X + dy * LEFT, Y - dx * LEFT, Z + z), [x, y] = at(14), k = partner(world, g) ? 3 : 0;
    return { g, x, y, foot: at(0), lamp: at(HIGH[g.kind]), arrow: toScreen(cam, X + dx * k, Y + dy * k, Z) };
  });
}

/** How far it is on the screen from the joint of g to the next one, on the side where that is less. */
function roomAt(world, cam, g) {
  const at = q => toScreen(cam, ...spot(world, q)), o = world.signals.beyond(g), [x, y] = at(g);
  return Math.min(...[g, o].filter(Boolean).map(q => { const [a, b] = at({ ...q, s: otherSide(q.p, q.s) }); return Math.hypot(a - x, b - y); }));
}
/** The arrow of a signal, a small head on the track at its joint: its three corners, or null where there is no room. Of a pair each has half of it. big: the picked one's. */
export function markShape(world, cam, g, big = false) {
  const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), [x, y] = toScreen(cam, X, Y, Z), [x1, y1] = toScreen(cam, X + dx, Y + dy, Z), l = Math.hypot(x1 - x, y1 - y), ux = (x1 - x) / l, uy = (y1 - y) / l;
  const two = !!partner(world, g), room = 0.8 * roomAt(world, cam, g), L = big ? Math.max(two ? 24 : 16, (two ? 22 : 15) * cam.vis) : Math.min(room, (two ? 17 : 12) * cam.vis); if (L < 8) return null;
  const tip = L / 2 - 2, foot = two ? 2 : -tip, r = Math.max(2, 0.55 * (two ? L / 2 : L) - 1), p = (a, b) => [x + ux * a - uy * b, y + uy * a + ux * b];      // 2 px of it are its rim
  return [p(tip, 0), p(foot, r), p(foot, -r)];
}
export function signalMark(ctx, world, cam, g, fill, big = false) {
  const [x, y] = toScreen(cam, ...spot(world, g)); if (x < -40 || y < -40 || x > cam.W + 40 || y > cam.H + 40) return;
  const s = markShape(world, cam, g, big); if (s) pxPoly(ctx, s, fill);
}
/** A gold ring on the land round a joint: the picked signal, or a place for one. */
export function jointRing(ctx, world, cam, g, k = 1) { const [x, y] = toScreen(cam, ...spot(world, g)), r = k * Math.max(24, 17 * cam.vis); pxRing(ctx, x, y, r + 2, r / 2 + 2, 8, '#100c10'); pxRing(ctx, x, y, r, r / 2, 4, '#ffd94a'); }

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
