// What carries the track (V12e, PLAN §90): an embankment with its buffer stop, a retaining wall by the water, a slope faced with stone, a trestle, a
// girder bridge, a viaduct, a steel arch and a tunnel's mouth at 1x, 2x and 4x side by side (two a picture); by night (-night), with the
// improved lighting (-light), on a phone zoomed in by a pinch (-phone). Measures a frame. VIEWS=bank,wall: only those.
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 1260, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const ALL = 'bank,wall,trestle,girder,viaduct,steel,portal,faced', VIEWS = (process.env.VIEWS || ALL).split(','), frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { for (let k = 0; k < 2; k++) { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy && !i.waiting && !game.view.farms.waiting && !game.view.built.sprites.info().fineWanted; }, null, { timeout: 60000 }); await page.waitForTimeout(80); } };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const made = await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), { GROUND } = await import('./sim/map.js'), w = game.world, m = w.map, V = game.view, W = 58, H = 64; V.clock = () => 10; V.waterClock = () => 0; V.farms.posing = true; V.anyGL = true;
    let best = [1e9]; for (let y = 20; y < m.h - H - 20; y += 6) for (let x = 20; x < m.w - W - 20; x += 6) { let n = 0; for (let j = 0; j < H; j += 4) for (let i = 0; i < W; i += 4) if (m.flagsAt(x + i, y + j) & 0xc001) n++; if (n < best[0]) best = [n, x, y]; }
    const [, x, y] = best, L = 10, water = (i, j) => (i >= 34 && i < 50 && j >= 6 && j < 11) || (i >= 11 && i < 17 && j >= 21 && j < 29) || (i >= 7 && i < 25 && j >= 47 && j < 58);
    const level = (i, j) => (water(i, j) || water(i - 1, j) || water(i, j - 1) || water(i - 1, j - 1) ? (j < 15 ? L - 1 : j < 40 ? L - 4 : L - 5) : i >= 9 && i <= 19 && j >= 10 && j <= 18 ? L - 3 : i >= 9 && i <= 19 && j >= 20 && j <= 30 ? L - 4 : i >= 8 && i <= 21 && j >= 32 && j <= 43 ? L - 8 : i >= 34 && i <= 44 && j >= 26 && j <= 38 ? L + 7 : i >= 34 && i <= 44 && j >= 17 && j <= 21 ? L + 4 : L);
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { m.setCorner(x + i, y + j, level(i, j)); if (i < W && j < H) { m.setFlags(x + i, y + j, water(i, j) ? 1 : 0); m.setGround(x + i, y + j, water(i, j) ? GROUND.water : i >= 33 && i <= 44 && j >= 16 && j <= 21 ? GROUND.earth : GROUND.grass); } }
    m.setSites(m.objects.filter(o => o.x < x - 3 || o.x > x + W + 3 || o.y < y - 3 || o.y > y + H + 3), m.sites);
    const out = [], z = L * 4, lay = (i, j, z, path, south) => { try { layPath(w.track, { x: x + i, y: y + j, side: south ? 3 : 2, h: south ? 2 : 0, z }, path); } catch (e) { out.push(e.message); } }, span = (type, i, j, n, south) => { try { w.track.addSpan({ kind: type === 'tunnel' ? type : 'bridge', type, x: x + i, y: y + j, side: south ? 3 : 2, h: south ? 2 : 0, n, z, g: 0 }); } catch (e) { out.push(e.message); } };
    lay(2, 4, z + 13, '13S'); lay(36, 50, z + 7, '10S R 2S'); lay(30, 5, z + 3, '24S');
    for (const [type, j, a, n] of [['trestle', 14, 9, 10], ['girder', 25, 9, 10], ['viaduct', 38, 8, 13], ['steel', 52, 6, 20]]) { const from = a > 20 ? a - 5 : 1; lay(from, j, z, `${a - from}S`); span(type, a, j, n); lay(a + n, j, z, '6S'); }
    lay(38, 21, z, '4S', 1); span('tunnel', 38, 25, 14, 1); lay(38, 39, z, '6S', 1);
    window.look = (x, y, z, up = 0) => { const c = V.cam; c.lookAtTile(x, y, z); c.y -= L * 8 + up; c.clamp(); c.moved = true; };
    window.SPOT = { bank: [x + 45, y + 50, 4], wall: [x + 44, y + 5.6, 0], trestle: [x + 14, y + 14.5, -12], girder: [x + 14.5, y + 25.5, -8], viaduct: [x + 14.5, y + 38.5, -26], steel: [x + 15, y + 52.5, 4], portal: [x + 38.5, y + 40.5, 8], faced: [x + 42, y + 21.6, 14] };
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1260; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#5a8f3f'; document.body.append(c);
    return { out, spans: w.track.spans.size };
  });
  expect(!made.out.length && made.spans === 5, `everything is there (${JSON.stringify(made)})`);
  const show = on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on);
  const go = (n, z) => page.evaluate(([n, z]) => { const [x, y, up] = SPOT[n]; look(x, y, z, up); }, [n, z]);
  const cell = (i, j, h) => page.evaluate(([i, j, h]) => { const s = document.getElementById('game'); document.getElementById('sheet').getContext('2d').drawImage(s, (s.width - 420) / 2, (s.height - h) / 2, 420, h, i * 420, j * h, 418, h - 2); }, [i, j, h]);
  const three = async (name, j, h) => { for (const [i, z] of [1, 0, -1].entries()) { await go(name, z); await settle(page); await cell(i, j, h); } };
  const pair = async (names, suffix) => { for (const [j, n] of names.entries()) await three(n, j, 400); await show(1); await shot(suffix); await show(0); };
  for (let k = 0; k < VIEWS.length; k += 2) await pair(VIEWS.slice(k, k + 2), VIEWS[k] === 'bank' ? '' : `-${VIEWS[k]}`);
   if (process.env.VIEWS) return;
  await page.evaluate(() => { game.hour = 21; }); await pair(['wall', 'viaduct'], '-night');
  await page.evaluate(() => { game.settings.sunlight = true; game.hour = 17; }); await page.waitForTimeout(400); await pair(['bank', 'girder'], '-light'); await page.evaluate(() => { game.settings.sunlight = false; game.hour = 12; }); await page.waitForTimeout(200);
  const cost = {}; for (const spot of ['bank', 'viaduct']) for (const [n, z] of [['1', 1], ['2', 0], ['4', -1]]) { await go(spot, z); await settle(page);
    cost[spot + n] = await page.evaluate(() => { const v = game.view, out = []; for (const d of [0, 4]) { const t = []; for (let i = 0; i < 24; i++) { v.cam.x += i & 1 ? d : -d; v.cam.moved = true; v.dirty = true; const a = performance.now(); v.draw(); t.push(performance.now() - a); } t.sort((a, b) => a - b); out.push(+t[12].toFixed(1)); } return out; }); }
  console.log('banks:', JSON.stringify({ ...cost, chunks: await page.evaluate(() => game.view.chunks.info()) }));
  if (!await page.evaluate(() => !!game.view.chunks.layWorks)) return;      // the code of before
  // while the land beside a bridge is changed it is never gone, not for one frame; then on a phone, by a pinch
  await go('viaduct', -1); await settle(page);
  const gone = await page.evaluate(async () => { const v = game.view, m = game.world.map, brick = () => { const f = [...v.frames.values()].map(f => f.frame).sort((a, b) => b.W - a.W)[0]; let n = 0; for (const c of f.FB) if ((c & 255) > 1.9 * (c >> 8 & 255) && (c & 255) > 70) n++; return n; }; v.dirty = true; v.draw(); const all = brick(); let least = all; const x = Math.floor(SPOT.viaduct[0]), y = Math.floor(SPOT.viaduct[1]); m.setCorner(x, y + 8, m.corner(x, y + 8) + 1); for (let i = 0; i < 60; i++) { await new Promise(r => requestAnimationFrame(r)); least = Math.min(least, brick()); } return [least, all]; });
  expect(gone[1] > 20000 && gone[0] > gone[1] * 0.95, `the viaduct stays in sight while its chunk is drawn anew (${gone})`);
  await page.setViewportSize({ width: 390, height: 780 }); await go('girder', 0); await settle(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y: 380, id: 1 }, { x: 195 + d, y: 380, id: 2 }] });
  await touch('touchStart', 40); for (let d = 48; d <= 130; d += 8) { await touch('touchMove', d); await frames(page); } await touch('touchEnd', 0); await settle(page);
  expect(await page.evaluate(() => game.view.cam.vis) === 4, 'a pinch goes on to 4x'); await shot('-phone');
}
