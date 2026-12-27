// The depot's store, the engine shed, the rescue and the track office (PLAN §48). Main picture: a failed engine with the
// crew's trolley beside it, an engine shed and a plain depot. -depot, -store, -upgrades: the panels by mouse. -office: on a
// phone, by touch, the conditions, and a repair train that goes by itself. -shed: the shed close by, both ways round.
export const wander = true;
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const look = (page, x, y, zoom) => page.evaluate(([x, y, z]) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= 40; c.clamp(); c.moved = true; }, [x, y, zoom]);
const spot = (page, x, y) => page.evaluate(async ([x, y]) => { const { toScreen } = await import('./render/ghost.js'), c = game.view.cam, r = document.getElementById('game').getBoundingClientRect(), [a, b] = toScreen(c, (x + 0.5) * 16, (y + 0.5) * 16, 40); return [r.x + a * r.width / c.W, r.y + b * r.height / c.H]; }, [x, y]);
const middle = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
const text = page => page.evaluate(() => document.querySelector('#trains .panel').innerText);

export async function run(page, { shot, expect }) {
  const ids = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0; w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, wood: 900, coal: 300 });
    for (let y = 20; y <= 110; y++) for (let x = 20; x <= 110; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    layPath(w.track, { x: 40, y: 60, side: 2, h: 0, z: 20 }, '50S'); layPath(w.track, { x: 44, y: 50, side: 3, h: 2, z: 20 }, '6S');
    const d = w.stations.addDepot(40, 60), e = w.stations.addDepot(44, 50); return { d: d.id, e: e.id, why: d.why || e.why };
  });
  expect(!ids.why, `two depots (${ids.why})`); await page.addStyleTag({ content: '#note { display: none !important; }' });
  await look(page, 44, 58, 1); await settle(page);

  // by mouse: tap the depot, Store, Upgrades, the engine shed
  await page.mouse.click(...await spot(page, 40, 60)); await frames(page); expect(/plain depot/.test(await text(page)) && /No train is in/.test(await text(page)), `a tap opens the depot (${await text(page)})`); await shot('-depot');
  await page.click('#trains [data-act="store"]'); await frames(page); expect(/Tank engine/.test(await text(page)), 'the store starts with trains'); await shot('-store');
  await page.click('#trains [data-act="buy"]'); await frames(page); const t = await page.evaluate(() => [...game.world.trains.list.keys()][0]); expect(t, 'a train bought in the store');
  await page.evaluate(id => game.trains.open('depot', id), ids.d); await frames(page); expect(/Train 1/.test(await text(page)), 'the depot shows the train in it');
  await page.click('#trains [data-act="store"]'); await page.click('#trains [data-tab="upgrades"]'); await frames(page);
  const up = await text(page); expect(/Engine shed/.test(up) && /Mend 300 pieces/.test(up), `the upgrades (${up})`); await shot('-upgrades');
  await page.click('#trains [data-act="buyShed"]'); await frames(page); expect(await page.evaluate(id => game.world.stations.depots.get(id).shed, ids.d) && /Built/.test(await text(page)), 'the engine shed is built');
  await page.click('#build [data-tool="depot"]'); await page.keyboard.press('Control+z'); await page.click('#build [data-tool="depot"]'); await frames(page); expect(!await page.evaluate(id => game.world.stations.depots.get(id).shed, ids.d), 'Undo takes it away');
  await page.evaluate(id => { game.trains.open('store', id); }, ids.d); await page.click('#trains [data-act="buyShed"]'); await frames(page);

  // an engine that fails, and the crew on its way and at work
  const f = await page.evaluate(id => { const w = game.world, tr = w.trains.list.get(id); for (let i = 0; i < 2000 && tr.path.at(-1).x < 58; i++) w.step(); tr.broke = 1; tr.rescue = { way: [], go: 0 }; for (let i = 0; i < 300 && !(tr.v === 0 && tr.rescue.go); i++) w.step();
    for (let i = 0; i < 90; i++) w.step(); w.stuck.look(); game.view.cam.moved = true; return { go: tr.rescue?.go, broke: tr.broke, way: tr.rescue?.way.length }; }, t);
  expect(f.way > 5, `the crew comes over the track (${JSON.stringify(f)})`);
  await page.evaluate(id => game.trains.open('train', id), t); await look(page, 48, 58, 1); await settle(page); await page.waitForTimeout(300); expect(/Failed: a crew comes/.test(await text(page)), `the panel says so (${await text(page)})`); await shot('-coming');
  await page.evaluate(id => { const w = game.world, tr = w.trains.list.get(id); while (tr.broke > 200) w.step(); game.view.cam.moved = true; }, t);
  await look(page, 51, 58, 0); await settle(page); await page.waitForTimeout(300); expect(/The crew mends it/.test(await text(page)), 'then at work'); await shot();
  await page.evaluate(() => game.trains.open('list')); await page.waitForTimeout(300); expect(/has failed on the line/.test(await text(page)), 'the list of trains warns'); await page.evaluate(() => game.trains.open(null));
  await page.evaluate(id => game.world.stations.addShed(id), ids.e); await look(page, 42, 54, 0); await settle(page); await shot('-shed');

  // on a phone, by touch: the track office
  await page.setViewportSize({ width: 390, height: 780 });
  const rt = await page.evaluate(async e => { const w = game.world, { TRACK } = await import('./sim/data.js'); w.office.mended = 300; for (let x = 62; x < 82; x++) w.wear.set(w.trains.key(x, 60, 0), 0.75 * TRACK.life); w.trains.sell(1); for (const id of [...w.trains.list.keys()]) { w.trains.list.delete(id); } w.trains.refreshOcc(); return w.trains.buy(e, 'tank', ['works']).id; }, ids.d);
  expect(rt, 'a repair train'); await page.evaluate(id => { game.world.trains.list.get(id).hold = true; game.trains.open('depot', game.world.trains.inDepot(game.world.trains.list.get(id)).id); }, rt); await frames(page);
  const tap = async sel => { await page.touchscreen.tap(...await middle(page, sel)); await page.waitForTimeout(80); };
  await tap('#trains [data-act="store"]'); await tap('#trains [data-tab="upgrades"]'); await shot('-phone'); await tap('#trains [data-act="buyOffice"]'); expect(await page.evaluate(() => game.world.office.built), 'the track office is bought by touch');
  await tap('#trains [data-set="stage:2"]'); await tap('#trains [data-set="least:10"]'); await tap('#trains [data-set="keep:50"]');
  const set = await page.evaluate(() => { const o = game.world.office; for (let i = 0; i < 60; i++) game.world.step(); return [o.stage, o.least, o.keep, [...game.world.trains.list.values()][0].job.size].join(); });
  expect(set === '2,10,50,20', `the conditions, and the train goes by itself (${set})`); await page.waitForTimeout(300); expect(/Sent by the office: train/.test(await text(page)), await text(page)); await shot('-office');
  await page.evaluate(id => game.trains.open('repair', id), rt); await frames(page); await tap('#trains [data-act="gang"]'); expect(await page.evaluate(id => game.world.trains.list.get(id).gang, rt) === false, 'a train can be kept out of it');
}
