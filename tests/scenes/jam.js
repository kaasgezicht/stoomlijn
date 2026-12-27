// Out of a jam by hand (V13, PLAN §92), by touch on a phone: a train at a red signal before a loop, the other one stands in the loop. The Reverse
// button brakes and turns; "Drive it out" in the list of trains; "Pass this signal" shows only when a signal holds the train, and takes it into the free
// track on sight. Then a phone on its side, a narrow one, and a computer with keys.
export const wander = true;
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await page.waitForTimeout(260); await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(15000);
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 }); m.sites.industries.length = m.sites.villages.length = 0;
    for (let y = 40; y <= 100; y++) for (let x = 10; x <= 230; x++) { m.setCorner(x, y, 5); if (Math.abs(y - 60) < 22) { m.setFlags(x, y, 0); m.setGround(x, y, 0); } }
    layPath(w.track, { x: 20, y: 60, side: 2, h: 0, z: 20 }, '100S'); layPath(w.track, { x: 60, y: 60, side: 2, h: 0, z: 20 }, 'R 7S L 14S L 7S R');
    const d = w.stations.addDepot(20, 60), e = w.stations.addDepot(119, 60); w.signals.add(58, 60, 0, 0, 'block'); w.signals.add(80, 60, 0, 2, 'block'); w.signals.add(36, 60, 0, 0, 'block');
    const D = w.driving, go = (t, x, dir) => { D.take(t); D.set(t, 'reg', 3); for (let i = 0; i < 3000 && (dir > 0 ? t.path.at(-1).x < x : t.path.at(-1).x > x); i++) w.step(); D.set(t, 'reg', 0); D.set(t, 'brake', 3); for (let i = 0; i < 90; i++) w.step(); D.give(t); };
    window.O = w.trains.buy(e.id, 'mixed', ['coach', 'coach']).id; go(w.trains.list.get(O), 76, -1); w.trains.list.get(O).hold = true;
    window.T = w.trains.buy(d.id, 'mixed', ['coach', 'coach']).id; window.tr = () => game.world.trains.list.get(T); for (let i = 0; i < 1500; i++) w.step();
    window.run = (n, f = () => false) => { for (let i = 0; i < n && !f(); i++) game.world.step(); };
  });
  expect(await page.evaluate(() => tr().atRed && tr().path.at(-1).x === 58), 'one train waits at red before the loop');
  // the list says so, and offers to drive it out
  await page.evaluate(() => run(2200)); await page.evaluate(() => { game.world.stuck.look(); game.trains.open('list'); }); await settle(page);
  expect(await page.evaluate(() => game.world.stuck.list.length === 1), 'an alert'); await shot('-list');
  await page.evaluate(() => game.trains.open('train', T)); await frames(page); expect(/Drive it out/.test(await page.locator('#trains [data-act="drive"]').innerText()), 'its panel says "Drive it out"'); await page.evaluate(() => game.trains.open('list')); await frames(page);
  await page.tap('#trains [data-driveout]'); await settle(page); expect(await page.evaluate(() => !!game.cab.id && !document.getElementById('cab').hidden), 'straight into the cab');
  await page.evaluate(() => { game.cab.giveBack(); game.world.trains.list.get(O).hold = true; run(30); game.cab.take(T); }); await settle(page);
  const st = () => page.evaluate(() => ({ ...tr().drive, flip: tr().flip, x: tr().path.at(-1).x, y: tr().path.at(-1).y, kmh: game.world.trains.speedKmh(tr()), pass: !document.querySelector('#cab [data-cab="pass"]').hidden, key: tr().drive.pass, say: document.querySelector('#cab .say').innerText, rev: document.querySelector('#cab [data-cab="reverse"]').innerText }));
  const fits = () => page.evaluate(() => [...document.querySelectorAll('#cab button:not([hidden]), #cab .slot, #cab .dial')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.top < 0 || r.height < 44 || (e.closest('.big') && e.scrollWidth > e.clientWidth + 1); }).map(e => e.dataset.cab || e.className).concat(document.documentElement.scrollWidth > innerWidth ? ['page'] : []));
  let s = await st(); expect(s.pass && /Held by a signal/.test(s.say) && /Reverse/.test(s.rev) && /forwards/.test(s.rev), `held by the signal: both buttons, by name, and it says so (${JSON.stringify(s)})`); expect(!(await fits()).length, `they fit (${await fits()})`); await shot('');
  await page.setViewportSize({ width: 360, height: 740 }); await settle(page); expect(!(await fits()).length, `on a narrow phone too (${await fits()})`); await shot('-narrow'); await page.setViewportSize({ width: 844, height: 390 }); await settle(page); expect(!(await fits()).length, `and on its side (${await fits()})`); await shot('-side'); await page.setViewportSize({ width: 390, height: 844 }); await settle(page);

  // past it, to the free track
  await page.tap('#cab [data-cab="right"]'); await page.tap('#cab [data-cab="pass"]'); await page.waitForTimeout(260); s = await st(); expect(!s.pass && s.key && s.reg > 0 && /Passing the signal/.test(s.say), `one tap passes it (${JSON.stringify(s)})`);
  await page.evaluate(() => run(400, () => tr().path.at(-1).x > 64)); await settle(page); s = await st(); expect(s.sight && s.y > 60 && s.kmh <= 15.1 && /On sight/.test(s.say), `on sight into the loop (${JSON.stringify(s)})`); await shot('-sight');
  await page.evaluate(() => run(400, () => tr().path.at(-1).x > 72)); await page.tap('#cab [data-cab="reverse"]'); await page.waitForTimeout(260); s = await st(); expect(s.turn && !s.flip && /Stopping to reverse/.test(s.say), `Reverse on the move: it stops first (${JSON.stringify(s)})`); await shot('-turning');
  await page.evaluate(() => run(200, () => tr().flip)); await page.waitForTimeout(260); s = await st(); expect(s.flip && !s.turn && /backwards/.test(s.rev), 'then it goes the other way');
  await page.tap('#cab [data-cab="reverse"]'); expect(!(await st()).flip, 'and back at once when standing');
  await page.evaluate(() => { const w = game.world, o = w.trains.list.get(O); o.hold = false; run(900, () => o.path.at(-1).x < 50); }); expect(await page.evaluate(() => game.world.trains.list.get(O).path.at(-1).x < 50), 'the other train is out of the loop: the jam is over');
  // a computer, with keys
  await page.setViewportSize({ width: 1280, height: 800 }); await page.evaluate(() => { game.world.driving.set(tr(), 'reg', 2); run(20); }); await page.keyboard.press('r'); expect((await st()).turn, 'R on the move'); await page.keyboard.press('r'); expect(!(await st()).turn, 'R again: not after all'); await settle(page); await shot('-wide');
}
