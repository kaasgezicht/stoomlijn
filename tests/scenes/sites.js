// Sites scene (B3): a check picture of a village, a farm and each industry site at 1x, a village
// at 1/2 and 1/4, and the map view; animals move with the clock (sheep in a pasture).
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const CW = 400, CH = 260;

export async function run(page, { expect }) {
  const spots = await page.evaluate(() => {
    const s = game.world.map.sites, mid = r => [r.x + r.w / 2, r.y + r.h / 2];
    const out = { village: mid(s.villages[0]), farm: mid(s.farms.find(f => s.pastures.some(p => p[0] >= f.x && p[0] < f.x + f.w && p[1] >= f.y && p[1] < f.y + f.h)) || s.farms[0]) };
    for (const t of ['sawmill', 'workshop', 'coalmine', 'ironmine', 'factory']) { const i = s.industries.find(x => x.type === t); out[t] = i ? mid(i) : null; }
    return out;
  });
  for (const [k, v] of Object.entries(spots)) expect(v, `the map has a ${k}`);
  const look = ([x, y], zoom) => page.evaluate(([x, y, zoom]) => {
    const c = game.view.cam, m = game.world.map; c.lookAtTile(x, y, zoom); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true;
  }, [x, y, zoom]);
  await page.evaluate(([CW, CH]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * 3; c.height = CH * 3;
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
    game.view.clock = () => 10;                              // animals hold still for the pictures
    game.view.waterClock = () => 0;                          // and the water, so frames compare
  }, [CW, CH]);
  const cell = (i, label) => page.evaluate(([i, CW, CH, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), col = i % 3, row = Math.floor(i / 3);
    g.drawImage(src, (src.width - CW) / 2, (src.height - CH) / 2, CW, CH, col * CW, row * CH, CW, CH);
    g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, 130, 18);
    g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, col * CW + 5, row * CH + 13);
    g.strokeStyle = '#000'; g.strokeRect(col * CW + 0.5, row * CH + 0.5, CW - 1, CH - 1);
  }, [i, CW, CH, label]);
  const order = [['village', 1], ['farm', 1], ['sawmill', 1], ['workshop', 1], ['coalmine', 1], ['ironmine', 1], ['factory', 1], ['village', 2], ['village', 3]];
  for (let i = 0; i < order.length; i++) {
    const [k, z] = order[i];
    await look(spots[k], z); await settle(page);
    await cell(i, `${k} · ${['', '1×', '½', '¼'][z]}`);
  }

  // buildings stand in the world: the 1x village cell has roof and wall colours, not only grass and lanes
  // animals: at the farm, moving the clock moves the sheep (and only animals are drawn per frame)
  await look(spots.farm, 1); await settle(page);
  const moved = await page.evaluate(async () => {
    const c = document.getElementById('game'), g = c.getContext('2d'), raf = () => new Promise(r => requestAnimationFrame(r));
    const snap = () => g.getImageData(0, 0, c.width, c.height).data;
    const n = game.view.info().animals;
    const a = snap(); game.view.clock = () => 13.7; await raf(); await raf();
    const b = snap(); game.view.clock = () => 10; await raf(); await raf();
    const a2 = snap();
    let d = 0, back = 0;
    for (let i = 0; i < a.length; i += 4) { if (a[i] !== b[i] || a[i + 1] !== b[i + 1]) d++; if (a[i] !== a2[i] || a[i + 1] !== a2[i + 1]) back++; }
    return { n, d, back };
  });
  expect(moved.n >= 3, `animals at the farm (${moved.n})`);
  expect(moved.d > 40, `animals move when time passes (${moved.d} px changed)`);
  expect(moved.back < moved.d / 4, `the same time draws the same animals (${moved.back} px differ, water aside)`);

  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/sites.png', clip: { x: 0, y: 0, width: CW * 3, height: CH * 3 } });
}
