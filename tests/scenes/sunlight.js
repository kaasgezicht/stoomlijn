// Improved lighting (V11, PLAN §80): six views in the morning, at noon, in the evening and at night, above as it always was,
// below with the switch on; and that off is the old picture to the pixel. VIEWS=town,lake: only those. The switch itself: sunswitch.js.
export const query = '?seed=7&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: true };
const HOURS = [7, 12, 18.6, 21.9], VIEWS = (process.env.VIEWS || 'town,station,engine,works,lake,hills').split(',');

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
export const settle = async page => { await frames(page); if (await page.evaluate(() => game.view.better || game.settings.sunlight)) await page.waitForTimeout(300); await page.waitForFunction(() => { const v = game.view, i = v.info(); return !i.missing && !i.queued && !i.busy && !i.waiting && !v.farms.waiting && !v.built.sprites.info().fineWanted && !game.atlas.close.info().fineWanted; }, null, { timeout: 60000 }); await frames(page); if (await page.evaluate(() => game.view.better)) await page.waitForTimeout(300); };

/** A town with a station, a depot, signals and a train; the camera held still. Returns '' or what went wrong. */
export const setup = page => page.evaluate(async () => {
  await game.atlasReady; game.view.anyGL = true;
  const { layPath } = await import('./sim/track/lay.js'), w = game.world, m = w.map; w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e5, iron: 1e5, coal: 1e4 });
  game.view.clock = () => 10; game.view.waterClock = () => 0; game.view.farms.posing = true;
  const v0 = game.view, draw = v0.draw.bind(v0); let last = 0;
  // the shaders run in software here and would take every core from the scenes beside this one: a few pictures a second will do
  v0.draw = () => { if (v0.sunny && !window.ALL && performance.now() - last < 250) return; if (window.STILL) v0.extra = v0.extra.filter(s => s.part || s.gear); draw(); last = performance.now(); };      // smoke and people move by real time: left out when pictures are compared
  window.look = (x, y, z) => { const c = game.view.cam; c.lookAtTile(x, y, z); c.y -= m.corner(Math.floor(x), Math.floor(y)) * 8; c.clamp(); c.moved = true; };
  const v = m.sites.villages.find(v => {
    const x = Math.round(v.cx) - 8, y = v.y + v.h + 2; for (let i = -1; i < 19; i++) for (const j of [0, 1]) if (!m.inside(x + i, y + j) || m.flagsAt(x + i, y) & 0xc001 || Math.abs(m.corner(x + i, y + j) - m.corner(x + 8, y)) > 2) return false; return true;
  }); if (!v) return 'no place';
  const x = Math.round(v.cx) - 8, y = v.y + v.h + 2, z = m.corner(x + 8, y);
  for (let i = -1; i < 20; i++) for (const j of [0, 1]) m.setCorner(x + i, y + j, z);
  for (let i = -1; i < 19; i++) m.setFlags(x + i, y, 0);
  layPath(w.track, { x, y, side: 2, h: 0, z: z * 4 }, '18S');
  const s = w.stations.add(x + 6, y, 5, 'station'); if (s.why) return `station: ${s.why}`;
  const e = w.stations.depotEnds()[0], b = e && w.builder.depot(...e.from); if (!b?.id) return `depot: ${b?.why}`;
  const t = w.trains.buy(b.id, 'tank', ['coach', 'coach']); if (!t.id) return `train: ${t.why}`;
  w.signals.add(x + 14, y, 0, 0); w.signals.add(x + 15, y, 0, 2); w.villages.gain(v, 900); for (let i = 0; i < 1030; i++) w.step();
  game.view.when = w.tick;
  // a lake with trees near it, and the works
  const near = (list, a) => [...list].sort((p, q) => Math.hypot(p.x - a.cx, p.y - a.cy) - Math.hypot(q.x - a.cx, q.y - a.cy))[0], wet = [];
  for (let j = 20; j < m.h - 20; j += 3) for (let i = 20; i < m.w - 20; i += 3) if (m.flagsAt(i, j) & 1) { let n = 0, trees = 0; for (let q = -4; q <= 4; q++) for (let p = -4; p <= 4; p++) if (m.flagsAt(i + p, j + q) & 1) n++; for (let q = 2; q < 9; q++) for (const e of [-3, 0, 3]) { const f = m.flagsAt(i - q + e, j - q - e); if (!(f & 1) && f & 0x300) trees++; } if (n > 30) wet.push({ x: i, y: j, trees }); }
  wet.sort((a, b) => b.trees - a.trees); const I = near(m.sites.industries, v), at = w.trains.list.values().next().value;
  let hill = [0, 0, 0]; for (let j = 30; j < m.h - 30; j += 5) for (let i = 30; i < m.w - 30; i += 5) { const d = Math.abs(m.corner(i, j) - m.corner(i + 12, j)) + Math.abs(m.corner(i, j) - m.corner(i, j + 12)); if (d > hill[0]) hill = [d, i, j]; }
  window.SPOT = { town: [v.cx, v.cy, 1], station: [x + 8, y - 0.5, 0], engine: [x + 8, y, -1], works: [I.cx ?? I.x + 3, I.cy ?? I.y + 3, 1], lake: [wet[0]?.x, wet[0]?.y, 1], hills: [hill[1] + 6, hill[2] + 6, 2] };
  return '';
});

export async function run(page, { shot, expect }) {
  const why = await setup(page); expect(why === '', `a town with a station and a train (${why})`);

  await page.evaluate(() => { const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1280; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000'; document.body.append(c); });
  const cell = (i, j, label) => page.evaluate(([i, j, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'); g.drawImage(src, (src.width - 320) / 2, 0, 320, 400, i * 320, j * 400, 320, 400);
    g.fillStyle = '#000a'; g.fillRect(i * 320, j * 400 + 382, 110, 18); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, i * 320 + 5, j * 400 + 395);
  }, [i, j, label]);
  const sum = () => page.evaluate(() => { const c = game.view.shown.out.canvas, d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); let h = 0; for (const v of d) h = Math.imul(h ^ v, 16777619); return h >>> 0; });
  const set = on => page.evaluate(on => { game.settings.sunlight = on; }, on), marks = {}, still = on => page.evaluate(on => { window.STILL = on; }, on);
  for (const name of VIEWS) {
    await page.evaluate(n => look(...SPOT[n]), name);
    await page.evaluate(h => { game.hour = h; }, HOURS[1]); await still(true); await settle(page); const old = await sum(); await still(false);
    for (const on of [false, true]) { await set(on); for (const [i, h] of HOURS.entries()) {
      await page.evaluate(h => { game.hour = h; }, h); await settle(page); await cell(i, +on, `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')} ${on ? 'on' : 'off'}`); marks[`${name}${h}${on}`] = await sum();
    } }
    await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; }); await shot(name === 'town' ? '' : `-${name}`); await page.evaluate(() => { document.getElementById('sheet').style.display = 'none'; });
    expect(HOURS.every(h => marks[`${name}${h}true`] !== marks[`${name}${h}false`]), `${name}: the light differs`);
    await set(false); await page.evaluate(h => { game.hour = h; }, HOURS[1]); await still(true); await settle(page); expect(await sum() === old, `${name}: switched off again, the old picture to the pixel`); await still(false);
  }
}
