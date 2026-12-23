// What stands before a wall that faces +x (PLAN §75): bay windows, gables with carved boards, steps and porches, shop fronts,
// awnings, balconies, signs. x: the wall's face; c: the middle along y. S: pixels a world unit.
import { P, box, cylZ, hash } from '../../render/voxel.js';
import { skin, roof } from './parts.js';
import { letters } from '../locos/plates.js';
import { bargeboard } from './walls.js';

/** A bay with slanted sides, `floors` of [sill, head] heights, a lead roof (or one of slates: cap 'slate') with an iron crest. */
export function bay(S, { x, c, half = 2.5, deep = 1.9, floors = [[2.4, 6.4]], top, kind = 'red', trim = 'ashlar', glass = 'glassE', cap = 'lead', paint = 'paintW', foot = 'wallB' }) {
  const inn = (X, Y, g = 0) => Math.abs(Y - c) <= half - Math.max(0, X - x - g * 0.5) * 0.55 + g && X <= x + deep + g, w = half - deep * 0.55, front = X => X > x + deep - 0.45;
  const n = (X, Y) => (front(X + 0.15) && Math.abs(Y - c) < w ? [1, 0, 0] : [0.5, Math.sign(Y - c), 0]);
  const part = (z0, z1, g, m) => P([x - 0.2, c - half - g, z0, x + deep + g, c + half + g, z1], (X, Y) => inn(X, Y, g), m, (X, Y, Z, e) => (Z > z1 - e ? [0, 0, 1] : n(X, Y)));
  const bar = S >= 4 ? 0.14 : S >= 2 ? 0.25 : 0;
  const face = (X, Y, Z) => {
    const fl = floors.find(([a, b]) => Z > a - 0.5 && Z < b + 0.6); if (!fl) return Z < 1.4 ? foot : skin(kind, Y, Z, S);
    const [z0, z1] = fl; if (Z < z0 || Z > z1) return trim;
    const mid = z0 + (z1 - z0) * 0.55;
    if (front(X)) { const a = Math.abs(Y - c); if (S >= 2 && a > w - 0.3) return trim; if (a < bar || (S >= 2 && Math.abs(Z - mid) < bar)) return paint; return S >= 4 && a > w - 0.75 && Z > mid - 1.1 ? 'blind' : glass; }
    if (X < x + 0.35 || X > x + deep - 0.75) return trim;
    return S >= 2 && Math.abs(Z - mid) < bar ? paint : glass;
  };
  const out = [part(-3, top, 0, face), part(top - 0.1, top + 0.4, 0.35, trim)];
  if (cap === 'lead') { out.push(part(top + 0.4, top + 0.7, 0.1, 'lead')); if (S >= 4) { for (let y = c - w; y <= c + w + 0.01; y += 0.65) out.push(box(x + deep - 0.3, x + deep, y - 0.12, y + 0.12, top + 0.7, top + 1.3, 'castI')); out.push(box(x + deep - 0.3, x + deep, c - w, c + w, top + 1.3, top + 1.5, 'castI')); } } else out.push(P([x - 0.2, c - half - 0.4, top + 0.4, x + deep + 0.4, c + half + 0.4, top + 2.6], (X, Y, Z) => inn(X, Y, 0.4 - (Z - top - 0.4) * 0.8), (X, Y, Z) => (S >= 4 && ((Z + 40) % 0.75) < 0.25 ? 'slateVd' : 'slateV'), (X, Y) => (front(X + 0.9) ? [0.6, 0, 0.8] : [0.3, Math.sign(Y - c) * 0.6, 0.8])));
  return out;
}

/** A gable standing in the front wall over y = c: its own little roof running back, a round or sash window (m: wallOf's material). */
export function frontGable(S, { x, c, hw = 3.1, z0, z1, back = 7, m, cover = 'slate', board = 'paintW', out = 0.9 }) {
  const k = (z1 - z0) / hw;
  return [P([x - 1, c - hw + 0.4, z0 - 0.6, x, c + hw - 0.4, z1], (X, Y, Z) => Z <= z1 - 0.3 - Math.abs(Y - c) * k, m, () => [1, 0, 0]), ...roof({ axis: 'x', c, hw: hw + 0.4, a: x - back, b: x + out, z0: z0 - 0.4, z1: z1 + 0.5, S, t: 0.5, cover, crest: cover === 'slate' && S >= 4 }), ...bargeboard('x', c, hw + 0.4, x + out, z0 - 0.4, z1 + 0.55, S, { m: board })];
}

/** Steps up to a door, their top at z. */
export const steps = (x, c, w, z, S, n = 2) => Array.from({ length: n }, (_, i) => box(x, x + (n - i) * 0.9 + 0.3, c - w - (n - 1 - i) * 0.15, c + w + (n - 1 - i) * 0.15, i ? z * i / n - 0.1 : -2, z * (i + 1) / n, 'flagV'));
/** Two columns with an entablature: a formal porch. */
export function columns(S, x, c, h, { w = 1.7, deep = 1.8, m = 'ashlar' } = {}) {
  const col = y => [cylZ(x + deep - 0.5, y, 0.36, 0.6, h, m), box(x + deep - 1, x + deep, y - 0.5, y + 0.5, 0.3, 0.7, m), box(x + deep - 1, x + deep, y - 0.5, y + 0.5, h - 0.4, h, m)];
  return [...col(c - w), ...col(c + w), box(x, x + deep + 0.1, c - w - 0.6, c + w + 0.6, h, h + 0.7, m), box(x, x + deep + 0.4, c - w - 0.9, c + w + 0.9, h + 0.7, h + 1.05, m)];
}

const TRADES = [['GROCER', 'FRUIT', 'FLORIST'], ['DRAPER', 'HATS', 'TAILOR'], ['BAKER', 'TEAS', 'BREAD'], ['TOOLS', 'CLOCKS', 'LAMPS']];
/** Words on a board: (u, v) from its middle, u to the reader's right -> is there paint? At 1x and 2x only a broken line of it. px: a dot's size. */
export function sign(S, text, wide = 99, px = 0.25) {
  const f = letters(text), w = (text.length * 4 - 1) * px, k = 0.25 / px;
  if (S * px < 1) return (u, v) => Math.abs(v) < (S < 2 ? 0.5 : 0.4) && Math.abs(u) < Math.min(w, wide) / 2 && ((u + w / 2) % (4 * px)) < 3 * px;
  return (u, v) => f((u + w / 2) * k, (v + 2.5 * px) * k);
}

/**
 * A shop front between y0 and y1: stall riser, plate glass between slim posts, goods in the window, a door set back, a name
 * board with gilt letters between scrolled brackets. m: its paint; goods: what is in the window.
 */
export function shopFront(S, { x, y0, y1, z1 = 8.2, m = 'paintG', doorAt = (y0 + y1) / 2, goods = 0, seed = 0, glass = 'glassE' }) {
  const sill = 1.7, head = z1 - 1.9, D = 1.5, bars = S >= 4 ? 0.14 : S >= 2 ? 0.25 : 0, WARES = [['crest', 'flowerY', 'cabbage', 'flowerR'], ['paintB', 'paintM', 'paintW', 'blind'], ['ochreV', 'straw', 'crest', 'ochreV'], ['brass', 'paintW', 'castI', 'brass']][goods % 4];
  const list = [], dw = doorAt === null ? 0 : 1.15;
  const post = (y, outer = false) => list.push(box(x, x + 0.45, y - 0.28, y + 0.28, -2, outer ? z1 : head, m), ...(S >= 2 ? [...(outer ? [box(x, x + 0.75, y - 0.35, y + 0.35, head + 0.1, z1 + 0.35, m)] : []), ...(S >= 4 ? [box(x + 0.44, x + 0.56, y - 0.13, y + 0.13, 1, head - 0.5, m)] : [])] : []));
  const pane = (a, b) => {
    list.push(box(x - 0.2, x + 0.4, a, b, -2, sill, (X, Y, Z) => (S >= 4 && X > x + 0.25 && Z > 0.45 && Z < sill - 0.35 && ((Y - a) % 1.6) > 0.3 ? null : m)), box(x, x + 0.5, a, b, sill, sill + 0.25, 'ashlar'));
    const n = Math.max(1, Math.round((b - a) / 1.7)), w = (b - a) / n;
    list.push(box(x - 0.1, x + 0.2, a, b, sill + 0.2, head, (X, Y, Z) => {
      const k = Math.floor((Y - a) / w), l = (Y - a) % w; if (S >= 2 && (l < bars || l > w - bars)) return m; if (Z > head - 1 && Z < head - 1 + bars * 1.6) return m;
      if (S >= 4 && X < x + 0.2 && Z < sill + 1.6) { const i = Math.floor((Y - a) / 0.55), h = 0.4 + hash(i + goods * 9, seed) * 1.1; if (((Y - a) % 0.55) > 0.12 && Z < sill + 0.2 + h) return WARES[Math.floor(hash(i, k + seed + 5) * 4)]; if (Z < sill + 0.35) return m; }
      return glass;
    }));
  };
  if (dw) { pane(y0 + 0.3, doorAt - dw - 0.2); pane(doorAt + dw + 0.2, y1 - 0.3); post(doorAt - dw - 0.1); post(doorAt + dw + 0.1);
    list.push(box(x - D, x - D + 0.3, doorAt - dw, doorAt + dw, 0.3, head, (X, Y, Z) => { const a = Math.abs(Y - doorAt); return a > dw - 0.28 || Z > head - 0.3 || Z < 2.2 || Math.abs(Z - 5) < bars ? m : S >= 4 && Z > 2.6 && Z < 2.9 && Y > doorAt + 0.4 ? 'brass' : glass; }), box(x - D, x + 0.6, doorAt - dw, doorAt + dw, -2, 0.35, 'flagV')); } else pane(y0 + 0.3, y1 - 0.3);
  post(y0 + 0.28, true); post(y1 - 0.28, true);
  const L = y1 - y0, words = TRADES[goods % 4], say = words[Math.floor(hash(seed, 21) * words.length)], short = say.length > (L - 1.5) ? words[0] : say, on = sign(S, short, L - 1);
  const board = (X, Y, Z) => (X > x + 0.45 && on((y0 + y1) / 2 - Y, Z - (head + z1) / 2) ? 'gilt' : m);
  list.push(box(x - 0.2, x + 0.6, y0, y1, head, z1, board), box(x - 0.2, x + 0.95, y0, y1, z1, z1 + 0.35, m));
  return list;
}

/** A striped awning over a shop front, on iron stays. */
export function awning(S, x, y0, y1, z, a, { deep = 3, b = 'paintW', drop = 1.7 } = {}) {
  const w = 1.1, k = drop / deep, stripe = Y => (Math.floor((Y - y0) / w) & 1 ? b : a);
  return [P([x, y0, z - drop - 0.4, x + deep, y1, z], (X, Y, Z) => { const t = z - (X - x) * k; return Z <= t && Z > t - 0.3; }, (X, Y) => stripe(Y), () => [k, 0, 1]),
    P([x + deep - 0.2, y0, z - drop - 1.1, x + deep + 0.05, y1, z - drop], (X, Y, Z) => S < 4 || Z > z - drop - 0.7 - 0.35 * Math.abs(Math.sin((Y - y0) * Math.PI / w)), (X, Y) => stripe(Y), () => [1, 0, 0])];
}
/** A sign hanging from an iron arm over the street, its face along the wall's direction. */
export const hangingSign = (S, x, y, z, m = 'paintB') => [box(x, x + 2.4, y - 0.13, y + 0.13, z, z + 0.26, 'castI'), box(x + 0.5, x + 2.3, y - 0.17, y + 0.17, z - 2.5, z - 0.4, (X, Y, Z) => { const u = X - x - 1.4, v = Z - z + 1.45; return Math.abs(u) > 0.7 || Math.abs(v) > 0.85 ? 'gilt' : S >= 2 && Math.hypot(u, v) < 0.42 ? 'gilt' : m; })];
/** An iron balcony on brackets. */
export function balcony(S, x, a, b, z, { deep = 1.6, floor = 'ashlar' } = {}) {
  const w = S >= 4 ? 0.125 : 0.25, step = S >= 4 ? 0.625 : S >= 2 ? 1 : 1.5, F = x + deep, out = [box(x, F + 0.15, a, b, z - 0.4, z, floor), box(F - 0.25, F, a, b, z + 2, z + 2.25, 'castI')];
  for (let y = a; y <= b - 2 * w + 0.01; y += step) out.push(box(F - 0.25, F - 0.25 + 2 * w, y, y + 2 * w, z, z + 2, 'castI'));
  if (S >= 2) for (const y of [a, b - 0.25]) { out.push(box(x, F, y, y + 0.25, z + 2, z + 2.25, 'castI')); for (let X = x + 0.3; X < F - 0.3; X += step) out.push(box(X, X + 2 * w, y, y + 2 * w, z, z + 2, 'castI')); }
  if (S >= 2) for (const y of [a + 0.6, b - 0.9]) out.push(P([x, y, z - 1.9, x + deep - 0.3, y + 0.35, z - 0.4], (X, Y, Z) => (X - x) < (Z - z + 1.9) * 0.9, floor));
  return out;
}
