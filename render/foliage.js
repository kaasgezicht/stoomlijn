// Draws trees and bushes as pixel art (PLAN §81): not from voxels but from clumps of leaves and limbs, each an exact round
// shape with its own place and depth, cut into leaves at its rim. So a tree takes a millisecond or so, at any number S of
// pixels a unit, and the light falls on the crown as a whole, on every clump and into the gaps between them.
// A recipe (models/scenery/) is a list of: limb(from, to, radius, radius, ramp) and clump(x, y, z, r, ramp, { ... }).
// Pure JS. Sprites as in voxel.js: { w, h, ox, oy, col, dep }.
import { LG, hash, mul } from './voxel.js';
import { byteOf } from './snow.js';

const SX = -LG[0] / LG[2], SY = -LG[1] / LG[2];           // where a shadow falls on level ground, per unit of height

/** A round limb: a trunk, branch or log. mark(along 0..1, around -1..1, z): steps darker (or lighter, < 0) than its light; pale: the crown hardly shades it. */
export const limb = (a, b, ra, rb, ramp, mark = null, pale = false) => ({ limb: true, a, b, ra, rb, ramp, mark, pale });
/** A clump of leaves. leaf: how large its leaves are (units); hang, up: how far its lower and upper half are drawn out (1: a ball, less: flat); loose: how much of its rim
 *  is missing, 0..1; thin: how many of its leaves are gone; lift: lighter (+) or darker than its light, in parts of the ramp; dot: a ramp of blossom or fruit on some leaves, many: how many. */
export const clump = (x, y, z, r, ramp, o = {}) => ({ x, y, z, r, ramp, leaf: 0.75, hang: 1, up: 1, loose: 0.35, lift: 0, dot: null, many: 0, ...o });

/** A recipe's parts that show at S pixels a unit, turned th. */
export function laid({ parts, bare = false }, S, th = 0) {
  const c = Math.cos(th), s = Math.sin(th), turn = (x, y) => [x * c - y * s, x * s + y * c];
  // (twigs thinner than a pixel among leaves would only be dark lines)
  // (nor may the twigs of a bare crown fill it: the further away, the fewer)
  return parts.filter(p => !p.limb || (p.twig ? p.ra * S >= (S < 4 ? 0.11 : 0) : bare || p.ra * S >= 0.36)).map(p => { if (p.limb) { const [ax, ay] = turn(p.a[0], p.a[1]), [bx, by] = turn(p.b[0], p.b[1]); return { ...p, a: [ax, ay, p.a[2]], b: [bx, by, p.b[2]] }; } const [x, y] = turn(p.x, p.y); return { ...p, x, y }; });
}

/** Draw a recipe's parts, turned th, at S pixels a unit. crown: { x, y, z, r, h }: the middle and half sizes of the whole, for its light. */
export function drawPlant(plant, S, th = 0, seed = 1) {
  const { crown } = plant, list = laid(plant, S, th);
  // the frame it needs
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const grow = (x, y, z, r, hang = 1) => { const u = x - y, v = (x + y) / 2 - z; x0 = Math.min(x0, u - 1.45 * r); x1 = Math.max(x1, u + 1.45 * r); y0 = Math.min(y0, v - 1.3 * r * Math.max(1, hang)); y1 = Math.max(y1, v + 1.3 * r * Math.max(1, hang)); };
  for (const p of list) if (p.limb) { grow(...p.a, p.ra); grow(...p.b, p.rb); } else grow(p.x, p.y, p.z, p.r, p.hang);
  const ox = Math.floor(x0 * S) - 2, oy = Math.floor(y0 * S) - 2, w = Math.ceil(x1 * S) + 2 - ox, h = Math.ceil(y1 * S) + 2 - oy, N = w * h;
  const dep = new Float32Array(N).fill(-Infinity), ramp = new Uint8Array(N), lev = new Float32Array(N), fine = new Uint8Array(N), from = new Float32Array(N), ramps = [null], idOf = r => { let i = ramps.indexOf(r); if (i < 0) i = ramps.push(r) - 1; return i; };

  // how much stands between a clump and the light: big shapes of light and dark over the crown
  const leaves = list.filter(p => !p.limb), [lx, ly, lz] = LG;
  for (const p of leaves) {
    let shut = 0;
    for (const q of leaves) if (q !== p) { const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, along = dx * lx + dy * ly + dz * lz; if (along < 0.4 * p.r) continue; const lim = q.r + p.r * 0.4, far = dx * dx + dy * dy + dz * dz - along * along; if (far < lim * lim) shut += (1 - Math.sqrt(Math.max(0, far)) / lim) * (q.r / (p.r + q.r)) * 1.6; }
    p.shut = Math.min(1, shut);
  }

  for (const p of list) if (p.limb) {
    const [ax, ay, az] = p.a, [bx, by, bz] = p.b, len = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(1, Math.ceil(len * S * 1.5)), id = idOf(p.ramp), k = p.ramp.length;
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = Math.max(p.ra + (p.rb - p.ra) * t, (p.twig && S > 1 ? 0.5 : p.twig ? 0.42 : 0.36) / S), x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t, u = (x - y) * S - ox, v = ((x + y) / 2 - z) * S - oy, R = r * S;
      for (let Y = Math.max(0, Math.ceil(v - R * 1.25 - 0.5)); Y < Math.min(h, v + R * 1.25); Y++) for (let X = Math.max(0, Math.ceil(u - R * 1.42 - 0.5)); X < Math.min(w, u + R * 1.42); X++) {
        const du = (X + 0.5 - u) / S, dv = (Y + 0.5 - v) / S, m = du * du / 2 + dv * dv - r * r, q = dv * dv - 3 * m; if (q < 0) continue;
        const e = (dv + Math.sqrt(q)) / 3, D = x + y + z + 3 * e - dv, o = Y * w + X; if (D <= dep[o]) continue;
        const nx = (du / 2 + e) / r, ny = (e - du / 2) / r, nz = (e - dv) / r; dep[o] = D; ramp[o] = id; fine[o] = p.twig ? 1 : 0; from[o] = nz < 0.25 ? 9 : p.twig ? (S === 1 ? 0.85 : 0.62) + hash(Math.floor(X / S / 1.5), Math.floor(Y / S / 1.5) + seed) * 0.9 : 1.25 - nz * 0.6;
        let l = 0.18 + 0.62 * Math.max(0, nx * lx + ny * ly + nz * lz) + 0.12 * Math.max(0, ny); if (p.mark) l -= p.mark(t, (nx - ny) * 0.707, z) / k; if (z > crown.z - crown.h * 0.8) l -= p.pale ? 0.02 : 0.14;
        lev[o] = l;
      }
    }
  } else {
    const { x, y, z, r, hang } = p, id = idOf(p.ramp), dot = p.dot ? idOf(p.dot) : 0, u = (x - y) * S - ox, v = ((x + y) / 2 - z) * S - oy, R = r * S, lw = Math.max(1, Math.round(p.leaf * S)), lh = Math.max(1, Math.round(p.leaf * S * (p.tall || 0.8))), own = Math.floor(hash(x * 97 + seed, y * 89 + z * 31) * 4096);
    // the light on the crown as a whole at this clump
    const cx = (x - crown.x) / crown.r, cy = (y - crown.y) / crown.r, cz = (z - crown.z) / crown.h, cl = Math.max(0.6, Math.hypot(cx, cy, cz)), whole = (cx * lx + cy * ly + cz * lz) / cl;
    const high = R * 1.25 * Math.max(1, hang), k = p.ramp.length;
    for (let Y = Math.max(0, Math.floor(v - high)); Y < Math.min(h, v + high + 1); Y++) for (let X = Math.max(0, Math.floor(u - R * 1.45)); X < Math.min(w, u + R * 1.45 + 1); X++) {
      const du = (X + 0.5 - u) / S, dv = (Y + 0.5 - v) / S / (Y + 0.5 > v ? hang : p.up), m = du * du / 2 + dv * dv - r * r, q = dv * dv - 3 * m; if (q < 0) continue;
      // the leaf this pixel belongs to: rows of leaves, every other row half a leaf over
      const row = Math.floor((Y + oy) / lh), cell = Math.floor((X + ox + (row & 1) * (lw >> 1)) / lw), g = hash(cell * 31 + own, row * 17 - own), rim = Math.sqrt((du * du / 2 + dv * dv - dv * dv / 3) / (r * r));
      if (rim > 1 - p.loose * (0.35 + 0.65 * g) || (p.thin && hash((cell >> 1) * 7 + own, (row >> 1) * 5 + 3) < p.thin)) continue;
      const e = (dv + Math.sqrt(q)) / 3, D = x + y + z + 3 * e - dv + (g - 0.5) * 0.5, o = Y * w + X; if (D <= dep[o]) continue;
      const nx = (du / 2 + e) / r, ny = (e - du / 2) / r, nz = (e - dv) / r, self = nx * lx + ny * ly + nz * lz;
      dep[o] = D; fine[o] = 0; from[o] = 1.22 - 0.95 * nz + (g - 0.5) * 0.5 + 0.3 * p.shut; const blossom = dot && g > 1 - p.many; ramp[o] = blossom ? dot : id;
      lev[o] = 0.43 + 0.17 * whole + 0.32 * self + 0.07 * Math.max(0, ny) - 0.25 * p.shut + p.lift + (g > 0.86 ? 1.05 : g < 0.12 ? -1.05 : 0) / k * (S > 1 ? 0.8 : 0.5) + (blossom ? 0.12 : 0);
    }
  }

  // steps of the ramp; darker just under and beside what hangs over it, so that clumps stand apart; no lone pixels
  const L = new Int8Array(N); for (let q = 0; q < N; q++) if (ramp[q]) { const n = ramps[ramp[q]].length; L[q] = Math.max(0, Math.min(n - 1, Math.floor(lev[q] * n))); }
  const E = L.slice(), gap = 1.3;
  for (let Y = 1; Y < h - 1; Y++) for (let X = 1; X < w - 1; X++) {
    const q = Y * w + X; if (!ramp[q]) continue; const d = dep[q], over = Math.max(dep[q - w], dep[q - 1], dep[q + 1], dep[q + w]) - d;
    if (over > gap) E[q] = Math.max(0, L[q] - (over > gap * 3 ? 2 : 1));
    else { let same = 0, near = -1; for (const p of [q - 1, q + 1, q - w, q + w]) if (ramp[p] === ramp[q]) { if (L[p] === L[q]) same++; else near = L[p]; } if (!same && near >= 0) E[q] = near; }
  }
  const col = new Uint32Array(N), D = dep.slice(), snow = new Uint8Array(N); for (let q = 0; q < N; q++) if (ramp[q]) { const r = ramps[ramp[q]]; col[q] = r[E[q]]; snow[q] = byteOf(from[q], fine[q] ? (S === 1 ? 1.6 : 2.2) : 1.7 + E[q] / (r.length - 1) * 4); }
  // a dark rim below and to the right, a soft one on the lit side
  for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) {
    const q = Y * w + X; if (ramp[q]) continue; let best = -1, bd = -Infinity, lit = false;
    for (const [p, on] of [[X > 0 ? q - 1 : -1, 0], [X < w - 1 ? q + 1 : -1, 1], [Y > 0 ? q - w : -1, 0], [Y < h - 1 ? q + w : -1, 1]]) if (p >= 0 && ramp[p] && dep[p] > bd) { bd = dep[p]; best = p; lit = on; }
    if (best < 0 || fine[best]) continue; const r = ramps[ramp[best]]; col[q] = lit ? mul(r[Math.max(0, E[best] - 2)], 0.8, 0.8, 0.88) : mul(r[0], 0.72, 0.72, 0.8); D[q] = bd - 0.05; if (lit) snow[q] = snow[best] && (snow[best] & 0xf8 | 2);
  }
  return { w, h, ox, oy, col, dep: D, snow, parts: list };
}

/** The shadow of a drawn plant's parts on level ground: at(x, y) is called for each cell of `cell` units it covers, x and y its number from the origin. */
export function shade(parts, cell, at) {
  const disc = (X, Y, r) => { for (let y = Math.floor((Y - r) / cell); y <= (Y + r) / cell; y++) for (let x = Math.floor((X - r) / cell); x <= (X + r) / cell; x++) if (((x + 0.5) * cell - X) ** 2 + ((y + 0.5) * cell - Y) ** 2 <= r * r) at(x, y); };
  for (const p of parts) if (p.limb) { const n = Math.ceil(Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]) / cell) + 1; for (let i = 0; i <= n; i++) { const t = i / n, z = Math.max(0, p.a[2] + (p.b[2] - p.a[2]) * t); disc(p.a[0] + (p.b[0] - p.a[0]) * t + SX * z, p.a[1] + (p.b[1] - p.a[1]) * t + SY * z, Math.max(cell * 0.6, p.ra + (p.rb - p.ra) * t)); } }
    else disc(p.x + SX * p.z, p.y + SY * p.z, p.r * (1 - p.loose * 0.35));
}
