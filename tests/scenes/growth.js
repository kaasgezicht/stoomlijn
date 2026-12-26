// Growth (G2a, PLAN §38): a village with a station, its panel opened by a tap (touch on a phone, then mouse), then the
// points for the next levels: it grows by itself on the next days, the news tells it (main picture), the
// station building follows (-station), the news list under the date (-news), and the map view's marks (-map).
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  const set = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e5, iron: 1e5, coal: 1e4 });
    game.view.clock = () => 10; game.view.waterClock = () => 0;
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; };
    for (const v of m.sites.villages) for (const d of [1, 2, 3]) for (const y of [v.y + v.h - 1 + d, v.y - d]) {
      const x = Math.round(v.cx) - 5; let ok = true; const z = m.corner(x, y);
      for (let i = -1; i < 12; i++) { if (!m.inside(x + i, y) || m.flagsAt(x + i, y) & 0x8001) ok = false; for (const j of [0, 1]) if (m.corner(x + i, y + j) !== z) ok = false; }
      if (!ok) continue;
      try { layPath(w.track, { x, y, side: 2, h: 0, z: z * 4 }, '10S'); } catch { continue; }
      const s = w.stations.add(x + 5, y, 5, 'station'); if (s.why) continue;
      window.V = v; window.S = s; return { v: v.id, name: v.name, s: s.name, rate: w.passengers.rateAt(s.id) };
    }
    return null;
  });
  expect(set?.rate > 0, `a village with a station (${JSON.stringify(set)})`);
  const at = () => page.evaluate(() => {
    const cam = game.view.cam, m = game.world.map, h = game.world.villages.houses(V)[0], X = (h.x + h.w / 2) * 16, Y = (h.y + h.h / 2) * 16, Z = h.z * 8 + 4, r = document.getElementById('game').getBoundingClientRect();
    return [r.left + (cam.W / 2 + (X - Y - cam.x) * cam.vis) * r.width / cam.W, r.top + (cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis) * r.height / cam.H];
  });
  const panel = () => page.evaluate(() => document.querySelector('#trains .panel').innerText), view = async z => { await page.evaluate(z => look(V.cx, V.cy, z), z); await settle(page); };
  const day = () => page.evaluate(() => { const w = game.world; do w.step(); while (w.tick % 300); return V.level || 0; });

  await view(1); await page.touchscreen.tap(...await at()); await frames(page);
  let text = await panel(); expect(text.includes(set.name) && /A hamlet with/.test(text) && /0% of the way to a village/.test(text) && text.includes(set.s), `the village's panel by touch (${text})`);
  await page.evaluate(() => game.world.villages.served(S.id, [V], 190)); await page.waitForTimeout(400); await settle(page);
  expect(/The first train serves/.test(await page.evaluate(() => document.querySelector('#note').innerText)), 'the first train is news');
  text = await panel(); expect(/[5-9]\d% of the way/.test(text), `points count (${text})`); await shot('-panel');
  await page.tap('#trains [data-station]'); await frames(page); expect((await panel()).startsWith(set.s), 'its station opens from there'); await page.tap('#trains .close');

  // two levels, a day each; the picture before and after
  await page.setViewportSize({ width: 1100, height: 760 }); await page.evaluate(() => game.world.villages.gain(V, 900)); const looks = [];
  for (const want of [1, 2]) { expect(await day() === want, `level ${want} after a day`); await page.waitForTimeout(400); }
  await view(1); await page.mouse.click(...await at()); await settle(page);
  text = await panel(); expect(/A town with/.test(text) && /way to a city/.test(text), `a town, by mouse (${text})`);
  expect(/has grown into a town/.test(await page.evaluate(() => document.querySelector('#note').innerText)), 'told in a message'); await shot();
  await page.evaluate(() => look(S.x + 3, S.y, 0)); await settle(page);
  const parts = await page.evaluate(async () => { const { stationSprites } = await import('./render/stations.js'), out = []; stationSprites(game.world, S, o => out.push(o.name), true); return out.filter(n => n?.startsWith('station.town.')).length; });
  expect(parts > 0, `the station building is a town's (${parts} parts)`); await shot('-station');
  await page.click('#hud [data-menu]'); await page.click('#menu [data-act="news"]'); await frames(page); text = await panel(); expect(/News/.test(text) && (text.match(new RegExp(set.name, 'g')) || []).length === 3, `three pieces of news (${text})`); await shot('-news');
  await page.evaluate(() => look(5, 5, 1)); await page.click('#trains [data-place]'); await frames(page);
  expect(await page.evaluate(() => { const c = game.view.cam, X = V.cx * 16, Y = V.cy * 16; return Math.hypot(c.x - X + Y, c.y - (X + Y) / 2) < 400; }), 'a tap on it goes there');
  await page.click('#trains .close'); await page.evaluate(() => { const w = game.world; w.map.sites.villages.forEach((v, i) => { if (v !== V) w.villages.grow(v, i % 4); }); }); await page.click('[data-zoom="map"]'); await page.waitForTimeout(700); await settle(page); await shot('-map');
}
