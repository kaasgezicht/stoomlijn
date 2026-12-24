// The player's own sound mix (PLAN §103) on a phone: the groups fold, a slider moves by touch and is kept, a tap on a name plays a sample, "As it
// was". Then what really comes out of the river, measured: 3 dB less for every octave.
export const query = '?seed=wild&map=256&speed=1&hour=12&weather=clear';
export const device = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

/** Open the settings, the mixer and one group; tap: how this device presses. */
export async function open(page, press, group = 0) {
  await page.evaluate(() => game.menu.open('settings')); await press(page.locator('#menu .mixer > summary')); await press(page.locator('#menu .mixer .fold > summary').nth(group)); await page.locator('#menu .mixer > summary').evaluate(e => e.scrollIntoView({ block: 'start' }));
}
export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000); await page.evaluate(() => game.atlasReady); await page.touchscreen.tap(195, 300); await page.waitForFunction(() => game.audio.info().loaded === game.audio.info().of && game.audio.info().state === 'running', null, { timeout: 30000 });
  const tap = l => l.tap(); await open(page, tap); await shot();
  const fits = await page.evaluate(() => { const p = document.querySelector('#menu .panel').getBoundingClientRect(), bad = []; for (const e of document.querySelectorAll('#menu .mix > *, #menu .fold > summary')) { const r = e.getBoundingClientRect(); if (!r.width) continue; if (r.left < p.left || r.right > p.right || e.scrollWidth > e.clientWidth + 1 || (e.tagName !== 'OUTPUT' && r.height < 44)) bad.push(e.textContent || e.dataset.set); } return bad; }); expect(!fits.length, `all fits and can be tapped (${fits})`);
  // a sample, before its sound was made: it waits for it
  for (const id of ['whistle', 'engine']) { await page.tap(`#menu [data-id=${id}]`); await page.waitForFunction(i => game.tryout.last?.source === i && game.tryout.live.length, id); }
  const slide = async (id, part) => { const b = await page.locator(`[data-set="mix-${id}"]`).boundingBox(); await page.touchscreen.tap(b.x + b.width * part, b.y + b.height / 2); await page.waitForTimeout(150); return page.evaluate(k => [game.settings[k], JSON.parse(localStorage.getItem('stoomlijn.settings'))[k], document.querySelector(`[data-set="${k}"]`).parentElement.querySelector('output').textContent], `mix-${id}`); };
  const low = await slide('wheels', 0.02); expect(low[0] === 0 && low[1] === 0 && low[2] === 'Off', `off, and kept (${low})`); const high = await slide('brakes', 0.98); expect(high[0] === 150 && high[2] === '150%', `louder (${high})`); await page.waitForFunction(() => game.tryout.last.source === 'brakes');
  await page.tap('#menu [data-id=wheels]'); await page.waitForFunction(() => game.tryout.last.source === 'wheels'); expect(await page.evaluate(() => game.tryout.last.names.length) === 0, 'off stays off, a sample too'); await shot('-changed');
  await page.tap('#menu [data-act=soundreset]'); const back = await page.evaluate(() => [game.settings['mix-wheels'], game.settings['mix-brakes'], document.querySelector('[data-set="mix-wheels"]').value, JSON.parse(localStorage.getItem('stoomlijn.settings'))['mix-brakes']].join()); expect(back === '100,100,100,100', `as it was (${back})`);
  // the river alone, as it comes out of the game
  await page.evaluate(async () => {
    const { MIX } = await import('./core/mixer.js'), w = game.world.map; let best = [0, 0, 0]; for (let y = 20; y < 236; y += 2) for (let x = 20; x < 236; x += 2) { let n = 0; for (let j = -4; j <= 4; j += 2) for (let i = -4; i <= 4; i += 2) if (w.flagsAt(x + i, y + j) & 2) n++; if (n > best[0]) best = [n, x, y]; }
    for (const k of Object.keys(MIX)) game.settings[k] = k === 'mix-rivers' ? 100 : 0; game.settings.volMusic = 0; game.audio.setVolume(); game.menu.close(); const c = game.view.cam; c.lookAtTile(best[1], best[2], 1); c.moved = true;
  }); await page.waitForFunction(() => game.ambience.info().loops.join() === 'stream', null, { timeout: 30000 }); await page.waitForTimeout(1500);
  const db = await page.evaluate(async () => {
    const { ctx, buses } = game.audio, a = ctx.createAnalyser(); a.fftSize = 8192; a.smoothingTimeConstant = 0; buses.world.connect(a); const d = new Float32Array(a.frequencyBinCount), sum = new Float64Array(d.length);
    for (let k = 0; k < 40; k++) { await new Promise(r => setTimeout(r, 120)); a.getFloatFrequencyData(d); d.forEach((v, i) => { sum[i] += 10 ** (v / 10); }); }
    buses.world.disconnect(a); const bin = ctx.sampleRate / a.fftSize; return [125, 250, 500, 1000, 2000, 4000].map(f => { let s = 0, n = 0; for (let i = Math.ceil(f / Math.SQRT2 / bin); i * bin < f * Math.SQRT2; i++) { s += sum[i] / 40; n++; } return 10 * Math.log10(s / n); });
  });
  const fall = (db[5] - db[0]) / 5; console.log(`the river as it sounds: ${db.map(v => v.toFixed(1)).join(', ')} dB from 125 Hz to 4 kHz, ${fall.toFixed(2)} dB an octave`); expect(Math.abs(fall + 3) < 0.6, `3 dB less for every octave (${fall})`);
}
