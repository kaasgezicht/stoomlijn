// The Draw tool's plan (PLAN §4.2): a stroke over the map becomes pieces. First the way across the
// tiles: an A* search over (tile, entry side, heading, last turn) for the cheapest run of pieces
// that stays near the stroke, in its order: wide curves (one 45-degree turn, then straight on),
// a tight curve (two turns in a row) only where the stroke bends too sharply. A stroke that crosses
// itself crosses its own track straight over (a diamond). Starting on a gold
// ring or a line extends or branches from it; ending on track joins it. Then the heights
// (heights.js: level, or following the land, with bridges and tunnels where needed). The result is
// steps for planPieces (pieces.js), so the ghost, the price and the reasons come as for Pieces.
import { FLAG } from '../map.js';
import { PIECES, DX, DY, MID, opposite, otherSide, pointId } from '../track/bits.js';
import { pieceFor } from '../track/lay.js';
import { SIDE_FOR, headOnGround } from './pieces.js';
import { settleHeights } from './settle.js';
import { crossesWell } from './heights.js';
import { razable } from './bridges.js';

const STEP = 0.25;            // stroke resample spacing (tiles)
const CORRIDOR = 2.5;         // the track stays within this many tiles of the stroke
const MAX_NODES = 60000;      // search budget
const TURN = 2.5, TIGHT = 4, WIGGLE = 1.5;   // costs of a turn, a second turn the same way at once, a turn back at once
const RIM = 2;                 // tiles from the edge of the map where a stroke ends
const HOUSE = 15;              // a village house: round it if that is near, else it comes down
const AROUND = 2000;             // a tile where no track can lie so: the line goes round it if it can

/** Resample a stroke [[x, y] tiles] to points STEP apart: { pts: [[x, y, s]], len }. */
export function resample(stroke) {
  const pts = [[stroke[0][0], stroke[0][1], 0]];
  let s = 0, [px, py] = stroke[0], carry = 0;
  for (let i = 1; i < stroke.length; i++) {
    const [x, y] = stroke[i], d = Math.hypot(x - px, y - py);
    if (d < 1e-9) continue;
    let t = STEP - carry;
    while (t <= d) { pts.push([px + (x - px) * t / d, py + (y - py) * t / d, s + t]); t += STEP; }
    carry = d - (t - STEP); s += d; px = x; py = y;
  }
  const last = pts[pts.length - 1];
  if (s - last[2] > 1e-6) pts.push([px, py, s]);
  return { pts, len: s };
}

/** Nearest stroke point to (x, y) near stroke position s0 (so loops in the stroke are followed in order). */
function nearest(st, x, y, s0) {
  const { pts } = st, i0 = Math.max(0, Math.floor((s0 - 1.5) / STEP)), i1 = Math.min(pts.length - 1, Math.ceil((s0 + 4) / STEP));
  let best = { d: Infinity, s: s0 };
  for (let i = i0; i <= i1; i++) { const d = Math.hypot(pts[i][0] - x, pts[i][1] - y); if (d < best.d) best = { d, s: pts[i][2] }; }
  return best;
}

/** Does the stroke come back near itself? (Then the search watches for its own track.) */
function returns({ pts }) {
  for (let i = 0; i < pts.length; i += 3) for (let j = i + 24; j < pts.length; j += 3) if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < 2 * CORRIDOR) return true;
  return false;
}
/** May the run at node n go on with heading h2? Where it came through this point before, both times must be straight over, at an angle. */
function clearOfItself(n, h2) {
  let next = h2;                                                          // the heading each point is left by
  for (let a = n, k = 0; a; a = a.prev, k++) {
    if (k && a.pt === n.pt && !crossesWell(a.h, next, n.h, h2)) return false;
    next = a.move?.h;
  }
  return true;
}

/** A small binary heap on .f. */
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(n) { const a = this.a; a.push(n); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l].f < a[m].f) m = l; if (r < a.length && a[r].f < a[m].f) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top;
  }
}

/** Is there track at point (side s of tile x, y) that a piece arriving at heading h could run on into? */
function joinsAt(track, x, y, s, h) {
  const nx = x + DX[s], ny = y + DY[s], o = opposite(s);
  if (!track.map.inside(nx, ny)) return false;
  const bits = track.bitsAt(nx, ny) & 63;
  return [h, (h + 1) % 8, (h + 7) % 8].some(h2 => { const p = pieceFor(o, h2); return p >= 0 && bits & PIECES[p].bit; });
}

/**
 * The run of pieces along a stroke. start: a head { x, y, side, h, z } (a ring or a line's point),
 * or null (open ground: any heading from the stroke's first tile). Returns { moves: [{ tok (-1 L,
 * 0 S, 1 R), x, y, p, sIn, sOut, h }], head (where it starts), joined (ends on track), error }.
 */
export function strokePath(track, stroke, start = null) {
  const map = track.map, off = stroke.findIndex(([x, y]) => x < RIM || y < RIM || x > map.w - RIM || y > map.h - RIM);
  if (off >= 0) stroke = stroke.slice(0, off);                             // over the edge of the map: as far as track can go
  if (off >= 0 && stroke.length < 2) return { moves: [], head: start, joined: false, error: 'edge' };
  const st = resample(stroke);
  if (st.len < 0.75) return { moves: [], head: start, joined: false, error: 'draw-short' };
  const open = new Heap(), seen = new Set(), loops = returns(st), pt = (x, y, s) => pointId(map.w, x, y, s);
  let own = false;                                                        // was a way left out for its own track?
  const starts = start ? [start] : SIDE_FOR.map((_, h) => headOnGround(map, Math.floor(stroke[0][0]), Math.floor(stroke[0][1]), h));
  for (const hd of starts) {
    const m = MID[hd.side], s = nearest(st, hd.x + m[0], hd.y + m[1], 0).s;
    open.push({ f: st.len - s, g: 0, x: hd.x, y: hd.y, side: hd.side, h: hd.h, last: 0, s, pt: pt(hd.x, hd.y, hd.side), prev: null, move: null, head: hd });
  }
  // ending on (or right next to) track: only a run that joins it counts
  const [lx, ly] = stroke[stroke.length - 1];
  let wantJoin = false;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.inside(Math.floor(lx) + dx, Math.floor(ly) + dy) && track.bitsAt(Math.floor(lx) + dx, Math.floor(ly) + dy) & 63) wantJoin = true;
  let goal = null, nodes = 0;
  while (open.size && !goal) {
    const n = open.pop();
    const key = `${n.x},${n.y},${n.side},${n.h},${n.last}${loops ? `,${Math.floor(n.s / 6)}` : ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (++nodes > MAX_NODES) break;
    if (n.done) { goal = n; break; }
    for (const tok of [0, -1, 1]) {
      const h2 = (n.h + tok + 8) % 8, p = pieceFor(n.side, h2);
      if (p < 0) continue;
      if (loops && !clearOfItself(n, h2)) { own = true; continue; }
      const out = otherSide(p, n.side), ex = n.x + MID[out][0], ey = n.y + MID[out][1];
      const nx = n.x + DX[out], ny = n.y + DY[out];
      if (nx < 1 || ny < 1 || nx >= map.w - 1 || ny >= map.h - 1) continue;
      const near = nearest(st, ex, ey, n.s);
      if (near.d > CORRIDOR || near.s < n.s - 0.75) continue;
      const len = PIECES[p].len;
      let g = n.g + len * (1 + 2 * near.d * near.d);
      const f = map.flagsAt(n.x, n.y), wet = f & FLAG.water ? 1 : 0;
      if ((tok && (wet || n.wet)) || f & FLAG.built) g += razable(map, n.x, n.y) ? HOUSE : AROUND;   // only a straight bridge goes over water and lands beyond it
      if (tok) g += TURN + (tok === n.last ? TIGHT : tok === -n.last ? WIGGLE : 0);
      const move = { tok, x: n.x, y: n.y, p, sIn: n.side, sOut: out, h: h2 };
      const child = { g, f: g + st.len - near.s, x: nx, y: ny, side: opposite(out), h: h2, last: tok, wet, s: near.s, pt: pt(n.x, n.y, out), prev: n, move, head: n.head };
      const end = !wantJoin && near.s >= st.len - 0.75 && near.d <= 1;
      const joined = near.s >= st.len - 3 && n.prev && joinsAt(track, n.x, n.y, out, h2) && !(track.bitsAt(n.x, n.y) & PIECES[p].bit);
      if ((end || joined) && !(loops && !clearOfItself(child, -1))) { child.done = true; child.joined = !!joined; child.f = g - (joined ? 1 : 0); }
      open.push(child);
    }
  }
  if (!goal) return { moves: [], head: start, joined: false, error: nodes > MAX_NODES ? 'draw-far' : own ? 'draw-self' : 'draw-none' };
  const moves = [];
  for (let n = goal; n.move; n = n.prev) moves.push(n.move);
  moves.reverse();
  const head = { x: goal.head.x, y: goal.head.y, side: goal.head.side, h: goal.head.h, z: goal.head.z };
  if (goal.head.ground) head.ground = true;
  return { moves, head, joined: goal.joined, error: null };
}

/**
 * The Draw tool's steps for a stroke. mode: 'level' | 'follow'. Returns { head, steps (for
 * planPieces), joined, error, profile (see heights.js) }.
 */
export function drawSteps(track, stroke, start = null, mode = 'follow') {
  const r = strokePath(track, stroke, start);
  if (r.error) return { head: r.head, steps: [], joined: false, error: r.error, profile: null };
  if (!start) r.head.ground = true;
  if (!r.joined) while (r.moves.length > 1 && track.map.flagsAt(r.moves.at(-1).x, r.moves.at(-1).y) & FLAG.water) r.moves.pop();      // it ends in water: as far as the bank
  const hz = settleHeights(track, r.moves, r.head, mode, r.joined);
  if (hz.error) return { head: r.head, steps: [], joined: r.joined, error: hz.error, profile: null };
  return { head: r.head, steps: hz.steps, joined: r.joined, error: null, profile: hz.profile, eased: !!hz.eased };
}

