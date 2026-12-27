// Track wear scene (PLAN §26.6): the four stages of worn track side by side (-stages); the repair
// engine in the store (-store) and bought there, its panel (-train), its Repair panel, track selected by dragging over it (a tap takes a piece off
// again), the coloured lines (-panel); then the train at work (-work); without iron it waits.
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  const at = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), { TRACK } = await import('./sim/data.js'), w = game.world, m = w.map;
    let best = null;
    for (let y = 40; y < m.h - 80; y += 4) for (let x = 40; x < m.w - 100; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < 12 && ok; j++) for (let i = 0; i < 44; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    if (!best) return { why: 'no flat place' };
    const { x, y, hi } = best;
    for (let j = 0; j <= 12; j++) for (let i = 0; i <= 44; i++) m.setCorner(x + i, y + j, hi);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 44; i++) m.setFlags(x + i, y + j, 0);
    w.money.cash = 1e6; w.stores.have.iron = 1000;
    layPath(w.track, { x: x + 1, y: y + 5, side: 2, h: 0, z: hi * 4 }, '40S');
    const d = w.stations.addDepot(x + 1, y + 5), life = TRACK.life;
    [0, 0.55, 0.75, 0.95].forEach((v, k) => { for (let i = 0; i < 5; i++) w.wear.set(w.trains.key(x + 14 + k * 5 + i, y + 5, 0), Math.max(v, 0.03) * life); });
    const cam = game.view.cam; cam.lookAtTile(x + 23, y + 5, 1); cam.y -= hi * 8; cam.clamp(); cam.moved = true;
    return { x, y: y + 5, d: d.id, why: d.why };
  });
  expect(!at.why, `track and a depot (${at.why})`);
  await settle(page); await shot('-stages');
  await page.evaluate(d => game.trains.open('store', d), at.d);
  await page.click('#trains [data-loco="crane"]'); expect(!await page.$('#trains [data-add]') && /takes no wagons/.test(await page.textContent('#trains .panel')), 'no wagons to add'); await page.waitForTimeout(700); await shot('-store'); await page.click('#trains [data-act="buy"]');
  expect((await page.$$eval('#trains .acts [data-act]', l => l.map(b => b.dataset.act)))[0] === 'repair' && !await page.$('#trains [data-act="orders"]') && !await page.$('#trains [data-act="change"]'), 'its panel opens with Repair, without Route or wagons'); await page.waitForTimeout(300); await shot('-train');
  await page.click('#trains [data-act="repair"]');
  const spot = i => page.evaluate(async ([x, y]) => { const { pieceLine } = await import('./render/wearline.js'), c = game.view.cam, k = innerWidth / c.W, [a, b] = pieceLine(game.world, c, game.world.trains.key(x, y, 0)); return [(a[0] + b[0]) / 2 * k, (a[1] + b[1]) / 2 * k]; }, [at.x + i, at.y]);
  const job = () => page.evaluate(() => [...game.world.trains.list.values()][0].job.size);
  const cam0 = await page.evaluate(() => [game.view.cam.x, game.view.cam.y]);
  await page.mouse.move(...await spot(19)); await page.mouse.down(); await page.mouse.move(...await spot(26), { steps: 3 }); await page.mouse.move(...await spot(33), { steps: 2 }); await page.mouse.up(); await frames(page);
  const n = await job(); expect(n >= 14 && n <= 15, `a quick drag selects the whole stretch (${n})`);
  expect(JSON.stringify(cam0) === JSON.stringify(await page.evaluate(() => [game.view.cam.x, game.view.cam.y])), 'and does not move the map');
  await page.mouse.click(...await spot(25)); await frames(page); expect(await job() === n - 1, 'a tap takes a piece off');
  await page.mouse.click(...await spot(25)); await frames(page); expect(await job() === n, 'and another puts it back');
  await page.waitForTimeout(300); await shot('-panel');
  const mid = await page.evaluate(() => { const w = game.world, tr = [...w.trains.list.values()][0]; for (let i = 0; i < 4000 && !(tr.job.size <= 10 && tr.mending > 3); i++) w.step(); return tr.job.size; });
  await page.waitForTimeout(400); await settle(page); expect(mid === 10 && /Mending/.test(await page.textContent('#trains .panel')), `at work (${mid} to go)`); await shot('-work');
  await page.evaluate(() => { game.world.stores.have.iron = 0; for (let i = 0; i < 30; i++) game.world.step(); }); await page.waitForTimeout(300);
  expect(/Waiting for iron/.test(await page.textContent('#trains .panel')), 'without iron it waits');
  const done = await page.evaluate(() => { const w = game.world, tr = [...w.trains.list.values()][0]; w.stores.have.iron = 100; for (let i = 0; i < 6000 && tr.job.size; i++) w.step(); w.orders.toDepot(tr); for (let i = 0; i < 6000 && !w.storage.has(tr); i++) w.step(); return { job: tr.job.size, worn: w.wear.stages.slice(1), home: w.storage.has(tr) }; });
  expect(done.job === 0 && done.home && done.worn.every(v => v === 0), `all mended, and home (${JSON.stringify(done)})`);
}
