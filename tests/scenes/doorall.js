// Every kind of train through the door of a depot (PLAN §122.8): each engine alone, with a coach and with a works wagon (old saves only), with all upgrades, in and out,
// backwards and forwards, drawn at 1x, 2x and 4x at every bit of the way. Then the player's save of 28 December 2026 that crashed: an engine in the depot, its works wagon still outside.
export const query = '?seed=7&map=256&speed=0&hour=12&weather=fair&month=4';
export const device = { viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 };

export async function run(page, { shot, expect }) {
  const errors = []; page.on('pageerror', e => errors.push(String(e.stack || e)));
  const got = await page.evaluate(async () => {
    const [{ layPath }, { STOCK }, { UPGRADES }, { oldTrain }, { railSprites }] = await Promise.all(['./sim/track/lay.js', './sim/data.js', './sim/rail/upgrades.js', './tests/sim/oldworks.js', './render/trains.js'].map(f => import(f)));
    const w = game.world, m = w.map, cam = game.view.cam, bad = new Set(); let drawn = 0; w.lesson.stop(); m.sites.villages.length = 0; m.sites.industries.length = 0; await game.atlasReady;
    for (let y = 60; y <= 80; y++) for (let x = 40; x <= 110; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    w.money.cash = 1e7; Object.assign(w.stores.have, { iron: 9000, wood: 9000, coal: 9000 }); layPath(w.track, { x: 50, y: 70, side: 2, h: 0, z: 20 }, '40S'); const d = w.stations.addDepot(50, 70).id; for (const k of Object.keys(STOCK.locos)) w.roster.owned.add(k); for (const u of UPGRADES) w.upgrades.owned.add(u);
    const ctx = document.createElement('canvas').getContext('2d'), draw = (t, what) => { for (const z of [1, 0, -1]) { cam.lookAtTile(51, 70, z); drawn++; try { railSprites(w, game.atlas, cam, 0.5); game.rail.draw(ctx, w, cam, 0, 0.5, drawn * 50); } catch (e) { bad.add(`${what}: ${String(e.stack).split('\n').slice(0, 2).join(' ')}`); } } };
    const through = (t, what) => { let n = 0; while (t.inside && w.trains.list.has(t.id) && n++ < 400) { if (n % 3 === 1) draw(t, what); w.step(); } };
    for (const loco of Object.keys(STOCK.locos)) for (const [name, wagons] of loco === 'crane' ? [['alone', []]] : [['alone', []], ['a coach', ['coach']], ['a works wagon', ['works']]]) for (const back of [true, false]) {
      let t = wagons[0] === 'works' ? oldTrain(w, d, loco, wagons) : w.trains.buy(d, loco, wagons); if (t.why) { bad.add(`${loco} ${name}: ${t.why}`); continue; } const what = `${loco}, ${name}, ${back ? 'backwards' : 'forwards'}`;
      for (let x = 51; x < 60 && (wagons[0] === 'works' || loco === 'crane'); x++) { w.wear.set(w.trains.key(x, 70, 0), 1e9); w.repair.add(t, w.trains.key(x, 70, 0)); }
      if (!back) { w.trains.turnRound(t.id); t.flip = false; } w.orders.toDepot(t); let n = 0; while (!t.inside && n++ < 600 && w.trains.list.has(t.id)) w.step(); if (!t.inside) bad.add(`${what}: never came to the door`); through(t, `${what}, in`);
      const s = w.trains.stored.get(t.id); if (!s) { bad.add(`${what}: not stored`); continue; } w.storage.send(s); t = w.trains.list.get(s.id); if (!t) { for (n = 0; n < 900 && !(t = w.trains.list.get(s.id)); n++) w.step(); } if (!t) { bad.add(`${what}: never came out`); continue; } through(t, `${what}, out`);
      w.trains.list.delete(t.id); w.claims.release(t); w.trains.refreshOcc();
    }
    return { drawn, bad: [...bad] };
  });
  expect(got.drawn > 1500 && !got.bad.length, `all trains drawn at the door (${got.drawn}; ${got.bad.length}: ${got.bad.slice(0, 6).join(' | ')})`);
  // the player's save
  const at = await page.evaluate(async () => {
    const f = await (await fetch('./tests/sim/players/works.stoom')).arrayBuffer(), s = JSON.parse(await new Response(new Blob([f]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    game.session.start(game.world.constructor.fromSave(s)); const t = game.world.trains.list.get(3), h = t.path.at(-1); game.view.cam.lookAtTile(h.x, h.y, 0); game.view.cam.moved = true; return { inside: t.inside, len: t.len };
  });
  expect(at.inside > 1.5 && at.inside < at.len, `half in, as in the crash (${JSON.stringify(at)})`); await page.waitForTimeout(3000); await shot('');
  await page.evaluate(() => game.setSpeed(1)); await page.waitForFunction(() => game.world.trains.stored.has(3), null, { timeout: 30000 }).catch(() => expect(false, 'it goes on into the depot')); await page.waitForTimeout(500);
  expect(!errors.length, `no crash (${errors.slice(0, 2).join(' | ').slice(0, 500)})`);
}
