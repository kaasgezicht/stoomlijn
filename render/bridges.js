// Structures of bridges and tunnels (PLAN §4.1, §15), drawn into terrain chunks with the depth
// test like the track: timber trestle bents with bracing, a through truss on stone piers, a brick
// viaduct with an arch per tile and piers down to the ground, stone abutments where a bridge meets
// the land, and grey stone tunnel portals (portal.js). Everything is sampled in a span's own frame: s along
// it (world units from its start point), d across (+ to its right), z up. Only the faces that can
// face the camera are drawn (the depth test does the rest). Pure JS: runs in the chunk workers.
import { C, LG } from './voxel.js';
import { TILE } from '../sim/map.js';
import { MID, HEAD } from '../sim/track/bits.js';
import { spanPieces } from '../sim/track/spans.js';
import { ashlar, bricks, grain, rivets, mod } from './surfaces.js';
import { portal } from './portal.js';
import { heapEarth } from './mouth.js';

const Q = 2;
const ramp = a => a.map(C);
export const LOOK = {
  timber: ramp(['#2c241e', '#3d3128', '#4f4034', '#614f40', '#73604e', '#86715c']),
  steel: ramp(['#222c29', '#304039', '#42554b', '#576c60', '#6f8577', '#8aa091']),   // painted grey-green
  stone: ramp(['#3a3937', '#504d49', '#67635d', '#7e7972', '#96918a', '#aea8a0']),
  brick: ramp(['#46201a', '#622b20', '#7e3828', '#984632', '#ad573e', '#c06b50']),
  moss: ramp(['#1f2a24', '#2c3a2f', '#3b4a3a', '#4c5a46', '#5f6b53', '#737d63']),
  dark: ramp(['#0d0d0f', '#17171a', '#202024']),
};
export const DECK = 3;                     // depth of a deck under the ballast (world units)
const AMB = 0.22;                   // extra light on the walls of structures (they would read as black otherwise)

/** A span's own frame: its length L, tile step P, deck height at s, world point at (s, d), ground under it. */
function frameOf(sp, landZ) {
  const lay = spanPieces(sp);
  if (!lay) return null;
  const f = lay.pieces[0], l = lay.pieces[lay.pieces.length - 1];
  const A = [(f.x + MID[f.sIn][0]) * TILE, (f.y + MID[f.sIn][1]) * TILE], B = [(l.x + MID[l.sOut][0]) * TILE, (l.y + MID[l.sOut][1]) * TILE];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = HEAD[sp.h], nv = [-u[1], u[0]];
  const g = { sp, L, u, nv, P: L / sp.n, deck: s => (sp.z + sp.g * sp.n * Math.max(0, Math.min(1, s / L))) * Q };
  g.at = (s, d) => [A[0] + u[0] * s + nv[0] * d, A[1] + u[1] * s + nv[1] * d];
  g.ground = (s, d) => { const [X, Y] = g.at(s, d); return landZ(X, Y); };
  return g;
}

const SX = -LG[0] / LG[2], SY = -LG[1] / LG[2];      // ground offset of a shadow per unit of height, as for trees and buildings
/** The shadows bridges cast on the land and water: mark(X, Y) for every ground point (0.6 units apart). near(X, Y): worth a look? */
export function spanShadows(spans, landZ, mark, near) {
  for (const sp of spans) {
    const g = sp.kind === 'tunnel' ? null : frameOf(sp, landZ);
    if (!g) continue;
    const { L, P: step } = g, brick = sp.type === 'viaduct', W = 7.5, D = 0.6;
    const cast = (s, d, z) => {
      const [X, Y] = g.at(s, d);
      if (!near(X, Y)) return;
      let h = Math.max(0, z - landZ(X, Y));
      for (let k = 0; k < 4 && h > 0; k++) h = Math.max(0, z - landZ(X + SX * h, Y + SY * h));
      mark(X + SX * h, Y + SY * h);
    };
    const post = (s0, s1, d0, d1, top) => { for (let s = s0; s <= s1; s += D) for (let d = d0; d <= d1; d += D) for (let z = g.ground(s, d); z < top; z += 0.8) cast(s, d, z); };
    for (let s = 0; s <= L; s += D) {
      for (let d = -W; d <= W; d += D) cast(s, d, g.deck(s));
      if (brick) {                                    // the walls down to the arch
        const k = Math.min(sp.n - 1, Math.floor(s / step)), c = (k + 0.5) * step, r = step / 2 - 1.6, lo = g.deck(c) - DECK - 1.2 - r + Math.sqrt(Math.max(0, r * r - (s - c) ** 2));
        for (let z = lo; z < g.deck(s); z += 0.8) { cast(s, -W, z); cast(s, W, z); }
      }
    }
    const every = { trestle: 1, viaduct: 1, girder: 3 }[sp.type] || Math.round(sp.n / Math.ceil(sp.n / ARCH));
    for (let k = every; k < sp.n - (every === 3 ? 1 : 0); k += every) {
      const s = k * step, top = g.deck(s) - DECK;
      if (sp.type === 'trestle') for (const d of [-6, -2, 2, 6]) post(s - 0.6, s + 0.6, d - 0.6, d + 0.6, top); else post(s - 1.6, s + 1.6, -W, W, top);
    }
  }
}

/** The earth over the mouths of the tunnels among them (render/mouth.js). */
export function tunnelEarth(spans, landZ, ...rest) { for (const sp of spans) if (sp.kind === 'tunnel') { const g = frameOf(sp, landZ); if (g) heapEarth(g, landZ, ...rest); } }

/** Draw the structures of the spans with a pen (render/pen.js). wet(X, Y): is there water? taken(x, y): does other track or a building stand on that tile? */
export function drawSpans(spans, pen, landZ, wet = () => false, taken = () => false) {
  pen.land = landZ;
  for (const sp of spans) {
    const g = frameOf(sp, landZ);
    if (!g) continue;
    const P = solids(g, pen, wet), L = g.L;
    if (sp.kind === 'tunnel') { portal(g, P, 0, -1, taken); portal(g, P, L, 1, taken); continue; }
    ({ trestle, girder, viaduct, steel })[sp.type]?.(g, P);
    abutment(g, P, 0, 1); abutment(g, P, L, -1);
  }
}

/** Box and member drawing in the span's frame. Textures: f(u, z, face, s, d) -> light offset, u along the face, z up; face 0 top, 1 side, 2 end. */
function solids(g, pen, wet) {
  const { u, nv } = g, { S, step: STEP, lit } = pen, [ax, ay] = g.at(0, 0), box = pen.box;
  const vis = (nx, ny) => nx + ny > -0.01;               // faces turned at least edge-on to the camera
  const dot = (s, d, z, r, li, rough) => { if (pen.at(ax + u[0] * s + nv[0] * d, ay + u[1] * s + nv[1] * d, z)) pen.ink(pen.pick(r, li, rough)); };
  const range = (a, b, f) => { const n = Math.max(1, Math.ceil((b - a) / STEP - 0.01)); for (let i = 0; i <= n; i++) f(a + (b - a) * i / n); };
  // the same samples of s0..s1 whatever the chunk, but only those from a to b: or neighbouring chunks would not join
  const along = (s0, s1, a, b, f) => { const n = Math.max(1, Math.ceil((s1 - s0) / STEP - 0.01)), w = (s1 - s0) / n || 1; for (let i = Math.max(0, Math.ceil((a - s0) / w)), e = Math.min(n, Math.floor((b - s0) / w)); i <= e; i++) f(s0 + (s1 - s0) * i / n); };
  // a stretch of the span that can touch this chunk at all: [from, to] along it
  const near = (s0, s1, reach) => { let lo = Infinity, hi = -Infinity; for (const X of [box[0], box[2]]) for (const Y of [box[1], box[3]]) { const s = (X - ax) * u[0] + (Y - ay) * u[1]; lo = Math.min(lo, s); hi = Math.max(hi, s); } return [Math.max(s0, lo - reach), Math.min(s1, hi + reach)]; };
  const LIT = { top: lit(0, 0, 1), d: [lit(-nv[0], -nv[1], 0) + AMB, lit(nv[0], nv[1], 0) + AMB], s: [lit(-u[0], -u[1], 0), lit(u[0], u[1], 0)] };
  const P = {
    S, dot, range, vis, LIT, pen, u, nv,
    /** A box s0..s1, d0..d1, z from lo(s, d) to hi(s). damp: stands in water, perhaps; roof: can its top be seen? (not under the ballast) */
    box(s0, s1, d0, d1, lo, hi, r, rough = 0.1, tex = null, shadeEnds = 1, damp = false, roof = true) {
      const [a, b] = near(s0, s1, 1); if (a > b) return;
      if (roof) along(s0, s1, a, b, s => range(d0, d1, d => { const z = hi(s), [X, Y] = g.at(s, d); if (pen.at(X, Y, z)) pen.top(X, Y, pen.pick(r, LIT.top + (tex ? tex(s, d, 0, s, d) : 0), rough)); }));
      const side = (s, d, li, u0, face, moss) => { const [X, Y] = g.at(s, d), z0 = lo(s, d), z1 = hi(s), w = moss && wet(X, Y); for (let z = z0; z < z1; z += STEP) if (pen.at(X, Y, z)) pen.ink(pen.pick(w && z < moss + 1.4 + mod(Math.floor(u0 / 2) * 1.7, 1) ? LOOK.moss : r, li + (tex ? tex(u0, z, face, s, d) : 0), rough)); };
      for (const [d, sg] of [[d0, 0], [d1, 1]]) if (vis((sg * 2 - 1) * nv[0], (sg * 2 - 1) * nv[1])) along(s0, s1, a, b, s => side(s, d, LIT.d[sg], s, 1, damp && g.ground(s, d)));
      for (const [s, sg] of [[s0, 0], [s1, 1]]) if (s >= a && s <= b && vis((sg * 2 - 1) * u[0], (sg * 2 - 1) * u[1])) range(d0, d1, d => side(s, d, LIT.s[sg] + AMB * shadeEnds, d, 2, damp && g.ground(s, d)));
    },
    /** A beam of square section th between points [s, d, z] a and b. */
    member(a, b, th, r, rough = 0.08) {
      const reach = th + 1, [lo, hi] = near(Math.min(a[0], b[0]) - th, Math.max(a[0], b[0]) + th, reach); if (lo > hi) return;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = th / 2, wood = r === LOOK.timber, rim = 1 / S;
      const tex = S === 1 ? () => 0 : (t, q) => (q > h - rim ? 0.13 : q < -h + rim ? -0.14 : 0) + (wood ? grain(t, q, S) : rivets(t, q, h, S));
      // its four long sides: two directions across it, one of them level; only those turned to us are drawn
      const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]].map(v => v / (len || 1)), flat = Math.hypot(e[0], e[1]), n2 = flat > 1e-6 ? [-e[1] / flat, e[0] / flat, 0] : [0, 1, 0], n1 = [e[1] * n2[2] - e[2] * n2[1], e[2] * n2[0] - e[0] * n2[2], e[0] * n2[1] - e[1] * n2[0]];
      for (const [n, m] of [[n1, n2], [n2, n1], [e, n1]]) for (const sg of [-1, 1]) {
        const N = n.map(v => v * sg), wx = u[0] * N[0] + nv[0] * N[1], wy = u[1] * N[0] + nv[1] * N[1]; if (wx + wy + N[2] < 0.01) continue;
        const li = lit(wx, wy, N[2]) + (N[2] > 0.7 ? 0 : AMB), o = n === e ? n2 : null, up = m[2] < -1e-6 || (Math.abs(m[2]) < 1e-6 && m[0] * u[0] + m[1] * nv[0] + m[0] * u[1] + m[1] * nv[1] > 0) ? -1 : 1;      // which edge is the upper one on the screen
        const at = (t, i, j) => { const c = a.map((v, k) => v + e[k] * t + N[k] * (o ? 0 : h) + m[k] * i + (o ? o[k] * j : 0)); if (c[0] < lo || c[0] > hi) return; if (pen.at(ax + u[0] * c[0] + nv[0] * c[1], ay + u[1] * c[0] + nv[1] * c[1], c[2])) pen.ink(pen.pick(r, li + (o ? 0 : tex(t, i * up)), rough)); };
        if (o) range(-h, h, i => range(-h, h, j => at(sg > 0 ? len : 0, i, j))); else range(0, len, t => range(-h, h, i => at(t, i, 0)));
      }
    },
    /** A gusset plate where members of a truss meet (closer by only): its rivets round the edge. */
    plate(s, d, z, w, h) {
      if (S === 1) return; const out = vis(nv[0], nv[1]) ? 1 : -1;
      range(-w, w, a => range(-h, h, b => { if (Math.abs(a) / w + Math.abs(b) / h > 1.55) return; const e = Math.max(Math.abs(a) / w, Math.abs(b) / h); dot(s + a, d + out * 0.75, z + b, LOOK.steel, LIT.d[out > 0 ? 1 : 0] + (b > h - 1 / S ? 0.12 : b < -h + 1 / S ? -0.14 : 0) + (S > 2 && e > 0.5 && e < 0.82 && mod(a + 0.12, 0.75) < 0.25 && mod(b + 0.12, 0.75) < 0.25 ? 0.2 : 0), 0); }));
    },
    stone: S > 1 ? (a, z, f) => (f ? ashlar(a, z, 4, 6, S) : 0.02) : (a, z) => (mod(z, 4) < 0.45 ? -0.1 : 0) + (mod(a + mod(Math.floor(z / 4), 2) * 3, 6) < 0.45 ? -0.08 : 0),
    brick: S > 1 ? (a, z, f) => (f ? bricks(a, z, S) : 0) : (a, z) => (mod(z, 2) < 0.4 ? -0.12 : 0) + (mod(a + mod(Math.floor(z / 2), 2) * 2, 4) < 0.4 ? -0.08 : 0),
    cut: (a, z, f) => (S > 1 && f && mod(a, 5) < 1 / S ? -0.2 : 0),                          // dressed stone: caps, strings
  };
  return P;
}

/** Stone block where a bridge meets the land; dir: +1 at the start (it reaches into the span). */
function abutment(g, P, s, dir) {
  const s0 = dir > 0 ? s : s - 3, s1 = dir > 0 ? s + 3 : s, top = g.deck(s) - 0.2, o = dir > 0 ? 0.5 : -0.5;
  P.box(s0, s1, -8, 8, (ss, d) => Math.min(top, g.ground(ss, d)) - 3, () => top - 1, LOOK.stone, 0.1, P.stone, 1, true);
  P.box(Math.min(s0, s0 + o), Math.max(s1, s1 + o), -8.5, 8.5, () => top - 1.1, () => top, LOOK.stone, 0.06, P.cut);
}

/** Along both edges of a deck: what keeps the ballast on it. */
function kerbs(g, P, d, r, up, tex) { for (const sg of [-1, 1]) P.box(0, g.L, Math.min(sg * d, sg * (d + 1)), Math.max(sg * d, sg * (d + 1)), s => g.deck(s) - 0.3, s => g.deck(s) + up, r, 0.08, tex); }

/** A stone pier with a cap, standing on the ground or in the water. */
function pier(g, P, s, half, wide, top) {
  P.box(s - half, s + half, -wide, wide, (ss, d) => g.ground(ss, d) - 2, () => top - 1.4, LOOK.stone, 0.1, P.stone, 1, true);
  P.box(s - half - 0.6, s + half + 0.6, -wide - 0.6, wide + 0.6, () => top - 1.5, () => top, LOOK.stone, 0.06, P.cut);
}

/** A timber deck on stringers, carried by braced bents at every tile boundary. */
function trestle(g, P) {
  const { L, P: step } = g, W = 7.4, { S } = P;
  // on the side: the ends of the planks, and the stringer under them
  const planks = S === 1 ? (a, z, f, s) => (f === 1 && mod(s, 2) < 0.5 ? -0.12 : 0) : (a, z, f, s, d) => { const q = g.deck(s) - 0.2 - z; if (f !== 1) return f ? grain(d, z, S) : grain(d, s, S) + (mod(s, 1.6) < 0.4 ? -0.25 : 0); return q < 0.9 ? (mod(s, 1.6) < 0.45 ? -0.4 : 0.1 + (q < 1 / S ? 0.1 : 0) + mod(Math.floor(s / 1.6) * 0.37, 0.14)) : (q < 0.9 + 1.2 / S ? -0.35 : 0) + grain(s, z, S) + (mod(s, 8) < 1 / S ? -0.2 : 0); };
  P.box(0, L, -W, W, s => g.deck(s) - DECK, s => g.deck(s) - 0.2, LOOK.timber, 0.1, planks, 1, false, false);
  kerbs(g, P, 6.7, LOOK.timber, 1.4, S === 1 ? null : (a, z, f, s) => (f === 1 ? grain(s, z, S) : f ? 0 : 0.06) + (mod(s, 16) < 1 / S ? -0.3 : 0));
  for (let k = 1; k < g.sp.n; k++) {
    const s = k * step, top = g.deck(s) - DECK, bot = Math.min(g.ground(s, -6), g.ground(s, 6), g.ground(s, 0)) - 2;
    P.member([s, -7.6, top - 0.6], [s, 7.6, top - 0.6], 1.3, LOOK.timber);                    // cap
    const spread = z => 5.5 + (top - z) * 0.1;                                            // outer posts lean out
    for (const sg of [-1, 1]) {
      P.member([s, sg * spread(top), top], [s, sg * spread(bot), bot], 1.2, LOOK.timber);
      P.member([s, sg * 2, top], [s, sg * 2, bot], 1.2, LOOK.timber);
    }
    for (let z = top - 2; z - 9 > bot; z -= 10) {                                         // X bracing, 10 units a panel
      P.member([s + 0.7, -spread(z), z], [s + 0.7, spread(z - 9), z - 9], 0.7, LOOK.timber);
      P.member([s - 0.7, spread(z), z], [s - 0.7, -spread(z - 9), z - 9], 0.7, LOOK.timber);
      if (z - 9 > bot + 4) { P.member([s, -spread(z - 9.5) - 1, z - 9.5], [s, spread(z - 9.5) + 1, z - 9.5], 1, LOOK.timber); if (k + 1 < g.sp.n) for (const sg of [-1, 1]) P.member([s, sg * spread(z - 9.5), z - 9.5], [s + step, sg * spread(z - 9.5), z - 9.5 + g.deck(s + step) - g.deck(s)], 0.8, LOOK.timber); }      // tall ones are tied to each other
    }
  }
}

/** The deck of a steel bridge: plates with the ends of the cross girders under them. */
function plated(g, P) {
  const { S } = P; P.box(0, g.L, -7.5, 7.5, s => g.deck(s) - DECK, s => g.deck(s) - 0.2, LOOK.steel, 0.05, S === 1 ? null : (a, z, f, s) => { if (f !== 1) return 0; const q = g.deck(s) - 0.2 - z, m = mod(s, 4); return (q < 1.4 / S ? 0.12 : q > DECK - 0.2 - 1.4 / S ? -0.2 : 0) + (m < 0.6 ? 0.14 : m < 1.1 ? -0.16 : 0) + (S > 2 && Math.abs(q - 0.7) < 0.13 && mod(s, 1) < 0.25 ? 0.18 : 0); }, 1, false, false);
  kerbs(g, P, 6.7, LOOK.steel, 1.3, null);
}

/** A through truss either side of a steel deck, resting on stone piers every third tile. */
function girder(g, P) {
  const { L, P: step, sp } = g, H = 10, panel = 8, W = 8.6;
  plated(g, P);
  const sup = [0];
  for (let k = 3; k < sp.n - 1; k += 3) sup.push(k * step);
  sup.push(L);
  for (let i = 1; i < sup.length - 1; i++) pier(g, P, sup[i], 1.6, 8.6, g.deck(sup[i]) - DECK);
  for (let i = 0; i + 1 < sup.length; i++) {
    const a = sup[i], b = sup[i + 1], m = Math.max(2, Math.round((b - a) / panel)), p = (b - a) / m;
    for (const d of [-W, W]) {
      const bz = s => g.deck(s) - 1.5, tz = s => g.deck(s) + H;
      P.member([a, d, bz(a)], [b, d, bz(b)], 1.3, LOOK.steel);                            // bottom chord
      P.member([a + p, d, tz(a + p)], [b - p, d, tz(b - p)], 1.3, LOOK.steel);            // top chord
      P.member([a, d, bz(a)], [a + p, d, tz(a + p)], 1.2, LOOK.steel);                    // end posts
      P.member([b, d, bz(b)], [b - p, d, tz(b - p)], 1.2, LOOK.steel);
      for (let j = 0; j <= m; j++) { const s = a + j * p; P.plate(s, d, bz(s) + 0.4, 1.7, 1.3); if (j && j < m) P.plate(s, d, tz(s) - 0.4, 1.7, 1.2); }
      for (let j = 1; j < m; j++) {
        const s = a + j * p;
        P.member([s, d, bz(s)], [s, d, tz(s)], 0.7, LOOK.steel);                           // verticals
        if (j < m - 1) P.member(j % 2 ? [s, d, tz(s)] : [s, d, bz(s)], j % 2 ? [s + p, d, bz(s + p)] : [s + p, d, tz(s + p)], 0.7, LOOK.steel);   // diagonals
      }
    }
    for (let j = 1; j < m; j += 2) { const s = a + j * p; P.member([s, -W, g.deck(s) + H], [s, W, g.deck(s) + H], 0.6, LOOK.steel); }   // top bracing
  }
}

/** Steel arches over the deck, each up to ARCH tiles long, the deck hung from them; stone piers only where they meet. */
const ARCH = 10;
function steel(g, P) {
  const { L, P: step, sp } = g, W = 8.6, m = Math.ceil(sp.n / ARCH), at = Array.from({ length: m + 1 }, (_, i) => Math.round(i * sp.n / m) * step), { S } = P;
  plated(g, P);
  const tie = S === 1 ? null : (a, z, f, s) => { if (f !== 1) return 0; const q = g.deck(s) + 0.6 - z; return (q < 1.3 / S ? 0.14 : q > 4.2 - 1.3 / S ? -0.2 : q < 0.9 && q > 0.6 ? -0.12 : 0) + (mod(s, 8) < 0.5 ? 0.12 : 0) + (S > 2 && mod(s, 1) < 0.25 && (Math.abs(q - 0.45) < 0.13 || Math.abs(q - 3.6) < 0.13) ? 0.2 : 0); };
  for (const d of [-W, W]) P.box(0, L, d - 0.7, d + 0.7, s => g.deck(s) - DECK - 0.6, s => g.deck(s) + 0.6, LOOK.steel, 0.05, tie);      // the tie girders
  for (const s of at.slice(1, -1)) pier(g, P, s, 2.4, 9.8, g.deck(s) - DECK - 0.5);
  for (let i = 0; i < m; i++) {
    const a = at[i], b = at[i + 1], len = b - a, rise = Math.min(24, 8 + len * 0.1), k = Math.max(4, Math.round(len / 8)), p = len / k;
    const top = s => g.deck(s) + rise * (1 - ((2 * (s - a)) / len - 1) ** 2), rib = (j, d) => [a + j * p, d, top(a + j * p)];
    for (const d of [-W, W]) for (let j = 0; j < k; j++) {
      P.member(rib(j, d), rib(j + 1, d), 1.6, LOOK.steel);
      if (j) { P.member([a + j * p, d, g.deck(a + j * p)], rib(j, d), 0.5, LOOK.steel); P.plate(a + j * p, d, top(a + j * p) - 0.2, 1.3, 1.1); }      // hangers
    }
    for (let j = 1; j < k; j++) if (top(a + j * p) > g.deck(a + j * p) + 13) P.member(rib(j, -W), rib(j, W), 0.7, LOOK.steel);        // bracing, over the trains
  }
}

/** A brick viaduct: an arch per tile between piers that stand on the ground, and parapets. */
function viaduct(g, P) {
  const { L, P: step, sp } = g, W = 7.5, T = 1.6, { S } = P, spring = k => g.deck((k + 0.5) * step) - DECK - 1.2 - (step / 2 - T);
  P.box(0, L, -W, W, s => g.deck(s) - DECK, s => g.deck(s) - 0.2, LOOK.brick, 0.1, P.brick, 1, false, false);
  for (let k = 1; k < sp.n; k++) {
    const s = k * step, top = Math.min(spring(k - 1), spring(k));
    P.box(s - T, s + T, -W - 0.4, W + 0.4, (ss, d) => g.ground(ss, d) - 2, () => g.deck(s) - DECK, LOOK.brick, 0.12, (a, z, f) => P.brick(a, z, f) - (f === 2 ? Math.max(0, 0.14 - (top - z) * 0.012) : 0), 1.25, true);
    P.box(s - T - 0.4, s + T + 0.4, -W - 0.9, W + 0.9, () => top - 0.9, () => top + 0.2, LOOK.stone, 0.06, P.cut, 0.6);                      // where the arches spring from
  }
  for (let k = 0; k < sp.n; k++) {
    const a = k * step + (k ? T : 3), b = (k + 1) * step - (k < sp.n - 1 ? T : 3), c = (a + b) / 2, r = (b - a) / 2;
    const crown = s => g.deck(s) - DECK - 1.2, foot = crown(c) - r, arch = s => foot + Math.sqrt(Math.max(0, r * r - (s - c) ** 2));
    // spandrel walls on both faces, from the arch up to the deck, and the soffit seen through it
    const ringed = (q, z, f, s, d) => {
      const away = Math.hypot(s - c, Math.max(0, z - foot)) - r; if (f !== 1 || away > 1.7) return P.brick(q, z, f); if (S === 1) return 0.14;
      const along = Math.atan2(z - foot, s - c) * (r + 0.8), two = away > 0.85 ? 1 : 0; return away > 1.7 - 1 / S ? -0.2 : 0.1 + (S > 2 && Math.abs(away - 0.85) < 0.13 ? -0.14 : 0) + (mod(along + two * 0.4, S > 2 ? 0.8 : 1.4) < 1 / S ? -0.15 : 0);      // the ring of the arch, bricks on end
    };
    P.box(a, b, -W, W, s => arch(s), s => g.deck(s) - DECK, LOOK.brick, 0.12, ringed, 0.2, false, false);
    P.range(a, b, s => { const z = arch(s), li = 0.36 + 0.14 * Math.max(0, (s - c) / r * (P.u[0] + P.u[1] > 0 ? -1 : 1)); P.range(-W, W, d => P.dot(s, d, z, LOOK.brick, li + (S > 1 ? P.brick(d, z * 1.4, 1) * 0.6 : 0), 0.05)); });
  }
  for (const sg of [-1, 1]) {
    const d0 = sg > 0 ? W - 0.9 : -W, d1 = sg > 0 ? W : -W + 0.9;
    P.box(0, L, d0, d1, s => g.deck(s) - 0.5, s => g.deck(s) + 2.2, LOOK.brick, 0.1, P.brick);
    P.box(0, L, d0 - 0.3, d1 + 0.3, s => g.deck(s) + 2.1, s => g.deck(s) + 2.9, LOOK.stone, 0.06, P.cut);                                      // the coping
    P.box(0, L, sg > 0 ? W - 0.2 : -W - 0.6, sg > 0 ? W + 0.6 : -W + 0.2, s => g.deck(s) - 1.3, s => g.deck(s) - 0.5, LOOK.stone, 0.06, P.cut);      // the string course
  }
}
