// Driving with another train on the way (PLAN §121), on a phone: before the switch the way with a train on it is marked and the train named (cabtraffic);
// past the switch, stopped behind it, the cab says that the other track is free and lights Reverse (-back); then back over the switch and past it (-past).
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await page.waitForTimeout(300); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
    m.sites.industries.length = 0; m.sites.villages.length = 0;
    for (let y = 40; y <= 100; y++) for (let x = 10; x <= 230; x++) { m.setCorner(x, y, 5); if (Math.abs(y - 60) < 22) { m.setFlags(x, y, 0); m.setGround(x, y, 0); } }
    layPath(w.track, { x: 20, y: 60, side: 2, h: 0, z: 20 }, '100S'); layPath(w.track, { x: 62, y: 60, side: 2, h: 0, z: 20 }, 'R 3S L 20S L 3S R'); const d = w.stations.addDepot(20, 60), e = w.stations.addDepot(119, 60), D = w.driving;
    const b = w.trains.buy(e.id, 'terrier', ['coach']); D.take(b); for (let i = 0; i < 6000 && b.path.at(-1).x > 66; i++) { D.set(b, 'reg', b.v > 2 ? 0 : 1); w.step(); } b.v = 0; D.give(b); b.hold = true;
    window.tr = w.trains.buy(d.id, 'tank', ['coach']); window.B = b; D.take(tr); for (let i = 0; i < 6000 && !(D.look(tr).sw?.at < 5); i++) { D.set(tr, 'reg', tr.v > 4 ? 0 : 2); w.step(); } tr.v = 0; D.give(tr);
    window.go = (n, f) => { let i = 0; for (; i < n && !f(); i++) w.step(); return i; }; game.trains.open('train', tr.id);
  });
  await frames(page); await page.tap('#trains [data-act="drive"]'); await settle(page);
  const marks = () => page.evaluate(() => ['left', 'ahead', 'right'].filter(k => document.querySelector(`#cab [data-cab="${k}"]`).classList.contains('taken')).join()), say = () => page.textContent('#cab .say');
  expect(await marks() === 'ahead', `the way with the train is marked (${await marks()})`); await shot('');
  await page.evaluate(() => { game.world.driving.set(tr, 'reg', 3); go(2500, () => tr.v === 0 && tr.path.at(-1).x > 62); }); await settle(page);
  expect(/other track is free/.test(await say()), `past the switch it says what is free (${await say()})`); expect(await page.evaluate(() => document.querySelector('#cab [data-cab="reverse"]').classList.contains('on')), 'Reverse is lit'); await shot('-back');
  await page.tap('#cab [data-cab="reverse"]'); await page.evaluate(() => { const D = game.world.driving; D.set(tr, 'reg', 2); go(3000, () => tr.path.at(-1).x < 52); D.set(tr, 'reg', 0); D.set(tr, 'brake', 3); go(200, () => tr.v === 0); D.reverse(tr); }); await settle(page);
  await page.tap('#cab [data-cab="right"]'); await page.evaluate(() => { const D = game.world.driving; D.set(tr, 'brake', 0); D.set(tr, 'reg', 2); go(3000, () => tr.path.at(-1).x > 70); }); await settle(page);
  expect(await page.evaluate(() => tr.path.at(-1).x > 69 && tr.path.at(-1).y !== 60), 'on the other track it gets past'); await shot('-past');
}
