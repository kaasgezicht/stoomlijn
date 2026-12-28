// Trains that lock and the list of trains (E3b, PLAN §31), on a touch screen: three trains on a line
// with one loop lock; the message names them and a tap on it shows the spot; the list has the alert, the
// warning about the layout, every train's state and profit, sorting, and a button that goes to a train.
// Pictures: the message (-note), the spot with its marks, the list (-list), the map view (-map), the
// Route warning (-route).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return window.game.view.cam.isMap || (i.missing === 0 && i.queued === 0 && i.busy === 0); }, null, { timeout: 20000 }); await page.waitForTimeout(350); await frames(page); };

export async function run(page, { shot, expect }) {
  const at = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, x = 60, y = 200, z = 24;
    for (let j = -8; j <= 16; j++) for (let i = -6; i <= 112; i++) m.setCorner(x + i, y + j, 6);
    for (let j = -8; j < 16; j++) for (let i = -6; i < 112; i++) { m.setGround(x + i, y + j, 0); m.setFlags(x + i, y + j, 0); }
    w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 1000, wood: 1000, coal: 1000 });
    layPath(w.track, { x, y, side: 2, h: 0, z }, '100S'); layPath(w.track, { x: x + 40, y, side: 2, h: 0, z }, 'R 7S L 14S L 7S R');
    const d = w.stations.addDepot(x, y), A = w.stations.add(x + 10, y, 6), B = w.stations.add(x + 88, y, 6), sg = (i, j, s) => w.signals.add(x + i, y + j, 0, s, 'path');
    for (const j of [0, 4]) { sg(56, j, 0); sg(48, j, 2); } sg(38, 0, 0); sg(68, 0, 2);
    window.S = []; for (let k = 0; S.length < 3 && k < 100; k++) { const t = w.trains.buy(d.id, ['tank', 'mixed'][S.length % 2], ['coach', 'coach']); if (t.id) { w.orders.set(t, [{ id: A.id }, { id: B.id }]); S.push(t); } for (let i = 0; i < 12; i++) w.step(); }
    game.view.cam.lookAtTile(x + 4, y + 60, 1);
    return { x, y, n: S.length, ok: !!(d.id && A.id && B.id) };
  });
  expect(at.ok && at.n === 3, `the line and its trains (${JSON.stringify(at)})`);
  await settle(page);
  const note = () => page.evaluate(() => { const n = document.getElementById('note'); return n.hidden ? '' : n.textContent; });
  expect(/can lock each other in: it is safe with 2 trains/.test(await note()), `before anything happens, the warning (${await note()})`);
  await page.evaluate(() => { game.world.books.told = true; for (let i = 0; i < 9000; i++) game.world.step(); });       // three months at once, nobody lives here: the message about money (PLAN §124, scene wrong) has been
  await page.waitForTimeout(700); await settle(page);
  const [p, q] = await page.evaluate(() => game.world.stuck.list[0].ids), last = [1, 2, 3].find(i => i !== p && i !== q);       // which two meet depends on when each sets out
  expect(new RegExp(`^Trains ${p} and ${q} wait on each other.*Another train waits.*Send train \\d to a depot`).test(await note()), `the message names them (${await note()})`);
  expect(await page.textContent('#trains .badge') === '1', 'a red 1 on the Trains button'); await shot('-note');
  const over = await page.evaluate(() => { const b = q => document.querySelector(q).getBoundingClientRect(), n = b('#note'), t = b('#trains .toggle'), l = b('#build'); return n.right > t.left && n.top < t.bottom || n.bottom > l.top; }); expect(!over, 'the message covers no buttons');
  await page.tap('#note'); await settle(page); await shot('');
  const seen = await page.evaluate(({ x, y }) => { const c = game.view.cam, [tx, ty] = game.world.stuck.list[0].at; return { off: Math.hypot(tx - x - 50, ty - y), mid: Math.hypot(...((X, Y) => [X - Y - c.x, (X + Y) / 2 - 48 - c.y])((tx + 0.5) * 16, (ty + 0.5) * 16)), mode: game.trains.state.mode }; }, at);
  expect(seen.off < 22 && seen.mid < 60 && seen.mode === null, `a tap on it goes there (${JSON.stringify(seen)})`);
  await page.tap('#trains .toggle'); await frames(page);
  const text = await page.textContent('#trains .panel');
  expect(text.includes(`Trains ${p} and ${q} wait`) && /Trains 1, 2 and 3 share single track/.test(text) && (text.match(/costs £/g) || []).length === 3 && /Waits/i.test(text), `the list: trouble, warning, states, costs (${text})`);
  await shot('-list');
  // sorting, by touch
  await page.evaluate(() => { const b = game.world.money; b.trainBooks(2).year.income += 90000; }); await page.tap('#trains [data-sort="profit"]'); await frames(page);
  const order = () => page.$$eval('#trains .train [data-train]', bs => bs.map(b => b.dataset.train).join());
  expect((await order()).startsWith('2,'), `the best earner first (${await order()})`);
  await page.tap('#trains [data-sort="trouble"]'); await frames(page); expect(await order() === [p, q, last].join(), `trouble first (${await order()})`);
  // the button goes to the train; from the map view too, and with the mouse
  const near = () => page.evaluate(() => { const c = game.view.cam, h = S[1].path.at(-1); return { d: Math.hypot((h.x - h.y) * 16 - c.x, (h.x + h.y + 1) * 8 - 48 - c.y), map: c.isMap }; });
  await page.tap('#trains [data-goto="2"]'); await settle(page); let n = await near(); expect(n.d < 60 && !n.map, `at train 2 (${JSON.stringify(n)})`);
  expect(await page.isHidden('#trains .panel'), 'on a phone the list makes room');
  await page.tap('#zoom [data-zoom="map"]'); await page.waitForTimeout(900); await settle(page); await shot('-map');
  await page.click('#trains .toggle'); await frames(page); await page.click('#trains [data-goto="2"]'); await page.waitForTimeout(300); await settle(page); n = await near(); expect(n.d < 60 && !n.map, `from the map view, with the mouse (${JSON.stringify(n)})`);
  // the Route says it too
  await page.click('#trains .toggle'); await page.click('#trains .train [data-train="1"]'); await page.click('#trains [data-act="orders"]'); await settle(page);
  expect(/can lock each other in/.test(await page.textContent('#trains .panel')), 'the warning in the Route'); await shot('-route');
  // the train it names goes to the depot, with the button: the others go on, the badge goes
  await page.evaluate(() => { game.trains.open('train', game.world.stuck.wayOut(game.world.stuck.list[0])); });
  await page.tap('#trains [data-act="toDepot"]'); await page.evaluate(() => { for (let i = 0; i < 5000; i++) game.world.step(); }); await page.waitForTimeout(400);
  const left = await page.evaluate(() => game.world.stuck.list.filter(a => a.reason !== 'people')); expect(!left.length, `nothing wrong any more, but that nobody lives here (${JSON.stringify(left)})`);
  // with people to carry the badge goes too: as if they had paid just now
  await page.evaluate(() => { const w = game.world; for (const t of w.trains.list.values()) w.stuck.earning.restart(t.id); for (let i = 0; i < 20; i++) w.step(); }); await page.waitForTimeout(400); expect(await page.isHidden('#trains .badge'), 'and the badge is gone');
}
