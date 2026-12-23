// Phone scene (Pixel 9a: 1080x2424 px at 2.625 dpr): the game fills the screen in portrait
// and landscape, and touch drag, pinch, the zoom buttons and the map view all work. The build
// bar fits beside the zoom buttons and under the HUD, its buttons are big enough for a finger,
// and taps place the build head and pieces. Draw: one finger draws a line, a second finger drops it and zooms.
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
/** A flick: a finger that moves every 20 ms and is lifted, whether the game keeps up or not. */
async function flick(cdp, from, to, steps = 4) {
  const t = Date.now() / 1000, send = (type, i) => cdp.send('Input.dispatchTouchEvent', { type, timestamp: t + i * 0.02, touchPoints: type === 'touchEnd' ? [] : [{ x: from[0] + (to[0] - from[0]) * i / steps, y: from[1] + (to[1] - from[1]) * i / steps, id: 0 }] });
  await Promise.all([send('touchStart', 0), ...Array.from({ length: steps }, (_, i) => send('touchMove', i + 1)), send('touchEnd', steps + 1)]);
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
  await flick(cdp, [300, 600], [150, 600]);
  const g1 = await cam(page);
  await page.waitForTimeout(250);
  const g2 = await cam(page);
  expect(Math.abs(g2.x - g1.x) > 5, `a flick glides on after release (${(g2.x - g1.x).toFixed(1)} px)`);
  await page.waitForFunction(() => { const c = window.game.view.cam; return !c.fx && !c.fy; }, null, { timeout: 8000 }).catch(() => {});
  const g3 = await cam(page); await page.waitForTimeout(200); const g4 = await cam(page);
  expect(g4.x === g3.x, 'the glide comes to a stop');
  void g0;

  // pinch out zooms in, pinch in zooms out, and it stays where it is let go
  const sc = () => page.evaluate(() => window.game.view.cam.vis);
  const v0 = await sc();
  await pinch(cdp, [206, 420], 100, 150); await page.waitForTimeout(500);
  const v1 = await sc();
  expect(v1 > v0 * 1.3 && v1 < 2, `pinch out zooms in and stays there (${v0} -> ${v1.toFixed(3)})`);
  await pinch(cdp, [206, 420], 200, 100); await page.waitForTimeout(500);
  const v2 = await sc();
  expect(v2 < v1 * 0.6, `pinch in zooms out (${v2.toFixed(3)})`);

  // pinch all the way out to the map view and back in, fingers only
  for (let i = 0; i < 6 && (await cam(page)).zoom !== 4; i++) await pinch(cdp, [206, 420], 300, 80);
  await page.waitForTimeout(500);
  expect((await cam(page)).zoom === 4, 'pinching in all the way opens the map view');
  const m0 = await sc();
  await pinch(cdp, [206, 420], 100, 150); await page.waitForTimeout(500);
  const m1 = await sc();
  expect((await cam(page)).zoom !== 4 && m1 > m0 * 1.3, `a pinch on the map view zooms in a little, no snap (${m0.toFixed(3)} -> ${m1.toFixed(3)})`);
  for (let i = 0; i < 7 && (await sc()) < 4; i++) await pinch(cdp, [206, 420], 80, 300);
  expect((await sc()) === 4, 'and keeps zooming in by pinching, up to 4x');
  await page.tap('#zoom [data-zoom="1"]'); await page.waitForTimeout(400);
  expect((await cam(page)).zoom === 0, 'the − button from 4x goes to 2x');
  await page.tap('#zoom [data-zoom="1"]'); await page.waitForTimeout(400);
  expect((await cam(page)).zoom === 1, 'the − button from 2x goes to 1x');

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

  // the build bar: taps on Pieces, on open ground and on the palette; nothing overlaps
  // (where the flicks and pinches left the view depends on their timing, so first to open, fairly level land near the middle)
  expect(await page.evaluate(() => {
    const m = game.world.map, R = 7; let best = null;
    for (let y = 40; y < m.h - 40; y += 4) for (let x = 40; x < m.w - 40; x += 4) {
      let lo = 99, hi = 0, free = true; for (let j = -R; j <= R && free; j++) for (let i = -R; i <= R; i++) { const h = m.corner(x + i, y + j); lo = Math.min(lo, h); hi = Math.max(hi, h); if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { free = false; break; } }
      const far = Math.hypot(x - m.w / 2, y - m.h / 2) + (hi - lo) * 40; if (free && hi - lo <= 4 && (!best || far < best[0])) best = [far, x, y];
    }
    if (best) { const c = game.view.cam; c.fx = c.fy = 0; c.lookAtTile(best[1], best[2], 1); c.y -= m.corner(best[1], best[2]) * 8; c.moved = true; } return !!best;
  }), 'open land to build on');
  await page.tap('#build [data-tool="pieces"]');
  await settle(page);
  const mid = await page.evaluate(() => {
    // open ground near the middle of the screen (page px)
    const m = game.world.map, cam = game.view.cam, r = document.getElementById('game').getBoundingClientRect();
    for (let k = 0; k < 400; k++) {
      const px = cam.W / 2 + ((k % 20) - 10) * 8, py = cam.H * 0.45 + (Math.floor(k / 20) - 10) * 8;
      const [wx, wy] = cam.toWorld(px, py), Z = 4 * 8, X = (wx + 2 * (wy + Z)) / 2, Y = (2 * (wy + Z) - wx) / 2;
      const x = Math.floor(X / 16), y = Math.floor(Y / 16);
      if (m.inside(x, y) && !(m.flagsAt(x, y) & (1 | 0x8000 | 0x4000))) return [r.left + px * r.width / cam.W, r.top + py * r.height / cam.H];
    }
    return [206, 380];
  });
  await touch(cdp, 'touchStart', [mid]); await touch(cdp, 'touchEnd', []); await frames(page);
  let head = await page.evaluate(() => game.build.state.head);
  expect(head && head.ground, `a tap on open ground puts the build head there (${JSON.stringify(head)})`);
  for (const k of ['straight', 'straight', 'left']) await page.tap(`#build [data-piece="${k}"]`);
  const planned = await page.evaluate(() => game.build.state.plan?.pieces.length || 0);
  expect(planned >= 3, `palette taps add pieces (${planned})`);
  const box = await page.evaluate(() => {
    const rect = el => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const btns = [...document.querySelectorAll('#build button')].filter(b => b.offsetParent).map(rect);
    return { bar: rect(document.getElementById('build')), zoom: rect(document.getElementById('zoom')), hud: rect(document.getElementById('hud')), btns, W: innerWidth, H: innerHeight };
  });
  const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
  expect(apart(box.bar, box.zoom), `the build bar leaves the zoom buttons free (${JSON.stringify([box.bar, box.zoom])})`);
  const under = box.btns.filter(b => !apart(b, box.zoom) || b.r > box.W);
  expect(!under.length, `no build button runs under the zoom buttons or off the screen (${JSON.stringify(under[0])})`);
  expect(box.bar.t >= box.hud.b, `the build bar stays under the HUD (${box.bar.t} >= ${box.hud.b})`);
  expect(box.bar.l >= 0 && box.bar.b <= box.H, 'the build bar is on the screen');
  const small = box.btns.filter(b => b.w < 44 || b.h < 44);
  expect(!small.length, `build buttons are at least 44 px (${small.length} smaller: ${JSON.stringify(small[0])})`);
  const bars = await page.evaluate(() => [...document.querySelectorAll('#hud button, #zoom button, #trains .toggle')].filter(b => b.getClientRects().length).map(b => { const r = b.getBoundingClientRect(); return { n: b.title, w: Math.round(r.width), h: Math.round(r.height) }; }));
  const thin = bars.filter(b => b.w < 44 || b.h < 44);
  expect(bars.length > 8 && !thin.length, `the top bar and zoom buttons are at least 44 px (${JSON.stringify(thin)})`);
  // the four slopes are always in view: a second tap on Up makes it steep, and the button shows it
  await page.tap('#build [data-grade="+"]'); const up1 = await page.evaluate(() => game.build.state.grade); await page.tap('#build [data-grade="+"]');
  const g = await page.evaluate(() => ({ grade: game.build.state.grade, on: [...document.querySelectorAll('#build .slopes .on')].map(b => b.textContent), n: document.querySelectorAll('#build .slopes button').length }));
  expect(up1 === '+' && g.grade === '++' && g.on.join() === 'Steep' && g.n === 6, `Up, then steep (${JSON.stringify([up1, g])})`);
  await page.tap('#build [data-grade="auto"]');
  await settle(page);
  await shot('-build');
  await page.tap('#build [data-act="cancel"]'); await page.tap('#build [data-act="cancel"]'); await page.tap('#build [data-tool="pieces"]');
  // Draw: one finger draws a line (the map stays put); a second finger drops it and pinches
  await page.tap('#build [data-tool="draw"]');
  const c0 = await cam(page);
  await drag(cdp, [mid[0] - 70, mid[1] + 30], [mid[0] + 70, mid[1] - 30], 12);
  const d1 = await page.evaluate(() => { const s = game.build.state; return { head: !!s.head, err: s.drawErr, pieces: s.plan?.pieces.length || 0 }; });
  const c1 = await cam(page);
  expect((d1.pieces >= 4 || d1.err) && c1.x === c0.x && c1.y === c0.y, `one finger draws a line, not a pan (${JSON.stringify(d1)})`);
  await page.waitForTimeout(500);                      // a tap just after a touch drag gives no click in Chrome
  await page.tap('#build [data-act="cancel"]');
  const d15 = await page.evaluate(() => !!game.build.state.head), vis0 = await page.evaluate(() => game.view.cam.vis);
  await touch(cdp, 'touchStart', [[mid[0] - 40, mid[1]]]);
  for (let i = 1; i <= 4; i++) await touch(cdp, 'touchMove', [[mid[0] - 40 + i * 8, mid[1]]]);
  for (let i = 0; i <= 8; i++) await touch(cdp, i ? 'touchMove' : 'touchStart', [[mid[0] - 8 + i * 3, mid[1]], [mid[0] + 60 - i * 3, mid[1]]]);
  await touch(cdp, 'touchEnd', []); await frames(page);
  const d2 = await page.evaluate(() => ({ head: !!game.build.state.head, err: game.build.state.drawErr, vis: game.view.cam.vis }));
  expect(!d15 && !d2.head && !d2.err && d2.vis !== vis0, `a second finger drops the stroke and zooms (${JSON.stringify(d2)})`);
  await page.waitForTimeout(500); await page.tap('#build [data-tool="draw"]');

  // rotate to landscape: resolution follows, still 3 device px per game px
  await page.setViewportSize({ width: 892, height: 380 });
  await page.waitForTimeout(300);
  const l = await cam(page);
  expect(l.W > l.H && l.H === 332, `landscape resolution follows the screen (${l.W}x${l.H})`);
  await settle(page);
  await shot('-landscape');
}
