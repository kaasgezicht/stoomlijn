// 20 strokes scene (D5b, PLAN §4.2): lines as a hand draws them, over rolling land, with the Draw
// tool; each is planned while it is drawn, then built, pictured and undone. Every other one by finger.
// The picture sheet shows each stroke (gold) with the track it became.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1300, height: 1000 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const CW = 260, CH = 200, COLS = 5;
const arc = (cx, cy, rx, ry, a0, a1, k = 1, n = 22) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a * k)]; });
// in tiles from the corner of an 18 by 18 place
const STROKES = {
  'straight': [[2, 9], [16, 9]], 'nearly straight': [[2, 8], [6, 8.6], [11, 8.2], [16, 9.1]], 'diagonal': [[3, 3], [15, 15]], 'shallow slant': [[2, 6], [16, 11]],
  'gentle bend': [[2, 5], [8, 5.5], [13, 8], [15, 15]], 'corner': [[3, 4], [13, 4], [13, 15]], 'sharp back': [[2, 5], [14, 7], [4, 12]], 'S': [[2, 4], [7, 5], [10, 9], [13, 13], [16, 14]],
  'wave': Array.from({ length: 20 }, (_, i) => [2 + i * 0.75, 9 + 3 * Math.sin(i / 2.4)]), 'zigzag': [[2, 5], [7, 12], [11, 5], [16, 12]], 'half circle': arc(9, 11, 6, 6, 1, 2), 'U': [[4, 3], [4, 12], [7, 15], [11, 15], [14, 12], [14, 3]],
  'circle': arc(9, 9, 6, 6, 0, 1.85), 'loop': [[2, 12], [12, 12], [15, 8], [11, 4], [7, 7], [7, 16]], 'square loop': [[3, 11], [13, 11], [13, 4], [7, 4], [7, 16]], 'figure eight': arc(9, 9, 7, 5, 0.05, 1.95, 2, 40),
  'spiral': Array.from({ length: 50 }, (_, i) => [9 + (2.5 + i * 0.11) * Math.cos(i / 4.5), 9 + (2.5 + i * 0.11) * Math.sin(i / 4.5)]), 'hook': [[2, 14], [13, 14], [15, 11], [12, 9]], 'shaky': Array.from({ length: 24 }, (_, i) => [2 + i * 0.6, 8 + (i % 2 ? 0.45 : -0.4) + i * 0.1]), 'very short': [[8, 8], [10.4, 9]],
};

export async function run(page, { expect }) {
  const spot = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000, N = 20; let best = null;
    for (let y = 30; y < m.h - 50; y += 3) for (let x = 30; x < m.w - 50; x += 3) {
      let lo = 99, hi = 0, ok = true, woods = 0;
      for (let j = 0; j < N && ok; j++) for (let i = 0; i < N; i++) { if (m.flagsAt(x + i, y + j) & bad) { ok = false; break; } if (m.flagsAt(x + i, y + j) & 0x300) woods++; const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      const r = Math.abs(hi - lo - 4) + woods / 8; if (ok && (!best || r < best.r)) best = { x: x + 1, y: y + 1, r, rise: hi - lo };
    }
    return best;
  });
  expect(spot, `a dry rolling place (${JSON.stringify(spot)})`);
  await page.evaluate(([CW, CH, COLS]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * COLS; c.height = CH * 4; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000'; document.body.append(c);
  }, [CW, CH, COLS]);
  await page.evaluate(({ x, y }) => { const c = game.view.cam, m = game.world.map; c.lookAtTile(x + 9, y + 9, 1); c.y -= m.corner(x + 9, y + 9) * 8; c.clamp(); c.moved = true; }, spot); await settle(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await page.click('[data-tool="draw"]');
  let k = 0, live = 0;
  for (const [name, pts] of Object.entries(STROKES)) {
    const scr = await page.evaluate(async ([pts, { x, y }]) => {
      const { toScreen, landAt } = await import('./render/ghost.js'), c = game.view.cam, m = game.world.map;
      return (window.stroke = pts.map(([a, b]) => { const X = (x + a) * 16, Y = (y + b) * 16; return toScreen(c, X, Y, landAt(m, X, Y)); })).map(q => q.map(v => v * innerWidth / c.W));
    }, [pts, spot]);
    const finger = k % 2 === 1, n = pts.length > 12 ? 1 : 5;
    if (finger) await touch('touchStart', scr[0]); else { await page.mouse.move(...scr[0]); await page.mouse.down(); }
    for (let i = 1; i < scr.length; i++) for (let t = 1; t <= n; t++) { const q = [0, 1].map(d => scr[i - 1][d] + (scr[i][d] - scr[i - 1][d]) * t / n); if (finger) await touch('touchMove', q); else await page.mouse.move(...q); }
    await page.waitForTimeout(280);
    if (await page.evaluate(() => game.build.state.plan?.pieces.length > 0)) live++;
    if (finger) await touch('touchEnd'); else await page.mouse.up();
    await frames(page);
    const s = await page.evaluate(() => { const s = game.build.state; return { err: s.drawErr, status: s.check?.status, why: s.check?.reasons.map(r => r.code), n: s.plan?.pieces.length || 0 }; });
    expect(!s.err && s.status && s.status !== 'red', `${name}: can be built (${JSON.stringify(s)})`);
    if (s.status && s.status !== 'red') await page.click('[data-act="build"]');
    await settle(page);
    await page.evaluate(([i, CW, CH, COLS, label]) => {
      const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), x = i % COLS * CW, y = Math.floor(i / COLS) * CH, f = 0.5, sw = CW / f, sh = CH / f, ox = (src.width - sw) / 2, oy = (src.height - sh) / 2;
      g.save(); g.beginPath(); g.rect(x, y, CW, CH); g.clip(); g.drawImage(src, ox, oy, sw, sh, x, y, CW, CH);
      g.strokeStyle = '#ffd770'; g.lineWidth = 1.5; g.beginPath(); window.stroke.forEach(([a, b], j) => g[j ? 'lineTo' : 'moveTo'](x + (a - ox) * f, y + (b - oy) * f)); g.stroke(); g.restore();
      g.fillStyle = '#000a'; g.fillRect(x, y, CW, 18); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, x + 5, y + 13); g.strokeStyle = '#000'; g.strokeRect(x + 0.5, y + 0.5, CW - 1, CH - 1);
    }, [k, CW, CH, COLS, `${name} · ${finger ? 'finger' : 'mouse'} · ${s.err || s.status}`]);
    if (s.status && s.status !== 'red') await page.click('[data-act="undo"]');
    k++;
  }
  expect(k === 20 && live === 20, `20 strokes, each with a ghost while it was drawn (${live} of ${k})`);
  expect(await page.evaluate(() => game.world.track.count) === 0, 'all undone');
  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/strokes.png', clip: { x: 0, y: 0, width: CW * COLS, height: CH * 4 } });
}
