// What a picture costs at rest at each zoom, on a step and just below it (P3, PLAN §108), on a phone and a desktop: ms, and the MB of the frames kept.
import { setup, settle } from './sunlight.js';
export const query = '?seed=7&map=512&speed=0&hour=12';
export { device } from './zoomfade.js';
export async function run(page, { expect }) {
  await setup(page); await page.evaluate(() => { game.hour = 12; look(...SPOT.station.slice(0, 2), -1); }); await settle(page);
  for (const what of ['phone', 'desktop']) {
    if (what === 'desktop') await page.setViewportSize({ width: 1280, height: 800 });
    const out = [];
    for (const v of [4, 3.9, 2.6, 2, 1.95, 1.3, 1, 0.97, 0.65, 0.5]) {
      await page.evaluate(v => { const c = game.view.cam; c.vis = v; c.zoom = c.renderStep(); c.free = Math.abs(v - c.z.scale) > 1e-9; c.moved = true; }, v); await settle(page); await page.waitForTimeout(500);
      out.push([v, await page.evaluate(() => { const V = game.view, l = []; for (let i = 0; i < 15; i++) { V.dirty = true; V.still = null; const t = performance.now(); V.draw(); l.push(performance.now() - t); } return +l.sort((a, b) => a - b)[7].toFixed(1); })]);
    }
    const mb = await page.evaluate(() => { let n = 0; for (const k of game.view.frames.keys()) { const [w, h] = String(k).split('x').map(Number); n += w * h; } return [game.view.frames.size, +(n / 1e6).toFixed(2)]; });
    console.log(`     ${what}: ${out.map(q => `${q[0]}x ${q[1]}`).join(', ')} ms; ${mb[0]} frames of ${mb[1]} million pixels`);
    expect(mb[0] <= 8, 'few frames are kept');
  }
}
