// The goods engines (PLAN §54): in the store as silhouettes with the price of their plans (-locked), the plans bought by
// mouse, then the engine with a full train (-store), on a phone by touch (-phone, -phone-owned). Main: all four engines
// with trains side by side on the level; -curve: on a curve and a grade; -wheels: the wheels and rods in 4 of their 8 phases.
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0; w.money.cash = 200000; Object.assign(w.stores.have, { iron: 2000, wood: 400, coal: 900 });
    for (let y = 20; y <= 130; y++) for (let x = 20; x <= 130; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    window.D = [0, 1, 2, 3].map(i => { layPath(w.track, { x: 40, y: 60 + i * 3, side: 2, h: 0, z: 20 }, i === 3 ? '26S R 4S R 4S L 20S' : '40S'); return w.stations.addDepot(40, 60 + i * 3).id; });
    window.look = (x, y, dx = 0) => { const c = game.view.cam; c.lookAtTile(x, y, 1); c.x += dx; c.clamp(); c.moved = true; }; look(46, 64); game.trains.open('store', D[2]);
  });
  await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' }); await settle(page);
  const state = () => page.evaluate(() => ({ locked: [...document.querySelectorAll('#trains .engine.locked')].map(b => b.dataset.loco).join(), shades: document.querySelectorAll('#trains .engine .shade').length, plans: !!document.querySelector('#trains [data-act="buyPlans"]'), buy: !!document.querySelector('#trains [data-act="buy"]'), wide: (p => p.scrollWidth - p.clientWidth)(document.querySelector('#trains .panel')) }));
  await page.click('#trains [data-loco="goods"]'); await frames(page);
  let s = await state(); expect(s.locked === 'goods,stirling,heavy,s36,express,mallard' && s.shades === 6 && s.plans && !s.buy && s.wide === 0, `six silhouettes, plans to buy (${JSON.stringify(s)})`); await shot('-locked');
  await page.click('#trains [data-act="buyPlans"]'); await frames(page); s = await state(); expect(s.locked === 'stirling,heavy,s36,express,mallard' && s.buy && !s.plans, `plans bought with the mouse (${JSON.stringify(s)})`);
  for (let i = 0; i < 4; i++) await page.click('#trains [data-add="bigHopper"]'); await shot('-store'); await page.click('#trains [data-act="buy"]'); await frames(page);
  expect(await page.evaluate(() => [...game.world.trains.list.values()].some(t => t.loco === 'goods')), 'the 0-6-0 is on the line');

  // by touch on a phone
  await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => game.trains.open('store', D[3])); await frames(page);
  const tap = async sel => { await page.tap(sel); await frames(page); };
  await tap('#trains [data-loco="heavy"]'); s = await state(); expect(s.plans && s.wide === 0, `on a phone (${JSON.stringify(s)})`); await page.evaluate(() => { document.querySelector('#trains .panel').scrollTop = 0; }); await shot('-phone');
  await tap('#trains [data-act="buyPlans"]'); s = await state(); expect(s.locked === 'stirling,s36,express,mallard' && s.buy && s.wide === 0, `bought by touch (${JSON.stringify(s)})`); await shot('-phone-owned');
  for (let i = 0; i < 2; i++) await tap('#trains [data-add="bigHopper"]'); await tap('#trains [data-act="buy"]'); expect(await page.evaluate(() => [...game.world.trains.list.values()].some(t => t.loco === 'heavy')), 'the 2-8-0 is on the line');

  await page.setViewportSize({ width: 1280, height: 860 });
  await page.evaluate(() => { const w = game.world; game.trains.open(null); w.trains.buy(D[0], 'tank', ['coach', 'coach', 'coach']); w.trains.buy(D[1], 'mixed', ['coach', 'coach', 'coach']); for (let i = 0; i < 130; i++) w.step(); const x = Math.max(...[...w.trains.list.values()].map(t => t.path.at(-1).x)); look(x - 6, 64); });
  await settle(page); await shot();
  await page.evaluate(() => { const w = game.world, t = [...w.trains.list.values()].find(q => q.loco === 'heavy'); for (let i = 0; i < 2000 && t.path.at(-1).x < 74 && t.path.at(-1).y < 76; i++) w.step(); const h = t.path.at(-1); look(h.x - 3, h.y - 2); }); await settle(page); await shot('-curve');
  // the motion: side on, four of the eight phases, 4x
  const moved = await page.evaluate(async () => {
    const { Frame } = await import('./render/frame.js'), a = game.atlas, f = new Frame(320, 210), th = 3 * Math.PI / 4; f.clear(0xff4f8a52); const sums = {};
    ['goods', 'heavy'].forEach((k, r) => { for (let i = 0; i < 4; i++) { const s = a.sprite(`loco.${k}`, th, i / 4); f.comp(s, 80 + (i % 2) * 160, 40 + r * 100 + (i >> 1) * 48, 0); } });
    const c = document.createElement('canvas'); c.width = 320; c.height = 210; f.present(c.getContext('2d')); c.style.cssText = 'position:fixed;inset:0;z-index:999;width:1280px;height:840px;image-rendering:pixelated'; document.body.append(c);
    return ['goods', 'heavy'].map(k => a.phases[`loco.${k}`]).join() ;
  });
  expect(moved === '8,8', `eight phases each (${moved})`); await shot('-wheels');
}
