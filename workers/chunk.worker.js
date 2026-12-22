// Draws terrain chunks off the main thread. Workers don't see the page's import map, so the
// page sends what workers/load.js needs to load render/terrain.js with its version stamps.
let terrain = null;

onmessage = async e => {
  const m = e.data;
  if (m.init) { const { load } = await import(m.init.loader); terrain = await load(m.init.entry, m.init.map, m.init.base); terrain.warmTrees(); postMessage({ ready: true }); return; }
  const t0 = performance.now();
  const more = m.level < 2 && m.next, full = terrain.renderChunk(m.data, more ? [m.level, m.level + 1] : [m.level]), at = level => (level > 0 ? terrain.downsample(full, level) : full);
  const img = at(m.level), next = more ? at(m.level + 1) : null;      // next: the same one zoom step out, ready for zooming
  const parts = [img, next].flatMap(i => (i ? [i.col.buffer, i.dep.buffer, i.wat.buffer, i.rows.buffer] : []));
  postMessage({ id: m.id, key: m.key, img, next, ms: performance.now() - t0 }, parts);
};
