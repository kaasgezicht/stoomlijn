// Wildlife and village life (PLAN §95): a pasture with cows, hens in a yard, deer by a wood, a pond in summer and under ice, a village with
// people in its lanes and smoke, birds, each at 1/2, 1x, 2x and 4x side by side (two a picture); an evening and a phone. Measures a frame.
// VIEWS=cow,village: only those.
export const query = '?seed=wild&map=256&speed=0&hour=12&weather=clear';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const ALL = 'cow,deer,hen,ice,village,birds', VIEWS = (process.env.VIEWS || ALL).split(','), frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { for (let k = 0; k < 2; k++) { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy && !i.waiting && !game.view.built.sprites.info().fineWanted && !(game.close?.info().fineWanted); }, null, { timeout: 60000 }); } };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const made = await page.evaluate(async () => {
    await game.atlasReady; const { theAtlas } = await import('./ui/portrait.js'), { animalAt, herds } = await import('./render/animals.js'), { flockOf, birdAt } = await import('./render/birds.js'), { busy } = await import('./render/villagers.js'); game.close = theAtlas().close;
    const w = game.world, m = w.map, V = game.view, T = 16; V.clock = () => 10; V.waterClock = () => 0; V.farms.posing = true; V.anyGL = true;
    const beasts = herds(m), herd = k => { const zones = [...new Map(beasts.filter(a => a.kind === k).map(a => [a.zone.join(), a.zone])).values()]; let best = null, off = 1e9; for (const z of zones) { const p = beasts.filter(a => a.kind === k && a.zone.join() === z.join()).map(a => animalAt(a, 10)); if (p.length < 3 && k !== 'duck') continue; const X = p.reduce((t, q) => t + q.X, 0) / p.length, Y = p.reduce((t, q) => t + q.Y, 0) / p.length, d = Math.max(...p.map(q => Math.hypot(q.X - X, q.Y - Y))); if (d < off) { off = d; best = [X / T, Y / T]; } } return best; };
    const v = m.sites.villages.slice().sort((a, b) => b.built - a.built)[0]; let when = 0; while (busy(w.seed, when) < 0.9) when += 50;
    const { villagerSprites } = await import('./render/villagers.js'); let most = -1, tick = 0; for (let t = when; t < when + 900; t += 20) { let n = 0; villagerSprites(w, (X, Y) => X === v.cx * T && Y === v.cy * T, t, (p, X, Y) => { if (Math.hypot(X / T - v.cx, Y / T - v.cy) < 6) n++; }); if (n > most) { most = n; tick = t; } } w.tick = tick;
    let sky = null; for (let cy = 1; cy < 6 && !sky; cy++) for (let cx = 1; cx < 6 && !sky; cx++) { const f = flockOf(m, cx, cy); if (f && f.kind === 'gull') { const b = birdAt(f, 0, 10); sky = [b.X / T, b.Y / T, 60]; } }
    window.SPOT = { cow: herd('cow'), deer: herd('deer'), hen: herd('hen'), ice: herd('duck'), village: [v.cx, v.cy], birds: sky };
    window.look = ([x, y, up = 0], z) => { const c = V.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8 + up; c.clamp(); c.moved = true; };
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1280; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#5a8f3f'; document.body.append(c);
    return Object.entries(SPOT).filter(([, p]) => !p).map(([k]) => k);
  });
  expect(!made.length, `a place for each view (none: ${made})`);
  const show = on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on);
  const cell = (i, j) => page.evaluate(([i, j]) => { const s = document.getElementById('game'); document.getElementById('sheet').getContext('2d').drawImage(s, (s.width - 320) / 2, (s.height - 400) / 2, 320, 400, i * 320, j * 400, 318, 398); }, [i, j]);
  const month = q => page.evaluate(q => { game.view.when = Math.round(q * 3000); }, q);
  const row = async (name, j) => { for (const [i, z] of [2, 1, 0, -1].entries()) { await page.evaluate(([n, z]) => look(SPOT[n], z), [name, z]); await settle(page); await cell(i, j); } };
  const pair = async (names, suffix) => { for (const [j, n] of names.entries()) await row(n, j); await show(1); await shot(suffix); await show(0); };
  for (let k = 0; k < VIEWS.length; k += 2) await pair(VIEWS.slice(k, k + 2), k ? `-${VIEWS[k]}` : '');
  if (process.env.VIEWS) return;
  // winter: the pond under ice with its ducks on it, the village with all its fires lit, then a summer evening
  const smoke = () => page.evaluate(async () => { game.loop.speed = 1; const s = game.world.step; game.world.step = () => {}; await new Promise(r => setTimeout(r, 4500)); game.loop.speed = 0; game.world.step = s; });
  await page.evaluate(() => look(SPOT.village, 0)); await month(10.6); await settle(page); expect(await page.evaluate(() => !game.view.animals.list.some(a => a.kind === 'cow' && game.view.animals.there(a))), 'cows are in while snow lies');
  await row('ice', 0); for (const [i, z] of [2, 1, 0, -1].entries()) { await page.evaluate(z => look(SPOT.village, z), z); await settle(page); await smoke(); await cell(i, 1); } await show(1); await shot('-winter'); await show(0);
  await month(4); await page.evaluate(() => { game.hour = 19; }); await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => look(SPOT.village, 0)); await settle(page); await smoke(); expect(await page.evaluate(() => game.hearths.list.length > 2), 'chimneys were found'); await shot('-phone');
  await page.setViewportSize({ width: 1280, height: 800 }); await page.evaluate(() => { game.hour = 12; }); await settle(page); const cost = {};
  for (const spot of ['village', 'cow']) for (const [n, z] of [['1/2', 2], ['1', 1], ['2', 0], ['4', -1]]) { await page.evaluate(([s, z]) => look(SPOT[s], z), [spot, z]); await settle(page);
    cost[`${spot} ${n}`] = await page.evaluate(() => { const v = game.view, t = []; let q = 10; for (let i = 0; i < 30; i++) { v.clock = () => q += 0.2; const a = performance.now(); v.draw(); const b = performance.now(); game.birds.draw(document.createElement('canvas').getContext('2d'), v, v.weather, q, v.year, 12); t.push([b - a, performance.now() - b]); } const m = k => +t.map(x => x[k]).sort((a, b) => a - b)[15].toFixed(2); return [m(0), m(1)]; }); }
  console.log('wildlife: frame and birds, ms:', JSON.stringify(cost));
}
