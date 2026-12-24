// What a tap on the world means (PLAN §102). Three rounds, the nearest winning in each:
// 1. on a small thing as drawn: a switch, a signal, a train, a water tower or coal stage; one that is hidden
//    behind a building doesn't count, nor a train inside its depot;
// 2. on the picture of a depot or station, pixel for pixel, the one in front;
// 3. close by: whatever of these is nearest within a finger's width (44 px across on a touch screen at every
//    zoom), a village by its middle, so a big building takes no taps meant for its small neighbours.
import { toScreen, pick } from '../render/ghost.js';
import { switchSpots, carsOf, depotPart } from '../render/trains.js';
import { signalSpots } from '../render/signals.js';
import { stationSprites } from '../render/stations.js';
import { partSprite } from '../render/atlas.js';
import { isYard } from '../sim/rail/yardplan.js';
import { villageAt } from './village.js';

/** Half a finger, half a mouse's reach, in CSS pixels. */
export const FINGER = 22, MOUSE = 14;
const YARD_HIGH = 18;                 // how high (world pixels) a goods yard's gear counts over its tiles

/** Is (px, py) on a sprite's picture? Its depth there (higher: nearer), or null. */
function onPicture(cam, o, px, py) {
  const s = partSprite(o.name, o.th), [x, y] = toScreen(cam, o.X, o.Y, o.Z), i = Math.floor((px - x) / cam.vis) - s.ox, j = Math.floor((py - y) / cam.vis) - s.oy;
  if (i < 0 || j < 0 || i >= s.w || j >= s.h) return null;
  const d = s.dep[j * s.w + i]; return d === -Infinity ? null : d + o.X + o.Y + o.Z;
}
/** Distance from (px, py) to the line from a to b, on the screen. */
function toLine(px, py, [ax, ay], [bx, by]) { const dx = bx - ax, dy = by - ay, f = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + dx * f - px, ay + dy * f - py); }

/**
 * The thing a tap at (px, py) means: { kind: 'switch' | 'signal' | 'train' | 'place' | 'depot' | 'station' | 'village', of }, or null.
 * reach: how near counts, in the canvas's pixels.
 */
export function thingAt(w, cam, px, py, reach) {
  const v = cam.vis, st = w.stations, small = [], big = [], far = [];
  const near = (x, y, tiles) => Math.hypot(x - px, y - py) < reach + tiles * 24 * v;
  // the depots and stations, by their pictures
  for (const d of st.depots.values()) {
    const o = depotPart(w, d), [x, y] = toScreen(cam, o.X, o.Y, o.Z + 9); if (!near(x, y, 3)) continue;
    const z = onPicture(cam, o, px, py), t = { kind: 'depot', of: d }; if (z !== null) big.push({ ...t, z }); far.push({ ...t, d: Math.hypot(x - px, y - py) });
  }
  const hit = pick(w.map, cam, px, py), under = hit && st.stationAt(hit.x, hit.y);
  for (const s of st.list.values()) {
    const ts = st.tiles(s), Z = w.track.pieceZ(...ts[0], s.axis)[0] * 2, at = ([x, y]) => toScreen(cam, (x + 0.5) * 16, (y + 0.5) * 16, Z + 4), a = at(ts[0]), b = at(ts.at(-1)); if (toLine(px, py, a, b) > reach + 240 * v) continue;
    const t = { kind: 'station', of: s }; let z = under === s ? (hit.x + hit.y + 1) * 16 + Z : null;
    if (!isYard(s.cls)) stationSprites(w, s, o => { const k = onPicture(cam, o, px, py); if (k !== null && (z === null || k > z)) z = k; });
    else for (let up = 0; up <= YARD_HIGH && z === null; up += 6) { const h = pick(w.map, cam, px, py + up * v); if (h && st.stationAt(h.x, h.y) === s) z = (h.x + h.y + 1) * 16 + Z; }
    if (z !== null) big.push({ ...t, z }); far.push({ ...t, d: toLine(px, py, a, b) });
  }
  big.sort((a, b) => b.z - a.z); const front = big[0]?.z ?? -Infinity;
  // the small things; z: how near to the eye, to know what hides them
  const add = (kind, of, d, r, z) => { if (d < r && z > front - 12) small.push({ kind, of, d }); if (z > front - 12 || !big.length) far.push({ kind, of, d }); };
  for (const sp of switchSpots(w, cam)) add('switch', sp.s, Math.hypot(sp.x - px, sp.y - py), 8 * v, Infinity);               // its mark lies over everything
  for (const { g, x, y } of signalSpots(w, cam)) if (near(x, y, 1)) add('signal', g, Math.hypot(x - px, (y - py) * 0.7), 9 * v, (g.x + g.y + 1) * 16 + 14);
  for (const tr of w.trains.list.values()) for (const c of carsOf(w, tr)) {
    if (st.depotAt(Math.floor(c.X / 16), Math.floor(c.Y / 16))) continue;
    const l = c.len * 8 - 2, dx = Math.cos(c.th) * l, dy = Math.sin(c.th) * l, a = toScreen(cam, c.X - dx, c.Y - dy, c.Z + 6); if (near(...a, 2)) add('train', tr, toLine(px, py, a, toScreen(cam, c.X + dx, c.Y + dy, c.Z + 6)), 8 * v, c.X + c.Y + c.Z + 6);
  }
  for (const o of w.lineside.list.values()) { const [x, y] = toScreen(cam, (o.x + 0.5) * 16, (o.y + 0.5) * 16, w.map.corner(o.x, o.y) * 8); if (near(x, y, 3)) add('place', o, Math.max(0, toLine(px, py, [x, y], [x, y - 28 * v]) - 4 * v), 5 * v, (o.x + o.y + 1) * 16 + 14); }
  const best = l => l.sort((a, b) => a.d - b.d)[0];
  if (small.length) return best(small);
  if (big.length) return big[0];
  const vil = hit && villageAt(w, hit.x, hit.y);
  if (vil) { const [x, y] = toScreen(cam, (vil.x + vil.w / 2) * 16, (vil.y + vil.h / 2) * 16, w.map.corner(Math.floor(vil.x + vil.w / 2), Math.floor(vil.y + vil.h / 2)) * 8), d = Math.hypot(x - px, y - py); return best([...far.filter(q => q.d < Math.min(reach, d)), { kind: 'village', of: vil, d }]); }
  return best(far.filter(q => q.d < reach)) || null;
}
