// A first train on a phone whose browser covers part of the page (PLAN §59): the page is 780 px high, but only 640 of it shows.
// The till with Buy stays in what shows, also when the store is scrolled; bought by touch the train leaves the depot by
// itself. Then the stations' signs at 2x, 1x, 1/2 and 1/4 (-signs), and a tap on one opens its station.
export const wander = true;
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true };
const SEEN = 640;
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async SEEN => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 60000; m.sites.villages.length = 0; m.sites.industries.length = 0;
    for (let y = 40; y <= 90; y++) for (let x = 30; x <= 100; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    layPath(w.track, { x: 40, y: 60, side: 2, h: 0, z: 20 }, '40S'); const a = w.stations.add(43, 60, 5, 'station'), b = w.stations.add(70, 60, 5, 'station'); window.S = [a, b].map(q => q.id ?? q.s?.id); window.D = w.stations.addDepot(40, 60).id;
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= 40; c.clamp(); c.moved = true; }; look(43, 60, 1);
    Object.defineProperty(window, 'innerHeight', { get: () => SEEN }); Object.defineProperty(visualViewport, 'height', { get: () => SEEN }); dispatchEvent(new Event('resize'));
    game.trains.open('store', D);
  }, SEEN);
  await frames(page);
  const buy = () => page.evaluate(SEEN => { const b = document.querySelector('#trains [data-act="buy"]'), r = b.getBoundingClientRect(), p = document.querySelector('#trains .panel'); return { top: r.top, bottom: r.bottom, ok: r.top > 60 && r.bottom <= SEEN && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), scrolls: p.scrollHeight > p.clientHeight + 100 }; }, SEEN);
  let b = await buy(); expect(b.ok && b.scrolls, `Buy is in sight at the top of the store (${JSON.stringify(b)})`);
  for (const f of [0.5, 1]) { await page.evaluate(f => { const p = document.querySelector('#trains .panel'); p.scrollTop = f * p.scrollHeight; }, f); await frames(page); b = await buy(); expect(b.ok, `and scrolled ${f} down (${JSON.stringify(b)})`); }
  await page.evaluate(() => { document.querySelector('#trains .strip').scrollIntoView(); }); await frames(page);
  expect(/not bought yet/i.test(await page.evaluate(() => document.querySelector('#trains .panel').innerText)), 'it says the train is not bought yet'); await shot();
  await page.tap('#trains [data-act="buy"]'); await frames(page);
  expect(/Now give it stops/.test(await page.evaluate(() => document.querySelector('#note').innerText)), 'told what happens now'); await shot('-bought');
  const out = await page.evaluate(() => { const w = game.world, t = [...w.trains.list.values()][0]; let n = 0; while (w.trains.inDepot(t) && n++ < 1200) w.step(); const left = n; while (!w.stations.list.get(S[1]).at && t.path.at(-1).x < 70 && n++ < 9000) w.step(); return { left, n, x: t.path.at(-1).x }; });
  expect(out.left < 1200 && out.x >= 70, `it leaves by itself and reaches the other station (${JSON.stringify(out)})`);

  // the signs
  await page.setViewportSize({ width: 1000, height: 640 }); await page.evaluate(() => { dispatchEvent(new Event('resize')); game.trains.open(null); }); await page.addStyleTag({ content: '#note { display: none !important; }' });
  await page.evaluate(() => { const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1000; c.height = 640; c.style.cssText = 'position:fixed;left:0;top:0;width:1000px;height:640px;z-index:99;display:none;background:#000'; document.body.append(c); });
  for (const [i, z] of [0, 1, 2, 3].entries()) {
    await page.evaluate(z => look(45, 60, z), z); await settle(page);
    await page.evaluate(i => { const s = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(s, (s.width - 500) / 2, (s.height - 320) / 2, 500, 320, (i % 2) * 500, (i >> 1) * 320, 500, 320); }, i);
    const at = await page.evaluate(async () => { const { labelSpot, labelAt } = await import('./render/stationlabels.js'), c = game.view.cam, s = game.world.stations.list.get(S[0]), [x, y] = labelSpot(game.world, c, s), r = document.getElementById('game').getBoundingClientRect(); return [r.left + x * r.width / c.W, r.top + (y - 14) * r.height / c.H]; });
    await page.evaluate(() => game.trains.open(null)); await page.touchscreen.tap(...at); await frames(page);
    const open = await page.evaluate(() => game.trains.state.mode === 'station' && game.trains.state.id === S[0]);
    if (z < 3) expect(open, `a tap on the sign opens the station at zoom ${z}`);
  }
  await page.evaluate(() => { game.trains.open(null); document.getElementById('sheet').style.display = 'block'; }); await shot('-signs');
}
