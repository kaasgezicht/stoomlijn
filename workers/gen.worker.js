// Makes a world map off the main thread. The page sends the (version-stamped) URL of
// sim/gen/index.js, because workers don't see the page's import map.
onmessage = async e => {
  const { init, size, seed, gen } = e.data;
  try {
    const { generate } = await import(init);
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
