// Structures of bridges and tunnels (PLAN §4.1, §15), drawn into terrain chunks with the depth
// test like the track: timber trestle bents with bracing, a through truss on stone piers, a brick
// viaduct with an arch per tile and piers down to the ground, stone abutments where a bridge meets
// the land, and grey stone tunnel portals. Everything is sampled in a span's own frame: s along
// it (world units from its start point), d across (+ to its right), z up. Only the faces that can
// face the camera are drawn (the depth test does the rest). Pure JS: runs in the chunk workers.
import { C, hash, LG } from './voxel.js';
import { TILE } from '../sim/map.js';
import { MID, HEAD } from '../sim/track/bits.js';
import { spanPieces } from '../sim/track/spans.js';

const STEP = 0.35, Q = 2;
const ramp = a => a.map(C);
export const LOOK = {
  timber: ramp(['#2c241e', '#3d3128', '#4f4034', '#614f40', '#73604e', '#86715c']),
  steel: ramp(['#222c29', '#304039', '#42554b', '#576c60', '#6f8577', '#8aa091']),   // painted grey-green
  stone: ramp(['#3a3937', '#504d49', '#67635d', '#7e7972', '#96918a', '#aea8a0']),
  brick: ramp(['#46201a', '#622b20', '#7e3828', '#984632', '#ad573e', '#c06b50']),
  dark: ramp(['#0d0d0f', '#17171a', '#202024']),
};
const DECK = 3;                     // depth of a deck under the ballast (world units)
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

/** Draw the structures of the spans in view v. put(X, Y, Z, colour) splats with the depth test. */
export function drawSpans(v, put, lit, pick, landZ) {
  for (const sp of v.spans) {
    const g = frameOf(sp, landZ);
    if (!g) continue;
    const P = solids(g, put, lit, pick), L = g.L;
    if (sp.kind === 'tunnel') { portal(g, P, 0, -1); portal(g, P, L, 1); continue; }
    ({ trestle, girder, viaduct, steel })[sp.type]?.(g, P);
    abutment(g, P, 0, 1); abutment(g, P, L, -1);
  }
}

/** Box and member drawing in the span's frame. */
function solids(g, put, lit, pick) {
  const { u, nv } = g;
  const vis = (nx, ny) => nx + ny > -0.01;               // faces turned at least edge-on to the camera
  const colour = (r, li, rough, tex) => (px, py, sh) => pick(r, li + (tex || 0), px, py, sh, rough);
  const dot = (s, d, z, r, li, rough, tex) => { const [X, Y] = g.at(s, d); put(X, Y, z, colour(r, li, rough, tex ? tex(s, d, z) : 0)); };
  const range = (a, b, f) => { for (let t = a; t <= b; t += STEP) f(t); };
  return {
    dot,
    /** A box s0..s1, d0..d1, z from lo(s, d) to hi(s); tex(s, d, z) -> light offset (courses, joints). */
    box(s0, s1, d0, d1, lo, hi, r, rough = 0.1, tex = null, shadeEnds = 1) {
      range(s0, s1, s => range(d0, d1, d => dot(s, d, hi(s), r, lit(0, 0, 1), rough, tex)));
      for (const [d, sg] of [[d0, -1], [d1, 1]]) if (vis(sg * nv[0], sg * nv[1])) {
        const li = lit(sg * nv[0], sg * nv[1], 0) + AMB;
        range(s0, s1, s => { for (let z = lo(s, d); z < hi(s); z += STEP) dot(s, d, z, r, li, rough, tex); });
      }
      for (const [s, sg] of [[s0, -1], [s1, 1]]) if (vis(sg * u[0], sg * u[1])) {
        const li = lit(sg * u[0], sg * u[1], 0) + AMB * shadeEnds;
        range(d0, d1, d => { for (let z = lo(s, d); z < hi(s); z += STEP) dot(s, d, z, r, li, rough, tex); });
      }
    },
    /** A beam of square section th between points [s, d, z] a and b. */
    member(a, b, th, r, rough = 0.08) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = th / 2;
      for (let t = 0; t <= len; t += STEP) {
        const k = len ? t / len : 0, s = a[0] + (b[0] - a[0]) * k, d = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k;
        for (let i = -h; i <= h; i += STEP) for (let j = -h; j <= h; j += STEP) {
          // the outer skin only: top, and the faces towards ±d and ±s
          dot(s, d + i, z + h, r, lit(0, 0, 1), rough);
          dot(s + j, d + h, z + i, r, lit(nv[0], nv[1], 0) + AMB, rough); dot(s + j, d - h, z + i, r, lit(-nv[0], -nv[1], 0) + AMB, rough);
          dot(s + h, d + i, z + j, r, lit(u[0], u[1], 0) + AMB, rough); dot(s - h, d + i, z + j, r, lit(-u[0], -u[1], 0) + AMB, rough);
        }
      }
    },
    range,
  };
}

const courses = (s, d, z) => ((((z % 2) + 2) % 2) < 0.4 ? -0.12 : 0) + ((((s + d + (Math.floor(z / 2) % 2) * 2) % 4) + 4) % 4 < 0.4 ? -0.08 : 0);
const blocks = (s, d, z) => ((((z % 4) + 4) % 4) < 0.45 ? -0.1 : 0) + ((((s + d + (Math.floor(z / 4) % 2) * 3) % 6) + 6) % 6 < 0.45 ? -0.08 : 0);

/** Stone block where a bridge meets the land; dir: +1 at the start (it reaches into the span). */
function abutment(g, P, s, dir) {
  const s0 = dir > 0 ? s : s - 3, s1 = dir > 0 ? s + 3 : s, top = g.deck(s) - 0.2;
  P.box(s0, s1, -8, 8, (ss, d) => Math.min(top, g.ground(ss, d)) - 3, () => top, LOOK.stone, 0.1, blocks);
}

/** A timber deck on stringers, carried by braced bents at every tile boundary. */
function trestle(g, P) {
  const { L, P: step } = g;
  P.box(0, L, -6.5, 6.5, s => g.deck(s) - DECK, s => g.deck(s) - 0.2, LOOK.timber, 0.12);
  for (let k = 1; k < g.sp.n; k++) {
    const s = k * step, top = g.deck(s) - DECK, bot = Math.min(g.ground(s, -6), g.ground(s, 6), g.ground(s, 0)) - 2;
    P.member([s, -7, top - 0.6], [s, 7, top - 0.6], 1.2, LOOK.timber);                    // cap
    const spread = z => 5.5 + (top - z) * 0.1;                                            // outer posts lean out
    for (const sg of [-1, 1]) {
      P.member([s, sg * spread(top), top], [s, sg * spread(bot), bot], 1.2, LOOK.timber);
      P.member([s, sg * 2, top], [s, sg * 2, bot], 1.2, LOOK.timber);
    }
    for (let z = top - 2; z - 9 > bot; z -= 10) {                                         // X bracing, 10 units a panel
      P.member([s, -spread(z), z], [s, spread(z - 9), z - 9], 0.7, LOOK.timber);
      P.member([s, spread(z), z], [s, -spread(z - 9), z - 9], 0.7, LOOK.timber);
    }
  }
}

/** A through truss either side of a steel deck, resting on stone piers every third tile. */
function girder(g, P) {
  const { L, P: step, sp } = g, H = 10, panel = 8, W = 8.6;
  P.box(0, L, -7.5, 7.5, s => g.deck(s) - DECK, s => g.deck(s) - 0.2, LOOK.steel, 0.05);
  const sup = [0];
  for (let k = 3; k < sp.n - 1; k += 3) sup.push(k * step);
  sup.push(L);
  for (let i = 1; i < sup.length - 1; i++) {
    const s = sup[i], top = g.deck(s) - DECK;
    P.box(s - 1.6, s + 1.6, -7, 7, (ss, d) => g.ground(ss, d) - 2, () => top, LOOK.stone, 0.1, blocks);
  }
  for (let i = 0; i + 1 < sup.length; i++) {
    const a = sup[i], b = sup[i + 1], m = Math.max(2, Math.round((b - a) / panel)), p = (b - a) / m;
    for (const d of [-W, W]) {
      const bz = s => g.deck(s) - 1.5, tz = s => g.deck(s) + H;
      P.member([a, d, bz(a)], [b, d, bz(b)], 1.2, LOOK.steel);                            // bottom chord
      P.member([a + p, d, tz(a + p)], [b - p, d, tz(b - p)], 1.2, LOOK.steel);            // top chord
      P.member([a, d, bz(a)], [a + p, d, tz(a + p)], 1.2, LOOK.steel);                    // end posts
      P.member([b, d, bz(b)], [b - p, d, tz(b - p)], 1.2, LOOK.steel);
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
  const { L, P: step, sp } = g, W = 8.6, m = Math.ceil(sp.n / ARCH), at = Array.from({ length: m + 1 }, (_, i) => Math.round(i * sp.n / m) * step);
  P.box(0, L, -7.5, 7.5, s => g.deck(s) - DECK, s => g.deck(s) - 0.2, LOOK.steel, 0.05);
  for (const d of [-W, W]) P.box(0, L, d - 0.7, d + 0.7, s => g.deck(s) - DECK - 0.6, s => g.deck(s) + 0.6, LOOK.steel, 0.05);      // the tie girders
  for (const s of at.slice(1, -1)) P.box(s - 2.4, s + 2.4, -9.6, 9.6, (ss, d) => g.ground(ss, d) - 2, () => g.deck(s) - DECK, LOOK.stone, 0.1, blocks);
  for (let i = 0; i < m; i++) {
    const a = at[i], b = at[i + 1], len = b - a, rise = Math.min(24, 8 + len * 0.1), k = Math.max(4, Math.round(len / 8)), p = len / k;
    const top = s => g.deck(s) + rise * (1 - ((2 * (s - a)) / len - 1) ** 2), rib = (j, d) => [a + j * p, d, top(a + j * p)];
    for (const d of [-W, W]) for (let j = 0; j < k; j++) {
      P.member(rib(j, d), rib(j + 1, d), 1.6, LOOK.steel);
      if (j) P.member([a + j * p, d, g.deck(a + j * p)], rib(j, d), 0.5, LOOK.steel);                      // hangers
    }
    for (let j = 1; j < k; j++) if (top(a + j * p) > g.deck(a + j * p) + 13) P.member(rib(j, -W), rib(j, W), 0.7, LOOK.steel);        // bracing, over the trains
  }
}

/** A brick viaduct: an arch per tile between piers that stand on the ground, and parapets. */
function viaduct(g, P) {
  const { L, P: step, sp } = g, W = 7.5, T = 1.6;
  P.box(0, L, -W, W, s => g.deck(s) - DECK, s => g.deck(s) - 0.2, LOOK.brick, 0.1, courses);
  for (let k = 1; k < sp.n; k++) {
    const s = k * step;
    P.box(s - T, s + T, -W - 0.4, W + 0.4, (ss, d) => g.ground(ss, d) - 2, () => g.deck(s) - DECK, LOOK.brick, 0.12, courses, 0.2);   // inner faces dim
  }
  for (let k = 0; k < sp.n; k++) {
    const a = k * step + (k ? T : 3), b = (k + 1) * step - (k < sp.n - 1 ? T : 3), c = (a + b) / 2, r = (b - a) / 2;
    const crown = s => g.deck(s) - DECK - 1.2, arch = s => crown(c) - r + Math.sqrt(Math.max(0, r * r - (s - c) ** 2));
    // spandrel walls on both faces, from the arch up to the deck, and the dark soffit seen through it
    const ringed = (s, d, z) => (z - arch(s) < 1.6 ? 0.14 : courses(s, d, z));               // the arch ring of lighter bricks
    P.box(a, b, -W, W, s => arch(s), s => g.deck(s) - DECK, LOOK.brick, 0.12, ringed, 0.2);
    P.range(a, b, s => P.range(-W, W, d => P.dot(s, d, arch(s), LOOK.dark, 0.2, 0.1)));
  }
  for (const sg of [-1, 1]) P.box(0, L, sg > 0 ? W - 1 : -W, sg > 0 ? W : -W + 1, s => g.deck(s), s => g.deck(s) + 2.6, LOOK.brick, 0.1, courses);
}

/** A grey stone portal at s, facing out along out (±1 along the span), set into the hill. */
function portal(g, P, s, out) {
  const z0 = g.deck(s), face = s, back = s - out * 3, s0 = Math.min(face, back), s1 = Math.max(face, back);
  const R = 6.5, spring = z0 + 8.5, top = z0 + 24, open = (d, z) => Math.abs(d) < R && z < spring + Math.sqrt(Math.max(0, R * R - d * d));
  const ring = (d, z) => { const rr = Math.hypot(d, Math.max(0, z - spring)); return z > spring - 0.5 && rr >= R && rr < R + 2; };
  P.range(-11, 11, d => {
    for (let z = z0 - 3; z < top; z += STEP) {
      if (open(d, z)) continue;
      const key = Math.abs(d) < 1.1 && ring(d, z), li = (ring(d, z) ? 0.08 : 0) + (key ? 0.1 : 0);
      P.dot(face, d, z, LOOK.stone, (out > 0 ? 0.95 : 0.6) + li, 0.12, ring(d, z) ? null : blocks);
    }
  });
  P.box(s0, s1, -11.5, 11.5, () => top, () => top + 1.5, LOOK.stone, 0.08);              // coping
  P.range(-R, R, d => { for (let z = z0 - 1; z < spring + R; z += STEP) if (open(d, z)) P.dot(back, d, z, LOOK.dark, 0.3 + hash(d * 3, z * 3) * 0.05, 0.05); });
}
