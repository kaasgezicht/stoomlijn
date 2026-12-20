// Draws track into a terrain chunk: a raised ballast bed with sloping shoulders, timber sleepers
// and steel rails, and buffer stops at dead ends (PLAN §4.1, docs/style.md). Each piece's centre
// line is a cubic curve between its two side midpoints whose ends follow the line it continues
// into, so bends come out smooth. The curve is sampled in world space and every sample is splatted
// with the depth test; only samples above this chunk's own tiles are kept, so chunks join cleanly.
// Pure JS: runs in the chunk workers and in Node tests.
import { C, hash, bay, LG } from './voxel.js';
import { TILE, LEVEL_Z } from '../sim/map.js';
import { PIECES, MID, HEAD, piecesOf, endsAt, partnersAt } from '../sim/track/bits.js';
import { NONE } from '../sim/track/track.js';
import { spanPieces } from '../sim/track/spans.js';
import { drawSpans } from './bridges.js';

const STEP = 0.35;                          // world units between samples (< 0.5 px: no holes)
const Q = 2;                                // world units per quarter level
const BED = 1.5, HALF = 6.6, SHOULDER = 3, DROP = 2.5;   // ballast top above the track height, half-width, shoulder
const SLEEPER = 4.2, SL_W = 1.9, SL_HALF = 4.9, SL_UP = 0.4;
const GAUGE = 3, RAIL_W = 1.1, RAIL_UP = 1.4;
const ramp = a => a.map(C);
// wear 0..3 (rust and weeds; set from the sim in a later step, 0 for now)
const BASE = {
  ballast: ['#3f3e3c', '#52504d', '#64625e', '#787571', '#8d8a85', '#a29f99'],
  sleeper: ['#2c241e', '#3d3128', '#4f4034', '#614f40', '#73604e'],
  rail: ['#22242a', '#363941', '#50545e', '#8e939e', '#c4c8d0'],
  buffer: ['#3d0d0d', '#6a1717', '#962424', '#bb3a30', '#dd6450'],
};
const BANK = ramp(['#3b3a26', '#4d4a2e', '#615c37', '#767040', '#8a834c']);   // an earth bank under raised track
const BANK_MAX = 20;                        // widest a bank spreads beyond the shoulder (world units)
const RUST = ['#3a1a10', '#5e2a17', '#80391e', '#a04d29', '#bf6a3c'], WEED = ramp(['#2f5a2e', '#3e7434', '#52903d']);
const mix = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
  const ch = s => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t);
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0'); };
const LOOKS = [0, 1, 2, 3].map(wr => ({
  ballast: ramp(BASE.ballast), sleeper: ramp(BASE.sleeper), buffer: ramp(BASE.buffer),
  rail: ramp(BASE.rail.map((c, i) => mix(c, RUST[i] || RUST[4], wr * 0.22 * (i < 3 ? 1 : 0.6)))),
  weeds: wr * 0.06,
}));
/** Colours for a wear level 0..3 (the hook later steps use to show neglect). */
export const trackLook = wear => LOOKS[Math.max(0, Math.min(3, wear | 0))];

/** Track heights the chunk image must make room for: highest level any track point reaches. */
export function trackTop(t) {
  if (!t) return 0;
  let hi = 0;
  for (const a of [t.zE, t.zS, t.zE1, t.zS1]) if (a) for (const v of a) if (v !== NONE && v > hi) hi = v;
  return Math.ceil(hi / 4) + 1;
}

/** The chunk's track as an object with the Track interface (bitsAt, sideZ), in map tiles. */
function view(d) {
  const t = d.track, ox = d.x0 - t.pad, oy = d.y0 - t.pad, an = t.an;
  const inside = (x, y) => x >= ox && y >= oy && x < ox + an && y < oy + an;
  const bitsAt = (x, y) => (inside(x, y) ? t.bits[(y - oy) * an + x - ox] : 0);
  const sideZ = (x, y, s, l = 0) => {
    if (s === 2) { x -= 1; s = 0; } else if (s === 3) { y -= 1; s = 1; }
    const arr = l ? (s ? t.zS1 : t.zE1) : (s ? t.zS : t.zE);
    return inside(x, y) && arr ? arr[(y - oy) * an + x - ox] : NONE;
  };
  // tile -> the span on its layer 1
  const spanAt = new Map();
  for (const sp of t.spans || []) for (const q of spanPieces(sp)?.pieces || []) spanAt.set(q.y * 100000 + q.x, sp);
  return { bitsAt, sideZ, spans: t.spans || [], spanAt: (x, y) => spanAt.get(y * 100000 + x) || null };
}

/** Tangent at the end of piece (x, y, p) at side s, pointing along u (the travel direction there). */
function endTangent(v, x, y, p, s, u, arriving) {
  const ends = endsAt(v.bitsAt, x, y, s, v.sideZ), partners = partnersAt(ends);
  const i = ends.findIndex(e => e.x === x && e.y === y && e.p === p), ps = partners[i];
  if (ps.length !== 1) return u;
  const q = ps[0], qh = HEAD[ends[q].h];
  const qd = arriving ? qh : [-qh[0], -qh[1]];           // the travel direction through this point on the partner
  if (partners[q].length > 1) return qd;                 // leaving a switch: follow the through line
  const tx = u[0] + qd[0], ty = u[1] + qd[1], l = Math.hypot(tx, ty);
  return l < 1e-6 ? u : [tx / l, ty / l];
}

/**
 * Draw the track of chunk data d into the image (b: bounds). inShade(X, Y, Z) -> bool.
 * only(x, y, p) -> bool, optional: draw just those pieces (the others still shape the curves).
 */
export function drawTrack(d, b, col, dep, wat, inShade, wear = 0, only = null) {
  if (!d.track) return;
  const v = view(d), L = trackLook(wear), { x0, y0, n } = d, w = b.w, h = b.h;
  const X0 = x0 * TILE, Y0 = y0 * TILE, X1 = X0 + n * TILE, Y1 = Y0 + n * TILE;
  const lit = (nx, ny, nz) => 0.3 + 0.8 * Math.max(0, nx * LG[0] + ny * LG[1] + nz * LG[2]);
  const TOP = lit(0, 0, 1);
  // land height (world units) under a point, from the chunk's margin corner heights
  const M = d.M || 0, vn = n + 2 * M + 1;
  const landZ = (X, Y) => {
    if (!d.mh) return -Infinity;
    const u = X / TILE - x0 + M, w2 = Y / TILE - y0 + M, i = Math.max(0, Math.min(vn - 2, Math.floor(u))), j = Math.max(0, Math.min(vn - 2, Math.floor(w2)));
    const a = Math.max(0, Math.min(1, u - i)), c = Math.max(0, Math.min(1, w2 - j)), k = j * vn + i, H = d.mh;
    return ((H[k] * (1 - a) + H[k + 1] * a) * (1 - c) + (H[k + vn] * (1 - a) + H[k + vn + 1] * a) * c) * LEVEL_Z;
  };
  const bankLit = [-1, 1].map(sg => (nx, ny) => lit(sg * nx * Math.SQRT1_2, sg * ny * Math.SQRT1_2, Math.SQRT1_2));
  // splat one world point with a colour chooser (called only when it is nearer)
  const put = (X, Y, Z, colour) => {
    if (X < X0 || Y < Y0 || X >= X1 || Y >= Y1) return;
    const sx = X - Y, sy = (X + Y) / 2 - Z, px = Math.floor(sx), py = Math.floor(sy);
    const ix = px - b.x, iy = py - b.y;
    if (ix < 0 || iy < 0 || ix >= w || iy >= h) return;
    const k = iy * w + ix, D = X + Y + Z;
    if (D <= dep[k]) return;
    dep[k] = D; wat[k] = 0;
    col[k] = colour(px, py, inShade(X, Y, Z));
  };
  const pick = (r, li, px, py, shade, rough) => {
    if (shade) li = 0.3 + (li - 0.3) * 0.4;
    li += (hash(px, py) - 0.5) * rough;
    let i = Math.floor((li - 0.28) / 0.86 * r.length - 0.8 + (bay(px, py) - 0.5) * 0.6);
    return r[i < 0 ? 0 : i >= r.length ? r.length - 1 : i];
  };

  const pad = 2;
  for (let y = y0 - pad; y < y0 + n + pad; y++) for (let x = x0 - pad; x < x0 + n + pad; x++) {
    const bits = v.bitsAt(x, y);
    if (!bits) continue;
    for (const p of piecesOf(bits)) if (!only || only(x, y, p)) drawPiece(x, y, p);
  }
  // bridges and tunnels under and around their pieces (only those being drawn, for the ghost)
  const spans = only ? v.spans.filter(sp => spanPieces(sp)?.pieces.some(q => only(q.x, q.y, q.p))) : v.spans;
  drawSpans({ spans }, put, lit, pick, landZ);

  function drawPiece(x, y, p) {
    const [sa, sb] = PIECES[p].sides;
    const A = [(x + MID[sa][0]) * TILE, (y + MID[sa][1]) * TILE], B = [(x + MID[sb][0]) * TILE, (y + MID[sb][1]) * TILE];
    const l = PIECES[p].layer, za = v.sideZ(x, y, sa, l) * Q, zb = v.sideZ(x, y, sb, l) * Q, sp = l ? v.spanAt(x, y) : null;
    if (sp?.kind === 'tunnel') return;                     // underground: only the portals show (bridges.js)
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const ta = endTangent(v, x, y, p, sa, u, true), tb = endTangent(v, x, y, p, sb, u, false), k = len / 3;
    const P1 = [A[0] + ta[0] * k, A[1] + ta[1] * k], P2 = [B[0] - tb[0] * k, B[1] - tb[1] * k];
    // arc-length table of the cubic
    const N = 48, pts = [], acc = [0];
    for (let i = 0; i <= N; i++) {
      const t = i / N, m = 1 - t, a = m * m * m, bq = 3 * m * m * t, c = 3 * m * t * t, e = t * t * t;
      pts.push([a * A[0] + bq * P1[0] + c * P2[0] + e * B[0], a * A[1] + bq * P1[1] + c * P2[1] + e * B[1]]);
      if (i) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    const S = acc[N], nSl = Math.max(1, Math.round(S / SLEEPER)), gap = S / nSl;
    let seg = 0;
    for (let s = STEP / 2; s < S; s += STEP) {
      while (seg < N - 1 && acc[seg + 1] < s) seg++;
      const f = (s - acc[seg]) / (acc[seg + 1] - acc[seg]);
      const cx = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * f, cy = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * f;
      let tx = pts[seg + 1][0] - pts[seg][0], ty = pts[seg + 1][1] - pts[seg][1];
      const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
      const nx = -ty, ny = tx, z = za + (zb - za) * (s / S), top = z + BED;
      const sleeper = ((s % gap) + gap) % gap < SL_W * (gap / SLEEPER);
      // a bank down to the land where the track stands above it (1:1 beyond the shoulder)
      const reach = HALF + SHOULDER + (sp ? 0 : Math.max(0, Math.min(BANK_MAX, top - DROP - landZ(cx, cy))));
      for (let dd = -reach; dd <= reach; dd += STEP) {
        const ad = Math.abs(dd), X = cx + nx * dd, Y = cy + ny * dd;
        if (ad > HALF + SHOULDER) {
          const Z = top - DROP - (ad - HALF - SHOULDER), li = bankLit[dd < 0 ? 0 : 1](nx, ny);
          if (Z > landZ(X, Y) - 1) put(X, Y, Z, (px, py, sh) => pick(BANK, li, px, py, sh, 0.2));
          continue;
        }
        if (ad > HALF) {                                   // shoulder, sloping into the land
          const Z = top - (ad - HALF) * DROP / SHOULDER, sg = Math.sign(dd), l = Math.hypot(DROP / SHOULDER, 1);
          const li = lit(sg * nx * DROP / SHOULDER / l, sg * ny * DROP / SHOULDER / l, 1 / l);
          put(X, Y, Z, (px, py, sh) => pick(L.ballast, li - 0.08, px, py, sh, 0.3));
          continue;
        }
        if (sleeper && ad < SL_HALF) put(X, Y, top + SL_UP, (px, py, sh) => pick(L.sleeper, TOP, px, py, sh, 0.12));
        else put(X, Y, top, (px, py, sh) => (L.weeds && hash(px * 7, py * 3) < L.weeds ? WEED[(hash(px, py) * 3) | 0] : pick(L.ballast, TOP, px, py, sh, 0.34)));
        const rd = ad - GAUGE;
        if (Math.abs(rd) <= RAIL_W / 2) {                  // rail: a top face and the side faces below it
          put(X, Y, top + RAIL_UP, (px, py, sh) => pick(L.rail, TOP + 0.25, px, py, sh, 0.04));
          if (Math.abs(rd) > RAIL_W / 2 - STEP) {
            const sg = Math.sign(dd) * Math.sign(rd || 1), li = lit(sg * nx, sg * ny, 0);
            for (let zz = top + SL_UP; zz < top + RAIL_UP; zz += STEP) put(X, Y, zz, (px, py, sh) => pick(L.rail, li - 0.1, px, py, sh, 0.04));
          }
        }
      }
    }
    for (const [s, at, z, t] of [[sa, A, za, [-ta[0], -ta[1]]], [sb, B, zb, tb]]) if (deadEnd(x, y, p, s)) buffer(at, z + BED, t);
  }

  function deadEnd(x, y, p, s) {
    const ends = endsAt(v.bitsAt, x, y, s, v.sideZ), i = ends.findIndex(e => e.x === x && e.y === y && e.p === p);
    return partnersAt(ends)[i].length === 0;
  }

  // a buffer stop: two timber posts and a red beam, just short of the end point; t points outwards
  function buffer(at, top, t) {
    const nx = -t[1], ny = t[0];
    const solid = (s0, s1, d0, d1, z0, z1, r) => {
      for (let s = s0; s <= s1; s += STEP) for (let dd = d0; dd <= d1; dd += STEP) for (let z = z0; z <= z1; z += STEP) {
        const X = at[0] + t[0] * s + nx * dd, Y = at[1] + t[1] * s + ny * dd;
        // which face this sample shows: the top, the end faces, or the sides
        const face = z > z1 - STEP ? [0, 0, 1] : s < s0 + STEP ? [-t[0], -t[1], 0] : s > s1 - STEP ? [t[0], t[1], 0] : dd > 0 ? [nx, ny, 0] : [-nx, -ny, 0];
        const li = lit(face[0], face[1], face[2]);
        put(X, Y, z, (px, py, sh) => pick(r, li, px, py, sh, 0.08));
      }
    };
    for (const d0 of [-3.8, 2.2]) solid(-3, -1.8, d0, d0 + 1.6, top, top + 3, L.sleeper);
    solid(-2, -0.6, -4.6, 4.6, top + 3, top + 4.4, L.buffer);
  }
}

