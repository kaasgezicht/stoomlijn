// What a tap with the Signals tool means (T1, PLAN §120): a signal as it is drawn, from its foot to its lamp and its arrow, before the
// track beside it; of several the nearest; and where a tap on track puts a new one.
import { pick } from '../render/ghost.js';
import { pieceLine } from '../render/wearline.js';
import { signalSpots } from '../render/signals.js';
import { posts } from '../sim/build/signalplan.js';
import { piecesOf, PIECES } from '../sim/track/bits.js';

export const REACH = 22;                                   // px on the page round a finger
const CLEAR = 4;                                           // so much nearer the track must be than the signal
const far = (px, py, [x, y]) => Math.hypot(px - x, py - y);
/** Distance from (px, py) to the line from a to b, on the screen. */
export function toLine(px, py, [ax, ay], [bx, by]) { const dx = bx - ax, dy = by - ay, f = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + dx * f - px, ay + dy * f - py); }

/** The piece of ground track nearest to a point of the screen: { x, y, p, s (its nearest end), d, side: which side of it } or null. */
export function pieceNear(w, cam, px, py) {
  const h = pick(w.map, cam, px, py); if (!h) return null;
  let best = null;
  for (let y = h.y - 5; y <= h.y + 5; y++) for (let x = h.x - 5; x <= h.x + 5; x++) for (const p of w.track.inside(x, y) ? piecesOf(w.track.bitsAt(x, y)) : []) {
    if (PIECES[p].layer) continue;
    const [[ax, ay], [bx, by]] = pieceLine(w, cam, w.claims.key({ x, y, p })), dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))), d = Math.hypot(px - ax - dx * t, py - ay - dy * t);
    if (!best || d < best.d) best = { x, y, p, s: PIECES[p].sides[t < 0.5 ? 0 : 1], d, side: Math.sign((px - ax) * dy - (py - ay) * dx) };
  }
  return best && best.d < Math.max(16, 14 * cam.vis) ? best : null;
}
/** Which way along piece q has the tapped side on its left: does it leave through side s? */
export const leftOf = (q, s) => (q.side > 0) === (s === PIECES[q.p].sides[1]);

/** The signals within reach (canvas px) of a point, the nearest first: [{ g, d: how far it is as drawn }]. Posts in a row stand over each other: then the nearest foot, middle, lamp or arrow decides. */
export function signalsNear(w, cam, px, py, reach) {
  const out = [];
  for (const { g, x, y, foot, lamp, arrow } of signalSpots(w, cam)) {
    if (Math.abs(x - px) > reach + 30 * cam.vis || Math.abs(y - py) > reach + 40 * cam.vis) continue;
    const d = Math.min(toLine(px, py, foot, lamp), far(px, py, arrow)); if (d > reach) continue;
    out.push({ g, d, by: d + 0.25 * Math.min(far(px, py, foot), far(px, py, [x, y]), far(px, py, lamp), far(px, py, arrow)) });
  }
  return out.sort((a, b) => a.by - b.by);
}

/**
 * What a tap at (px, py) means: { g: that signal }, { put: { x, y, p, s } } a new one there, for the way whose left was tapped, { why } why none
 * can stand there, or null (no track, no signal). It never means a change of a signal.
 */
export function tapMeaning(w, cam, px, py, reach) {
  const near = signalsNear(w, cam, px, py, reach)[0], q = pieceNear(w, cam, px, py), sig = w.signals; if (!q) return near ? { g: near.g } : null;
  const [a, b] = PIECES[q.p].sides, one = { x: q.x, y: q.y, p: q.p, s: q.s }, two = { ...one, s: q.s === a ? b : a }, why = sig.whyNot(one.x, one.y, one.p, one.s);
  const end = !why ? one : !sig.whyNot(two.x, two.y, two.p, two.s) ? two : null; if (!end) return near ? { g: near.g } : { why };
  const o = sig.beyond(end), other = { x: o.x, y: o.y, p: o.p, s: o.s }, there = [end, other].map(e => sig.get(e.x, e.y, e.p, e.s)).filter(Boolean);
  if (near && (there.length || near.d <= q.d + CLEAR)) return { g: near.g };
  return there.length ? { g: posts(w).get(there[0]).g } : { put: leftOf(q, end.s) ? end : other };
}
