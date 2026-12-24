// Makes the sounds of the land and the piano (core/synth.js) off the main thread, once; the page plays each as it comes. It rests as long as
// it works, so that the game's first moments stay smooth.
onmessage = async ({ data: { init } }) => {
  const { load } = await import(init.loader), s = await load(init.entry, init.map, init.base), t0 = performance.now();
  for (const name of s.NAMES) { const t = performance.now(), samples = s.make(name); postMessage({ name, samples, rate: s.RATE, loop: s.isLoop(name) }, [samples.buffer]); await new Promise(r => setTimeout(r, performance.now() - t)); }
  postMessage({ done: true, ms: performance.now() - t0 });
};
