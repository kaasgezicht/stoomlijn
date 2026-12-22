// Benchmark: a scripted flight over a 2048x2048 map at every zoom level, over 5 000 tiles
// of track built along the way with its earthworks (phase C on).
// Measures map generation, frame times, main-thread draw time per frame, chunk
// drawing in the workers, how often chunks were still missing, and cache memory.
//   node tools/bench.js          run and compare with bench/baseline.json
//   node tools/bench.js --save   run and store the result as the new baseline
//   node tools/bench.js --no-track   the same flight over bare land, to compare (never saved)
//   SPEED=0 node tools/bench.js  with the game paused
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 8790;
const LEGS = [  // zoom index, seconds, speed in screen px per second
  { zoom: 1, s: 5, v: 700, name: '1x' }, { zoom: 2, s: 4, v: 700, name: '1/2' },
  { zoom: 3, s: 4, v: 700, name: '1/4' }, { zoom: 4, s: 1.5, v: 0, name: 'map' },
];

const server = await serve(PORT);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${PORT}/index.html?map=2048&seed=bench&speed=${process.env.SPEED ?? 1}`);
await page.waitForFunction(() => window.game?.view);

const NO_TRACK = process.argv.includes('--no-track');   // the same flight over bare land, to compare
const result = await page.evaluate(async ([legs, noTrack]) => {
  const g = window.game, wv = g.view, cam = wv.cam;
  const draw = wv.draw.bind(wv);
  let drawMs = [];
  wv.draw = () => { const t = performance.now(); draw(); drawMs.push(performance.now() - t); };
  const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2); };
  const out = { genMs: +g.genMs.toFixed(0), legs: {} };
  // track under the flight, built as players build it (level stretches of 20 tiles with their
  // earthworks; a stretch that can't be built is left out): rows 296..416, x 300 to 1400
  const { planPieces, headOnGround } = await import('./sim/build/pieces.js');
  const w = g.world, t0 = performance.now();
  w.money.cash = 1e9; Object.assign(w.stores.have, { wood: 1e7, iron: 1e7, coal: 1e7 });      // building costs these
  if (!noTrack) for (let y = 296; y <= 416 && w.track.count < 5000; y += 10) for (let x = 300; x < 1400 && w.track.count < 5000; x += 20) {
    const p = planPieces(w.track, { ...headOnGround(w.map, x, y, 0) }, [['20S']]);
    if (!p.error) w.builder.build(p.pieces, p.spans);
  }
  out.track = { tiles: w.track.count, edges: w.graph.edges.size, layMs: +(performance.now() - t0).toFixed(0) };
  cam.lookAtTile(300, 300, 1);
  for (const leg of legs) {
    cam.step(leg.zoom - cam.zoom);
    drawMs = []; let frames = [], missing = 0, n = 0, last = performance.now();
    const t0 = last, drawn0 = wv.chunks.stats.drawn;
    await new Promise(done => {
      const tick = now => {
        const dt = (now - last) / 1000; last = now;
        frames.push(dt * 1000);
        cam.pan(leg.v * dt * 0.8, leg.v * dt * 0.45);   // fly south-east, across the map
        n++; if (wv.last.missing) missing++;
        if (now - t0 < leg.s * 1000) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
    const ci = wv.chunks.info();
    out.legs[leg.name] = { fps: +(n / leg.s).toFixed(1), frameP50: pct(frames, 0.5), frameP95: pct(frames, 0.95),
      drawP50: pct(drawMs, 0.5), drawP95: pct(drawMs, 0.95), missingFrames: +(100 * missing / n).toFixed(1),
      chunksDrawn: ci.drawn - drawn0, chunkMs: ci.avgMs, cacheMB: ci.mb };
  }
  out.heapMB = performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(0) : null;
  out.workers = wv.chunks.pool.length;
  return out;
}, [LEGS, NO_TRACK]);

await browser.close();
server.close();
result.date = new Date().toISOString().slice(0, 10);
result.machine = 'headless Chromium (software rendering); compare like with like';

const file = join(ROOT, 'bench/baseline.json');
console.log(`map 2048² generated in ${result.genMs} ms · ${result.workers} workers · heap ${result.heapMB} MB · track ${result.track.tiles} tiles, ${result.track.edges} edges, laid in ${result.track.layMs} ms`);
const base = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
for (const [name, r] of Object.entries(result.legs)) {
  const b = base?.legs?.[name];
  const vs = b ? `  (baseline draw p95 ${b.drawP95} ms, ${b.fps} fps)` : '';
  console.log(`${name.padEnd(4)} ${String(r.fps).padStart(5)} fps · frame p95 ${r.frameP95} ms · draw p50/p95 ${r.drawP50}/${r.drawP95} ms · missing ${r.missingFrames}% · ${r.chunksDrawn} chunks @ ${r.chunkMs} ms · cache ${r.cacheMB} MB${vs}`);
}
if (errors.length) { console.log('ERRORS\n  ' + errors.join('\n  ')); process.exit(1); }
if (process.argv.includes('--save') && !NO_TRACK) { mkdirSync(join(ROOT, 'bench'), { recursive: true }); writeFileSync(file, JSON.stringify(result, null, 1) + '\n'); console.log('saved bench/baseline.json'); }
