// Coal and iron scene (PLAN §25): stations at a coal mine, an iron mine and a factory. The chute fills
// hopper wagons in stages while the winding gear, cage and tubs run; at the factory they empty over
// the pit, the stockpiles grow and the furnace makes iron; the panels say so. Pictures: the colliery
// through one cycle at full size (-coal1 .. -coal5), the iron mine (-ore), the factory (-works1,
// -works2), the depot and train panels (-depot, -train).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 900, height: 640 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const look = (page, x, y, zoom = 0) => page.evaluate(([tx, ty, z]) => { const c = game.view.cam; c.lookAtTile(tx, ty, z); c.y -= game.world.map.corner(Math.floor(tx), Math.floor(ty)) * 8 + 24; c.clamp(); c.moved = true; }, [x, y, zoom]);

/** Lay a line along an industry's track row (and on past it), a depot at one end, a station on the row. */
async function line(page, type) {
  return page.evaluate(async t => {
    const { planPieces, headOnGround } = await import('./sim/build/pieces.js');
    const w = game.world, out = [];
    for (const site of w.map.sites.industries.filter(i => i.type === t)) {
      for (let y = site.y - 4; y < site.y + site.h + 8; y++) for (let x = site.x - 6; x < site.x + site.w + 8; x++) if (w.map.inside?.(x, y) ?? true) w.map.setFlags(x, y, w.map.flagsAt(x, y) & ~0x3300);
      const [x0, y0, x1, y1] = site.track, axis = y0 === y1 ? 0 : 1, n = Math.abs(axis ? y1 - y0 : x1 - x0) + 1;
      const sx = axis ? x0 : Math.min(x0, x1) - 8, sy = axis ? Math.min(y0, y1) - 8 : y0;
      const hd = headOnGround(w.map, x0, y0, axis ? 2 : 0), back = axis ? { y: sy, side: 3 } : { x: sx };
      const p = planPieces(w.track, { ...hd, ...back }, [[`${n + 14}S`]]), r = w.builder.build(p.pieces, p.spans);
      if (p.error || r.status === 'red') { out.push(p.error || 'red'); continue; }
      const d = w.stations.addDepot(sx, sy), s = w.stations.add(x0, y0, 0, 'bulk');
      return { why: d.why || s.why, site: site.id, cx: site.x + site.w / 2, cy: site.y + site.h / 2, axis, d: d.id, s: s.id };
    }
    return { why: `no ${t} with room for a line (${out})` };
  }, type);
}
/** Run until the train is held at a station. */
const untilHeld = (page, id) => page.evaluate(i => { const w = game.world, t = w.trains.list.get(i); for (let k = 0; k < 20000 && !t.load; k++) w.step(); return t.load; }, id);
const run_ = (page, n) => page.evaluate(k => { for (let i = 0; i < k; i++) game.world.step(); game.view.cam.moved = true; }, n);

export async function run(page, { shot, expect }) {
  await page.evaluate(() => { game.world.money.cash = 1e6; game.world.upkeep.iron = 400; });
  const locked = await page.evaluate(() => { const s = game.world.map.sites.industries.find(i => i.type === 'coalmine'); return game.world.stations.plan({ x: s.track[0], y: s.track[1], len: 0, cls: 'bulk' }).why; });
  expect(locked === 'bulkLocked', `coal and iron are locked before 200 t of logs (${locked})`);
  await page.click('#build [data-tool="bulk"]'); await frames(page);
  expect(/200 t of logs/.test(await page.textContent('#build .status')), 'the tool says what unlocks it');
  await page.evaluate(() => { game.world.industries.wood = 200; }); await frames(page); await frames(page);
  expect(/Coal and iron unlocked/.test(await page.textContent('#note')), 'a notice when it unlocks');
  await page.evaluate(() => game.build.setTool(null));

  const c = await line(page, 'coalmine');
  expect(!c.why, `a line and a station at the coal mine (${JSON.stringify(c)})`);
  const buy = d => page.evaluate(k => game.world.trains.buy(k, 'tank', ['hopper', 'hopper', 'hopper']), d).then(r => r.id);
  const t1 = await buy(c.d);
  await look(page, c.cx, c.cy);
  expect(await untilHeld(page, t1) === c.s, 'the train is held at the coal mine');
  const seen = [];
  for (let k = 1; k <= 5; k++) {
    seen.push(await page.evaluate(id => { const w = game.world, m = [...w.bulk.machines.values()][0], t = w.trains.list.get(id); return { ph: m.ph, z: m.z, f: m.f, t: w.gantry.loadsOf(t).map(l => Math.round(l.t)) }; }, t1));
    await settle(page); await shot(`-coal${k}`); await run_(page, 17);
  }
  expect(seen.some(p => p.f) && seen.at(-1).t[0] + seen.at(-1).t[1] + seen.at(-1).t[2] > 5, `the chute pours, the wagons fill (${JSON.stringify(seen)})`);
  await page.evaluate(id => game.trains.open('station', id), c.s); await frames(page);
  const mineText = await page.textContent('#trains .panel');
  expect(/coal in the bunker/.test(mineText) && /Loading Train/.test(mineText), `the station panel (${mineText})`);

  const o = await line(page, 'ironmine');
  expect(!o.why, `a line and a station at the iron mine (${JSON.stringify(o)})`);
  const t2 = await buy(o.d);
  await look(page, o.cx, o.cy);
  expect(await untilHeld(page, t2) === o.s, 'the train is held at the iron mine');
  await page.evaluate(() => { const w = game.world, m = w.map.sites.industries.find(i => i.type === 'ironmine'); for (let i = 0; i < 400 && !(w.industries.get(m.id).prog > 0.68 && w.industries.get(m.id).prog < 0.72); i++) w.step(); });
  await page.evaluate(() => game.trains.open(null)); await settle(page); await shot('-ore');

  const f = await line(page, 'factory');
  expect(!f.why, `a line and a station at the factory (${JSON.stringify(f)})`);
  const t3 = await buy(f.d), cash0 = await page.evaluate(([id, a, b, site]) => {
    const w = game.world, t = w.trains.list.get(id), i = w.industries.get(site);
    w.gantry.loads.set(id, [['coal', a], ['ore', b], ['ore', b]].map(([k, from]) => ({ t: 20, from, tick: w.tick - 3000, k })));
    i.stock = 30; i.ore = 60; return { iron: w.upkeep.iron, freight: w.money.total.freight };
  }, [t3, c.s, o.s, f.site]);
  await look(page, f.cx, f.cy);
  expect(await untilHeld(page, t3) === f.s, 'the loaded train is held at the factory');
  await run_(page, 40); await settle(page); await shot('-works1');
  await run_(page, 90); await settle(page); await shot('-works2');
  await run_(page, 400);
  const got = await page.evaluate(() => ({ iron: game.world.upkeep.iron, freight: game.world.money.total.freight }));
  expect(got.iron > cash0.iron && got.freight > cash0.freight, `iron made and freight paid (${JSON.stringify([cash0, got])})`);

  await page.evaluate(id => game.trains.open('depot', id), f.d); await frames(page);
  const dep = await page.textContent('#trains .panel');
  expect(/Coal stage: 0 of 60 t/.test(dep) && /Iron 24 t \(you have/.test(dep) && /Buy 10 t of iron/.test(dep), `the depot panel (${dep})`);
  await shot('-depot');
  const iron = await page.evaluate(() => game.world.upkeep.iron);
  await page.click('#trains [data-act="iron"]'); await frames(page);
  expect(await page.evaluate(() => game.world.upkeep.iron) === iron + 10, 'iron can be bought in the depot');
  await page.evaluate(id => { const t = game.world.trains.list.get(id); t.broke = 80; t.wear = 0.7; game.trains.open('train', id); }, t1); await frames(page);
  const tt = await page.textContent('#trains .panel');
  expect(/(t of coal|Hoppers empty)/.test(tt) && /Condition 30%/.test(tt) && /Auto overhaul/.test(tt), `the train panel (${tt})`);
  await shot('-train');
}
