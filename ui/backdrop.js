// What stands behind the start screen (PLAN §52): a still landscape in flat bands of the world's colours, painted once
// on a small canvas and shown at 2 px an art pixel. It repeats sideways without a seam and stands on the lower edge.
const W = 720, H = 400, HORIZON = 250;
const wave = (x, parts) => parts.reduce((s, [n, a, p]) => s + a * Math.sin((x / W * n + p) * Math.PI * 2), 0);
// far to near: colour, light edge, middle height, waves [times a width, size, start]
const RIDGES = [['#8fb0c8', '#a9c4d6', 208, [[2, 16, 0.1], [5, 9, 0.6], [11, 4, 0.2]]], ['#6f9a86', '#86ae96', 236, [[3, 12, 0.4], [7, 5, 0.1]]],
  ['#4f8a4a', '#66a34a', 266, [[2, 13, 0.7], [5, 5, 0.3]]], ['#3b7038', '#4f8a3e', 302, [[1, 14, 0.2], [4, 6, 0.5]]]];
const SKY = ['#6f9cc8', '#86aed4', '#9dc0de', '#b6d2e6', '#d2e2ea', '#ece6cc'];

/** The picture as a CSS background: `url(...)`. */
export function backdrop() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const box = (x, y, w, h, f) => { g.fillStyle = f; for (const d of [-W, 0, W]) g.fillRect(Math.round(x) + d, Math.round(y), w, h); };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  SKY.forEach((f, i) => { const h = HORIZON / SKY.length, y = Math.round(i * h); g.fillStyle = f; g.fillRect(0, y, W, H);
    if (i) for (let r = 1; r < 5; r++) for (let x = (r % 2) * 2; x < W; x += r < 3 ? 2 : 4) g.fillRect(x, y - r, 1, 1); });       // a dithered edge between two bands
  for (let k = 0; k < 7; k++) { const x = rnd() * W, y = 30 + rnd() * 110, w = 40 + rnd() * 50; for (const [a, b, d, f] of [[0, 6, 1, '#dfeaf0'], [0.1, 0, 0.8, '#ffffff'], [0.3, -6, 0.4, '#ffffff']]) box(x + a * w, y + b, Math.round(d * w), 6, f); }
  const tree = (x, y, s, dark, light) => { for (let i = 0; i < s; i++) { const w = 1 + 2 * Math.floor(i * 0.42 + (i % 3) * 0.5); box(x - (w - 1) / 2, y - s + i, w, 1, dark); if (w > 2) box(x - (w - 1) / 2, y - s + i, Math.ceil(w / 3), 1, light); } box(x, y, 1, 2, '#3a2416'); };
  RIDGES.forEach(([f, light, base, parts], n) => {
    const top = x => Math.round(base + wave(x, parts));
    for (let x = 0; x < W; x++) { box(x, top(x), 1, H, f); box(x, top(x), 1, 2, light); }
    for (let k = 0; k < [0, 40, 70, 60][n]; k++) { const x = Math.round(rnd() * W), y = top(x) + 2 + rnd() * rnd() * 22; tree(x, y, 5 + n * 4 + Math.round(rnd() * n * 2), ['', '#4f7f6c', '#2a6430', '#1f4a28'][n], ['', '#6f9a86', '#3b7a3a', '#2f6b38'][n]); }
  });
  for (let x = 0; x < W; x += 3) box(x + rnd() * 3, 330 + rnd() * 70, 2, 1, rnd() < 0.5 ? '#4f8a3e' : '#2f5f30');
  return `url(${c.toDataURL()})`;
}
