// Menu scene (A4): start screen, new game, save → reload → continue gives the identical state,
// export/import, damaged saves show a clear message, bug report download, crash notice.
import { readFileSync } from 'node:fs';
export const query = '?speed=0';

const menuShown = page => page.waitForSelector('#menu:not([hidden]) .panel', { timeout: 5000 });
const act = (page, a) => page.click(`#menu [data-act="${a}"]`);
const state = page => page.evaluate(() => ({ hash: game.world.hash(), tick: game.world.tick, seed: game.world.seed, cam: game.session.camera() }));
const same = (a, b) => a.hash === b.hash && a.tick === b.tick && a.seed === b.seed && JSON.stringify(a.cam) === JSON.stringify(b.cam);

export async function run(page, { shot, expect }) {
  // 1. start screen over a drifting backdrop; a fresh browser has no saves to continue
  await menuShown(page);
  expect(await page.$('#menu [data-act="load"]') === null, 'no Continue without saves');
  expect(await page.$eval('#menu [data-act="loadlist"]', b => b.disabled), 'Load is disabled without saves');
  await page.waitForTimeout(300);
  await shot('-start');

  // 2. new game with a chosen size and seed
  await act(page, 'new');
  await page.selectOption('#menu [data-f="size"]', '256');
  await page.fill('#menu [data-f="seed"]', 'roundtrip');
  await act(page, 'start');
  await page.waitForFunction(() => game.world.seed === 'roundtrip' && !game.menu.isOpen);
  expect(await page.evaluate(() => game.world.map.w === 256 && !game.session.backdrop), 'new 256² game runs');

  // 3. change the world, then save from the pause menu
  const before = await page.evaluate(() => {
    const w = game.world;
    for (let i = 0; i < 37; i++) w.step();
    w.map.setCorner(40, 40, 25); w.map.setCorner(41, 40, 24); w.map.setGround(40, 41, 1);
    const c = game.view.cam; c.x += 333; c.y -= 120; c.step(-1); c.clamp();
    return true;
  });
  await page.waitForTimeout(400);                     // let the zoom animation finish
  const saved = await state(page);
  await page.keyboard.press('Escape');
  await menuShown(page);
  await act(page, 'save');
  await page.waitForSelector('#menu .msg:not(.err)');

  // 4. reload the page and continue: identical state
  await page.reload();
  await page.waitForFunction(() => window.game);
  await menuShown(page);
  await page.waitForSelector('#menu [data-act="load"].big');
  await act(page, 'load');
  await page.waitForFunction(() => game.world.seed === 'roundtrip' && !game.menu.isOpen);
  const loaded = await state(page);
  expect(same(saved, loaded), `round trip keeps the state\n    saved  ${JSON.stringify(saved)}\n    loaded ${JSON.stringify(loaded)}`);
  expect(saved.hash !== (await page.evaluate(() => new (game.world.constructor)('roundtrip', { size: 256 }).hash())), 'the edits are part of the state');

  // 5. export to a file, start something else, import the file back
  await page.keyboard.press('Escape'); await menuShown(page);
  const [exp] = await Promise.all([page.waitForEvent('download'), act(page, 'export')]);
  expect(exp.suggestedFilename().endsWith('.stoom'), `export is a .stoom file (${exp.suggestedFilename()})`);
  const expPath = await exp.path();
  await act(page, 'new'); await page.selectOption('#menu [data-f="size"]', '256'); await page.fill('#menu [data-f="seed"]', 'other');
  await act(page, 'start');
  await page.waitForFunction(() => game.world.seed === 'other');
  await page.keyboard.press('Escape'); await menuShown(page);
  await page.setInputFiles('#menu input[data-act="import"]', expPath);
  await page.waitForFunction(() => game.world.seed === 'roundtrip' && !game.menu.isOpen);
  { const s = await state(page); expect(same(saved, s), `import of the exported file gives the same state (${JSON.stringify(s)})`); }
  expect(readFileSync(expPath)[0] === 0x1f, 'export is gzipped');

  // 6. bug report: a download with the save inside, which imports like a save
  await page.keyboard.press('Escape'); await menuShown(page);
  await act(page, 'bug');
  await page.fill('#menu [data-f="note"]', 'test note');
  const [bug] = await Promise.all([page.waitForEvent('download'), act(page, 'sendbug')]);
  expect(bug.suggestedFilename().endsWith('.stoombug'), `bug report is a .stoombug file (${bug.suggestedFilename()})`);
  await page.waitForSelector('#menu .msg:not(.err)');
  await page.setInputFiles('#menu input[data-act="import"]', await bug.path());
  await page.waitForFunction(() => game.world.seed === 'roundtrip' && !game.menu.isOpen);
  { const s = await state(page); expect(same(saved, s), `a bug report loads the moment it was made (${JSON.stringify([saved, s])})`); }

  // 7. damaged saves: a clear message in the menu, not a blank page
  const cases = await page.evaluate(async () => {
    const { putSave } = await import('./core/storage.js');
    const { pack } = await import('./core/compress.js');
    const meta = (name, t) => ({ name, seed: 'x', size: 256, tick: 0, savedAt: t, version: 'test' });
    await putSave('bad-bytes', meta('bad bytes', 3e12), new Uint8Array([0x1f, 0x8b, 1, 2, 3, 4, 5]));
    await putSave('bad-newer', meta('newer', 2e12), await pack({ format: 'stoomlijn-save', v: 99, game: {} }));
    await putSave('bad-edits', meta('edits', 1e12), await pack({ format: 'stoomlijn-save', v: 2,
      game: { seed: 'x', size: 256, tick: 0, rng: { s: [1, 2, 3, 4] }, edits: { corners: [999999999, 3], ground: [] } } }));
    return ['bad-bytes', 'bad-newer', 'bad-edits'];
  });
  await page.keyboard.press('Escape'); await menuShown(page);
  for (const id of cases) {
    await act(page, 'loadlist');
    await page.click(`#menu [data-act="load"][data-id="${id}"]`);
    const msg = await page.waitForSelector('#menu .msg.err').then(e => e.textContent());
    expect(/can't load|cannot load|damaged|newer/i.test(msg), `${id}: clear message (${msg})`);
    expect(await page.evaluate(() => game.world.seed === 'roundtrip' && game.menu.isOpen), `${id}: the game keeps running`);
    if (id === 'bad-newer') await shot('-error');
    await act(page, 'back');
  }

  // 8. crash notice with report / reload / keep playing
  await page.evaluate(() => dispatchEvent(new ErrorEvent('error', { error: new Error('test crash'), message: 'test crash' })));
  await page.waitForSelector('#crash:not([hidden]) [data-c="go"]');
  expect((await page.textContent('#crash pre')).includes('test crash'), 'crash notice shows the error');
  await page.click('#crash [data-c="go"]');
  expect(await page.$eval('#crash', el => el.hidden), 'keep playing hides the crash notice');
  await page.evaluate(() => game.menu.close());
}
