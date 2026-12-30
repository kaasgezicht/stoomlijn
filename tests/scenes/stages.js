// One thing after another (S4, PLAN §118.3), on a phone: the build bar at the start and after each stage (-0 to -4), the message of one (-wood), what comes next in
// Milestones (-next), a works that waits (-works, by a tap on it), the store's engines and wagons (-store), what may be sold (-iron), iron running low (-low), New game (-new).
export const query = '?seed=d1&map=256&speed=0';
export const stages = true;
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const wait = (page, n = 450) => page.waitForTimeout(n), text = (page, q) => page.evaluate(s => document.querySelector(s)?.innerText || '', q);
const BAR = ['pieces', 'draw', 'route', 'template', 'halt', 'station', 'depot', 'terraform', 'demolish'];

export async function run(page, { shot, expect }) {
  const bar = () => page.evaluate(() => [...document.querySelectorAll('#build .dock [data-tool]')].filter(b => b.offsetWidth).map(b => b.dataset.tool));
  const wide = () => page.evaluate(() => { const d = document.querySelector('#build .dock'); return document.documentElement.scrollWidth - innerWidth + Math.max(0, d.getBoundingClientRect().right - innerWidth); });
  const quiet = () => page.evaluate(() => { game.teller.clear(); document.querySelector('#note').hidden = true; });       // the message is read
  const same = (a, b) => a.length === b.length && b.every(k => a.includes(k));
  await wait(page, 1200); let b = await bar(); expect(same(b, BAR), `only what carries passengers (${b})`); expect(await wide() <= 0, 'the bar fits'); await shot('-0');
  await page.keyboard.press('i'); expect(await page.evaluate(() => game.build.state?.tool ?? null) !== 'signals', 'the key of a tool that isn\'t there does nothing');

  // a works that waits, by a tap on it
  await page.evaluate(() => { const w = game.world, i = w.map.sites.industries.find(q => q.type === 'ironmine'), c = game.view.cam; c.lookAtTile(i.x + i.w / 2, i.y + i.h / 2, 0); c.y += 100; c.clamp(); c.moved = true; }); await wait(page, 1500);
  await page.touchscreen.tap(195, 190); await wait(page); const t = await text(page, '#trains .panel'); expect(/Iron is not open yet. To open it: bring 100 t of logs to a wood workshop, or carry 4,000 passengers/.test(t), `its panel says when (${t})`); await shot('-works');
  await page.evaluate(() => game.trains.open(null));

  // Milestones: the next stage and how far
  await page.tap('#hud .cash'); await page.tap('#money [data-tab="goals"]'); await wait(page); expect(/Next: Signals[\s\S]*carry 50 passengers \(0\)/.test(await text(page, '#money')), `what comes next (${(await text(page, '#money')).slice(0, 200)})`);
  await page.evaluate(() => { const w = game.world; w.passengers.carried = 60; for (let i = 0; i < 10; i++) w.step(); w.passengers.carried = 400; w.goals.places.add(1); }); await wait(page);
  expect(/Next: Wood[\s\S]*have 2 trains \(0\)[\s\S]*or[\s\S]*carry 1,000 passengers \(400\)/i.test(await text(page, '#money')), `then wood, both ways in (${(await text(page, '#money')).slice(0, 300)})`); await shot('-next');
  await page.click('#money .close'); await quiet(); await wait(page, 300); b = await bar(); expect(same(b, [...BAR, 'signals']), `signals (${b})`); await shot('-1');

  // the store before wood, with only what is open
  const id = await page.evaluate(async () => { const { layPath } = await import('./sim/track/lay.js'), w = game.world; for (let y = 100; y < 130; y++) for (let x = 100; x < 150; x++) { w.map.setCorner(x, y, 5); w.map.setFlags(x, y, 0); w.map.setGround(x, y, 0); } layPath(w.track, { x: 104, y: 110, side: 2, h: 0, z: 20 }, '30S'); w.money.cash = 1e6; const d = w.stations.addDepot(104, 110); game.trains.open('store', d.id); return d.id; });
  await wait(page, 900); const shop = () => page.evaluate(() => [[...document.querySelectorAll('#trains [data-loco]')].map(e => e.dataset.loco), [...document.querySelectorAll('#trains [data-add]')].map(e => e.dataset.add)]);
  let [l, c] = await shop(); expect(same([...new Set(l)], ['terrier', 'tank', 'goods', 'mixed', 'stirling', 'heavy', 's36', 'express', 'mallard']) && c.length && c.every(k => /oach|irst/.test(k)), `every engine from the start, the weakest first; coaches only (${l} | ${c})`); await shot('-store'); await page.evaluate(() => game.trains.open(null));

  // wood, iron, coal: each a message, a button more
  const next = async (set, n, word, plus, label) => {
    await page.evaluate(s => { const w = game.world; for (let i = 0; i < 3000; i++) w.step(); Object.assign(s === 'coal' ? w.stages : s === 'wood' ? w.passengers : w.industries, { [s === 'coal' ? 'ore' : s === 'wood' ? 'carried' : 'wood']: s === 'wood' ? 1000 : 100 }); for (let i = 0; i < 10; i++) w.step(); game.view.cam.moved = true; }, set);
    await wait(page, 700); expect(word.test(await text(page, '#note')), `the message (${await text(page, '#note')})`); if (n === 2) await shot('-wood');
    b = await bar(); expect(same(b, [...BAR, 'signals', ...plus]), `${set}: ${b}`); expect(await wide() <= 0, 'the bar fits'); if (label) expect(await text(page, '#build [data-tool="bulk"] small') === label, `called ${label}`); await quiet(); await shot(`-${n}`);
  };
  await next('wood', 2, /Wood is open/, ['wood']); await next('iron', 3, /Iron is open/, ['wood', 'bulk'], 'Iron'); await next('coal', 4, /Coal is open/, ['wood', 'bulk'], 'Coal & iron');
  await page.evaluate(d => game.trains.open('store', d), id); await wait(page, 600); [l, c] = await shop(); expect(l.includes('mallard') && l.includes('crane') && c.includes('bigHopper') && c.includes('longTimber'), 'all is for sale'); await page.evaluate(() => game.trains.open(null));

  // the supplies: the start isn't for sale, and a word when one runs low
  await page.tap('#stores [data-good="iron"]'); await wait(page); await page.evaluate(() => { game.world.stores.have.iron = 200; for (let i = 0; i < 10; i++) game.world.step(); }); await wait(page); expect(/iron is running low/.test(await text(page, '#note')), 'iron runs low'); await shot('-low');
  await page.evaluate(() => { document.querySelector('#money .close')?.click(); }); await wait(page, 200); await page.tap('#note'); await wait(page); expect(/Bring iron ore/.test(await text(page, '#money')), `a tap opens its panel, which says where it comes from (${(await text(page, '#money')).slice(0, 80)})`); await shot('-iron');
  expect(await page.evaluate(() => { const w = game.world; return w.stores.sell('iron', 10) === 'kept'; }), 'the start can\'t be sold');

  // New game: everything open
  await page.evaluate(() => document.querySelector('#money .close')?.click()); await page.tap('#hud .menu'); await wait(page); await page.evaluate(() => [...document.querySelectorAll('#menu button')].find(q => /New game/.test(q.innerText))?.click()); await wait(page, 900);
  expect(await page.evaluate(() => { const e = document.querySelector('[data-f=open]'); e?.scrollIntoView({ block: 'center' }); return e && !e.checked; }), 'a switch in New game, off'); await wait(page); await shot('-new');
  await shot();
}
