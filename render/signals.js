// Signals in the world (E2, PLAN §27.4): the semaphores as sprites, their arms moving to what they show;
// on each post a lamp that can be told at every zoom (PLAN §105), in two halves on one for both directions (PLAN §128); while the tool is on, small arrows on the track (PLAN §120); the block overlay of the Signals tool: every block
// its own colour, one with a train in it red and dashed.
import { pxLine, pxEdge, pxPoly, pxDisc, pxRing } from './marks.js';
import { TILE } from '../sim/map.js';
import { MID, PIECES, headingOut, HEAD, otherSide } from '../sim/track/bits.js';
import { toScreen } from './ghost.js';
import { pieceLine } from './wearline.js';
import { held } from '../sim/rail/path.js';
import { TALLER } from '../models/signals.js';
import { nextJoint, partner, posts, standing, twin } from '../sim/build/signalplan.js';

const LEFT = 6.4;                                          // world units from the track's middle (models/signals.js)
export const BLOCK_COLOURS = ['#3a9cf5', '#ffd94a', '#5a34c8', '#a8f5da'], BUSY = '#ff4a3a';

const spot = (w, g) => [(g.x + MID[g.s][0]) * TILE, (g.y + MID[g.s][1]) * TILE, w.track.sideZ(g.x, g.y, g.s, PIECES[g.p].layer) * 2];
/** The unit vector a train at signal g runs along. */
function ahead(g) { const [x, y] = HEAD[headingOut(g.p, g.s)], l = Math.hypot(x, y); return [x / l, y / l]; }

const arms = new WeakMap();                                // signal -> how far its arm is up (0..1)
/** add(kind, heading, go (0..1), back (the other arm of one for both directions, or null), X, Y, Z) for each post; seen(X, Y, Z): is it on the screen? */
export function signalSprites(world, add, seen) {
  const arm = g => { const go = world.signals.shows(g).go ? 1 : 0, was = arms.get(g) ?? go, now = Math.max(was - 0.12, Math.min(was + 0.12, go)); arms.set(g, now); return now; };
  for (const g of standing(world)) { const at = spot(world, g), o = posts(world).get(g).o; if (seen(...at)) add(g.kind, headingOut(g.p, g.s) * Math.PI / 4, arm(g), o && arm(o), ...at); }
}

/** Green: go; yellow: free, it clears when a train comes; red: something is in the way. Each lighter than the next, and red has a bar: not by colour alone. */
export const LAMPS = { go: '#4dff8e', wait: '#ffc42e', stop: '#e8261c' };
export const lampOf = (world, g) => { const s = world.signals.shows(g); return s.go ? 'go' : s.wait ? 'wait' : 'stop'; };
const HIGH = { block: 26.5, path: 33.5, oneway: 33.5 };    // its lamp over the rails
const first = (world, g) => posts(world).get(g)?.g || g, highOf = (world, g) => HIGH[g.kind] + (g.back || posts(world).get(g)?.o ? TALLER : 0);
const lampAt = (world, cam, q) => { const g = first(world, q), [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g); return toScreen(cam, X + dy * LEFT, Y - dx * LEFT, Z + highOf(world, g)); };

let rowOf = new Map(), rowMade = -1, rowWorld = null;
/** Signal -> the nearest posts before and after it on the track, a few joints on at most. */
function rows(world) {
  if (rowWorld === world && rowMade === world.graph.version) return rowOf;
  rowOf = new Map(); rowMade = world.graph.version; rowWorld = world;
  for (const g of standing(world)) { const l = []; for (const back of [true, false]) for (let q = nextJoint(world, g, back), n = 0; q && n < 4; q = nextJoint(world, q, back), n++) { const o = world.signals.get(q.x, q.y, q.p, q.s) || partner(world, q); if (o) { l.push(o); break; } } rowOf.set(g, l); }
  return rowOf;
}
/** How large the lamp of signal g is (half its width): never wider than the way to the next lamp, so that a row stays a row. */
export function lampSize(world, cam, g) {
  g = first(world, g); let r = Math.max(4, 2 * Math.round(1.6 * cam.vis) + 2); if (r > 4 && posts(world).get(g)?.o) r += 2;      // for both directions: room for two halves
  const [x, y] = lampAt(world, cam, g);
  for (const o of rows(world).get(g) || []) { const [a, b] = lampAt(world, cam, o); r = Math.min(r, Math.max(2, 2 * Math.floor(Math.hypot(a - x, b - y) / 4))); }
  return r;
}
export const HALVES = 8;                                   // a lamp this large has room for two halves
/** What a small lamp shows for both directions: red when both are red, else the lighter one. */
export const lighter = (a, b) => ['go', 'wait', 'stop'].find(l => l === a || l === b);
/** Which way the half of signal g lies from the middle of the lamp, on the side its trains come from: [x, y], one of them 0. */
export function halfOf(world, cam, g) { const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), [a, b] = toScreen(cam, X, Y, Z), [c, d] = toScreen(cam, X - dx, Y - dy, Z); return Math.abs(c - a) > 0.3 * Math.abs(d - b) ? [Math.sign(c - a), 0] : [0, Math.sign(d - b)]; }
/** One lamp in two halves with a dark line between them: a what signal g shows, b its other half. Each has its mark: a bar for red, a glint for the others. */
function twoLamps(ctx, world, cam, g, x, y, r, a, b) {
  const [hx, hy] = halfOf(world, cam, g), X = Math.round(x / 2) * 2, Y = Math.round(y / 2) * 2, R = r + 4, u = 2 * Math.round(r / 4), t = r > 10 ? 4 : 2, k = r > 8 ? u - 2 : 4;
  for (const [l, s] of [[a, 1], [b, -1]]) {
    const far = (hx || hy) * s > 0; ctx.save(); ctx.beginPath(); ctx.rect(X - (hx && far ? 0 : R), Y - (hy && far ? 0 : R), hx ? R : 2 * R, hy ? R : 2 * R); ctx.clip();
    pxDisc(ctx, x, y, r, LAMPS[l]); ctx.restore(); ctx.fillStyle = '#ffffff';
    if (l !== 'stop') ctx.fillRect(X + (hx && far ? 2 : -u), Y + (hy && far ? 2 : -u), 2, 2);
    else if (hx) ctx.fillRect(far ? X + 2 : X - 2 - k, Y - 2, k, t); else ctx.fillRect(X - u, far ? Y + u - 2 : Y - u, 2 * u, 2);
  }
  ctx.fillStyle = '#100c10'; if (hx) ctx.fillRect(X - 2, Y - r, 4, 2 * r); else ctx.fillRect(X - r, Y - 2, 2 * r, 4);
}
/** The lamps, on top of the posts, over the finished picture: as bright at night. */
export function drawLamps(ctx, world, cam) {
  if (cam.isMap) return;
  for (const g of standing(world)) {
    const [x, y] = lampAt(world, cam, g); if (x < -20 || y < -20 || x > cam.W + 20 || y > cam.H + 20) continue;
    const o = posts(world).get(g).o, r = lampSize(world, cam, g), a = lampOf(world, g), l = o && r < HALVES ? lighter(a, lampOf(world, o)) : a, X0 = Math.round(x / 2) * 2, Y0 = Math.round(y / 2) * 2, b = Math.round(r / 4) * 2;
    if (r < 4) { ctx.fillStyle = LAMPS[l]; ctx.fillRect(X0 - r, Y0 - r, 2 * r, 2 * r); continue; }
    if (o && r >= HALVES) { twoLamps(ctx, world, cam, g, x, y, r, a, lampOf(world, o)); continue; }
    pxDisc(ctx, x, y, r, LAMPS[l]); if (r < 6) continue;
    ctx.fillStyle = '#ffffff'; if (l === 'stop') ctx.fillRect(X0 - b, Y0 - 2, 2 * b, r > 8 ? 4 : 2); else ctx.fillRect(X0 - b, Y0 - b, 2, 2);
  }
}

/** Where a signal is on the screen, for tapping it, one for both directions once: [{ g, x, y (its middle), foot, lamp, arrow: the middle of its arrow }]. */
export function signalSpots(world, cam, list = standing(world)) {
  return [...list].map(g => {
    const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), at = z => toScreen(cam, X + dy * LEFT, Y - dx * LEFT, Z + z), [x, y] = at(14), k = partner(world, g) && !twin(world, g) ? 3 : 0;
    return { g, x, y, foot: at(0), lamp: at(highOf(world, g)), arrow: toScreen(cam, X + dx * k, Y + dy * k, Z) };
  });
}

/** How far it is on the screen from the joint of g to the next one, on the side where that is less. */
function roomAt(world, cam, g) {
  const at = q => toScreen(cam, ...spot(world, q)), o = world.signals.beyond(g), [x, y] = at(g);
  return Math.min(...[g, o].filter(Boolean).map(q => { const [a, b] = at({ ...q, s: otherSide(q.p, q.s) }); return Math.hypot(a - x, b - y); }));
}
/** The arrow of a signal, a small head on the track at its joint: its three corners, or null where there is no room. big: the picked one's.
 * For both directions one arrow with two heads (both: one planned); two kinds at one joint have half of the room each. */
export function markShape(world, cam, g, big = false, both = !!twin(world, g)) {
  const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), [x, y] = toScreen(cam, X, Y, Z), [x1, y1] = toScreen(cam, X + dx, Y + dy, Z), l = Math.hypot(x1 - x, y1 - y), ux = (x1 - x) / l, uy = (y1 - y) / l;
  const two = both || !!partner(world, g), room = 0.8 * roomAt(world, cam, g), L = big ? Math.max(two ? 24 : 16, (two ? 22 : 15) * cam.vis) : Math.min(room, (two ? 17 : 12) * cam.vis); if (L < 8) return null;
  const tip = L / 2 - 2, foot = two ? 2 : -tip, r = Math.max(2, 0.55 * (two ? L / 2 : L) - 1), p = (a, b) => [x + ux * a - uy * b, y + uy * a + ux * b];      // 2 px of it are its rim
  if (both) { const n = Math.min(foot + 2, tip - 2), q = Math.max(1, r * 0.4); return [p(tip, 0), p(n, r), p(n, q), p(-n, q), p(-n, r), p(-tip, 0), p(-n, -r), p(-n, -q), p(n, -q), p(n, -r)]; }
  return [p(tip, 0), p(foot, r), p(foot, -r)];
}
export function signalMark(ctx, world, cam, g, fill, big = false, both = undefined) {
  const [x, y] = toScreen(cam, ...spot(world, g)); if (x < -40 || y < -40 || x > cam.W + 40 || y > cam.H + 40) return;
  const s = markShape(world, cam, g, big, both); if (s) pxPoly(ctx, s, fill);
}
const AWAY = 26;                                           // world units from the joint to an arrow to choose from
/** Where the arrow stands that means "the direction of g" when one of two is chosen, on the screen. */
export function waySpot(world, cam, g) { const [X, Y, Z] = spot(world, g), [dx, dy] = ahead(g), k = Math.max(AWAY, 40 / cam.vis); return toScreen(cam, X + dx * k, Y + dy * k, Z); }
export function wayArrow(ctx, world, cam, g, fill) {
  const [x, y] = waySpot(world, cam, g), [a, b] = toScreen(cam, ...spot(world, g)), l = Math.hypot(x - a, y - b), ux = (x - a) / l, uy = (y - b) / l, r = Math.max(20, 14 * cam.vis);
  pxPoly(ctx, [[1, 0], [0, 0.62], [0, 0.22], [-1, 0.22], [-1, -0.22], [0, -0.22], [0, -0.62]].map(([u, v]) => [x + r * (ux * u - uy * v), y + r * (uy * u + ux * v)]), fill);
}
/** The way of trains at signal g as an arrow of text, as it looks on the screen. */
export function screenWay(g) { const [dx, dy] = ahead(g); return '→↘↓↙←↖↑↗'[(Math.round(Math.atan2(dx + dy, dx - dy) / (Math.PI / 4)) + 8) % 8]; }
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
