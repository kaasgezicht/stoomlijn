// Start-up: wires the simulation, the frame loop, the screen and the HUD.
// URL options: ?seed=abc  ?map=256|512|1024|2048  ?speed=0|1|2|4  ?debug=1  ?steps=N  ?view=gallery
import { World } from './sim/world.js';
import { SPEEDS } from './sim/clock.js';
import { Loop } from './core/loop.js';
import { VERSION, watchVersion } from './core/version.js';
import { createScreen } from './render/screen.js';
import { WorldView } from './render/worldview.js';
import { attachControls } from './ui/controls.js';
import { loadAtlas } from './render/atlas.js';
import { Frame } from './render/frame.js';
import { drawGallery } from './render/gallery.js';
import { createHud } from './ui/hud.js';
import { T } from './ui/strings.js';

const q = new URLSearchParams(location.search);
const SIZES = [256, 512, 1024, 2048];
const tGen = performance.now();
const world = new World(q.get('seed') || 'stoomlijn', { size: SIZES.includes(Number(q.get('map'))) ? Number(q.get('map')) : 512 });
const genMs = performance.now() - tGen;
const loop = new Loop({ step: () => world.step() });
const screen = createScreen(document.getElementById('game'));
const hud = createHud({ onSpeed: setSpeed, onZoom: z => zoomButton(z) });

let lastSpeed = 1, pausedByHide = false;   // lastSpeed: what Space resumes to
function setSpeed(s) {
  if (s > 0) lastSpeed = s;
  loop.setSpeed(s);
  hud.setSpeed(s);
}
setSpeed(q.has('speed') && SPEEDS.includes(Number(q.get('speed'))) ? Number(q.get('speed')) : 1);
for (let i = Number(q.get('steps')) || 0; i > 0; i--) world.step();

let debugOn = q.get('debug') === '1';
hud.showDebug(debugOn);
document.getElementById('ver').textContent = VERSION;

addEventListener('keydown', e => {
  if (e.target.closest?.('input,textarea')) return;
  if (e.code === 'Space') { setSpeed(loop.speed === 0 ? lastSpeed : 0); e.preventDefault(); }
  else if (e.key === '1') setSpeed(1);
  else if (e.key === '2') setSpeed(2);
  else if (e.key === '3') setSpeed(4);
  else if (e.key === 'F3') { debugOn = !debugOn; hud.showDebug(debugOn); e.preventDefault(); }
});

// Hidden tab: pause, and resume at the old speed on return.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && loop.speed > 0) { pausedByHide = true; setSpeed(0); }
  else if (!document.hidden && pausedByHide) { pausedByHide = false; setSpeed(lastSpeed); }
});

// The sprite atlas; the gallery view shows it (and reference sprites tests pass in).
const view = q.get('view') || 'world';
let atlas = null, frameBuf = null, galleryRef = null;
const tAtlas = performance.now();
const atlasReady = loadAtlas('atlas/main', VERSION).then(a => {
  atlas = a; frameBuf = new Frame(screen.W, screen.H);
  screen.onResize((W, H) => { frameBuf = new Frame(W, H); });
  window.game.atlas = a; window.game.atlasMs = performance.now() - tAtlas;
});

// The world view with its camera controls.
const wv = view === 'world' ? new WorldView(world.map, screen) : null;
function zoomButton(z) {
  if (!wv) return;
  const c = wv.cam;
  if (z === 'map') c.step(c.isMap ? 1 - c.zoom : 99); else c.step(Number(z));
}
const controls = wv ? attachControls(screen.canvas, wv.cam, { onMapClick: (x, y) => wv.mapClick(x, y) }) : null;

watchVersion(() => hud.banner(T.newVersion, T.reload, () => location.reload()));

// Frame loop with simple measurements for the debug overlay.
const frameTimes = [];
let last = performance.now(), fps = 60, stepsPerSec = 0, secAcc = 0, secSteps = 0;
function frame(now) {
  const realDt = (now - last) / 1000;
  last = now;
  const n = loop.frame(realDt);
  if (loop.slowed) hud.notice(T.slowed);
  secAcc += realDt; secSteps += n;
  if (secAcc >= 1) { stepsPerSec = secSteps / secAcc; secAcc = 0; secSteps = 0; }
  fps += (1 / Math.max(realDt, 1e-3) - fps) * 0.05;

  if (view === 'gallery') { if (atlas) drawGallery(screen.ctx, frameBuf, atlas, galleryRef); }
  else { controls.update(Math.min(realDt, 0.1)); wv.draw(); }
  frameTimes.push(realDt * 1000); if (frameTimes.length > 600) frameTimes.shift();
  hud.update(world);
  hud.tickNotice();
  if (debugOn) {
    const w = wv?.info();
    hud.debug([
      `fps ${fps.toFixed(0)}   steps/s ${stepsPerSec.toFixed(1)}   speed ${loop.speed}x`,
      `tick ${world.tick}   seed ${world.seed}   map ${world.map.w}² (made in ${genMs.toFixed(0)} ms)`,
      w ? `zoom ${w.zoom}   cam ${w.cam}   chunks ${w.visible} visible, ${w.missing} missing` : '',
      w ? `cache ${w.cached} (${w.mb} MB)   queue ${w.queued}   drawn ${w.drawn} @ ${w.avgMs} ms` : '',
      `version ${VERSION}`,
    ]);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hook for tests and debugging in the console.
window.game = {
  world, loop, setSpeed, version: VERSION, atlasReady,
  setGalleryRef: r => { galleryRef = r; },
  view: wv, genMs, frameTimes,
  info: () => ({ tick: world.tick, speed: loop.speed, hash: world.hash(), version: VERSION, ...(wv ? wv.info() : {}) }),
};
