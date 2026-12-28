// Marks over the world in square pixels (PLAN §53): lines that go in steps, stepped discs, rings and arrows with a dark
// rim, and pixel letters. Everything lies on a grid of 2 px, like the interface. For the frame's 2D context, no DOM.
export const RIM = '#100c10', GOLD = '#ffd770', RED = '#ff4a3a';
const P = 2, snap = v => Math.round(v / P) * P, low = v => Math.floor(v / P) * P, OUT = 60, FAR = 6000;

function segment(ctx, [x0, y0], [x1, y1], w, dash, more = 0) {
  const flat = Math.abs(x1 - x0) >= Math.abs(y1 - y0), [a0, b0, a1, b1] = flat ? [x0, y0, x1, y1] : [y0, x0, y1, x1];
  const from = Math.max(-OUT, low(Math.min(a0, a1))), to = Math.min(FAR, Math.max(from + P, snap(Math.max(a0, a1)))), k = a1 === a0 ? 0 : (b1 - b0) / (a1 - a0), round = dash ? dash[0] + dash[1] : 0;
  let start = from, last = null;
  const put = end => { if (last !== null && end > start) { const s = start - more, n = end - start + 2 * more; if (flat) ctx.fillRect(s, last, n, w); else ctx.fillRect(last, s, w, n); } };
  for (let a = from; a < to; a += P) {
    const b = !dash || Math.abs(a - a0) % round < dash[0] ? snap(b0 + (a + P / 2 - a0) * k - w / 2) : null;
    if (b !== last) { put(a); start = a; last = b; }
  }
  put(to);
}
/** A line through screen points, w thick. dash: [on, off]. */
export function pxLine(ctx, pts, colour, w = 2, { closed = false, dash = null, more = 0 } = {}) {
  ctx.fillStyle = colour; w = Math.max(P, snap(w));
  let at = pts[0]; const end = closed ? pts.length : pts.length - 1;
  for (let i = 1; i <= end; i++) { const q = pts[i % pts.length]; if (i < end && Math.abs(q[0] - at[0]) + Math.abs(q[1] - at[1]) < P) continue; segment(ctx, at, q, w, dash, more); at = q; }
}
/** What goes under a line w thick as its rim: a pixel more on every side, so that it closes on a slope too. */
export const pxEdge = (ctx, pts, w = 2, colour = RIM) => pxLine(ctx, pts, colour, Math.max(P, snap(w)) + 2 * P, { more: P });
/** A line with a dark rim. */
export function pxRimmed(ctx, pts, colour, w = 2, opts) { pxEdge(ctx, opts?.closed ? [...pts, pts[0]] : pts, w); pxLine(ctx, pts, colour, w, opts); }

/** Half the width of an ellipse at height y (from its middle). */
const half = (rx, ry, y) => (Math.abs(y) >= ry ? 0 : snap(rx * Math.sqrt(1 - (y / ry) ** 2)));
/** A stepped disc with a rim. */
export function pxDisc(ctx, x, y, r, fill, rim = RIM) {
  x = snap(x); y = snap(y); r = Math.max(2 * P, snap(r));
  for (const [R, c] of [[r, rim], [r - P, fill]]) { ctx.fillStyle = c; for (let d = -R; d < R; d += P) { const h = half(R, R, d + P / 2); if (h) ctx.fillRect(x - h, y + d, 2 * h, P); } }
}
/** A stepped ring lying on the land: rx, ry its half axes, w its thickness from side to side. */
export function pxRing(ctx, x, y, rx, ry, w, colour) {
  x = snap(x); y = snap(y); ctx.fillStyle = colour; const top = low(ry), ix = rx - w, iy = ry - Math.max(P, w / 2);
  for (let d = -top; d < top; d += P) { const o = half(rx, ry, d + P / 2), i = Math.min(o - P, half(ix, iy, d + P / 2)); if (o <= 0) continue; if (i <= 0) ctx.fillRect(x - o, y + d, 2 * o, P); else { ctx.fillRect(x - o, y + d, o - i, P); ctx.fillRect(x + i, y + d, o - i, P); } }
}
/** A filled polygon in steps; with a rim unless that is null. */
export function pxPoly(ctx, pts, fill, rim = RIM) {
  const ys = pts.map(p => p[1]), rows = [];
  for (let y = low(Math.min(...ys)); y < Math.max(...ys); y += P) {
    const m = y + P / 2, xs = []; pts.forEach(([x0, y0], i) => { const [x1, y1] = pts[(i + 1) % pts.length]; if ((y0 > m) !== (y1 > m)) xs.push(x0 + (m - y0) * (x1 - x0) / (y1 - y0)); });
    xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const a = snap(xs[i]), b = Math.max(a + P, snap(xs[i + 1])); rows.push([a, y, b - a]); }
  }
  if (rim) { ctx.fillStyle = rim; for (const [x, y, w] of rows) { ctx.fillRect(x - P, y, w + 2 * P, P); ctx.fillRect(x, y - P, w, 3 * P); } }
  ctx.fillStyle = fill; for (const [x, y, w] of rows) ctx.fillRect(x, y, w, P);
}
/** An arrow head at (x, y) pointing along (ux, uy), r long. */
export function pxArrow(ctx, x, y, ux, uy, r, fill, rim = RIM) { pxPoly(ctx, [[x + ux * r, y + uy * r], [x - ux * r * 0.6 - uy * r * 0.9, y - uy * r * 0.6 + ux * r * 0.9], [x - ux * r * 0.6 + uy * r * 0.9, y - uy * r * 0.6 - ux * r * 0.9]], fill, rim); }
const BOTH = ['####.......', '###........', '#.###......', '....###....', '......###.#', '........###', '.......####'], FLAT = ['...#...#...', '..##...##..', '.#########.', '###########', '.#########.', '..##...##..', '...#...#...'];
/** The sign on a handle that can be dragged both ways along the track, which slopes down to the right (up: true: up to it) or runs straight ('-', '|'). */
export function pxBothWays(ctx, x, y, up, cell, colour) {
  const X = snap(x - 5.5 * cell), Y = snap(y - 3.5 * cell); ctx.fillStyle = colour;
  if (up === '|') return FLAT.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') ctx.fillRect(snap(x - 3.5 * cell) + j * cell, snap(y - 5.5 * cell) + i * cell, cell, cell); }));
  (up === '-' ? FLAT : BOTH).forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') ctx.fillRect(X + (up === true ? 10 - i : i) * cell, Y + j * cell, cell, cell); }));
}
/** Pixel letters around (x, y). */
export function pxText(ctx, text, x, y, colour, size = 18.7) {
  ctx.font = `${size}px 'Jersey 10', system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = colour; ctx.fillText(text, Math.round(x), Math.round(y));
}
/** A small enamel plate with text on it, its point at (x, y): the stops of a route. */
export function pxPlate(ctx, text, x, y, fill = GOLD, ink = '#26140c', aside = 0) {      // aside: the plate that far beside its point, to stay on the screen
  ctx.font = "18.7px 'Jersey 10', system-ui, sans-serif"; const h = snap(Math.max(10, ctx.measureText(text).width / 2 + 6)), P = snap(x), X = snap(x + aside), Y = snap(y) - 34;
  pxPoly(ctx, [[P - 6, Y + 20], [P + 6, Y + 20], [P, Y + 32]], fill); ctx.fillStyle = RIM; ctx.fillRect(X - h, Y - 2, 2 * h, 24); ctx.fillRect(X - h - 2, Y, 2 * h + 4, 20);
  ctx.fillStyle = fill; ctx.fillRect(X - h, Y, 2 * h, 20); ctx.fillRect(P - 4, Y + 18, 8, 4); ctx.fillStyle = '#fbeaa2'; ctx.fillRect(X - h, Y, 2 * h, 2); pxText(ctx, text, X, Y + 11, ink);
}
