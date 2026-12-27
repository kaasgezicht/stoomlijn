// Money scene (FT1): cash in the top bar drops as a line is built; two stations with people waiting
// on their platforms; a train that boards them and pays out at the next station ("+£" over it);
// the station, train and Money panels; Borrow; a plan you can't afford is red. Pictures: the crowd
// at 2x, the pay-out, the panels.
export const wander = true;
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  const spot = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000, W = 44, H = 8;
    let best = null;
    for (let y = 40; y < m.h - 60; y += 4) for (let x = 40; x < m.w - 80; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < H && ok; j++) for (let i = 0; i < W; i++) { if (m.flagsAt(x + i, y + j) & bad) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo };
    }
    return best;
  });
  expect(spot && spot.r <= 2, `a flat place (${JSON.stringify(spot)})`);
  const { x: X0, y: Y0 } = spot, row = Y0 + 4;
  const cash = () => page.evaluate(() => game.world.money.cash);
  const bar = () => page.evaluate(() => document.getElementById('cash').textContent);
  await frames(page);
  expect(/^£100,000$/.test(await bar()), `the top bar shows the starting cash (${await bar()})`);

  // a level line through the builder: the cash drops by its price
  const c0 = await cash();
  const built = await page.evaluate(async ([x, y]) => {
    const { planPieces, headOnGround } = await import('./sim/build/pieces.js');
    const w = game.world, z = headOnGround(w.map, x, y, 0).z, p = planPieces(w.track, { x, y, side: 2, h: 0, z }, [['40S']]);
    const r = w.builder.build(p.pieces, p.spans);
    return { status: r.status, cost: r.cost.total };
  }, [X0 + 2, row]);
  expect(built.status !== 'red' && c0 - await cash() === built.cost, `building pays its price (${JSON.stringify(built)}, ${c0} → ${await cash()})`);

  // a depot at the west end, stations at both ends, people waiting, a train
  const ids = await page.evaluate(([x0, y]) => {
    const w = game.world, d = w.stations.addDepot(x0 + 2, y);
    const a = w.stations.add(x0 + 9, y, 4), b = w.stations.add(x0 + 38, y, 4);
    w.passengers.waiting.set(a.id, { n: 40, acc: 0 }); w.passengers.waiting.set(b.id, { n: 25, acc: 0 });
    const tr = w.trains.buy(d.id, 'tank', ['coach', 'first']);
    return { d: d.id, a: a.id, b: b.id, tr: tr.id, why: d.why || a.why || b.why || tr.why };
  }, [X0, row]);
  expect(!ids.why, `depot, stations and a train (${JSON.stringify(ids)})`);
  await page.evaluate(([tx, ty]) => { const c = game.view.cam; c.lookAtTile(tx, ty, 0); c.y -= game.world.map.corner(tx, ty) * 8; c.clamp(); c.moved = true; }, [X0 + 9, row]);
  await settle(page); await shot('-crowd');

  // run until the train has called at both stations: it pays at the second
  const paid = await page.evaluate(([a, b]) => {
    const w = game.world, calls = [], call = w.passengers.call.bind(w.passengers);
    w.passengers.call = (t, id) => { const r = call(t, id); calls.push({ id, ...r }); return r; };
    for (let i = 0; i < 20000 && calls.length < 2; i++) w.step();
    w.passengers.call = call;
    return { calls, at: calls.length === 2 ? calls[1].id === b : false, pops: w.money.popups.length };
  }, [ids.a, ids.b]);
  expect(paid.calls[0]?.on > 0 && paid.at && paid.calls[1].paid > 0 && paid.pops > 0, `boards at the first station and pays at the next (${JSON.stringify(paid)})`);
  await page.evaluate(([tx, ty]) => { const c = game.view.cam; c.lookAtTile(tx, ty, 1); c.y -= game.world.map.corner(tx, ty) * 8; c.clamp(); c.moved = true; }, [X0 + 36, row]);
  await settle(page); await shot('-payout');

  // the station panel shows the waiting, the train panel its riders and profit
  await page.evaluate(id => { game.world.passengers.waiting.set(id, { n: 12, acc: 0 }); game.trains.open('station', id); }, ids.b); await frames(page);
  const stn = await page.evaluate(() => document.querySelector('#trains .panel').innerText);
  expect(/waiting/.test(stn), `the station panel shows the waiting (${stn})`);
  await page.evaluate(id => game.trains.open('train', id), ids.tr); await frames(page);
  const trp = await page.evaluate(() => document.querySelector('#trains .panel').innerText);
  expect(/seats taken/.test(trp) && /Profit this year/.test(trp), `the train panel shows riders and profit (${trp})`);
  await shot('-train');

  // the Money panel: Borrow adds to cash and loan
  await page.click('#cash'); await frames(page);
  const before = await cash();
  const panel = () => page.evaluate(() => document.getElementById('money').innerText);
  await page.click('#money [data-act="borrow"]'); await frames(page); const loan = await panel();
  await page.click('#money [data-tab="books"]'); await frames(page); const fin = await panel();
  expect(await cash() === before + 10000 && /Fares/.test(fin) && /Loan £10,000/.test(loan), `Borrow (${before} → ${await cash()}; ${fin.replace(/\s+/g, ' ')})`);
  await shot('-panel');
  await page.click('#money [data-act="close"]');

  // broke: the Station tool's ghost is red, the train can't be bought
  await page.evaluate(() => { game.world.money.cash = 10; game.trains.open(null); });
  await page.click('#build [data-tool="station"]');
  const at = await page.evaluate(([x, y]) => {
    const cam = game.view.cam, w = game.world, z = w.track.pieceZ(x, y, 0)[0] * 2;
    const X = (x + 0.5) * 16, Y = (y + 0.5) * 16, px = cam.W / 2 + (X - Y - cam.x) * cam.vis, py = cam.H / 2 + ((X + Y) / 2 - z - cam.y) * cam.vis;
    const r = document.getElementById('game').getBoundingClientRect();
    return [r.left + px * r.width / cam.W, r.top + py * r.height / cam.H];
  }, [X0 + 24, row]);
  await page.mouse.click(...at); await frames(page);
  const st = await page.evaluate(() => document.querySelector('#build .status').innerText);
  expect(/Not enough money/.test(st), `a station you can't afford is red (${st})`);
  const buy = await page.evaluate(d => game.world.trains.buy(d, 'tank', []).why, ids.d);
  expect(buy === 'money', `no train without the cash (${buy})`);
  await page.click('#build [data-tool="station"]');
}
