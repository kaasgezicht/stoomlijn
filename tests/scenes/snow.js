// Snow and ice (L1c, PLAN §93): how it comes and goes, a picture for each half month from the end of November to the first of March (snow.png); a station by a frozen
// lake, a depot, a viaduct and a river that stays open at 1x, 2x and 4x (-close); by night and with the improved lighting (-night); the map view through the
// year (-map); a phone (-phone). Measures what a step costs in which snow falls or melts. VIEWS=close: only that one.
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 1260, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))), only = process.env.VIEWS?.split(',');
const settle = async page => { for (let k = 0; k < 2; k++) { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy && !i.waiting && !game.view.farms.waiting && !game.view.built.sprites.info().fineWanted; }, null, { timeout: 60000 }); } };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(30000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const said = await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), { GROUND } = await import('./sim/map.js'), w = game.world, m = w.map, v = game.view, st = w.stations, W = 56, H = 50, L = 8; v.clock = () => 10; v.waterClock = () => 0; v.farms.posing = true; v.anyGL = true;
    w.money.cash = 1e7; Object.assign(w.stores.have, { iron: 9e4, wood: 9e4, coal: 9e3 }); let best = [1e9]; for (let y = 20; y < m.h - H - 20; y += 6) for (let x = 20; x < m.w - W - 20; x += 6) { let n = 0; for (let j = 0; j < H; j += 4) for (let i = 0; i < W; i += 4) if (m.flagsAt(x + i, y + j) & 0xc001) n++; if (n < best[0]) best = [n, x, y]; }
    const [, x, y] = best, lake = (i, j) => ((i - 13) / 9) ** 2 + ((j - 28) / 6.5) ** 2 < 1, river = (i, j) => i >= 36 && i < 41;
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
      const wet = (a, b) => lake(a, b) || river(a, b), near = [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => wet(i + a, j + b)), valley = i >= 34 && i <= 43; m.setCorner(x + i, y + j, valley ? L - 5 : near ? L - 1 : L);
      if (i < W && j < H) { m.setFlags(x + i, y + j, lake(i, j) ? 5 : river(i, j) ? 3 | 2 << 4 : 0); m.setGround(x + i, y + j, wet(i, j) ? GROUND.water : GROUND.grass); const r = (i * 73 + j * 151 + i * j * 7) % 17; if (!wet(i, j) && !valley && j > 6 && (j < 13 || j > 38) && r < 7) m.setFlags(x + i, y + j, 1 + r % 3 << 8 | (r & 1) << 10); }
    }
    m.setSites(m.objects.filter(o => o.x < x - 3 || o.x > x + W + 3 || o.y < y - 3 || o.y > y + H + 3), m.sites); const out = [], say = r => { if (r?.why) out.push(r.why); return r; };
    layPath(w.track, { x: x + 1, y: y + 18, side: 2, h: 0, z: L * 4 }, '32S'); w.track.addSpan({ kind: 'bridge', type: 'viaduct', x: x + 33, y: y + 18, side: 2, h: 0, n: 12, z: L * 4, g: 0 }); layPath(w.track, { x: x + 45, y: y + 18, side: 2, h: 0, z: L * 4 }, '9S');
    say(st.build(st.plan({ x: x + 9, y: y + 18, x2: x + 14, y2: y + 18, cls: 'station', separate: true }))); layPath(w.track, { x: x + 22, y: y + 24, side: 2, h: 0, z: L * 4 }, '5S'); say(st.addDepot(x + 22, y + 24));
    st.list.values = function () { return /drawLabels/.test(new Error().stack) ? [][Symbol.iterator]() : Map.prototype.values.call(this); };
    window.month = n => { v.when = Math.round(n * 3000); }; window.look = (n, z) => { const c = v.cam, [i, j] = SPOT[n]; c.lookAtTile(x + i, y + j, z); c.y -= L * 8; c.clamp(); c.moved = true; }; window.SPOT = { all: [21, 24], station: [13, 20], lake: [14, 24], depot: [24, 25], bridge: [38, 19], river: [38, 27] };
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1260; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none'; document.body.append(c); return out.join();
  });
  expect(said === '', `station and depot are there (${said})`);
  const show = on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on), sheet = async name => { await show(1); await shot(name); await show(0); };
  const cell = async (x, y, w, h) => { await settle(page); await page.evaluate(([x, y, w, h]) => { const s = document.getElementById('game'); document.getElementById('sheet').getContext('2d').drawImage(s, (s.width - w) / 2, (s.height - h) / 2, w, h, x, y, w - 2, h - 2); }, [x, y, w, h]); };
  const go = (m, spot, z, hour = 12) => page.evaluate(([m, s, z, h]) => { month(m); look(s, z); game.hour = h; }, [m, spot, z, hour]), want = n => !only || only.includes(n);
  if (want('all')) { for (let k = 0; k < 8; k++) { await go(8.75 + k / 2, 'all', 1); await cell((k % 4) * 315, (k >> 2) * 400, 315, 400); } await sheet(''); }
  if (want('close')) for (const [n, spots] of [['-close', ['station', 'depot']], ['-water', ['lake', 'bridge']]]) { for (const [j, s] of spots.entries()) for (const [i, z] of [1, 0, -1].entries()) { await go(10.2, s, z); await cell(i * 420, j * 400, 420, 400); } await sheet(n); }
  if (want('night')) {
    for (const [i, z] of [1, 0, -1].entries()) { await go(10.2, 'station', z, 22); await cell(i * 420, 0, 420, 400); } await page.evaluate(() => { game.settings.sunlight = true; }); await page.waitForTimeout(300);
    for (const [i, [z, h]] of [[1, 16], [0, 16], [0, 22]].entries()) { await go(10.2, 'station', z, h); await cell(i * 420, 400, 420, 400); } await sheet('-night'); await page.evaluate(() => { game.settings.sunlight = false; game.hour = 12; }); await page.waitForTimeout(200);
  }
  if (want('map')) { for (const [k, m] of [4.2, 7.6, 9.1, 10.2].entries()) { await page.evaluate(m => { month(m); game.view.cam.toMap(); }, m); await page.waitForFunction(() => game.view.cam.isMap && !game.view.cam.anim && game.view.mapView.made === game.view.mapView.stage); await page.waitForTimeout(120); await page.evaluate(([x, y]) => { const s = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'); g.drawImage(s, 0, 0, s.width, s.height, x, y, 628, 398); }, [(k & 1) * 630, (k >> 1) * 400]); } await sheet('-map'); }
  if (only) return;
  const cost = {}; for (const [key, z] of [['one', 1], ['two', 0], ['four', -1], ['half', 2]]) for (const [what, a, b] of [['falls', 8.9, 9.1], ['melts', 10.9, 11.1]]) {
    await go(a, 'all', z); await settle(page);
    cost[`${key} ${what}`] = await page.evaluate(async b => { const v = game.view, t = []; let missing = 0, last = 0; month(b); const t0 = performance.now(); while (performance.now() - t0 < 2000) { const a = performance.now(); v.dirty = true; v.draw(); t.push(performance.now() - a); missing = Math.max(missing, v.last.missing || 0); const i = v.info(); if (i.queued || i.busy) last = performance.now() - t0; await new Promise(r => requestAnimationFrame(r)); } const s = t.slice().sort((a, b) => a - b); return { missing, mid: +s[s.length >> 1].toFixed(1), worst: +s.at(-1).toFixed(1), ready: Math.round(last) }; }, b);
    expect(!cost[`${key} ${what}`].missing, `no land goes missing when snow ${what} (${key})`);
  }
  console.log('snow:', JSON.stringify(cost));
  await page.setViewportSize({ width: 390, height: 780 }); await go(10.2, 'station', 0); await settle(page); await shot('-phone');
}
