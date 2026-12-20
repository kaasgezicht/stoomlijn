// Loads the baked sprite atlas (tools/bake-atlas.js) into sprites the compositor uses:
// { w, h, ox, oy, col: Uint32Array, dep: Float32Array (-Infinity = empty) }.
async function pixels(url) {
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0);
  return g.getImageData(0, 0, bmp.width, bmp.height).data;
}

export async function loadAtlas(base = 'atlas/main', stamp = '') {
  const v = stamp ? `?v=${stamp}` : '';
  const [meta, col8, dep8] = await Promise.all([
    fetch(`${base}.json${v}`).then(r => r.json()), pixels(`${base}.png${v}`), pixels(`${base}-depth.png${v}`)]);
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
      const p = phases[name], n = fr.length / p, k = ((Math.round(th / (2 * Math.PI) * n) % n) + n) % n;
      const f = p > 1 ? ((Math.floor(phase * p) % p) + p) % p : 0;
      return fr[k * p + f];
    },
  };
}
