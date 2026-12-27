// The closest zoom, 4x (PLAN §69): the DR Class 01 made on the device in a worker, its wheels and rods drawn for the exact
// position of the wheels, on finer track. By day (main), at night (-night), on a curve (-curve), one wheel turn in 32
// pictures (-strip), on a phone (-phone), and among a station, points, a bridge and a build plan (-line). Reached by the zoom button, a tap or a pinch. Measures frame times and memory.
export const query = '?seed=7&map=256&speed=0&hour=12';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !i.waiting && !game.atlas.close.info().fineWanted; }, null, { timeout: 30000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 900000; Object.assign(w.stores.have, { iron: 5000, coal: 2000 }); m.sites.villages.length = 0; m.sites.industries.length = 0;
    w.passengers.carried = 1000; for (const k of ['goods', 'heavy', 'express']) w.roster.owned.add(k);
    for (let y = 40; y <= 110; y++) for (let x = 30; x <= 110; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    for (const y of [60, 64, 68]) layPath(w.track, { x: 40, y, side: 2, h: 0, z: 20 }, y === 68 ? '18S R 6S R 14S' : '50S');
    window.T = [60, 64, 68].map((y, i) => { const d = w.stations.addDepot(40, y).id; return w.trains.buy(d, i === 1 ? 'mixed' : 'express', i === 1 ? ['coach', 'coach'] : ['coach', 'coach', 'coach']).id; });
    window.run = (i, x) => { const t = w.trains.list.get(T[i]); for (let n = 0; n < 6000 && t.path.at(-1).x < x; n++) w.step(); return t.path.at(-1); };
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= 48; c.clamp(); c.moved = true; }; look(60, 62, 0);
  });
  await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const h = await page.evaluate(() => { const h = run(0, 60); look(h.x - 1, h.y + 0.5, 0); return { x: h.x, y: h.y }; });
  await settle(page); await page.tap('#zoom [data-zoom="-1"]'); await page.waitForTimeout(500); await settle(page);
  const s = await page.evaluate(() => ({ vis: game.view.cam.vis, name: game.view.info().zoom, m: game.view.shown.m, made: game.view.extra.filter(s => s.made).length }));
  expect(s.vis === 4 && s.name === '4x' && s.m === 4 && s.made >= 2, `the zoom button goes on to 4x, engine and tender made (${JSON.stringify(s)})`); await shot();
  const strip = await page.evaluate(async () => {
    const [{ DETAILED }, { drawLive }, { darkOf }, { PALETTE }, { Frame }] = await Promise.all(['./models/detailed.js', './render/live.js', './render/finemake.js', './models/palette.js', './render/frame.js'].map(p => import(new URL(p, location.href))));
    const m = game.atlas.close.get('loco.express', 0), W = 220, H = 178, c = document.createElement('canvas'), g = c.getContext('2d'); c.id = 'strip'; c.width = W * 8; c.height = H * 4; c.style.cssText = 'position:fixed;left:0;top:0;width:1280px;z-index:999;image-rendering:pixelated;background:#8a857c'; document.body.append(c);
    let last = null, least = 1e9, most = 0; const t = [];
    for (let i = 0; i <= 32; i++) {
      const f = new Frame(W, H); f.clear(0xff7c858a); f.comp(m.spr, 5 - m.spr.ox, 5 - m.spr.oy, 0); const a = performance.now(); drawLive(f, DETAILED['loco.express'].gear(i / 32 * 2 * Math.PI * 4.4), m.th, 5 - m.spr.ox, 5 - m.spr.oy, 0, 4, PALETTE, darkOf(m.shade)); t.push(performance.now() - a);
      if (last) { let n = 0; for (let k = 0; k < last.length; k++) if (last[k] !== f.FB[k]) n++; least = Math.min(least, n); most = Math.max(most, n); } last = f.FB.slice();
      if (i < 32) g.putImageData(f.img, i % 8 * W, Math.floor(i / 8) * H);
    }
    return { least, most, ms: +t.sort((a, b) => a - b)[16].toFixed(2) };
  });
  await shot('-strip'); await page.evaluate(() => document.getElementById('strip').remove());
  expect(strip.least > 300 && strip.most < strip.least * 3, `one wheel turn in 32 pictures: something moves in each, nothing jumps (${JSON.stringify(strip)})`);
  await page.evaluate(() => { game.hour = 21.8; }); await settle(page); await shot('-night'); await page.evaluate(() => { game.hour = 12; });
  await page.evaluate(() => { let h; for (let x = 58; x < 75; x++) { h = run(2, x); if (h.y > 70) break; } look(h.x - 0.5, h.y - 0.5, -1); }); await settle(page); await shot('-curve');
  // points, a crossing over a cut on a bridge, and a plan
  await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; for (let y = 76; y <= 100; y++) for (let x = 84; x <= 88; x++) m.setCorner(x, y, 1);
    w.track.addSpan({ x: 83, y: 86, side: 2, h: 0, z: 20, g: 0, n: 6, kind: 'bridge', type: 'girder' }); layPath(w.track, { x: 72, y: 86, side: 2, h: 0, z: 20 }, '11S'); layPath(w.track, { x: 89, y: 86, side: 2, h: 0, z: 20 }, '12S'); layPath(w.track, { x: 89, y: 86, side: 2, h: 0, z: 20 }, '2S R 6S'); look(88, 86.5, -1);
  }); await settle(page); await shot('-line');
  // four of them close together, running: how long a frame takes
  await page.evaluate(() => { const h = run(0, 60); look(h.x - 1, 61, -1); }); await settle(page);
  const cost = await page.evaluate(async () => {
    const v = game.view, one = () => { const a = performance.now(); v.cam.moved = true; v.draw(); return performance.now() - a; }, mid = n => { const t = Array.from({ length: n }, one).sort((a, b) => a - b); return +t[n >> 1].toFixed(1); };
    const src = v.extra.filter(s => s.made), many = [0, 1, 2, 3].flatMap(i => src.slice(0, 2).map(s => ({ ...s, X: s.X + (i - 1) * 6, Y: s.Y + (i - 1.5) * 26 }))), out = {}; const keep = v.extra;
    v.extra = keep; mid(5); out.now = mid(15); v.extra = [...keep.filter(s => !s.made), ...many]; mid(5); out.four = mid(15); game.hour = 22; v.hour = 22; out.night = mid(15); v.hour = 12; v.extra = keep; v.cam.lookAtTile(v.cam.x / 32 + v.cam.y / 16, v.cam.y / 16 - v.cam.x / 32, 0); mid(5); out.two = mid(15); return { ...out, ...game.atlas.close.info() };
  });
  console.log('closeup:', JSON.stringify({ cost, strip })); expect(cost.fineMB <= 48, `the cache stays within 48 MB (${JSON.stringify(cost)})`);
  // a phone: a pinch goes on to 4x and stays there
  await page.evaluate(() => { game.hour = 12; }); await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => { const t = game.world.trains.list.get(T[0]).path.at(-1); look(t.x - 1, t.y - 0.5, 0); }); await settle(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y: 380, id: 1 }, { x: 195 + d, y: 380, id: 2 }] });
  await touch('touchStart', 40); for (let d = 48; d <= 130; d += 8) { await touch('touchMove', d); await frames(page); } await touch('touchEnd', 0); await settle(page);
  const vis = await page.evaluate(() => game.view.cam.vis); expect(vis === 4, `a pinch goes on to 4x (${vis})`); await shot('-phone');
}
