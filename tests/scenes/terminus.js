// The terminus and the grand station (F2c, PLAN §35), on a touch screen: Terminus in the station panel
// (-ghost), built with the finger, taken away with the mouse, put back by undo; Upgrade to a grand
// station. Pictures: a grand terminus with trains under its roof (main), the same at half height (-half);
// sheets of every class through (-throughx, -throughy) and as a terminus (-endx, -endy, -endback: at the
// other end); a station a quarter level above its ground (-quarter).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  const id = await page.evaluate(async () => {
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map;
    window.flat = (x0, y0, x1, y1) => { for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { m.setCorner(i, j, 6); if (i < x1 && j < y1) { m.setGround(i, j, 0); m.setFlags(i, j, 0); } } };
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= 48; c.clamp(); c.moved = true; };
    window.layPath = layPath; flat(20, 20, 100, 80); w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 9000, wood: 9000, coal: 900 });
    layPath(w.track, { x: 60, y: 50, side: 0, h: 4, z: 24 }, '30S'); const s = w.stations.add(33, 50, 6); w.builder.resize(s.id, -1, 8); w.passengers.carried = 1200; for (const u of ['junction', 'grand']) w.upgrades.give(u); w.builder.upgrade(s.id); w.builder.addTracks(s.id, -1, 2, true);
    look(s.x + 2, 50, 0); game.trains.open('station', s.id); return s.id;
  });
  await settle(page);
  const panel = () => page.evaluate(() => document.querySelector('#trains .panel').innerText), st = () => page.evaluate(id => { const s = game.world.stations.list.get(id); return { cls: s.cls, x: s.x, len: s.len, conc: s.conc, head: s.site?.head, n: s.tracks.length, cash: Math.round(game.world.money.cash) }; }, id);
  const tap = async q => { await page.tap(`#trains ${q}`); await page.waitForTimeout(300); };
  const click = async q => { const [x, y] = await page.evaluate(q => { const r = document.querySelector(`#trains ${q}`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, q); await page.mouse.click(x, y); await page.waitForTimeout(300); };
  await tap('[data-act="terminus"]'); expect(/A concourse across the end of the tracks/.test(await panel()) && /The building moves behind it/.test(await panel()), `the plan (${await panel()})`); await shot('-ghost');
  const was = await st(); await tap('[data-act="tracksBuild"]'); await settle(page); const now = await st();
  expect(now.conc === -1 && now.head === -1 && now.cash < was.cash, `a terminus (${JSON.stringify([was, now])})`);
  await click('[data-act="terminus"]'); expect(/Half its price comes back/.test(await panel()), `taking it away (${await panel()})`); await click('[data-act="tracksBuild"]'); expect((await st()).conc === 0, 'gone');
  await page.evaluate(() => { game.world.builder.undo(); game.world.passengers.carried = 7000; }); expect((await st()).conc === -1, 'undo brings it back'); await page.waitForTimeout(400);
  await tap('[data-act="upgrade"]'); expect(/grand station: up to 8 tracks and 16 tiles/.test(await panel()), await panel()); await tap('[data-act="tracksBuild"]'); await settle(page); expect((await st()).cls === 'grand', JSON.stringify(await st()));
  await tap('[data-act="close"]');

  // ---- a grand terminus with trains ----
  await page.setViewportSize({ width: 1500, height: 1000 });
  const made = await page.evaluate(id => {
    const w = game.world, out = []; w.money.cash = 1e6; layPath(w.track, { x: 90, y: 70, side: 0, h: 4, z: 24 }, '60S');
    const s = w.stations.add(33, 70, 8); w.builder.resize(s.id, -1, 8); w.builder.upgrade(s.id); w.builder.upgrade(s.id); w.builder.resize(s.id, 1, 12); out.push(w.builder.terminus(s.id).why || '');
    for (const n of [1, 2, 2]) { const r = w.builder.addTracks(s.id, -1, n, true); if (r.why) out.push(r.why); }
    const d = w.stations.addDepot(90, 70); if (d.why) out.push(d.why);
    for (let k = 0; k < 3; k++) { const t = w.trains.buy(d.id, k % 2 ? 'mixed' : 'tank', ['coach', 'first', 'coach', 'brake']); if (t.why) { out.push(t.why); continue; } w.orders.set(t, [{ id: s.id, lane: 70 + s.tracks[k * 2] }]); let i = 0; for (; i < 4000 && !(t.station === s.id && t.v === 0); i++) w.step(); if (i === 4000) out.push(`train ${k} did not come`); t.hold = true; }
    window.grand = s.id; look(s.x + 5, 67, 0); return [...out, s.len, s.tracks.length].join(' ').trim();
  }, id);
  expect(made === '12 6', `6 tracks of 12 tiles, 3 trains (${made})`); await settle(page); await shot();
  await page.evaluate(() => { const s = game.world.stations.list.get(grand); look(s.x + 6, 67, 2); }); await settle(page); await shot('-half');

  await page.setViewportSize({ width: 2000, height: 1300 }); await page.evaluate(() => document.getElementById('toasts')?.replaceChildren());
  // ---- every class, through and as a terminus ----
  const KINDS = [['station', 5, []], ['station', 6, [1]], ['junction', 7, []], ['junction', 10, [1, 2]], ['grand', 8, [1]], ['grand', 14, [1, 2, 2, 2]]];
  for (const [name, axis, end] of [['-throughx', 0, 0], ['-throughy', 1, 0], ['-endx', 0, -1], ['-endy', 1, -1], ['-endback', 0, 1]]) {
    const got = await page.evaluate(([axis, end, KINDS]) => {
      const w = game.world, st = w.stations; w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 9000, wood: 9000 }); const x0 = 200, y0 = 200, out = []; for (const s of [...st.list.values()]) if (s.x > 150) st.drop(s.id);
      for (let y = 180; y < 290; y++) for (let x = 180; x < 290; x++) if (w.track.bitsAt(x, y)) w.builder.demolish(x, y);
      flat(x0 - 15, y0 - 15, x0 + 85, y0 + 85);
      KINDS.forEach(([cls, len, adds], k) => {
        const col = k % 2, row = [0, 12, 28][k >> 1], X = x0 + row + (axis ? 24 - col * 17 : col * 17), Y = y0 + row + (axis ? col * 17 : 24 - col * 17), b = end < 0 ? 0 : 3, n = len + (end ? 3 : 6);
        layPath(w.track, axis ? { x: X, y: Y, side: 3, h: 2, z: 24 } : { x: X, y: Y, side: 2, h: 0, z: 24 }, `${n}S`);
        const p = st.plan({ x: axis ? X : X + b, y: axis ? Y + b : Y, x2: axis ? X : X + b + Math.min(len, 8) - 1, y2: axis ? Y + b + Math.min(len, 8) - 1 : Y, cls: 'station', separate: true }), s = st.build(p); if (s.why) { out.push(s.why); return; }
        if (cls !== 'station') w.builder.upgrade(s.id); if (cls === 'grand') w.builder.upgrade(s.id); if (s.len < len) { const r = w.builder.resize(s.id, 1, len); if (r.why) out.push(r.why); }
        if (end) { const r = w.builder.terminus(s.id); if (r.why || s.conc !== end) out.push(r.why || 'other end'); }
        for (const n of adds) { const r = w.builder.addTracks(s.id, -1, n); if (r.why) out.push(r.why); }
        out.push(`${s.cls} ${s.len}x${s.tracks.length}`);
      });
      look(x0 + (axis ? 27 : 32), y0 + (axis ? 32 : 27), 2); return out.join(', ');
    }, [axis, end, KINDS]);
    expect(got === 'station 5x1, station 6x2, junction 7x1, junction 10x4, grand 8x2, grand 14x8', `${name}: every class (${got})`);
    await settle(page); await shot(name);
  }

  // ---- platforms 1, 2 and 3 quarter levels above the ground: the buildings stand level with them on brickwork ----
  const up = await page.evaluate(() => {
    const w = game.world, x0 = 300, y0 = 300, out = []; flat(x0 - 15, y0 - 15, x0 + 40, y0 + 40);
    for (const [k, cls] of [[1, 'halt'], [2, 'station'], [3, 'junction']]) {
      const y = y0 + k * 6; layPath(w.track, { x: x0, y, side: 2, h: 0, z: 24 + k }, '14S'); const s = w.stations.build(w.stations.plan({ x: x0 + 13, y, x2: x0 + (k === 1 ? 10 : 6), y2: y, cls: k === 1 ? 'halt' : 'station' })); if (s.why) { out.push(s.why); continue; }
      if (k === 3) { w.builder.upgrade(s.id); out.push(w.builder.addTracks(s.id, -1, 2).why || '', w.builder.terminus(s.id).why || ''); } w.stations.rename(s.id, ['Ash Halt', 'St. Mary\'s', 'Mere Vale Junction'][k - 1]);
    }
    look(x0 + 9, y0 + 11, 1); return out.join('');
  });
  expect(up === '', `quarter levels (${up})`); await settle(page); await shot('-quarter');
}
