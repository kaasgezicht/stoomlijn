// Station ratings and life (F3, PLAN §36), on a touch screen: the rating in the station panel (-panel), its
// parts by a tap (-parts) and by the mouse. Left alone it drops. Pictures: crowds on the island platforms of a junction station
// and people on its footbridge (main); a terminus's concourse (-ways); a grand station (-subway);
// a station's building at a hamlet, a village and a town (-levels).
export const wander = true;
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  const id = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0;
    window.flat = (x0, y0, x1, y1) => { for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { m.setCorner(i, j, 6); if (i < x1 && j < y1) { m.setGround(i, j, 0); m.setFlags(i, j, 0); } } };
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= 48; c.clamp(); c.moved = true; };
    window.village = (x, y, built, name) => m.sites.villages.push({ id: m.sites.villages.length, x, y, w: 3, h: 3, cx: x + 1, cy: y + 1, built, name, level: built >= 35 ? 2 : built >= 14 ? 1 : 0 });
    window.stop = (x, y, len, cls, adds, conc) => {
      layPath(w.track, { x: conc ? x : x - 6, y, side: 2, h: 0, z: 24 }, `${len + (conc ? 6 : 12)}S`); const s = w.stations.add(x + 3, y, 8, 'station', true); w.builder.resize(s.id, -1, s.len + s.x - x); w.builder.resize(s.id, 1, Math.min(len, 8));
      for (const c of ['junction', 'grand']) if (s.cls !== cls) w.builder.upgrade(s.id); if (s.len !== len) w.builder.resize(s.id, 1, len);
      if (conc) w.builder.terminus(s.id); for (const n of adds) w.builder.addTracks(s.id, -1, n); return s;
    };
    flat(20, 20, 130, 130); w.money.cash = 1e7; w.passengers.carried = 9000; for (const u of ['junction', 'grand']) w.upgrades.give(u); Object.assign(w.stores.have, { iron: 9000, wood: 9000, coal: 900 });
    village(45, 38, 60, 'Ashby'); const s = stop(40, 50, 10, 'junction', [2, 1]); w.stations.resite(s);
    layPath(w.track, { x: 34, y: 70, side: 2, h: 0, z: 24 }, '40S'); const a = w.stations.add(38, 70, 4), b = w.stations.add(68, 70, 4), d = w.stations.addDepot(34, 70); village(38, 72, 6, 'Fenton'); village(68, 72, 6, 'Mere');
    const t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); for (let i = 0; i < 9000; i++) w.step(); window.S = { t, s, a, b }; look(40, 70, 0); game.trains.open('station', a.id); return a.id;
  });
  await settle(page);
  const panel = () => page.evaluate(() => document.querySelector('#trains .panel').innerText), fits = () => page.evaluate(() => { const p = document.querySelector('#trains .panel'), r = p.getBoundingClientRect(); return r.right <= innerWidth && p.scrollWidth <= p.clientWidth; });
  const text = await panel(); expect(/Rating \d+% · (fair|good|excellent)/.test(text) && await fits(), `the rating (${text})`); await shot('-panel');
  await page.tap('#trains [data-act="rating"]'); await page.waitForTimeout(300); const all = await panel(); expect(/Train every/.test(all) && /Speed \d+ km\/h/.test(all) && /% full/.test(all) && await fits(), `its parts (${all})`); await shot('-parts');
  const [x, y] = await page.evaluate(() => { const r = document.querySelector('#trains .rating').getBoundingClientRect(); return [r.x + 30, r.y + 12]; }); await page.mouse.click(x, y); await page.waitForTimeout(300); expect(!/Train every/.test(await panel()), 'and away with the mouse');
  const drop = await page.evaluate(id => { const w = game.world, was = w.ratings.of(id); S.t.hold = true; for (let i = 0; i < 9000; i++) w.step(); return [was, w.ratings.of(id)]; }, id);
  expect(drop[1] < drop[0] - 10, `left alone it drops (${drop})`); await page.waitForTimeout(400); expect(/Trains come seldom|People wait long/.test(await panel()), await panel()); await page.tap('#trains [data-act="close"]');

  await page.setViewportSize({ width: 1400, height: 900 });
  const n = await page.evaluate(() => { const w = game.world, s = S.s; w.passengers.waiting.set(s.id, { n: 170, acc: 0, wait: 1 }); look(s.x + 6, 48, 0); return [s.cls, s.tracks.length, w.passengers.rateAt(s.id) > 0].join(' '); });
  expect(n === 'junction 4 true' || n === 'junction 3 true', `a junction station with people (${n})`); await settle(page); await shot();
  await page.evaluate(() => { const w = game.world; for (const s of w.stations.list.values()) w.passengers.waiting.set(s.id, { n: 0, acc: 0, wait: 0 }); village(50, 86, 60, 'Coldridge'); village(50, 108, 60, 'Saltcote');
    S.c = stop(40, 96, 8, 'junction', [2, 1], -1); S.g = stop(40, 118, 10, 'grand', [2]); for (const s of [S.c, S.g]) w.passengers.waiting.set(s.id, { n: 30, acc: 0, wait: 0 }); look(43, 93, 0); }); await page.evaluate(() => document.getElementById('toasts')?.replaceChildren());
  await settle(page); await shot('-ways'); await page.evaluate(() => look(46, 116, 0)); await settle(page); await shot('-subway');
  await page.evaluate(() => { [[6, 'Ash'], [20, 'Wick'], [40, 'Stoke']].forEach(([n, name], k) => { flat(200, 200 + k * 9, 240, 208 + k * 9); village(210, 202 + k * 9, n, name); stop(208, 206 + k * 9, 7, 'station', []); }); look(212, 214, 1); }); await settle(page); await shot('-levels');
}
