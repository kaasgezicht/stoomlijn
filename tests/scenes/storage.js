// Trains stored in a depot (PLAN §122), on a phone (storagedesk: a desktop): Go to depot with two depots in reach opens the list of them, marked in the world (main)
// and on the map (-map); one is chosen by a tap in the list, one in the world, one on the map; the depot's panel (-depot), its Storage (-list), a stored train (-train),
// one that waits to come out (-waits), the list of all trains (-all), Demolish refused, a repair engine that is done (-idle), a depot that went away on the way (-gone).
export const query = '?seed=7&map=256&speed=0&hour=12&weather=fair&month=4';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  const why = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), { TRACK } = await import('./sim/data.js'), w = game.world, m = w.map, [v, u] = m.sites.villages; m.sites.villages.length = 0; m.sites.industries.length = 0; m.sites.villages.push(v, u);
    for (let y = 40; y <= 100; y++) for (let x = 20; x <= 130; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); } Object.assign(v, { name: 'Fenley', cx: 58, cy: 64 }); Object.assign(u, { name: 'Marbury', cx: 90, cy: 64 });
    w.lesson.stop(); w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, coal: 900 }); layPath(w.track, { x: 60, y: 70, side: 2, h: 0, z: 20 }, '34S');
    const d = w.stations.addDepot(60, 70), e = w.stations.addDepot(93, 70), a = w.stations.add(67, 70, 4), b = w.stations.add(84, 70, 4); if (!d.id || !e.id || !a.id || !b.id) return d.why || e.why || a.why || b.why;
    window.D = d.id; window.E = e.id; window.A = a.id; window.B = b.id; window.TRACKLIFE = TRACK.life;
    window.put = (wagons, x, loco = 'tank') => { const t = w.trains.buy(D, loco, wagons); if (t.why) throw new Error(t.why); if (loco === 'tank') w.orders.set(t, [{ id: A }, { id: B }]); for (let i = 0; i < 3000 && t.path.at(-1).x < x; i++) w.step(); t.hold = true; for (let i = 0; i < 100; i++) w.step(); return t.id; };
    window.steps = (n, f = () => false) => { let i = 0; for (; i < n && !f(); i++) w.step(); return i; }; window.look = (x, y, z, up) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y += up; c.clamp(); c.moved = true; };
    return '';
  });
  expect(!why, `a line with a depot at both ends (${why})`); const phone = await page.evaluate(() => innerWidth < 600), text = () => page.innerText('#trains .panel'), wait = async n => { await page.waitForTimeout(n); await settle(page); };
  const press = async s => { await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'nearest' }), s); await frames(page); await page.click(s); await wait(300); };
  const spot = which => page.evaluate(async k => { const { depotPart } = await import('./render/trains.js'), { toScreen } = await import('./render/ghost.js'), c = game.view.cam, o = depotPart(game.world, game.world.stations.depots.get(window[k])), r = document.getElementById('game').getBoundingClientRect(), [x, y] = toScreen(c, o.X, o.Y, o.Z + (c.isMap ? 0 : 14)); return [r.left + x * r.width / c.W, r.top + y * r.height / c.H]; }, which);
  const tapAt = async p => { if (phone) await page.touchscreen.tap(...p); else await page.mouse.click(...p); await wait(300); };
  const view = async () => { await page.evaluate(p => look(77, 70, p ? 0 : 1, p ? -230 : 0), phone); await wait(300); };

  // the list: both depots, how far, what is stored; the world shows them
  await page.evaluate(() => { window.X = put(['coach', 'coach'], 80); game.trains.open('train', X); }); await view(); await press('#trains [data-act="toDepot"]');
  const list = await text(); expect(/To which depot/i.test(list) && /Depot near Fenley/.test(list) && /Depot near Marbury/.test(list) && /km by track/.test(list) && /nothing stored/.test(list), `the list (${list})`); expect(await page.evaluate(() => !game.world.trains.get(X).depotRun), 'it hasn\'t gone yet');
  if (phone) await page.evaluate(() => look(77, 70, 2, -300)); await wait(400); await shot('');
  await press('#trains [data-depot="' + await page.evaluate(() => D) + '"]'); expect(/goes to the depot near Fenley/i.test(await page.innerText('body')), 'a message names it'); await page.evaluate(() => steps(30)); await wait(400); expect(/To the depot near Fenley/.test(await text()) && /Don't go to depot/i.test(await text()), `its state says where to (${await text()})`);
  await page.evaluate(() => steps(6000, () => game.world.trains.stored.has(X))); await wait(400); expect(/Stored/.test(await text()) && /Send out/i.test(await text()) && !/Whistle|Drive/i.test(await text()), `stored: its panel (${await text()})`); await shot('-train');
  expect(await page.evaluate(() => game.world.trains.occ.size === 0 && game.world.claims.res.size === 0), 'the line is free');
  // a second one, by a tap in the world; a third on the map
  await page.evaluate(() => { window.Y = put(['bigHopper', 'bigHopper'], 78); game.trains.open('train', Y); }); await press('#trains [data-act="toDepot"]'); await page.evaluate(p => look(p ? 62 : 66, 70, 1, p ? -150 : 0), phone); await wait(400);
  let p = await spot('D'); expect(await page.evaluate(q => document.elementFromPoint(...q)?.id, p) === 'game', `the depot is in the free part of the screen (${p}, ${await page.evaluate(q => document.elementFromPoint(...q)?.outerHTML.slice(0, 150), p)})`); await tapAt(p); expect(await page.evaluate(() => game.world.trains.get(Y).depotTo === D), 'a tap on the depot in the world chooses it'); await page.evaluate(() => steps(6000, () => game.world.trains.stored.has(Y)));
  await page.evaluate(() => { window.Z = put(['coach'], 78); game.trains.open('train', Z); }); await press('#trains [data-act="toDepot"]'); await page.evaluate(() => { document.querySelector('#zoom [data-zoom="map"]').click(); }); await page.waitForFunction(() => game.view.cam.isMap && !game.view.cam.zooming); await page.evaluate(p => { const c = game.view.cam; if (p) c.y -= 120 / c.vis; c.clamp(); c.moved = true; }, phone); await wait(500);
  await shot('-map'); p = await spot('E'); await tapAt(p); expect(await page.evaluate(() => game.world.trains.get(Z).depotTo === E), 'and on the map'); await page.evaluate(() => { game.world.orders.toDepot(game.world.trains.get(Z), D); steps(6000, () => game.world.trains.stored.has(Z)); });
  await page.evaluate(() => { document.querySelector('#zoom [data-zoom="map"]').click(); }); await page.waitForFunction(() => !game.view.cam.isMap && !game.view.cam.zooming); await page.evaluate(p => look(p ? 62 : 70, 70, 1, p ? -220 : 0), phone); await wait(400);
  // the depot and its Storage
  await page.evaluate(() => game.trains.open('depot', D)); await wait(400); expect(/Storage \(3\)/i.test(await text()) && /No train is in/.test(await text()), `the depot (${await text()})`); await shot('-depot');
  await press('#trains [data-act="storage"]'); expect(await page.$$eval('#trains .panel [data-train]', l => l.map(b => Number(b.dataset.train)).join()) === await page.evaluate(() => [Z, Y, X].join()), 'the last one in on top'); await shot('-list');
  // the track before the door taken: it waits, and can be called off
  await page.evaluate(() => { window.O = game.world.trains.buy(D, 'tank', ['coach']).id; game.world.trains.get(O).hold = true; }); await press(`#trains [data-train="${await page.evaluate(() => Y)}"]`); await press('#trains [data-act="sendOut"]'); expect(/Waits to come out/.test(await text()) && await page.isVisible('#trains [data-act="keepIn"]'), `it waits (${await text()})`); await shot('-waits');
  await press('#trains [data-act="keepIn"]'); expect(/Stored/.test(await text()), 'called off'); await press('#trains [data-act="sendOut"]'); await page.evaluate(() => { const o = game.world.trains.get(O); game.world.orders.set(o, [{ id: A }, { id: B }]); o.hold = false; steps(3000, () => game.world.trains.list.has(Y)); }); await wait(400); expect(await page.evaluate(() => game.world.trains.list.has(Y)) && /Follow/i.test(await text()), 'out, its panel is that of a train on the line');
  await page.evaluate(() => { const T = game.world.trains; T.sell(Y); game.world.orders.toDepot(T.get(O), E); steps(6000, () => T.stored.has(O)); });
  // all trains; wagons and selling from in there
  await page.evaluate(() => game.trains.open('list')); await wait(400); expect(/Stored \(3\)/.test(await text()) && /Depot near Marbury · Stored/.test(await text()), `the list of trains (${await text()})`); await shot('-all');
  await press(`#trains [data-storage="${await page.evaluate(() => E)}"]`); expect(/Storage \(1\)/i.test(await text()), 'a tap goes to that depot\'s Storage'); await press(`#trains [data-train="${await page.evaluate(() => O)}"]`); await press('#trains [data-act="change"]'); await press('#trains [data-act="editCancel"]'); await press('#trains [data-act="sell"]'); await press('#trains [data-act="sellYes"]'); expect(/Storage \(0\)/i.test(await text()) && /No trains are stored here/.test(await text()), `sold: back to the list (${await text()})`);
  // Demolish refuses a depot with trains in it
  await page.evaluate(() => game.trains.open(null)); await press('#build [data-tool="demolish"]'); await tapAt(await spot('D')); const d = await page.evaluate(() => { const q = game.world.stations.depots.get(D), i = game.world.builder.demolishInfo(q.x, q.y); return { there: !!q, stored: i.stored }; }); expect(d.there && d.stored === 2, `it stays (${JSON.stringify(d)})`); await press('#build [data-tool="demolish"]');
  // a repair engine that is done stands still, and Go to depot is its first button
  await page.evaluate(() => { const w = game.world; window.C = w.trains.buy(D, 'crane', []).id; for (let x = 76; x < 80; x++) { const k = w.trains.key(x, 70, 0); w.wear.set(k, 0.7 * TRACKLIFE); w.repair.add(w.trains.get(C), k); } steps(9000, () => !w.trains.get(C).job.size); steps(100); game.trains.open('train', C); }); await page.evaluate(p => look(76, 70, 1, p ? -220 : 0), phone); await wait(500);
  expect(/Nothing to mend: standing still/.test(await text()) && await page.$eval('#trains .acts button', b => b.dataset.act) === 'toDepot', `it stands (${await text()})`); await shot('-idle');
  // its depot goes away on the way: the alert, with the list behind its button
  await page.evaluate(() => { const w = game.world, q = w.stations.depots.get(E), t = w.trains.get(C); w.orders.toDepot(t, E); steps(3); w.builder.demolish(q.x, q.y); steps(1500, () => w.stuck.list.length); game.trains.open('list'); }); await wait(400);
  expect(/can't get to the depot it was sent to: it is gone/.test(await text()), `the alert (${await text()})`); await shot('-gone'); await press('#trains [data-todepot]'); expect(await page.evaluate(() => game.world.trains.get(C).depotTo === D), 'one depot left: it goes there at once');
  await page.evaluate(() => steps(6000, () => game.world.trains.stored.has(C))); expect(await page.evaluate(() => game.world.trains.stored.has(C) && !game.world.trains.list.size), 'all in');
}
