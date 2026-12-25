// A chunk whose image is not there yet is shown by the one of another size (PLAN §108): a coarser one enlarged, or a finer one with pixels left out.

/** Which of a chunk's images can stand in for the one of `level`: [entry, its level], or null. have: (level) => entry. */
export function standIn(have, level) {
  for (const L of [level + 1, level + 2, level - 1, level - 2]) if (L >= 0 && L <= 2) { const e = have(L); if (e) return [e, L]; }
  return null;
}

/** Lay image `im` of level `from` into a frame of level `to`, whose corner is at ox, oy in its own pixels, wherever it lies nearest. lut: the colours of water. */
export function layOther(frame, im, from, to, ox, oy, lut) {
  const { W, H, FB, FD, code } = frame, up = from > to, k = 1 << Math.abs(from - to), x0 = up ? im.x * k : Math.ceil(im.x / k), y0 = up ? im.y * k : Math.ceil(im.y / k), x1 = up ? (im.x + im.w) * k : Math.ceil((im.x + im.w) / k), y1 = up ? (im.y + im.h) * k : Math.ceil((im.y + im.h) / k), wat = im.water && lut ? im.wat : null;
  for (let y = Math.max(0, y0 - oy), n = Math.min(H, y1 - oy); y < n; y++) {
    const v = up ? Math.floor((y + oy) / k) - im.y : (y + oy) * k - im.y, row = v * im.w, a = im.rows[2 * v], b = im.rows[2 * v + 1];
    for (let x = Math.max(0, x0 - ox), e = Math.min(W, x1 - ox), q = y * W + x; x < e; x++, q++) {
      const u = up ? Math.floor((x + ox) / k) - im.x : (x + ox) * k - im.x; if (u < a || u >= b) continue; const d = im.dep[row + u];
      if (d > FD[q]) { FD[q] = d; const c = wat ? wat[row + u] : 0; FB[q] = c > 63 ? lut[c] : im.col[row + u]; if (code) code[q] = c > 63 ? c : 0; }
    }
  }
}
