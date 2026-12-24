// How a tunnel's mouth sits in the land (PLAN §99): the earth heaped over its front end until the hill takes over, and the wing walls that hold
// that earth back on both sides, down to land that may lie far below the line. Both follow one shape, `heap`, so earth and stone meet.
// The earth is an embankment's (render/track.js), the walls are the portal's stone. Pure JS (chunk workers).
import { TILE, FLAG } from '../sim/map.js';
import { LAYER } from '../sim/track/bits.js';
import { hash } from './voxel.js';
import { mod } from './surfaces.js';

export const WIDE = 11, TOP = 21;                      // half the portal's width, its height over the bed (render/portal.js)
const REACH = 40, DEEP = 56, FLAT = 7, ACROSS = 1, DOWN = 3, ALONG = 0.45, THICK = 2.6, BEDSIDE = 9;      // how far the earth may go sideways and into the hill; its slopes: beside the front, below the line, into the hill

const roll = (v, r) => (v <= 0 ? 0 : v < 2 * r ? v * v / (4 * r) : v - r);                                      // a slope of 1 that begins softly
/** Height of the earth over the mouth `into` units into the hill and t to the side of the line, its deck at z0. */
export const heap = (z0, into, t) => { const z = z0 + TOP - 1 - roll(into - FLAT, 7) * ALONG - roll(t - WIDE + 1, 4) * ACROSS; return z >= z0 ? z : z0 - (z0 - z) * DOWN / ACROSS; };

/** What earth must keep off: tiles with other track on the ground, or something built. From chunk data d and its track view v. */
export function takenOf(d, v) {
  const an = d.n + 2 * (d.M || 0);
  return (x, y) => { if (v.bitsAt(x, y) & ((1 << LAYER) - 1)) return true; const i = x - d.x0 + (d.M || 0), j = y - d.y0 + (d.M || 0); return !!d.mf && i >= 0 && j >= 0 && i < an && j < an && !!(d.mf[j * an + i] & FLAG.built); };
}

/** The mouth at s of span frame g, facing out: { z0, at(into, d), into(X, Y), own(x, y) (its own line in front of it) }. */
function mouthOf(g, s, out) {
  const [ax, ay] = g.at(s, 0), u = [-g.u[0] * out, -g.u[1] * out], n = g.nv;
  const into = (X, Y) => (X - ax) * u[0] + (Y - ay) * u[1], side = (X, Y) => (X - ax) * n[0] + (Y - ay) * n[1];
  return { z0: g.deck(s), at: (q, d) => [ax + u[0] * q + n[0] * d, ay + u[1] * q + n[1] * d], into, side, u, n, own: (x, y) => { const X = (x + 0.5) * TILE, Y = (y + 0.5) * TILE; return into(X, Y) < 0 && Math.abs(side(X, Y)) < BEDSIDE; } };
}
/** The most the earth may rise over the land at (X, Y): nothing beside other track or a building, a unit a unit away from it. */
function room(m, taken, X, Y) {
  const i = Math.floor(X / TILE), j = Math.floor(Y / TILE); let r = Infinity;
  for (let y = j - 1; y <= j + 1; y++) for (let x = i - 1; x <= i + 1; x++) if (taken(x, y) && !m.own(x, y)) { const dx = Math.max(0, x * TILE - X, X - (x + 1) * TILE), dy = Math.max(0, y * TILE - Y, Y - (y + 1) * TILE); r = Math.min(r, Math.hypot(dx, dy) - 1); }
  return r;
}

/** Which way the land faces at (X, Y). */
function slope(landZ, X, Y) { const h = landZ(X, Y), a = h - landZ(X + 2, Y), b = h - landZ(X, Y + 2), l = Math.hypot(a, b, 2); return [a / l, b / l, 2 / l]; }
/** The earth over both mouths of a tunnel. box: the land drawn now; earth(X, Y, Z, light). */
export function heapEarth(g, landZ, taken, wet, box, step, lit, earth) {
  for (const [s, out] of [[0, -1], [g.L, 1]]) {
    const m = mouthOf(g, s, out), deep = Math.min(DEEP, g.L);
    const [cx, cy] = m.at(deep / 2, 0), far = REACH + deep / 2 + 8; if (cx < box[0] - far || cx > box[2] + far || cy < box[1] - far || cy > box[3] + far) continue;
    // the light by how the earth slopes there
    const light = (q, d) => { const h = heap(m.z0, q, Math.abs(d)), a = h - heap(m.z0, q + 1, Math.abs(d)), b = h - heap(m.z0, q, Math.abs(d + 1)), x = m.u[0] * a + m.n[0] * b, y = m.u[1] * a + m.n[1] * b, l = Math.hypot(x, y, 1); return lit(x / l, y / l, 1 / l); };
    for (let q = 1; q < deep; q += step) for (let d = -REACH; d <= REACH; d += step) {
      const [X, Y] = m.at(q, d); if (X < box[0] || Y < box[1] || X >= box[2] || Y >= box[3]) continue;
      const t = Math.abs(d), land = landZ(X, Y); let z = heap(m.z0, q, t); if (z < land - 1 || wet(X, Y)) continue;
      const r = room(m, taken, X, Y); if (r <= 0) continue; if (r < z - land) z = land + r;
      const own = Math.max(light(q, d), 0.5), f = Math.min(1, Math.max(0, z - land) / 7), li = own * f + lit(...slope(landZ, X, Y)) * (1 - f); earth(X, Y, z, li);      // at its foot as light as the land it runs out on
      if (z < m.z0) for (let f = step; f < step * DOWN; f += step) earth(X, Y, z - f, li);                   // so steep that one sample a step leaves gaps
    }
  }
}

/** How far the front of the mouth at s reaches to its left and right: halfway where another line lies right beside it, so both share a pier. */
export function sidesOf(g, s, out, taken) {
  const m = mouthOf(g, s, out); return [-1, 1].map(sg => ([-TILE / 2, TILE / 2].some(q => { const [X, Y] = m.at(q, sg * TILE), x = Math.floor(X / TILE), y = Math.floor(Y / TILE); return Math.abs(m.u[0] * m.u[1]) < 0.01 && taken(x, y) && !m.own(x, y); }) ? TILE / 2 : WIDE));
}

/** The wing walls of the mouth at s: a sloping coping over blocks, and a low pier where they end. P: the solids of render/bridges.js; ramp, li: the portal's stone and light. */
export function wings(g, P, s, out, taken, ramp, li, toUs) {
  const m = mouthOf(g, s, out), { S, pen } = P, step = pen.step, top = P.LIT.top + 0.04;
  for (const sg of [-1, 1]) {
    let end = REACH;                                    // it stops short of another line beside this one
    for (let t = TILE; t <= REACH + BEDSIDE; t += TILE / 2) for (const q of [-TILE / 2, TILE / 2]) { const [X, Y] = m.at(q, sg * t), x = Math.floor(X / TILE), y = Math.floor(Y / TILE); if (taken(x, y) && !m.own(x, y)) end = Math.min(end, t - BEDSIDE - 3); }
    if (end < WIDE + 2) continue;
    const ground = t => { const [X, Y] = m.at(-0.6, sg * t); return pen.land(X, Y); }, high = t => heap(m.z0, 0, t) + 1.4;
    let last = WIDE; while (last < end && high(last) > ground(last) + 1.5) last += 0.5;                              // from here on the land is as high
    const pier = high(last) - ground(last) > 5, put = (q, t, z, l) => { const [X, Y] = m.at(q, sg * t); if (pen.at(X, Y, z)) pen.ink(pen.pick(ramp, l, 0.1)); };
    for (let t = WIDE - 1; t <= last; t += step) {
      const h = high(t), foot = ground(t) - 1, joint = mod(t, 5.5) < 1 / S ? -0.16 : S > 1 ? (hash(Math.floor(t / 5.5), 5) - 0.5) * 0.08 : 0;
      for (let q = -0.5; q <= THICK; q += step) { const [X, Y] = m.at(q, sg * t); if (pen.at(X, Y, h)) pen.top(X, Y, pen.pick(ramp, top + joint - (S > 1 && q < -0.5 + 1 / S ? -0.08 : 0), 0.06)); }
      if (toUs) for (let z = foot; z < h; z += step) put(z > h - 1.3 ? -0.5 : 0, t, z, z > h - 1.3 ? li + 0.14 + joint : li - 0.02 + (z > h - 2.1 ? -0.2 : P.stone(t, z, 2)));
    }
    if (pier) { const a = Math.min(sg * last, sg * (last + 3)), h = high(last) + 2; P.box(Math.min(s - out * 3.2, s + out * 0.8), Math.max(s - out * 3.2, s + out * 0.8), a, a + 3, (q, d) => g.ground(q, d) - 1, () => h, ramp, 0.08, P.stone); }
  }
}
