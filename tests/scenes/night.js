// Day and night scene (L1a, PLAN §58): one view at dawn, noon, dusk and at night on one picture (a town with a station, a
// signal and a train), the night at 1x, 1/2 and 1/4, the switch in the settings by touch, and what lighting a night frame costs.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 30000 }); await frames(page); };
const CW = 600, CH = 380;

export async function run(page, { shot, expect }) {
  const name = await page.evaluate(async () => {
    await game.atlasReady;
    const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e5, iron: 1e5, coal: 1e4 });
    game.view.clock = () => 10; game.view.waterClock = () => 0;
    window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; };
    for (const v of m.sites.villages) for (const d of [2, 3, 4]) for (const y of [v.y + v.h - 1 + d, v.y - d]) {
      const x = Math.round(v.cx) - 8; let ok = true; const z = m.corner(x + 8, y);
      for (let i = -1; i < 19; i++) { if (!m.inside(x + i, y) || m.flagsAt(x + i, y) & 0xc001) ok = false; for (const j of [0, 1]) if (Math.abs(m.corner(x + i, y + j) - z) > 2) ok = false; }
      if (!ok) continue;
      for (let i = -1; i < 20; i++) for (const j of [0, 1]) m.setCorner(x + i, y + j, z);
      for (let i = -1; i < 19; i++) m.setFlags(x + i, y, 0);
      layPath(w.track, { x, y, side: 2, h: 0, z: z * 4 }, '18S');
      const s = w.stations.add(x + 6, y, 5, 'station'); if (s.why) return `station: ${s.why}`;
      const dep = w.stations.depotEnds()[0], b = dep && w.builder.depot(...dep.from); if (!b?.id) return `depot: ${b?.why}`;
      const t = w.trains.buy(b.id, 'tank', ['coach', 'coach']); if (!t.id) return `train: ${t.why}`;
      w.signals.add(x + 14, y, 0, 0); w.signals.add(x + 15, y, 0, 2);
      for (let i = 0; i < 330; i++) w.step();
      w.villages.gain(v, 900); for (let i = 0; i < 700; i++) w.step();
      window.V = v; return '';
    }
    return 'no place';
  });
  expect(name === '', `a town with a station (${name})`);
  await page.evaluate(([CW, CH]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * 2; c.height = CH * 2; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000'; document.body.append(c);
  }, [CW, CH]);
  const cell = (i, label) => page.evaluate(([i, label, CW, CH]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), x = (i % 2) * CW, y = (i >> 1) * CH, k = Math.min(1, src.width / CW, src.height / CH), w = CW * k, h = CH * k;
    g.imageSmoothingEnabled = false; g.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, x, y, CW, CH);
    g.fillStyle = '#000a'; g.fillRect(x, y, 110, 18); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, x + 5, y + 13);
  }, [i, label, CW, CH]);
  const sheet = async suffix => { await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; }); await shot(suffix); await page.evaluate(() => { document.getElementById('sheet').style.display = 'none'; }); };
  const mean = () => page.evaluate(async () => { const { shining } = await import('./render/light.js'), on = new Set(shining().filter(s => s[1] > 1 && s[1] < 6).map(s => s[2])); const c = document.getElementById('game'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let r = 0, b = 0, warm = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; b += d[i + 2]; if (on.has((0xff000000 | d[i + 2] << 16 | d[i + 1] << 8 | d[i]) >>> 0)) warm++; } const n = d.length / 4; return { r: r / n, b: b / n, warm }; });

  // four times of day
  await page.evaluate(() => look(V.cx, V.cy, 1)); await settle(page); const at = {};
  for (const [i, h] of [6.2, 12, 19.2, 22].entries()) { await page.evaluate(h => { game.hour = h; }, h); await settle(page); at[h] = await mean(); await cell(i, `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`); }
  await sheet();
  expect(at[12].r > at[19.2].r && at[19.2].r > at[22].r && at[6.2].r > at[22].r, `day is brightest, night darkest (${JSON.stringify(at)})`);
  expect(at[22].b / at[22].r > at[12].b / at[12].r * 1.3, 'the night is blue'); expect(at[22].warm > at[12].warm + 60, `lamps and windows shine (${at[22].warm} pixels, ${at[12].warm} by day)`);
  // every zoom, and full daylight is untouched
  for (const [i, z] of [1, 2, 3].entries()) { await page.evaluate(z => { game.hour = 21.9; look(V.cx, V.cy, z); }, z); await settle(page); await cell(i, ['1×', '½', '¼'][i]); }
  await page.evaluate(() => { game.hour = 2; look(V.cx, V.cy, 1); }); await settle(page); await cell(3, '2:00 at night'); const late = await mean(); await sheet('-zooms');
  expect(late.warm < at[22].warm, `most houses are dark after midnight (${late.warm})`);
  // what it costs: the whole of a night frame's light, at 1x
  const ms = await page.evaluate(() => { const v = game.view, f = [...v.frames.values()][0].frame, copy = f.FB.slice(), t = []; for (let i = 0; i < 40; i++) { f.FB.set(copy); const a = performance.now(); v.light.grade(f, 660, 0, 0, 0); t.push(performance.now() - a); } return t.sort((a, b) => a - b)[20]; });
  expect(ms < 6, `lighting a frame takes ${ms.toFixed(2)} ms`); console.log(`night: ${ms.toFixed(2)} ms a frame`);

  // the switch in the settings, by touch
  await page.evaluate(() => { game.menu.open('pause'); }); await page.tap('[data-act="settings"]'); await page.tap('[data-set="night"]'); await shot('-setting');
  await page.evaluate(() => game.menu.close()); await settle(page); const off = await mean(); expect(Math.abs(off.r - at[12].r) < 1, `switched off it is always day (${off.r.toFixed(1)}, ${at[12].r.toFixed(1)})`);
  await page.evaluate(() => { game.settings.night = true; });

  // bridges over a wide dale and a lake: their shadows lie on the ground and the water beside them
  const made = await page.evaluate(() => {
    const w = game.world, m = w.map; let P = null; const X = 34, Y = 26;
    for (let y = 30; y < m.h - 60 && !P; y += 6) for (let x = 30; x < m.w - 60 && !P; x += 6) { let ok = true; for (let j = 0; j < Y && ok; j++) for (let i = 0; i < X; i++) if (m.flagsAt(x + i, y + j) & 0xc001 || w.track.bitsAt(x + i, y + j)) { ok = false; break; } if (ok) P = [x, y]; }
    if (!P) return 'no room';
    const [x, y] = P, L = 4; for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) m.setCorner(x + i, y + j, j < 4 || j > 21 ? L + 6 : L);
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const wet = i > 16 && j > 5 && j < 20; m.setFlags(x + i, y + j, wet ? 5 : 0); m.setGround(x + i, y + j, wet ? 4 : 0); }
    ['viaduct', 'trestle', 'girder', 'steel'].forEach((type, k) => { w.track.addSpan({ kind: 'bridge', type, x: x + 6 + k * 7, y: y + 3, side: 3, h: 2, n: 19, z: (L + 6) * 4, g: 0 }); });
    window.D = [x + 17, y + 13]; return '';
  });
  expect(made === '', `room for bridges (${made})`);
  for (const h of [12, 21]) { await page.evaluate(h => { game.hour = h; look(...D, 1); }, h); await settle(page); await cell(h === 12 ? 0 : 1, `bridges ${h}:00`); await page.evaluate(() => look(...D, 2)); await settle(page); await cell(h === 12 ? 2 : 3, `½ ${h}:00`); }
  await sheet('-bridges');
}
