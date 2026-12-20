// Draws terrain chunks off the main thread. The page sends the (version-stamped)
// URL of render/terrain.js first, because workers don't see the page's import map.
let terrain = null;

onmessage = async e => {
  const m = e.data;
  if (m.init) { terrain = await import(m.init); terrain.warmTrees(); postMessage({ ready: true }); return; }
  const t0 = performance.now();
  let img = terrain.renderChunk(m.data);
  if (m.level > 0) img = terrain.downsample(img, m.level);
  postMessage({ id: m.id, key: m.key, img, ms: performance.now() - t0 }, [img.col.buffer, img.dep.buffer, img.wat.buffer, img.rows.buffer]);
};
