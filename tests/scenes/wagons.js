// The coach and the wagons in the detailed style (PLAN §74): the sheet of all stock in the finer sprites, side on and at an angle (main), trains
// at 4x (-coaches, -goods: loaded, -works), at 2x (-2x), 1x (-1x), by night (-night), and wagons turning in the store on a
// phone (-store). Checks that nothing is left coarse at 2x and 4x, that the wheels turn, loads show, and one is added by touch.
export const wander = true;
export const query = '?seed=7&map=256&speed=0&hour=12';
export const device = { viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !game.atlas.close.info().fineWanted; }, null, { timeout: 25000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000);
  await page.addStyleTag({ content: '#note, #toasts, #build { display: none !important; }' });
  const made = await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 900000; Object.assign(w.stores.have, { iron: 5000, coal: 2000 }); m.sites.villages.length = 0; m.sites.industries.length = 0; for (const k of ['tank', 'mixed', 'goods', 'heavy', 'express', 's36']) w.roster.owned.add(k);
    for (let y = 20; y <= 130; y++) for (let x = 20; x <= 130; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    const { oldTrain } = await import('./tests/sim/oldworks.js'), put = (y, k, cars) => { layPath(w.track, { x: 40, y, side: 2, h: 0, z: 20 }, '40S'); const d = w.stations.addDepot(40, y), b = cars[0] === 'works' ? oldTrain(w, d.id) : w.trains.buy(d.id, k, cars), t = w.trains.list.get(b.id); if (!t) return b.why; for (let i = 0; i < 4000 && t.odo < 24; i++) w.step(); t.v = 0; t.hold = true; return t; };
    const a = [put(60, 'mixed', ['coach', 'coach', 'coach', 'coach']), put(63, 's36', ['coach', 'coach', 'coach', 'coach'])], g = [put(80, 'goods', ['longTimber', 'longTimber', 'bigHopper', 'bigHopper']), put(83, 'heavy', ['bigHopper', 'bigHopper', 'longTimber', 'longTimber'])], r = [put(100, 'tank', ['works'])];
    const full = (t, l) => w.gantry.loads.set(t.id, l); full(g[0], [{ k: 'wood', t: 20 }, { k: 'wood', t: 40 }, { k: 'coal', t: 20 }, { k: 'coal', t: 40 }]); full(g[1], [{ k: 'iron', t: 12 }, { k: 'iron', t: 26 }, { k: null, t: 0 }, { k: null, t: 0 }]);
    layPath(w.track, { x: 40, y: 50, side: 2, h: 0, z: 20 }, '18S'); window.FREE = w.stations.addDepot(40, 50).id; window.T = { a, g, r };
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.clamp(); c.moved = true; };
    return [...a, ...g, ...r].map(t => (typeof t === 'string' ? t : { x: t.path.at(-1).x, n: t.wagons.length }));
  });
  expect(made.every(t => t.n), `trains (${JSON.stringify(made)})`); const hx = made[0].x;
  const view = async (x, y, z) => { await page.evaluate(q => look(...q), [x, y, z]); await settle(page); await page.waitForTimeout(200); await settle(page); };
  const coarse = () => page.evaluate(() => game.view.extra.filter(s => !s.fine && !s.made && s.spr.w > 20).length), n4 = () => page.evaluate(() => game.view.extra.filter(s => s.made).length);
  await view(hx - 8, 61, -1); expect(await n4() >= 7 && await coarse() === 0, `coaches made for 4x (${await n4()}, coarse ${await coarse()})`); await shot('-coaches');
  // the wheels turn with the train, everything else stays
  const roll = await page.evaluate(async () => { const tick = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), S = game.view.extra.filter(s => s.gear && s.made), one = () => JSON.stringify(S.map(s => s.gear().map(p => [p.x0, p.f(p.x0 + 1.3, 2.9)]))); await tick(); const a = one(); T.a[0].odo += 0.05; await tick(); const Q = game.view.extra.filter(s => s.gear && s.made), b = JSON.stringify(Q.map(s => s.gear().map(p => [p.x0, p.f(p.x0 + 1.3, 2.9)]))); return a !== b; });
  expect(roll, 'its wheels turn');
  await page.evaluate(() => { game.hour = 22; }); await view(hx - 8, 61, -1); await shot('-night'); await page.evaluate(() => { game.hour = 12; });
  await view(hx - 8, 81, -1); expect(await n4() >= 9 && await coarse() === 0, `goods wagons and what is in them (${await n4()})`); await shot('-goods');
  await view(made.at(-1).x - 6, 97, -1); expect(await coarse() === 0, 'the works wagon'); await shot('-works');
  await view(hx - 9, 77, 0); expect(await coarse() === 0, 'nothing coarse at 2x'); await shot('-2x'); await view(hx - 8, 78, 1); await shot('-1x');

  await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => game.trains.open('store', FREE)); await frames(page);
  for (const k of ['coach', 'bigHopper']) { await page.tap(`#trains [data-add="${k}"]`); await page.waitForFunction(q => { const c = document.querySelector(`#trains canvas[data-turn="${q}"]`); return c?.dataset.k && c.width >= 100; }, k); await page.evaluate(q => document.querySelector(`#trains canvas[data-turn="${q}"]`).scrollIntoView({ block: 'center' }), k); await page.waitForTimeout(500); await shot(`-store-${k}`); }
  await page.evaluate(() => game.trains.open(null));

  // the sheet: all engines and wagons, side on and at an angle, two pixels a unit
  await page.setViewportSize({ width: 2800, height: 1240 });
  const n = await page.evaluate(async () => {
    const { Frame } = await import('./render/frame.js'), { STOCK } = await import('./sim/data.js'), { stockParts, putParts, fineParts } = await import('./ui/portrait.js'), kinds = [...Object.keys(STOCK.locos), ...Object.keys(STOCK.wagons)], parts = kinds.flatMap(k => [stockParts(k), stockParts(k, 0)]);
    for (let i = 0; i < 1500 && !parts.map(p => fineParts(p)).every(Boolean); i++) await new Promise(r => setTimeout(r, 20)); if (!parts.every(p => fineParts(p))) return -1;
    const f = new Frame(1400, 620); f.clear(0xff4f8a52); kinds.forEach((k, i) => { const cx = 62 + (i % 3) * 232, cy = 28 + Math.floor(i / 3) * 43; putParts(f, stockParts(k), cx, cy, 2); putParts(f, stockParts(k, 0), cx + 112, cy, 2); });
    const c = document.createElement('canvas'); c.width = 1400; c.height = 620; f.present(c.getContext('2d')); c.style.cssText = 'position:fixed;inset:0;z-index:999;width:2800px;height:1240px;image-rendering:pixelated'; document.body.append(c); return kinds.length;
  });
  expect(n === 14, `all ${n} kinds in the finer style`); await shot();
}
