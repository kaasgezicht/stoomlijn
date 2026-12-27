// The guided start (PLAN §57), played to the end with the mouse; scene guidephone: on a phone by touch, and skipped. Main picture: the
// first step with its rings. -end, -stations, -depot, -buy, -run, -done: later steps; -loop, -loop1, -loop2: the turning loops.
export const query = '?seed=c&map=256&speed=0&guide=1';
export const device = { viewport: { width: 1200, height: 860 }, deviceScaleFactor: 1, hasTouch: true };

const settle = page => page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0; }, null, { timeout: 20000 });
export const wait = (page, n = 300) => page.waitForTimeout(n);
const text = page => page.evaluate(() => document.querySelector('#build .guide').innerText.replace(/\s+/g, ' '));
export const middle = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (e.closest('.panel')) e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return { x, y, free: e.contains(document.elementFromPoint(x, y)) }; }, sel);
/** Where the card's place is on the page, and whether nothing lies over it. */
const place = page => page.evaluate(() => { const [x, y] = game.guide.now.at, c = game.view.cam, m = game.world.map, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = m.corner(x, y) * 8, cv = document.getElementById('game'), r = cv.getBoundingClientRect(), px = r.left + (c.W / 2 + (X - Y - c.x) * c.vis) * r.width / c.W, py = r.top + (c.H / 2 + ((X + Y) / 2 - Z - c.y) * c.vis) * r.height / c.H; return { x: px, y: py, free: document.elementFromPoint(px, py) === cv }; });

export async function play(page, tap, { shot, expect }, pre) {
  const press = async (sel, what = sel) => { const p = await middle(page, sel); expect(p.free, `${what} can be pressed`); await tap(p.x, p.y); await wait(page); };
  const go = async (dx = 0) => { await press('#build [data-guide="show"]'); await wait(page, 500); await settle(page); const p = await place(page); expect(p.free, `the place is in view (${await text(page)})`); await tap(p.x + dx, p.y); await wait(page); };
  // the card is made anew five times a second at most, later when the machine is busy, and steps aside for a message (9 s): it gets time, but must come to say this
  const says = async re => { for (let k = 0; k < 120 && !re.test(await text(page)); k++) await wait(page, 100); const t = await text(page); expect(re.test(t), `${re}: ${t}`); }, shines = () => page.evaluate(() => document.body.dataset.guide);
  await page.waitForFunction(() => game.guide.now && !game.world.guide.looking, null, { timeout: 60000 }); await wait(page, 700); await settle(page);
  await says(/Build a line.*Join \w+/); expect(await shines() === 'route', 'the Route tool shines'); await shot(pre);
  await press('#build [data-tool="route"]'); await says(/Tap the ring/); await go(9);                       // beside the ring: it counts
  await says(/Now the ring/); await go(-9); await page.waitForFunction(() => !game.build.route.busy, null, { timeout: 30000 }); await wait(page);
  await says(/green button/); expect(await page.evaluate(() => game.build.route.via.length) === 2, 'both ends stay straight'); await shot(`${pre}-end`); await press('#build [data-act="build"]');
  await says(/Two stations/); await press('#build [data-tool="station"]'); await go(); await shot(`${pre}-stations`); await press('#build [data-act="build"]');
  await says(/Tap the ring|needs one too/); await go(); await press('#build [data-act="build"]');
  await says(/A depot/); await press('#build [data-tool="depot"]'); await go(); await wait(page, 400); await says(/Put the tool away/); await press('#build [data-act="cancel"]');
  await says(/Tap the depot/); await shot(`${pre}-depot`); await go(); await says(/Press Store/); await press('#trains [data-act="store"]'); await says(/Press Buy/); await middle(page, '#trains [data-act="buy"]'); await shot(`${pre}-buy`); await press('#trains [data-act="buy"]');
  await says(/Off it goes.*Press Route/); await press('#trains [data-act="orders"]'); await says(/All suitable stations/); await press('#trains [data-act="allStops"]');
  await says(/finds its own way/); await shot(`${pre}-run`); const cash = await page.evaluate(() => game.world.money.cash); expect(cash > 20000, `money is left without a loan (${cash})`);
  for (let k = 0; k < 40 && !(await page.evaluate(() => { const w = game.world; for (let i = 0; i < 200 && !w.goals.places.size; i++) w.step(); return w.goals.places.size; })); k++);
  await wait(page, 500); await says(/Turning loops.*A loop at both ends/); expect(await shines() === 'template', 'the Junctions tool shines'); await shot(`${pre}-loop`);
  await press('#build [data-tool="template"]');
  for (let k = 0; k < 2; k++) {
    await says(/Tap the ring/); await go(k ? -9 : 9); await wait(page, 400); await shot(`${pre}-loop${k + 1}`);
    if (await page.evaluate(() => game.build.state.check?.status === 'red')) { await says(/train is in the way/); for (let n = 0; n < 40 && await page.evaluate(() => game.build.state.check?.status === 'red'); n++) { await page.evaluate(() => { for (let i = 0; i < 100; i++) game.world.step(); }); await wait(page, 60); } }
    await says(/green button/); await press('#build [data-act="build"]');
  }
  expect(await page.evaluate(() => { const w = game.world, T = [...w.trains.list.values()][0]; for (let i = 0; i < 4000; i++) w.step(); let back = 0; for (let i = 0; i < 3000; i++) { w.step(); if (T.v > 0 && T.flip) back++; } return back; }) === 0, 'the engine stays in front from now on');
  await wait(page, 500); await says(/Your railway runs/); await shot(`${pre}-done`); await press('#build [data-guide="goals"]');
  expect(await page.evaluate(() => /Carry 50 passengers/.test(document.getElementById('money').innerText) && document.querySelector('#build .guide').hidden && !game.world.guide.on), 'it ends with the milestones');
}

export const run = (page, ctx) => play(page, (x, y) => page.mouse.click(x, y), ctx, '');
