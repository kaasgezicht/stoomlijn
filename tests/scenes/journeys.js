// Where people are going (G2b, PLAN §39): two lines that share a station. On a phone, by touch: the station panel with
// the villages people wait for, where they change and the place no train goes to (main picture); a train's
// panel (-train); then with the mouse in a wide window at the shared station (-hub).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  const set = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0; w.money.cash = 1e7; Object.assign(w.stores.have, { iron: 9000, wood: 9000, coal: 900 });
    for (let j = 30; j <= 75; j++) for (let i = 20; i <= 180; i++) { m.setCorner(i, j, 6); if (i < 180 && j < 75) { m.setGround(i, j, 0); m.setFlags(i, j, 0); } }
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= 48; c.clamp(); c.moved = true; };
    [['Ashby', 34, 54, 12], ['Coldridge', 96, 54, 9], ['Fenton', 162, 54, 8], ['Mere', 60, 38, 20]].forEach(([name, cx, y, built], id) => m.sites.villages.push({ id, x: cx - 1, y, w: 3, h: 3, cx, cy: y + 1, built, name }));
    const lay = (x, y, n) => layPath(w.track, { x, y, side: 2, h: 0, z: 24 }, `${n}S`); lay(24, 50, 78);
    const h = w.stations.add(95, 50, 6), d = -h.site.side; lay(92, 50 + d, 80); w.builder.addTracks(h.id, d, 1);
    const a = w.stations.add(32, 50, 4), c = w.stations.add(160, 50 + d, 4), d1 = w.stations.addDepot(24, 50), d2 = w.stations.addDepot(171, 50 + d), t1 = w.trains.buy(d1.id, 'tank', ['coach', 'coach']), t2 = w.trains.buy(d2.id, 'tank', ['coach', 'coach']);
    w.orders.set(t1, [{ id: a.id }, { id: h.id }]); w.orders.set(t2, [{ id: h.id }, { id: c.id }]); for (let i = 0; i < 6000; i++) w.step();
    window.S = { a, h, c, t1, t2 }; look(a.x + 2, 50, 0); return { why: [h, a, c, d1, d2, t1, t2].map(q => q.why), a: a.name, h: h.name };
  });
  expect(set.why.every(x => !x), JSON.stringify(set));
  const at = s => page.evaluate(s => { const cam = game.view.cam, q = S[s], X = (q.x + 1.5) * 16, Y = (q.y + 0.5) * 16, r = document.getElementById('game').getBoundingClientRect(); return [r.left + (cam.W / 2 + (X - Y - cam.x) * cam.vis) * r.width / cam.W, r.top + (cam.H / 2 + ((X + Y) / 2 - 48 - cam.y) * cam.vis) * r.height / cam.H]; }, s);
  const panel = () => page.evaluate(() => document.querySelector('#trains .panel').innerText), fits = () => page.evaluate(() => { const p = document.querySelector('#trains .panel'), r = p.getBoundingClientRect(); return r.right <= innerWidth && p.scrollWidth <= p.clientWidth; });
  await settle(page); await page.touchscreen.tap(...await at('a')); await page.waitForTimeout(300); let text = await panel();
  expect(text.startsWith(set.a) && /Going to/.test(text) && new RegExp(`Fenton\\s+change at ${set.h}`).test(text) && /No train takes people to Mere/.test(text) && await fits(), `the station (${text})`); await shot();
  const [wait, sum] = await page.evaluate(() => [game.world.passengers.standingAt(S.a.id), game.world.passengers.goingFrom(S.a.id, true).reduce((s, e) => s + e[1], 0)]); expect(wait === sum, `everyone on the platform is counted (${wait}, ${sum})`);
  const room = await page.evaluate(() => { const n = document.querySelector('#note'), p = document.querySelector('#trains .panel'); return n.hidden || p.getBoundingClientRect().top >= n.getBoundingClientRect().bottom - 1; }); expect(room, 'a message does not cover the panel');
  await page.evaluate(() => { const w = game.world; for (let i = 0; i < 3000 && !(w.passengers.goingIn(S.t1.id).length > 1); i++) w.step(); game.trains.open('train', S.t1.id); }); await page.waitForTimeout(300);
  text = await panel(); expect(/Going to/.test(text) && /Coldridge/.test(text) && /Fenton/.test(text) && await fits(), `the train (${text})`); await settle(page); await shot('-train'); await page.tap('#trains [data-act="close"]');
  await page.setViewportSize({ width: 1100, height: 700 }); await page.evaluate(() => { const w = game.world; for (let i = 0; i < 3000 && !(w.passengers.waitingAt(S.h.id) > 40 && S.t1.station === S.h.id); i++) w.step(); look(S.h.x + 3, 50, 0); });
  await settle(page); await page.mouse.click(...await at('h')); await page.waitForTimeout(300); text = await panel();
  if (!text.startsWith(set.h)) await page.evaluate(() => game.trains.open('station', S.h.id)), await page.waitForTimeout(300), text = await panel();      // a train stood in front of it
  expect(/Ashby/.test(text) && /Fenton/.test(text) && !/change at/.test(text), `the shared station (${text})`); await shot('-hub');
}
