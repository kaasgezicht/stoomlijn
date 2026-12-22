// Draw scene (C4): lines drawn with the mouse become track. On open ground a gentle S becomes a
// green ghost (profile shown), then track; across a ridge "Follow land" climbs and "Level" cuts
// or tunnels; a line that crosses itself crosses its own track; while the mouse moves the ghost is
// already there; the ghost still shows at 1/2.
// Pictures: the S ghost with its profile, built, the ridge in both modes, the crossing (half drawn, and done), 1/2 zoom.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 1240 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const CW = 420, CH = 300;

export async function run(page, { expect }) {
  // two places: a dry flat patch, and a dry straight run across a ridge (land up then down)
  const spots = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000;
    const dry = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (m.flagsAt(x + i, y + j) & bad) return false; return true; };
    let flat = null, ridge = null;
    for (let y = 20; y < m.h - 30; y += 3) for (let x = 20; x < m.w - 30; x += 3) {
      if (!dry(x - 2, y - 2, 16, 16)) continue;
      let lo = 99, hi = 0;
      for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (!flat || hi - lo < flat.r) flat = { x, y, r: hi - lo };
      // ridge: along +x over 16 tiles the middle stands 3..6 levels above both ends
      const a = m.corner(x - 2, y + 6), b = m.corner(x + 14, y + 6);
      let top = 0; for (let i = 3; i < 10; i++) top = Math.max(top, m.corner(x + i, y + 6));
      const r = top - Math.max(a, b);
      if (r >= 3 && r <= 6 && Math.abs(a - b) <= 1 && (!ridge || r > ridge.r)) ridge = { x, y, r };
    }
    return { flat, ridge };
  });
  expect(spots.flat && spots.ridge, `a flat patch and a ridge (${JSON.stringify(spots)})`);
  const look = async (tx, ty, zoom = 1) => { await page.evaluate(([tx, ty, z]) => { const c = game.view.cam, m = game.world.map; c.lookAtTile(tx, ty, z); c.y -= m.corner(tx, ty) * 8; c.clamp(); c.moved = true; }, [tx, ty, zoom]); await settle(page); };
  // page position of a point (tile units) on the land
  const at = (x, y) => page.evaluate(([x, y]) => {
    const cam = game.view.cam, m = game.world.map, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, c = (p, q) => m.corner(p, q);
    const Z = ((c(i, j) * (1 - a) + c(i + 1, j) * a) * (1 - b) + (c(i, j + 1) * (1 - a) + c(i + 1, j + 1) * a) * b) * 8;
    const X = x * 16, Y = y * 16, px = cam.W / 2 + (X - Y - cam.x) * cam.vis, py = cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis;
    const r = document.getElementById('game').getBoundingClientRect();
    return [r.left + px * r.width / cam.W, r.top + py * r.height / cam.H];
  }, [x, y]);
  // a mouse stroke through the given points (tile units), with in-between moves
  const stroke = async (pts, half) => {
    const scr = []; for (const p of pts) scr.push(await at(...p));
    await page.mouse.move(...scr[0]); await page.mouse.down();
    for (let k = 1; k < scr.length; k++) for (let t = 1; t <= 6; t++) await page.mouse.move(scr[k - 1][0] + (scr[k][0] - scr[k - 1][0]) * t / 6, scr[k - 1][1] + (scr[k][1] - scr[k - 1][1]) * t / 6);
    if (half) { await page.waitForTimeout(500); await half(); }
    await page.mouse.up(); await frames(page);
  };
  const state = () => page.evaluate(() => {
    const s = game.build.state, p = s.plan;
    return { head: !!s.head, status: s.check?.status, reasons: s.check?.reasons, err: s.drawErr || p?.error, pieces: p?.pieces.length || 0,
      spans: p?.spans.length || 0, earth: s.check?.cost?.earth || 0, count: game.world.track.count, text: document.querySelector('#build .status').innerText };
  });
  const click = async sel => { await page.click(sel); await frames(page); };

  await page.evaluate(([CW, CH]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * 2; c.height = CH * 4;
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
  }, [CW, CH]);
  // a sheet cell: the middle of the world, and the profile panel in its corner when it shows
  const cell = (i, label) => page.evaluate(([i, CW, CH, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), col = i % 2, row = Math.floor(i / 2);
    g.drawImage(src, (src.width - CW) / 2, (src.height - CH) / 2, CW, CH, col * CW, row * CH, CW, CH);
    const pr = document.querySelector('#build .profile');
    if (!pr.hidden) { const cv = pr.querySelector('canvas'); g.fillStyle = '#1c2226e6'; g.fillRect(col * CW, row * CH + CH - 70, 220, 70); g.drawImage(cv, col * CW + 2, row * CH + CH - 68, 216, 66); }
    g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, 300, 18);
    g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, col * CW + 5, row * CH + 13);
    g.strokeStyle = '#000'; g.strokeRect(col * CW + 0.5, row * CH + 0.5, CW - 1, CH - 1);
  }, [i, CW, CH, label]);

  // 1. a gentle S on open ground: green ghost, profile, Build
  const F = spots.flat;
  await look(F.x + 6, F.y + 6);
  await click('[data-tool="draw"]');
  let s = await state();
  expect(!s.head && /Draw a line/.test(s.text), `Draw starts with its hint (${s.text})`);
  await stroke([[F.x + 1, F.y + 3], [F.x + 4, F.y + 4], [F.x + 7, F.y + 7], [F.x + 10, F.y + 8], [F.x + 12, F.y + 8.5]]);
  s = await state();
  expect(s.head && !s.err && s.pieces >= 10, `the S is planned (${s.pieces} pieces${s.err ? ', ' + s.err : ''})`);
  expect(s.status === 'green' || s.status === 'amber', `the S can be built (${s.status} ${JSON.stringify(s.reasons)})`);
  await click('[data-act="profile"]');
  expect(await page.evaluate(() => !document.querySelector('#build .profile').hidden), 'the profile shows');
  await settle(page); await cell(0, `drawn S · ${s.status}`);
  const before = s.count;
  await click('[data-act="build"]'); await settle(page);
  s = await state();
  expect(s.count >= before + 10 && !s.head, `the S is built (${before} -> ${s.count})`);
  await cell(1, 'built');

  // 2. across the ridge: Follow land climbs over it, Level cuts or tunnels through
  const R = spots.ridge, line = [[R.x - 1, R.y + 6.5], [R.x + 6, R.y + 6.5], [R.x + 13, R.y + 6.5]];
  await look(R.x + 6, R.y + 6);
  await stroke(line);
  const follow = await state();
  expect(follow.head && !follow.err && follow.status !== 'red', `Follow land crosses the ridge (${follow.status} ${follow.err || ''} ${JSON.stringify(follow.reasons)})`);
  await settle(page); await cell(2, `ridge · follow land · ${follow.status}`);
  await click('[data-mode="level"]'); await settle(page);
  const level = await state();
  expect(level.head && !level.err, `Level re-plans the same line (${level.err || level.status})`);
  expect(level.spans > follow.spans || level.earth > follow.earth, `Level digs or tunnels more (earth ${follow.earth} -> ${level.earth}, spans ${follow.spans} -> ${level.spans})`);
  await cell(3, `ridge · level · ${level.status}${level.spans ? ' · tunnel' : ''}`);
  await click('[data-mode="follow"]');

  // 3. a line that crosses itself: the ghost follows the mouse, and it crosses its own track
  await look(F.x + 6, F.y + 6);
  await stroke([[F.x + 1, F.y + 11], [F.x + 9, F.y + 11], [F.x + 9, F.y + 5], [F.x + 5, F.y + 5], [F.x + 5, F.y + 13]], async () => {
    s = await state(); expect(s.head && s.pieces > 15 && /£/.test(s.text), `the ghost and its price while drawing (${s.pieces} pieces: ${s.text})`); await settle(page); await cell(4, 'while drawing');
  });
  s = await state();
  expect(!s.err && s.status !== 'red', `it crosses itself (${s.err || s.status}: ${s.text})`);
  const ends = await (async () => { await click('[data-act="build"]'); await settle(page); return page.evaluate(() => { const k = {}; for (const n of game.world.graph.nodes.values()) k[n.kind] = (k[n.kind] || 0) + 1; return k; }); })();
  expect(!ends.switch, `built with no switch in it (${JSON.stringify(ends)})`); await cell(5, 'crosses its own track');
  await click('[data-act="undo"]');

  // 4. the ghost at 1/2 zoom: draw again, zoom out
  await stroke([[F.x + 1, F.y + 10], [F.x + 6, F.y + 12], [F.x + 12, F.y + 11]]);
  s = await state();
  expect(s.head && !s.err, `a second line (${s.err || s.status})`);
  await look(F.x + 6, F.y + 9, 2);
  const lv = await page.evaluate(() => ({ level: game.view.level, ghost: !!game.build.state.ghost?.view }));
  expect(lv.level > 0 && lv.ghost, `zoomed out, the ghost is still there (${JSON.stringify(lv)})`);
  await cell(6, `ghost at level ${lv.level}`);

  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/draw.png', clip: { x: 0, y: 0, width: CW * 2, height: CH * 4 } });
}
