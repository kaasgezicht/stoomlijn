// Junction templates (PLAN §5.1): common layouts placed in one go. A template snaps onto a plain
// straight line along an axis (the anchor tile) and is written in its own frame: `a` tiles along
// the line (forward), `l` tiles across it (+ = to the right of forward, where R turns go). Each
// stroke is a Pieces-tool plan (turtle tokens, spans) from a head in that frame; strokes are laid
// one after another on one overlay, so what is already there (the line itself, the other track
// of a double line) is walked over and turns off it become switches. The result is one plan for
// the one build pipeline: the same ghost, check, price and undo as every other tool.
import { overlay } from './plan.js';
import { planPieces, SIDE_FOR } from './pieces.js';
import { piecesOf, DX, DY } from '../track/bits.js';

/**
 * Strokes: { a, l, h: 0 (forward) | 4 (backward), dz?: quarters above the anchor, steps }.
 * Steps as planPieces takes them: token arrays, or { span, grade, n, type }.
 * double: the template expects (and lays) the second track of a double line at l = 1.
 */
export const TEMPLATES = {
  crossover: {
    double: true,
    strokes: [{ a: 0, l: 0, steps: [['3S']] }, { a: 0, l: 1, steps: [['3S']] }, { a: 1, l: 0, steps: [['R', 'S', 'L']] }],
  },
  scissors: {
    double: true,
    strokes: [{ a: 0, l: 0, steps: [['3S']] }, { a: 0, l: 1, steps: [['3S']] },
      { a: 1, l: 0, steps: [['R', 'S', 'L']] }, { a: 1, l: 1, steps: [['L', 'S', 'R']] }],
  },
  loop: {                                            // a passing loop beside a single line
    strokes: [{ a: 0, l: 0, steps: [['13S']] }, { a: 1, l: 0, steps: [['R', 'S', 'L', '8S', 'L', 'S', 'R']] }],
  },
  junction: {                                        // a double line branching off to the right, flat (a diamond over the near track)
    double: true,
    strokes: [{ a: 0, l: 0, steps: [['7S']] }, { a: 0, l: 1, steps: [['7S']] },
      { a: 1, l: 0, steps: [['R', '7S']] }, { a: 3, l: 1, steps: [['R', '5S']] }],
  },
  throat: {                                          // a double line opening into four tracks (two crossovers, two splits)
    double: true,
    strokes: [{ a: 0, l: 0, steps: [['7S']] }, { a: 0, l: 1, steps: [['7S']] },
      { a: 1, l: 0, steps: [['R', 'S', 'L']] }, { a: 2, l: 1, steps: [['L', 'S', 'R']] },
      { a: 4, l: 0, steps: [['L', 'S', 'R', 'S']] }, { a: 3, l: 1, steps: [['R', 'S', 'L', '2S']] }],
  },
  flying: {                                          // the far track's branch climbs, turns and crosses both tracks on a bridge
    double: true,
    strokes: [{ a: 0, l: 0, steps: [['26S']] }, { a: 0, l: 1, steps: [['26S']] },
      { a: 0, l: 0, steps: [['L', '9S', 'R', '4S++', 'R', '2S', 'R'], { span: 'bridge', grade: '', n: 6 }, ['4S--', 'L', '3S', 'R', '2S']] },
      { a: 13, l: 1, steps: [['R', '2S', 'R', '9S']] }],
  },
  wye: {                                             // a triangle for turning trains, with a short tail
    strokes: [{ a: -1, l: 0, steps: [['5S']] }, { a: 0, l: 0, steps: [['R', '2S', 'R', '3S']] }, { a: 2, l: 0, h: 4, steps: [['L', '2S', 'L']] }],
  },
};
export const TEMPLATE_NAMES = Object.keys(TEMPLATES);

const swapLR = t => t.replace(/[LR]/g, c => (c === 'L' ? 'R' : 'L'));
const mirrorStep = s => (Array.isArray(s) ? s.map(swapLR) : { ...s });

/**
 * Where a template can snap on: tile (x, y) with a plain straight axis piece on the ground.
 * dir 0 / 1: along the line one way or the other. Returns the anchor { x, y, h, z } or null.
 */
export function anchorAt(track, x, y, dir = 0) {
  const ps = piecesOf(track.bitsAt(x, y) & 63);
  if (ps.length !== 1 || ps[0] > 1) return null;
  const h = (ps[0] === 0 ? 0 : 2) + (dir ? 4 : 0), [za, zb] = track.pieceZ(x, y, ps[0]);
  if (za !== zb) return null;
  return { x, y, h, z: za };
}

/** The head of a stroke in the world, from the anchor: { x, y, side, h, z }. */
export function strokeHead(anchor, st, mirror) {
  const H = anchor.h, R = (H + (mirror ? 6 : 2)) % 8, hs = (H + (st.h || 0)) % 8;
  const fx = DX[H / 2], fy = DY[H / 2], rx = DX[R / 2], ry = DY[R / 2];
  return { x: anchor.x + st.a * fx + st.l * rx, y: anchor.y + st.a * fy + st.l * ry, side: SIDE_FOR[hs], h: hs, z: anchor.z + (st.dz || 0) };
}

/**
 * The plan of template `name` at anchor (from anchorAt), mirrored to the left if asked.
 * Returns { pieces, spans, head, heads (each stroke's end), error } like planPieces (span indices across all strokes).
 */
export function planTemplate(track, anchor, name, mirror = false) {
  const t = TEMPLATES[name], o = overlay(track), pieces = [], spans = [];
  if (!t || !anchor) return { pieces, spans, head: null, error: 'template-none' };
  let head = null;
  const heads = [];
  for (const st of t.strokes) {
    const steps = mirror ? st.steps.map(mirrorStep) : st.steps;
    const r = planPieces(o, strokeHead(anchor, st, mirror), steps);
    if (r.error) return { pieces, spans, head, heads, error: r.error };
    const off = spans.length;
    spans.push(...r.spans);
    for (const q of r.pieces) {
      const sp = q.span === undefined ? undefined : q.span + off;
      pieces.push(sp === undefined ? { ...q } : { ...q, span: sp });
      o.laying = sp === undefined ? null : spans[sp].span;
      o.add(q.x, q.y, q.p, q.za, q.zb);
      o.laying = null;
    }
    head = r.head; heads.push(r.head);
  }
  return { pieces, spans, head, heads, error: null };
}

/** Tiles a template's plan covers, for the hover outline: [[x, y]]. */
export const planTiles = plan => [...new Map(plan.pieces.map(q => [q.y * 65536 + q.x, [q.x, q.y]])).values()];

