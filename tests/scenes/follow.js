// Trains at their new pace (PLAN §63), followed by touch: a train at full speed four moments a step apart, with the camera on
// it, no ring round its engine, smoke behind it; its panel tells honest km/h while the ground goes by four times as fast.
export const wander = true;
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 }); m.sites.villages.length = 0; m.sites.industries.length = 0;
    for (let y = 40; y <= 90; y++) for (let x = 10; x <= 230; x++) { m.setCorner(x, y, 5); if (Math.abs(y - 60) < 4) m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    layPath(w.track, { x: 20, y: 60, side: 2, h: 0, z: 20 }, '200S'); const d = w.stations.addDepot(20, 60);
    for (const l of ['mixed']) window.T = w.trains.buy(d.id, l, ['coach', 'coach', 'coach']).id;
    game.view.cam.lookAtTile(24, 60, 1); game.trains.open('train', T);
  });
  await frames(page); await page.tap('#trains [data-act="follow"]');
  await page.evaluate(() => { game.setSpeed(1); }); await page.waitForFunction(() => game.world.trains.speedKmh(game.world.trains.list.get(T)) > 85, null, { timeout: 30000 });
  const run = await page.evaluate(async () => {
    const t = game.world.trains.list.get(T), g = document.getElementById('game'), sheet = document.createElement('canvas'), W = 420, H = 190, { carsOf } = await import('./render/trains.js'), { toScreen } = await import('./render/ghost.js');
    sheet.id = 'sheet'; sheet.width = W * 2; sheet.height = H * 2; sheet.style.cssText = 'position:fixed;left:0;top:0;width:844px;height:382px;z-index:99;image-rendering:pixelated;display:none'; document.body.append(sheet);
    const c = sheet.getContext('2d'), off = [], tick0 = game.world.tick, x0 = t.odo;
    for (let i = 0; i < 4; i++) {
      await new Promise(r => setTimeout(r, 130)); await new Promise(r => requestAnimationFrame(r));
      c.drawImage(g, (g.width - W) / 2, (g.height - H) / 2, W, H, (i % 2) * W, (i >> 1) * H, W, H);
      const l = carsOf(game.world, t).find(q => q.loco), [x] = toScreen(game.view.cam, l.X, l.Y, l.Z); off.push(Math.round(x - game.view.cam.W / 2));
    }
    const kmh = game.world.trains.speedKmh(t); game.setSpeed(0);
    return { off, kmh, says: document.querySelector('#trains .state b').innerText, ground: (t.odo - x0) * 16 / ((game.world.tick - tick0) / 10) * 3.6 };
  });
  expect(run.off.every(o => Math.abs(o) < 40), `the camera stays on it (${run.off} pixels off the middle)`);
  expect(Math.abs(parseFloat(run.says) - run.kmh) < 8 && run.ground > run.kmh * 3.5 && run.ground < run.kmh * 4.5, `the panel says ${run.says}, the ground goes by at ${Math.round(run.ground)}`);
  await shot('-panel'); await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; }); await shot();
}
