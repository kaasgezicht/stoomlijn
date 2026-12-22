// The turning preview in the store (PLAN §55): an engine with its tender, or a wagon, on a turntable, from the atlas:
// 32 headings, or 64 and its wheels turning if it is a detailed one (PLAN §70). It turns slowly by itself; drag sideways (mouse or finger) to turn it by hand, after which it waits a while.
// turnHtml() puts a canvas in a panel; turnTick() draws the canvases that are there, only when the heading changed. The
// heading is shared, so a panel written afresh goes on where it was. Someone who asked for less motion turns it by hand only.
import { Frame } from '../render/frame.js';
import { C } from '../render/voxel.js';
import { STOCK } from '../sim/data.js';
import { T } from './strings.js';
import { stockParts, theAtlas, fineParts, putParts } from './portrait.js';

const N = 64, STEP = Math.PI * 2 / N, PACE = 130, REST = 4000, PX_STEP = 3.5, ROLL = 0.011, FRAME = 40;       // ms a heading; ms it waits after a drag; screen pixels a heading; how far wheels roll a ms, ms between their pictures
const COL = Object.fromEntries(Object.entries({ grass: '#5f9a48', tuft: '#74ac52', dark: '#4c8240', stone: '#8d8a86', edge: '#5c5a5c', pit: '#3a3330', pitlit: '#4a423c', plank: '#7a5a3a', gap: '#5b4028', rail: '#c9ced6', side: '#2a2622' }).map(([k, h]) => [k, C(h)]));
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const still = { k: 28, next: 0, x: null, dist: 0, last: 0 };      // heading, when it goes on, the drag, how far the wheels rolled, when they were last drawn

/** Half the length of an engine or wagon with its tender (world units). */
export const halfOf = kind => { const p = (STOCK.locos[kind] || STOCK.wagons[kind]).parts; return (p.reduce((s, q) => s + q.len, 0) + STOCK.gap * (p.length - 1)) * 8; };
/** The size of a kind's picture (sprite pixels): engines all the same, wagons all the same. */
export const sizeOf = kind => (STOCK.locos[kind] ? { W: 128, H: 80, r: 38 } : { W: 82, H: 56, r: 24 });

export function turnHtml(kind) {
  const { W, H } = sizeOf(kind);
  return `<canvas class="turn" data-turn="${kind}" width="${W}" height="${H}" style="width:${W * 2}px;height:${H * 2}px" role="img" aria-label="${T.rail.locos[kind] || T.rail.wagonNames[kind]}" title="${T.depot.turnTip}"></canvas>`;
}

/** The table under it: a stone ring, a pit, and a deck with rails at heading th. */
function table(f, cx, cy, r, th, m) {
  const c = Math.cos(th), s = Math.sin(th);
  for (let v0 = 0; v0 < f.H; v0++) for (let u0 = 0; u0 < f.W; u0++) {
    const x = (u0 / m) | 0, y = (v0 / m) | 0;
    const a = x - cx, b = (y - cy) * 2, X = (a + b) / 2, Y = (b - a) / 2, d = Math.hypot(X, Y), u = X * c + Y * s, v = Math.abs(Y * c - X * s);
    let col = d < r + 3 ? 'stone' : ((x * 7 + y * 13 + ((x * y) >> 2)) % 23 === 0 ? 'tuft' : (x * 5 + y * 11) % 31 === 0 ? 'dark' : 'grass');
    if (d >= r + 2.2 && d < r + 3) col = 'edge';
    if (d < r) col = v < 6 ? (Math.abs(v - 3) < 0.6 ? 'rail' : ((u % 3) + 3) % 3 < 0.8 ? 'gap' : 'plank') : v < 7 ? 'side' : (x * 7 + y * 13 + ((x * y) >> 2)) % 19 ? 'pit' : 'pitlit';
    f.FB[v0 * f.W + u0] = COL[col];
  }
}
const frames = new Map();
function draw(canvas, k) {
  const kind = canvas.dataset.turn, { W, H, r } = sizeOf(kind), th = k * STEP; if (!theAtlas()) return;
  const parts = stockParts(kind, th), m = fineParts(parts) ? 2 : 1, key = W * m; canvas.dataset.live = m > 1 ? 1 : ''; if (!frames.has(key)) frames.set(key, new Frame(W * m, H * m));      // double density if it has that
  const f = frames.get(key), cx = W >> 1, cy = H - Math.ceil(r * 0.71) - 4; f.clear(0); table(f, cx, cy, r, th, m); putParts(f, parts.map(p => ({ ...p, Z: 1, dist: still.dist })), cx, cy, m);
  if (canvas.width !== W * m) { canvas.width = W * m; canvas.height = H * m; }
  f.present(canvas.getContext('2d')); canvas.dataset.k = k;
}

/** What a picture shows of the shared heading: the plain sprites have only every other one. */
const headingFor = c => (c.dataset.live ? still.k : still.k & ~1);

/** Draw the turning pictures in `root`; now: ms. */
export function turnTick(root, now) {
  const list = root.querySelectorAll('canvas.turn'); if (!list.length) return;
  if (still.x === null && now >= still.next && !calm?.matches) { still.k = (still.k + 1) % N; still.next = now + PACE; }
  const roll = !calm?.matches && now - still.last >= FRAME; if (roll) { still.dist += Math.min(200, now - still.last) * ROLL; still.last = now; }
  for (const c of list) { const k = headingFor(c); if (c.dataset.k !== String(k) || (roll && c.dataset.live)) draw(c, k); }
}
/** Drags on the turning pictures in `root`. */
export function turnDrags(root) {
  root.addEventListener('pointerdown', e => { if (e.target.matches?.('canvas.turn')) { still.x = e.clientX; e.target.setPointerCapture(e.pointerId); } });
  root.addEventListener('pointermove', e => {
    if (still.x === null) return; const n = Math.trunc((e.clientX - still.x) / PX_STEP); if (!n) return;
    still.k = (((still.k - n) % N) + N) % N; still.x += n * PX_STEP; for (const c of root.querySelectorAll('canvas.turn')) draw(c, headingFor(c));
  });
  for (const ev of ['pointerup', 'pointercancel']) root.addEventListener(ev, e => { if (still.x !== null) { still.x = null; still.next = e.timeStamp + REST; } });
}
