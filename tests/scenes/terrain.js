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
