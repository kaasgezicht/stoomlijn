// Wood scene (PLAN §23): a sawmill's track row with a wood station; its gantry loads a train of
// timber wagons from the log piles, one bundle at a time; then a wood workshop's gantry unloads a
// loaded train onto its yard and the bundle is paid. Pictures: the crane through one cycle at 2x
// (-1 .. -6), the loaded train (-loaded), the workshop unloading (-workshop).
export const wander = true;
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 900, height: 640 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const look = (page, x, y, zoom = 0) => page.evaluate(([tx, ty, z]) => { const c = game.view.cam; c.lookAtTile(tx, ty, z); c.y -= game.world.map.corner(tx, ty) * 8 + 24; c.clamp(); c.moved = true; }, [x, y, zoom]);

/** Lay a line along an industry's track row (and on past it), a depot at one end, a wood station on the row. */
async function line(page, type) {
  return page.evaluate(async t => {
    const { planPieces, headOnGround } = await import('./sim/build/pieces.js');
    const w = game.world, site = w.map.sites.industries.find(i => i.type === t);
    if (!site) return { why: 'no ' + t };
    for (let y = site.y - 4; y < site.y + site.h + 8; y++) for (let x = site.x - 6; x < site.x + site.w + 8; x++) w.map.setFlags(x, y, w.map.flagsAt(x, y) & ~0x3300);   // trees in front would hide it
    const [x0, y0, x1, y1] = site.track, axis = y0 === y1 ? 0 : 1, n = Math.abs(axis ? y1 - y0 : x1 - x0) + 1;
    const sx = axis ? x0 : Math.min(x0, x1) - 7, sy = axis ? Math.min(y0, y1) - 7 : y0;
    const hd = headOnGround(w.map, x0, y0, axis ? 2 : 0), back = axis ? { y: sy, side: 3 } : { x: sx };
    const p = planPieces(w.track, { ...hd, ...back }, [[`${n + 10}S`]]);
    const r = w.builder.build(p.pieces, p.spans);
    const d = w.stations.addDepot(sx, sy), s = w.stations.add(x0, y0, 0, 'wood');
    return { why: p.error || (r.status === 'red' ? 'build' : '') || d.why || s.why, site: site.id, axis, x: x0, y: y0, n, d: d.id, s: s.id };
  }, type);
}

export async function run(page, { shot, expect }) {
  await page.evaluate(() => { game.world.money.cash = 1e6; });
  const locked = await page.evaluate(() => { game.world.stages.all = false; const s = game.world.map.sites.industries.find(i => i.type === 'sawmill'); return s && game.world.stations.plan({ x: s.track[0], y: s.track[1], len: 0, cls: 'wood' })?.why; });
  expect(locked === 'woodLocked', `the wood station waits for its stage (${locked})`);
  await page.evaluate(() => { game.world.stages.at.set('wood', 0); });

  const a = await line(page, 'sawmill');
  expect(!a.why, `a line and a wood station at the sawmill (${JSON.stringify(a)})`);
  const tr = await page.evaluate(d => game.world.trains.buy(d, 'tank', ['longTimber', 'longTimber']).id, a.d);
  expect(tr, 'a timber train');
  const mid = [a.x + (a.axis ? 0 : a.n / 2), a.y + (a.axis ? a.n / 2 : 0)];

  // run until the crane holds the train, then picture one bundle's cycle
  const held = await page.evaluate(id => { const w = game.world, t = w.trains.list.get(id); for (let i = 0; i < 20000 && !t.load; i++) w.step(); return t.load; }, tr);
  expect(held === a.s, `the train is held at the sawmill (${held})`);
  await look(page, ...mid);
  const poses = [];
  for (let k = 1; k <= 6; k++) {
    const p = await page.evaluate(() => { const w = game.world; for (let i = 0; i < 14; i++) w.step(); return w.gantry.pose([...w.gantry.cranes.keys()][0]); });
    poses.push(p);
    await page.evaluate(() => { game.view.cam.moved = true; });
    await settle(page); await shot(`-${k}`);
  }
  expect(poses.some(p => p.carry) && poses.some(p => p.g > 0.5) && poses.some(p => p.z < 20), `the crane goes down, grabs and carries (${JSON.stringify(poses.map(p => [p.a, p.c, p.z, p.g, p.carry].map(v => +(+v).toFixed(2))))})`);

  const loaded = await page.evaluate(id => { const w = game.world, t = w.trains.list.get(id); for (let i = 0; i < 20000 && t.load; i++) w.step(); return w.gantry.onBoard(t); }, tr);
  expect(loaded === 80, `the train leaves with 80 t (${loaded})`);
  await page.evaluate(id => { const w = game.world, t = w.trains.list.get(id); t.v = 0; t.target = 0; }, tr);
  await settle(page); await shot('-loaded');

  // a workshop with a train that arrives loaded from the sawmill
  const b = await line(page, 'workshop');
  expect(!b.why, `a line and a wood station at the workshop (${JSON.stringify(b)})`);
  const paid = await page.evaluate(([d, from]) => {
    const w = game.world, t = w.trains.buy(d, 'tank', ['longTimber', 'longTimber']);
    w.gantry.loads.set(t.id, t.wagons.map(() => ({ t: 20, from, tick: w.tick - 3000 })));
    const f0 = w.money.total.freight, c0 = w.money.cash;
    for (let i = 0; i < 20000 && !t.load; i++) w.step();
    for (let i = 0; i < 260; i++) w.step();
    return { held: t.load, on: w.gantry.onBoard(t), cash: w.money.cash - c0 };
  }, [b.d, a.s]);
  expect(paid.held === b.s && paid.on < 40 && paid.cash > 0, `the workshop unloads and pays (${JSON.stringify(paid)})`);
  await look(page, b.x + (b.axis ? 0 : b.n / 2), b.y + (b.axis ? b.n / 2 : 0));
  await settle(page); await shot('-workshop');
}
