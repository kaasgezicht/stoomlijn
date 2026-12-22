// The style study's sheets (PLAN §68): one model in the plain way and in the styles of render/detail.js, at 1, 2, 4 and 8
// pixels a world unit, all shown equally large. node tools/study.js out.png model [S,...] [style,...] [zoom] [turn]
import { writeFileSync } from 'node:fs';
import { build, render, FINE, VOXEL, C } from '../render/voxel.js';
import { solid, draw, STYLES } from '../render/detail.js';
import { PALETTE } from '../models/palette.js';
import { STUDY } from '../models/study/index.js';
import { encodePNG } from './png.js';

const [, , out, name, ss = '1,2,4,8', styles = 'rich', zoom = '8', turn = '0'] = process.argv, Z = +zoom, cells = [];
for (const style of styles.split(',')) for (const S of ss.split(',').map(Number)) {
  const t0 = performance.now(), pr = STUDY[name](S); let spr, t1;
  if (style === 'plain') { const m = build(pr, PALETTE, VOXEL / S); t1 = performance.now(); spr = render(m, +turn * Math.PI / 2, PALETTE, S > 1 ? { ...FINE, S } : {}); } else { const m = solid(pr, PALETTE, S); t1 = performance.now(); spr = draw(m, +turn * Math.PI / 2, PALETTE, STYLES[style]); }
  console.log(`${name} ${style} S${S}: ${spr.w}x${spr.h}, filled in ${(t1 - t0).toFixed(0)} ms, drawn in ${(performance.now() - t1).toFixed(0)} ms`);
  cells.push({ spr, f: Z / S, style });
}
const cw = Math.max(...cells.map(c => c.spr.w * c.f)) + 20, ch = Math.max(...cells.map(c => c.spr.h * c.f)) + 20, cols = ss.split(',').length, W = Math.ceil(cw * cols), H = Math.ceil(ch * (cells.length / cols)), px = new Uint32Array(W * H).fill(C('#6aa846'));
cells.forEach(({ spr, f }, i) => {
  const x0 = Math.floor((i % cols) * cw + (cw - spr.w * f) / 2), y0 = Math.floor(Math.floor(i / cols) * ch + 10);
  for (let y = 0; y < spr.h * f; y++) for (let x = 0; x < spr.w * f; x++) { const c = spr.col[Math.floor(y / f) * spr.w + Math.floor(x / f)]; if (c) px[(y0 + y) * W + x0 + x] = c; }
});
writeFileSync(out, encodePNG(W, H, new Uint8Array(px.buffer)));
