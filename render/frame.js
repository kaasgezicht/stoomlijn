// A frame buffer with per-pixel depth: sprites are composited nearest-wins, so
// overlapping things (a train under a canopy, behind a hill) are always right.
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
   *  (the world depth x+y+z of its origin). Returns the top-left pixel used. */
  comp(spr, sx, sy, dOff = 0) {
    const { W, H, FB, FD } = this, bx = Math.round(sx) + spr.ox, by = Math.round(sy) + spr.oy;
    for (let y = 0; y < spr.h; y++) {
      const Y = by + y; if (Y < 0 || Y >= H) continue;
      for (let x = 0; x < spr.w; x++) {
        const X = bx + x; if (X < 0 || X >= W) continue;
        const k = y * spr.w + x, d = spr.dep[k]; if (d === -Infinity) continue;
        const D = d + dOff, q = Y * W + X;
        if (D > FD[q]) { FD[q] = D; FB[q] = spr.col[k]; }
      }
    }
    return [bx, by];
  }

  present(ctx) { ctx.putImageData(this.img, 0, 0); }
}
