// Stations scene (D1): the Station and Halt tools by mouse (press and drag for the length, the
// ghost with catchment and price, Build; a tap beside a station gives it a second track; the
// station panel renames it), then a picture sheet: stations of length 2 to 8 and halts of 2 to 4
// along both axes, and two-track stations (tracks side by side, and with an island platform).
// Each sheet item is built on a level line (through the builder, with its earthworks), pictured
// at 2x, then taken away again.
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const CW = 320, CH = 220, COLS = 5;
const ITEMS = [
  ...[2, 3, 4, 5, 6, 7, 8].map(len => ({ len, cls: 'station' })), ...[2, 3, 4].map(len => ({ len, cls: 'halt' })),
  { len: 6, cls: 'station', second: 1 }, { len: 6, cls: 'station', second: 2 },
];

export async function run(page, { shot, expect }) {
  // a dry, free, flat-ish place 24 by 24 tiles
  const spot = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000, S = 24;
    let best = null;
    for (let y = 40; y < m.h - 60; y += 4) for (let x = 40; x < m.w - 60; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < S && ok; j++) for (let i = 0; i < S; i++) { if (m.flagsAt(x + i, y + j) & bad) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo };
    }
    return best;
  });
  expect(spot && spot.r <= 2, `a flat place (${JSON.stringify(spot)})`);
  const { x: X0, y: Y0 } = spot;

  // level lines through the builder: rows along x (y = row) or columns along y (x = col)
  const lines = (axis, rows) => page.evaluate(async ([X0, Y0, axis, rows]) => {
    const { planPieces, headOnGround } = await import('./sim/build/pieces.js');
    const w = game.world, at = r => (axis ? [X0 + r, Y0 + 2] : [X0 + 2, Y0 + r]);
    const z = Math.max(...rows.map(r => headOnGround(w.map, ...at(r), 0).z));
    return rows.map(r => { const [x, y] = at(r), head = axis ? { x, y, side: 3, h: 2, z } : { x, y, side: 2, h: 0, z }; const p = planPieces(w.track, head, [['18S']]); return w.builder.build(p.pieces, p.spans).status; });
  }, [X0, Y0, axis, rows]);
  const look = async (tx, ty, zoom) => { await page.evaluate(([tx, ty, z]) => { const c = game.view.cam, m = game.world.map; c.lookAtTile(tx, ty, z); c.y -= m.corner(tx, ty) * 8; c.clamp(); c.moved = true; }, [tx, ty, zoom]); await settle(page); };
  const at = (x, y) => page.evaluate(([x, y]) => {
    const cam = game.view.cam, w = game.world, b = w.track.bitsAt(x, y), z = b ? w.track.pieceZ(x, y, b === 2 ? 1 : 0)[0] * 2 : w.map.corner(x, y) * 8;
    const X = (x + 0.5) * 16, Y = (y + 0.5) * 16, px = cam.W / 2 + (X - Y - cam.x) * cam.vis, py = cam.H / 2 + ((X + Y) / 2 - z - cam.y) * cam.vis;
    const r = document.getElementById('game').getBoundingClientRect();
    return [r.left + px * r.width / cam.W, r.top + py * r.height / cam.H];
  }, [x, y]);
  const click = async sel => { await page.click(sel); await frames(page); };
  const status = () => page.evaluate(() => document.querySelector('#build .status').innerText);

  // ---- the tools by mouse ----
  const row = 8;
  expect((await lines(0, [row, row + 2])).every(s => s !== 'red'), 'two level lines for the tools');
  await look(X0 + 10, Y0 + row + 1, 0);
  await click('#build [data-tool="station"]');
  expect(/drag along it/.test(await status()), `the Station tool starts with its hint (${await status()})`);
  await page.mouse.move(...await at(X0 + 6, Y0 + row)); await page.mouse.down();
  for (let i = 7; i <= 11; i++) await page.mouse.move(...await at(X0 + i, Y0 + row), { steps: 2 });
  await frames(page);
  const ghost = await status();
  await page.mouse.up(); await frames(page);
  expect(/Station, 6 tiles/.test(ghost) && /Total/.test(ghost), `dragging 6 tiles shows the ghost with its price (${ghost})`);
  await shot('-ghost');
  await click('#build [data-act="build"]');
  const s1 = await page.evaluate(() => [...game.world.stations.list.values()][0]);
  expect(s1 && s1.len === 6 && s1.cls === 'station', `Build puts it down (${JSON.stringify(s1)})`);
  await page.mouse.click(...await at(X0 + 8, Y0 + row + 2)); await frames(page);
  const two = await status();
  expect(/second track/.test(two), `a tap on the line beside it: a second track (${two})`);
  await click('#build [data-act="build"]');
  const s2 = await page.evaluate(() => [...game.world.stations.list.values()][0]);
  expect(s2.tracks.length === 2 && s2.tracks.includes(2), `the station has two tracks with an island (${JSON.stringify(s2)})`);
  await click('#build [data-tool="halt"]');
  await page.mouse.click(...await at(X0 + 13, Y0 + row)); await frames(page);
  const ht = await status();
  expect(/Lengthens/.test(ht), `the Halt tool next to the station lengthens it (${ht})`);
  await page.keyboard.down('Shift'); await frames(page);
  const sep = await status();
  await page.keyboard.up('Shift');
  await click('#build [data-stn="separate"]');
  expect(/Halt, 2 tiles/.test(await status()) && /Halt, 2 tiles/.test(sep), `Shift or New station: a separate halt (${sep})`);
  await click('#build [data-act="build"]'); await click('#build [data-tool="halt"]');
  await settle(page); await shot('-built');
  // the panel: tap the station, rename it, its catchment shows
  await page.mouse.click(...await at(X0 + 8, Y0 + row)); await frames(page);
  await click('#trains [data-act="rename"]');
  await page.fill('#trains .rename input', 'Kingsbridge Junction'); await click('#trains .rename .go');
  const named = await page.evaluate(() => [...game.world.stations.list.values()][0].name);
  expect(named === 'Kingsbridge Junction', `renamed in the panel (${named})`);
  await settle(page); await shot('-panel');
  await click('#trains [data-act="close"]');
  await page.evaluate(n => { for (const s of [...game.world.stations.list.values()]) game.world.stations.remove(s.id); for (let i = 0; i < n; i++) game.world.builder.undo(); }, 2);

  // ---- the picture sheet ----
  await page.evaluate(([CW, CH, COLS, n]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * COLS; c.height = CH * Math.ceil(n / COLS);
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
  }, [CW, CH, COLS, ITEMS.length * 2]);
  const cell = (i, label) => page.evaluate(([i, CW, CH, COLS, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), col = i % COLS, row = Math.floor(i / COLS);
    const f = Math.max(CW / src.width, CH / src.height) * 1.6, sw = CW / f, sh = CH / f;
    g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, col * CW, row * CH, CW, CH);
    g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, CW, 18);
    g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, col * CW + 5, row * CH + 13);
    g.strokeStyle = '#000'; g.strokeRect(col * CW + 0.5, row * CH + 0.5, CW - 1, CH - 1);
  }, [i, CW, CH, COLS, label]);
  let k = 0;
  for (const axis of [0, 1]) for (const it of ITEMS) {
    const r = 10, rows = it.second ? [r, r + it.second] : [r];
    const ok = await lines(axis, rows);
    expect(ok.every(s => s !== 'red'), `level line for ${it.cls} ${it.len} axis ${axis} (${ok})`);
    const tile = o => (axis ? [X0 + r + o, Y0 + 6] : [X0 + 6, Y0 + r + o]);
    const s = await page.evaluate(([[x, y], [x2, y2], it, second]) => {
      const st = game.world.stations, a = st.build(st.plan({ x, y, x2, y2, cls: it.cls }));
      if (a.why) return a;
      if (second) { const [bx, by] = second, b = st.build(st.plan({ x: bx, y: by, cls: 'station' })); if (b.why) return b; }
      const b = st.building(a);
      return { id: a.id, len: a.len, tracks: a.tracks.length, name: a.name, parts: b ? b.tiles.map(t => t[2]).join(' ') : 'none' };
    }, [tile(0), axis ? [X0 + r, Y0 + 6 + it.len - 1] : [X0 + 6 + it.len - 1, Y0 + r], it, it.second ? tile(it.second) : null]);
    expect(s.id && s.len === it.len, `${it.cls} ${it.len} along ${axis ? 'y' : 'x'} (${JSON.stringify(s)})`);
    const mid = axis ? [X0 + r, Y0 + 6 + (it.len >> 1)] : [X0 + 6 + (it.len >> 1), Y0 + r];
    await look(mid[0], mid[1], 0);
    await cell(k++, `${it.cls} ${it.len} · ${axis ? 'y' : 'x'}${it.second ? ` · 2 tracks${it.second === 2 ? ', island' : ''}` : ''} · ${s.parts}`);
    await page.evaluate(([id, n]) => { game.world.stations.remove(id); for (let i = 0; i < n; i++) game.world.builder.undo(); }, [s.id, rows.length]);
  }
  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.setViewportSize({ width: CW * COLS, height: CH * Math.ceil(ITEMS.length * 2 / COLS) });
  await frames(page);
  await page.screenshot({ path: 'shots/stations.png' });
}
