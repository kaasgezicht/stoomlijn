// Building rails by touch on a phone (R1, PLAN §82): the real buttons against the test player of the rail
// survey (tests/sim/railplayer.js). At line ends in several directions, at a river and on a slope every piece
// is pressed, level and with a slope: off, red or green, and the sentence, must be what the player in the
// tests gets, so the survey's counts hold for the game itself. Pictures: a turn with its short straight (-turn), a
// river (-water), a station on a slope (-station).
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  const at = await page.evaluate(async () => {
    const { RailPlayer, WAY } = await import('./tests/sim/railplayer.js'), { setUnlimited } = await import('./sim/testing.js'), { GROUND } = await import('./sim/map.js'), w = game.world, m = w.map, W = 44;
    let best = null;
    for (let y = 40; y < m.h - 80; y += 4) for (let x = 40; x < m.w - 80; x += 4) {
      let lo = 99, hi = 0, ok = true;
      for (let j = 0; j < W && ok; j++) for (let i = 0; i < W; i++) { if (m.flagsAt(x + i, y + j) & (1 | 0x8000 | 0x4000)) { ok = false; break; } const c = m.corner(x + i, y + j); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (ok && (!best || hi - lo < best.r)) best = { x, y, r: hi - lo, hi };
    }
    const { x, y, hi } = best;                                      // made flat, with a river across its far end
    for (let j = 0; j <= W; j++) for (let i = 0; i <= W; i++) m.setCorner(x + i, y + j, i >= 34 && i <= 37 ? hi - 1 : hi);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const wet = i >= 34 && i < 37; m.setFlags(x + i, y + j, wet ? 5 : 0); if (wet) m.setGround(x + i, y + j, GROUND.water); }
    setUnlimited(w, true);
    const lines = [[6, 6, 0, 4, ''], [6, 14, 1, 3, ''], [18, 6, 1, 4, ''], [14, 30, 7, 4, ''], [30, 20, 0, 4, ''], [6, 36, 0, 5, '+']], ends = lines.map(([i, j, h, n, s]) => {
      const p = new RailPlayer(w).ground(x + i, y + j, h); for (let k = 0; k < n; k++) p.press('straight', s);
      const r = p.build(); return { ...p.head, h, why: r.status === 'red' && r.reasons.map(q => q.code).join() };
    });
    const cam = game.view.cam, { toScreen, pointWorld } = await import('./render/ghost.js');
    window.look = (i, j) => { cam.lookAtTile(i, j, 2); cam.y -= m.corner(i, j) * 8; cam.clamp(); cam.moved = true; };
    window.headSpot = h => toScreen(cam, ...pointWorld(h.x, h.y, h.side, h.z)).map(v => v * innerWidth / cam.W);
    window.tileSpot = (i, j, z) => toScreen(cam, (i + 0.5) * 16, (j + 0.5) * 16, z).map(v => v * innerWidth / cam.W);
    window.player = new RailPlayer(w);
    return { x, y, hi, ends, way: WAY };
  });
  expect(at.ends.every(e => !e.why), `lines to go on from (${JSON.stringify(at.ends)})`);
  const press = async sel => { await page.tap(sel); await frames(page); }, tap = async spot => { await page.touchscreen.tap(...spot); await frames(page); };
  const seen = () => page.evaluate(() => ({ state: game.build.state.check?.status, text: document.querySelector('#build .status').textContent, n: game.build.state.steps.length }));
  await press('[data-tool="pieces"]');
  const PIECES = ['straight', 'left', 'right', 'tightLeft', 'tightRight', 'bridge', 'tunnel'], count = { ok: 0, red: 0, grey: 0 }, wrong = [];
  for (const [k, e] of at.ends.entries()) {
    await page.evaluate(e => look(e.x, e.y), e); await frames(page); await frames(page);
    await tap(await page.evaluate(e => headSpot(e), e));
    const head = await page.evaluate(() => game.build.state.head); expect(head && head.x === e.x && head.y === e.y && head.h === e.h && head.z === e.z, `the ring of line ${k} (${JSON.stringify([head, e])})`);
    for (const slope of ['auto', '', '+', '++']) {
      await press(`[data-grade="${slope === '++' ? '+' : slope}"]`);
      for (const piece of PIECES) {
        const want = await page.evaluate(([piece, slope]) => { player.head = { ...game.build.state.head }; player.steps = []; const r = player.press(piece, slope); return { state: r.state, says: r.says, laid: !r.raw }; }, [piece, slope]);
        const off = await page.evaluate(p => document.querySelector(`[data-piece="${p}"]`).classList.contains('off'), piece); let got = 'grey', text = '';
        { await press(`[data-piece="${piece}"]`); const s = await seen(); got = !s.n ? (off ? 'grey' : 'red') : s.state === 'red' ? 'red' : 'ok'; text = s.text; if (s.n) await press('[data-act="back"]'); }
        count[got]++;
        if (got !== want.state || (got !== 'ok' && !text.includes(want.says))) wrong.push([k, piece + slope, got, text, want]);
      }
    }
    if (k === 1) {                                                  // a turn that needs a short straight first: one tap lays both, one takes them back
      const lead = await page.evaluate(() => { player.head = { ...game.build.state.head }; return ['left', 'right'].find(e => { player.steps = []; return player.press(e, 'auto').notes.includes('lead'); }); });
      await press('[data-grade="auto"]'); await press(`[data-piece="${lead}"]`); const s = await seen(), n = await page.evaluate(() => game.build.state.plan.pieces.length);
      expect(s.n === 1 && n === 2 && /short straight/.test(s.text), `a short straight goes first (${JSON.stringify([s, n])})`); await settle(page); await shot('-turn');
      await press('[data-act="back"]'); expect((await seen()).n === 0, 'one tap takes both back');
    }
    if (k === 4) { await press('[data-grade=""]'); for (let i = 0; i < 2 && (await seen()).state !== 'red'; i++) await press('[data-piece="straight"]'); await settle(page); await shot('-water'); while ((await seen()).n) await press('[data-act="back"]'); }
    await press('[data-act="cancel"]');
  }
  expect(!wrong.length, `the buttons answer as the player in the tests is told (${wrong.length} differ, first ${JSON.stringify(wrong.slice(0, 3))})`);
  expect(count.ok > 100 && count.red > 5 && !count.grey, `turns and slopes work at every end (${JSON.stringify(count)})`);

  // a halt on the sloping line, by touch
  const e = at.ends[5], [i, j] = [e.x - 3, e.y]; await press('[data-tool="station"]');
  await page.evaluate(([i, j]) => look(i, j), [i, j]); await frames(page); await tap(await page.evaluate(([i, j, z]) => tileSpot(i, j, z), [i, j, e.z * 2 - 5]));
  const want = await page.evaluate(([i, j]) => player.station('station', i, j).state, [i, j]), says = (await seen()).text; expect(want === 'ok' && /Can be built.*laid level for it/.test(says), `on a slope the line is laid level for the station (${JSON.stringify([says, want])})`);
  await settle(page); await shot('-station');
}
