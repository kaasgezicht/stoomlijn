// Trains scene (D1-D2): a line with a branch, a station and a depot put down with the tools, a train
// bought in the depot panel; it leaves the depot, calls at the station, and the switch sends it the
// way it is set (tapping the switch flips it). Pictures: the station with the train, the depot,
// zoomed out sprites (1/2, 1/4), the train panel. Also: a save round trip keeps the train.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  // a flat dry patch; a line along x with a branch, laid straight onto the land
  const P = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000;
    let best = null;
    for (let y = 20; y < m.h - 40; y += 3) for (let x = 20; x < m.w - 40; x += 3) {
      let ok = true, lo = 99, hi = 0;
      for (let j = -2; j < 12 && ok; j++) for (let i = -2; i < 30; i++) {
        if (m.flagsAt(x + i, y + j) & bad) { ok = false; break; }
        const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c);
      }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, L: hi };
    }
    const z = best.L * 4;
    game.track.lay(best.x, best.y, 0, '26S', z);
    game.track.lay(best.x + 14, best.y, 0, 'S R 3S L 6S', z);
    return best;
  });
  expect(P && P.r <= 2, `a flat patch (relief ${P?.r})`);
  const look = async (tx, ty, zoom = 1) => { await page.evaluate(([tx, ty, z, L]) => { const c = game.view.cam; c.lookAtTile(tx, ty, z); c.y -= L * 8; c.clamp(); c.moved = true; }, [tx, ty, zoom, P.L]); await settle(page); };
  const at = (x, y) => page.evaluate(([x, y, L]) => {
    const cam = game.view.cam, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = L * 8;
    const px = cam.W / 2 + (X - Y - cam.x) * cam.vis, py = cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis;
    const r = document.getElementById('game').getBoundingClientRect();
    return [r.left + px * r.width / cam.W, r.top + py * r.height / cam.H];
  }, [x, y, P.L]);

  // the tools: a station (4 long) on the line, a depot on its first tile
  await look(P.x + 6, P.y + 1);
  await page.click('#build [data-tool="station"]'); await frames(page);
  await page.mouse.click(...await at(P.x + 8, P.y)); await frames(page);
  await page.click('#build [data-act="build"]'); await frames(page);
  const stn = await page.evaluate(() => [...game.world.stations.list.values()][0]);
  expect(stn && stn.len === 4, `the Station tool puts a 4-tile station on the line (${JSON.stringify(stn)})`);
  await page.click('#build [data-tool="depot"]'); await frames(page);
  await page.mouse.click(...await at(P.x, P.y)); await frames(page);
  const dep = await page.evaluate(() => [...game.world.stations.depots.values()][0]);
  expect(dep && dep.x === P.x, `the Depot tool puts a depot on the line's end (${JSON.stringify(dep)})`);
  await page.click('#build [data-tool="depot"]'); await frames(page);         // tool off
  await look(P.x + 6, P.y + 1, 0); await shot('-built'); await look(P.x + 6, P.y + 1);

  // tap the depot: buy a 4-4-0 with three coaches
  await page.mouse.click(...await at(P.x, P.y)); await frames(page);
  expect(await page.evaluate(() => game.trains.state.mode === 'depot'), 'tapping the depot opens it');
  await page.click('#trains [data-act="store"]'); await page.click('#trains [data-loco="mixed"]'); await page.click('#trains [data-add="coach"]');
  await page.click('#trains [data-act="buy"]'); await frames(page);
  const n = await page.evaluate(() => game.world.trains.list.size);
  expect(n === 1, 'Buy puts a train on the line');
  await settle(page); await shot('-depot');

  // run until it stands at the station
  await page.evaluate(() => game.setSpeed(4));
  await page.waitForFunction(() => { const t = [...game.world.trains.list.values()][0]; return t.wait > 0 && t.station; }, null, { timeout: 30000 });
  await page.evaluate(() => game.setSpeed(0));
  const t1 = await page.evaluate(() => { const t = [...game.world.trains.list.values()][0]; return { station: t.station, x: t.path[t.path.length - 1].x }; });
  expect(t1.station === stn.id && t1.x === stn.x + 3, `the train calls at the station, its head at the platform end (${JSON.stringify(t1)})`);
  await look(P.x + 8, P.y + 1); await shot('-station');

  // tap the train: its panel; tap the switch: it flips
  const car = await page.evaluate(() => { const t = [...game.world.trains.list.values()][0]; return t.path[t.path.length - 1]; });
  await page.mouse.click(...await at(car.x, car.y)); await frames(page);
  expect(await page.evaluate(() => game.trains.state.mode === 'train'), 'tapping the train opens its panel');
  await shot('-panel');
  await look(P.x + 15, P.y + 1);
  const spot = await page.evaluate(() => {
    const s = game.world.trains.switchList()[0], e = s.node.ends[s.i], M = [[1, 0.5], [0.5, 1], [0, 0.5], [0.5, 0]][e.s], cam = game.view.cam;
    const X = (e.x + M[0]) * 16, Y = (e.y + M[1]) * 16, Z = game.world.track.sideZ(e.x, e.y, e.s) * 2, r = document.getElementById('game').getBoundingClientRect();
    return { k: s.k, p: [r.left + (cam.W / 2 + (X - Y - cam.x) * cam.vis) * r.width / cam.W, r.top + (cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis) * r.height / cam.H] };
  });
  await page.mouse.click(...spot.p); await frames(page);
  const k2 = await page.evaluate(() => game.world.trains.switchList()[0].k);
  expect(k2 !== spot.k, `tapping the switch flips it (${spot.k} -> ${k2})`);
  await shot('-switch');

  // after the stop the train goes on; with the switch flipped to the branch it takes the branch
  const branchSet = await page.evaluate(() => { const s = game.world.trains.switchList()[0]; return s.to.p !== 0; });
  await page.evaluate(() => game.setSpeed(4));
  await page.waitForFunction(() => { const t = [...game.world.trains.list.values()][0]; return t.path.some(q => q.y !== t.path[0].y) || t.path[t.path.length - 1].x > game.world.stations.list.values().next().value.x + 10; }, null, { timeout: 30000 });
  await page.evaluate(() => game.setSpeed(0));
  const took = await page.evaluate(([y]) => [...game.world.trains.list.values()][0].path.some(q => q.y > y), [P.y]);
  expect(took === branchSet, `the train goes the way the switch is set (branch set ${branchSet}, took it ${took})`);

  // sound: a key unlocks it, all recordings load, the train nearby gets a voice and chuffs as it runs
  await page.keyboard.press('Shift');
  await page.waitForFunction(() => { const a = game.audio.info(); return a.loaded === a.of; }, null, { timeout: 20000 });
  await page.evaluate(() => { const t = [...game.world.trains.list.values()][0]; t.hold = false; t.wait = 0; game.setSpeed(1); });
  const trainTile = await page.evaluate(() => { const t = [...game.world.trains.list.values()][0], q = t.path[t.path.length - 1]; return [q.x, q.y]; });
  await look(trainTile[0], trainTile[1], 1);
  const heard = await page.waitForFunction(() => { const a = game.audio.info(); return a.voices >= 1 && a.played.some(n => n.startsWith('chuff')) && a; }, null, { timeout: 20000 }).then(h => h.jsonValue()).catch(() => page.evaluate(() => game.audio.info()));
  await page.evaluate(() => game.setSpeed(0));
  expect(heard.voices >= 1 && heard.played.some(n => n.startsWith('chuff')) && heard.state === 'running', `the running train is heard: ${JSON.stringify(heard)}`);

  // zoomed out to 1/2 and 1/4 the train is still its sprite (shrunk), not a line: red loco pixels by it
  const redNear = () => page.evaluate(async () => {
    const { carsOf } = await import('./render/trains.js'), { toScreen } = await import('./render/ghost.js');
    const t = [...game.world.trains.list.values()][0], c = carsOf(game.world, t).find(c => c.loco), cam = game.view.cam;
    const [x, y] = toScreen(cam, c.X, c.Y, c.Z), cv = document.getElementById('game');
    const px = cv.getContext('2d').getImageData(Math.round(x) - 16, Math.round(y) - 16, 32, 32).data;
    let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > px[i + 1] + 50 && px[i] > px[i + 2] + 40) n++;
    return n;
  });
  await look(P.x + 12, P.y + 2, 2); await shot('-zoomed');
  const half = await redNear();
  await look(P.x + 12, P.y + 2, 3); await shot('-quarter');
  const quarter = await redNear();
  expect(half >= 12 && quarter >= 4, `the loco is drawn at 1/2 (${half} red px) and 1/4 (${quarter} red px)`);

  // a save round trip keeps the station, depot and train
  const rt = await page.evaluate(async () => {
    const { World } = await import('./sim/world.js');
    const s = JSON.parse(JSON.stringify(game.world.toSave()));
    const w2 = World.fromSave(s, game.world.map);
    return { v: s.v, trains: w2.trains.list.size, stations: w2.stations.list.size, depots: w2.stations.depots.size, same: w2.hash() === game.world.hash() };
  });
  expect(rt.v === 32 && rt.trains === 1 && rt.stations === 1 && rt.depots === 1 && rt.same, `save v32 keeps it all (${JSON.stringify(rt)})`);
  await page.screenshot({ path: 'shots/trains.png' });
}
