// Trees and undergrowth (V12a, PLAN §81): a sheet of every kind in three ages at 4x (-sheet), then a wood, a pine wood in the hills, a village,
// a bank of the water and a farm at 1x, 2x and 4x side by side, by day and night (two a picture; -night), and one with the improved
// lighting (-light). Checks that a finer tree stands where the 1x one does, and measures sprites and frame time. VIEWS=wood,farm: only those.
export const query = '?seed=7&map=512&speed=0&hour=12';
export const device = { viewport: { width: 1260, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const VIEWS = (process.env.VIEWS || 'wood,hills,village,farm,bank').split(','), frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy && !i.waiting && !game.view.farms.waiting && !game.view.built.sprites.info().fineWanted; }, null, { timeout: 60000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  await page.evaluate(async () => {
    await game.atlasReady; const m = game.world.map, S = m.sites, at = (x, y) => (m.inside(x, y) ? m.flagsAt(x, y) : 0); game.view.clock = () => 10; game.view.waterClock = () => 0; game.view.farms.posing = true; game.view.anyGL = true;
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; };
    const best = score => { let b = [-1]; for (let y = 24; y < m.h - 24; y += 3) for (let x = 24; x < m.w - 24; x += 3) { const s = score(x, y); if (s > b[0]) b = [s, x + 0.5, y + 0.5]; } return b.slice(1); };
    const count = (x, y, r, f) => { let n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (f(at(x + i, y + j))) n++; return n; }, tree = kind => f => (f & 0x300) && (f >> 10 & 3) === kind;
    const v = [...S.villages].sort((a, b) => b.trees - a.trees || a.w * a.h - b.w * b.h).find(v => count(Math.round(v.cx), Math.round(v.cy), 10, tree(0)) > 25) || S.villages[0], farm = [...S.farms].sort((a, b) => count(b.x, b.y, 9, tree(0)) - count(a.x, a.y, 9, tree(0)))[0];
    window.SPOT = { wood: best((x, y) => { const n = count(x, y, 7, tree(0)); return n > 170 ? 0 : n; }), hills: best((x, y) => { const n = count(x, y, 7, tree(1)); return n > 170 ? 0 : n; }), village: [v.cx, v.cy], bank: best((x, y) => Math.min(60, count(x, y, 6, f => f & 1)) + Math.min(70, count(x, y, 6, tree(0)))), farm: [farm.x + farm.w / 2, farm.y + farm.h / 2] };
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1260; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#5a8f3f'; document.body.append(c);
  });
  const show = on => page.evaluate(on => { document.getElementById('sheet').style.display = on ? 'block' : 'none'; }, on);
  const cell = (i, j, h) => page.evaluate(([i, j, h]) => { const s = document.getElementById('game'); document.getElementById('sheet').getContext('2d').drawImage(s, (s.width - 420) / 2, (s.height - h) / 2, 420, h, i * 420, j * h, 418, h - 2); }, [i, j, h]);
  const three = async (name, j, h) => { for (const [i, z] of [1, 0, -1].entries()) { await page.evaluate(([n, z]) => look(...SPOT[n], z), [name, z]); await settle(page); await cell(i, j, h); } };
  for (const [k, name] of VIEWS.entries()) { await three(name, k & 1, 400); if (k & 1 || k === VIEWS.length - 1) { await show(1); await shot(k < 2 ? '' : `-${name}`); await show(0); } }
  await page.evaluate(() => { game.hour = 21; }); for (const [j, name] of ['wood', 'village'].entries()) await three(name, j, 400); await show(1); await shot('-night'); await show(0); await page.evaluate(() => { game.hour = 12; });

  // the frame: a wood at 2x and 4x, standing still and moving
  const cost = {}; for (const [k, z] of [['two', 0], ['four', -1]]) { await page.evaluate(z => look(...SPOT.wood, z), z); await settle(page);
    cost[k] = await page.evaluate(() => { const v = game.view, t = []; for (let i = 0; i < 24; i++) { v.cam.x += i & 1 ? 4 : -4; v.cam.moved = true; const a = performance.now(); v.draw(); t.push(performance.now() - a); } return +t.sort((a, b) => a - b)[12].toFixed(1); }); }
  Object.assign(cost, await page.evaluate(() => ({ ...game.view.built.sprites.info(), chunkMB: game.view.chunks.info().mb, bare: game.view.last.bare.size }))); console.log('trees:', JSON.stringify(cost));
  if (!await page.evaluate(() => !!game.view.green)) return;                  // the code of before
  expect(cost.bare > 0, 'the land is drawn without them, they on top'); expect(cost.fineMB <= 40, `the sprites stay within 40 MB (${cost.fineMB})`);
  await page.evaluate(() => { game.settings.sunlight = true; game.hour = 17; }); await page.waitForTimeout(400); await three('wood', 0, 400); await three('village', 1, 400); await show(1); await shot('-light'); await show(0); await page.evaluate(() => { game.settings.sunlight = false; });
  await page.evaluate(async () => {
    const { drawPlant } = await import('./render/foliage.js'), { grow } = await import('./models/scenery/plants.js'), g = document.getElementById('sheet').getContext('2d'); g.fillStyle = '#5a8f3f'; g.fillRect(0, 0, 1260, 800);
    const put = (kind, v, age, look, x, y) => { const p = drawPlant(grow(kind, v, age, look), 3, 0.3, 1), im = new ImageData(new Uint8ClampedArray(p.col.buffer), p.w, p.h), c = document.createElement('canvas'); c.width = p.w; c.height = p.h; c.getContext('2d').putImageData(im, 0, 0); g.drawImage(c, x + p.ox, y + p.oy); };
    const T = [['oak'], ['beech'], ['birch'], ['birch', { leaf: 'golden' }], ['poplar'], ['willow'], ['chestnut'], ['pine'], ['spruce'], ['larch'], ['apple'], ['apple', { bloom: true }], ['thorn'], ['dead']], L = ['bramble', 'gorse', 'fern', 'reed', 'hedge', 'sapling', 'stump', 'log'];
    T.forEach(([k, o], i) => [0, 1, 2].forEach(a => put(k, a * 7, a, o || {}, 62 + (i % 5) * 252 + [0, 66, 148][a], 150 + Math.floor(i / 5) * 200))); L.forEach((k, i) => put(k, 1, 1, {}, 80 + i * 155, 755));
  }); await show(1); await shot('-sheet');
}
