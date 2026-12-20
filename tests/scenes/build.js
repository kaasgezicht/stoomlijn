// Build scene (C2): a loop with a branch, built by mouse with the Pieces tool. Start on open
// ground, click palette buttons for a ring of track, Build; click a straight of the ring to start
// a branch off it, curve outwards, Build; demolish a tile and undo it. Pictures: the green ghost,
// the loop, the branch ghost and the result.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const CW = 420, CH = 300;
// a ring: each side two straights, each corner a tight curve right (it closes by symmetry)
const RING = [].concat(...Array(4).fill(['straight', 'straight', 'tightRight']));

export async function run(page, { expect }) {
  // a dry patch of low relief, away from buildings
  const spot = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000;           // water, built, site
    let best = null;
    for (let y = 20; y < m.h - 30; y += 3) for (let x = 20; x < m.w - 30; x += 3) {
      let ok = true, lo = 99, hi = 0;
      for (let j = -2; j < 14 && ok; j++) for (let i = -2; i < 14; i++) {
        if (m.flagsAt(x + i, y + j) & bad) { ok = false; break; }
        const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c);
      }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo };
    }
    const c = game.view.cam; c.lookAtTile(best.x + 6, best.y + 6, 1); c.y -= m.corner(best.x + 6, best.y + 6) * 8; c.clamp(); c.moved = true;
    return best;
  });
  expect(spot, 'a dry patch for the loop');
  await settle(page);
  // screen position (page px) of tile (x, y)'s point at fractions (fx, fy) on the land
  const at = (x, y, fx = 0.5, fy = 0.5) => page.evaluate(([x, y, fx, fy]) => {
    const cam = game.view.cam, m = game.world.map, X = (x + fx) * 16, Y = (y + fy) * 16;
    const c = (i, j) => m.corner(i, j), a = fx, b = fy;
    const Z = ((c(x, y) * (1 - a) + c(x + 1, y) * a) * (1 - b) + (c(x, y + 1) * (1 - a) + c(x + 1, y + 1) * a) * b) * 8;
    const px = cam.W / 2 + (X - Y - cam.x) * cam.vis, py = cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis;
    const r = document.getElementById('game').getBoundingClientRect();
    return [r.left + px * r.width / cam.W, r.top + py * r.height / cam.H];
  }, [x, y, fx, fy]);
  const click = async sel => { await page.click(sel); await frames(page); };
  const state = () => page.evaluate(() => {
    const s = game.build.state, g = game.world.graph, kinds = {};
    for (const n of g.nodes.values()) kinds[n.kind] = (kinds[n.kind] || 0) + 1;
    return { head: s.head, status: s.check?.status, reasons: s.check?.reasons, err: s.plan?.error, pieces: s.plan?.pieces.length, edges: g.edges.size, kinds, count: game.world.track.count };
  });

  await page.evaluate(([CW, CH]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * 2; c.height = CH * 2;
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
  }, [CW, CH]);
  const cell = (i, label) => page.evaluate(([i, CW, CH, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), col = i % 2, row = Math.floor(i / 2);
    g.drawImage(src, (src.width - CW) / 2, (src.height - CH) / 2, CW, CH, col * CW, row * CH, CW, CH);
    g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, 200, 18);
    g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, col * CW + 5, row * CH + 13);
    g.strokeStyle = '#000'; g.strokeRect(col * CW + 0.5, row * CH + 0.5, CW - 1, CH - 1);
  }, [i, CW, CH, label]);

  // 1. the loop: Pieces, a click on open ground, the palette, Build
  await click('[data-tool="pieces"]');
  const p0 = await at(spot.x + 3, spot.y + 2);
  await page.mouse.click(...p0); await frames(page);
  let s = await state();
  expect(s.head && s.head.ground, `a click on open ground puts the build head there (${JSON.stringify(s.head)})`);
  for (const k of RING) await click(`[data-piece="${k}"]`);
  s = await state();
  expect(!s.err && s.pieces === 16, `the ring is planned (${s.pieces} pieces${s.err ? ', ' + s.err : ''})`);
  expect(s.status === 'green' || s.status === 'amber', `the ring can be built (${s.status} ${JSON.stringify(s.reasons)})`);
  await page.evaluate(() => { const c = game.view.cam; c.moved = true; });
  await settle(page); await cell(0, `ghost · ${s.status}`);
  await click('[data-act="build"]'); await settle(page);
  s = await state();
  expect(s.count === 16 && s.kinds.loop === 1 && s.edges === 1, `the loop is built (${s.count} pieces, ${JSON.stringify(s.kinds)})`);
  await cell(1, 'loop built');

  // 2. the branch: click the middle of a straight on the ring, curve outwards, Build
  await click('[data-act="cancel"]');
  const side = await page.evaluate(([x, y]) => {
    // the ring's first straight runs along x from the start tile; branch from its second tile
    const t = game.world.track; return { bits: t.bitsAt(x + 1, y) };
  }, [spot.x + 3, spot.y + 2]);
  expect(side.bits === 1, `the ring's first side is straight along x (bits ${side.bits})`);
  const p1 = await at(spot.x + 4, spot.y + 2, 0.85, 0.5);   // near its +x end: the head leaves towards +x
  await page.mouse.click(...p1); await frames(page);
  s = await state();
  expect(s.head && !s.head.ground && s.head.h === 0, `a click on the line starts a branch head on it (${JSON.stringify(s.head)})`);
  // the ring turns right (towards +y), so outwards is left
  for (const k of ['left', 'straight', 'right', 'straight']) await click(`[data-piece="${k}"]`);
  s = await state();
  expect(s.status === 'green' || s.status === 'amber', `the branch can be built (${s.status} ${JSON.stringify(s.reasons)} ${s.err || ''})`);
  await settle(page); await cell(2, `branch ghost · ${s.status}`);
  await click('[data-act="build"]'); await settle(page);
  s = await state();
  expect(s.kinds.switch === 1 && s.kinds.end === 1 && !s.kinds.loop, `a switch and an open end (${JSON.stringify(s.kinds)})`);
  expect(s.edges === 2, `the loop and the branch are two edges (${s.edges})`);

  // 3. demolish the branch's last tile by mouse, then undo it
  await click('[data-tool="demolish"]');
  const end = await page.evaluate(() => { const n = [...game.world.graph.nodes.values()].find(n => n.kind === 'end'); return [n.ends[0].x, n.ends[0].y]; });
  const before = s.count;
  await page.mouse.click(...await at(end[0], end[1])); await frames(page);
  s = await state();
  expect(s.count === before - 1, `demolish lifts the tile's piece (${before} -> ${s.count})`);
  await click('[data-act="undo"]');
  s = await state();
  expect(s.count === before, `undo puts it back (${s.count})`);
  await click('[data-tool="demolish"]');                     // tool off: the plain view
  await settle(page); await cell(3, 'loop with a branch');

  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/build.png', clip: { x: 0, y: 0, width: CW * 2, height: CH * 2 } });
}
