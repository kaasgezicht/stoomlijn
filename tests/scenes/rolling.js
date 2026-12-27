// Rolling stock scene (D2): a 4-4-0 with all three coach types bought in the wagon editor runs
// round a loop (a spur from the depot joins it). The train is followed at 2x, 1x, 1/2 and 1/4:
// a picture of each, and its loco moves smoothly (no step backwards, an even pace from frame to
// frame). Steam from the drain cocks as it pulls away, smoke while running, sparks when it brakes
// hard. In the depot the editor changes its coaches. Last, a sheet of every engine and coach at 8
// headings, and the coach wheels' 4 frames.
export const wander = true;
export const query = '?seed=d2&map=256&speed=0&preset=lowlands';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = (page, n = 2) => page.evaluate(n => new Promise(r => { const f = k => (k ? requestAnimationFrame(() => f(k - 1)) : r()); f(n); }), n);
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const LOOP = '8S R 4S R 8S R 4S R 8S R 4S R 8S R 4S R';

export async function run(page, { shot, expect }) {
  // a flat dry place; the loop (an octagon) and a spur with a depot, laid level on the land
  const P = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000;
    let best = null;
    for (let y = 20; y < m.h - 40; y += 3) for (let x = 20; x < m.w - 40; x += 3) {
      let ok = true, lo = 99, hi = 0;
      for (let j = -2; j < 22 && ok; j++) for (let i = -8; i < 20; i++) {
        if (m.flagsAt(x + i, y + j) & bad) { ok = false; break; }
        const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c);
      }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, L: hi };
    }
    return best;
  });
  expect(P && P.r <= 2, `a flat place (relief ${P?.r})`);
  const laid = await page.evaluate(([P, LOOP]) => {
    const z = P.L * 4;
    game.track.lay(P.x, P.y, 0, LOOP, z);
    game.track.lay(P.x - 6, P.y, 0, '6S', z);
    const d = game.world.stations.addDepot(P.x - 6, P.y);
    return { loops: [...game.world.graph.nodes.values()].filter(n => n.kind === 'switch').length, depot: d.id || d.why };
  }, [P, LOOP]);
  expect(laid.loops === 1 && typeof laid.depot === 'number', `a loop joined by a switch, a depot on the spur (${JSON.stringify(laid)})`);
  const look = async (tx, ty, zoom) => { await page.evaluate(([tx, ty, z, L]) => { const c = game.view.cam; c.lookAtTile(tx, ty, z); c.y -= L * 8; c.clamp(); c.moved = true; }, [tx, ty, zoom, P.L]); await settle(page); };
  const at = (x, y) => page.evaluate(([x, y, L]) => {
    const cam = game.view.cam, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = L * 8;
    const px = cam.W / 2 + (X - Y - cam.x) * cam.vis, py = cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis;
    const r = document.getElementById('game').getBoundingClientRect();
    return [r.left + px * r.width / cam.W, r.top + py * r.height / cam.H];
  }, [x, y, P.L]);
  const click = async sel => { await page.click(sel); await frames(page); };

  // the depot panel: a 4-4-0, the editor's two coaches, then a hopper and a timber wagon, the last moved forward
  await look(P.x - 3, P.y + 1, 1);
  await page.mouse.click(...await at(P.x - 6, P.y)); await frames(page);
  expect(await page.evaluate(() => game.trains.state.mode === 'depot'), 'tapping the depot opens it');
  await click('#trains [data-act="store"]');
  await click('#trains [data-loco="mixed"]');
  await click('#trains [data-add="bigHopper"]'); await click('#trains [data-add="longTimber"]');
  await click('#trains [data-carmove="-1"]');                    // one place towards the engine
  const ed = await page.evaluate(() => game.trains.state.ed.wagons.join(' '));
  expect(ed === 'coach coach longTimber bigHopper', `the editor builds the train (${ed})`);
  await shot('-editor');
  await click('#trains [data-act="buy"]');
  const tr = await page.evaluate(() => { const t = [...game.world.trains.list.values()][0]; return t && { id: t.id, wagons: t.wagons }; });
  expect(tr && tr.wagons.join(' ') === 'coach coach longTimber bigHopper', `bought as built (${JSON.stringify(tr)})`);
  // still in the depot: Change wagons takes a coach off, money back
  await click('#trains [data-act="change"]');
  await page.click('#trains [data-car="1"]'); await click('#trains [data-carmove="0"]');
  await click('#trains [data-act="apply"]');
  const after = await page.evaluate(() => [...game.world.trains.list.values()][0].wagons.join(' '));
  expect(after === 'coach longTimber bigHopper', `the train is changed in the depot (${after})`);

  // pulling away: drain-cock steam; then the follow camera round the loop at each zoom
  await click('#trains [data-act="follow"]');
  await page.evaluate(() => game.setSpeed(1));
  const steamed = await page.waitForFunction(() => { const c = game.rail.steam.counts(); return (c.steam || 0) > 3 && c.smoke > 0 && c; }, null, { timeout: 15000 }).then(h => h.jsonValue()).catch(() => page.evaluate(() => game.rail.steam.counts()));
  expect(steamed.steam > 3 && steamed.smoke > 0, `steam as it pulls away, smoke from the chimney (${JSON.stringify(steamed)})`);
  await page.evaluate(() => game.setSpeed(2));
  const going = await page.waitForFunction(() => game.world.trains.speedKmh([...game.world.trains.list.values()][0]) > 30, null, { timeout: 30000 }).then(() => true)
    .catch(() => page.evaluate(() => { const t = [...game.world.trains.list.values()][0]; return JSON.stringify({ v: t.v, hold: t.hold, wait: t.wait, blocked: t.blocked, flip: t.flip, head: t.path[t.path.length - 1], tick: game.world.tick }); }));
  expect(going === true, `the train gets going round the loop (${going})`);
  const cells = [];
  for (const [zoom, name] of [[0, '2x'], [1, '1x'], [2, '1/2'], [3, '1/4']]) {
    await page.evaluate(z => { const c = game.view.cam, t = [...game.world.trains.list.values()][0], q = t.path[t.path.length - 1]; c.lookAtTile(q.x, q.y, z); c.moved = true; }, zoom);
    await frames(page, 10);
    // the loco on screen, frame by frame: it never steps back and keeps an even pace
    const m = await page.evaluate(async () => {
      const { carsOf } = await import('./render/trains.js');
      const pts = [];
      for (let i = 0; i < 40; i++) {
        const at = await new Promise(r => requestAnimationFrame(r));       // the frame's own time: what the game moves by
        const t = [...game.world.trains.list.values()][0], c = carsOf(game.world, t, (1 - game.loop.alpha) * t.lastMove).find(c => c.loco);
        pts.push([c.X, c.Y, at]);
      }
      const v = [];
      for (let i = 1; i < pts.length; i++) { const dt = pts[i][2] - pts[i - 1][2]; if (dt > 4) v.push(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / dt); }
      const mean = v.reduce((s, x) => s + x, 0) / v.length, off = v.map((x, i) => { const near = v.slice(Math.max(0, i - 3), i + 4); return x / (near.reduce((s, y) => s + y, 0) / near.length) - 1; });      // against the frames around it: it may brake for a curve meanwhile
      return { mean, cv: Math.sqrt(off.reduce((s, x) => s + x * x, 0) / off.length) };
    });
    expect(m.mean > 0 && m.cv < 0.05, `${name}: the train moves evenly (pace varies ${Math.round(m.cv * 100)} %)`);
    await settle(page);
    cells.push(name);
    await page.evaluate(([name, i]) => {
      let c = document.getElementById('sheet');
      if (!c) { c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1280; c.height = 860; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000'; document.body.append(c); }
      const g = c.getContext('2d'), src = document.getElementById('game'), W = 640, H = 430, x = (i % 2) * W, y = Math.floor(i / 2) * H;
      g.drawImage(src, (src.width - W) / 2, (src.height - H) / 2, W, H, x, y, W, H);
      g.fillStyle = '#000a'; g.fillRect(x, y, W, 18); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(name, x + 5, y + 13);
      g.strokeStyle = '#000'; g.strokeRect(x + 0.5, y + 0.5, W - 1, H - 1);
    }, [name, cells.length - 1]);
  }
  // braking hard: sparks (the train is held: it brakes at its service rate)
  await page.evaluate(() => { const c = game.view.cam, t = [...game.world.trains.list.values()][0], q = t.path[t.path.length - 1]; c.lookAtTile(q.x, q.y, 1); c.moved = true; });
  await page.waitForFunction(() => game.world.trains.speedKmh([...game.world.trains.list.values()][0]) > 45, null, { timeout: 30000 });
  await page.evaluate(() => { [...game.world.trains.list.values()][0].hold = true; });
  const sparks = await page.waitForFunction(() => (game.rail.steam.counts().spark || 0) > 2 && game.rail.steam.counts(), null, { timeout: 10000 }).then(h => h.jsonValue()).catch(() => page.evaluate(() => game.rail.steam.counts()));
  expect(sparks.spark > 2, `sparks while it brakes hard (${JSON.stringify(sparks)})`);
  await shot('-sparks');
  await page.evaluate(() => game.setSpeed(0));
  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await frames(page);
  await page.screenshot({ path: 'shots/rolling-zooms.png' });
  await page.evaluate(() => { document.getElementById('sheet').style.display = 'none'; });

  // every engine and coach at 8 headings (3x), and the coach wheels' 4 frames
  const sheet = await page.evaluate(async () => {
    const { Frame } = await import('./render/frame.js');
    const a = game.atlas, rows = ['loco.tankengine', 'loco.mixed', 'tender.mixed', 'loco.goods', 'tender.goods', 'loco.heavy', 'tender.heavy', 'wagon.coach', 'wagon.timber', 'wagon.hopper'];
    const W = 8 * 76, H = rows.length * 52 + 60, f = new Frame(W, H);
    f.clear(0xff4f8a52);
    rows.forEach((name, r) => { for (let i = 0; i < 8; i++) { const s = a.sprite(name, i * Math.PI / 4, 0); f.comp(s, 38 + i * 76 - (s.ox + s.w / 2), 30 + r * 52 - (s.oy + s.h / 2), 0); } });
    for (let p = 0; p < 4; p++) { const s = a.sprite('wagon.coach', 3 * Math.PI / 4, p / 4); f.comp(s, 38 + p * 76 - (s.ox + s.w / 2), H - 30 - (s.oy + s.h / 2), 0); }
    const c = document.createElement('canvas'); c.width = W; c.height = H; f.present(c.getContext('2d'));
    const big = document.getElementById('sheet'); big.width = W * 2; big.height = H * 2;
    const g = big.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, W * 2, H * 2);
    big.style.display = 'block';
    return { W: W * 2, H: H * 2, phases: ['wagon.coach', 'wagon.timber', 'wagon.hopper'].map(n => a.phases[n]) };
  });
  expect(sheet.phases.every(p => p === 4), `they have 4 wheel frames (${sheet.phases})`);
  await page.setViewportSize({ width: sheet.W, height: sheet.H }); await frames(page);
  await page.screenshot({ path: 'shots/rolling-stock.png', clip: { x: 0, y: 0, width: sheet.W, height: sheet.H } });
  await page.setViewportSize({ width: 1280, height: 860 }); await frames(page);
  await page.screenshot({ path: 'shots/rolling.png' });
}
