// A player's run by touch on a phone (R3b, PLAN §85): from a village over a river and up a hill to a second village, with
// only the straight button; then a station at each end, the second one on the slope, where the line is laid level for it.
// Pictures: the ghost of the station on the slope (default), the tiles that light up (-lit, -lithalf), the line with both stations
// (-all), the station built (-built, -close, -night), a straight made longer (-longer), a yard's row without track (-yard).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 30000 }); await page.waitForTimeout(300); await frames(page); };

export async function run(page, { shot, expect }) {
  const at = await page.evaluate(async () => {
    const { setUnlimited } = await import('./sim/testing.js'), { GROUND } = await import('./sim/map.js'), w = game.world, m = w.map, W = 72, H = 40;
    const inn = (v, x, y) => v.x < x + W && v.y < y + H && v.x + v.w > x && v.y + v.h > y; let x = 0, y = 0;
    find: for (y = 40; y < m.h - 80; y += 4) for (x = 40; x < m.w - 110; x += 4) { let ok = true; for (let j = 0; j < H && ok; j++) for (let i = 0; i < W && ok; i++) if (m.flagsAt(x + i, y + j) & 0x8000) ok = false; if (ok && !m.sites.villages.some(v => inn(v, x, y)) && !m.sites.industries.some(v => inn(v, x, y))) break find; }
    // land at level 6; a river 4 wide; behind it a hill that rises to level 11
    const wet = i => i >= 24 && i < 28, h = i => (i >= 24 && i <= 28 ? 5 : i < 34 ? 6 : Math.min(11, 6 + Math.floor((i - 34) / 4)));
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) m.setCorner(x + i, y + j, h(i));
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { m.setFlags(x + i, y + j, wet(i) ? 5 : 0); m.setGround(x + i, y + j, wet(i) ? GROUND.water : GROUND.grass); }
    setUnlimited(w, true);
    const cam = game.view.cam, { toScreen, pointWorld } = await import('./render/ghost.js'), css = p => p.map(v => v * innerWidth / cam.W);
    window.look = (i, j, z) => { cam.lookAtTile(x + i, y + j, z); cam.y -= h(i) * 8; cam.clamp(); cam.moved = true; };
    window.tile = (i, j) => { const X = x + i, Y = y + j, z = w.track.bitsAt(X, Y) & 63 ? w.track.zRange(X, Y, 0)[0] * 2 : m.corner(X, Y) * 8; return css(toScreen(cam, (X + 0.5) * 16, (Y + 0.5) * 16, z)); };
    return { x, y };
  });
  const press = async sel => { await page.tap(sel); await frames(page); }, says = () => page.evaluate(() => document.querySelector('#build .status').textContent);
  const see = async (i, j, z) => { await page.evaluate(([i, j, z]) => look(i, j, z), [i, j, z]); await settle(page); }, tap = async (i, j) => { await page.touchscreen.tap(...await page.evaluate(([i, j]) => tile(i, j), [i, j])); await frames(page); };
  // the line: from open ground, only straight on, with the land
  await press('[data-tool="pieces"]'); await see(12, 20, 1); await tap(10, 20);
  const way = () => page.evaluate(() => [game.build.state.plan.head.h, !document.querySelector('[data-act="rotR"]').hidden]); for (let k = 0; k < 8 && (await way())[0] !== 0; k++) await press('[data-act="rotR"]');
  await press('[data-grade="auto"]'); let n = 0, over = false;
  for (; n < 60; n++) { await press('[data-piece="straight"]'); const t = await says(); over ||= /over the water/.test(t); if (/Can.t be built/.test(t)) { expect(false, `press ${n + 1}: ${t}`); break; } if (await page.evaluate(x => game.build.state.plan.head.x >= x + 62, at.x)) break; }
  expect(over, 'the river is crossed by the way'); await press('[data-act="build"]'); await press('[data-act="cancel"]');
  const line = await page.evaluate(({ x, y }) => { const t = game.world.track, z = i => t.sideZ(x + i, y + 20, 2); return { from: z(11), to: z(61), spans: t.spans.size }; }, at); expect(line.spans === 1 && line.to > line.from + 12, `over the river and up the hill (${JSON.stringify(line)})`);
  // a station where the line starts, and one on the slope
  await press('[data-tool="station"]'); await see(14, 20, 1); await tap(14, 20); expect(/Can be built/.test(await says()), await says()); await press('[data-act="build"]');
  await see(44, 20, 1); await page.waitForTimeout(400); await settle(page); await shot('-lit'); await see(44, 20, 0); await tap(44, 20);
  expect(/laid level for it \(£/.test(await says()), `on the slope: ${await says()}`); await shot();
  await press('[data-act="build"]'); const made = await page.evaluate(() => [...game.world.stations.list.values()].map(s => [s.len, game.world.stations.straight(s.x, s.y, s.axis)])); expect(made.length === 2 && made.every(([n, ok]) => n >= 2 && ok), `two stations, level (${JSON.stringify(made)})`);
  if (await page.evaluate(() => !!game.build.state.tool)) await press('[data-act="cancel"]');
  await see(44, 20, 0); await shot('-built'); await see(45, 21, -1); await shot('-close'); await page.evaluate(() => { game.hour = 22; }); await see(44, 20, 0); await shot('-night'); await page.evaluate(() => { game.hour = 12; }); await see(38, 20, 2); await shot('-all');
  // a short straight between two curves
  await page.evaluate(async ({ x, y }) => { const { RailPlayer } = await import('./tests/sim/railplayer.js'), p = new RailPlayer(game.world).ground(x + 6, y + 28, 1); for (let k = 0; k < 6; k++) p.press('straight', ''); p.press('left', ''); p.press('left', ''); for (let k = 0; k < 9; k++) p.press('straight', ''); p.build(); window.short = null; for (let i = 0; i < 24; i++) for (let j = 21; j < 40; j++) if (game.world.track.bitsAt(x + i, y + j) === 1) window.short = [i, j]; }, at);
  const s = await page.evaluate(() => window.short); expect(!!s, 'a straight of one tile'); await press('[data-tool="station"]'); await see(...s, 0); await tap(...s); expect(/made longer for it/.test(await says()), `too short: ${await says()}`); await shot('-longer'); await press('[data-act="cancel"]'); await press('[data-act="cancel"]');
  await press('[data-tool="wood"]'); await page.evaluate(() => { const i = game.world.map.sites.industries.find(q => q.type === 'sawmill'); game.world.passengers.carried = 1000; game.view.cam.lookAtTile(i.track[0] + 3, i.track[1], 0); game.view.cam.y -= game.world.map.corner(...i.track) * 8; game.view.cam.clamp(); game.view.cam.moved = true; }); await settle(page); await shot('-yard');
}
