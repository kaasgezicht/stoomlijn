// The second train's lesson (PLAN §105), played to the end with the mouse; scene lessonphone: on a phone by touch, and skipped. Main picture:
// the first step with its ring. -loop: the loop's plan, -signals: the two rings, -one: the first signal and its arrow, -run: a train waits at red
// for the other, -done: the last page.
import { middle, wait } from './guide.js';
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1200, height: 860 }, deviceScaleFactor: 1, hasTouch: true };

const settle = page => page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 });
const text = page => page.evaluate(() => document.querySelector('#build .guide').innerText.replace(/\s+/g, ' '));

/** Flat land with a line, two stations, a depot and two trains on it. */
export const setUp = page => page.evaluate(async () => {
  const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; let best = null;
  for (let y = 40; y < m.h - 60; y += 4) for (let x = 40; x < m.w - 90; x += 4) { let ok = true, lo = 99, hi = 0; for (let j = 0; j < 16 && ok; j++) for (let i = 0; i < 64; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); } if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi }; }
  if (!best) return 'no flat place'; const { x, y, hi } = best, z = hi * 4;
  for (let j = 0; j <= 16; j++) for (let i = 0; i <= 64; i++) m.setCorner(x + i, y + j, hi); for (let j = 0; j < 16; j++) for (let i = 0; i < 64; i++) m.setFlags(x + i, y + j, 0);
  w.money.cash = 1e5; Object.assign(w.stores.have, { iron: 1000, wood: 1000, coal: 1000 }); layPath(w.track, { x: x + 1, y: y + 8, side: 2, h: 0, z }, '62S');
  const d = w.stations.addDepot(x + 1, y + 8), a = w.stations.add(x + 7, y + 8, 4), b = w.stations.add(x + 54, y + 8, 4); if (!d.id || !a.id || !b.id) return JSON.stringify([d, a, b]);
  const buy = () => { const t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); w.orders.set(t, [{ id: b.id }, { id: a.id }]); return t; };
  window.S = [buy()]; for (let i = 0; i < 260; i++) w.step(); if (w.lesson.on) return 'too early'; S.push(buy()); for (let i = 0; i < 20; i++) w.step();
  const c = game.view.cam; c.lookAtTile(x + 31, y + 8, innerWidth < 640 ? 1 : 0); c.y -= hi * 8; c.clamp(); c.moved = true; return '';
});

export async function play(page, tap, ctx) { const why = await setUp(page); ctx.expect(!why, why); await settle(page); await steps(page, tap, ctx); }
/** The lesson itself, from its first page; window.S: the trains. */
export async function steps(page, tap, { shot, expect }) {
  const press = async sel => { const p = await middle(page, sel); expect(p.free, `${sel} can be pressed`); await tap(p.x, p.y); await wait(page); };
  const says = async re => { for (let k = 0; k < 50 && !re.test(await text(page)); k++) await wait(page, 100); const t = await text(page); expect(re.test(t), `${re}: ${t}`); }, shines = () => page.evaluate(() => document.body.dataset.guide);
  const go = async (dx = 0) => { if (await page.evaluate(() => !!game.guide.now.at)) { await press('#build [data-guide="show"]'); await wait(page, 500); await settle(page); }
    const p = await page.evaluate(() => { const [x, y] = game.guide.now.at, c = game.view.cam, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = game.world.map.corner(x, y) * 8, cv = document.getElementById('game'), r = cv.getBoundingClientRect(), px = r.left + (c.W / 2 + (X - Y - c.x) * c.vis) * r.width / c.W, py = r.top + (c.H / 2 + ((X + Y) / 2 - Z - c.y) * c.vis) * r.height / c.H; return { x: px, y: py, free: document.elementFromPoint(px, py) === cv }; });
    expect(p.free, `the place is in view (${await text(page)})`); await tap(p.x + dx, p.y); await wait(page); };
  await says(/Two trains, one line.*passing loop/); expect(await shines() === 'template', 'the Junctions tool shines'); await shot('');
  await press('#build [data-tool="template"]'); await says(/Tap the ring/); await go(8); await wait(page, 400);
  for (let n = 0; n < 40 && await page.evaluate(() => game.build.state.check?.status === 'red'); n++) { await says(/train is in the way/); await page.evaluate(() => { for (let i = 0; i < 100; i++) game.world.step(); }); await wait(page, 100); }
  await says(/green button/); await shot('-loop'); await press('#build [data-act="build"]');
  await says(/Signals.*Press the Signals tool/); expect(await shines() === 'signals', 'the Signals tool shines'); await press('#build [data-tool="signals"]'); await says(/Tap a ring/); await shot('-signals');
  await page.evaluate(() => { window.HAD = new Set(game.world.signals.list.keys()); }); await go(6); expect(await page.evaluate(() => game.world.signals.size - HAD.size) === 1, `one signal (${await page.textContent('#build .status')})`); await says(/other ring/); await shot('-one'); await go(-6);
  const g = await page.evaluate(() => [...game.world.signals.list].filter(([k]) => !HAD.has(k)).map(([, g]) => [g.y, g.s, g.kind])); expect(g.length === 2 && g[0][0] !== g[1][0] && g[0][1] !== g[1][1] && g.every(q => q[2] === 'oneway'), `a signal on each track, opposite ways (${JSON.stringify(g)})`);
  await press('#build [data-act="cancel"]'); await says(/Watch the lamps/);
  expect(await page.evaluate(() => { const w = game.world; for (let i = 0; i < 12000; i++) { w.step(); if (S.some(t => t.atRed && w.signals.at(t.path.at(-1))?.kind === 'oneway')) return true; } return false; }), 'a train waits at red for the other');
  await settle(page); await shot('-run');
  await page.evaluate(() => { const w = game.world; for (let i = 0; i < 20000 && w.lesson.state().step !== 'end'; i++) w.step(); }); await says(/Now you know signals/); await shot('-done');
  await press('#build [data-guide="skip"]'); await wait(page, 300); expect(await page.evaluate(() => document.querySelector('#build .guide').hidden && game.world.lesson.over && !document.body.dataset.guide), 'done: it is over');
}
export const run = (page, ctx) => play(page, (x, y) => page.mouse.click(x, y), ctx);
