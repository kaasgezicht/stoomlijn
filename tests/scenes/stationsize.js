// Longer and shorter by the ends (F1, PLAN §32), on a touch screen, then with the mouse: the station
// panel's handles; a finger drags one out past the end of the line (new track, earthworks), Build; one
// drag into a house stops there with the reason; the mouse makes it shorter. Pictures: the panel and
// handles (-handles), the ghost (-ghost), stopped by a house (-stop), after building (main); then a
// sheet of stations at 2, 5 and 8 tiles on the flat, on a bank and in a cutting (-lengths).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  const at = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, x = 60, y = 200;
    for (let j = -14; j <= 30; j++) for (let i = -14; i <= 70; i++) { m.setCorner(x + i, y + j, 6); if (i < 70 && j < 30) { m.setGround(x + i, y + j, 0); m.setFlags(x + i, y + j, 0); } }
    for (let j = -3; j <= 4; j++) for (let i = 23; i <= 28; i++) m.setCorner(x + i, y + j, 7);                    // a rise past the end of the line
    w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 1000, wood: 1000, coal: 1000 });
    layPath(w.track, { x, y, side: 2, h: 0, z: 24 }, '22S');
    const d = w.stations.addDepot(x, y), s = w.stations.add(x + 19, y, 4), t = w.trains.buy(d.id, 'mixed', ['coach', 'coach', 'coach', 'first']);
    w.orders.set(t, [{ id: s.id }]);
    game.view.cam.lookAtTile(x + 21, y + 4, 0); game.view.cam.y -= 48; game.trains.open('station', s.id);
    return { x, y, id: s.id, sx: s.x, len: s.len, why: s.why || d.why || t.why };
  });
  expect(at.id && at.len === 4, `a station of 4 tiles (${JSON.stringify(at)})`);
  await settle(page);
  const info = () => page.evaluate(id => { const s = game.world.stations.list.get(id), h = game.trains.ends.handles(), c = game.view.cam, r = document.getElementById('game').getBoundingClientRect(); return { x: s.x, len: s.len, plan: game.trains.ends.plan?.result.len, stop: game.trains.ends.plan?.stop?.why, cash: game.world.money.cash, vis: c.vis * r.width / c.W, h: h.map(q => [r.left + q.x * r.width / c.W, r.top + q.y * r.height / c.H]) }; }, at.id);
  const panel = () => page.evaluate(() => document.querySelector('#trains .panel').innerText);
  const cdp = await page.context().newCDPSession(page);
  /** One finger from handle k, n tiles along the line (east: right and down on the screen). */
  const finger = async (k, n) => {
    const { h, vis } = await info(), [x, y] = h[k], dx = n * 16 * vis, dy = n * 8 * vis;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 8, y: y + dy * i / 8 }] }); await frames(page); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(page);
  };
  expect(/Drag a gold arrow/.test(await panel()) && /longer than its platforms/.test(await panel()), `the panel says how, and that the train is too long (${await panel()})`);
  await shot('-handles');
  const cam0 = await page.evaluate(() => [game.view.cam.x, game.view.cam.y]);
  await finger(1, 3);
  let i = await info(); expect(i.plan === 7 && i.len === 4, `three tiles further: planned, not built (${JSON.stringify(i)})`);
  expect(JSON.stringify(cam0) === JSON.stringify(await page.evaluate(() => [game.view.cam.x, game.view.cam.y])), 'the map stays put');
  expect(/4 → 7 tiles £/.test(await panel()) && /new pieces of track/.test(await panel()), `with the price (${await panel()})`);
  await page.waitForTimeout(300); await shot('-ghost');
  const cash = i.cash; await page.tap('#trains [data-act="endsBuild"]'); await settle(page);
  i = await info(); expect(i.len === 7 && i.cash < cash, `built (${JSON.stringify(i)})`);
  await page.evaluate(([x, y]) => game.world.map.setFlags(x + 7, y, 0x8000), [at.sx, at.y]); await finger(1, 1);
  i = await info(); expect(i.plan === 7 && i.stop === 'built' && /A building stands there/.test(await panel()), `a house stops it (${await panel()})`);
  await shot('-stop'); await page.tap('#trains [data-act="endsCancel"]'); await page.waitForTimeout(300);
  // the mouse: the near end two tiles in
  { const { h, vis } = await info(), [x, y] = h[0]; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 32 * vis, y + 16 * vis, { steps: 6 }); await page.mouse.up(); await frames(page); }
  i = await info(); expect(i.plan === 5 && /7 → 5 tiles £[\d,]+ back/.test(await panel()), `the mouse makes it shorter (${await panel()})`);
  await page.mouse.click(...await page.evaluate(() => { const r = document.querySelector('#trains [data-act="endsBuild"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })); await settle(page);
  i = await info(); expect(i.len === 5 && i.x === at.sx + 2, `five tiles (${JSON.stringify(i)})`);
  const undone = await page.evaluate(id => { const b = game.world.builder, s = game.world.stations.list.get(id); b.undo(); const a = s.len; b.undo(); return [a, s.len, !!game.world.track.bitsAt(s.x + 4, s.y)]; }, at.id);
  expect(JSON.stringify(undone) === '[7,4,false]', `undo takes it back with its track (${undone})`);
  await page.evaluate(() => game.trains.open(null)); await settle(page); await shot();

  // ---- 2, 5 and 8 tiles, made from 4 by their ends: on the flat, on a bank, in a cutting ----
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, x = 60, y = 300;
    for (let j = -20; j <= 60; j++) for (let i = -20; i <= 80; i++) { m.setCorner(x + i, y + j, 6); if (i < 80 && j < 60) { m.setGround(x + i, y + j, 0); m.setFlags(x + i, y + j, 0); } }
    [6, 4, 8].forEach((lvl, r) => {
      const Y = y + r * 11; for (let i = -4; i <= 50; i++) for (let j = -5; j <= 6; j++) if (j !== 0 && j !== 1) m.setCorner(x + i, Y + j, lvl);
      layPath(w.track, { x, y: Y, side: 2, h: 0, z: 24 }, '44S');
      [2, 5, 8].forEach((n, k) => { const s = w.stations.add(x + 7 + k * 11, Y, 4, 'station', true); if (n !== 4) w.builder.resize(s.id, 1, n); });
    });
    const c = game.view.cam; c.lookAtTile(x + 20, y + 11, 1); c.y -= 48; c.clamp(); c.moved = true;
  });
  await settle(page);
  const made = await page.evaluate(() => [...game.world.stations.list.values()].slice(1).map(s => `${s.len}:${game.world.stations.building(s)?.tiles.length}`).join(' '));
  expect(made === '2:1 5:3 8:5 2:1 5:3 8:5 2:1 5:3 8:5', `lengths and buildings (${made})`);
  await shot('-lengths');
}
