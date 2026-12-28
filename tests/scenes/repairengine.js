// The repair engine at work (S3, PLAN §118.5, §118.9), on a phone: in the store (main), its panel (-train), worn track chosen with a finger (-panel); on
// a single line it goes back to its siding to let the passenger train by (-aside), then mends the track before it (-work, close by -work4x), stands still when done, and is sent back into its depot (-home).
export const query = '?seed=7&map=256&speed=0&hour=12&weather=fair&month=4';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !game.atlas.close.info().fineWanted; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(15000);
  const why = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), { TRACK } = await import('./sim/data.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0;
    for (let y = 40; y <= 100; y++) for (let x = 20; x <= 130; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, coal: 900 }); layPath(w.track, { x: 30, y: 70, side: 2, h: 0, z: 20 }, '80S'); layPath(w.track, { x: 60, y: 70, side: 2, h: 0, z: 20 }, 'R 6S');      // a line, and a siding with the depot
    const end = [...w.graph.nodes.values()].filter(n => n.kind === 'end').map(n => n.ends[0]).find(e => e.y !== 70), d = w.stations.addDepot(end.x, end.y), home = w.stations.addDepot(30, 70), a = w.stations.add(34, 70, 4), b = w.stations.add(100, 70, 4); if (!d.id || !home.id || !a.id || !b.id) return d.why || home.why || a.why || b.why;
    const t = w.trains.buy(home.id, 'tank', ['coach', 'coach']); w.orders.set(t, [{ id: a.id }, { id: b.id }]); for (let i = 0; i < 3000 && t.path.at(-1).x < 90; i++) w.step(); for (let i = 0; i < 65; i++) w.step();      // so that the two meet halfway its work, not before it begins
    for (let x = 72; x <= 84; x++) w.wear.set(w.trains.key(x, 70, 0), 0.7 * TRACK.life);
    window.D = d.id; window.TR = t; window.look = (x, y, z, up = 0) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y += up; c.clamp(); c.moved = true; }; window.C = () => [...w.trains.list.values()].at(-1); look(78, 70, 1, -60); game.trains.open('store', d.id); return '';
  });
  expect(!why, `a line with a siding (${why})`); const text = () => page.innerText('#trains .panel'), tap = async s => { await page.evaluate(q => document.querySelector(q).scrollIntoView({ block: 'center' }), s); await frames(page); await page.tap(s); await frames(page); };
  await tap('#trains [data-loco="crane"]'); expect(/Repair engine/.test(await text()) && !await page.$('#trains [data-add]'), 'the store: no wagons'); await page.evaluate(() => document.querySelector('#trains .showroom').scrollIntoView()); await page.waitForTimeout(900); await shot('');
  await tap('#trains [data-act="buy"]'); expect(/Comes out of the depot/.test(await text()), `it rolls out by the door (${await text()})`);
  await page.evaluate(() => { for (let i = 0; i < 300 && C().inside; i++) game.world.step(); }); await page.waitForTimeout(400); expect(/ready to mend/.test(await text()), `it waits in the depot (${await text()})`); await page.waitForTimeout(400); await shot('-train'); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  await tap('#trains [data-act="repair"]'); await settle(page);
  const spot = x => page.evaluate(async x => { const { pieceLine } = await import('./render/wearline.js'), c = game.view.cam, k = innerWidth / c.W, [a, b] = pieceLine(game.world, c, game.world.trains.key(x, 70, 0)); return [(a[0] + b[0]) / 2 * k, (a[1] + b[1]) / 2 * k]; }, x);
  const covered = await page.evaluate(async p => document.elementFromPoint(...p)?.id, await spot(78)); expect(covered === 'game', `the track is not under the panel (${covered})`);
  await page.touchscreen.tap(...await spot(78)); await frames(page); expect(await page.evaluate(() => C().job.size) === 1, 'a tap chooses a piece'); await page.evaluate(() => { const w = game.world; for (let x = 72; x <= 84; x++) w.repair.add(C(), w.trains.key(x, 70, 0)); }); await page.waitForTimeout(300); await shot('-panel');
  await page.evaluate(() => game.trains.open('train', C().id));
  // the passenger train comes back while it works: it lets it by, then goes on
  const run = (n, f) => page.evaluate(([n, f]) => { const w = game.world, ok = new Function('w', 'c', 't', `return ${f}`); let i = 0; for (; i < n && !ok(w, C(), TR); i++) w.step(); const h = C().path.at(-1); return { i, x: h.x, y: h.y, job: C().job.size, any: C().any, t: TR.path.at(-1).x }; }, [n, f]);
  const show = async (z, up, name) => { await page.evaluate(([z, up]) => { const h = C().path.at(-1); look(h.x, h.y, z, up); }, [z, up]); await page.waitForTimeout(400); await settle(page); await page.waitForTimeout(z < 0 ? 1500 : 300); await settle(page); await shot(name); };
  const work = await run(6000, 'c.v === 0 && c.mending > 5 && c.job.size < 11'); expect(work.job < 11 && work.job > 0, `at work (${JSON.stringify(work)})`); expect(/Mending the track/.test((await page.waitForTimeout(300), await text())), 'and says so');
  await page.evaluate(() => game.trains.open(null)); await show(0, 0, '-work'); await show(-1, 0, '-work4x');
  const got = await page.evaluate(() => { const w = game.world, c = C(); let seen = null, i = 0; for (; i < 12000 && c.job.size; i++) { w.step(); if (c.any && c.v < 0.1 && !seen && i > 20) seen = i; if (seen === i) break; } return { seen, i, job: c.job.size }; });
  if (got.seen !== null) { await page.evaluate(() => game.trains.open('train', C().id)); await page.waitForTimeout(300); expect(/Letting another train by/.test(await text()), 'it says that it lets another by'); await page.evaluate(() => game.trains.open(null)); await show(0, 0, '-aside'); }
  expect(got.seen !== null, 'it stood aside once');
  const end = await run(20000, '!c.job.size && c.v === 0'); expect(end.job === 0, `all mended (${JSON.stringify(end)}, ${JSON.stringify(got)})`);
  const home = await page.evaluate(() => { const w = game.world, c = window.CR = C(); for (let i = 0; i < 300; i++) w.step(); const still = !c.v && !c.depotRun && !w.trains.inDepot(c); w.orders.toDepot(c, D); for (let i = 0; i < 6000 && !w.storage.has(c); i++) w.step(); return { home: still && w.storage.at(D)[0] === c, worn: w.wear.stages.slice(1), stuck: w.stuck.list.length }; }); expect(home.home && home.worn.every(n => !n) && !home.stuck, `home, nothing worn, nobody stuck (${JSON.stringify(home)})`);
  const was = await page.evaluate(() => TR.path.at(-1).x); await page.evaluate(() => { for (let i = 0; i < 700; i++) game.world.step(); }); expect(await page.evaluate(x => TR.path.at(-1).x !== x, was), 'the passenger train runs on');
  await page.evaluate(() => { game.trains.open('train', CR.id); window.C = () => CR; }); await show(1, -60, '-home'); expect(/Stored/.test(await text()) && await page.isVisible('#trains [data-act="repair"]') && await page.isVisible('#trains [data-act="sendOut"]'), 'stored, it can be sent out or given work');
}
