// A frame buffer with per-pixel depth: sprites are composited nearest-wins, so
// overlapping things (a train under a canopy, behind a hill) are always right.
const XRAY_GAP = 6;                 // world units: parts only just behind something are not outlined

/** Colour a mixed over b, f parts of 256 of a. */
const mix = (a, b, f) => { const g = 256 - f; return (0xff000000 | ((((a & 0xff00ff) * f + (b & 0xff00ff) * g) >>> 8) & 0xff00ff) | ((((a & 0xff00) * f + (b & 0xff00) * g) >>> 8) & 0xff00)) >>> 0; };

export class Frame {
  constructor(W, H) {
    this.W = W; this.H = H;
    this.img = new ImageData(W, H);
    this.FB = new Uint32Array(this.img.data.buffer);
    this.FD = new Float32Array(W * H);
  }

  clear(color = 0xff000000, depth = -Infinity) { this.FB.fill(color); this.FD.fill(depth); }

  /** Copy a background (Uint32 colours + optional depth) into the frame. */
  setBackground(col, dep) { this.FB.set(col); if (dep) this.FD.set(dep); else this.FD.fill(-Infinity); }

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
  tint(spr, sx, sy, dOff, f, scale = 1, ox = 0, oy = 0) {
    const { W, H, FB, FD } = this, bx = Math.round(sx) + spr.ox, by = Math.round(sy) + spr.oy;
    for (let y = 0; y < spr.h; y++) {
      if ((by + y) % scale) continue; const Y = (by + y) / scale - oy; if (Y < 0 || Y >= H) continue;
      for (let x = 0; x < spr.w; x++) {
        if ((bx + x) % scale) continue; const X = (bx + x) / scale - ox; if (X < 0 || X >= W) continue;
        const k = y * spr.w + x, q = Y * W + X; if (spr.dep[k] + dOff > FD[q]) FB[q] = mix(spr.col[k], FB[q], f);
      }
    }
  }

  present(ctx) { ctx.putImageData(this.img, 0, 0); }
}
