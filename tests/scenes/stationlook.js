// Stations and depots in the detailed style (PLAN §76): a halt, a hamlet's, a village's and a town's station, a junction, a grand
// station and a grand terminus, from the platforms' and the street's side: at 4x (-halt4, -small4, -town4, -junction4, -grand4,
// -end4), at 2x (main, -big2, -end2) and 1x (-all1), at night (-night4, -night2, -night1), both depots (-depots) and a phone zoomed
// in by a pinch (-phone). Measures how long a frame takes and what the sprites weigh.
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await frames(page); await page.waitForFunction(() => { const i = game.view.info(), a = game.close?.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !i.waiting && !(a?.fineWanted); }, null, { timeout: 60000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(8000);
  await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const got = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map, st = w.stations, out = [], V = m.sites.villages; const { theAtlas } = await import('./ui/portrait.js'); await game.atlasReady; game.close = theAtlas().close;
    game.view.clock = () => 10; game.view.waterClock = () => 0; w.money.cash = 1e7; Object.assign(w.stores.have, { iron: 9e4, wood: 9e4, coal: 9e3 }); w.passengers.carried = 9000; for (const u of ['junction', 'grand']) w.upgrades.give(u);
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= 48; c.clamp(); c.moved = true; };
    for (let j = 20; j <= 120; j++) for (let i = 20; i <= 120; i++) { m.setCorner(i, j, 6); if (i < 120 && j < 120) { m.setGround(i, j, 0); m.setFlags(i, j, 0); } }
    m.setSites(m.objects.filter(o => o.x > 125 || o.y > 125), m.sites);
    // [class, len, more tracks, terminus, x, y, axis, the level of a village moved here, name]
    window.ST = [['halt', 2, [], 0, 40, 40, 0, 0, 'Ash Halt'], ['station', 5, [], 0, 52, 36, 0, 0, 'Fen Cross'], ['station', 6, [1], 0, 40, 52, 0, 1, 'Mere Vale'], ['station', 8, [1], 0, 60, 60, 1, 2, 'Kings Ashby'], ['junction', 9, [1, 2], 0, 40, 68, 0, 0, 'Great Wickham'], ['grand', 10, [1, 2], 0, 80, 40, 1, 0, 'Saltcote'], ['grand', 10, [1, 2, 2], -1, 76, 82, 0, 0, 'Northgate']].map(([cls, len, adds, end, X, Y, axis, lv, name], k) => {
      layPath(w.track, axis ? { x: X, y: Y, side: 3, h: 2, z: 24 } : { x: X, y: Y, side: 2, h: 0, z: 24 }, `${len + (end ? 3 : 6)}S`);
      if (lv) Object.assign(V[lv], { x: X - 6, y: Y - 6, w: 12, h: 12 }); if (lv) V[lv].level = lv;
      const b = end ? 0 : 3, l = Math.min(len, 8), s = st.build(st.plan({ x: axis ? X : X + b, y: axis ? Y + b : Y, x2: axis ? X : X + b + l - 1, y2: axis ? Y + b + l - 1 : Y, cls: cls === 'halt' ? 'halt' : 'station', separate: true })); if (s.why) { out.push(s.why); return s; }
      if (cls === 'junction' || cls === 'grand') w.builder.upgrade(s.id); if (cls === 'grand') w.builder.upgrade(s.id); if (s.len < len) { const r = w.builder.resize(s.id, 1, len); if (r.why) out.push(r.why); }
      if (end) { const r = w.builder.terminus(s.id); if (r.why) out.push(r.why); } for (const n of adds) { const r = w.builder.addTracks(s.id, -1, n); if (r.why) out.push(r.why); }
      st.rename(s.id, name); w.passengers.standingAt = () => 14; out.push(`${s.cls} ${s.len}x${s.tracks.length}`); return s;
    });
    // both depots, open to the viewer and away, along each axis
    [[96, 60, 0, 0], [104, 57, 4, 1], [100, 64, 6, 0], [97, 72, 2, 1]].forEach(([x, y, h, shed]) => { layPath(w.track, { x, y, side: (h / 2 + 2) & 3, h, z: 24 }, '4S'); const r = st.addDepot(x, y); if (r.why) out.push(r.why); else r.shed = shed; });
    st.list.values = function () { return /drawLabels/.test(new Error().stack) ? [][Symbol.iterator]() : Map.prototype.values.call(this); };      // no names floating before them
    window.D = [...st.depots.values()]; return out.join(', ');
  });
  expect(got === 'halt 2x1, station 5x1, station 6x2, station 8x2, junction 9x4, grand 10x4, grand 10x6', `every class (${got})`);
  const mid = k => page.evaluate(k => { const s = ST[k]; return [s.x + (s.axis ? 0 : s.len / 2), s.y + (s.axis ? s.len / 2 : 0)]; }, k), at = async ([x, y], z, name, dx = 0, dy = 0) => { await page.evaluate(([x, y, z]) => look(x, y, z), [x + dx, y + dy, z]); await settle(page); if (name !== undefined) await shot(name); };
  const hour = h => page.evaluate(h => { game.hour = h; }, h);
  await page.evaluate(() => { document.querySelector('#bar, #build')?.style.setProperty('visibility', 'hidden'); });
  await at(await mid(0), -1, '-halt4'); await at(await mid(1), -1, '-small4'); await at(await mid(2), -1, '-village4'); await at(await mid(3), -1, '-town4', -2, -5); await at(await mid(4), -1, '-junction4', 2, -2); await at(await mid(5), -1, '-grand4', 1, -3); await at(await mid(6), -1, '-end4', -4, -1);
  await at([100, 62.5], 0, '-depots'); await at([97, 60.5], -1, '-depot4');
  await at([49, 47], 0, ''); await at(await mid(5), 0, '-big2'); await at(await mid(6), 0, '-end2', -2); await at([56, 52], 1, '-all1');
  const cost = await page.evaluate(() => {
    const v = game.view, one = dx => { v.cam.x += dx; v.cam.moved = true; const a = performance.now(); v.draw(); return performance.now() - a; }, mid = (n, dx) => { const t = Array.from({ length: n }, (_, i) => one(i & 1 ? dx : -dx)).sort((a, b) => a - b); return +t[n >> 1].toFixed(1); }, out = {};
    for (const [n, z] of [['at1', 1], ['at2', 0], ['at4', -1]]) { look(ST[6].x + 3, ST[6].y - 1, z); mid(4, 0); out[n] = [mid(13, 0), mid(14, 4)]; } return { ...out, ...game.close.info() };
  });
  console.log('stations:', JSON.stringify(cost)); expect(cost.fineMB <= 48, `the sprites stay within 48 MB (${JSON.stringify(cost)})`);
  await hour(21); await at(await mid(2), -1, '-night4'); await at(await mid(6), 0, '-night2', -2); await at([56, 52], 1, '-night1'); await hour(12);
  await page.setViewportSize({ width: 390, height: 780 }); await at(await mid(1), 0); await frames(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y: 380, id: 1 }, { x: 195 + d, y: 380, id: 2 }] });
  await touch('touchStart', 40); for (let d = 48; d <= 130; d += 8) { await touch('touchMove', d); await frames(page); } await touch('touchEnd', 0); await settle(page);
  expect(await page.evaluate(() => game.view.cam.vis) === 4, 'a pinch goes on to 4x'); await shot('-phone');
}
