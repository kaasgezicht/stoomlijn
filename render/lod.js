// Smaller sizes of a sprite, made from a larger one (PLAN §87), so that a model has one outline and one set of colours at every zoom.
// Pure JS: used by the baker (4 or 2 pixels a unit down to 1) and by the world view (1/2 and 1/4).

const LINE = 200;                            // how much lighter than the mean (0 to 2040) a line is

/** One pixel for every q x q of a sprite, counted from its origin: there if at least half of them are, as near as the nearest,
 *  in the colour of theirs that lies closest to their mean (so no new colours come in).
 *  lines: a light line that covers half of a pixel fills it, or thin bands would break up into dots. */
export function shrink({ w, h, ox, oy, col, dep }, q, lines = false) {
  const X0 = Math.floor(ox / q), Y0 = Math.floor(oy / q), W = Math.ceil((ox + w) / q) - X0, H = Math.ceil((oy + h) / q) - Y0, out = { w: W, h: H, ox: X0, oy: Y0, col: new Uint32Array(W * H), dep: new Float32Array(W * H).fill(-Infinity) }, own = new Uint32Array(q * q);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let n = 0, d = -Infinity, r = 0, g = 0, b = 0;
    for (let j = Math.max(0, (Y0 + y) * q - oy), e = Math.min(h, (Y0 + y + 1) * q - oy); j < e; j++) for (let i = Math.max(0, (X0 + x) * q - ox), f = Math.min(w, (X0 + x + 1) * q - ox); i < f; i++) {
      const k = j * w + i; if (dep[k] === -Infinity) continue; const c = own[n++] = col[k]; r += c & 255; g += c >> 8 & 255; b += c >> 16 & 255; if (dep[k] > d) d = dep[k];
    }
    if (n * 2 < q * q) continue;
    r /= n; g /= n; b /= n; let best = 0, off = Infinity;
    const mid = 2 * r + 5 * g + b; let hi = 0, br = 0, bg = 0, bb = 0;
    for (let i = 0; i < n; i++) { const c = own[i], R = c & 255, G = c >> 8 & 255, B = c >> 16 & 255; if (2 * R + 5 * G + B > mid + LINE) { hi++; br += R; bg += G; bb += B; } }
    if (lines && hi * 2 >= n && hi < n) { r = br / hi; g = bg / hi; b = bb / hi; }
    for (let i = 0; i < n; i++) { const c = own[i], v = ((c & 255) - r) ** 2 + ((c >> 8 & 255) - g) ** 2 + ((c >> 16 & 255) - b) ** 2; if (v < off) { off = v; best = c; } }
    out.col[y * W + x] = best; out.dep[y * W + x] = d;
  }
  return out;
}

const kept = new WeakMap();
/** A sprite of 1x for a zoom at which one pixel is q of its: made once and kept with it. */
export function smaller(spr, q) {
  let m = kept.get(spr); if (!m) kept.set(spr, m = {});
  return m[q] ||= shrink(spr, q);
}
