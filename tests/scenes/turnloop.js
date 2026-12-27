// Turning loops (V3, PLAN §66): on a phone, by touch: the Junctions tool shows gold rings, a tap on one puts the ghost
// of a loop there (its side, size, price), Build builds it; a train runs in and comes out engine first (pictures). Then
// by mouse beside a line that goes on, along the grid and diagonal, and red where there is no room.
export const wander = true;
export const query = '?seed=c6&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  await page.evaluate(async () => {
    await game.atlasReady; const m = game.world.map, w = game.world, N = 64; w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
    game.view.clock = () => 10;
    const free = (x0, y0) => { for (let y = y0; y < y0 + N; y += 1) for (let x = x0; x < x0 + N; x += 1) if (m.flagsAt(x, y) & 0xc000) return false; return true; };
    let at = null; for (let y = 20; y < m.h - 90 && !at; y += 8) for (let x = 20; x < m.w - 90 && !at; x += 8) if (free(x, y)) at = [x, y];
    const [x0, y0] = at; for (let y = y0; y <= y0 + N; y++) for (let x = x0; x <= x0 + N; x++) { m.setCorner(x, y, 8); if (x < x0 + N && y < y0 + N) { m.setFlags(x, y, 0); m.setGround(x, y, 0); } }
    const { layPath } = await import('./sim/track/lay.js'); layPath(w.track, { x: x0 + 2, y: y0 + 20, side: 2, h: 0, z: 32 }, '30S');
    window.P = [x0, y0]; window.D = w.stations.addDepot(x0 + 2, y0 + 20);
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= 64; c.clamp(); c.moved = true; };
    look(x0 + 36, y0 + 22, 1);
  });
  const at = (dx, dy) => page.evaluate(([dx, dy]) => {
    const cam = game.view.cam, X = (P[0] + dx) * 16, Y = (P[1] + dy) * 16, r = document.getElementById('game').getBoundingClientRect();
    return [r.left + (cam.W / 2 + (X - Y - cam.x) * cam.vis) * r.width / cam.W, r.top + (cam.H / 2 + ((X + Y) / 2 - 64 - cam.y) * cam.vis) * r.height / cam.H];
  }, [dx, dy]);
  const state = () => page.evaluate(() => { const s = game.build.state; return { status: s.check?.status, why: (s.check?.reasons || []).map(r => r.code), text: document.querySelector('#build .status').innerText, size: document.querySelector('#build [data-size].on')?.dataset.size }; });
  const loops = () => page.evaluate(() => [...game.world.graph.edges.values()].filter(e => e.a === e.b).length);
  const fits = () => page.evaluate(() => { const r = document.getElementById('build').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top > innerHeight * 0.35; });

  await settle(page); await page.tap('[data-tool="template"]'); await frames(page); await shot('-rings');
  expect(/gold ring/.test((await state()).text), 'the hint tells of the rings');
  await page.touchscreen.tap(...await at(32, 20.5)); await frames(page);
  let s = await state(); expect(s.status === 'green' && s.size === 'medium' && /up to 4 coaches/.test(s.text), `one tap on the ring: a loop that can be built (${JSON.stringify(s)})`); expect(await fits(), 'the bar leaves the map in view');
  const side = () => page.evaluate(() => Math.max(...game.build.state.plan.pieces.map(q => q.y)) - P[1] - 20), right = await side(); await shot('-ghost');
  expect(await page.evaluate(() => [...document.querySelectorAll('#build [data-tpl]')].every(b => b.hidden)), 'only what a loop needs in the bar');
  await page.tap('[data-tact="flip"]'); await frames(page); expect(right > 3 !== (await side()) > 3, 'Turn puts it on the other side'); await page.tap('[data-tact="flip"]');
  await page.tap('[data-size="small"]'); await frames(page); expect((await state()).size === 'small', 'a smaller one'); await page.tap('[data-size="medium"]'); await frames(page);
  await page.tap('[data-act="build"]'); await frames(page); expect(await loops() === 1 && await page.evaluate(() => game.world.signals.size) === 2, 'the second tap builds it, signals and all');
  await page.tap('[data-act="undo"]'); await frames(page); expect(await loops() === 0 && await page.evaluate(() => game.world.signals.size) === 0, 'Undo takes it away');
  await page.touchscreen.tap(...await at(32, 20.5)); await frames(page); await page.tap('[data-act="build"]'); await frames(page); expect(await loops() === 1, 'and again in two taps');
  await page.tap('[data-tool="template"]');

  // a train runs round it; two frames of it, and it comes out engine first
  const go = until => page.evaluate(until => { const w = game.world, h = () => { const q = T.path.at(-1); return [q.x - P[0], q.y - P[1]]; }, f = new Function('x', 'y', `return ${until}`); for (let i = 0; i < 3000; i++) { w.step(); if (f(...h())) return true; } return false; }, until);
  await page.evaluate(() => { window.T = game.world.trains.buy(D.id, 'mixed', ['coach', 'coach']); });
  expect(await go('y > 24 && x > 38'), 'the train goes into the loop'); await settle(page); await shot('-train');
  expect(await go('y === 20 && x < 24') && await page.evaluate(() => !T.flip && game.world.trains.speedKmh(T) > 30), 'and comes out, engine in front');

  // its panel says so when the engine is at the back, and how much slower it is; in the loop it is still right
  await page.evaluate(() => { const w = game.world; for (let i = 0; i < 3000 && !(T.flip && T.v > 0.5); i++) w.step(); game.trains.open('train', T.id); }); await frames(page); await page.waitForTimeout(300); await shot('-back');
  expect(await page.evaluate(() => { const t = document.querySelector('#trains .back')?.innerText; return /Engine at the back/.test(t) && /Slower this way: \d+ km\/h at most, not \d+/.test(t) && !/loop|Junctions/i.test(t); }), 'the panel says that it is slower, and by how much, not what to do'); await page.evaluate(() => game.trains.open(null));

  // on a computer, by mouse: beside a line that goes on, and a diagonal line's end; red against the depot's line
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(async () => { const { layPath } = await import('./sim/track/lay.js'), t = game.world.track, [x, y] = P; layPath(t, { x: x + 4, y: y + 44, side: 2, h: 0, z: 32 }, '40S'); layPath(t, { x: x + 40, y: y + 40, side: 3, h: 1, z: 32 }, '12S'); look(x + 30, y + 44, 1); });
  await settle(page); await page.click('[data-tool="template"]'); await page.click('[data-tpl="turnloop"]'); await page.click('[data-size="small"]');
  await page.mouse.click(...await at(14.5, 44.5)); await frames(page); s = await state(); expect(s.status === 'green' && /Signals £500/.test(s.text), `beside a line (${JSON.stringify(s)})`); await page.click('[data-act="build"]'); await frames(page);
  const ring = await page.evaluate(async () => { const { openEnds } = await import('./sim/build/pieces.js'), e = openEnds(game.world.track, game.world.graph).find(e => e.h === 1); const m = [[1, 0.5], [0.5, 1], [0, 0.5], [0.5, 0]][e.side]; return [e.x + m[0] - P[0], e.y + m[1] - P[1]]; });
  await page.mouse.click(...await at(...ring)); await frames(page); s = await state(); expect(s.status === 'green', `at a diagonal line's end (${JSON.stringify(s)})`); await page.keyboard.press('Enter'); await frames(page); expect(await page.evaluate(() => game.world.signals.size) === 6, 'three loops with their signals');
  await page.evaluate(() => { const w = game.world, d = w.stations.addDepot(P[0] + 4, P[1] + 44); w.trains.buy(d.id, 'tank', ['coach']); }); await page.click('[data-tool="template"]'); await settle(page); await shot('');
  // drawn in one go with the mouse: its end meets its own line
  await page.click('[data-tool="draw"]'); await page.evaluate(() => look(P[0] + 18, P[1] + 8, 1)); await settle(page); const n0 = (await page.evaluate(() => game.world.graph.nodes.size));
  await page.mouse.move(...await at(6, 8.5)); await page.mouse.down(); for (let x = 7; x < 20; x++) await page.mouse.move(...await at(x, 8.5)); for (let i = 1; i <= 24; i++) { const a = Math.PI + i / 24 * Math.PI * 2; await page.mouse.move(...await at(25.5 + 6 * Math.cos(a), 8.5 + 6 * Math.sin(a))); } await page.mouse.up(); await frames(page); await page.waitForTimeout(300); await shot('-drawn');
  await page.click('#build [data-act="build"]'); await frames(page); expect(await page.evaluate(() => game.world.graph.nodes.size) === n0 + 2 && await page.evaluate(() => [...game.world.graph.edges.values()].some(e => e.a === e.b && e.pieces.every(q => q[1] < P[1] + 17))), 'a drawn loop closes with one switch'); await page.click('[data-tool="draw"]');
  await page.click('[data-tool="template"]'); await page.evaluate(() => { for (const y0 of [34, 49]) for (let y = 0; y < 5; y++) for (let x = 0; x < 64; x++) if (!game.world.track.bitsAt(P[0] + x, P[1] + y0 + y)) game.world.map.setFlags(P[0] + x, P[1] + y0 + y, 1); });
  await page.click('[data-tpl="turnloop"]'); await page.click('[data-size="large"]'); await page.evaluate(() => look(P[0] + 40, P[1] + 44, 1)); await settle(page);
  await page.mouse.click(...await at(43.5, 44.5)); await frames(page); s = await state(); await shot('-red');
  expect(s.status !== 'red' ? s.size !== 'large' : s.text.length > 20, `where the large one has no room a smaller one, or red with the reason (${JSON.stringify(s)})`);
}
