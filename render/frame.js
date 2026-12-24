// A frame buffer with per-pixel depth: sprites are composited nearest-wins, so
// overlapping things (a train under a canopy, behind a hill) are always right.
const XRAY_GAP = 6;                 // world units: parts only just behind something are not outlined

/** Colour a mixed over b, f parts of 256 of a. */
const mix = (a, b, f) => { const g = 256 - f; return (0xff000000 | ((((a & 0xff00ff) * f + (b & 0xff00ff) * g) >>> 8) & 0xff00ff) | ((((a & 0xff00) * f + (b & 0xff00) * g) >>> 8) & 0xff00)) >>> 0; };

// the last answers of a shadow's colours: there are few in a frame
const seen = new Uint32Array(1024), into = new Uint32Array(1024); let seenFor = null;
/** The dark stretches of a shadow: [row, from, to] after each other. */
function runsOf({ w, h, on }) {
  const out = []; for (let y = 0; y < h; y++) for (let x = 0, r = y * w; x < w; x++) if (on[r + x]) { const a = x; while (x < w && on[r + x]) x++; out.push(y, a, x); }
  return Int16Array.from(out);
}

const twice = new WeakMap();
/** A sprite with every pixel doubled, to go with double-density ones. */
export function doubled(s) {
  let d = twice.get(s); if (d) return d;
  const w = s.w * 2, h = s.h * 2; d = { w, h, ox: s.ox * 2, oy: s.oy * 2, col: new Uint32Array(w * h), dep: new Float32Array(w * h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y >> 1) * s.w + (x >> 1); d.col[y * w + x] = s.col[k]; d.dep[y * w + x] = s.dep[k]; }
  twice.set(s, d); return d;
}

export class Frame {
  constructor(W, H) {
    this.W = W; this.H = H;
    this.img = new ImageData(W, H);
    this.FB = new Uint32Array(this.img.data.buffer);
    this.FD = new Float32Array(W * H);
    this.code = null;                // for frames that are shown enlarged: what kind of ground each pixel is (render/fineland.js)
    this.sunless = false;            // cast no shadows: render/sunlight/ does it
  }

  clear(color = 0xff000000, depth = -Infinity) { this.FB.fill(color); this.FD.fill(depth); this.code?.fill(0); }

  /** Copy a background (Uint32 colours + optional depth) into the frame. */
  setBackground(col, dep) { this.FB.set(col); if (dep) this.FD.set(dep); else this.FD.fill(-Infinity); }

  /** Fill this frame with one m times smaller, every pixel m x m. */
  enlarge(f, m) {
    const { W, H, FB, FD } = this, w = f.W;
    for (let y = 0; y < H; y += m) {
      const o = y * W; for (let x = 0, k = (y / m) * w; x < W; k++) { const c = f.FB[k], d = f.FD[k]; for (const e = x + m; x < e; x++) { FB[o + x] = c; FD[o + x] = d; } }
      for (let j = 1; j < m; j++) { FB.copyWithin(o + j * W, o, o + W); FD.copyWithin(o + j * W, o, o + W); }
      // the improved lighting needs the true place of each row: level land lies nearer the lower it is in the picture
      if (this.sunless) for (let j = 0; j < m; j++) { const e = (2 * j + 1) / m - 1; for (let q = o + j * W, n = q + W; q < n; q++) FD[q] += e; }
    }
  }

  /** comp() with every pixel of the sprite m x m pixels here; sx, sy in this frame's pixels. */
  compUp(spr, sx, sy, dOff, m, xray = null) {
    if (m === 1) return this.comp(spr, sx, sy, dOff, xray);
    const { W, H, FB, FD } = this, bx = Math.round(sx) + spr.ox * m, by = Math.round(sy) + spr.oy * m, { w, h, dep, col } = spr;
    if (bx >= W || by >= H || bx + w * m <= 0 || by + h * m <= 0) return null;
    const none = (x, y) => x < 0 || y < 0 || x >= w || y >= h || dep[y * w + x] === -Infinity;
    for (let y = Math.max(0, Math.floor(-by / m)); y < h; y++) {
      const y0 = Math.max(0, by + y * m), y1 = Math.min(H, by + y * m + m); if (y0 >= H) break;
      for (let x = Math.max(0, Math.floor(-bx / m)); x < w; x++) {
        const k = y * w + x, d = dep[k]; if (d === -Infinity) continue;
        const x0 = Math.max(0, bx + x * m), x1 = Math.min(W, bx + x * m + m), D = d + dOff, c = col[k]; if (x0 >= W) break;
        const rim = xray !== null && (none(x - 1, y) || none(x + 1, y) || none(x, y - 1) || none(x, y + 1));
        for (let v = y0; v < y1; v++) for (let q = v * W + x0, e = v * W + x1; q < e; q++) if (D > FD[q]) { FD[q] = D; FB[q] = c; } else if (rim && D < FD[q] - XRAY_GAP) FB[q] = xray;
      }
    }
    return [bx, by];
  }

  /** comp() without outlines, for many large sprites; rows: where each of its rows begins and ends. */
  lay(spr, rows, sx, sy, dOff) {
    const { W, H, FB, FD } = this, bx = sx + spr.ox, by = sy + spr.oy, { w, dep, col } = spr;
    for (let y = Math.max(0, -by), n = Math.min(spr.h, H - by); y < n; y++) {
      const a = Math.max(rows[2 * y], -bx), b = Math.min(rows[2 * y + 1], W - bx);
      for (let k = y * w + a, e = y * w + b, q = (by + y) * W + bx + a; k < e; k++, q++) { const D = dep[k] + dOff; if (D > FD[q]) { FD[q] = D; FB[q] = col[k]; } }
    }
  }

  /** Draw sprite with its origin at screen (sx, sy); dOff is added to its depth
   *  (the world depth x+y+z of its origin). xray: a colour for the outline of the parts
   *  hidden behind something (a train behind a mountain); null draws hidden parts not at all.
   *  Returns the top-left pixel used. */
  comp(spr, sx, sy, dOff = 0, xray = null) {
    const { W, H, FB, FD } = this, bx = Math.round(sx) + spr.ox, by = Math.round(sy) + spr.oy, sw = spr.w, sd = spr.dep;
    const empty = (x, y) => x < 0 || y < 0 || x >= sw || y >= spr.h || sd[y * sw + x] === -Infinity;
    for (let y = 0; y < spr.h; y++) {
      const Y = by + y; if (Y < 0 || Y >= H) continue;
      for (let x = 0; x < sw; x++) {
        const X = bx + x; if (X < 0 || X >= W) continue;
        const k = y * sw + x, d = sd[k]; if (d === -Infinity) continue;
        const D = d + dOff, q = Y * W + X;
        if (D > FD[q]) { FD[q] = D; FB[q] = spr.col[k]; }
        else if (xray !== null && D < FD[q] - XRAY_GAP && (empty(x - 1, y) || empty(x + 1, y) || empty(x, y - 1) || empty(x, y + 1))) FB[q] = xray;
      }
    }
    return [bx, by];
  }

  /** comp() for a zoomed-out frame (level pixels, f = 2 or 4 full pixels each): each sprite pixel
   *  lands in the level pixel holding it, nearest wins, as the terrain's downsample does.
   *  sx, sy: the sprite origin in full-size pixels; ox, oy: the frame's origin in level pixels.
   *  xray: a colour for hidden parts, drawn as a dotted silhouette (too small to outline). */
  compScaled(spr, sx, sy, dOff, f, ox, oy, xray = null) {
    const { W, H, FB, FD } = this, bx = Math.round(sx) + spr.ox, by = Math.round(sy) + spr.oy, sw = spr.w, sd = spr.dep;
    for (let y = 0; y < spr.h; y++) {
      const Y = Math.floor((by + y) / f) - oy; if (Y < 0 || Y >= H) continue;
      for (let x = 0; x < sw; x++) {
        const X = Math.floor((bx + x) / f) - ox; if (X < 0 || X >= W) continue;
        const k = y * sw + x, d = sd[k]; if (d === -Infinity) continue;
        const D = d + dOff, q = Y * W + X;
        if (D > FD[q]) { FD[q] = D; FB[q] = spr.col[k]; }
        else if (xray !== null && ((X + Y) & 1) && D < FD[q] - XRAY_GAP) FB[q] = xray;
      }
    }
  }

  /** Glass: sprite spr tints what is behind it (after everything else is drawn), with strength f of 256; shrunk by `scale`
   *  full pixels a pixel (then once per pixel). sx, sy as in comp or compScaled. */
  tint(spr, sx, sy, dOff, f, keep = null, scale = 1, ox = 0, oy = 0) {
    const { W, H, FB, FD } = this, bx = Math.round(sx) + spr.ox, by = Math.round(sy) + spr.oy;
    if (scale === 1) {                                  // full size: along the stretches of glass, row by row
      const runs = spr.runs ||= runsOf({ w: spr.w, h: spr.h, on: spr.dep.map(d => (d > -Infinity ? 1 : 0)) }), g = 256 - f, { dep, col } = spr;
      for (let i = 0; i < runs.length; i += 3) {
        const Y = by - oy + runs[i], off = bx - ox, r = Y * W + off, k0 = runs[i] * spr.w; if (Y < 0 || Y >= H) continue;
        for (let x = Math.max(runs[i + 1], -off), e = Math.min(runs[i + 2], W - off), was = 0, rb = 0, gr = 0; x < e; x++) {
          const q = r + x; if (dep[k0 + x] + dOff <= FD[q]) continue;
          const b = FB[q], c = col[k0 + x]; if (keep && keep(b)) continue;
          if (c !== was) { was = c; rb = (c & 0xff00ff) * f; gr = (c & 0xff00) * f; }
          FB[q] = (0xff000000 | (((rb + (b & 0xff00ff) * g) >>> 8) & 0xff00ff) | (((gr + (b & 0xff00) * g) >>> 8) & 0xff00)) >>> 0;
        }
      }
      return;
    }
    for (let y = 0; y < spr.h; y++) {
      if ((by + y) % scale) continue; const Y = (by + y) / scale - oy; if (Y < 0 || Y >= H) continue;
      for (let x = 0; x < spr.w; x++) {
        if ((bx + x) % scale) continue; const X = (bx + x) / scale - ox; if (X < 0 || X >= W) continue;
        const k = y * spr.w + x, q = Y * W + X; if (spr.dep[k] + dOff > FD[q] && !(keep && keep(FB[q]))) FB[q] = mix(spr.col[k], FB[q], f);
      }
    }
  }

  /** tint() with every pixel of the sprite m x m pixels here. */
  tintUp(spr, sx, sy, dOff, f, m, keep = null) {
    const { W, H, FB, FD } = this, bx = Math.round(sx) + spr.ox * m, by = Math.round(sy) + spr.oy * m;
    for (let y = Math.max(0, by); y < Math.min(H, by + spr.h * m); y++) for (let x = Math.max(0, bx); x < Math.min(W, bx + spr.w * m); x++) {
      const k = Math.floor((y - by) / m) * spr.w + Math.floor((x - bx) / m), q = y * W + x; if (spr.dep[k] + dOff > FD[q] && !(keep && keep(FB[q]))) FB[q] = mix(spr.col[k], FB[q], f);
    }
  }

  /** The shadow of something (render/detail.js shadowOf) on level ground at height Z: only what lies about there is
   *  darkened, once; `done`: a byte a pixel shared by the shadows of a frame, whose 4 says it already is. Its alpha says so too, for the crops drawn there later (render/farms/patch.js). u: pixels here a
   *  pixel of the shadow (1 or 2); lo, hi: from how far below Z to how far above. */
  shadow(g, sx, sy, Z, S, oy, dark, done, u = 1, [lo, hi] = [-5, 4]) {
    if (this.sunless) return;
    const { W, H, FB, FD } = this, bx = Math.round(sx) + g.ox * u, by = Math.round(sy) + g.oy * u, runs = g.runs ||= runsOf(g);
    if (dark !== seenFor) { seenFor = dark; seen.fill(0); }
    for (let i = 0; i < runs.length; i += 3) {
      const y0 = Math.max(0, by + runs[i] * u), y1 = Math.min(H, by + (runs[i] + 1) * u), x0 = Math.max(0, bx + runs[i + 1] * u), x1 = Math.min(W, bx + runs[i + 2] * u);
      for (let y = y0; y < y1; y++) {
        const t = 2 * ((y + 0.5) / S + oy), a = t + 3 * (Z + lo), b = t + 3 * (Z + hi);      // the depths there of its lowest and highest ground
        for (let q = y * W + x0, e = y * W + x1; q < e; q++) {
          const d = FD[q]; if (d <= a || d >= b || done[q] & 4) continue;
          const c = FB[q], h = Math.imul(c, 0x9e3779b1) >>> 22; if (seen[h] !== c) { seen[h] = c; into[h] = (dark(c) & 0xffffff | 0xfe000000) >>> 0; } done[q] |= 4; FB[q] = into[h];
        }
      }
    }
  }

  present(ctx) { ctx.putImageData(this.img, 0, 0); }
}
