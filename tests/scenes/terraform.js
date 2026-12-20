// Land tool scene (C6): on open land, a hill raised with the 5 brush (three times), a rectangle
// levelled, the hill smoothed; beside a lake, a bay dug out and part of the lake filled; and land
// next to track raised until it turns red. Each step is done with the mouse on the build bar and the map.
export const query = '?seed=c6&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const CW = 420, CH = 280;

export async function run(page, { expect }) {
  // open, dry, flat land (14 by 14), and lake water with dry land beside it
  const spots = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000, out = {};
    const free = (x0, y0, n) => { for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) if (m.flagsAt(x, y) & bad) return false; return true; };
    for (let y = 40; y < m.h - 40; y += 3) for (let x = 40; x < m.w - 40; x += 3) {
      if (!out.open && free(x, y, 14)) { let lo = 99, hi = 0; for (let j = 0; j <= 14; j++) for (let i = 0; i <= 14; i++) { const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); } if (hi === lo) out.open = [x, y]; }
      if (!out.shore && m.flagsAt(x, y) & 4 && free(x + 2, y - 2, 5)) out.shore = [x, y];
    }
    return out;
  });
  expect(spots.open && spots.shore, `open land and a lake shore (${JSON.stringify(spots)})`);

  await page.evaluate(([CW, CH]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * 2; c.height = CH * 3;
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
  }, [CW, CH]);
  const cell = (i, label) => page.evaluate(([i, CW, CH, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), col = i % 2, row = Math.floor(i / 2);
    const f = Math.max(CW / src.width, CH / src.height), sw = CW / f, sh = CH / f;
    g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, col * CW, row * CH, CW, CH);
    g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, CW, 18);
    g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, col * CW + 5, row * CH + 13);
    g.strokeStyle = '#000'; g.strokeRect(col * CW + 0.5, row * CH + 0.5, CW - 1, CH - 1);
  }, [i, CW, CH, label]);
  const look = async ([x, y]) => { await page.evaluate(([x, y]) => { const c = game.view.cam, m = game.world.map; c.lookAtTile(x, y, 0); c.y -= m.corner(x, y) * 8; c.clamp(); c.moved = true; }, [x, y]); await settle(page); };
  const at = (x, y) => page.evaluate(([x, y]) => {
    const cam = game.view.cam, m = game.world.map, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = m.corner(x, y) * 8;
    const px = cam.W / 2 + (X - Y - cam.x) * cam.vis, py = cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis;
    const r = document.getElementById('game').getBoundingClientRect();
    return [r.left + px * r.width / cam.W, r.top + py * r.height / cam.H];
  }, [x, y]);
  const click = async sel => { await page.click(sel); await frames(page); };
  const drag = async (a, b) => { const p = await at(...a), q = await at(...b); await page.mouse.move(...p); await page.mouse.down(); for (let k = 1; k <= 6; k++) await page.mouse.move(p[0] + (q[0] - p[0]) * k / 6, p[1] + (q[1] - p[1]) * k / 6); await page.mouse.up(); await frames(page); };
  const state = () => page.evaluate(() => { const t = game.build.state; return { text: document.querySelector('#build .status').innerText, go: !document.querySelector('[data-act="build"]').disabled }; });
  const corner = (x, y) => page.evaluate(([x, y]) => game.world.map.corner(x, y), [x, y]);
  const build = async (what = '') => { const s = await state(); if (!s.go) throw new Error(`can't build ${what}: ${s.text} ${await page.evaluate(() => { const r = game.build.state; return JSON.stringify(game.build.terraResult?.() ?? null); })}`); await click('[data-act="build"]'); await settle(page); };

  const [ox, oy] = spots.open, mid = [ox + 7, oy + 7], h0 = await corner(...mid);
  await click('[data-tool="terraform"]');
  let s = await state();
  expect(/Tap or drag over the land/.test(s.text), `the Land tool starts with its hint (${s.text})`);
  await look(mid);
  // 1. raise with the 5 brush, three times (Build repeats it)
  await click('[data-terra="raise"]'); await click('[data-size="5"]');
  await page.mouse.click(...await at(...mid)); await frames(page);
  s = await state();
  expect(s.go && /Raises the land/.test(s.text), `a raise can be built (${s.text})`);
  await cell(0, `raise, 5 brush · ${s.text.split('.')[0]}`);
  await build(); await build(); await build();
  expect(await corner(...mid) === h0 + 3, `three raises: ${h0} -> ${await corner(...mid)}`);
  await cell(1, 'raised three times');
  // 2. smooth the hill
  await click('[data-terra="smooth"]'); await click('[data-size="area"]');
  const sum = () => page.evaluate(([x, y]) => { const m = game.world.map; let s = 0; for (let j = y; j <= y + 14; j++) for (let i = x; i <= x + 14; i++) s += m.corner(i, j); return s; }, [ox, oy]);
  const s0 = await sum();
  await drag([ox + 2, oy + 2], [ox + 12, oy + 12]); await build('smooth');
  expect(await sum() < s0, `smoothing rounds the hill off (${s0} -> ${await sum()})`);
  await cell(2, 'smoothed (area)');
  // 3. level a rectangle to the height where the drag starts
  await click('[data-terra="level"]');
  await drag([ox + 1, oy + 1], [ox + 12, oy + 6]); s = await state();
  await cell(3, `level area · ${s.text.split('.')[0]}`);
  await build();
  const lv = await page.evaluate(([x, y]) => { const m = game.world.map; const c = []; for (let j = y; j <= y + 6; j++) for (let i = x; i <= x + 12; i++) c.push(m.corner(i, j)); return [Math.min(...c), Math.max(...c)]; }, [ox + 1, oy + 1]);
  expect(lv[0] === lv[1], `the rectangle is level (${lv})`);
  // 4. beside the lake: dig a bay, then fill part of the lake
  const [lx, ly] = spots.shore;
  await look([lx + 2, ly]);
  await click('[data-terra="lower"]'); await click('[data-size="3"]');
  const water = () => page.evaluate(() => { let n = 0; const f = game.world.map.flags; for (let i = 0; i < f.length; i++) n += f[i] & 1; return n; });
  const w0 = await water();
  let dug = false;
  for (let k = 0; k < 4 && !dug; k++) { await page.mouse.click(...await at(lx + 2, ly)); await frames(page); if ((await state()).go) await build(); dug = (await water()) > w0; }
  expect(dug, `lowering beside the lake digs water (${w0} -> ${await water()})`);
  await click('[data-terra="raise"]');
  await page.mouse.click(...await at(lx - 2, ly)); await frames(page); s = await state();
  await cell(4, `bay dug · fill: ${s.text.split('.')[0]}`);
  await build();
  expect(await water() < w0 + 9, 'raising in the lake fills it');
  // 5. next to track: raising the land beside it once is fine, twice would undermine it (red)
  await look(mid);
  await page.evaluate(([x, y]) => game.track.lay(x, y, 0, '8S'), [ox + 2, oy + 9]);
  await click('[data-size="1"]');
  await page.mouse.click(...await at(ox + 5, oy + 10)); await frames(page);
  expect((await state()).go, 'raising beside track once can be built');
  await build('beside track');
  await page.mouse.click(...await at(ox + 5, oy + 10)); await frames(page); s = await state();
  expect(!s.go && /undermine/.test(s.text), `raising it again is red (${s.text})`);
  await cell(5, `next to track · ${s.text}`);

  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/terraform.png', clip: { x: 0, y: 0, width: CW * 2, height: CH * 3 } });
}
