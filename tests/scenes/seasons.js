// The seasons (L1b, PLAN §91): one view in four seasons at four times of the day (seasons.png); a village and a wood in spring, summer, autumn and winter
// at 1x, 2x and 4x, a picture a season; a farm with its hedges and lanes; the improved lighting (-light). Measures what a new step of the year costs, checks
// that nothing goes missing while the land is drawn anew, and looks at a phone. VIEWS=autumn,winter: only those.
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 1260, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const MONTHS = { spring: 1.4, summer: 4.2, autumn: 7.6, winter: 10 }, frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy && !i.waiting && !game.view.farms.waiting && !game.view.built.sprites.info().fineWanted; }, null, { timeout: 60000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(30000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  await page.evaluate(async () => {
    await game.atlasReady; const m = game.world.map, S = m.sites, v = game.view; v.clock = () => 10; v.waterClock = () => 0; v.farms.posing = true; v.anyGL = true;
    const count = (x, y, r, f) => { let n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (m.inside(x + i, y + j) && f(m.flagsAt(x + i, y + j))) n++; return n; }, broad = f => (f & 0x300) && (f >> 10 & 3) === 0;
    window.look = (x, y, z) => { const c = v.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; };
    window.month = n => { v.when = Math.round(n * 3000); }; let wood = [-1]; for (let y = 24; y < m.h - 24; y += 3) for (let x = 24; x < m.w - 24; x += 3) { const n = count(x, y, 7, broad); if (n < 150 && n > wood[0]) wood = [n, x + 0.5, y + 0.5]; }
    const town = [...S.villages].sort((a, b) => count(Math.round(b.cx), Math.round(b.cy), 12, broad) - count(Math.round(a.cx), Math.round(a.cy), 12, broad))[0], farm = S.farms[0]; window.SPOT = { village: [town.cx, town.cy], wood: wood.slice(1), farm: [farm.x + 6, farm.y + 6] };
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1260; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none'; document.body.append(c);
  });
  const show = on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on);
  const cell = (x, y, w, h) => page.evaluate(([x, y, w, h]) => { const s = document.getElementById('game'); document.getElementById('sheet').getContext('2d').drawImage(s, (s.width - w) / 2, (s.height - h) / 2, w, h, x, y, w - 2, h - 2); }, [x, y, w, h]);
  const only = process.env.VIEWS?.split(',');
  for (const [name, m] of Object.entries(MONTHS)) {
    if (only && !only.includes(name)) continue; await page.evaluate(m => month(m), m);
    for (const [j, spot] of ['village', 'wood'].entries()) for (const [i, z] of [1, 0, -1].entries()) { await page.evaluate(([s, z]) => look(...SPOT[s], z), [spot, z]); await settle(page); await cell(i * 420, j * 400, 420, 400); }
    await show(1); await shot(`-${name}`); await show(0);
  }
  for (const [i, m] of Object.values(MONTHS).entries()) { await page.evaluate(m => { month(m); look(...SPOT.farm, 1); }, m); await settle(page); await cell((i & 1) * 630, (i >> 1) * 400, 630, 400); } await show(1); await shot('-farm'); await show(0);
  if (only) return;

  // the sheet: seasons across, hours down
  for (const [i, m] of Object.values(MONTHS).entries()) for (const [j, h] of [7, 12, 18.6, 23].entries()) { await page.evaluate(([m, h]) => { month(m); game.hour = h; look(...SPOT.village, 1); }, [m, h]); await settle(page); await cell(i * 315, j * 200, 315, 200); }
  await show(1); await shot(''); await show(0); await page.evaluate(() => { game.hour = 12; });

  // a new step of the year while the view stands: no land missing, no frame slow, all of it there soon
  const cost = {}; for (const [key, z] of [['one', 1], ['two', 0], ['four', -1], ['half', 2]]) {
    await page.evaluate(z => { month(6.9); look(...SPOT.wood, z); }, z); await settle(page);
    cost[key] = await page.evaluate(async () => { const v = game.view, t = []; let missing = 0, last = 0; month(7.6); const t0 = performance.now(); while (performance.now() - t0 < 2600) { const a = performance.now(); v.dirty = true; v.draw(); t.push(performance.now() - a); missing = Math.max(missing, v.last.missing); const i = v.info(); if (i.queued || i.busy || i.waiting) last = performance.now() - t0; await new Promise(r => setTimeout(r)); } t.sort((a, b) => a - b); return { p50: +t[t.length >> 1].toFixed(1), p95: +t[Math.floor(t.length * 0.95)].toFixed(1), ready: Math.round(last), missing }; });
    expect(!cost[key].missing, `no land goes missing at a new step of the year (${key})`);
  }
  console.log('seasons:', JSON.stringify(cost), JSON.stringify(await page.evaluate(() => ({ ...game.view.built.sprites.info(), chunkMB: game.view.chunks.info().mb }))));
  // the colours really differ, at every zoom
  const seen = []; for (const z of [1, 0]) for (const m of Object.values(MONTHS)) { await page.evaluate(([m, z]) => { month(m); look(...SPOT.wood, z); }, [m, z]); await settle(page); seen.push(await page.evaluate(z => {      // the same land at both: the middle quarter at 1x
    const s = document.getElementById('game'), x = document.createElement('canvas').getContext('2d'); const q = z ? 4 : 1; x.drawImage(s, s.width * (1 - 1 / q) / 2, s.height * (1 - 1 / q) / 2, s.width / q, s.height / q, 0, 0, 300, 150); const a = x.getImageData(0, 0, 300, 150).data; let r = 0, g = 0; for (let k = 0; k < a.length; k += 4) { r += a[k]; g += a[k + 1]; } return +(r / g).toFixed(3); }, z)); }
  expect(seen[2] > seen[0] + 0.12 && seen[6] > seen[4] + 0.12 && Math.abs(seen[2] - seen[6]) < 0.12, `autumn is redder than spring, as much so at 1x as at 2x (${seen})`);
  await page.evaluate(() => { game.settings.sunlight = true; game.hour = 17; }); await page.waitForTimeout(300);
  for (const [i, m] of [7.6, 10].entries()) for (const [j, z] of [1, 0].entries()) { await page.evaluate(([m, z]) => { month(m); look(...SPOT.wood, z); }, [m, z]); await settle(page); await cell(i * 630, j * 400, 630, 400); } await show(1); await shot('-light'); await show(0);
  await page.evaluate(() => { game.settings.sunlight = false; game.hour = 12; month(7.6); }); await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => look(...SPOT.village, 0)); await settle(page); await shot('-phone');
}
