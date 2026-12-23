// Junction templates (PLAN §5.1): common layouts placed in one go. A template snaps onto a plain
// straight line (the anchor tile) and is written in its own frame, once for lines along the grid and
// once for diagonal ones (`diag`). Along the grid: `a` tiles along
// the line (forward), `l` tiles across it (+ = to the right of forward, where R turns go). Each
// stroke is a Pieces-tool plan (turtle tokens, spans) from a head in that frame; strokes are laid
// one after another on one overlay, so what is already there (the line itself, the other track
// of a double line) is walked over and turns off it become switches. The result is one plan for
// the one build pipeline: the same ghost, check, price and undo as every other tool.
import { overlay } from './plan.js';
import { planPieces, SIDE_FOR } from './pieces.js';
import { pieceFor } from '../track/lay.js';
import { piecesOf, headingOut, isAxis, otherSide, PIECES, MID, HEAD, DX, DY } from '../track/bits.js';
import { NONE } from '../track/track.js';

/**
 * Strokes: { a, l, h: 0 (forward) | 4 (backward), dz?: quarters above the anchor, steps }.
 * Steps as planPieces takes them: token arrays, or { span, grade, n, type }.
 * diag: the same on a diagonal, for a line at heading 1 (+x and +y) entering tile (0, 0) through side 3, where
 * a turn R leads down along +y: { x, y (tiles), side: 3, h: 1, steps }; the second track runs through (0, 1).
 * double: the template expects (and lays) the second track of a double line at l = 1.
 */
export const TEMPLATES = {
  crossover: {
    double: true,
    strokes: [{ a: 0, l: 0, steps: [['3S']] }, { a: 0, l: 1, steps: [['3S']] }, { a: 1, l: 0, steps: [['R', 'S', 'L']] }],
    diag: [{ x: 0, y: 0, steps: [['4S']] }, { x: -1, y: 0, steps: [['4S']] }, { x: 0, y: 0, steps: [['R', 'L']] }],
  },
  scissors: {
    double: true,
    strokes: [{ a: 0, l: 0, steps: [['3S']] }, { a: 0, l: 1, steps: [['3S']] },
      { a: 1, l: 0, steps: [['R', 'S', 'L']] }, { a: 1, l: 1, steps: [['L', 'S', 'R']] }],
    diag: [{ x: 0, y: 0, steps: [['6S']] }, { x: -1, y: 0, steps: [['6S']] },
      { x: 0, y: 0, steps: [['R', 'L']] }, { x: 1, y: 1, side: 2, steps: [['L', 'R']] }],
  },
  loop: {                                            // a passing loop beside a single line
    strokes: [{ a: 0, l: 0, steps: [['13S']] }, { a: 1, l: 0, steps: [['R', 'S', 'L', '8S', 'L', 'S', 'R']] }],
    diag: [{ x: 0, y: 0, steps: [['24S']] }, { x: 0, y: 0, steps: [['R', 'L', '18S', 'L', 'R']] }],
  },
  junction: {                                        // a double line branching off to the right, flat (a diamond over the near track)
    double: true,
    strokes: [{ a: 0, l: 0, steps: [['7S']] }, { a: 0, l: 1, steps: [['7S']] },
      { a: 1, l: 0, steps: [['R', '6S', 'R', '4S']] }, { a: 3, l: 1, steps: [['R', '4S', 'R', '4S']] }],
    diag: [{ x: -1, y: -1, steps: [['8S']] }, { x: -1, y: 0, steps: [['6S']] },
      { x: 0, y: 0, steps: [['R', '8S']] }, { x: 1, y: 2, steps: [['R', '6S']] }],
  },
  throat: {                                          // a double line opening into four tracks (two crossovers, two splits)
    double: true,
    strokes: [{ a: 0, l: 0, steps: [['7S']] }, { a: 0, l: 1, steps: [['7S']] },
      { a: 1, l: 0, steps: [['R', 'S', 'L']] }, { a: 2, l: 1, steps: [['L', 'S', 'R']] },
      { a: 4, l: 0, steps: [['L', 'S', 'R', 'S']] }, { a: 3, l: 1, steps: [['R', 'S', 'L', '2S']] }],
    diag: [{ x: 0, y: 0, steps: [['10S']] }, { x: -1, y: 0, steps: [['10S']] },
      { x: 0, y: 0, steps: [['R', 'L']] }, { x: 1, y: 1, side: 2, steps: [['L', 'R']] },
      { x: 3, y: 2, side: 2, steps: [['L', 'R', '4S']] }, { x: 2, y: 3, steps: [['R', 'L', '4S']] }],
  },
  flying: {                                          // the far track's branch climbs, turns and crosses both tracks on a bridge
    double: true,
    strokes: [{ a: 0, l: 0, steps: [['13S']] }, { a: 0, l: 1, steps: [['13S']] },
      { a: 0, l: 0, steps: [['L', '7S', 'R', '4S++', 'R', '2S', 'R', 'S'], { span: 'bridge', grade: '', n: 4 }, ['4S--', 'L', '3S', 'R', '2S']] },
      { a: 10, l: 1, steps: [['R', '2S', 'R', '9S']] }],
    diag: [{ x: 0, y: 0, steps: [['14S']] }, { x: -1, y: 0, steps: [['14S']] },
      { x: 1, y: 0, side: 2, steps: [['L', 'R', '2S', 'R', '2S', '4S++'], { span: 'bridge', grade: '', n: 5 }, ['4S--', 'L', 'S', 'R', '2S']] },
      { x: 5, y: 6, steps: [['R', '15S']] }],
  },
  wye: {                                             // a triangle for turning trains, with a short tail
    strokes: [{ a: -1, l: 0, steps: [['5S']] }, { a: 0, l: 0, steps: [['R', '2S', 'R', '3S']] }, { a: 2, l: 0, h: 4, steps: [['L', '2S', 'L']] }],
    diag: [{ x: -1, y: -1, steps: [['12S']] }, { x: 0, y: 0, steps: [['R', '3S', 'R', '6S']] }, { x: 3, y: 3, side: 0, h: 5, steps: [['L', '2S', 'L']] }],
  },
};
export const TEMPLATE_NAMES = Object.keys(TEMPLATES);

const swapLR = t => t.replace(/[LR]/g, c => (c === 'L' ? 'R' : 'L'));
const mirrorStep = s => (Array.isArray(s) ? s.map(swapLR) : { ...s });

/**
 * Where a template can snap on: tile (x, y) with plain, straight track on the ground.
 * dir 0 / 1: along the line one way or the other; near: a point in the tile, [0..1, 0..1], to tell two
 * diagonal tracks through one tile apart.  Returns the anchor
 * { x, y, h, z (where the line enters the tile), g (its rise on this piece) } (diagonal: and side) or null.
 */
export function anchorAt(track, x, y, dir = 0, near = [0.5, 0.5]) {
  const ps = piecesOf(track.bitsAt(x, y) & 63), mid = p => PIECES[p].sides.reduce((a, s) => [a[0] + MID[s][0] / 2, a[1] + MID[s][1] / 2], [0, 0]), far = p => Math.hypot(mid(p)[0] - near[0], mid(p)[1] - near[1]);
  if (!ps.length || (ps.length > 1 && (ps.length > 2 || PIECES[ps[0]].sides.some(s => PIECES[ps[1]].sides.includes(s)) || isAxis(ps[0])))) return null;
  const p = ps.length > 1 && far(ps[1]) < far(ps[0]) ? ps[1] : ps[0], [za, zb] = track.pieceZ(x, y, p);
  if (isAxis(p)) return { x, y, h: (p === 0 ? 0 : 2) + (dir ? 4 : 0), z: dir ? zb : za, g: dir ? za - zb : zb - za };
  const s = PIECES[p].sides.find(q => (MID[q][0] > MID[otherSide(p, q)][0]) !== !!dir);       // dir 0: towards +x, on every tile of the line
  const [z, z2] = PIECES[p].sides[1] === s ? [za, zb] : [zb, za];
  return { x, y, h: headingOut(p, s), side: otherSide(p, s), z, g: z2 - z };
}

/**
 * The line's slope laid as a plane under a layout: quarters above the anchor's height at side s of tile (x, y).
 * A layout is planned as if the land under it were level, on a view of the track without the plane.
 */
const planeOf = a => {
  const pos = (x, y, s) => { const u = HEAD[a.h].map(Math.sign); return (x + MID[s][0]) * u[0] + (y + MID[s][1]) * u[1]; }, from = pos(a.x, a.y, a.side ?? SIDE_FOR[a.h]);
  return (x, y, s) => (a.g ? Math.floor(a.g * (pos(x, y, s) - from)) : 0);
};
function without(track, plane) {
  const v = Object.create(track);
  v.sideZ = (x, y, s, l = 0) => { const z = track.sideZ(x, y, s, l); return z === NONE ? z : z - plane(x, y, s); };
  return v;
}

/** The nearest place to snap on within a tile of the point (X, Y) (tiles), or null. */
export function snapAt(track, X, Y, dir = 0) {
  let best = null, d0 = 1.3;
  const x0 = Math.floor(X), y0 = Math.floor(Y);
  for (let y = y0 - 1; y <= y0 + 1; y++) for (let x = x0 - 1; x <= x0 + 1; x++) {
    const d = x === x0 && y === y0 ? 0 : Math.hypot(x + 0.5 - X, y + 0.5 - Y), near = [X - x, Y - y];
    if (d < d0 && anchorAt(track, x, y, dir, near)) { d0 = d; best = { x, y, near }; }
  }
  return best;
}

/** A diagonal stroke's head: its frame (heading 1 from side 3) mirrored, then turned to the line. */
function diagHead(anchor, st, mirror) {
  const q = (anchor.h - 1) / 2, side = s => ((mirror ? [1, 0, 3, 2][s] : s) + q) % 4;
  let { x, y } = anchor;
  if (anchor.side !== side(3)) { const out = otherSide(pieceFor(anchor.side, anchor.h), anchor.side); x += DX[out]; y += DY[out]; }      // the next point along
  let [dx, dy] = mirror ? [st.y, st.x] : [st.x, st.y];
  for (let k = 0; k < q; k++) [dx, dy] = [-dy, dx];
  const h = st.h || 1;
  return { x: x + dx, y: y + dy, side: side(st.side ?? 3), h: ((mirror ? 10 - h : h) + 2 * q) % 8, z: anchor.z };
}

/** The strokes of a template on this anchor. */
const strokesOf = (t, anchor) => (anchor.h % 2 ? t.diag : t.strokes);

/** The head of a stroke in the world, from the anchor: { x, y, side, h, z }. */
export function strokeHead(anchor, st, mirror) {
  if (anchor.h % 2) return diagHead(anchor, st, mirror);
  const H = anchor.h, R = (H + (mirror ? 6 : 2)) % 8, hs = (H + (st.h || 0)) % 8;
  const fx = DX[H / 2], fy = DY[H / 2], rx = DX[R / 2], ry = DY[R / 2];
  return { x: anchor.x + st.a * fx + st.l * rx, y: anchor.y + st.a * fy + st.l * ry, side: SIDE_FOR[hs], h: hs, z: anchor.z + (st.dz || 0) };
}

/** Is there a second track beside the anchor's, on the right (mirror: the left)? */
export function hasSecond(track, anchor, mirror) {
  const h = strokeHead(anchor, strokesOf(TEMPLATES.crossover, anchor)[1], mirror);
  return !!(track.bitsAt(h.x, h.y) & PIECES[pieceFor(h.side, h.h)].bit);
}

/**
 * The plan of template `name` at anchor (from anchorAt), mirrored to the left if asked.
 * Returns { pieces, spans, head, heads (each stroke's end), error } like planPieces (span indices across all strokes).
 */
export function planTemplate(track, anchor, name, mirror = false) {
  const t = TEMPLATES[name], o = overlay(track), pieces = [], spans = [];
  if (!t || !anchor) return { pieces, spans, head: null, error: 'template-none' };
  let head = null;
  const heads = [], plane = planeOf(anchor), view = anchor.g ? without(o, plane) : o, up = h => ({ ...h, z: h.z + plane(h.x, h.y, h.side) });
  if (anchor.g && strokesOf(t, anchor).some(st => st.steps.some(s => s.span))) return { pieces, spans, head, heads, error: 'layout-slope' };
  for (const st of strokesOf(t, anchor)) {
    const steps = mirror ? st.steps.map(mirrorStep) : st.steps;
    const r = planPieces(view, strokeHead(anchor, st, mirror), steps);
    if (r.error) return { pieces, spans, head, heads, error: anchor.g && r.error === 'height' ? 'layout-slope' : r.error };
    if (anchor.g) for (const q of r.pieces) { const [a, b] = PIECES[q.p].sides; q.za += plane(q.x, q.y, a); q.zb += plane(q.x, q.y, b); }
    const off = spans.length;
    spans.push(...r.spans);
    for (const q of r.pieces) {
      const sp = q.span === undefined ? undefined : q.span + off;
      pieces.push(sp === undefined ? { ...q } : { ...q, span: sp });
      o.laying = sp === undefined ? null : spans[sp].span;
      o.add(q.x, q.y, q.p, q.za, q.zb);
      o.laying = null;
    }
    head = up(r.head); heads.push(head);
  }
  return { pieces, spans, head, heads, error: null };
}

/** Tiles a template's plan covers, for the hover outline: [[x, y]]. */
export const planTiles = plan => [...new Map(plan.pieces.map(q => [q.y * 65536 + q.x, [q.x, q.y]])).values()];

