// Draws the moving parts of an engine straight into the frame, for the exact position of its wheels (PLAN §69), so that
// nothing jumps from one baked picture to the next. The parts (models/locos/gear.js) are flat shapes in the x-z plane with a
// thickness across the engine; a pixel looks along its own ray through them, as in render/detail.js, nearest wins.
// Pure JS: tested in Node.
import { LG, mul } from './voxel.js';

const shades = (mat, li) => { const n = mat.r.length, i = Math.floor((li - 0.24) / 0.84 * n); return mat.r[i < 0 ? 0 : i >= n ? n - 1 : i]; };

/**
 * parts at heading th, their origin at frame pixel (sx, sy), dOff added to the depth, S pixels a unit. dark(side, x, z) -> 0..1:
 * how much of the engine's body stands between a place on the gear and the sun (render/finemake.js), or null.
 */
export function drawLive(frame, parts, th, sx, sy, dOff, S, pal, dark = null, cut = null) {
  const { W, H, FB, FD } = frame, { MAT, MI } = pal, c = Math.cos(th), s = Math.sin(th), bx = Math.round(sx), by = Math.round(sy);
  // towards the viewer the ray goes (dx, dy, 1) in the model; t is the height z it passes
  const dx = c + s, dy = c - s, lx = LG[0] * c + LG[1] * s, ly = -LG[0] * s + LG[1] * c, lz = LG[2], front = dy >= 0 ? 1 : -1, dxOn = Math.abs(dx) > 1e-6, dyOn = Math.abs(dy) > 1e-6;
  const face = 0.45 + 0.6 * Math.max(0, front * ly) + 0.2 * Math.max(0, front * c);                // a side of the engine, in the sun
  const ca = cut && cut[0] * c + cut[1] * s, cb = cut && cut[1] * c - cut[0] * s;                    // cut [nx, ny, c]: nothing where nx x + ny y < c (render/doorcut.js)
  const lift = 1.1;                                                                                  // so far behind a nearer part: a dark line round that one
  const step = 0.7 / S / Math.max(Math.abs(dx), Math.abs(dy), 0.7);
  const mark = frame.LV && frame.LV.length === W * H ? frame.LV : (frame.LV = new Uint8Array(W * H)), own = []; let part = 0;      // which part a pixel shows
  for (const p of [...parts].sort((a, b) => front * (b.y0 + b.y1 - a.y0 - a.y1))) {                  // nearest first: what it hides is skipped
    part = part % 250 + 1; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const x of [p.x0, p.x1]) for (const y of [p.y0, p.y1]) for (const z of [p.z0, p.z1]) { const X = x * c - y * s, Y = x * s + y * c, u = X - Y, v = (X + Y) / 2 - z; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
    const px0 = Math.max(0, bx + Math.floor(a0 * S)), px1 = Math.min(W - 1, bx + Math.ceil(a1 * S)), py0 = Math.max(0, by + Math.floor(b0 * S)), py1 = Math.min(H - 1, by + Math.ceil(b1 * S));
    const side = p.y0 + p.y1 > 0 ? 1 : 0;
    // along a row the ray's x at height 0 is v dx + u dy / 2 and its y is v dy - u dx / 2: only so far can it meet the part (a pixel to spare)
    const lx0 = p.x0 - Math.max(dx * p.z0, dx * p.z1), lx1 = p.x1 - Math.min(dx * p.z0, dx * p.z1), ly0 = p.y0 - Math.max(dy * p.z0, dy * p.z1), ly1 = p.y1 - Math.min(dy * p.z0, dy * p.z1);
    for (let py = py0; py <= py1; py++) {
      const v = (py - by + 0.5) / S, best = 2 * v + dOff + 3 * p.z1; let ua = -1e9, ub = 1e9;
      if (dyOn) { const q = 2 * (lx0 - v * dx) / dy, r = 2 * (lx1 - v * dx) / dy; ua = Math.min(q, r); ub = Math.max(q, r); }
      if (dxOn) { const q = 2 * (v * dy - ly0) / dx, r = 2 * (v * dy - ly1) / dx; ua = Math.max(ua, Math.min(q, r)); ub = Math.min(ub, Math.max(q, r)); }
      const pa = Math.max(px0, Math.floor(ua * S + bx - 0.5) - 1), pb = Math.min(px1, Math.ceil(ub * S + bx - 0.5) + 1);
      for (let px = pa, k = py * W + pa; px <= pb; px++, k++) {
      if (best <= FD[k]) continue;                                                  // hidden whatever it is
      const u = (px - bx + 0.5) / S;
      // the ray at height z = 0: X = v + u / 2, Y = v - u / 2 (world), turned into the model
      const X = v + u / 2, Y = v - u / 2, x = X * c + Y * s, y = -X * s + Y * c;
      let t0 = p.z0, t1 = p.z1;
      if (dxOn) { const q = (p.x0 - x) / dx, r = (p.x1 - x) / dx; t0 = Math.max(t0, Math.min(q, r)); t1 = Math.min(t1, Math.max(q, r)); } else if (x < p.x0 || x > p.x1) continue;
      let flat = false;
      if (dyOn) { const q = (p.y0 - y) / dy, r = (p.y1 - y) / dy, hi = Math.max(q, r); t0 = Math.max(t0, Math.min(q, r)); if (hi <= t1) { t1 = hi; flat = true; } } else if (y < p.y0 || y > p.y1) continue;
      if (t0 > t1) continue;
      const top = 2 * v + dOff;
      if (top + 3 * t1 <= FD[k]) continue;                                          // all of it behind what is there
      for (let t = t1 - 1e-4, first = flat; t >= t0; t -= step, first = false) {
        const mx = x + dx * t, m = p.f(mx, t); if (!m || (cut && ca * mx + cb * (y + dy * t) < cut[2])) continue;
        const D = top + 3 * t; if (D <= FD[k]) break;
        let li = face;
        if (!first) {                                                               // its edge
          const [ex, ez] = p.n(mx, t), l = Math.hypot(ex, ez) || 1, nx = ex / l, nz = ez / l;
          li = 0.45 + 0.6 * Math.max(0, nx * lx + nz * lz) + 0.2 * Math.max(0, nx * s) + 0.05 * Math.max(0, nx * c);
        }
        if (dark) li -= dark(side, mx, t) * 0.3;
        FD[k] = D; FB[k] = shades(MAT[MI[m]], Math.max(li, 0.32)); if (!mark[k]) own.push(k); mark[k] = part; break;
      }
    } }
  }
  // where one part passes in front of another, a dark line on the one behind, below and beside it
  const ink = [];
  for (const k of own) { const D = FD[k]; for (const q of [k - W, k - 1, k + 1]) if (mark[q] && mark[q] !== mark[k] && FD[q] - D > lift * (q === k - W ? 0.6 : 1)) { ink.push(k); break; } }
  for (const k of ink) FB[k] = mul(FB[k], 0.5, 0.5, 0.58);
  for (const k of own) mark[k] = 0;
}
