// The machines of the works and yards and the places beside the track in the detailed style (PLAN §78), all at work with trains under
// them, in both turns: at 4x (-sawmill, -coalmine, -ironmine, -factory, -workshop, -saws (its pit at work), -water, -stage; …t: turned), 2x (-…2), 1x
// (main), at night (-night4, -night2) and a phone zoomed in by a pinch (-phone). That nothing jumps is in tests/sim/machines.test.js. Measures a frame and the sprites.
export const query = '?seed=7&map=256&speed=0&hour=12';
export const device = { viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !i.waiting && !game.view.built.sprites.info().fineWanted && !game.atlas.close.info().fineWanted; }, null, { timeout: 60000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.addStyleTag({ content: '#note, #toasts, #hud, #build, #zoom, #trains { display: none !important; }' });
  const why = await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), { GROUND } = await import('./sim/map.js'), w = game.world, m = w.map, S = m.sites, out = [];
    for (let y = 10; y <= 200; y++) for (let x = 10; x <= 200; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    w.money.cash = 9e6; Object.assign(w.stores.have, { iron: 5000, wood: 900, coal: 2000 }); w.industries.wood = 1000; w.passengers.carried = 1000; for (const k of ['goods', 'heavy', 'express']) w.roster.owned.add(k); w.trains.cap = 99;
    S.villages.length = 0; S.industries.length = 0; const SIZE = { sawmill: [8, 4], workshop: [6, 3], coalmine: [8, 4], ironmine: [7, 4], factory: [10, 4] }, more = []; window.W = {}; window.T = {}; w.industries.list.clear();
    // a line of its own for each pair, along x and along y
    const LINES = [['wood', 'goods', ['longTimber', 'timber', 'timber'], 'sawmill', 'workshop'], ['bulk', 'heavy', ['bigHopper', 'bigHopper'], 'coalmine', 'factory'], ['bulk', 'mixed', ['hopper', 'hopper', 'hopper'], 'ironmine', 'factory']];
    for (const rot of [0, 1]) LINES.forEach(([cls, loco, cars, from, to], n) => {
      const v = (rot ? 110 : 40) + n * 22, tile = (u, q) => (rot ? [q, u] : [u, q]), t = rot ? 't' : '', name = `${from}${t}`; layPath(w.track, { x: tile(20, v)[0], y: tile(20, v)[1], side: rot ? 3 : 2, h: rot ? 2 : 0, z: 20 }, '70S');
      const st = [[from, 34], [to, 62]].map(([type, u]) => {
        const [len, dep] = SIZE[type], [x, y] = tile(u, v - dep + 1), a = rot ? dep : len, b = rot ? len : dep, id = S.industries.length, e = tile(u + len - 1, v), s = tile(u, v); for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) m.setGround(x + i, y + j, GROUND.yard);
        S.industries.push({ id, type, x, y, w: a, h: b, rot, z: 5, track: [...s, ...e] }); w.industries.list.set(id, { id, type, stock: 400, iron: 200, coal: 200, level: 2, served: true, prog: 0, idle: 0 }); more.push({ id: 1e6 + id, kind: type, x, y, w: a, h: b, rot: rot ? 3 : 0, z: 5, v: 0 }); W[(type === 'factory' ? to + n : type) + t] = tile(u + len / 2, v - 1.5); return [s, id];
      }), d = w.stations.addDepot(...tile(20, v)), ss = st.map(([s]) => w.stations.add(...s, 0, cls, true)), tr = d.id && w.trains.buy(d.id, loco, cars); out.push(d.why, ...ss.map(s => s.why), tr?.why);
      for (const [k, u, type] of [['water', 47, 'water'], ['stage', 53, 'coal']]) { const [x, y] = tile(u, v - 1), r = w.builder.lineside(w.lineside.plan(type, x, y)); out.push(r.why); if (!n) W[k + t] = [x + 0.5, y + 0.5]; }
      if (tr && !ss[0].why && !ss[1].why) { w.orders.set(tr, [{ id: ss[0].id, mode: 'full' }, { id: ss[1].id }]); T[name] = { tr, a: ss[0].id, b: ss[1].id }; }
    });
    m.setSites(more, S); for (let y = 10; y < 200; y += 8) for (let x = 10; x < 200; x += 8) { m.setCorner(x, y, 4); m.setCorner(x, y, 5); }
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= z < 0 ? 52 : 40; c.clamp(); c.moved = true; }; window.steps = (n, until = () => false) => { for (let i = 0; i < n; i++) { w.step(); if (until()) return i + 1; } return 0; };
    return out.filter(Boolean);
  });
  expect(!why.length, `everything stands (${why})`);
  const sharp = []; const at = async (k, z, name) => { const t = Date.now(); await page.evaluate(([k, z]) => look(...(typeof k === 'string' ? W[k] : k), z), [k, z]); await settle(page); sharp.push(`${k}/${z} ${Date.now() - t}`); if (name !== undefined) await shot(name); }, hour = h => page.evaluate(h => { game.hour = h; }, h);
  // the trains stand under the chutes and cranes, half loaded
  const half = await page.evaluate(() => { const w = game.world; return steps(6000, () => Object.values(T).every(q => q.tr.load === q.a)) && steps(400, () => w.gantry.onBoard(T.coalmine.tr) > 30 && w.gantry.pose(T.sawmill.a)?.carry); }); expect(half > 0, `all are loaded (${half})`);
  await at('sawmill', 1, ''); const t0 = Date.now(); for (const k of ['sawmill', 'coalmine', 'ironmine']) await at(k, 0, `-${k}2`); const two = Date.now() - t0;
  for (const k of ['sawmill', 'coalmine', 'ironmine']) for (const t of ['', 't']) await at(k + t, -1, `-${k}${t}`);
  const cost = await page.evaluate(() => {
    const v = game.view, one = dx => { v.cam.x += dx; v.cam.moved = true; const a = performance.now(); v.draw(); return performance.now() - a; }, mid = (n, dx) => { const t = Array.from({ length: n }, (_, i) => one(i & 1 ? dx : -dx)).sort((a, b) => a - b); return +t[n >> 1].toFixed(1); }, out = {};
    for (const [n, z] of [['at1', 1], ['at2', 0], ['at4', -1]]) { look(...W.coalmine, z); mid(4, 0); out[n] = [mid(13, 0), mid(14, 4)]; } return { ...out, ...game.atlas.close.info() };
  });
  console.log('machines:', JSON.stringify({ two, ...cost }), sharp.join(', ')); expect(cost.fineMB <= 48, `the sprites stay within 48 MB (${JSON.stringify(cost)})`);
  // the places beside the track: the arm and the chute out, water and coal running
  for (const [k, type, f] of [['water', 'water', 'water'], ['stage', 'coal', 'coal']]) for (const t of ['', 't']) {
    const ok = await page.evaluate(([k, type, f, t]) => { const w = game.world, q = T['sawmill' + t].tr, [x, y] = W[k + t].map(Math.floor), o = w.lineside.at(x, y); q[f] = 1; q.served = 0; if (k === 'stage') q.water = 14; for (let i = 0; i < 9000; i++) { w.step(); if (q.work === type && o.by === q.id && w.tick - o.from > 26) return true; if (!q.work) q[f] = Math.min(q[f], 1); } return false; }, [k, type, f, t]);
    if (ok) { await at(k + t, -1, `-${k}${t}`); if (!t) await at(k, 0, `-${k}2`); } expect(ok, `a train at the ${k}${t}`);
  }
  const over = await page.evaluate(() => { const w = game.world; return steps(20000, () => ['coalmine', 'ironmine', 'coalminet', 'ironminet'].every(k => T[k].tr.load === T[k].b)) && steps(300, () => w.bulk.machines.get(T.coalmine.b)?.f) + 1; }); expect(over > 0, `the pits empty them (${over})`);
  await at('factory1', 0, '-factory2'); await at('factory1', -1, '-factory'); await at('factory2t', -1, '-factoryt');
  const wood = await page.evaluate(() => steps(20000, () => T.sawmill.tr.load === T.sawmill.b)); expect(wood > 0, 'the crane of the workshop'); await at('workshop', -1, '-workshop');
  await page.evaluate(() => { steps(900); }); await at('workshop', -1, '-saws');
  await hour(21); await at('factory1', -1, '-night4'); await at('coalmine', -1, '-nightmine'); await at('sawmill', 0, '-night2'); await hour(12);
  await page.setViewportSize({ width: 390, height: 780 }); await at('ironmine', 0); await frames(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y: 380, id: 1 }, { x: 195 + d, y: 380, id: 2 }] });
  await touch('touchStart', 40); for (let d = 48; d <= 130; d += 8) { await touch('touchMove', d); await frames(page); } await touch('touchEnd', 0); await settle(page);
  expect(await page.evaluate(() => game.view.cam.vis) === 4, 'a pinch goes on to 4x'); await shot('-phone');
}
