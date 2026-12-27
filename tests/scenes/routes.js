// Routes scene (PLAN §26.5): a line with a branch and three stations; the Route panel opened from a
// train, stops added by tapping stations (one on the map view), modes, the round drawn over the world
// with numbered stops, the warning for shared track; the train then runs its list over the junction;
// Go to depot, and Sell only there. Pictures: the panel and the round (-panel), the map view (-map).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  const ids = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map;
    let best = null;
    for (let y = 40; y < m.h - 80; y += 4) for (let x = 40; x < m.w - 100; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < 24 && ok; j++) for (let i = 0; i < 52; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    if (!best) return { why: 'no flat place' };
    const { x, y, hi } = best;
    for (let j = 0; j <= 24; j++) for (let i = 0; i <= 52; i++) m.setCorner(x + i, y + j, hi);
    for (let j = 0; j < 24; j++) for (let i = 0; i < 52; i++) m.setFlags(x + i, y + j, 0);
    w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1000, iron: 1000 });
    layPath(w.track, { x: x + 1, y: y + 4, side: 2, h: 0, z: hi * 4 }, '50S');
    layPath(w.track, { x: x + 18, y: y + 4, side: 2, h: 0, z: hi * 4 }, 'R 15S L 14S');
    const d = w.stations.addDepot(x + 1, y + 4), a = w.stations.add(x + 9, y + 4, 4), b = w.stations.add(x + 29, y + 4, 4);
    let end = null; for (const n of w.graph.nodes.values()) if (n.kind === 'end' && n.y > y + 8) end = n;
    const c = w.stations.add(end.x - 5, end.y, 4), t1 = w.trains.buy(d.id, 'tank', ['coach', 'coach']);
    const cam = game.view.cam; cam.lookAtTile(x + 23, y + 7, 1); cam.y -= hi * 8; cam.clamp(); cam.moved = true;
    return { why: d.why || a.why || b.why || c.why || t1.why, d: d.id, a: a.id, b: b.id, c: c.id, t: t1.id };
  });
  expect(!ids.why, `a junction, three stations, a train (${JSON.stringify(ids)})`);
  await settle(page);
  const spot = id => page.evaluate(async id => { const { stationMid } = await import('./ui/orders.js'), { toScreen } = await import('./render/ghost.js'); const c = game.view.cam, k = innerWidth / c.W; return toScreen(c, ...stationMid(game.world, game.world.stations.list.get(id))).map(v => v * k); }, id);
  await page.evaluate(id => game.trains.open('train', id), ids.t); await frames(page);
  expect(await page.isVisible('#trains [data-act="toDepot"]') && await page.isVisible('#trains [data-act="sell"]'), 'in the depot it can be sold, and stored');
  await page.click('#trains [data-act="orders"]');
  for (const k of ['a', 'c', 'b']) { await page.mouse.click(...await spot(ids[k])); await frames(page); }
  const list = () => page.evaluate(id => game.world.trains.list.get(id).orders, ids.t);
  expect((await list()).map(o => o.id).join() === [ids.a, ids.c, ids.b].join(), `three stops by tapping (${JSON.stringify(await list())})`);
  await page.click('#trains [data-mode="1"]'); expect((await list())[1].mode === 'full', 'a mode changed');
  // a second train on the same line: the warning
  await page.evaluate(({ d, t, a, b }) => { const w = game.world; for (let i = 0; i < 700; i++) w.step(); const r = w.trains.buy(d, 'tank', []); w.orders.set(r, [{ id: a }, { id: b }]); w.trains.list.get(r.id).hold = true; for (const tr = w.trains.list.get(t); tr.orders[1].mode !== 'auto';) w.orders.cycle(tr, 1); }, ids);
  await page.waitForTimeout(300); await settle(page);
  expect(/Shares track/.test(await page.textContent('#trains .panel')), 'the warning for shared track');
  await shot('-panel');
  await page.click('#zoom [data-zoom="map"]'); await page.waitForFunction(() => game.view.cam.isMap && !game.view.cam.zooming); await page.waitForTimeout(500);
  await page.mouse.click(...await spot(ids.a)); await frames(page);
  expect((await list()).length === 4, 'a stop added on the map view'); await shot('-map');
  await page.evaluate(({ t }) => { const tr = game.world.trains.list.get(t); game.world.orders.remove(tr, 3); }, ids);

  const seen = await page.evaluate(({ t }) => {
    const w = game.world, tr = w.trains.list.get(t), out = [];
    for (let i = 0; i < 9000 && out.length < 6; i++) { w.step(); if (tr.calling && out.at(-1) !== tr.station) out.push(tr.station); }
    return out;
  }, ids);
  const i0 = [ids.a, ids.c, ids.b].indexOf(seen[0]);
  expect(seen.length === 6 && seen.every((s, k) => s === [ids.a, ids.c, ids.b][(i0 + k) % 3]), `runs its list round and round (${seen})`);
  await page.evaluate(({ t }) => { for (const o of [...game.world.trains.list.values()]) if (o.id !== t) game.world.trains.sell(o.id); game.trains.open('train', t); }, ids);
  await page.click('#trains [data-act="toDepot"]');
  const home = await page.evaluate(({ t }) => { const w = game.world, tr = w.trains.list.get(t); for (let i = 0; i < 6000 && !w.storage.has(tr); i++) w.step(); for (let i = 0; i < 100; i++) w.step(); return w.storage.has(tr); }, ids);
  await page.waitForTimeout(300);
  expect(home && await page.isVisible('#trains [data-act="sell"]'), 'Go to depot: it is stored in the depot, for sale');
}
