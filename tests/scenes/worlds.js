// World generator scene (B1): the worker makes the same map as the page; the New game panel
// keeps preset, shape and sliders in step and shows progress; an A4 save loads with a notice;
// and a check picture of six worlds in map-view colours (one per preset).
export const query = '?speed=0';

const act = (page, a) => page.click(`#menu [data-act="${a}"]`);

export async function run(page, { shot, expect }) {
  await page.waitForSelector('#menu:not([hidden]) .panel');

  // 1. the worker's map equals the page's own, and the worker loads its code with version stamps
  const asked = [];
  const onReq = r => { if (/\/sim\/gen\/[a-z]+\.js/.test(r.url())) asked.push(r.url()); };
  page.on('request', onReq);
  const same = await page.evaluate(async () => {
    const { generate } = await import('./sim/gen/index.js');
    const { makeMap } = await import('./core/worldgen.js');
    const { PRESETS, GEN_VERSION } = await import('./sim/gen/params.js');
    const gen = { v: GEN_VERSION, ...PRESETS.canyonlands };
    return [generate(256, 'w', gen).hash(), (await makeMap(256, 'w', gen)).hash()];
  });
  expect(same[0] === same[1], `worker and page make the same map (${same})`);
  page.off('request', onReq);
  const plain = asked.filter(u => !/\?v=[0-9a-f]{8}$/.test(u));
  expect(asked.length > 3 && !plain.length, `generator modules load stamped (${asked.length} requests, unstamped: ${plain.slice(0, 3).join(' ')})`);

  // 2. the New game panel
  await act(page, 'new');
  const def = await page.evaluate(() => ['size', 'preset', 'shape'].map(f => document.querySelector(`#menu [data-f=${f}],#menu [data-g=${f}]`).value));
  expect(def.join() === '2048,continent,continent', `defaults: 2048, Continent (${def})`);
  await page.selectOption('#menu [data-g=preset]', 'alpine');
  const alp = await page.evaluate(() => [document.querySelector('#menu [data-g=shape]').value, document.querySelector('#menu [data-g=mountains]').value]);
  expect(alp.join() === 'inland,9', `the Alpine preset sets shape and sliders (${alp})`);
  await page.fill('#menu [data-g=hills]', '2');            // a range input: fill sets the value and fires input
  expect(await page.$eval('#menu [data-g=preset]', s => s.value) === 'custom', 'moving a slider makes the preset Custom');
  await page.waitForTimeout(200);
  await shot('-panel');
  await page.selectOption('#menu [data-f=size]', '1024');
  await page.fill('#menu [data-f=seed]', 'scene');
  await act(page, 'start');
  await page.waitForSelector('#menu progress');
  await page.waitForFunction(() => game.world?.seed === 'scene' && !game.menu.isOpen, null, { timeout: 30000 });
  const g = await page.evaluate(() => ({ ...game.world.gen, size: game.world.map.w }));
  expect(g.shape === 'inland' && g.mountains === 9 && g.hills === 2 && g.size === 1024, `the world has the chosen settings (${JSON.stringify(g)})`);

  // 3. an A4 save (made with the test-map generator) still loads, with a notice
  await page.evaluate(async () => {
    const { putSave } = await import('./core/storage.js');
    const { pack } = await import('./core/compress.js');
    const save = { format: 'stoomlijn-save', v: 2, meta: { name: 'old one' },
      game: { seed: 'oldie', size: 256, tick: 9, rng: { s: [1, 2, 3, 4] }, edits: { corners: [], ground: [] } } };
    await putSave('old', { name: 'old one', seed: 'oldie', size: 256, tick: 9, savedAt: 1, version: 'a4' }, await pack(save));
  });
  await page.keyboard.press('Escape');
  await act(page, 'loadlist');
  await page.click('#menu [data-act="load"][data-id="old"]');
  await page.waitForFunction(() => game.world?.seed === 'oldie' && !game.menu.isOpen, null, { timeout: 20000 });
  const note = await page.evaluate(() => { const n = document.getElementById('note'); return n.hidden ? '' : n.textContent; });
  expect(/older world generator/.test(note), `old save notice (${note})`);

  // 4. check picture: six presets in map view, made in the worker
  await page.evaluate(async () => {
    const { makeMap } = await import('./core/worldgen.js');
    const { MapView } = await import('./render/mapview.js');
    const { PRESETS, GEN_VERSION } = await import('./sim/gen/params.js');
    const cv = document.createElement('canvas'), W = 1280, H = 760;
    cv.width = W; cv.height = H; cv.style.cssText = 'position:fixed;inset:0;z-index:20;background:#1c2226';
    document.body.append(cv);
    const g = cv.getContext('2d');
    g.fillStyle = '#1c2226'; g.fillRect(0, 0, W, H);
    g.font = '15px system-ui'; g.fillStyle = '#e8c779';
    const names = Object.keys(PRESETS), cw = W / 3, ch = H / 2, size = 512;
    for (let i = 0; i < names.length; i++) {
      const m = await makeMap(size, 'sheet', { v: GEN_VERSION, ...PRESETS[names[i]] });
      const mv = new MapView(m, cw, ch); mv.build();                     // map-view colours, drawn north-up
      const side = Math.min(cw - 24, ch - 40), ox = (i % 3) * cw + (cw - side) / 2, oy = Math.floor(i / 3) * ch + 30;
      g.imageSmoothingEnabled = true; g.drawImage(mv.canvas, ox, oy, side, side);
      g.fillText(names[i], (i % 3) * cw + 12, Math.floor(i / 3) * ch + 20);
    }
  });
  await shot();
}
