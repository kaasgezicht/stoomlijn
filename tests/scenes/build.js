// Build scene (C2): a loop with a branch, built by mouse with the Pieces tool. Start on open
// ground, click palette buttons for a ring of track, Build; click a straight of the ring to start
// a branch off it, curve outwards, Build; demolish a tile and undo it; a demolish drag is one
// undo. Then a ghost laid by keys behind a hill (hidden parts outlined). Pictures: the green
// ghost, the loop, the branch ghost, the result, the ghost behind a hill and the hover refund.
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
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * 2; c.height = CH * 3;
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
  }, [CW, CH]);
  const cell = (i, label) => page.evaluate(([i, CW, CH, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), col = i % 2, row = Math.floor(i / 2);
    g.drawImage(src, (src.width - CW) / 2, (src.height - CH) / 2, CW, CH, col * CW, row * CH, CW, CH);
    g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, 260, 18);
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
  // Build again repeats the branch's pieces from its new end; undo takes the repeat away
  const rep = await page.evaluate(() => ({ again: game.build.state.repeat, n: game.build.state.steps.length, off: document.querySelector('#build [data-act="build"]').disabled }));
  expect(rep.again && rep.n === 4 && !rep.off, `after Build, Build repeats the last pieces (${JSON.stringify(rep)})`);
  const c0 = s.count;
  await click('[data-act="build"]'); await settle(page);
  s = await state();
  expect(s.count > c0 && s.kinds.end === 1, `pressing Build again lays them again (${c0} -> ${s.count})`);
  await click('[data-act="undo"]'); await settle(page);
  s = await state();
  expect(s.count === c0, `undo takes the repeat away (${s.count})`);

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
  // a drag over three tiles of the loop is one undo entry; hovering shows what comes back
  const undoDepth = () => page.evaluate(() => game.world.builder.undoList.length);
  const d0 = await undoDepth();
  await page.mouse.move(...await at(spot.x + 3, spot.y + 2));
  await frames(page);
  const hoverText = await page.evaluate(() => document.querySelector('#build .status').textContent);
  expect(/Lifts 1 piece, .*50 back/.test(hoverText), `hover shows the refund (${hoverText})`);
  await settle(page); await cell(5, `demolish hover · ${hoverText}`);
  await page.mouse.down();
  for (const x of [spot.x + 4, spot.x + 5]) await page.mouse.move(...await at(x, spot.y + 2), { steps: 4 });
  await page.mouse.up(); await frames(page);
  s = await state();
  expect(s.count <= before - 3 && await undoDepth() === d0 + 1, `a drag lifts three tiles (their pieces) in one undo entry (${before} -> ${s.count}, undo ${d0} -> ${await undoDepth()})`);
  await click('[data-act="undo"]');
  s = await state();
  expect(s.count === before, `one undo puts the drag back (${s.count})`);
  await click('[data-tool="demolish"]');                     // tool off: the plain view
  await settle(page); await cell(3, 'loop with a branch');

  // 4. a ghost laid by keys behind a hill: a low tile with high land just in front (towards the viewer)
  const low = await page.evaluate(() => {
    const m = game.world.map, wet = 1 | 0x8000;
    let best = null;
    for (let y = 30; y < m.h - 40; y += 2) for (let x = 30; x < m.w - 40; x += 2) {
      if ([0, 1, 2, 3, 4].some(i => m.flagsAt(x + i, y) & wet)) continue;
      const lo = Math.max(...m.tileCorners(x + 2, y)), hill = Math.max(m.corner(x + 3, y + 4), m.corner(x + 4, y + 4), m.corner(x + 5, y + 5));
      if (hill - lo >= 5 && (!best || hill - lo > best.r)) best = { x, y, r: hill - lo };
    }
    if (!best) return null;
    const c = game.view.cam; c.lookAtTile(best.x + 3, best.y + 3, 1); c.y -= m.corner(best.x + 3, best.y + 3) * 8; c.clamp(); c.moved = true;
    return best;
  });
  expect(low, 'a hollow behind a hill');
  if (low) {
    await settle(page);
    await page.keyboard.press('t');
    await page.mouse.click(...await at(low.x, low.y)); await frames(page);
    for (const k of ['w', 'w', 'w', 'w', 'w']) await page.keyboard.press(k);
    await page.keyboard.press('Shift+D');
    s = await state();
    expect(s.pieces >= 6, `keys W and Shift+D lay pieces (${s.pieces})`);
    await settle(page); await cell(4, `ghost behind a hill · ${s.status}`);
    // the ghost drawn as track has hidden parts: some of its pixels lose the depth test
    const hidden = await page.evaluate(() => {
      const g = game.view.ghost, f = [...game.view.frames.values()][0].frame, r = game.view.cam.frameRect();
      let lost = 0, shown = 0;
      for (let y = 0; y < g.spr.h; y++) for (let x = 0; x < g.spr.w; x++) {
        const d = g.spr.dep[y * g.spr.w + x]; if (d === -Infinity) continue;
        const X = x + g.spr.ox - r.ox, Y = y + g.spr.oy - r.oy; if (X < 0 || Y < 0 || X >= f.W || Y >= f.H) continue;
        if (f.FD[Y * f.W + X] > d + 0.01) lost++; else shown++;
      }
      return { lost, shown };
    });
    expect(hidden.lost > 50 && hidden.shown > 50, `the hill hides part of the ghost (${JSON.stringify(hidden)})`);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  }

  // the prices (data/prices.json) load in a worker too, stamped, through workers/load.js
  const inWorker = await page.evaluate(async () => {
    const { stampedInit } = await import('./workers/load.js');
    const init = stampedInit('./sim/build/costs.js');
    const src = `import { load } from ${JSON.stringify(init.loader)};
      onmessage = async e => { try { const m = await load(e.data.entry, e.data.map, e.data.base); postMessage(m.COSTS.track); } catch (err) { postMessage(String(err)); } };`;
    const wk = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), { type: 'module' });
    const r = await new Promise(res => { wk.onmessage = e => res(e.data); wk.onerror = e => res('error ' + e.message); wk.postMessage(init); });
    wk.terminate();
    return { r, stamped: !!init.map['./data/prices.json'] };
  });
  expect(inWorker.r === 100 && inWorker.stamped, `a worker loads the stamped prices (${JSON.stringify(inWorker)})`);

  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/build.png', clip: { x: 0, y: 0, width: CW * 2, height: CH * 3 } });
}
