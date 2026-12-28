// Told what is wrong (PLAN §124), on a phone (wrongdesk: a desktop): a via point put on a station's track asks what is meant (-ask); "Only drive through" stands in the
// list as that (-through); a month later the message says why the train earns nothing, with a button that mends it (main), the same in the list of trains (-list); after
// that button it stops there (-fixed). One the player stopped holds another up: Go (-held). Two that send each other back on a line without a place to pass (-shuttle).
// Three months without money (-poor).
export const query = '?seed=7&map=256&speed=0&hour=12&weather=fair&month=4';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  const why = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, vs = m.sites.villages.slice(0, 3); m.sites.villages.length = 0; m.sites.villages.push(...vs);
    for (let y = 40; y <= 100; y++) for (let x = 20; x <= 150; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); } vs.forEach((v, i) => Object.assign(v, { name: ['Fenley', 'Marbury', 'Ashby'][i], built: 12, x: [36, 77, 118][i], y: 63, w: 3, h: 3, cx: [37, 78, 119][i], cy: 64 }));
    w.lesson.stop(); w.money.cash = 60000; Object.assign(w.stores.have, { iron: 900, coal: 900 }); layPath(w.track, { x: 24, y: 70, side: 2, h: 0, z: 20 }, '112S');
    const ds = [24, 135].map(x => w.stations.addDepot(x, 70)), [a, c, b] = [35, 76, 117].map(x => w.stations.add(x, 70, 4)); if (![...ds, a, b, c].every(q => q.id)) return [...ds, a, b, c].map(q => q.why).join();
    window.steps = (n, f = () => false) => { let i = 0; for (; i < n && !f(); i++) w.step(); return i; }; window.look = (x, y, z, up) => { const cam = game.view.cam; cam.lookAtTile(x, y, z); cam.y -= 40 - up; cam.clamp(); cam.moved = true; };
    window.buy = (d, stops) => { const t = w.trains.buy(ds[d].id, 'tank', ['coach', 'coach']); w.orders.set(t, stops.map(id => ({ id }))); return t.id; };
    window.S3 = [a.id, c.id, b.id]; window.X = buy(0, [a.id]); return S3.map(id => w.stations.list.get(id).name).join();
  });
  expect(why === 'Fenley,Marbury,Ashby', `a line (${why})`); const phone = await page.evaluate(() => innerWidth < 600), note = () => page.innerText('#note'), panel = () => page.innerText('#trains .panel'), wait = async n => { await page.waitForTimeout(n); await settle(page); };
  const clear = () => page.evaluate(() => { game.teller.clear(); document.getElementById('note').hidden = true; }), inside = s => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && r.height >= 30; }, s);
  const at = (x, y) => page.evaluate(([x, y]) => { const c = game.view.cam, X = x * 16, Y = y * 16, r = document.getElementById('game').getBoundingClientRect(); return [r.left + (c.W / 2 + (X - Y - c.x) * c.vis) * r.width / c.W, r.top + (c.H / 2 + ((X + Y) / 2 - 40 - c.y) * c.vis) * r.height / c.H]; }, [x, y]);

  // a via point on a station's track
  await page.evaluate(p => { game.trains.open('orders', X); look(78, 70, 2, p ? -230 : 0); }, phone); await wait(400); await page.click('#trains [data-act="via"]'); const p = await at(78.5, 70.5); await page.mouse.click(...p); await wait(200);
  const ask = await panel(); expect(/That track is in Marbury\. What should the train do\?/.test(ask) && ask.indexOf('Stop at Marbury') < ask.indexOf('Only drive through') && await inside('#trains [data-act="viaStop"]') && await inside('#trains [data-act="viaThrough"]'), `it asks (${ask})`); await shot('-ask');
  await page.click('#trains [data-act="viaThrough"]'); await wait(200); const l1 = await panel(); expect(/Marbury\s+Drive through/.test(l1) && !/Via this track/.test(l1), `the list says so (${l1})`); await shot('-through');
  await page.click('#trains [data-act="ordersDone"]'); await page.evaluate(() => game.trains.open(null));
  // a month later
  await clear(); const told = await page.evaluate(() => { const n = steps(3400, () => game.world.stuck.list.length); look(game.world.trains.get(X).path.at(-1).x, 70, 1, 0); return n; }); await wait(400); const n1 = await note();
  expect(told > 2900 && told < 3100 && /Train 1 calls at one station only: nobody can travel with it\. It drives through Marbury without stopping\./.test(n1) && /Stop at Marbury/.test(n1) && await inside('#note button'), `why it earns nothing (${told}, ${n1})`); await shot('');
  await page.evaluate(() => game.trains.open('list')); await wait(200); expect(await page.isVisible('#trains .jam [data-stopat]') && await page.isVisible('#trains .jam [data-route]'), 'in the list, with both buttons'); await shot('-list'); await page.evaluate(() => game.trains.open(null));
  await page.click('#note button'); await wait(200); expect(await page.evaluate(() => game.world.trains.get(X).orders.map(o => o.id).join() === [S3[0], S3[1]].join() && game.trains.state.mode === 'orders'), 'one tap: it stops there'); await page.evaluate(() => steps(10)); expect(await page.evaluate(() => !game.world.stuck.list.length), 'and the alert is gone'); await clear(); await wait(100); await shot('-fixed');
  // held up by one that the player stopped
  await page.evaluate(() => { const w = game.world, t = w.trains.get(X); game.trains.open(null); steps(3000, () => t.path.at(-1).x > 55 && t.path.at(-1).x < 66 && t.at === 1 && t.v > 5); t.hold = true; steps(200); window.Y = buy(0, [S3[1], S3[0]]); w.trains.get(Y).orders.length; steps(6000, () => w.stuck.list.length); look(t.path.at(-1).x, 70, 1, 0); }); await wait(400);
  const n2 = await note(); expect(/Train 1 was stopped by you and holds up train 2\./.test(n2) && /Go \(1\)/.test(n2), `who holds up whom (${n2})`); await shot('-held'); await page.click('#note button'); await wait(100); expect(await page.evaluate(() => !game.world.trains.get(X).hold), 'it goes on');
  // two that send each other back
  await clear(); const sh = await page.evaluate(() => { const w = game.world; w.trains.sell(Y); for (const t of [...w.trains.list.values()]) w.trains.list.delete(t.id); w.trains.refreshOcc(); w.claims.restore(); buy(0, [S3[2], S3[0]]); buy(1, [S3[0], S3[2]]); const n = steps(15000, () => w.stuck.list.some(a => a.kind === 'shuttle')); game.trains.open('list'); return { n, list: w.stuck.list }; }); await wait(400);
  const l2 = await panel(); expect(/Trains 3 and 4 send each other back on the same track and get nowhere\./.test(l2), `both named (${JSON.stringify(sh)}, ${l2})`); await shot('-shuttle');
  // no money for three months
  await page.evaluate(() => { const w = game.world; game.trains.open(null); w.trains.list.forEach(t => { t.wagons = []; }); steps(3 * 3000 + 20, () => { w.passengers.waiting.clear(); w.passengers.riders.clear(); return w.books.calls > 0; }); }); await page.waitForTimeout(300); await clear();
  await page.evaluate(() => { const w = game.world; w.books.told = false; w.books.dry = 2; w.trains.list.forEach(t => { t.hold = false; }); steps(3001, () => { w.money.month.fares = 0; return w.books.dry > 2; }); }); await wait(400); const n3 = await note(); expect(/No money has come in for three months/.test(n3), `the company is told (${n3})`); await shot('-poor');
  await page.click('#note', { position: { x: 30, y: 12 } }); await wait(200); expect(await page.isVisible('#money'), 'a tap opens the books');
}
