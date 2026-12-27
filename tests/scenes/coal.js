// Coal is a resource (PLAN §125), on a phone (coaldesk: a desktop): the call for less than six months with its button that buys (main), the coal panel then
// (-panel), less than two (-two), none left and trains waiting: the message (-none), their alert in the list (-list), the train's own panel (-train), a train dry on
// the line with the crew on its way (-crew), the panel with coal open and the ways to the mine (-ways). Nothing is bought by itself.
export const query = '?seed=7&map=256&speed=0&hour=12&weather=fair&month=4';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
export const stages = true;
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  const why = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, [v, u] = m.sites.villages; m.sites.villages.length = 0; m.sites.villages.push(v, u);
    for (let y = 40; y <= 100; y++) for (let x = 20; x <= 130; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); } Object.assign(v, { name: 'Fenley', cx: 58, cy: 64 }); Object.assign(u, { name: 'Marbury', cx: 90, cy: 64 });
    w.lesson.stop(); w.money.cash = 60000; Object.assign(w.stores.have, { iron: 900 }); layPath(w.track, { x: 60, y: 70, side: 2, h: 0, z: 20 }, '34S');
    const d = w.stations.addDepot(60, 70), a = w.stations.add(67, 70, 4), b = w.stations.add(84, 70, 4); if (!d.id || !a.id || !b.id) return d.why || a.why || b.why;
    window.put = x => { const t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); w.orders.set(t, [{ id: a.id }, { id: b.id }]); steps(3000, () => t.path.at(-1).x >= x); return t.id; };
    window.steps = (n, f = () => false) => { let i = 0; for (; i < n && !f(); i++) w.step(); return i; }; window.look = (x, y, z, up) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y += up; c.clamp(); c.moved = true; };
    window.X = put(80); w.tick = 9000; w.stores.months = [0, 1, 2].map(m => ({ m, have: { wood: 1, iron: 1, coal: 1 }, ...Object.fromEntries(['in', 'out', 'bought', 'sold'].map(f => [f, { wood: 0, iron: 0, coal: f === 'out' ? 4 : 0 }])) })); return '';
  });
  expect(!why, `a line (${why})`); const phone = await page.evaluate(() => innerWidth < 600), note = () => page.innerText('#note'), wait = async n => { await page.waitForTimeout(n); await settle(page); }, bar = () => page.getAttribute('#hud [data-good="coal"]', 'class');
  const have = () => page.evaluate(() => ({ coal: game.world.stores.have.coal, cash: game.world.money.cash })), set = t => page.evaluate(t => { game.world.stores.have.coal = t; steps(10); }, t), clear = () => page.evaluate(() => { game.teller.clear(); document.getElementById('note').hidden = true; });
  const inside = s => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 30; }, s), money = () => page.innerText('#money');
  await page.evaluate(p => look(77, 70, 2, p ? -60 : 0), phone); await wait(300);

  // in time: less than six months
  expect(await bar() === '', 'no colour yet'); await set(18); await wait(400); const one = await note(); expect(/Coal for about 5 months/.test(one) && /Buy 50 t: £/.test(one), `told in time (${one})`); expect(await bar() === 'soon' && await inside('#note button'), 'orange in the bar, the button within reach'); await shot('');
  const a = await have(); await page.click('#note button'); await wait(200); const b = await have(); expect(Math.abs(b.coal - a.coal - 50) < 0.01 && b.cash < a.cash - 3000 && /Bought 50 t of coal/.test(await note()), `one tap buys (${JSON.stringify([a, b])}, ${await note()})`); expect(await bar() === '', 'and the colour is gone');
  // the panel, by a tap on the message
  await clear(); await set(68); await set(17); await wait(400); await page.click('#note', { position: { x: 30, y: 12 } }); await wait(300); const p1 = await money(); expect(/Lasts about 4 months/i.test(p1) && /Buy 10 t/.test(p1) && /Buy 50 t/.test(p1) && /later on/.test(p1), `the panel (${p1.slice(0, 400)})`); await shot('-panel');
  await page.click('#money [data-buycoal="10"]'); await wait(200); expect(Math.abs((await have()).coal - 27) < 0.01, 'ten tonnes from the panel'); await page.click('#money .close');
  await clear(); await set(5); await wait(400); expect(/about 1 month\. Without coal your trains stop/.test(await note()) && await bar() === 'low', `less than two (${await note()}, ${await bar()})`); await shot('-two');
  // none left: trains wait where coal will come
  await clear(); await set(0); await wait(400); expect(/No coal left/.test(await note()), `none left (${await note()})`); await shot('-none');
  await clear(); const cash = (await have()).cash; await page.evaluate(() => { const w = game.world, t = w.trains.get(X); t.coal = 0.3; window.Y = put(66); w.trains.get(Y).coal = 0.3; steps(9000, () => t.nocoal && w.trains.get(Y).nocoal); steps(60); }); await wait(400);
  expect(await page.evaluate(() => { const w = game.world; return w.stuck.list.length === 1 && w.stuck.list[0].kind === 'coal' && w.stuck.list[0].ids.length === 2; }), `both wait (${await page.evaluate(() => JSON.stringify([game.world.stuck.list, [...game.world.trains.list.values()].map(t => [t.id, t.nocoal, t.coal, t.station])]))})`);
  await clear(); await page.evaluate(() => game.trains.open('list')); await wait(300); const list = await page.innerText('#trains .panel'); expect(/Trains 1 and 2 stand still without coal/.test(list) && /Buy 50 t/.test(list) && /Waiting for coal/.test(list), `the alert (${list})`); await shot('-list');
  await page.evaluate(() => { game.trains.open('train', X); look(game.world.trains.get(X).path.at(-1).x, 70, 2, innerWidth < 600 ? -220 : 0); }); await wait(300); expect(/Waiting for coal/.test(await page.innerText('#trains .panel')) && await page.isVisible('#trains [data-act="sell"]'), 'its panel says so, and it can be sold there'); await shot('-train');
  await page.evaluate(() => { game.trains.open('list'); }); await wait(200); await page.click('#trains [data-buycoal]'); await page.evaluate(() => steps(100)); await wait(300); expect(await page.evaluate(() => !game.world.stuck.list.length && [...game.world.trains.list.values()].every(t => !t.nocoal && t.coal > 9)), 'bought in the list: both are filled and go on'); expect((await have()).cash < cash, 'paid');
  // dry on the line: the crew
  await clear(); await page.evaluate(() => { const w = game.world, t = w.trains.get(X); w.stores.have.coal = 0; steps(3000, () => t.path.at(-1).x === 77 && !t.station); t.coal = 0; steps(60); }); await wait(300); expect(/as soon as there is some/.test(await page.evaluate(() => { game.trains.open('train', X); return document.querySelector('#trains .panel').innerText; })), 'dry: it waits for the crew');
  await page.evaluate(() => { game.world.stores.have.coal = 30; const t = game.world.trains.get(X); steps(200, () => t.rescue && t.broke < 420); look(t.path.at(-1).x - 3, 70, 2, innerWidth < 600 ? -220 : 0); }); await wait(500); expect(await page.isHidden('#note') || !/No coal left/.test(await note()), 'what is no longer true is gone'); expect(/a crew brings some, \d+ s away/.test(await page.innerText('#trains .panel')), `on its way (${await page.innerText('#trains .panel')})`); await shot('-crew');
  // with coal open: where to get it
  await page.evaluate(() => { game.trains.open(null); game.world.stages.all = true; game.world.stores.have.coal = 16; }); await wait(300); await page.click('#hud [data-good="coal"]'); await wait(300); const p2 = await money(); expect(/from a mine to a factory/.test(p2) && await page.locator('#money [data-place]').count() === 2, `mine and factory (${p2.slice(0, 500)})`); await shot('-ways');
  const at = await page.evaluate(() => document.querySelector('#money [data-place]').dataset.place.split(',').map(Number)); await page.click('#money [data-place]'); await wait(600);
  const off = await page.evaluate(async ([x, y]) => { const { toScreen, pointWorld } = await import('./render/ghost.js'), c = game.view.cam, [X, Y] = toScreen(c, ...pointWorld(x, y, 0, game.world.map.corner(x, y) * 4)); return { at: [x, y], X, Y, W: c.W, H: c.H }; }, at); expect(off.X > 0 && off.X < off.W && off.Y > 0 && off.Y < off.H, `Show me goes there (${JSON.stringify(off)})`);
}
