// Track scene (C1): a picture sheet of every piece in both axes (straight, diagonal, wide and tight
// curves, easy and steep grades, switches, crossings, buffer stops) laid with the console API on a
// flattened patch of a real world, each exhibit at 1x, then the whole patch at 1/2 and 1/4.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const CW = 320, CH = 240, COLS = 4, CELL = 10;      // sheet cells (px); exhibits are CELL tiles apart

// [label, [[dx, dy, heading, tokens], ...]] (heading 0 = +x, 2 = +y, 1 / 7 diagonals) relative to the exhibit's corner
const EXHIBITS = [
  ['straight x · y', [[1, 3, 0, '7S'], [7, 1, 2, '7S']]],
  ['diagonals · point crossing', [[1, 2, 1, '8S'], [1, 8, 7, '8S']]],
  ['wide curves', [[0, 1, 0, '2S R 2S R 3S'], [8, 1, 2, '2S R 2S R 2S']]],
  ['tight curves', [[0, 1, 0, '2S R R 5S'], [8, 1, 2, '2S R R 3S']]],
  ['grades along x', [[0, 2, 0, '2S 4S+ 2S'], [0, 6, 0, '2S 2S++ 2S']]],
  ['grades along y', [[2, 0, 2, '2S 4S+ 2S'], [6, 0, 2, '2S 2S++ 2S']]],
  ['switches along x', [[0, 2, 0, '8S'], [2, 2, 0, 'R 3S'], [0, 7, 0, '8S'], [2, 7, 0, 'L 3S']]],
  ['switches along y', [[2, 0, 2, '8S'], [2, 2, 2, 'R 3S'], [7, 0, 2, '8S'], [7, 2, 2, 'L 3S']]],
  ['flat crossing', [[0, 4, 0, '9S'], [4, 0, 2, '9S']]],
  ['Y switch · three-way', [[0, 2, 0, '2S'], [2, 2, 0, 'R 2S'], [2, 2, 0, 'L 2S'], [0, 7, 0, '6S'], [2, 7, 0, 'R 2S'], [2, 7, 0, 'L 2S']]],
];

export async function run(page, { expect }) {
  const W = COLS * CELL + 4, Hh = Math.ceil(EXHIBITS.length / COLS) * CELL + 4;
  // find a dry, unbuilt patch with the least relief, flatten it, and lay the exhibits
  const res = await page.evaluate(([EXHIBITS, W, Hh, COLS, CELL]) => {
    const m = game.world.map, bad = 1 | 0x8000;            // FLAG.water | FLAG.built
    let best = null;
    for (let y = 8; y + Hh < m.h - 8; y += 4) for (let x = 8; x + W < m.w - 8; x += 4) {
      let ok = true, lo = 99, hi = 0;
      for (let j = 0; j < Hh && ok; j += 2) for (let i = 0; i < W; i += 2) {
        if (m.flagsAt(x + i, y + j) & bad) { ok = false; break; }
        const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c);
      }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, lvl: lo };
    }
    if (!best) return { err: 'no dry patch' };
    const lvl = Math.max(1, best.lvl);
    for (let j = 0; j <= Hh; j++) for (let i = 0; i <= W; i++) m.setCorner(best.x + i, best.y + j, lvl);
    for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) m.setGround(best.x + i, best.y + j, 0);
    const errs = [];
    EXHIBITS.forEach(([label, paths], k) => {
      const ox = best.x + 2 + (k % COLS) * CELL, oy = best.y + 2 + Math.floor(k / COLS) * CELL;
      for (const [dx, dy, h, tok] of paths) {
        try { game.track.lay(ox + dx, oy + dy, h, tok, lvl * 4); } catch (e) { errs.push(`${label}: ${e.message}`); }
      }
    });
    const g = game.track.graph, kinds = {};
    for (const n of g.nodes.values()) kinds[n.kind] = (kinds[n.kind] || 0) + 1;
    return { x: best.x, y: best.y, lvl, errs, kinds, edges: g.edges.size, pieces: game.track.track.count };
  }, [EXHIBITS, W, Hh, COLS, CELL]);
  expect(!res.err, res.err);
  expect(res.errs.length === 0, `all exhibits laid (${res.errs.join('; ')})`);
  expect(res.kinds.switch === 5 && res.kinds.junction === 1, `switches and the three-way junction in the graph (${JSON.stringify(res.kinds)})`);
  expect(res.edges > 30 && res.pieces > 150, `graph built (${res.edges} edges, ${res.pieces} pieces)`);

  const look = (x, y, zoom) => page.evaluate(([x, y, zoom, lvl]) => {
    const c = game.view.cam; c.lookAtTile(x, y, zoom); c.y -= lvl * 8; c.clamp(); c.moved = true;
  }, [x, y, zoom, res.lvl]);
  const n = EXHIBITS.length + 2, rows = Math.ceil(n / COLS);
  await page.evaluate(([CW, CH, COLS, rows]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * COLS; c.height = CH * rows;
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
  }, [CW, CH, COLS, rows]);
  const cell = (i, label) => page.evaluate(([i, CW, CH, COLS, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), col = i % COLS, row = Math.floor(i / COLS);
    g.drawImage(src, (src.width - CW) / 2, (src.height - CH) / 2, CW, CH, col * CW, row * CH, CW, CH);
    g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, 190, 18);
    g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, col * CW + 5, row * CH + 13);
    g.strokeStyle = '#000'; g.strokeRect(col * CW + 0.5, row * CH + 0.5, CW - 1, CH - 1);
  }, [i, CW, CH, COLS, label]);

  // the track is drawn: the first exhibit differs from the bare land a lot
  for (let k = 0; k < EXHIBITS.length; k++) {
    await look(res.x + 2 + (k % COLS) * CELL + 4.5, res.y + 2 + Math.floor(k / COLS) * CELL + 4.5, 1); await settle(page);
    await cell(k, EXHIBITS[k][0]);
  }
  const grey = await page.evaluate(() => {
    const c = document.getElementById('sheet'), d = c.getContext('2d').getImageData(0, 0, 320, 240).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - d[i + 1]) < 12 && Math.abs(d[i + 1] - d[i + 2]) < 14 && d[i] > 60) n++;
    return n;
  });
  expect(grey > 1500, `ballast and rails show in the first cell (${grey} grey px)`);
  await look(res.x + W / 2, res.y + Hh / 2, 2); await settle(page); await cell(EXHIBITS.length, 'all · ½');
  await look(res.x + W / 2, res.y + Hh / 2, 3); await settle(page); await cell(EXHIBITS.length + 1, 'all · ¼');

  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/track.png', clip: { x: 0, y: 0, width: CW * COLS, height: CH * rows } });
}
