// The Pieces tool's plan (PLAN §4.2): a build head (a point with a heading and a height) and the
// steps placed from it. Steps are turtle tokens (S, L, R with a grade on straights); they are
// laid on an overlay, so the plan never touches the track until it is built. Track already there
// is walked over, and a turn off an existing line becomes a switch.
import { layPath } from '../track/lay.js';
import { overlay } from './plan.js';
import { PIECES, HEAD, otherSide, headingOut, piecesOf } from '../track/bits.js';

/** Palette entries -> tokens (before the grade). */
export const PALETTE = { straight: ['S'], left: ['L'], right: ['R'], tightLeft: ['L', 'L'], tightRight: ['R', 'R'] };
export const GRADES = ['', '+', '++', '-', '--'];     // level, easy up, steep up, easy down, steep down
export const SIDE_FOR = [2, 2, 3, 3, 0, 0, 1, 1];      // a head on open ground enters its tile here for each heading

/**
 * Lay the steps (arrays of tokens) from head on an overlay of track.
 * Returns { pieces: [{ x, y, p, za, zb }] (new ones only, in order), head (after the last step),
 * error: null | message, stepEnds: [piece count after each step] }.
 */
export function planPieces(track, head, steps) {
  const o = overlay(track), pieces = [], stepEnds = [];
  o.lay = (x, y, p, za, zb) => { pieces.push({ x, y, p, za, zb }); o.add(x, y, p, za, zb); };
  let h = { ...head }, error = null;
  for (const step of steps) {
    try { h = layPath(o, h, step); } catch (e) { error = e.message; break; }
    stepEnds.push(pieces.length);
  }
  return { pieces, head: h, error, stepEnds };
}

/** Can this palette entry be placed from the plan's head? (Some turns need the other kind of point.) */
export function canPlace(track, head, steps, entry, grade = '') {
  return !planPieces(track, head, [...steps, tokensFor(entry, grade)]).error;
}

/** The tokens of a palette entry with a grade (grades only go on straights). */
export function tokensFor(entry, grade) {
  return PALETTE[entry].map(t => (t === 'S' ? t + grade : t));
}

/**
 * A head at point (side s of tile (x, y)) leaving piece p of that tile outwards: the next tile
 * across the point, entered through the opposite side, at the track's height there.
 */
export function headLeaving(track, x, y, p, s) {
  const h = headingOut(p, s), z = track.sideZ(x, y, s);
  const nx = x + [1, 0, -1, 0][s], ny = y + [0, 1, 0, -1][s];
  return { x: nx, y: ny, side: (s + 2) & 3, h, z };
}

/** Heads at the open ends of the track: one per end that continues nowhere (the gold rings). */
export function openEnds(track, graph) {
  const out = [];
  for (const n of graph.nodes.values()) {
    if (n.kind !== 'end') continue;
    for (const e of n.ends) out.push({ point: n.id, ...headLeaving(track, e.x, e.y, e.p, e.s), from: [e.x, e.y, e.p, e.s] });
  }
  return out;
}

/** A head on open ground in tile (x, y) at heading h, at the land's middle height (quarters). */
export function headOnGround(map, x, y, h) {
  const c = map.tileCorners(x, y), lvl = Math.round(c.reduce((a, b) => a + b, 0) / 4);
  return { x, y, side: SIDE_FOR[(h + 8) % 8], h: (h + 8) % 8, z: lvl * 4 };
}

/** Turn a head on open ground by 45 degrees (dir +1 clockwise, -1 anticlockwise). */
export const turnHead = (head, dir) => ({ ...head, h: (head.h + dir + 8) % 8, side: SIDE_FOR[(head.h + dir + 8) % 8] });

/** Where the head points: the world direction of its heading (for the arrow). */
export const headDir = head => HEAD[head.h];

/** The pieces of tile (x, y) and their two points, to start a branch from a line. */
export function tilePoints(track, x, y) {
  return piecesOf(track.bitsAt(x, y)).flatMap(p => PIECES[p].sides.map(s => ({ p, s, other: otherSide(p, s) })));
}
