import { FineSprites4 } from './finesprites.js';

// Loads the baked sprite atlas (tools/bake-atlas.js) into sprites the compositor uses:
// { w, h, ox, oy, col: Uint32Array, dep: Float32Array (-Infinity = empty) }.
async function pixels(url) {
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0);
  return g.getImageData(0, 0, bmp.width, bmp.height).data;
}

const load = (base, v) => Promise.all([fetch(`${base}.json${v}`).then(r => r.json()), pixels(`${base}.png${v}`), pixels(`${base}-depth.png${v}`)]);
/** Which baked frame shows a heading (radians) and a phase (0..1). */
const frameAt = (count, p, th, phase) => { const n = count / p, k = ((Math.round(th / (2 * Math.PI) * n) % n) + n) % n; return k * p + (p > 1 ? ((Math.floor(phase * p) % p) + p) % p : 0); };

/** Bits packed as base64 by the bake -> a byte each. */
export const unpack = (text, n) => { const b = atob(text), on = new Uint8Array(n); for (let i = 0; i < n; i++) on[i] = b.charCodeAt(i >> 3) >> (i & 7) & 1; return on; };

/** The double-density sprites (atlas/fine.*, 2 pixels a world unit): fetched when one is first asked for, each unpacked when first shown.
 *  They are bodies without what moves (models/detailed.js): th is their exact heading, shade how they darken their gear (darkOf). */
class FineSprites {
  constructor(base, v, names) { this.base = base; this.v = v; this.names = new Set(names); this.made = new Map(); this.data = null; this.asked = false; }
  async fetch() {
    try {
      const [meta, col, dep8] = await load(this.base, this.v), dep = new Uint16Array(dep8.length / 4); for (let k = 0; k < dep.length; k++) dep[k] = dep8[k * 4] * 256 + dep8[k * 4 + 1];
      this.data = { meta, col: new Uint32Array(col.buffer, col.byteOffset, col.length / 4), dep };
    } catch { setTimeout(() => { this.asked = false; }, 20000); }      // no network just now: the plain sprites do
  }
  sprite(name, th) {
    if (!this.names.has(name)) return null;
    if (!this.asked) { this.asked = true; this.fetch(); }
    if (!this.data) return null;
    const { meta, col, dep } = this.data, md = meta.models[name], n = md.frames.length, i = frameAt(n, 1, th, 0), key = `${name} ${i}`;
    if (this.made.has(key)) return this.made.get(key);
    const [x, y, w, h, ox, oy, dmin] = md.frames[i], s = { w, h, ox, oy, th: i * 2 * Math.PI / n, shade: { ...md.shade, on: unpack(md.on[i], md.shade.nx * md.shade.nz * 2) }, col: new Uint32Array(w * h), dep: new Float32Array(w * h).fill(-Infinity) };
    for (let j = 0; j < h; j++) for (let q = 0; q < w; q++) { const a = (y + j) * meta.w + x + q; if (col[a] >>> 24) { s.col[j * w + q] = col[a]; s.dep[j * w + q] = dmin + dep[a] / meta.depthQ; } }
    this.made.set(key, s); return s;
  }
}

export async function loadAtlas(base = 'atlas/main', stamp = '') {
  const v = stamp ? `?v=${stamp}` : '';
  const [meta, col8, dep8] = await load(base, v), fine = new FineSprites(base.replace(/main$/, 'fine'), v, meta.fine);
  const col32 = new Uint32Array(col8.buffer, col8.byteOffset, col8.length / 4), W = meta.w, q = meta.depthQ;
  const models = {}, phases = {};
  for (const [name, md] of Object.entries(meta.models)) {
    phases[name] = md.phases || 1;
    models[name] = md.frames.map(([x, y, w, h, ox, oy, dmin]) => {
      const col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const a = (y + j) * W + x + i, k = j * w + i;
        if (col8[a * 4 + 3] === 0) continue;
        col[k] = col32[a];
        dep[k] = dmin + (dep8[a * 4] * 256 + dep8[a * 4 + 1]) / q;
      }
      return { w, h, ox, oy, col, dep };
    });
  }
  return {
    models,
    phases,
    /** Sprite of a model at a heading in radians (nearest baked angle); phase 0..1 picks the animation frame. */
    sprite(name, th = 0, phase = 0) {
      const fr = models[name];
      if (!fr) throw new Error(`no model "${name}" in the atlas`);
      return fr[frameAt(fr.length, phases[name], th, phase)];
    },
    /** The same at double density, or null: it has none, or they aren't here yet. */
    fine: (name, th = 0) => fine.sprite(name, th),
    /** The sprites for the closest zoom, made on the device. */
    close: new FineSprites4(),
  };
}
