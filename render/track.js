// Draws track into a terrain chunk: a raised ballast bed with sloping shoulders, timber sleepers
// and steel rails, and buffer stops at dead ends (PLAN §4.1, docs/style.md). Each piece's centre
// line is a cubic curve between its two side midpoints whose ends follow the line it continues
// into, so bends come out smooth. The curve is sampled in world space and every sample is splatted
// with the depth test; only samples above this chunk's own tiles are kept, so chunks join cleanly.
// Pure JS: runs in the chunk workers and in Node tests.
import { SNOW, coverAt, snowy } from './snow.js';
import { greenAt, grassAt } from './season.js';
import { C, hash, bay } from './voxel.js';
import { TILE, LEVEL_Z } from '../sim/map.js';
import { PIECES, MID, HEAD, piecesOf, endsAt, partnersAt } from '../sim/track/bits.js';
import { NONE } from '../sim/track/track.js';
import { spanPieces } from '../sim/track/spans.js';
import { waterOf, wallStrip, sidesAt } from './walls.js';
import { drawSpans, tunnelEarth } from './bridges.js';
import { takenOf } from './mouth.js';
import { bufferStop } from './bufferstop.js';
import { ChunkPen } from './pen.js';
import { MEASURE } from './measures.js';
import { landOf, smoothAt } from './terrainfx.js';

export { MEASURE };
/** Track pixels carry this in their alpha byte, which nobody can see: the finer track finds them by it. */
export const TRACK_LIT = 0xfe, TRACK_DARK = 0xfd;
/** Where two tracks share a tile and one lies a little lower there, its sleepers and rails still go over the other's stones: by this much depth. */
export const OVER = [0, 0, 3, 6, 6];        // ballast, shoulder, sleeper, rail top, rail side
const BANK_UP = -5;                        // and a bank lies under all of it
const STEP = 0.35;                          // world units between samples (< 0.5 px: no holes)
// Q: world units per quarter level; BED: ballast top above the track height, HALF its half-width, SHOULDER its slope
const { Q, BED, HALF, SHOULDER, DROP, SLEEPER, SL_W, SL_HALF, SL_UP, GAUGE, RAIL_W, RAIL_UP } = MEASURE;
const ramp = a => a.map(C);
// wear 0..3: rust and weeds (sim/track/wear.js, per piece)
const BASE = {
  ballast: ['#3f3e3c', '#52504d', '#64625e', '#787571', '#8d8a85', '#a29f99'],
  sleeper: ['#2c241e', '#3d3128', '#4f4034', '#614f40', '#73604e'],
  rail: ['#22242a', '#363941', '#50545e', '#8e939e', '#c4c8d0'],
};
/** An earth bank under raised track, overgrown with rough grass: a ground of its own for the closer zooms (render/fineland.js), number BANK_GROUND. */
export const BANK = ramp(['#2f4b22', '#43622a', '#5a7a35', '#739140', '#8ea74e', '#aabb62']), BANK_GROUND = 11;
const RUST = ['#3a1a10', '#5e2a17', '#80391e', '#a04d29', '#bf6a3c'], WEED = ramp(['#2f5a2e', '#3e7434', '#52903d']);
const mix = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
  const ch = s => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t);
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0'); };
// made: what the company buys (track.made, sim/rail/upgrades.js MADE): 1 tarred sleepers, 2 steel rails
const TARRED = BASE.sleeper.map((c, i) => mix(c, ['#0e0c0e', '#171417', '#201c1f', '#2a2528', '#353033'][i], 0.8)), STEEL = BASE.rail.map((c, i) => mix(c, ['#3c4250', '#5c6474', '#7f899b', '#b4c0d2', '#e4ebf5'][i], 0.8));
const LOOKS = [0, 1, 2, 3].map(made => [0, 1, 2, 3].map(wr => ({
  ballast: ramp(BASE.ballast.map(c => mix(c, '#5b4a34', wr * 0.13))), sleeper: ramp((made & 1 ? TARRED : BASE.sleeper).map(c => mix(c, '#2a2420', wr * 0.14))),
  rail: ramp((made & 2 ? STEEL : BASE.rail).map((c, i) => mix(c, RUST[i] || RUST[4], wr * 0.3 * (i < 3 ? 1 : 0.85)))),
  weeds: [0, 0.06, 0.17, 0.34][wr],
})));
export const WEEDS = WEED;
/** Colours for a wear stage 0..3 of track so made. */
export const trackLook = (wear, made = 0) => LOOKS[made & 3][Math.max(0, Math.min(3, wear | 0))];

/** Do two pieces of one layer share a tile with these bits? */
export const jointIn = bits => { const a = bits & 63, b = bits >> 6; return (a & (a - 1)) !== 0 || (b & (b - 1)) !== 0; };
/** Is there such a tile here or right beside? */
export const nearJoint = (v, x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => jointIn(v.bitsAt(x + i, y + j)));

/** Track heights the chunk image must make room for: highest level any track point reaches. */
export function trackTop(t) {
  if (!t) return 0;
  let hi = 0;
  for (const a of [t.zE, t.zS, t.zE1, t.zS1]) if (a) for (const v of a) if (v !== NONE && v > hi) hi = v;
  return Math.ceil(hi / 4) + 1;
}

/** The chunk's track (d: { track, x0, y0 }) as an object with the Track interface (bitsAt, sideZ), in map tiles. */
export function view(d) {
  const t = d.track, ox = d.x0 - t.pad, oy = d.y0 - t.pad, an = t.an;
  const inside = (x, y) => x >= ox && y >= oy && x < ox + an && y < oy + an;
  const bitsAt = (x, y) => (inside(x, y) ? t.bits[(y - oy) * an + x - ox] : 0);
  const sideZ = (x, y, s, l = 0) => {
    if (s === 2) { x -= 1; s = 0; } else if (s === 3) { y -= 1; s = 1; }
    const arr = l ? (s ? t.zS1 : t.zE1) : (s ? t.zS : t.zE);
    return inside(x, y) && arr ? arr[(y - oy) * an + x - ox] : NONE;
  };
  const wearAt = (x, y, p) => (inside(x, y) && t.worn ? (t.worn[(y - oy) * an + x - ox] >> (p * 2)) & 3 : 0);
  // tile -> the span on its layer 1
  const spanAt = new Map();
  for (const sp of t.spans || []) for (const q of spanPieces(sp)?.pieces || []) spanAt.set(q.y * 100000 + q.x, sp);
  return { bitsAt, sideZ, wearAt, made: t.made || 0, spans: t.spans || [], spanAt: (x, y) => spanAt.get(y * 100000 + x) || null };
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

/** A piece's course: its end points from its tile's corner, their heights, the tangents there, its wear; null in a tunnel. */
export function courseOf(v, x, y, p) {
  const [sa, sb] = PIECES[p].sides, l = PIECES[p].layer, za = v.sideZ(x, y, sa, l) * Q, zb = v.sideZ(x, y, sb, l) * Q, sp = l ? v.spanAt(x, y) : null;
  if (sp?.kind === 'tunnel') return null;                     // underground: only the portals show (bridges.js)
  const A = [MID[sa][0] * TILE, MID[sa][1] * TILE], B = [MID[sb][0] * TILE, MID[sb][1] * TILE];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  return { sa, sb, A, B, za, zb, sp, ta: endTangent(v, x, y, p, sa, u, true), tb: endTangent(v, x, y, p, sb, u, false), wear: v.wearAt(x, y, p), made: v.made };
}

/** The curve of a course: n + 1 points and the length up to each. */
export function curveOf({ A, B, ta, tb }, n = 48) {
  const k = Math.hypot(B[0] - A[0], B[1] - A[1]) / 3, P1 = [A[0] + ta[0] * k, A[1] + ta[1] * k], P2 = [B[0] - tb[0] * k, B[1] - tb[1] * k], pts = [], acc = [0];
  for (let i = 0; i <= n; i++) {
    const t = i / n, m = 1 - t, a = m * m * m, bq = 3 * m * m * t, c = 3 * m * t * t, e = t * t * t;
    pts.push([a * A[0] + bq * P1[0] + c * P2[0] + e * B[0], a * A[1] + bq * P1[1] + c * P2[1] + e * B[1]]);
    if (i) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { pts, acc };
}

// ---- stamps: every piece shape is sampled once (at tile 0, 0, height 0) and kept ----
// A shape is a piece with its grade and the tangents at its ends (and the wear). Moving it to a
// tile moves its samples by whole world units, and so its pixels by whole pixels: the stamp keeps,
// for each pixel and each tile the samples fall on, only the nearest sample (the one the depth
// test would keep), which is a fraction of the samples the curve needs to have no holes.
const ROUGH = [0.34, 0.3, 0.12, 0.04, 0.04];         // ballast top, shoulder, sleeper, rail top, rail side
const SHAPES = new Map(), MAX_SHAPES = 2000;

function shapeOf(p, dz, ta, tb, wear, made, L, lit, TOP, flat) {
  const key = `${p},${dz},${ta[0].toFixed(5)},${ta[1].toFixed(5)},${tb[0].toFixed(5)},${tb[1].toFixed(5)},${wear | 0},${made},${flat ? 1 : 0}`;
  let sh = SHAPES.get(key);
  if (sh) return sh;
  if (SHAPES.size >= MAX_SHAPES) SHAPES.clear();
  const [sa, sb] = PIECES[p].sides, A = [MID[sa][0] * TILE, MID[sa][1] * TILE], B = [MID[sb][0] * TILE, MID[sb][1] * TILE];
  const za = 0, zb = dz;
  const best = new Map(), centre = [];
  // ramp: 0 ballast top, 1 shoulder, 2 sleeper, 3 rail top, 4 rail side (ROUGH); weedy: the top ballast
  const emit = (X, Y, Z, r, li, weedy) => {
    const px = Math.floor(X - Y), py = Math.floor((X + Y) / 2 - Z), D = X + Y + Z;
    const id = ((px + 512) * 1024 + py + 512) * 16 + (Math.floor(X / TILE) + 1) * 4 + Math.floor(Y / TILE) + 1;
    const old = best.get(id);
    if (!old || D > old[5]) best.set(id, [px, py, X, Y, Z, D, r, li, weedy ? 1 : 0]);
  };
  // arc-length table of the cubic
  const N = 48, { pts, acc } = curveOf({ A, B, ta, tb }, N);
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
    centre.push(cx, cy, nx, ny, top);
    const reach = flat ? HALF : HALF + SHOULDER;      // on a bridge the kerbs hold the stones
    for (let dd = -reach; dd <= reach; dd += STEP) {
      const ad = Math.abs(dd), X = cx + nx * dd, Y = cy + ny * dd;
      if (ad > HALF) {                                   // shoulder, sloping into the land
        const Z = top - (ad - HALF) * DROP / SHOULDER, sg = Math.sign(dd), l = Math.hypot(DROP / SHOULDER, 1);
        emit(X, Y, Z, 1, lit(sg * nx * DROP / SHOULDER / l, sg * ny * DROP / SHOULDER / l, 1 / l) - 0.08, false);
        continue;
      }
      if (sleeper && ad < SL_HALF) emit(X, Y, top + SL_UP, 2, TOP, false);
      else emit(X, Y, top, 0, TOP, true);
      const rd = ad - GAUGE;
      if (Math.abs(rd) <= RAIL_W / 2) {                  // rail: a top face and the side faces below it
        emit(X, Y, top + RAIL_UP, 3, TOP + 0.25, false);
        if (Math.abs(rd) > RAIL_W / 2 - STEP) {
          const sg = Math.sign(dd) * Math.sign(rd || 1), li = lit(sg * nx, sg * ny, 0) - 0.1;
          for (let zz = top + SL_UP; zz < top + RAIL_UP; zz += STEP) emit(X, Y, zz, 4, li, false);
        }
      }
    }
  }
  // whole numbers (pixel, ramp, weedy) apart from the rest, so the colour helpers see integers
  const list = [...best.values()], n = list.length, iv = new Int32Array(n * 4), fv = new Float64Array(n * 5);
  list.forEach((q, i) => { iv.set([q[0], q[1], q[6], q[8]], i * 4); fv.set([q[2], q[3], q[4], q[5], q[7]], i * 5); });
  sh = { n, iv, fv, c: new Float64Array(centre), ramps: [L.ballast, L.ballast, L.sleeper, L.rail, L.rail] };
  SHAPES.set(key, sh);
  return sh;
}

/** Does the line end at side s of this piece? */
export function deadEnd(v, x, y, p, s) {
  const ends = endsAt(v.bitsAt, x, y, s, v.sideZ), i = ends.findIndex(e => e.x === x && e.y === y && e.p === p);
  return partnersAt(ends)[i].length === 0;
}

/**
 * Draw the track of chunk data d into the image (b: bounds). inShade(X, Y, Z) -> bool.
 * only(x, y, p) -> bool, optional: draw just those pieces (the others still shape the curves).
 * d.bare: without its walls, bridges and buffer stops, which are drawn finer (render/structures.js).
 */
export function drawTrack(d, b, col, dep, wat, inShade, only = null) {
  if (!d.track) return;
  const v = view(d), { x0, y0, n } = d, w = b.w, h = b.h;
  const X0 = x0 * TILE, Y0 = y0 * TILE, X1 = X0 + n * TILE, Y1 = Y0 + n * TILE;
  const pen = new ChunkPen(b, col, dep, wat, [X0, Y0, X1, Y1], inShade), { lit } = pen, TOP = lit(0, 0, 1);
  const landZ = landOf(d), wetAt = waterOf(d), edge = smoothAt(4.5, 3.5), patch = smoothAt(29, 15);
  const soil = d.bare ? BANK : greenAt(BANK, d.season), cover = pen.cover = coverAt(d.season);
  const pad = 2, top = d.track.bits.some(b => jointIn(b)) ? new Float32Array(w * h).fill(-Infinity) : null;
  // first what lies on top at each pixel where tracks share a tile, past the chunk's edge too: all chunks must agree on it
  if (top) eachPiece((x, y, p) => { if (nearJoint(v, x, y)) drawPiece(x, y, p, true); });
  eachPiece((x, y, p) => drawPiece(x, y, p, false));
  // bridges and tunnels under and around their pieces (only those being drawn, for the ghost)
  if (!d.bare) drawSpans(only ? v.spans.filter(sp => spanPieces(sp)?.pieces.some(q => only(q.x, q.y, q.p))) : v.spans, pen, landZ, wetAt, takenOf(d, v));
  if (!only && v.spans.length) tunnelEarth(v.spans, landZ, takenOf(d, v), wetAt, pen.box, STEP, lit, (X, Y, Z, li) => bank(X, Y, Z, li, 0, d.bare ? grassAt() : grassAt(d.season)));

  function eachPiece(fn) {
    for (let y = y0 - pad; y < y0 + n + pad; y++) for (let x = x0 - pad; x < x0 + n + pad; x++) {
      const bits = v.bitsAt(x, y);
      if (bits) for (const p of piecesOf(bits)) if (!only || only(x, y, p)) fn(x, y, p);
    }
  }

  // a bank's pixel is ground like any other: its light goes into `wat` for the closer zooms
  function bank(X, Y, Z, li, up, turf = null) {
    const over = Z - landZ(X, Y); if (over <= -1 || (over < 2 && over < edge(X, Y) * 2.6 - 0.6) || !bankAt(X, Y, Z, up)) return;      // grass creeps up its foot
    const { px, py, k } = pen; if (turf) li += (patch(px, py) - 0.5) * 0.22; if (pen.dark) li = 0.3 + (li - 0.3) * 0.4; li += (hash(px >> 3, py >> 1) - 0.5) * 0.06;
    const pure = (li - 0.28) / 0.86 * BANK.length - 1.2, i = Math.floor(pure + (hash(px >> 1, py) - 0.5) * 0.9 + (bay(px, py) - 0.5) * 0.5);
    col[k] = (cover && snowy(cover, X, Y, Z, 0.1) ? SNOW : turf || soil)[i < 0 ? 0 : i >= BANK.length ? BANK.length - 1 : i]; wat[k] = 1 + Math.round(Math.max(0, Math.min(5.9, pure)) * 10);
  }
  function bankAt(X, Y, Z, up) {
    if (up) { const ix = Math.floor(X - Y) - b.x, iy = Math.floor((X + Y) / 2 - Z) - b.y; if (ix < 0 || iy < 0 || ix >= w || iy >= h || X + Y + Z + up < top[iy * w + ix]) return false; }
    return pen.at(X, Y, Z);
  }

  function drawPiece(x, y, p, first) {
    const q0 = courseOf(v, x, y, p); if (!q0) return;
    const { sa, sb, A, B, za, zb, sp, ta, tb, wear, made } = q0, L = trackLook(wear, made), sh = shapeOf(p, zb - za, ta, tb, wear, made, L, lit, TOP, !!sp);
    // the stamp, moved to this tile: whole pixels and whole world units, so nothing shifts
    const ox = x * TILE, oy = y * TILE, dpx = (ox - oy) | 0, dpy = ((ox + oy) / 2 - za) | 0, dD = ox + oy + za, I = sh.iv, F = sh.fv;
    // a stamp's samples stay within a tile of its own: pieces further out only bring banks
    const both = top !== null && nearJoint(v, x, y);
    const reach = x >= x0 - 1 && x <= x0 + n && y >= y0 - 1 && y <= y0 + n;
    if (reach) for (let i = 0, m = sh.n; i < m; i++) {
      const o = i * 5, X = F[o] + ox, Y = F[o + 1] + oy;
      if (!first && (X < X0 || Y < Y0 || X >= X1 || Y >= Y1)) continue;
      const q = i * 4, px = (I[q] + dpx) | 0, py = (I[q + 1] + dpy) | 0, ix = px - b.x, iy = py - b.y;
      if (ix < 0 || iy < 0 || ix >= w || iy >= h) continue;
      const k = iy * w + ix, D = F[o + 3] + dD;
      const r = I[q + 2], up = both ? OVER[r] : 0;
      if (first) { if (D + up > top[k]) top[k] = D + up; continue; }
      if (D <= dep[k] || (both && Math.fround(D + up) < top[k])) continue;
      dep[k] = D; wat[k] = 0;
      const shade = pen.dark = inShade(X, Y, F[o + 2] + za); pen.px = px; pen.py = py;
      const c = I[q + 3] && L.weeds && hash(px * 7, py * 3) < L.weeds ? WEED[(hash(px, py) * 3) | 0] : pen.pick(sh.ramps[r], F[o + 4], ROUGH[r]);
      col[k] = ((c & 0xffffff) | ((shade ? TRACK_DARK : TRACK_LIT) << 24)) >>> 0;
    }
    if (first) return;
    const H = Math.SQRT1_2, E = HALF + SHOULDER, up = both ? BANK_UP : 0;
    // a bank down to the land where the track stands above it (1:1 beyond the shoulder), or a wall
    if (!sp) {
      const c = sh.c;
      for (let j = 0; j < c.length; j += 5) {
        const cx = c[j] + ox, cy = c[j + 1] + oy, nx = c[j + 2], ny = c[j + 3], bed = c[j + 4] + za, on = sidesAt(landZ, wetAt, cx, cy, nx, ny, bed); if (!on) continue;
        for (const [i, sg] of [[0, -1], [1, 1]]) {
          if (on.wall[i]) { if (!d.bare) wallStrip(pen, landZ, cx + sg * nx * E, cy + sg * ny * E, sg * nx, sg * ny, bed - DROP, on.wet(sg)); continue; }
          if (sg * (nx + ny) < -0.9) continue;             // turned away from us
          const li = lit(sg * nx * H, sg * ny * H, H); for (let r = STEP / 2; r <= on.extra; r += STEP) bank(cx + sg * nx * (E + r), cy + sg * ny * (E + r), bed - DROP - r, li, up);
        }
      }
    }
    for (const [s, at, z, t] of [[sa, A, za, [-ta[0], -ta[1]]], [sb, B, zb, tb]]) if (deadEnd(v, x, y, p, s)) {
      const X = at[0] + ox, Y = at[1] + oy, on = sidesAt(landZ, wetAt, X - t[0], Y - t[1], -t[1], t[0], z + BED), wall = on && (on.wall[0] || on.wall[1]) ? { wet: on.wet(1) || on.wet(-1) } : null;
      if (!d.bare) bufferStop(pen, landZ, [X, Y], z + BED, t, wall, L.ballast);
      // the bank goes round the end
      if (on && !wall) for (let s = -0.2; s <= SHOULDER + on.extra; s += STEP) for (let q = -E - on.extra; q <= E + on.extra; q += STEP) {
        const e = Math.max(0, s - SHOULDER), f = Math.max(0, Math.abs(q) - E), r = Math.hypot(e, f); if (r <= 0 || r > on.extra + 1) continue; const g = Math.sign(q) * f / r * H, k = e / r * H; if (t[0] * k - t[1] * g + t[1] * k + t[0] * g < -0.63) continue;      // round the corners
        bank(X + t[0] * s - t[1] * q, Y + t[1] * s + t[0] * q, z + BED - DROP - r, lit(t[0] * k - t[1] * g, t[1] * k + t[0] * g, H), up);
      }
    }
  }
}
