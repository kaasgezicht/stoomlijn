// One signal for both directions (W0b, PLAN §128). A line each way with pairs in every mix of lamps, a train passing under the inner arms, single signals and
// two kinds at one joint beside them. Pictures at a desk: 4x (main), -2x, -1x, -far, each also by -night; on a phone: -phone, -menu (tapped), -which (One direction asks),
// -bar (the switch, a row for both directions planned), -panel and -single (tapped without the tool).
export const wander = true;
export const query = '?seed=d1&map=512&speed=0&preset=lowlands&hour=12&weather=fair';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !game.atlas.close.info().fineWanted; }, null, { timeout: 25000 }); await frames(page); await page.waitForTimeout(400); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(12000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; let best = null;
    for (let y = 40; y < m.h - 60; y += 4) for (let x = 40; x < m.w - 80; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < 36 && ok; j++) for (let i = 0; i < 44; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    const { x, y, hi } = best, z = hi * 4; for (let j = 0; j <= 36; j++) for (let i = 0; i <= 44; i++) m.setCorner(x + i, y + j, hi); for (let j = 0; j < 36; j++) for (let i = 0; i < 44; i++) m.setFlags(x + i, y + j, 0);
    w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1000, iron: 1000, coal: 1000 });
    layPath(w.track, { x: x + 1, y: y + 12, side: 2, h: 0, z }, '40S'); layPath(w.track, { x: x + 1, y: y + 16, side: 2, h: 0, z }, '40S'); layPath(w.track, { x: x + 26, y: y + 18, side: 3, h: 2, z }, '14S');
    const MIX = [['go', 'go'], ['go', 'stop'], ['stop', 'stop'], ['wait', 'stop'], ['wait', 'go']], shown = new Map(), add = (i, j, s, k, l, p = 0) => { const why = w.signals.add(x + i, y + j, p, s, k); if (why) throw Error(why); shown.set(w.signals.end(x + i, y + j, p, s), l); };
    for (const [j, k] of [[12, 'block'], [16, 'path']]) MIX.forEach(([a, b], n) => { add(12 + 3 * n, j, 0, k, a); add(13 + 3 * n, j, 2, k, b); });
    add(28, 12, 0, 'block', 'stop'); add(31, 12, 0, 'path', 'go'); add(28, 16, 0, 'block', 'go'); add(29, 16, 2, 'path', 'stop');
    for (const [n, k] of [[2, 'block'], [5, 'path']]) { add(26, 18 + n, 1, k, n < 3 ? 'go' : 'stop', 1); add(26, 19 + n, 3, k, n < 3 ? 'stop' : 'wait', 1); }
    const real = w.signals.shows.bind(w.signals); window.fake = true; w.signals.shows = g => { const l = window.fake && shown.get(w.signals.end(g.x, g.y, g.p, g.s)); return l ? { go: l === 'go', wait: l === 'wait', id: 0 } : real(g); };
    const d = w.stations.addDepot(x + 1, y + 12), tr = window.tr = w.trains.buy(d.id, 'mixed', ['coach', 'bigHopper', 'coach']); w.signals.shows = real; for (const g of w.signals.list.values()) if (g.y === y + 12) w.trains.switches; for (let i = 0; i < 4000 && tr.path.at(-1).x < x + 18; i++) { tr.atRed = 0; w.step(); }
    w.signals.shows = g => { const l = window.fake && shown.get(w.signals.end(g.x, g.y, g.p, g.s)); return l ? { go: l === 'go', wait: l === 'wait', id: 0 } : real(g); }; tr.hold = true;
    window.look = (i, j, zoom, dy = 0) => { const c = game.view.cam; c.lookAtTile(x + i, y + j, zoom); c.y -= hi * 8 - dy; c.clamp(); c.moved = true; }; window.X0 = x; window.Y0 = y;
    const { signalSpots } = await import('./render/signals.js'); window.spots = signalSpots;
    window.at = (i, j, part = 'lamp') => { const c = game.view.cam, q = signalSpots(w, c).find(s => s.g.x === x + i && s.g.y === y + j), r = document.getElementById('game').getBoundingClientRect(); return [r.left + q[part][0] * r.width / c.W, r.top + q[part][1] * r.height / c.H]; };
  });
  const n = await page.evaluate(() => [game.world.signals.size, spots(game.world, game.view.cam).length, tr.path.at(-1).x - X0]); expect(n[0] - n[1] === 12, `twelve pairs, a post each (${n})`); expect(n[2] >= 18, `the train under the arms (${n})`);
  for (const [name, i, j, z] of [['', 17, 12, -1], ['-2x', 20, 15, 0], ['-1x', 21, 16, 1], ['-far', 21, 16, 2]]) {
    await page.evaluate(a => look(...a), [i, j, z]); await settle(page); await shot(name); await page.evaluate(() => { game.hour = 22; }); await settle(page); await shot(`${name}-night`); await page.evaluate(() => { game.hour = 12; });
  }
  await page.evaluate(() => look(26, 22, -1)); await settle(page); await shot('-across');

  // on a phone, by touch
  await page.setViewportSize({ width: 390, height: 780 }); await page.evaluate(() => { fake = true; look(18, 14, 1, 40); }); await page.tap('#build [data-tool="signals"]'); await settle(page); await shot('-phone');
  const tap = async p => { await page.touchscreen.tap(...p); await frames(page); }, size = () => page.evaluate(() => game.world.signals.size), press = k => page.tap(`#sigmenu [data-sm="${k}"]`).then(() => frames(page));
  await tap(await page.evaluate(() => at(18, 16))); expect(/both directions/.test(await page.textContent('#build .status')), `picked as one (${await page.textContent('#build .status')})`); await settle(page); await shot('-menu');
  await press('one'); expect(await size() === n[0], 'it asks first'); await settle(page); await shot('-which');
  const way = await page.evaluate(async () => { const { waySpot } = await import('./render/signals.js'), c = game.view.cam, r = document.getElementById('game').getBoundingClientRect(), g = game.world.signals.get(X0 + 19, Y0 + 16, 0, 2), [x, y] = waySpot(game.world, c, g); return [r.left + x * r.width / c.W, r.top + y * r.height / c.H]; });
  await tap(way); expect(await size() === n[0] - 1 && await page.evaluate(() => !!game.world.signals.get(X0 + 19, Y0 + 16, 0, 2)), 'the tapped direction stays'); await page.tap('#build [data-act="undo"]'); await frames(page); expect(await size() === n[0], 'Undo'); await page.keyboard.press('Escape'); await frames(page);
  // the switch in the bar, and a whole line
  await page.evaluate(() => { const w = game.world; w.builder.signals([...w.signals.list.values()].filter(g => g.y === Y0 + 16).map(g => ({ ...g, kind: null }))); }); await page.tap('#build [data-sig="ways"]'); await page.tap('#build [data-sig="whole"]'); await frames(page);
  const mid = await page.evaluate(() => { const c = game.view.cam, r = document.getElementById('game').getBoundingClientRect(), X = (X0 + 18.5) * 16, Y = (Y0 + 16.5) * 16, Z = game.world.map.corner(X0, Y0) * 8; return [r.left + (c.W / 2 + (X - Y - c.x) * c.vis) * r.width / c.W, r.top + (c.H / 2 + ((X + Y) / 2 - Z - c.y) * c.vis) * r.height / c.H]; }); await tap(mid);
  const plan = await page.textContent('#build .status'), ways = await page.evaluate(() => { const b = document.querySelector('#build [data-sig="ways"]'); return [b.innerText, b.classList.contains('on'), b.scrollWidth <= b.clientWidth + 1]; }); expect(/both directions/.test(plan) && ways[1] && ways[2], `the plan and the switch (${plan}; ${ways})`); await settle(page); await shot('-bar');
  await page.tap('#build [data-act="build"]'); await frames(page); const made = await page.evaluate(() => { const w = game.world, l = [...w.signals.list.values()].filter(g => g.y === Y0 + 16); return [l.length, spots(w, game.view.cam, l).length, spots(w, game.view.cam).filter(s => s.g.y === Y0 + 16).length]; }); expect(made[0] >= 6 && made[2] === made[0] / 2, `built as pairs (${made})`); await page.tap('#build [data-tool="signals"]'); await frames(page);
  // without the tool: the panel, and its button
  await page.evaluate(() => { look(18, 12, 0, 60); }); await settle(page); await tap(await page.evaluate(() => at(21, 12))); let text = await page.innerText('#trains .panel'); expect(/For both directions/.test(text) && /Trains going ↘/.test(text) && /Trains going ↖/.test(text), `its panel (${text})`); await settle(page); await shot('-panel');
  await page.evaluate(() => { game.trains.open(null); look(29, 12, 0, 60); }); await settle(page); await tap(await page.evaluate(() => at(28, 12))); await frames(page); text = await page.innerText('#trains .panel'); expect(/Both directions/.test(text) && /Switch signal direction/.test(text), `one direction: its buttons (${text})`); await settle(page); await shot('-single');
  const was = await size(); await page.tap('#trains [data-act="bothSignal"]'); await frames(page); expect(await size() === was + 1 && /For both directions/.test(await page.innerText('#trains .panel')), 'the button makes one for both directions'); await page.evaluate(() => game.world.builder.undo()); expect(await size() === was, 'Undo');
}
