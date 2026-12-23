// Makes sprites for 2x and the closest zoom off the main thread (render/finemake.js), one at a time, as asked.
let make = null;

onmessage = async e => {
  const m = e.data;
  if (m.init) { const { load } = await import(m.init.loader); make = await load(m.init.entry, m.init.map, m.init.base); postMessage({ ready: true }); return; }
  const t0 = performance.now(), made = make.makeSprite(m.name, m.k, m.S);
  postMessage({ name: m.name, k: m.k, S: m.S, made, ms: performance.now() - t0 }, make.buffersOf(made));
};
