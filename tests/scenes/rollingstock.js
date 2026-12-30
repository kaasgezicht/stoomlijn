// The big express, the wagons and the turning previews (PLAN §55). -store: the express on the turntable, turned by mouse and
// by itself; -wagon: a hopper wagon on the small one; -phone, -phone-wagon: the same by touch. Main: the express with six
// coaches in a station beside a shorter train, people at the doors. -mine, -factory: hopper wagons under
// the chute and over the pit; -wood: timber wagons under the crane. -curve: coaches and goods wagons in a bend. -all: a sheet of all stock.
export const wander = true;
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, I = (id, type, x, y, wd, hd, track) => ({ id, type, x, y, w: wd, h: hd, rot: 0, z: 5, track });
    for (let y = 16; y <= 140; y++) for (let x = 16; x <= 150; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    w.money.cash = 900000; Object.assign(w.stores.have, { iron: 5000, wood: 900, coal: 2000 }); w.industries.wood = 1000; w.passengers.carried = 1000; for (const k of ['goods', 'heavy', 'express']) w.roster.owned.add(k);
    window.lay = (x, y, t) => layPath(w.track, { x, y, side: 2, h: 0, z: 20 }, t); window.steps = (n, until = () => false) => { for (let i = 0; i < n; i++) { w.step(); if (until()) return true; } return false; };
    window.look = (x, y, z = 1) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= 40; c.clamp(); c.moved = true; };
    lay(30, 60, '90S'); lay(30, 66, '60S'); lay(30, 78, '16S R 6S R 14S'); window.D = [w.stations.addDepot(30, 60).id, w.stations.addDepot(30, 66).id, w.stations.addDepot(30, 78).id]; w.roster.owned.delete('express'); look(40, 62); game.trains.open('store', D[0]); window.I = I;
  });
  await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' }); await settle(page);

  // the turntable, by mouse
  await page.click('#trains [data-loco="express"]'); await frames(page);
  const big = '#trains canvas[data-turn="express"]', at = sel => page.evaluate(s => document.querySelector(s).dataset.k, sel), pixels = sel => page.evaluate(s => { const c = document.querySelector(s), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 7) >>> 0; return h; }, sel);
  // in one go: the panel may draw itself anew between finding a picture and measuring it
  const boxOf = sel => page.evaluate(s => { const { x, y, width, height } = document.querySelector(s).getBoundingClientRect(); return { x, y, width, height }; }, sel);
  const k0 = await at(big); await page.waitForFunction(([s, k]) => document.querySelector(s).dataset.k !== k, [big, k0]); expect(true, 'it turns by itself');
  await page.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), big); await frames(page);      // the shelf goes by power: the express is far down
  const box = await boxOf(big), k1 = Number(await at(big)), h1 = await pixels(big);
  await page.mouse.move(box.x + 60, box.y + 80); await page.mouse.down(); await page.mouse.move(box.x + 60 + 70, box.y + 84, { steps: 7 }); const k2 = Number(await at(big)); await page.mouse.up();
  expect(((k1 - k2 + 128) % 64) >= 18 && ((k1 - k2 + 128) % 64) <= 22 && h1 !== await pixels(big), `a drag turns it (${k1} to ${k2})`);
  await page.waitForTimeout(600); expect(Number(await at(big)) === k2, 'and it stays there a while'); await shot('-store');
  await page.click('#trains [data-act="buyPlans"]'); await frames(page); expect(await page.evaluate(() => game.world.roster.has('express')), 'the plans of the express');
  await page.click('#trains [data-carmove="0"]', { force: true, timeout: 500 }).catch(() => {}); await page.click('#trains [data-add="bigHopper"]'); await frames(page);
  expect(await page.evaluate(() => !!document.querySelector('#trains canvas[data-turn="bigHopper"]')?.dataset.k), 'the wagon just added turns too'); await shot('-wagon');

  // a phone, by touch
  await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => { document.querySelector('#trains .panel').scrollTop = 0; }); await frames(page); await shot('-phone');
  const b2 = await boxOf(big), cdp = await page.context().newCDPSession(page), k3 = Number(await at(big)), t = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: b2.y + 70 }] });
  await t('touchStart', b2.x + 60); for (let i = 1; i <= 8; i++) await t('touchMove', b2.x + 60 + i * 12); const k4 = Number(await at(big)); await t('touchEnd'); expect(k3 !== k4, `a finger turns it (${k3} to ${k4})`);
  await page.waitForTimeout(400); await page.tap('#trains [data-add="longTimber"]'); await frames(page);
  await page.evaluate(() => document.querySelector('#trains canvas[data-turn="longTimber"]').scrollIntoView({ block: 'center' })); await frames(page); await shot('-phone-wagon');

  // in the world: a station, people at its doors
  await page.setViewportSize({ width: 1280, height: 860 });
  const got = await page.evaluate(() => {
    const w = game.world; game.trains.open(null); const s = w.stations.add(56, 60, 8), s2 = w.stations.add(56, 66, 8), a = w.trains.buy(D[0], 'express', Array(6).fill('coach')), b = w.trains.buy(D[1], 'mixed', ['coach', 'coach', 'coach', 'coach']);
    for (const q of [s, s2]) { const Q = w.passengers.queue(q.id); Q.n = 90; Q.to = new Map(); } a.hold = b.hold = false;
    const ok = steps(1500, () => a.station === s.id && a.v < 0.01 && w.passengers.boarding.has(a.id)); steps(18); look(56, 63); return { why: [s.why, s2.why, a.why, b.why].join(), ok, doors: w.passengers.boarding.get(a.id)?.doors };
  });
  expect(got.ok, `the express calls (${JSON.stringify(got)})`); await settle(page); await shot();
  const bend = await page.evaluate(() => { const w = game.world, a = w.trains.buy(D[2], 'express', ['coach', 'coach', 'longTimber', 'bigHopper', 'longTimber']); steps(3000, () => { const h = a.path?.at(-1); return h && h.y >= 86 && a.v > 1; }); const h = a.path?.at(-1); if (h) look(h.x - 2, h.y - 4); return { why: a.why, h }; });
  expect(bend.h?.y >= 86, `round the bend (${JSON.stringify(bend)})`); await settle(page); await shot('-curve');

  // coal: under the chute, over the pit; wood: under the crane
  const works = await page.evaluate(() => {
    const w = game.world, S = w.map.sites; S.villages.length = 0; S.industries.length = 0; S.industries.push(I(0, 'coalmine', 50, 97, 8, 4, [50, 100, 57, 100]), I(1, 'factory', 100, 97, 10, 4, [100, 100, 109, 100]), I(2, 'sawmill', 50, 117, 8, 4, [50, 120, 57, 120]), I(3, 'workshop', 100, 117, 8, 4, [100, 120, 107, 120]));
    w.industries.list.clear(); for (const i of S.industries) w.industries.list.set(i.id, { id: i.id, type: i.type, stock: 0, iron: 0, level: 1, served: false, prog: 0, idle: 0 }); lay(30, 100, '90S'); lay(30, 120, '90S'); const d = [w.stations.addDepot(30, 100), w.stations.addDepot(30, 120)], st = [[50, 100, 'bulk'], [100, 100, 'bulk'], [50, 120, 'wood'], [100, 120, 'wood']].map(([x, y, c]) => w.stations.add(x, y, 0, c, true));
    const a = w.trains.buy(d[0].id, 'heavy', ['bigHopper', 'bigHopper', 'bigHopper']), b = w.trains.buy(d[1].id, 'goods', ['longTimber', 'longTimber']); window.G = { a, b, st };
    if (a.why || b.why || st.some(s => s.why)) return { why: [a.why, b.why, ...st.map(s => s.why), ...d.map(q => q.why)].join() };
    w.industries.get(0).stock = 200; w.industries.get(2).stock = 160; w.orders.set(a, [{ id: st[0].id, mode: 'full' }, { id: st[1].id }]); w.orders.set(b, [{ id: st[2].id, mode: 'full' }, { id: st[3].id }]);
    const ok = steps(4000, () => w.gantry.onBoard(a) > 65 && w.bulk.machines.get(st[0].id)?.f); look(52, 99, 0); return { ok, t: w.gantry.onBoard(a) };
  });
  expect(works.ok, `the chute fills the wagons one half at a time (${JSON.stringify(works)})`); await settle(page); await shot('-mine');
  const pit = await page.evaluate(() => { const w = game.world, ok = steps(6000, () => { const m = w.bulk.machines.get(G.st[1].id); return m?.f && w.gantry.onBoard(G.a) < 90; }); look(103, 99, 0); return { ok, t: w.gantry.onBoard(G.a) }; }); expect(pit.ok, `and the pit empties them (${JSON.stringify(pit)})`); await settle(page); await shot('-factory');
  const wood = await page.evaluate(() => { const w = game.world, id = G.st[3].id, was = w.gantry.onBoard(G.b), ok = steps(9000, () => G.b.load === id && w.gantry.onBoard(G.b) === 50 && w.gantry.pose(id)?.carry); look(103, 119, 0); return { ok, was, t: w.gantry.onBoard(G.b) }; }); expect(wood.ok, `the crane takes the bundles off a layer at a time (${JSON.stringify(wood)})`); await settle(page); await shot('-wood');

  // every engine and wagon
  const n = await page.evaluate(async () => {
    const { Frame } = await import('./render/frame.js'), { STOCK } = await import('./sim/data.js'), { stockParts } = await import('./ui/portrait.js'), kinds = [...Object.keys(STOCK.locos), ...Object.keys(STOCK.wagons)], f = new Frame(640, 598); f.clear(0xff4f8a52);
    kinds.forEach((k, i) => { for (const [h, x] of [[12, 0], [2, 1]]) { const th = h * Math.PI / 16, cx = 55 + (i % 3) * 213 + x * 105, cy = 50 + Math.floor(i / 3) * 84; for (const p of stockParts(k, th)) f.comp(game.atlas.sprite(p.name, th), cx + p.X - p.Y, cy + (p.X + p.Y) / 2, p.X + p.Y); } });
    const c = document.createElement('canvas'); c.width = 640; c.height = 598; f.present(c.getContext('2d')); c.style.cssText = 'position:fixed;inset:0;z-index:999;width:1280px;height:1196px;image-rendering:pixelated'; document.body.append(c); return kinds.length;
  });
  expect(n === 14, `all ${n} kinds`); await page.setViewportSize({ width: 1280, height: 1196 }); await shot('-all');
}
