// Helpers for the chunk drawing tests (not a test file itself).
import { CHUNK } from '../../sim/map.js';
import { renderChunk } from '../../render/terrain.js';

/** Composite images into one big buffer with depth test. */
export function compose(imgs) {
  const x0 = Math.min(...imgs.map(i => i.x)), y0 = Math.min(...imgs.map(i => i.y));
  const x1 = Math.max(...imgs.map(i => i.x + i.w)), y1 = Math.max(...imgs.map(i => i.y + i.h));
  const W = x1 - x0, H = y1 - y0, col = new Uint32Array(W * H), dep = new Float32Array(W * H).fill(-Infinity), wat = new Uint8Array(W * H);
  for (const im of imgs) for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const k = y * im.w + x, q = (im.y + y - y0) * W + im.x + x - x0;
    if (im.dep[k] > dep[q]) { dep[q] = im.dep[k]; col[q] = im.col[k]; wat[q] = im.wat[k]; }
  }
  return { x: x0, y: y0, w: W, h: H, col, dep, wat };
}

/** Seams: chunks drawn separately equal one big area drawn at once, colours and water codes. */
export function seamCheck(m, cx0, cy0) {
  const parts = compose([0, 1].flatMap(j => [0, 1].map(i => renderChunk(m.chunkData(cx0 + i, cy0 + j)))));
  const whole = renderChunk(m.areaData(cx0 * CHUNK, cy0 * CHUNK, CHUNK * 2));
  let diff = 0, cmp = 0, water = 0;
  for (let y = 0; y < whole.h; y++) for (let x = 0; x < whole.w; x++) {
    const k = y * whole.w + x, X = whole.x + x - parts.x, Y = whole.y + y - parts.y;
    if (X < 0 || Y < 0 || X >= parts.w || Y >= parts.h) { if (whole.dep[k] !== -Infinity) diff++; continue; }
    const q = Y * parts.w + X;
    if (whole.dep[k] === -Infinity && parts.dep[q] === -Infinity) continue;
    cmp++; if (whole.col[k] !== parts.col[q] || whole.wat[k] !== parts.wat[q]) diff++;
    if (whole.wat[k]) water++;
  }
  return { diff, cmp, water };
}
