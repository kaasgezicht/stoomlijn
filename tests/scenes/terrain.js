// Terrain scene: chunks at a chunk corner (seams), every zoom level, the map view,
// and an edit that must redraw only the touched chunks.
export const query = '?seed=hills&map=512&speed=0&debug=1';

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); };

export async function run(page, { shot, expect }) {
  const look = (x, y, z) => page.evaluate(([x, y, z]) => window.game.view.cam.lookAtTile(x, y, z), [x, y, z]);
  // a chunk corner (tiles 64,64 = chunk 4,4) at 1x: no seams may show
  await look(64, 64, 1); await settle(page); await page.waitForTimeout(100);
  await shot('-1x');
  for (const [z, name] of [[0, '2x'], [2, 'half'], [3, 'quarter'], [4, 'map']]) {
    await look(200, 180, z); await settle(page); await page.waitForTimeout(100);
    if (name !== '2x') await shot('-' + name);
  }
  const info = await page.evaluate(() => window.game.view.info());
  expect(info.zoom === 'map', 'M zoom step ends in the map view');

  // the map view lines up with the world at 1/4: water in the map image falls on water in the frame
  const align = await page.evaluate(async () => {
    const c = window.game.view.cam; c.lookAtTile(256, 256, 3); c.y -= window.game.world.map.corner(256, 256) * 8; c.clamp(); c.moved = true;
    for (let i = 0; i < 300; i++) { await new Promise(r => requestAnimationFrame(r)); const n = window.game.view.info(); if (i > 5 && !n.missing && !n.queued) break; }
    const cv = document.getElementById('game'), W = cv.width, H = cv.height, A = cv.getContext('2d').getImageData(0, 0, W, H).data;
    const oc = new OffscreenCanvas(W, H), g = oc.getContext('2d'); window.game.view.mapView.draw(g, c);
    const B = g.getImageData(0, 0, W, H).data, blue = (d, i) => d[i + 2] > d[i] + 40 && d[i + 2] > d[i + 1] + 5;
    let best = null;
    for (let dy = -16; dy <= 16; dy += 2) for (let dx = -16; dx <= 16; dx += 2) {
      let s = 0, n = 0;
      for (let y = 20; y < H - 20; y += 3) for (let x = 20; x < W - 20; x += 3) { const a = blue(A, (y * W + x) * 4), b = blue(B, ((y + dy) * W + x + dx) * 4); if (a || b) { n++; if (a && b) s++; } }
      if (n && (!best || s / n > best.v)) best = { dx, dy, v: s / n };
    }
    return best;
  });
  expect(align && Math.abs(align.dx) <= 3 && Math.abs(align.dy) <= 3 && align.v > 0.6, `the map view lines up with the world at 1/4 (${JSON.stringify(align)})`);

  // halfway between 1/4 and the map view (held as a pinch): the 1/4 frame fades over the map,
  // which fills the whole screen (no dark edges where the frame ends)
  const mid = await page.evaluate(() => {
    const c = window.game.view.cam; c.lookAtTile(200, 180, 3);
    c.pinchStart(c.W / 2, c.H / 2); c.pinchMove(0.7, c.W / 2, c.H / 2);
    return { alpha: c.frameAlpha, vis: c.vis };
  });
  await settle(page); await page.waitForTimeout(100);
  expect(mid.alpha > 0.2 && mid.alpha < 0.9, `below 1/4 the frame fades over the map (alpha ${mid.alpha.toFixed(2)} at ${mid.vis})`);
  const edge = await page.evaluate(() => {
    const cv = document.getElementById('game'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height;
    let dark = 0, n = 0;     // the screen edge: 4 px wide, inside the map diamond around the middle
    for (let y = H * 0.4 | 0; y < H * 0.6; y++) for (const x of [2, W - 3]) { const i = (y * W + x) * 4; n++; if (d[i] + d[i + 1] + d[i + 2] < 120) dark++; }
    return dark / n;
  });
  expect(edge < 0.1, `the map fills the screen edges while fading (${(edge * 100).toFixed(0)}% dark)`);
  await shot('-glide');
  await page.evaluate(() => { const c = window.game.view.cam; c.pinchMove(0.001, c.W / 2, c.H / 2); c.pinchEnd(); c.update(2, { left: 0, right: 0, up: 0, down: 0 }); });
  expect(await page.evaluate(() => window.game.view.cam.isMap), 'pinched all the way out, it is the map view');

  // clicking the map view jumps back to 1x near the clicked place
  await page.evaluate(() => window.game.view.mapClick(320, 180));
  const z = await page.evaluate(() => window.game.view.info().zoom);
  expect(z === '1x', `map click returns to 1x (got ${z})`);

  // edit: raise a hill at a chunk corner -> exactly the 4 touching chunks are redrawn
  await look(48, 48, 1); await settle(page);
  const before = await page.evaluate(() => window.game.view.info().drawn);
  await page.evaluate(() => { const m = window.game.world.map; m.setCorner(48, 48, m.corner(48, 48) + 8); });
  await settle(page); await page.waitForTimeout(100);
  const after = await page.evaluate(() => window.game.view.info().drawn);
  expect(after - before === 4, `an edit at a chunk corner redraws 4 chunks (redrew ${after - before})`);
  await shot('-edit');

  // memory stays within the cache budget after visiting every zoom level
  const mb = await page.evaluate(() => window.game.view.info().mb);
  expect(mb < 170, `chunk cache within budget (${mb} MB)`);
}
