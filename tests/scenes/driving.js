// Driving a train by hand (V4, PLAN §67), by touch on a phone: Drive in its panel opens the cab; the steam lever sets it off, the
// next switch is chosen, the brake stops it at the next station's platform, people get off and on, the fares are paid;
// backwards, the safety brake, handing back. Then a phone on its side, and a computer with keys.
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(15000);
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
    m.sites.industries.length = 0; m.sites.villages.length = 0;
    for (let y = 40; y <= 100; y++) for (let x = 10; x <= 230; x++) { m.setCorner(x, y, 5); if (Math.abs(y - 60) < 22) { m.setFlags(x, y, 0); m.setGround(x, y, 0); } }
    layPath(w.track, { x: 20, y: 60, side: 2, h: 0, z: 20 }, '150S'); layPath(w.track, { x: 62, y: 60, side: 2, h: 0, z: 20 }, 'R 7S L 30S'); const d = w.stations.addDepot(20, 60);
    window.A = w.stations.add(32, 60, 6).id; window.B = w.stations.add(92, 60, 6).id; window.T = w.trains.buy(d.id, 'mixed', ['coach', 'coach', 'first']).id;
    w.orders.set(w.trains.list.get(T), [{ id: A, mode: 'auto' }, { id: B, mode: 'auto' }]);
    for (let i = 0; i < 900 && w.trains.list.get(T).station !== A; i++) w.step();
    w.passengers.riders.set(T, [{ n: 60, f: 10, from: A, t: w.tick, stops: 1, to: null }]); while (w.trains.list.get(T).wait > 1) w.step();
    window.tr = () => game.world.trains.list.get(T); window.paid = () => w.money.trains.get(T)?.year.income || 0; window.P0 = paid();
    game.trains.open('train', T);
  });
  await frames(page); await shot('-panel');
  const lever = (k, f) => page.evaluate(([k, f]) => { const r = document.querySelector(`#cab [data-lever="${k}"] .slot`).getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 12 - (r.height - 24) * f]; }, [k, f]);
  const pull = async (k, f) => page.touchscreen.tap(...await lever(k, f)), state = () => page.evaluate(() => ({ ...tr().drive, v: game.world.trains.speedKmh(tr()), say: document.querySelector('#cab .say').innerText, ahead: document.querySelector('#cab .ahead').innerText, x: tr().path.at(-1).x }));
  const inView = () => page.evaluate(() => { const out = [], big = []; for (const e of document.querySelectorAll('#cab button:not([hidden]), #cab .slot, #cab .dial')) { const r = e.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.top < 0) out.push(e.className); if (e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 40) big.push(e.dataset.cab); } const z = document.querySelector('#zoom').getBoundingClientRect(), c = document.getElementById('cab').getBoundingClientRect(); return { out, small: big, zoom: z.bottom <= c.top || z.left >= c.right, wide: [...document.querySelectorAll('#cab .desk, #cab p')].some(e => e.scrollWidth > e.clientWidth + 1) }; });

  // off it goes
  await page.tap('#trains [data-act="drive"]'); await frames(page); expect(await page.evaluate(() => game.cab.id === T && document.getElementById('build').offsetHeight === 0 && document.querySelector('#trains .panel').hidden), 'Drive opens the cab instead of the build bar');
  let fit = await inView(); expect(!fit.out.length && !fit.small.length && fit.zoom && !fit.wide, `the cab fits a phone (${JSON.stringify(fit)})`);
  await page.setViewportSize({ width: 360, height: 740 }); await frames(page); fit = await inView(); expect(!fit.out.length && !fit.wide, `and a narrow one (${JSON.stringify(fit)})`); await page.setViewportSize({ width: 390, height: 844 }); await frames(page);
  await page.evaluate(() => game.setSpeed(1)); await pull('reg', 1); let s = await state(); expect(s.reg === 4 && s.brake === 0, `the steam lever by touch (${JSON.stringify(s)})`);
  await page.waitForFunction(() => game.world.trains.speedKmh(tr()) > 45); await page.evaluate(() => game.setSpeed(0));
  expect(await page.evaluate(() => { const cam = game.view.cam, h = tr().path.at(-1); return Math.abs((h.x - h.y) * 16 - cam.x) < 90; }), 'the view follows');

  // the way at the switch: right, then straight on again
  const way = () => page.evaluate(() => game.world.driving.look(tr()).sw?.dir); await page.waitForTimeout(250);
  await page.tap('#cab [data-cab="right"]'); expect(await way() === 1, 'to the right at the next switch'); await settle(page); await shot('-switch'); await page.tap('#cab [data-cab="ahead"]'); expect(await way() === 0, 'straight on after all');

  // brake for the platform, by hand
  await page.evaluate(() => game.setSpeed(1)); await page.waitForFunction(() => { const D = game.world.driving, o = D.look(tr()).station; return o?.id === B && o.at < D.brakingTiles(tr()) + 4; }, null, { polling: 'raf', timeout: 30000 });
  await page.evaluate(() => game.setSpeed(0)); await page.waitForTimeout(250); await frames(page); s = await state(); expect(/Brake now/.test(s.say), `it says when to brake (${s.say})`); await shot('-brake'); await page.evaluate(() => game.setSpeed(1));
  await pull('brake', 1); await page.waitForFunction(() => tr().wait > 0 && tr().station === B, null, { timeout: 15000 }); await page.evaluate(() => game.setSpeed(0)); await page.waitForTimeout(250); await settle(page); s = await state();
  expect(/getting off/.test(s.say) && s.v === 0, `people get off and on (${s.say})`); expect(await page.evaluate(() => paid() > P0), 'and the fares are paid'); await shot('');

  // backwards, and into the end of the track: the safety brake
  const go = (n, f = 'false') => page.evaluate(([n, f]) => { const until = new Function(`return ${f}`); for (let i = 0; i < n && !until(); i++) game.world.step(); }, [n, f]);
  await go(600, 'tr().wait === 0'); await page.waitForTimeout(250); await page.tap('#cab [data-cab="reverse"]'); expect(await page.evaluate(() => tr().flip), 'backwards'); await page.tap('#cab [data-cab="reverse"]');
  await pull('reg', 1); await go(4000, 'tr().drive.guard === "end" && tr().v > 0 && tr().v < 8'); await page.waitForTimeout(250); await settle(page); s = await state(); expect(/End of the track/.test(s.say), `the safety brake at the end (${s.say})`); await shot('-end');

  // a phone on its side
  await page.setViewportSize({ width: 844, height: 390 }); await settle(page); fit = await inView(); expect(!fit.out.length && !fit.small.length && fit.zoom && !fit.wide, `it fits a phone on its side (${JSON.stringify(fit)})`); await shot('-side');

  // a computer, keys, night
  await page.setViewportSize({ width: 1280, height: 800 }); await frames(page);
  await page.keyboard.press('s'); s = await state(); expect(s.reg === 3, 'S: less steam'); for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown'); s = await state(); expect(s.reg === 0 && s.brake === 2, `then the brake (${JSON.stringify(s)})`);
  await go(400, 'tr().v === 0'); await page.keyboard.press('r'); expect(await page.evaluate(() => tr().flip), 'R: backwards'); await page.keyboard.press('w'); await page.keyboard.press('w'); await page.keyboard.press('w'); await go(60); await page.waitForTimeout(250); await settle(page); await shot('-wide');
  const kept = await page.evaluate(async () => { const { World } = await import('./sim/world.js'), w = World.fromSave(JSON.parse(JSON.stringify(game.world.toSave())), game.world.map); return JSON.stringify(w.driving.current?.drive) === JSON.stringify(tr().drive); }); expect(kept, 'a save holds it');
  await page.keyboard.press('Escape'); await frames(page); expect(await page.evaluate(() => !tr().drive && document.getElementById('cab').hidden && document.getElementById('build').offsetHeight > 0), 'Escape hands back');
}
