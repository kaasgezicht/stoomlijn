// The buildings of villages and farms in the detailed style (PLAN §75): every look in two turns at 4x, 2x and 1x (-all4, -all4b,
// -all2, main), at night (-night), then a grown city at 4x, 2x and 1x (-city4, -city2, -city1, -citynight), a farm with its
// fences (-farm) and a phone zoomed in by a pinch (-phone). Measures how long a frame takes and what the sprites weigh.
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !i.waiting; }, null, { timeout: 60000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const farm = await page.evaluate(async () => {
    await game.atlasReady; const w = game.world, m = w.map, V = m.sites.villages; game.view.clock = () => 10; game.view.waterClock = () => 0;
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; };
    window.city = V.slice().sort((a, b) => b.w * b.h - a.w * a.h)[0]; w.villages.gain(city, 1e6); for (let n = 0; n < 300 * 40; n++) w.step();
    // a field with one of everything
    const KINDS = { cottage: 6, house: 4, inn: 2, terrace: 4, shop: 4, farmhouse: 3, block: 6, church: 2, townhall: 1, barn: 2 }, BIG = { church: [2, 1], townhall: [2, 2], barn: [2, 1] };
    window.F = [30, 30]; const keep = m.objects.filter(o => o.x > 80 || o.y > 80), all = []; let id = 1e6;
    for (let y = 10; y < 78; y++) for (let x = 10; x < 78; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    const list = Object.entries(KINDS).flatMap(([k, n]) => Array.from({ length: n }, (_, v) => [k, v]));
    for (const rot of [0, 2]) { let u = 0, row = 0; for (const [kind, v] of list) { const [len, dep] = BIG[kind] || [1, 1]; if (u + 2 > 14) { u = 0; row++; } const s = u * 2 + row * 3 - 14, t = row * 3 - 8; all.push({ id: id++, kind, v, rot, z: 5, w: len, h: dep, x: Math.round(F[0] + (rot ? 26 : 0) + (s + t) / 2 + 4), y: Math.round(F[1] + (rot ? 26 : 0) + (t - s) / 2) }); u += BIG[kind] ? 1.5 : 1; } }
    m.setSites([...keep, ...all], m.sites); m.setCorner(30, 30, 5); for (let y = 10; y < 78; y += 8) for (let x = 10; x < 78; x += 8) { m.setCorner(x, y, 4); m.setCorner(x, y, 5); }
    window.ALL = all; const f = m.sites.farms.find(f => f.x > 90 || f.y > 90); return [f.x + f.w / 2, f.y + f.h / 2];
  });
  const at = async (x, y, z, name) => { await page.evaluate(([x, y, z]) => look(x, y, z), [x, y, z]); await settle(page); if (name !== undefined) await shot(name); };
  const c = await page.evaluate(() => [city.cx, city.cy]), t0 = Date.now();
  await at(33, 28, 1, ''); await at(33, 28, 0, '-all2'); const two = Date.now() - t0;
  await at(31, 25, -1, '-all4'); await at(36, 31, -1, '-all4b'); await at(57, 51, -1, '-back4');
  await page.evaluate(() => { game.hour = 21; }); await at(33, 28, 0, '-night'); await page.evaluate(() => { game.hour = 12; });
  await at(...c, 1, '-city1'); await at(...c, 0, '-city2'); await at(...c, -1, '-city4');
  const cost = await page.evaluate(() => {
    const v = game.view, one = (dx, still) => { v.cam.x += dx; v.cam.moved = true; const a = performance.now(); v.draw(); return performance.now() - a; }, mid = (n, dx) => { const t = Array.from({ length: n }, (_, i) => one(i & 1 ? dx : -dx)).sort((a, b) => a - b); return +t[n >> 1].toFixed(1); };
    const out = {}; mid(4, 0); out.still = mid(15, 0); out.moving = mid(16, 4); return { ...out, ...(v.built ? v.built.sprites.info() : {}), chunkMB: v.chunks.info().mb };
  });
  await page.evaluate(() => { game.hour = 21; }); await at(...c, -1, '-citynight'); await page.evaluate(() => { game.hour = 12; });
  await at(...c, 0); cost.two = await page.evaluate(() => { const v = game.view, t = []; for (let i = 0; i < 16; i++) { v.cam.x += i & 1 ? 4 : -4; v.cam.moved = true; const a = performance.now(); v.draw(); t.push(performance.now() - a); } return +t.sort((a, b) => a - b)[8].toFixed(1); });
  console.log('buildings:', JSON.stringify({ two, ...cost })); expect(cost.fineMB === undefined || cost.fineMB <= 40, `the sprites stay within 40 MB (${JSON.stringify(cost)})`);
  await at(...farm, 0, '-farm');
  const bare = await page.evaluate(() => !game.view.built || game.view.last.bare.size > 0); expect(bare, 'the land is drawn without them, they on top');
  await page.setViewportSize({ width: 390, height: 780 }); await at(...c, 0); await frames(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y: 380, id: 1 }, { x: 195 + d, y: 380, id: 2 }] });
  await touch('touchStart', 40); for (let d = 48; d <= 130; d += 8) { await touch('touchMove', d); await frames(page); } await touch('touchEnd', 0); await settle(page);
  expect(await page.evaluate(() => game.view.cam.vis) === 4, 'a pinch goes on to 4x'); await shot('-phone');
}
