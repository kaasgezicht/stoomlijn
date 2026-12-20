// Makes a world map off the main thread. Workers don't see the page's import map, so the
// page sends what workers/load.js needs to load sim/gen/index.js with its version stamps.
onmessage = async e => {
  const { init, size, seed, gen } = e.data;
  try {
    const { load } = await import(init.loader);
    const { generate } = await load(init.entry, init.map, init.base);
    let last = -1;
    const m = generate(size, seed, gen, (f, stage) => {
      const p = Math.floor(f * 100);
      if (p !== last) { last = p; postMessage({ progress: f, stage }); }
    });
    postMessage({ done: true, heights: m.heights, ground: m.ground, flags: m.flags, info: m.genInfo, objects: m.objects, sites: m.sites },
      [m.heights.buffer, m.ground.buffer, m.flags.buffer]);
  } catch (err) {
    postMessage({ error: String(err?.message || err) });
  }
};
