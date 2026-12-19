// Start-up: wires the simulation, the frame loop, the screen and the HUD.
// URL options: ?seed=abc  ?speed=0|1|2|4  ?debug=1  ?steps=N (run N steps at start)  ?view=gallery
import { World } from './sim/world.js';
import { SPEEDS } from './sim/clock.js';
import { Loop } from './core/loop.js';
import { VERSION, watchVersion } from './core/version.js';
import { createScreen } from './render/screen.js';
import { drawBoot } from './render/boot.js';
import { loadAtlas } from './render/atlas.js';
import { Frame } from './render/frame.js';
import { drawGallery } from './render/gallery.js';
import { createHud } from './ui/hud.js';
import { T } from './ui/strings.js';

const q = new URLSearchParams(location.search);
const world = new World(q.get('seed') || 'stoomlijn');
const loop = new Loop({ step: () => world.step() });
const screen = createScreen(document.getElementById('game'));
const hud = createHud({ onSpeed: setSpeed });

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
const view = q.get('view') || 'boot';
let atlas = null, frameBuf = null, galleryRef = null;
const tAtlas = performance.now();
const atlasReady = loadAtlas('atlas/main', VERSION).then(a => {
  atlas = a; frameBuf = new Frame(screen.W, screen.H);
  window.game.atlas = a; window.game.atlasMs = performance.now() - tAtlas;
});

watchVersion(() => hud.banner(T.newVersion, T.reload, () => location.reload()));

// Frame loop with simple measurements for the debug overlay.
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
  else drawBoot(screen.ctx, screen.W, screen.H, world, loop.alpha, loop.speed ? realDt : 0);
  hud.update(world);
  hud.tickNotice();
  hud.debug([
    `fps ${fps.toFixed(0)}   steps/s ${stepsPerSec.toFixed(1)}   speed ${loop.speed}x`,
    `tick ${world.tick}   hash ${world.hash()}   seed ${world.seed}`,
    `version ${VERSION}`,
  ]);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hook for tests and debugging in the console.
window.game = {
  world, loop, setSpeed, version: VERSION, atlasReady,
  setGalleryRef: r => { galleryRef = r; },
  info: () => ({ tick: world.tick, speed: loop.speed, hash: world.hash(), version: VERSION }),
};
