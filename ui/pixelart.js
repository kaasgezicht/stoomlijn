// Pixel art for the interface (PLAN §49): small pictures painted by a list of strokes on a grid, given the dark rim
// the world's sprites have, and written as SVG, so they are sharp at any screen density. No canvas, no DOM.
// A stroke is "colour op numbers": R x y w h (rectangle) · L x y x y ... (line) · W x y ... (line two pixels thick) ·
// F x y ... (filled polygon) · D x y r (disc) · C x y r (ring two thick). The colour '.' wipes out.

/** Colours from the world's palette (models/palette.js), by letter: capitals are the darker ones. */
export const INK = {
  w: '#fbf4dc', c: '#d2c299', C: '#7f6f50', s: '#a3a8b5', i: '#6b6f7c', d: '#30323a', k: '#17171c', b: '#ddb954', B: '#80601f', y: '#ffd770',
  r: '#dd6450', R: '#962424', g: '#7dbd5a', G: '#2a6430', u: '#a9cbe8', U: '#476a96', o: '#a0744f', O: '#654329', t: '#cc7258', T: '#97402f', h: '#aaa69c', H: '#565450',
};
export const RIM = '#100c10';

export const blank = (w, h = w) => Array.from({ length: h }, () => Array(w).fill('.'));

/** Paint strokes on an n x n grid of colour letters. */
export function paint(text, n = 16) {
  const g = blank(n), dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < n && y < n) g[y][x] = c; };
  for (const stroke of text.split(';')) {
    const [c, op, ...rest] = stroke.trim().split(/\s+/), a = rest.map(Number);
    if (a.some(v => !Number.isFinite(v)) || (c !== '.' && !INK[c])) throw new Error(`bad stroke: ${stroke}`);
    if (op === 'R') for (let y = 0; y < a[3]; y++) for (let x = 0; x < a[2]; x++) dot(a[0] + x, a[1] + y, c);
    else if (op === 'L' || op === 'W') for (let i = 0; i + 3 < a.length; i += 2) {
      const [x0, y0, x1, y1] = a.slice(i, i + 4), m = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let k = 0; k <= m; k++) { const x = Math.round(x0 + (x1 - x0) * k / m), y = Math.round(y0 + (y1 - y0) * k / m); dot(x, y, c); if (op === 'W') { dot(x + 1, y, c); dot(x, y + 1, c); dot(x + 1, y + 1, c); } }
    } else if (op === 'D' || op === 'C') {
      const [cx, cy, r] = a; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d <= r && (op === 'D' || d > r - 2)) dot(x, y, c); }
    } else if (op === 'F') {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        let inside = false; const X = x + 0.5, Y = y + 0.5;
        for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) if ((a[i + 1] > Y) !== (a[j + 1] > Y) && X < (a[j] - a[i]) * (Y - a[i + 1]) / (a[j + 1] - a[i + 1]) + a[i]) inside = !inside;
        if (inside) dot(x, y, c);
      }
    } else throw new Error(`unknown stroke: ${stroke}`);
  }
  return g;
}
export const mirror = g => g.map(r => [...r].reverse());
/** The dark rim around what is painted ('#'), where there is room. */
export function rim(g) {
  const at = (x, y) => (g[y]?.[x] ?? '.') !== '.';
  return g.map((r, y) => r.map((c, x) => (c !== '.' ? c : at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? '#' : '.')));
}
/** A grid as SVG: one path a colour, runs of pixels as bars. scale: px a pixel in its own size. */
export function toSvg(g, { colours = { ...INK, '#': RIM }, scale = 2, attrs = '' } = {}) {
  const paths = new Map(), w = g[0].length;
  g.forEach((r, y) => { for (let x = 0; x < w;) { const c = r[x]; let n = 1; while (x + n < w && r[x + n] === c) n++; if (c !== '.') paths.set(c, `${paths.get(c) || ''}M${x} ${y}h${n}v1h-${n}z`); x += n; } });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${g.length}" width="${w * scale}" height="${g.length * scale}" shape-rendering="crispEdges"${attrs}>${[...paths].map(([c, d]) => `<path fill="${colours[c] || c}" d="${d}"/>`).join('')}</svg>`;
}
/** Draw a grid on a canvas of its size. */
export function pixels(ctx, g, colours = { ...INK, '#': RIM }) {
  ctx.clearRect(0, 0, g[0].length, g.length);
  g.forEach((r, y) => r.forEach((c, x) => { if (c !== '.') { ctx.fillStyle = colours[c] || c; ctx.fillRect(x, y, 1, 1); } }));
}
export const toUrl = (g, opts) => `url("data:image/svg+xml,${encodeURIComponent(toSvg(g, opts))}")`;
