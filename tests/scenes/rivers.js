// Over water and beside it (R3a, PLAN §84), on a phone by touch: straight on at a river lays a bridge, from a low bank
// too; a slanting one; a lake wider than any bridge, on piers; a line that climbs beside the water on a retaining wall.
// Pictures: the ghost of the first bridge (default), all of it built (-all), each place close by (-low, -wide, -wall), by night (-night).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 30000 }); await page.waitForTimeout(300); await frames(page); };

export async function run(page, { shot, expect }) {
  const at = await page.evaluate(async () => {
    const { RailPlayer } = await import('./tests/sim/railplayer.js'), { setUnlimited } = await import('./sim/testing.js'), { GROUND } = await import('./sim/map.js'), w = game.world, m = w.map, W = 64;
    let x = 0, y = 0; const free = (x, y) => { for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (m.flagsAt(x + i, y + j) & 0x8000) return false; return true; };
    find: for (y = 40; y < m.h - 100; y += 8) for (x = 40; x < m.w - 100; x += 8) if (free(x, y) && !m.sites.villages.some(v => v.x < x + W && v.y < y + W && v.x + v.w > x && v.y + v.h > y) && !m.sites.industries.some(v => v.x < x + W && v.y < y + W && v.x + v.w > x && v.y + v.h > y)) break find;
    // land at level 8, the water at 7: a river 4 wide across it, its banks low in the south; a lake in the south-east 30 wide
    const L = 8, wet = (i, j) => (i >= 20 && i < 24) || (j >= 44 && i >= 30 && i < 60), low = (i, j) => j >= 24 && j <= 36 && i >= 14 && i <= 27;
    for (let j = 0; j <= W; j++) for (let i = 0; i <= W; i++) m.setCorner(x + i, y + j, [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => wet(i + a, j + b)) || low(i, j) ? L - 1 : L);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { m.setFlags(x + i, y + j, wet(i, j) ? 1 | (i < 24 ? 4 : 0) : 0); m.setGround(x + i, y + j, wet(i, j) ? GROUND.water : GROUND.grass); }
    setUnlimited(w, true);
    const line = (i, j, h, slopes) => { const p = new RailPlayer(w).ground(x + i, y + j, h), notes = []; for (const s of slopes) { const r = p.press('straight', s); if (r.state !== 'ok') return { why: r.says }; notes.push(...r.notes); } const spans = p.plan.spans.map(s => [s.span.type, s.span.n]), r = p.build(); return { why: r.status === 'red' ? JSON.stringify(r.reasons) : '', notes, spans }; };
    const n = (k, s = 'auto') => Array(k).fill(s);
    const lines = { low: line(12, 30, 0, n(12)), slant: line(13, 12, 1, n(20)), wide: line(26, 52, 0, n(9)), wall: line(29, 43, 0, [...n(3), ...n(8, '++'), ...n(6, '')]), slope: line(12, 40, 0, n(10, '+')) };
    const start = new RailPlayer(w).ground(x + 13, y + 6, 0); for (let k = 0; k < 5; k++) start.press('straight', 'auto'); start.build();
    const cam = game.view.cam, { toScreen, pointWorld } = await import('./render/ghost.js');
    window.look = (i, j, z = 0) => { cam.lookAtTile(x + i, y + j, z); cam.y -= L * 8; cam.clamp(); cam.moved = true; };
    window.headSpot = h => toScreen(cam, ...pointWorld(h.x, h.y, h.side, h.z)).map(v => v * innerWidth / cam.W);
    return { lines, head: start.head };
  });
  for (const [k, l] of Object.entries(at.lines)) expect(!l.why && (k === 'wall' ? !l.spans.length : k === 'wide' ? l.spans.length > 1 : l.spans.length === 1), `${k}: built (${JSON.stringify(l)})`);
  // by touch: the ring at the river's bank, straight on: a bridge, its type and its price; then on over the land
  const press = async sel => { await page.tap(sel); await frames(page); };
  await press('[data-tool="pieces"]'); await page.evaluate(() => look(20, 6, 2)); await frames(page); await frames(page);
  await page.touchscreen.tap(...await page.evaluate(h => headSpot(h), at.head)); await frames(page);
  await press('[data-grade="auto"]'); let text = ''; for (let k = 0; k < 6 && !/over the water/.test(text); k++) { await press('[data-piece="straight"]'); text = await page.evaluate(() => document.querySelector('#build .status').textContent); }
  expect(/over the water/.test(text) && /girder bridge/.test(text) && /Bridges £/.test(text), `straight on at the water: a bridge with its type and price (${text})`);
  await press('[data-piece="straight"]'); await settle(page); await shot();
  await press('[data-act="build"]'); expect(await page.evaluate(h => game.world.track.bitsAt(h.x + 2, h.y) !== 0 && game.build.state.repeat, at.head), 'built by touch');
  await press('[data-act="cancel"]'); await page.evaluate(() => game.build.close?.()); 
  for (const [name, i, j, z] of [['-all', 30, 30, 2], ['-low', 21, 30, 0], ['-slope', 21, 40, 0], ['-wide', 44, 52, 1], ['-wall', 38, 43, 0], ['-close', 41, 43, -1], ['-slant', 21, 20, 0]]) { await page.evaluate(([i, j, z]) => look(i, j, z), [i, j, z]); await settle(page); await shot(name); }
  await page.evaluate(() => { game.build.state.tool && document.querySelector('[data-act="cancel"]').click(); game.hour = 22; }); await page.evaluate(() => look(38, 43, 0)); await settle(page); await shot('-night');
}
