// The five works in the detailed style (PLAN §77), all together in both their turns at 1x (main, -all1t), each at 2x (-factory2 …)
// and in both turns at 4x (-factory, -factoryt …), at night (-night4, -night2, -night1) and a phone zoomed in by a pinch (-phone). Measures how long a frame takes and what the sprites weigh.
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12';
export const device = { viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !i.waiting; }, null, { timeout: 60000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.addStyleTag({ content: '#note, #toasts, #hud, #build, #zoom, #trains { display: none !important; }' });
  await page.evaluate(async () => {
    await game.atlasReady; const { GROUND } = await import('./sim/map.js'), w = game.world, m = w.map; game.view.clock = () => 10; game.view.waterClock = () => 0;
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= z < 0 ? 64 : 30; c.clamp(); c.moved = true; };
    for (let j = 10; j <= 110; j++) for (let i = 10; i <= 110; i++) { m.setCorner(i, j, 5); if (i < 110 && j < 110) { m.setGround(i, j, 0); m.setFlags(i, j, 0); } }
    const SIZE = { sawmill: [8, 4], workshop: [6, 3], coalmine: [8, 4], ironmine: [7, 4], factory: [10, 4] }, AT = { sawmill: [-11, -8], workshop: [2, -12], coalmine: [14, -6], ironmine: [-7, 9], factory: [9, 9] }, more = []; window.W = {};
    for (const rot of [0, 1]) for (const [type, [len, dep]] of Object.entries(SIZE)) {
      const [s, t] = AT[type], cx = (rot ? 76 : 36) + (s + t) / 2, cy = (rot ? 76 : 36) + (t - s) / 2, [a, b] = rot ? [dep, len] : [len, dep], x = Math.round(cx - a / 2), y = Math.round(cy - b / 2), old = m.sites.industries.find(i => i.type === type), id = 900 + more.length;
      for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) m.setGround(x + i, y + j, GROUND.yard);
      m.sites.industries.push({ ...old, id, x, y, w: a, h: b, rot, z: 5, track: rot ? [x + a - 1, y, x + a - 1, y + b - 1] : [x, y + b - 1, x + a - 1, y + b - 1] }); const ind = w.industries.get(old.id); if (ind) w.industries.list.set(id, { ...ind, id, stock: 60 });
      more.push({ id: 1e6 + id, kind: type, x, y, w: a, h: b, rot: rot ? 3 : 0, z: 5, v: 0 }); W[type + (rot ? 't' : '')] = [x + a / 2, y + b / 2];
    }
    m.setSites([...m.objects.filter(o => o.x > 115 || o.y > 115), ...more], m.sites); for (let y = 10; y < 110; y += 8) for (let x = 10; x < 110; x += 8) { m.setCorner(x, y, 4); m.setCorner(x, y, 5); }
    for (let n = 0; n < 40; n++) w.step();
  });
  const at = async (p, z, name) => { await page.evaluate(([p, z]) => look(...(typeof p === 'string' ? W[p] : p), z), [p, z]); await settle(page); if (name !== undefined) await shot(name); }, hour = h => page.evaluate(h => { game.hour = h; }, h);
  const t0 = Date.now(); await at([36, 36], 1, ''); await at([76, 76], 1, '-all1t');
  for (const k of ['sawmill', 'workshop', 'coalmine', 'ironmine', 'factory']) await at(k, 0, `-${k}2`); const two = Date.now() - t0;
  for (const k of ['sawmill', 'workshop', 'coalmine', 'ironmine', 'factory']) for (const q of ['', 't']) await at(k + q, -1, `-${k}${q}`);
  const cost = await page.evaluate(() => {
    const v = game.view, one = dx => { v.cam.x += dx; v.cam.moved = true; const a = performance.now(); v.draw(); return performance.now() - a; }, mid = (n, dx) => { const t = Array.from({ length: n }, (_, i) => one(i & 1 ? dx : -dx)).sort((a, b) => a - b); return +t[n >> 1].toFixed(1); }, out = {};
    for (const [n, z] of [['at1', 1], ['at2', 0], ['at4', -1]]) { look(...W.factory, z); mid(4, 0); out[n] = [mid(13, 0), mid(14, 4)]; } return { ...out, ...v.built.sprites.info() };
  });
  console.log('works:', JSON.stringify({ two, ...cost })); expect(cost.fineMB <= 40, `the sprites stay within 40 MB (${JSON.stringify(cost)})`);
  await hour(21); await at('factory', -1, '-night4'); await at('coalmine', 0, '-night2'); await at([36, 36], 1, '-night1'); await hour(12);
  await page.setViewportSize({ width: 390, height: 780 }); await at('coalmine', 0); await frames(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y: 380, id: 1 }, { x: 195 + d, y: 380, id: 2 }] });
  await touch('touchStart', 40); for (let d = 48; d <= 130; d += 8) { await touch('touchMove', d); await frames(page); } await touch('touchEnd', 0); await settle(page);
  expect(await page.evaluate(() => game.view.cam.vis) === 4, 'a pinch goes on to 4x'); await shot('-phone');
}
