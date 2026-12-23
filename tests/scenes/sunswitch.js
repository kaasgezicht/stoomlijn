// The switch of the improved lighting (V11, PLAN §80): by touch in Settings, without WebGL2, with a graphics card that is
// taken away and comes back, a build plan at night, and what a frame costs on and off. Its pictures: sunlight.js.
import { setup, settle } from './sunlight.js';
export { query, device } from './sunlight.js';

export async function run(page, { shot, expect }) {
  const why = await setup(page), set = on => page.evaluate(on => { game.settings.sunlight = on; }, on); expect(why === '', `a town (${why})`);
  await page.evaluate(() => { game.hour = 21.9; look(...SPOT.town); game.menu.open('pause'); }); await page.tap('[data-act="settings"]'); await page.tap('[data-set="sunlight"]');
  await page.locator('[data-set="sunlight"]').scrollIntoViewIfNeeded(); await shot('-setting'); await page.evaluate(() => game.menu.close()); await settle(page);
  const state = () => page.evaluate(() => [game.view.sunny, game.view.chunks.sunless, game.view.shown.out.lit].join());
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('stoomlijn.settings')).sunlight) === true && await state() === 'true,true,true', `switched on by touch (${await state()})`);
  await page.evaluate(() => { window.LOSE = game.view.sun.gl.getExtension('WEBGL_lose_context'); LOSE.loseContext(); }); await page.waitForFunction(() => !game.view.sunny); await settle(page);
  expect(await state() === 'false,false,false', `without its context: the usual light (${await state()})`);
  await page.evaluate(() => LOSE.restoreContext()); await page.waitForFunction(() => game.view.sunny); await settle(page); expect(await state() === 'true,true,true', 'and back');
  const none = await page.evaluate(async () => { const { Sunlight } = await import('./render/sunlight/index.js'), real = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (k, o) { return k === 'webgl2' ? null : real.call(this, k, o); }; const s = new Sunlight(game.world.map); OffscreenCanvas.prototype.getContext = real; const card = new Sunlight(game.world.map), any = new Sunlight(game.world.map, true); any.pace(30, 3); const a = any.steps[0]; any.pace(30, 3); const b = any.steps[0]; return [s.ok, s.draw(), card.ok, any.ok, a, b]; });
  expect(none.join() === 'false,false,false,true,34,20', `no WebGL2, or software: off; too slow for some seconds: fewer steps (${none})`);
  // a plan being drawn stays as bright as by day
  const plan = await page.evaluate(() => {
    const v = game.view, r = v.cam.frameRect(), colour = 0xff30e0f0; v.setGhost({ xray: null, spr: { w: 9, h: 9, ox: r.ox + 100, oy: r.oy + 100, col: new Uint32Array(81).fill(colour), dep: new Float32Array(81).fill(1e6) } }); window.ALL = true; v.draw(); window.ALL = false;
    const d = new Uint32Array(v.shown.out.canvas.getContext('2d').getImageData(104, 104, 1, 1).data.buffer)[0]; v.setGhost(null); return [d >>> 0, colour];
  });
  expect(plan[0] === plan[1], `a plan is not darkened (${plan.map(c => c.toString(16))})`);
  // a phone, upright, while time runs
  await page.setViewportSize({ width: 412, height: 915 }); await page.evaluate(() => { game.hour = 18.6; look(...SPOT.station.slice(0, 2), 1); game.view.when = null; game.setSpeed(1); }); await settle(page); await shot('-phone');
  expect(await page.evaluate(() => game.view.sunny && game.view.shown.out.lit), 'on a phone too'); await page.evaluate(() => { game.setSpeed(0); game.hour = 21.9; }); await page.setViewportSize({ width: 1280, height: 800 });
  // what a frame costs in this thread; the shaders themselves run on the graphics card (here: software, so far slower)
  const cost = () => page.evaluate(async () => { const v = game.view, out = {}; for (const [n, z] of [['town', 1], ['station', 0], ['engine', -1]]) { look(...SPOT[n].slice(0, 2), z); await new Promise(r => setTimeout(r, 1500)); const t = []; window.ALL = true; v.draw(); for (let i = 0; i < 12; i++) { v.cam.moved = true; const a = performance.now(); v.draw(); t.push(performance.now() - a); await new Promise(requestAnimationFrame); } window.ALL = false; out[n] = +t.sort((a, b) => a - b)[6].toFixed(1); } return out; });
  await set(true); const on = await cost(); await set(false); await settle(page); const off = await cost(); console.log(`a night frame, ms: on ${JSON.stringify(on)}, off ${JSON.stringify(off)}`);
}
