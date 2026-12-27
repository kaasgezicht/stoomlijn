// The first half hour, played on a phone by touch, in the game as a player gets it (S7, PLAN §118.10): the guided start; the train tapped, seen
// below its panel, a second one like it; its lesson with a passing loop and signals; wood opens, its card, a line from the sawmill to the wood
// workshop with a timber train, and the first load. Only the map is moved by the scene, and time between two taps. Pictures: (the train tapped), -lesson, -wood, -line, -timber, -end.
// Checked: when each thing comes, money without a loan, nobody stuck, and every button can be pressed where it is.
import { play as guided, wait, middle } from './guide.js';
import { steps as lesson } from './lesson.js';
export const stages = true;
export const query = '?seed=c&map=256&speed=0&guide=1';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

export async function run(page, ctx) {
  const { shot, expect } = ctx, tap = (x, y) => page.touchscreen.tap(x, y), quiet = { shot: async () => {}, expect };
  const settle = () => page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 });
  const press = async sel => { const p = await middle(page, sel); expect(p.free, `${sel} can be pressed`); await tap(p.x, p.y); await wait(page); };
  const now = () => page.evaluate(() => { const w = game.world, n = document.querySelector('#note'), g = document.querySelector('#build .guide'); return { min: w.tick / 600, cash: w.money.cash, loan: w.money.loan, note: n.hidden ? '' : n.textContent, card: g.hidden ? '' : g.innerText.replace(/\s+/g, ' '), mode: game.trains.state.mode, wood: w.stages.at.get('wood') / 600, signals: w.stages.at.get('signals') / 600, stuck: w.stuck.list.length }; });
  const pass = (n, until = '0') => page.evaluate(async ([n, until]) => { const w = game.world, done = new Function('w', `return ${until}`); for (let i = 0; i < n; i += 50) { for (let j = 0; j < 50; j++) w.step(); if (done(w)) return true; if (i % 500 === 0) await new Promise(requestAnimationFrame); } return false; }, [n, until]);
  const look = (x, y, z = 1) => page.evaluate(([x, y, z]) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= game.world.map.corner(x, y) * 8 - 90; c.clamp(); c.moved = true; }, [x, y, z]).then(settle);      // a little above the middle: the tools lie below
  const at = (x, y) => page.evaluate(([x, y]) => { const c = game.view.cam, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, m = game.world.map, Z = (m.corner(x, y) + m.corner(x + 1, y) + m.corner(x, y + 1) + m.corner(x + 1, y + 1)) * 2, r = document.getElementById('game').getBoundingClientRect(), px = r.left + (c.W / 2 + (X - Y - c.x) * c.vis) * r.width / c.W, py = r.top + (c.H / 2 + ((X + Y) / 2 - Z - c.y) * c.vis) * r.height / c.H; return { x: px, y: py, free: document.elementFromPoint(px, py)?.id === 'game' }; }, [x, y]);
  const on = async (x, y) => { const p = await at(x, y); expect(p.free, `the map can be tapped at ${x},${y}`); await tap(p.x, p.y); await wait(page, 500); };

  await guided(page, tap, quiet, ''); let s = await now(); const after = s.min; expect(s.signals < 6, `signals open early (${s.signals})`); await press('#money .close'); await press('#build [data-act="cancel"]');
  // the train tapped: it is seen under its panel; another one like it
  const train = await page.evaluate(() => { const t = [...game.world.trains.list.values()][0], q = t.path.at(-1); return [q.x, q.y]; }); await look(...train); await on(...train); await wait(page, 600);
  const p = await at(...train), low = await page.evaluate(() => [document.querySelector('#trains .panel').getBoundingClientRect().bottom, document.querySelector('#build').getBoundingClientRect().top]); expect((await now()).mode === 'train' && p.free && p.y > low[0] && p.y < low[1], `the train is seen below its panel (${p.y}, free from ${low})`); await settle(); await shot('');
  await press('#trains [data-act="clone"]'); await press('#trains .close'); await page.evaluate(() => { window.S = [...game.world.trains.list.values()]; }); expect(await page.evaluate(() => S.length) === 2, 'two trains');
  await pass(50); await wait(page, 500); for (let k = 0; k < 120 && !/Two trains, one line/.test((await now()).card); k++) await wait(page, 100);
  s = await now(); expect(/Two trains, one line/.test(s.card), `the lesson comes after the guided start too (${s.card} ${s.note})`); await shot('-lesson'); await lesson(page, tap, quiet);
  // time goes by; wood
  await pass(12000, 'w.stages.has("wood")'); await wait(page, 700); s = await now(); expect(s.wood > 5 && s.wood < 30, `wood opens in the first half hour (${s.wood})`); expect(/Wood is open/.test(s.note), s.note); await shot('-wood'); await press('#note'); await press('#money .close');
  for (let k = 0; k < 120 && !/sawmill/.test((await now()).card); k++) { await pass(50); await wait(page, 100); } expect(/sawmill/.test((await now()).card), `its card (${(await now()).card})`); await press('#build [data-guide="show"]'); await wait(page, 500); await settle();
  // straight track beside both works, and a line between them
  const yards = await page.evaluate(() => { const I = game.world.map.sites.industries, f = t => I.find(i => i.type === t).track; return [f('sawmill'), f('workshop')]; }), ends = [];
  const other = await page.evaluate(() => { const I = game.world.map.sites.industries, f = t => I.find(i => i.type === t); return [[f('workshop').x, f('workshop').y], [f('sawmill').x, f('sawmill').y]]; });
  for (const [k, [x0, y0, x1, y1]] of yards.entries()) {
    const ax = y0 === y1, to = Math.sign(ax ? other[k][0] - x0 : other[k][1] - y0), lo = ax ? Math.min(x0, x1) : Math.min(y0, y1), hi = ax ? Math.max(x0, x1) : Math.max(y0, y1), first = to > 0 ? lo - 2 : hi + 2, q = ax ? [first, y0] : [x0, first], h = ax ? (to > 0 ? 0 : 4) : to > 0 ? 2 : 6;
    await look(...q); await press('#build [data-tool="pieces"]'); await on(...q); for (let n = 0; n < 8 && await page.evaluate(() => game.build.state.head?.h) !== h; n++) await press('#build [data-act="rotR"]');
    expect(await page.evaluate(() => game.build.state.head?.h) === h, 'turned the right way'); for (let n = await page.evaluate(() => game.build.state.steps.length); n < hi - lo + 6; n++) await press('#build [data-piece="straight"]');
    await press('#build [data-act="build"]'); ends.push(await page.evaluate(() => { const h = game.build.state.head; return h && [h.x, h.y]; }));
    await press('#build [data-tool="pieces"]');
  }
  await press('#build [data-tool="route"]'); await look(...ends[0]); await on(...ends[0]); await look(...ends[1]); await on(...ends[1]); await page.waitForFunction(() => !game.build.route.busy, null, { timeout: 40000 }); await wait(page, 500);
  const price = await page.evaluate(() => game.build.state.check?.cost.total); s = await now(); expect(price > 0 && price < s.cash - 15000, `the line can be paid (${price} of ${s.cash})`); await shot('-line'); await press('#build [data-act="build"]'); await press('#build [data-tool="route"]');
  // a wood station at both, a depot, a train with timber wagons
  for (const [k, [x0, y0, x1, y1]] of yards.entries()) { const q = [(x0 + x1) >> 1, (y0 + y1) >> 1]; await look(...q); await press('#build [data-tool="wood"]'); await on(...q); await press('#build [data-act="build"]'); expect(await page.evaluate(() => [...game.world.stations.list.values()].filter(s => s.cls === 'wood').length) === k + 1, `wood station ${k + 1}`); if (await page.evaluate(() => game.build.state.tool)) await press('#build [data-tool="wood"]'); }
  const [x0, y0] = yards[0], end = await page.evaluate(([x, y]) => { const w = game.world, d = [...w.stations.depotEnds()].map(e => e.from || [e.x, e.y]); return d.sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0]; }, [x0, y0]);
  await look(...end); await press('#build [data-tool="depot"]'); await on(...end); if (await page.evaluate(() => game.build.state.check || game.build.fixed)) await press('#build [data-act="build"]'); if (await page.evaluate(() => game.build.state.tool)) await press('#build [data-tool="depot"]'); await wait(page, 600); await on(...end);
  expect((await now()).mode === 'depot', `the depot's panel (${(await now()).mode})`); await press('#trains [data-act="store"]'); await press('#trains [data-loco="tank"]');
  while (await page.evaluate(() => document.querySelectorAll('#trains [data-car]').length)) { if (!await page.$('#trains [data-car].on')) await press('#trains [data-car="0"]'); await press('#trains [data-carmove="0"]'); } for (let n = 0; n < 2; n++) await press('#trains [data-add="longTimber"]'); expect(!/More wagons than/.test(await page.innerText('#trains .panel')), 'no word on platforms it never calls at'); await middle(page, '#trains .strip'); await settle(); await shot('-timber'); await press('#trains [data-act="buy"]');
  await press('#trains [data-act="orders"]'); await press('#trains [data-act="allStops"]'); expect(await page.evaluate(() => [...game.world.trains.list.values()].at(-1).orders.length) === 2, 'its two stops'); await press('#trains .close');
  expect(await pass(9000, 'w.industries.wood > 0'), 'the first timber is brought'); await wait(page, 700); s = await now(); await settle(); await shot('-end');
  console.log(`halfhour: guided start ${after.toFixed(0)} min, wood ${s.wood.toFixed(0)}, first timber ${s.min.toFixed(0)}, £${Math.round(s.cash)}`); expect(s.min < 45 && s.loan === 0 && s.cash > 10000 && s.stuck === 0, `in time, with money, nobody stuck (${JSON.stringify(s)})`);
}
