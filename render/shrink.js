// Chunk images cut to what they hold, and made smaller for the zooms further out: of every block of pixels the nearest stays.
// Pure JS (chunk workers, Node tests).

/** Where each row's pixels are: rows[2y] = first x, rows[2y + 1] = last x + 1 (0, 0 if none). */
function spans(w, h, dep) {
  const rows = new Int16Array(2 * h);
  for (let y = 0; y < h; y++) {
    const r = y * w;
    let a = 0, b = w;
    while (a < w && dep[r + a] === -Infinity) a++;
    while (b > a && dep[r + b - 1] === -Infinity) b--;
    if (a < b) { rows[2 * y] = a; rows[2 * y + 1] = b; }
  }
  return rows;
}

/** Cut away empty rows and columns (most of a chunk's box is empty), keeping 4 px alignment,
 *  and note each row's span so the compositor can skip the empty corners of the diamond. */
export function crop(im) {
  const out = cropBox(im);
  out.rows = spans(out.w, out.h, out.dep);
  return out;
}

/** The part of an image that has anything, in steps of 4 px: [x0, y0, x1, y1], null when it is empty. */
function filled({ w, h, dep }) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) {
    const r = y * w; let a = 0, b = w - 1; while (a < w && dep[r + a] === -Infinity) a++; if (a === w) continue; while (dep[r + b] === -Infinity) b--;
    if (a < x0) x0 = a; if (b > x1) x1 = b; if (y < y0) y0 = y; y1 = y;
  }
  return x1 < 0 ? null : [x0 & ~3, y0 & ~3, Math.min(w, (x1 + 4) & ~3), Math.min(h, (y1 + 4) & ~3)];
}

/** An image that is only made smaller (downsample) is not copied: where its part with anything lies in it (`from`: its width, and where that part begins), and the pixels each size keeps (`near`). */
export function box(im, near) {
  const at = filled(im); if (!at) return crop(im); const [x0, y0, x1, y1] = at;
  return { ...im, x: im.x + x0, y: im.y + y0, w: x1 - x0, h: y1 - y0, from: { w: im.w, x: x0, y: y0 }, near };
}

function cropBox(im) {
  const { w, h, dep } = im, at = filled(im);
  if (!at) return { ...im, w: 4, h: 4, col: new Uint32Array(16), dep: new Float32Array(16).fill(-Infinity), wat: new Uint8Array(16) };
  const [x0, y0, x1, y1] = at;
  if (x0 === 0 && y0 === 0 && x1 === w && y1 === h) return im;
  const cw = x1 - x0, ch = y1 - y0, col = new Uint32Array(cw * ch), dp = new Float32Array(cw * ch), wat = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    const a = (y0 + y) * w + x0, b = y * cw;
    col.set(im.col.subarray(a, a + cw), b); dp.set(dep.subarray(a, a + cw), b); wat.set(im.wat.subarray(a, a + cw), b);
  }
  return { x: im.x + x0, y: im.y + y0, w: cw, h: ch, col, dep: dp, wat, water: im.water };
}

/** The nearest pixel of the f x f block at (x, y), or -1 if it is empty. */
function nearest(dep, w, x, y, f) {
  let bd = -Infinity, bk = -1;
  for (let j = 0; j < f; j++) for (let i = 0, k = (y + j) * w + x; i < f; i++, k++) if (dep[k] > bd) { bd = dep[k]; bk = k; }
  return bk;
}

/** The same for all blocks of an image, a list for each level: a larger block takes the nearest of the four in it (as near: the first in the image). */
export function nearestOf(dep, w, h, levels) {
  const out = {}; let last = null;
  for (let level = 1; level <= Math.max(...levels); level++) {
    const f = 1 << level, W = w / f, H = h / f, kept = new Int32Array(W * H).fill(-1), step = last ? 1 : 0, V = W * 2;
    for (let y = 0, q = 0; y < H; y++) for (let x = 0; x < W; x++, q++) {
      const p = (2 * y) * V + 2 * x; let bd = -Infinity, bk = -1;
      for (let i = 0; i < 4; i++) { const at = p + (i & 1) + (i > 1 ? V : 0), k = step ? last[at] : at; if (k >= 0) { const d = dep[k]; if (d > bd || (d === bd && k < bk)) { bd = d; bk = k; } } }
      kept[q] = bk;
    }
    out[level] = last = kept;
  }
  return out;
}

/** Half (level 1) or quarter (level 2) size copy: of each f x f block keep the nearest pixel. */
export function downsample(img, level) {
  const f = 1 << level, w = img.w / f, h = img.h / f, { from } = img, known = from && img.near[level], X = from ? from.x : 0, Y = from ? from.y : 0, W = from ? from.w : img.w;
  const col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity), wat = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const bk = known ? known[(Y / f + y) * (W / f) + X / f + x] : nearest(img.dep, W, X + x * f, Y + y * f, f);
    if (bk >= 0) { col[y * w + x] = img.col[bk]; wat[y * w + x] = img.wat ? img.wat[bk] : 0; dep[y * w + x] = img.dep[bk]; }
  }
  return { x: img.x / f, y: img.y / f, w, h, col, dep, wat, water: !!img.water, rows: spans(w, h, dep) };
}
