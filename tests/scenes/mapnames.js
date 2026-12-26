// Names of the works and names on the map (Q3, PLAN §114) on a phone by touch, then at a desk. Pictures: the map on a phone. -works: a
// station at a mine; -find: finds on the map; -near: the 1/4 zoom; -desk.
export const query = '?seed=7&map=512&speed=0&hour=12&weather=fair';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  const mine = await page.evaluate(async () => {
    await game.atlasReady; const w = game.world, m = w.map, i = m.sites.industries.find(q => q.type === 'coalmine'), { layPath } = await import('./sim/track/lay.js'), [x0, y0, x1, y1] = i.track, ns = x0 === x1;
    w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e3 }); w.passengers.carried = 200; w.industries.wood = 200; layPath(w.track, { x: x0, y: y0, side: ns ? 3 : 2, h: ns ? 2 : 0, z: i.z * 4 }, `${ns ? y1 - y0 + 1 : x1 - x0 + 1}S`);
    const s = w.stations.add(x0, y0, ns ? y1 - y0 + 1 : x1 - x0 + 1, 'bulk'); return { name: i.name, id: s.id, why: s.why, station: w.stations.list.get(s.id)?.name };
  });
  expect(mine.id && mine.station === mine.name, `the station has the name of the mine (${JSON.stringify(mine)})`); await page.evaluate(id => game.trains.open('station', id), mine.id); await frames(page);
  expect((await page.innerText('#trains .panel')).split(mine.name).length > 2, `its panel says where it stands (${await page.innerText('#trains .panel')})`); await shot('-works'); await page.evaluate(() => game.trains.open(null));
  const map = async () => { await page.click('#zoom [data-zoom="map"]'); await page.waitForTimeout(900); await frames(page); };
  const names = () => page.evaluate(() => { const s = game.names.shown, over = s.flatMap((a, i) => s.slice(i + 1).filter(b => Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h).map(b => `${a.name}/${b.name}`)); return { n: s.length, over, names: s.map(b => b.name) }; });
  await map(); let q = await names(); expect(q.n >= 6 && !q.over.length, `names on a phone's map, none over another (${JSON.stringify(q)})`); expect(q.names.includes(mine.name), 'the mine with a station is among them'); await shot();
  // a tap on a name goes there
  const hit = await page.evaluate(() => { const s = game.names.shown.filter(b => b.id[0] === 'v').sort((a, b) => a.y - b.y)[0], r = document.getElementById('game').getBoundingClientRect(); return { x: s.x + r.left, y: s.y + r.top, to: [s.mark.p.x, s.mark.p.y] }; });
  await page.touchscreen.tap(hit.x, hit.y); await page.waitForTimeout(1200); expect(await page.evaluate(([x, y]) => { const c = game.view.cam, Z = game.world.map.corner(Math.round(x), Math.round(y)) * 8; return !c.isMap && Math.hypot(c.x - (x - y) * 16, c.y - ((x + y) * 8 - Z)) < 40; }, hit.to), 'a tap on a name goes there');
  await page.evaluate(() => { const c = game.view.cam; let i = 0; while (c.scaleOf(i) !== 0.25) i++; c.zoomTo(i, c.W / 2, c.H / 2); }); await page.waitForTimeout(1500); await frames(page); q = await names(); expect(q.n > 0, `named at the 1/4 zoom too (${JSON.stringify(q)})`); await shot('-near');
  // Find: its own names, and not two of each
  await map(); await page.click('#market [data-act="find"]'); await page.click('#trains [data-group="works"]'); await frames(page); expect((await names()).n === 0 && (await page.innerText('#trains .hits')).includes(mine.name), 'finds are named by Find alone'); await shot('-find'); await page.evaluate(() => game.trains.open(null));
  await page.setViewportSize({ width: 1280, height: 800 }); await map(); await map(); q = await names(); expect(q.n === 9 && !q.over.length, `room for all at a desk (${JSON.stringify(q)})`); await shot('-desk');
  const ms = await page.evaluate(() => { const c = game.view.cam, ctx = document.getElementById('game').getContext('2d'), t = []; for (let i = 0; i < 80; i++) { const t0 = performance.now(); game.names.draw(ctx, game.world, c, game.rail.map.boxes); t.push(performance.now() - t0); } return +t.sort((a, b) => a - b)[40].toFixed(3); }); console.log('names, ms a picture:', ms); expect(ms < 1, `names cost little (${ms} ms)`);
}
