// Draws terrain chunks off the main thread. Workers don't see the page's import map, so the
// page sends what workers/load.js needs to load render/terrain.js with its version stamps.
let terrain = null;

onmessage = async e => {
  const m = e.data;
  if (m.init) { const { load } = await import(m.init.loader); terrain = await load(m.init.entry, m.init.map, m.init.base); terrain.warmTrees(); postMessage({ ready: true }); return; }
  const t0 = performance.now();
  let img = terrain.renderChunk(m.data);
  if (m.level > 0) img = terrain.downsample(img, m.level);
  postMessage({ id: m.id, key: m.key, img, ms: performance.now() - t0 }, [img.col.buffer, img.dep.buffer, img.wat.buffer, img.rows.buffer]);
};
