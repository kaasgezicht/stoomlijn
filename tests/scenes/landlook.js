// The land itself (V12c, PLAN §88): a meadow, hills, a lake's shore, a river, a town's street and a works' yard at 1x, 2x and 4x side by side
// (two a picture), by night (-night) and with the improved lighting (-light); a phone zoomed in by a pinch (-phone). Measures a frame, standing
// still and moving. VIEWS=meadow,river: only those.
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 1260, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const VIEWS = (process.env.VIEWS || 'meadow,hills,lake,river,town,works').split(','), frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy && !i.waiting && !game.view.farms.waiting && !game.view.built.sprites.info().fineWanted; }, null, { timeout: 60000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  await page.evaluate(async () => {
    await game.atlasReady; const m = game.world.map, S = m.sites, at = (x, y) => (m.inside(x, y) ? m.flagsAt(x, y) : 0), G = (x, y) => (m.inside(x, y) ? m.groundAt(x, y) : 0); game.view.clock = () => 10; game.view.waterClock = () => 0; game.view.farms.posing = true; game.view.anyGL = true;
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; };
    const best = score => { let b = [-1e9]; for (let y = 24; y < m.h - 24; y += 3) for (let x = 24; x < m.w - 24; x += 3) { const s = score(x, y); if (s > b[0]) b = [s, x + 0.5, y + 0.5]; } return b.slice(1); };
    const count = (x, y, r, f) => { let n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (f(at(x + i, y + j), G(x + i, y + j), x + i, y + j)) n++; return n; };
    const clear = f => !(f & 0x300), wet = (f, g) => g === 4, river = (f, g) => g === 4 && f & 2, step = (f, g, x, y) => { const c = m.tileCorners(x, y); return Math.max(...c) - Math.min(...c) === 1; }, works = S.industries.find(i => i.type === 'coalmine') || S.industries[0], v = [...S.villages].sort((a, b) => b.w * b.h - a.w * a.h)[0];
    window.SPOT = { meadow: best((x, y) => count(x, y, 6, (f, g) => g === 0 && clear(f)) - 2 * count(x, y, 6, step)), hills: best((x, y) => count(x, y, 6, (f, g, i, j) => g === 0 && clear(f) && step(f, g, i, j)) - (G(x, y) ? 99 : 0)), lake: best((x, y) => -Math.abs(count(x, y, 5, (f, g) => wet(f, g) && !river(f, g)) - 55) + 0.2 * count(x, y, 5, (f, g) => clear(f) && !wet(f, g))),
      river: best((x, y) => (river(at(x, y), G(x, y)) ? 40 : 0) - Math.abs(count(x, y, 4, river) - 20) + 0.4 * count(x, y, 5, (f, g) => clear(f))), town: [v.cx, v.cy], works: [works.x + works.w / 2, works.y + works.h / 2 + 1] };
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1260; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#5a8f3f'; document.body.append(c);
  });
  const show = on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on);
  const cell = (i, j, h) => page.evaluate(([i, j, h]) => { const s = document.getElementById('game'); document.getElementById('sheet').getContext('2d').drawImage(s, (s.width - 420) / 2, (s.height - h) / 2, 420, h, i * 420, j * h, 418, h - 2); }, [i, j, h]);
  const three = async (name, j, h) => { for (const [i, z] of [1, 0, -1].entries()) { await page.evaluate(([n, z]) => look(...SPOT[n], z), [name, z]); await settle(page); await cell(i, j, h); } };
  for (const [k, name] of VIEWS.entries()) { await three(name, k & 1, 400); if (k & 1 || k === VIEWS.length - 1) { await show(1); await shot(k < 2 ? '' : `-${name}`); await show(0); } }
  const pair = async (names, suffix) => { for (const [j, n] of names.entries()) await three(n, j, 400); await show(1); await shot(suffix); await show(0); }, NEW = await page.evaluate(() => !!game.view.fine);
  await page.evaluate(() => { game.hour = 21; }); await pair(['lake', 'works'], '-night');
  await page.evaluate(() => { game.settings.sunlight = true; game.hour = 17; }); await page.waitForTimeout(400); await pair(['lake', 'river'], '-light'); await page.evaluate(() => { game.settings.sunlight = false; game.hour = 12; }); await page.waitForTimeout(200);
  const cost = {}; for (const [n, z] of [['one', 1], ['two', 0], ['four', -1]]) { await page.evaluate(z => look(...SPOT.lake, z), z); await settle(page);
    cost[n] = await page.evaluate(() => { const v = game.view, out = []; for (const d of [0, 4]) { const t = []; for (let i = 0; i < 24; i++) { v.cam.x += i & 1 ? d : -d; v.cam.moved = true; v.dirty = true; const a = performance.now(); v.draw(); t.push(performance.now() - a); } out.push(+t.sort((a, b) => a - b)[12].toFixed(1)); } return out; }); }
  console.log('land:', JSON.stringify({ ...cost, chunkMB: await page.evaluate(() => game.view.chunks.info().mb) }));
  if (!NEW) return;                                      // the code of before
  // still water costs little: only what moves is drawn again; a phone, zoomed in by a pinch
  await page.evaluate(() => look(...SPOT.meadow, 0)); await settle(page);
  expect(await page.evaluate(() => { const v = game.view; v.waterClock = () => 160; v.draw(); const n = v.fine.drawn; v.waterClock = () => 0; return n < 2000; }), 'a meadow is not drawn again when the water moves');
  await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => look(...SPOT.lake, 0)); await settle(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y: 380, id: 1 }, { x: 195 + d, y: 380, id: 2 }] });
  await touch('touchStart', 40); for (let d = 48; d <= 130; d += 8) { await touch('touchMove', d); await frames(page); } await touch('touchEnd', 0); await settle(page);
  expect(await page.evaluate(() => game.view.cam.vis) === 4, 'a pinch goes on to 4x'); await shot('-phone');
}
