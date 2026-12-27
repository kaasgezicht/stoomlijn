// Water towers and coal stages (J3a, PLAN §47). Main picture: a tender engine taking water beside one of each,
// on lines both ways across the screen. -run: the spout swinging out and running. By mouse: the Depot tool's
// Water tower choice, its ghost, Build. On a phone, by touch: a coal stage, its panel, the train's panel.
export const wander = true;
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const look = (page, x, y, zoom) => page.evaluate(([x, y, z]) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= 40 + 24; c.clamp(); c.moved = true; }, [x, y, zoom]);
const spot = (page, x, y) => page.evaluate(async ([x, y]) => { const { toScreen } = await import('./render/ghost.js'), c = game.view.cam, r = document.getElementById('game').getBoundingClientRect(), [a, b] = toScreen(c, (x + 0.5) * 16, (y + 0.5) * 16, 40); return [r.left + a * r.width / c.W, r.top + b * r.height / c.H]; }, [x, y]);
const middle = (page, sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
const text = (page, sel) => page.evaluate(s => document.querySelector(s).innerText, sel);

export async function run(page, { shot, expect }) {
  const ids = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0; w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, wood: 900, coal: 300 });
    for (let y = 20; y <= 110; y++) for (let x = 20; x <= 110; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    layPath(w.track, { x: 25, y: 60, side: 2, h: 0, z: 20 }, '70S'); layPath(w.track, { x: 66, y: 25, side: 3, h: 2, z: 20 }, '30S');
    return [[25, 60, 'mixed', ['coach', 'coach']], [66, 25, 'tank', ['coach']]].map(([x, y, l, c]) => { const d = w.stations.addDepot(x, y), t = w.trains.buy(d.id, l, c); return t.id || t.why; });
  });
  expect(ids.every(Number.isInteger), `two trains (${ids})`);
  await page.addStyleTag({ content: '#note { display: none !important; }' });

  // a tower with the mouse
  await look(page, 60, 58, 1); await settle(page);
  await page.click('#build [data-tool="depot"]'); expect(/gold circle/.test(await text(page, '#build .status')), 'the tool starts with depots');
  await page.click('#build [data-line="water"]'); await page.mouse.move(...await spot(page, 60, 60)); await frames(page);
  expect(/Water tower/.test(await text(page, '#build .status')), 'the ghost follows the mouse'); expect(await page.evaluate(() => document.querySelector('#build [data-act="build"]').hidden), 'nothing to build before a tap');
  await page.mouse.click(...await spot(page, 60, 59)); await frames(page); await shot('-ghost');
  await page.click('#build [data-act="build"]'); await frames(page);
  expect(await page.evaluate(() => game.world.lineside.at(60, 59)?.type) === 'water', 'a water tower on the far side');
  await page.mouse.click(...await spot(page, 57, 65)); await page.waitForTimeout(400); expect(/beside straight/.test(await text(page, '#build .status')), `open land: a reason (${await text(page, '#build .status')})`);
  await page.click('#build [data-tool="depot"]');

  // the others, and both trains low: they stop there, tender and tanks at the spout
  const at = await page.evaluate(([a, b]) => {
    const w = game.world, put = (t, x, y) => { const r = w.builder.lineside(w.lineside.plan(t, x, y)); return r.id || r.why; }, why = [put('coal', 55, 59), put('water', 65, 46), put('coal', 67, 41), put('water', 64, 61)];
    const [p, q] = [a, b].map(i => w.trains.list.get(i)); p.water = 2; q.water = 1;
    for (let i = 0; i < 6000 && !(p.work === 'water'); i++) w.step();
    for (let i = 0; i < 25; i++) w.step(); game.view.cam.moved = true; return { why, work: p.work, q: q.work, left: p.wait, water: p.water };
  }, ids);
  expect(at.work === 'water' && at.water === 14, `the tender engine takes water (${JSON.stringify(at)})`);
  await look(page, 58, 58, 0); await settle(page); await shot();

  // the arm: out, running, back
  await page.evaluate(() => { const c = document.createElement('canvas'); c.id = 'strip'; c.width = 1200; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;width:1200px;height:800px;z-index:99;display:none'; document.body.append(c); });
  const goTo = f => page.evaluate(([id, f]) => { const w = game.world, t = w.trains.list.get(id), o = [...w.lineside.list.values()].find(o => o.type === f[0] && o.tx === f[1]); let i = 0;
    if (f[2]) { t.water = 1; w.lineside.call(t, o.id); } while (i++ < f[3]) w.step(); game.view.cam.moved = true; return `${t.work} ${t.wait}`; }, [ids[0], f]);
  const strip = async k => { await settle(page); await page.evaluate(k => { const g = document.querySelector('canvas:not(#strip)'), f = g.width / innerWidth, x = document.getElementById('strip').getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(g, 400 * f, 220 * f, 400 * f, 400 * f, (k % 3) * 400, Math.floor(k / 3) * 400, 400, 400); }, k); };
  const seen = []; await look(page, 60.5, 59.5, 0);
  for (const [k, f] of [['water', 60, true, 1], ['water', 60, false, 4], ['water', 60, false, 3], ['water', 60, false, 6], ['water', 60, false, 90]].entries()) { seen.push(await goTo(f)); await strip(k); }
  const coal = await page.evaluate(id => { const w = game.world, t = w.trains.list.get(id); for (let i = 0; i < 6000 && !(t.work === 'coal' && t.wait < 90); i++) { t.coal = t.work ? t.coal : Math.min(t.coal, 5); w.step(); } game.view.cam.moved = true; return `${t.work} ${t.served}`; }, ids[0]); expect(/^coal/.test(coal), `coal from the stage (${coal})`); await look(page, 55.5, 59.5, 0); await strip(5);
  await page.evaluate(() => { document.getElementById('strip').style.display = 'block'; }); await shot('-run'); await page.evaluate(() => document.getElementById('strip').remove());
  expect(seen.slice(0, 4).every(s => /^water/.test(s)), `the strip (${seen})`);

  // the other line, nearest the camera and seen from the other side
  const q = await page.evaluate(id => { const w = game.world, t = w.trains.list.get(id); for (let i = 0; i < 9000 && !t.work; i++) { if (t.v > 1) { t.water = Math.min(t.water, 1); t.coal = Math.min(t.coal, 2); } w.step(); } for (let i = 0; i < 22; i++) w.step(); game.view.cam.moved = true; return t.work; }, ids[1]);
  expect(q === 'water' || q === 'coal', `the tank engine calls (${q})`); await look(page, 66, 44, 0); await settle(page); await shot('-tank');

  // a phone, by touch
  await page.setViewportSize({ width: 390, height: 780 }); await look(page, 80, 60, 0); await settle(page);
  await page.touchscreen.tap(...await middle(page, '#build [data-tool="depot"]')); await page.touchscreen.tap(...await middle(page, '#build [data-line="coal"]')); await page.touchscreen.tap(...await spot(page, 80, 60)); await page.waitForTimeout(150); await frames(page); await shot('-phone');
  await page.touchscreen.tap(...await middle(page, '#build [data-act="build"]')); await page.waitForTimeout(150); expect(await page.evaluate(() => game.world.lineside.at(80, 61)?.type) === 'coal', 'a coal stage by touch, on the near side');
  await page.touchscreen.tap(...await middle(page, '#build [data-tool="depot"]')); await page.waitForTimeout(100); await settle(page);
  await page.touchscreen.tap(...await spot(page, 80, 61)); await page.waitForTimeout(350); expect(/Coal stage/.test(await text(page, '#trains .panel')) && /40% full/.test(await text(page, '#trains .panel')), `a tap opens its panel (${await text(page, '#trains .panel')})`); await shot('-panel');
  await page.evaluate(id => game.trains.open('train', id), ids[0]); await page.waitForTimeout(350); expect(/Water [\d.]+ of 14 m³/.test(await text(page, '#trains .panel')), 'the train panel shows its water'); await shot('-train');
}
