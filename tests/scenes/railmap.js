// The railway on the map view (Q2, PLAN §113) on a phone by touch, then at a desk: lines on all sorts of land, tunnels dashed, stations,
// depots, trains; up to date after building and demolishing; a tap opens a station; the glide between map and world; night, winter; the cost.
// Pictures: the map on a phone. -winter, -night, -glide, -station, -big (a large network): phone; -desk, -side (a phone on its side).
export const wander = true;
export const query = '?seed=7&map=512&speed=0&hour=12&weather=fair';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.evaluate(async () => {
    await game.atlasReady; const w = game.world; w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e5, iron: 1e5, coal: 1e3 });
    const { bigNetwork } = await import('./tests/sim/layouts.js'); window.BIG = bigNetwork;
    const { layPath } = await import('./sim/track/lay.js'), m = w.map;
    // a line right across the map with a branch: flat land made for it, water and woods left on both sides
    const level = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!m.inside(x, y)) continue; m.setCorner(x, y, 8); m.setFlags(x, y, 0); if (m.groundAt(x, y) !== 0) m.setGround(x, y, 0); } };
    level(96, 238, 420, 244); level(236, 120, 244, 238); layPath(w.track, { x: 100, y: 240, side: 2, h: 0, z: 32 }, '310S'); layPath(w.track, { x: 240, y: 124, side: 3, h: 2, z: 32 }, '112S');
    // a line of 100 tiles in a tunnel beside it
    w.track.addSpan({ kind: 'tunnel', type: 'tunnel', x: 300, y: 300, side: 2, h: 0, z: 32, g: 0, n: 100 });
    const S = w.stations; window.D = S.addDepot(100, 240).id; window.A = S.add(130, 240, 5).id; window.B = S.add(370, 240, 5).id; window.C = S.add(240, 140, 5).id; S.addDepot(240, 124);
    window.TR = w.trains.buy(D, 'mixed', ['coach', 'coach']).id; for (let i = 0; i < 900; i++) w.step(); game.view.cam.lookAtTile(180, 240, 1);
  });
  expect(await page.evaluate(() => [D, A, B, C, TR].every(Boolean)), 'the line stands'); await frames(page); await page.tap('#zoom [data-zoom="map"]'); await page.waitForTimeout(900); await frames(page);
  const ink = (x, y, r = 3) => page.evaluate(async ([x, y, r]) => {       // is the line's colour on the screen at a tile?
    const { toScreen } = await import('./render/ghost.js'), c = game.view.cam, m = game.world.map, [sx, sy] = toScreen(c, (x + 0.5) * 16, (y + 0.5) * 16, m.corner(x, y) * 8), d = document.getElementById('game').getContext('2d').getImageData(Math.round(sx) - r, Math.round(sy) - r, 2 * r, 2 * r).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && d[i + 1] === 244 && d[i + 2] === 214) n++; return n;
  }, [x, y, r]);
  // the first of some tiles that no name lies over (names go over lines where there is no other room)
  const open = tiles => page.evaluate(async tiles => { const { toScreen } = await import('./render/ghost.js'), m = game.world.map; return tiles.find(([x, y]) => { const [sx, sy] = toScreen(game.view.cam, (x + 0.5) * 16, (y + 0.5) * 16, m.corner(x, y) * 8); return !game.names.shown.some(n => Math.abs(n.x - sx) < n.w + 5 && Math.abs(n.y - sy) < n.h + 5); }); }, tiles);
  const row = (x0, x1, y) => Array.from({ length: Math.ceil((x1 - x0) / 10) }, (_, k) => [x0 + 10 * k, y]), on = [await open(row(160, 236, 240)), await open(row(250, 350, 240)), await open([160, 170, 180, 190, 200, 210, 220].map(y => [240, y]))];
  expect(on.every(Boolean), `every part of the line is somewhere in sight (${JSON.stringify(on)})`); for (const q of on) expect(await ink(...q) > 0, `the line is on the map at ${q}`); expect(await ink(300, 200) === 0, 'and only there');
  expect(/Railway[\s\S]*Stations\s*3[\s\S]*Depots\s*2[\s\S]*Trains\s*1/.test(await page.innerText('#maplegend')), `the legend names them (${await page.innerText('#maplegend')})`); await shot();
  const free = await page.evaluate(() => { const r = document.getElementById('game').getBoundingClientRect(), B = [...document.querySelectorAll('#maplegend, #market button, #build, #zoom button')].map(e => e.getBoundingClientRect()); return game.names.shown.filter(n => B.some(b => n.x + n.w - 2 + r.left > b.left && n.x - n.w + 2 + r.left < b.right && n.y + n.h - 2 + r.top > b.top && n.y - n.h + 2 + r.top < b.bottom)).map(n => n.name); });
  expect(!free.length, `no name lies under a button (${free})`);
  const room = () => page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), a = r('#maplegend'), b = r('#market .open'), c = r('#build'); return { gap: b.top - a.bottom, low: c.top - r('#market').bottom }; });
  let q = await room(); expect(q.gap >= 0 && q.low >= 0, `the buttons stand under the legend (${JSON.stringify(q)})`);
  // up to date in the next picture
  await page.evaluate(async () => { const { layPath } = await import('./sim/track/lay.js'); for (let y = 260; y < 264; y++) for (let x = 140; x < 260; x++) { game.world.map.setCorner(x, y, 8); game.world.map.setFlags(x, y, 0); } layPath(game.world.track, { x: 150, y: 261, side: 2, h: 0, z: 32 }, '90S'); }); await frames(page);
  const fresh = await open(row(155, 236, 261)); expect(await ink(...fresh) > 0, 'new track shows at once'); await page.evaluate(() => { const t = game.world.track; for (let x = 150; x < 240; x++) t.remove(x, 261, 0); }); await frames(page); expect(await ink(...fresh) === 0, 'and goes at once');
  // still: the lines are not made again
  expect(await page.evaluate(async () => { const m = game.rail.map, n = m.times; for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame); return m.times === n; }), 'a view at rest makes nothing again');
  // by night, in winter, on a phone's side
  await page.evaluate(() => { game.hour = 23; }); await frames(page); await shot('-night');
  await page.evaluate(async () => { game.hour = 12; const { TICKS_PER_MONTH } = await import('./sim/clock.js'); game.view.when = Math.round(10.2 * TICKS_PER_MONTH); }); await page.waitForTimeout(1500); await frames(page); expect(await ink(...on[1]) > 0, 'to be seen on snow'); await shot('-winter'); await page.evaluate(() => { game.view.when = null; });
  // while it glides out of the world: lines and land move as one, and nothing jumps
  await page.evaluate(() => { const c = game.view.cam; window.OUT = [c.x, c.y, c.vis, c.zoom]; c.x = -60 * 16; c.y = 210 * 16; c.vis = 0.17; c.free = true; c.zoom = 0; c.zooming = true; }); await frames(page); await shot('-glide');
  await page.evaluate(() => { const c = game.view.cam; [c.x, c.y, c.vis, c.zoom] = OUT; c.free = c.zooming = false; c.snap(); c.moved = true; }); await frames(page);
  // a tap on a station opens it
  const at = await page.evaluate(async () => { const { toScreen } = await import('./render/ghost.js'), { middle } = await import('./render/railmap.js'), w = game.world; return toScreen(game.view.cam, ...middle(w, w.stations.list.get(A))); });
  await page.touchscreen.tap(...at); await frames(page); expect(await page.evaluate(() => game.trains.state.mode === 'station' && game.trains.state.id === A && game.view.cam.isMap), 'a tap on a station opens it'); await shot('-station'); await page.evaluate(() => game.trains.open(null));
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(500); await shot('-desk'); await page.setViewportSize({ width: 780, height: 390 }); await page.waitForTimeout(500); await frames(page); expect(await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), a = r('#maplegend'), b = r('#market'), c = r("#build"), d = r("#maplegend span"); window.SIDE = [a.right, a.bottom, b.left, b.bottom, c.top, d.height]; return b.left >= a.right && a.bottom <= c.top && b.bottom <= c.top; }), `on its side too (${await page.evaluate(() => JSON.stringify(SIDE))})`); await shot('-side');
  await page.setViewportSize({ width: 390, height: 780 }); await page.waitForTimeout(500);
  // a large network: what it costs
  const big = await page.evaluate(async () => {
    const w = game.world, m = w.map; for (let y = 0; y <= m.h; y++) for (let x = 0; x <= m.w; x++) { m.setCorner(x, y, 4); if (x < m.w && y < m.h) { m.setFlags(x, y, 0); m.setGround(x, y, 0); } }
    for (const [x, y, p] of [...w.graph.edges.values()].flatMap(e => e.pieces)) if (p < 6) w.track.remove(x, y, p); BIG(w, 'map', { x0: 30, y0: 30, W: 300, H: 300 });
    const map = game.rail.map, c = game.view.cam, ctx = document.getElementById('game').getContext('2d'), tiles = [...w.graph.edges.values()].reduce((n, e) => n + e.pieces.length, 0), time = (n, f) => { const t = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); f(i); t.push(performance.now() - t0); } t.sort((a, b) => a - b); return +t[n >> 1].toFixed(3); };
    map.draw(ctx, w, c); return { tiles, edges: w.graph.edges.size, first: time(1, () => { map.known = new WeakMap(); map.key = ''; map.draw(ctx, w, c); }), again: time(60, () => { map.key = ''; map.draw(ctx, w, c); }), rest: time(60, () => map.draw(ctx, w, c)) };
  });
  console.log('rail map', JSON.stringify(big)); expect(big.tiles > 5000 && big.rest < 1 && big.again < 6, `a picture costs under 1 ms at rest, and little while the view glides (${JSON.stringify(big)})`); await frames(page); await shot('-big');
}
