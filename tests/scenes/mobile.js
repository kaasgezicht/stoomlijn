// Phone scene (Pixel 9a: 1080x2424 px at 2.625 dpr): the game fills the screen in portrait
// and landscape, and touch drag, pinch, the zoom buttons and the map view all work.
export const query = '?seed=hills&map=512&speed=0';
export const device = { viewport: { width: 412, height: 839 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0; }, null, { timeout: 20000 }); };
const cam = page => page.evaluate(() => { const c = window.game.view.cam; return { x: c.x, y: c.y, zoom: c.zoom, W: c.W, H: c.H }; });

async function touch(cdp, type, points) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
}
async function drag(cdp, from, to, steps = 8) {
  await touch(cdp, 'touchStart', [from]);
  for (let i = 1; i <= steps; i++) await touch(cdp, 'touchMove', [[from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps]]);
  await touch(cdp, 'touchEnd', []);
}
async function pinch(cdp, c, d0, d1, steps = 8) {
  const at = d => [[c[0] - d / 2, c[1]], [c[0] + d / 2, c[1]]];
  await touch(cdp, 'touchStart', at(d0));
  for (let i = 1; i <= steps; i++) await touch(cdp, 'touchMove', at(d0 + (d1 - d0) * i / steps));
  await touch(cdp, 'touchEnd', []);
}

export async function run(page, { shot, expect }) {
  const cdp = await page.context().newCDPSession(page);
  await settle(page);
  // fills the portrait screen, crisp: game px = 3 device px
  const fit = await page.evaluate(() => { const c = document.getElementById('game').getBoundingClientRect(); return { w: c.width, h: c.height, W: window.game.view.cam.W, H: window.game.view.cam.H }; });
  expect(fit.w > 405 && fit.h > 830, `canvas fills the portrait screen (${fit.w.toFixed(0)}x${fit.h.toFixed(0)} css px)`);
  expect(fit.W === 360 && fit.H > 700, `portrait game resolution 360 wide (${fit.W}x${fit.H})`);
  await shot('-portrait');

  // one-finger drag pans
  const a = await cam(page);
  await drag(cdp, [200, 500], [120, 400]);
  const b = await cam(page);
  expect(Math.abs(b.x - a.x) > 50 && Math.abs(b.y - a.y) > 50, `touch drag pans (moved ${(b.x - a.x).toFixed(0)}, ${(b.y - a.y).toFixed(0)})`);

  // a quick flick keeps gliding after the finger lifts, then stops
  const g0 = await cam(page);
  await drag(cdp, [300, 600], [150, 600], 4);
  const g1 = await cam(page);
  await page.waitForTimeout(250);
  const g2 = await cam(page);
  expect(Math.abs(g2.x - g1.x) > 5, `a flick glides on after release (${(g2.x - g1.x).toFixed(1)} px)`);
  await page.waitForTimeout(1800);
  const g3 = await cam(page); await page.waitForTimeout(200); const g4 = await cam(page);
  expect(g4.x === g3.x, 'the glide comes to a stop');
  void g0;

  // pinch out zooms in, pinch in zooms out
  await pinch(cdp, [206, 420], 100, 170);
  expect((await cam(page)).zoom === 0, 'pinch out zooms in to 2x');
  await pinch(cdp, [206, 420], 240, 140);
  expect((await cam(page)).zoom === 1, 'pinch in zooms back to 1x');

  // zoom buttons
  await page.tap('#zoom [data-zoom="1"]');
  expect((await cam(page)).zoom === 2, 'the − button zooms out');
  await page.tap('#zoom [data-zoom="-1"]');
  expect((await cam(page)).zoom === 1, 'the + button zooms in');
  await page.tap('#zoom [data-zoom="map"]');
  expect((await cam(page)).zoom === 4, 'the Map button opens the map view');
  await frames(page);
  await shot('-map');
  // a tap on the map jumps there at 1x
  await touch(cdp, 'touchStart', [[206, 400]]); await touch(cdp, 'touchEnd', []);
  expect((await cam(page)).zoom === 1, 'tapping the map returns to 1x');

  // rotate to landscape: resolution follows, still 3 device px per game px
  await page.setViewportSize({ width: 892, height: 380 });
  await page.waitForTimeout(300);
  const l = await cam(page);
  expect(l.W > l.H && l.H === 332, `landscape resolution follows the screen (${l.W}x${l.H})`);
  await settle(page);
  await shot('-landscape');
}
