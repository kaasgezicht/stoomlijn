// Shallow lakes (M2b, PLAN §99): four that stayed dry basins before world generator 4, at 1x and further out. OLD=1: the land of before.
export const query = '?seed=2&map=512&speed=0&hour=12';
export const device = { viewport: { width: 1260, height: 800 }, deviceScaleFactor: 1 };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000); await page.addStyleTag({ content: '#note, #toasts { display: none !important; }' });
  const lakes = [[162, 128], [150, 119], [174, 210], [283, 340]];
  const wet = await page.evaluate(async ([lakes, old]) => {
    await game.atlasReady; game.view.clock = () => 10; game.view.waterClock = () => 0;
    if (old) { const { generate } = await import('./sim/gen/index.js'), g = generate(512, '2', { ...game.world.gen, v: 3 }), m = game.world.map; m.heights.set(g.heights); m.ground.set(g.ground); m.flags.set(g.flags); m.changed(0, 0, 511, 511); }
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1260; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none'; document.body.append(c);
    return lakes.map(([x, y]) => { let n = 0; for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) if (game.world.map.flagsAt(x + i, y + j) & 4) n++; return n; });
  }, [lakes, !!process.env.OLD]);
  if (!process.env.OLD) expect(wet.every(n => n >= 10), `each has its water (${wet})`);
  for (const [k, l] of lakes.entries()) {
    await page.evaluate(([x, y]) => { const c = game.view.cam; c.lookAtTile(x, y, 1); c.y -= game.world.map.corner(x, y) * 8; c.clamp(); c.moved = true; }, l);
    await page.waitForTimeout(100); await page.waitForFunction(() => { const i = game.view.info(); return !i.missing && !i.queued && !i.busy; }, null, { timeout: 60000 }); await page.waitForTimeout(100);
    await page.evaluate(k => { const s = document.getElementById('game'); document.getElementById('sheet').getContext('2d').drawImage(s, (s.width - 630) / 2, (s.height - 400) / 2, 630, 400, (k & 1) * 630, (k >> 1) * 400, 628, 398); }, k);
  }
  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; }); await shot('');
}
