// Paints the app's icons (PLAN §65): the front of an engine under steam, drawn by strokes like the interface's icons
// (ui/pixelart.js) on 64 x 64 art pixels and written to icons/ at whole multiples, so every pixel stays square.
//   node tools/icons.js          write icons/
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { paint, INK, RIM } from '../ui/pixelart.js';
import { ART } from '../ui/icons.js';
import { encodePNG } from './png.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..'), N = 64;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// everything but the sky lies inside a circle of 25 around the middle, the part a phone never cuts off
const ENGINE = `
 k R 15 45 34 6;k R 20 49 24 4;
 d R 20 50 4 6;d R 40 50 4 6;i R 20 50 1 6;i R 40 50 1 6;
 G R 14 33 9 11;g R 14 33 9 1;b R 14 42 9 1;k R 22 33 1 11;G R 41 33 9 11;g R 41 33 9 1;b R 41 42 9 1;k R 41 33 1 11;
 k D 32 31 14;d D 32 31 13;k D 32 31 11;i D 32 31 10;d D 32.5 31.5 9.6;k D 33.5 32.5 7.6;d D 32.5 31.5 7.4;
 i L 25 26 28 23 31 22;s L 26 25 28 23;i L 20 30 20 27 22 23 25 20 29 18;s L 22 23 25 20;
 b R 20 26 6 1;B R 20 27 6 1;b R 20 36 6 1;B R 20 37 6 1;y R 20 26 1 1;y R 20 36 1 1;
 B D 33 32 3;b D 32.5 31.5 2.4;y R 31 30 2 1;b L 33 32 37 36;B L 33 33 36 36;y L 33 31 33 26;
 k R 27 9 10 10;d R 28 10 7 9;i R 29 10 2 9;k R 25 16 14 2;i R 26 16 6 1;
 T R 25 7 14 3;t R 26 7 9 2;c R 27 7 3 1;k R 27 6 10 1;
 R R 12 44 40 6;r R 12 44 40 1;r R 12 44 1 6;k R 12 49 40 1;b R 27 46 10 2;B R 27 48 10 1;
 k D 17 47 4.2;i D 17 47 3.4;s D 16.5 46.5 2.4;w R 15 45 2 1;k D 47 47 4.2;i D 47 47 3.4;s D 46.5 46.5 2.4;w R 45 45 2 1;
 k R 29 50 6 1;i R 31 50 2 5;s R 31 50 1 4;
 k R 15 37 6 8;B R 16 38 4 6;y R 16 39 4 4;w R 17 40 2 2;b R 16 36 4 1;
 k R 43 37 6 8;B R 44 38 4 6;y R 44 39 4 4;w R 45 40 2 2;b R 44 36 4 1`.trim();
const SKY = ['#1c2f55', '#223a66', '#2c4878', '#3a5c94', '#476a96', '#5f86b0'];
const STEAM = [[33, 1, 5], [39, 3, 6], [47, 5, 7], [56, 2, 8], [45, -1, 8], [62, 9, 6], [34, 2, 3]];

/** The picture: rows of colours. `edge`: a brass rim, for places that show the whole square. */
function picture(edge) {
  const g = paint(ENGINE.replace(/\n/g, ''), N), out = [];
  const puff = (x, y, by = 0) => STEAM.some(([cx, cy, r]) => Math.hypot(x + 0.5 - cx - by, y + 0.5 - cy - by) <= r - by);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const f = y / 50 * SKY.length, k = Math.min(SKY.length - 1, Math.floor(f) + (f % 1 > 0.75 && (x + y) % 2 ? 1 : 0));          // bands, a checkered row between them
    let c = SKY[k];
    if (puff(x, y)) c = puff(x + 2, y + 2, 1) ? '#fbf4dc' : puff(x + 1, y + 1) ? '#d9dde0' : '#a9bccb';
    if (y >= 54) c = y === 54 ? '#8a8578' : (x * 7 + y * 13 + (x * y) % 5) % 6 < 2 ? '#565450' : (x + y * 3) % 7 < 2 ? '#8a8578' : '#6e6a62';           // ballast
    if (y >= 57 && y <= 60 && (x + 3) % 64 > 6 && x > 5 && x < 58) c = y === 57 ? '#a0744f' : y === 60 ? '#3a2012' : '#654329';                      // a sleeper
    for (const rail of [20, 40]) if (x >= rail && x < rail + 4 && y >= 55) c = y === 55 ? '#fbf4dc' : x === rail ? '#a3a8b5' : x === rail + 3 ? '#30323a' : '#6b6f7c';
    if (g[y][x] !== '.') c = INK[g[y][x]];
    else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => (g[y + b]?.[x + a] ?? '.') !== '.')) c = RIM;
    if (edge) { const d = Math.min(x, y, N - 1 - x, N - 1 - y); if (d < 3) c = [RIM, x === 1 || y === 1 ? '#fbeaa2' : '#80601f', '#ddb954'][d]; }
    out.push(rgb(c));
  }
  return out;
}
/** The small one for a browser tab: the interface's own 16 x 16 engine, clear around it. */
const small = () => ART.trains.flat().map(c => (c === '.' ? null : rgb(c === '#' ? RIM : INK[c])));

function png(art, n, size) {
  const k = size / n, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = art[Math.floor(y / k) * n + Math.floor(x / k)]; if (c) data.set([...c, 255], (y * size + x) * 4); }
  return encodePNG(size, size, data);
}

/** Every icon as { file: bytes }. */
export function icons() {
  const whole = picture(true), bleed = picture(false);
  return { 'icon-192.png': png(whole, N, 192), 'icon-512.png': png(whole, N, 512), 'maskable-192.png': png(bleed, N, 192), 'maskable-512.png': png(bleed, N, 512), 'tab-32.png': png(small(), 16, 32) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(join(ROOT, 'icons'), { recursive: true });
  for (const [f, b] of Object.entries(icons())) writeFileSync(join(ROOT, 'icons', f), b);
}
