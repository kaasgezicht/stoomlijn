// One detailed model large, its wheels turned by `turn`, at a heading (degrees), or a strip of n pictures of one wheel turn:
//   node tools/live.js out.png loco.express [heading] [turn 0..1] [n] [zoom]
import { writeFileSync } from 'node:fs';
import { C } from '../render/voxel.js';
import { PALETTE } from '../models/palette.js';
import { DETAILED } from '../models/detailed.js';
import { makeSprite, headingOf, darkOf, S } from '../render/finemake.js';
import { drawLive } from '../render/live.js';
import { encodePNG } from './png.js';

const [, , out, name, deg = '0', turn = '0', n = '1', zoom = '3', R = '4.4'] = process.argv, N = +n, Z = +zoom, k = headingOf(+deg * Math.PI / 180), t0 = performance.now(), m = makeSprite(name, k), t1 = performance.now();
const { spr } = m, w = spr.w + 24, h = spr.h + 24, cols = Math.min(4, N), W = w * cols, H = h * Math.ceil(N / cols), F = { W, H, FB: new Uint32Array(W * H).fill(C('#8a857c')), FD: new Float32Array(W * H).fill(-Infinity) };
let ms = 0;
for (let i = 0; i < N; i++) {
  const x0 = (i % cols) * w + 12 - spr.ox, y0 = Math.floor(i / cols) * h + 12 - spr.oy;
  for (let y = 0; y < spr.h; y++) for (let x = 0; x < spr.w; x++) { const q = y * spr.w + x, p = (y0 + spr.oy + y) * W + x0 + spr.ox + x; if (spr.dep[q] > -Infinity) { F.FB[p] = spr.col[q]; F.FD[p] = spr.dep[q]; } }
  const t = performance.now(); drawLive(F, DETAILED[name].gear((+turn + i / N) * 2 * Math.PI * +R), m.th, x0, y0, 0, S, PALETTE, darkOf(m.shade)); ms += performance.now() - t;
}
const px = new Uint32Array(W * Z * H * Z); for (let y = 0; y < H * Z; y++) for (let x = 0; x < W * Z; x++) px[y * W * Z + x] = F.FB[Math.floor(y / Z) * W + Math.floor(x / Z)];
writeFileSync(out, encodePNG(W * Z, H * Z, new Uint8Array(px.buffer)));
console.log(`${name}: body ${spr.w}x${spr.h} in ${(t1 - t0).toFixed(0)} ms, gear ${(ms / N).toFixed(1)} ms a picture`);
