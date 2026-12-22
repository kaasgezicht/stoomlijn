// Bakes every model in models/index.js into the sprite atlas:
//   atlas/main.png        colours (alpha 0 = empty)
//   atlas/main-depth.png  depth per pixel, 16 bit in R,G: d = dmin + (R*256+G)/DEPTH_Q
//   atlas/fine.*          the bodies of models/detailed.js, 2 pixels a world unit, at 64 headings; what moves is drawn live (PLAN §70)
//   atlas/main.json       frames per model: [x, y, w, h, ox, oy, dmin], index angle * phases + phase
// node tools/bake-atlas.js [--check]   (--check: exit 1 if the atlas is out of date)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { build, render } from '../render/voxel.js';
import { makeSprite } from '../render/finemake.js';
import { DETAILED } from '../models/detailed.js';
import { PALETTE } from '../models/palette.js';
import { MODELS, angleOf } from '../models/index.js';
import { encodePNG } from './png.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
export const DEPTH_Q = 64;
const PAD = 1, FINE_ANGLES = 64;
/** A byte each -> bits as base64 (unpack in render/atlas.js). */
const pack = on => { const b = Buffer.alloc(Math.ceil(on.length / 8)); on.forEach((v, i) => { if (v) b[i >> 3] |= 1 << (i & 7); }); return b.toString('base64'); };

/** fine: only the double-density sprites. */
export function bake(fine = false) {
  const t0 = Date.now(), sprites = [], ATLAS_W = 1024;
  if (fine) for (const name of Object.keys(DETAILED)) for (let k = 0; k < FINE_ANGLES; k++) { const { spr, shade } = makeSprite(name, k, 2, FINE_ANGLES); sprites.push({ name, k, s: spr, shade }); }
  else for (const [name, def] of Object.entries(MODELS)) {
    const n = def.phases || 1;                                   // animated models: one build per phase
    for (let f = 0; f < n; f++) {
      const m = build(def.recipe(f / n), PALETTE);
      for (let k = 0; k < def.angles; k++) sprites.push({ name, k: k * n + f, s: render(m, angleOf(k, def.angles), PALETTE) });
    }
  }
  // shelf packing, tallest first
  const order = [...sprites].sort((a, b) => b.s.h - a.s.h || b.s.w - a.s.w);
  let x = 0, y = 0, shelf = 0;
  for (const sp of order) {
    if (x + sp.s.w + PAD > ATLAS_W) { x = 0; y += shelf + PAD; shelf = 0; }
    sp.x = x; sp.y = y; x += sp.s.w + PAD; shelf = Math.max(shelf, sp.s.h);
  }
  const H = y + shelf;
  const col = new Uint32Array(ATLAS_W * H), dep = new Uint8Array(ATLAS_W * H * 4);
  const meta = { version: 1, depthQ: DEPTH_Q, w: ATLAS_W, h: H, fine: Object.keys(DETAILED), models: {} };
  for (const sp of sprites) {
    const { w, h, ox, oy } = sp.s;
    let dmin = Infinity;
    for (const d of sp.s.dep) if (d !== -Infinity && d < dmin) dmin = d;
    dmin = Math.floor(dmin);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, d = sp.s.dep[k], a = (sp.y + j) * ATLAS_W + sp.x + i;
      if (d === -Infinity) continue;
      col[a] = sp.s.col[k];
      const q = Math.min(65535, Math.round((d - dmin) * DEPTH_Q));
      dep[a * 4] = q >> 8; dep[a * 4 + 1] = q & 255;
    }
    const md = meta.models[sp.name] ||= fine ? { angles: FINE_ANGLES, phases: 1, frames: [], shade: { x0: sp.shade.x0, nx: sp.shade.nx, nz: sp.shade.nz }, on: [] } : { angles: MODELS[sp.name].angles, phases: MODELS[sp.name].phases || 1, frames: [] };
    if (fine) md.on[sp.k] = pack(sp.shade.on);
    md.frames[sp.k] = [sp.x, sp.y, w, h, ox, oy, dmin];
  }
  for (let a = 3; a < dep.length; a += 4) dep[a] = 255;  // opaque, so browsers keep exact values
  return {
    png: encodePNG(ATLAS_W, H, new Uint8Array(col.buffer)), depth: encodePNG(ATLAS_W, H, dep),
    json: JSON.stringify(meta) + '\n', ms: Date.now() - t0, frames: sprites.length, w: ATLAS_W, h: H,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sets = { main: bake(), fine: bake(true) }, dir = join(ROOT, 'atlas');
  const files = Object.fromEntries(Object.entries(sets).flatMap(([k, b]) => [[`${k}.png`, b.png], [`${k}-depth.png`, b.depth], [`${k}.json`, b.json]]));
  if (process.argv.includes('--check')) {
    const same = Object.entries(files).every(([f, data]) => existsSync(join(dir, f)) &&
      createHash('sha1').update(readFileSync(join(dir, f))).digest('hex') === createHash('sha1').update(data).digest('hex'));
    if (!same) { console.error('atlas is out of date: run node tools/bake-atlas.js'); process.exit(1); }
  } else {
    mkdirSync(dir, { recursive: true });
    for (const [f, data] of Object.entries(files)) writeFileSync(join(dir, f), data);
    for (const [k, b] of Object.entries(sets)) console.log(`${k}: ${b.frames} frames, ${b.w}x${b.h}, ${(b.png.length / 1024).toFixed(0)} KB + ${(b.depth.length / 1024).toFixed(0)} KB depth, baked in ${b.ms} ms`);
  }
}
