// The Pieces tool's plan (PLAN §4.2): a build head (a point with a heading and a height) and the
// steps placed from it. Steps are presses of a button (press.js) or turtle tokens (S, L, R with a grade); they are
// laid on an overlay, so the plan never touches the track until it is built. Track already there
// is walked over, and a turn off an existing line becomes a switch.
import { layPath } from '../track/lay.js';
import { layPress, layCrossing } from './press.js';
import { overlay } from './plan.js';
import { PIECES, HEAD, otherSide, headingOut, piecesOf } from '../track/bits.js';
import { planSpan } from './bridges.js';
import { crossing, waterNear } from './crossing.js';

/** Palette entries -> turns; bridge and tunnel are spans (bridges.js). */
export const PALETTE = { straight: ['S'], left: ['L'], right: ['R'], tightLeft: ['L', 'L'], tightRight: ['R', 'R'], bridge: 'bridge', tunnel: 'tunnel' };
export const GRADES = ['auto', '--', '-', '', '+', '++'];     // with the land, steep down, down, level, up, steep up
export const SIDE_FOR = [2, 2, 3, 3, 0, 0, 1, 1];      // a head on open ground enters its tile here for each heading

/**
 * Lay the steps from head on an overlay of track. A step is an array of tokens, a press { press, grade } or a span
 * { span: 'bridge' | 'tunnel', type (null: automatic), grade, n? (length in pieces; else found) }.
 * Returns { pieces: [{ x, y, p, za, zb, span? }] (new ones only, in order; span: index into spans),
 * spans: [{ span, why, height, over }], head (after the last step), error: null | message | code,
 * stepEnds: [piece count after each step], notes: [{ code, step }] what the presses did besides what was asked (press.js) }.
 */
export function planPieces(track, head, steps) {
  const o = overlay(track), pieces = [], stepEnds = [], spans = [], notes = [];
  o.lay = (x, y, p, za, zb) => { pieces.push({ x, y, p, za, zb }); o.add(x, y, p, za, zb); };
  o.span = r => {
    const i = spans.length;
    spans.push({ span: r.span, why: r.why, height: r.height, over: r.over });
    o.laying = r.span;
    for (const q of r.pieces) { pieces.push({ x: q.x, y: q.y, p: q.p, za: q.za, zb: q.zb, span: i }); o.add(q.x, q.y, q.p, q.za, q.zb); }
    o.laying = null;
  };
  let h = { ...head }, error = null;
  for (const step of steps) {
    if (step.span) {
      const r = planSpan(o, h, step.span, step.type || null, step.grade || '', step.n || 0);
      if (r.why && !r.why.startsWith('type') && step.span === 'bridge' && !step.n && waterNear(o, h)) {      // no such bridge as it lies: over the water all the same
        const c = crossing(o, h, step.type || null, step.grade || '');
        if (c.why) { error = c.why; break; }
        try { h = layCrossing(o, c, step.grade || '', notes); } catch (e) { error = e.code || e.message; break; }
      } else { if (!r.span) { error = r.why; break; } o.span(r); h = { ...r.head }; }
    } else {
      try { h = step.press ? layPress(o, h, step, notes) : layPath(o, h, step); } catch (e) { error = e.code || e.message; break; }
    }
    for (const n of notes) n.step ??= stepEnds.length;
    stepEnds.push(pieces.length);
  }
  return { pieces, spans, head: h, error, stepEnds, notes };
}

/** Can this palette entry be placed from the plan's head? */
export function canPlace(track, head, steps, entry, grade = '', type = null) {
  return !planPieces(track, head, [...steps, tokensFor(entry, grade, type)]).error;
}

/** The step of a palette entry with a slope (GRADES): a press (press.js) for track, or a span; type: a bridge type or null. */
export function tokensFor(entry, grade, type = null) {
  if (typeof PALETTE[entry] === 'string') return { span: PALETTE[entry], type: entry === 'bridge' ? type : null, grade: grade === 'auto' && entry !== 'bridge' ? '' : grade };
  return { press: PALETTE[entry], grade };
}

/**
 * A head at point (side s of tile (x, y)) leaving piece p of that tile outwards: the next tile
 * across the point, entered through the opposite side, at the track's height there.
 */
export function headLeaving(track, x, y, p, s) {
  const h = headingOut(p, s), z = track.sideZ(x, y, s, PIECES[p].layer);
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
