// More tracks and the junction class (F2a, PLAN §33), on a touch screen: Upgrade (locked, then built),
// Add track with two tracks (the ghost), a house in the way (red), built. Then with the mouse at a wider
// window. Pictures: -upgrade, -ghost, -blocked, main (four tracks on the phone), and sheets of every class
// with its tracks along x (-sheetx) and y (-sheety).
// Connect automatically (F2b, §34): the ladders in the ghost and built, tracks connected later (-join: the ghost), the whole of it (-ladder).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  const id = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, x = 40, y = 40;
    window.flat = (x0, y0, x1, y1) => { for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { m.setCorner(i, j, 6); if (i < x1 && j < y1) { m.setGround(i, j, 0); m.setFlags(i, j, 0); } } };
    window.layPath = layPath; flat(20, 20, 90, 80); w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 2000, wood: 2000, coal: 100 });
    layPath(w.track, { x, y, side: 2, h: 0, z: 24 }, '30S'); const s = w.stations.add(x + 12, y, 6);
    game.view.cam.lookAtTile(x + 14, y, 0); game.view.cam.y -= 48; game.trains.open('station', s.id); return s.id;
  });
  await settle(page);
  const panel = () => page.evaluate(() => document.querySelector('#trains .panel').innerText), tap = async q => { await page.tap(`#trains ${q}`); await page.waitForTimeout(300); };
  const st = () => page.evaluate(id => { const s = game.world.stations.list.get(id); return { cls: s.cls, n: s.tracks.length, cash: game.world.money.cash }; }, id);
  await tap('[data-act="upgrade"]');
  expect(/come with a milestone: a village you serve grows into a town/.test(await panel()), `locked at first (${await panel()})`);
  await page.evaluate(() => { game.world.goals.done.add('town'); }); await page.waitForTimeout(400);
  expect(/Buy the plans/.test(await panel()), `then its plans (${await panel()})`); await page.evaluate(() => { game.world.builder.upgrades('junction'); }); await page.waitForTimeout(400);
  expect(/up to 4 tracks and 12 tiles/.test(await panel()) && /£7,800|£/.test(await panel()), `then with its price (${await panel()})`);
  await shot('-upgrade'); await tap('[data-act="tracksBuild"]'); expect((await st()).cls === 'junction', JSON.stringify(await st()));
  await settle(page); await tap('[data-act="addTrack"]'); await tap('[data-tracks="2"]');
  await page.tap('#trains [data-join]'); await page.waitForTimeout(300); expect(/Join its ends to the line with the Track tool/.test(await panel()) && !/path signals/.test(await panel()), `off (${await panel()})`);
  await page.tap('#trains [data-join]'); await page.waitForTimeout(300); expect(/Switches lead into the line: \d+ pieces of track and \d path signals/.test(await panel()), `on (${await panel()})`);
  expect(/Two new tracks with an island platform/.test(await panel()) && /new pieces of track/.test(await panel()), `two tracks (${await panel()})`);
  await shot('-ghost');
  await page.evaluate(() => { const p = game.trains.tracks.plan.tiles[2]; window.house = p; game.world.map.setFlags(...p, 0x8000); }); await page.waitForTimeout(400);
  expect(/A building stands there/.test(await panel()) && await page.evaluate(() => document.querySelector('[data-act="tracksBuild"]').disabled), `a house in the way (${await panel()})`);
  await shot('-blocked'); await page.evaluate(() => game.world.map.setFlags(...house, 0)); await page.waitForTimeout(400);
  const before = await st(); await tap('[data-act="tracksBuild"]'); await settle(page);
  expect((await st()).n === 3 && (await st()).cash < before.cash, `built (${JSON.stringify(await st())})`);
  // the last one with the mouse
  const click = async q => { const [x, y] = await page.evaluate(q => { const r = document.querySelector(`#trains ${q}`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, q); await page.mouse.click(x, y); await page.waitForTimeout(300); };
  await click('[data-act="addTrack"]'); await click('[data-join]'); await click('[data-act="tracksBuild"]'); await settle(page); await click('[data-act="joinTracks"]');
  expect(/Switches lead into the line/.test(await panel()), `connect later (${await panel()})`); await shot('-join'); await click('[data-act="tracksBuild"]');
  const net = await page.evaluate(() => { const w = game.world, n = [...w.graph.nodes.values()]; return { ends: n.filter(q => q.kind === 'end').length, all: n.length, signals: w.signals.size, left: w.builder.planJoin(1) }; });
  expect(net.ends === 2 && net.all === 8 && net.signals === 8 && net.left === null, `all connected (${JSON.stringify(net)})`);
  expect((await st()).n === 4, `four tracks (${JSON.stringify(await st())})`);
  await click('[data-act="close"]'); await settle(page); await shot();

  // ---- every class with its tracks, along both axes ----
  await page.setViewportSize({ width: 1500, height: 1000 });
  await page.evaluate(() => { const c = game.view.cam; c.lookAtTile(54, 41, 1); c.y -= 48; c.clamp(); c.moved = true; }); await settle(page); await shot('-ladder');
  for (const axis of [0, 1]) {
    const made = await page.evaluate(axis => {
      const w = game.world, st = w.stations, x0 = axis ? 200 : 40, y0 = 200; flat(x0 - 15, y0 - 15, x0 + 75, y0 + 75);
      const kinds = [['halt', 3, []], ['station', 5, []], ['station', 6, [[-1, 1]]], ['station', 6, [[1, 1]]], ['junction', 7, []], ['junction', 8, [[-1, 1]]], ['junction', 10, [[-1, 2]]], ['junction', 12, [[-1, 2], [-1, 1]]]], out = [];
      kinds.forEach(([cls, len, adds], k) => {
        const a = (k % 2) * 19, c = Math.floor(k / 2) * 9 + (k % 2) * 0, X = axis ? x0 + c : x0 + a, Y = axis ? y0 + a : y0 + c;
        layPath(w.track, axis ? { x: X, y: Y, side: 3, h: 2, z: 24 } : { x: X, y: Y, side: 2, h: 0, z: 24 }, `${len + 4}S`);
        const s = st.add(axis ? X : X + 2 + (len >> 1), axis ? Y + 2 + (len >> 1) : Y, Math.min(len, 8), cls === 'junction' ? 'station' : cls, true);
        if (cls === 'junction') w.builder.upgrade(s.id); if (s.len < len) w.builder.resize(s.id, 1, len);
        for (const [d, n] of adds) { const r = w.builder.addTracks(s.id, d, n); if (r.why) out.push(r.why); }
        out.push(`${s.cls} ${s.len}x${s.tracks.length}`);
      });
      const c = game.view.cam; c.lookAtTile(axis ? x0 + 15 : x0 + 17, axis ? y0 + 17 : y0 + 15, 2); c.y -= 48; c.clamp(); c.moved = true; return out.join(', ');
    }, axis);
    expect(made === 'halt 3x1, station 5x1, station 6x2, station 6x2, junction 7x1, junction 8x2, junction 10x3, junction 12x4', `every class (${made})`);
    await settle(page); await shot(axis ? '-sheety' : '-sheetx');
  }
}
