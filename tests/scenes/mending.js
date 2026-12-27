// Mending, to be seen (S3b, PLAN §118.9): strips of one lift, twelve moments of it side by side: at 4x on straight track (main), running backwards (-back), in a bend
// (-bend), on a slope (-slope), at night (-night), at 2x (-2x) and 1x (-1x); waiting for iron (-iron); an old works wagon with its men (-old). Says what a picture
// costs with three repair engines at work and with none.
export const wander = true;
export const query = '?seed=7&map=256&speed=0&hour=12&weather=fair&month=4';
export const device = { viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 };
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0 && !game.atlas.close.info().fineWanted; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000);
  const why = await page.evaluate(async () => {
    await game.atlasReady; const { layPath } = await import('./sim/track/lay.js'), { TRACK } = await import('./sim/data.js'), { nextPiece } = await import('./sim/rail/path.js'), { oldTrain } = await import('./tests/sim/oldworks.js'), w = game.world, m = w.map; w.money.cash = 9e6;
    Object.assign(w.stores.have, { iron: 9000, coal: 9000, wood: 9000 }); m.sites.villages.length = 0; m.sites.industries.length = 0;
    for (let y = 20; y <= 200; y++) for (let x = 20; x <= 200; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    // a line of its own for each, with worn track n pieces from piece `a` on; back: it comes at it running backwards
    window.set = (y, path, a, n, back = false, old = false) => {
      const h = { x: 40, y, side: 2, h: 0, z: 20 }; layPath(w.track, h, path); const d = w.stations.addDepot(40, y), t = old ? oldTrain(w, d.id, 'mixed', ['coach', 'works']) : w.trains.list.get(w.trains.buy(d.id, 'crane', []).id), C = w.claims; if (!t?.id) return null;
      const line = []; for (let q = t.path.at(-1); q && line.length < 70; q = nextPiece(w, q)) line.push(q); const wear = q => { w.wear.set(C.key(q), TRACK.life * 0.95); w.repair.add(t, C.key(q)); };
      if (back) { wear(line[a + n + 6]); for (let i = 0; i < 6000 && t.job.size; i++) w.step(); } const go = () => line.slice(a, a + n).forEach(wear); return { id: t.id, line, go };
    };
    window.G = { straight: set(40, '50S', 12, 5), back: set(56, '50S', 12, 5, true), bend: set(72, '10S R 5S L 12S', 10, 7), slope: set(96, '10S 6S+ 12S', 10, 5), old: set(112, '50S', 14, 6, false, true) };
    window.T = g => w.trains.list.get(G[g].id); window.look = (X, Y, Z, z) => { const c = game.view.cam; c.lookAtTile(X / 16, Y / 16, z); c.y -= Z; c.clamp(); c.moved = true; }; window.STEPS = TRACK.repair.steps; return Object.entries(G).filter(([, v]) => !v).map(([k]) => k).join();
  });
  expect(!why, `every line has its train (${why})`); await page.addStyleTag({ content: '#note, #toasts, #build, #zoom, #hud, #trains { display: none !important; }' });
  /** Twelve moments of the piece `skip` further on, each cut from a picture of the game of its own. */
  const strip = async (g, name, z, { hour = 12, skip = 1, n = 12, cols = 4 } = {}) => {
    const box = z < 0 ? [374, 332] : z ? [93, 83] : [187, 166], big = z < 0 ? 1 : z ? 4 : 2; await page.evaluate(h => { game.hour = h; }, hour);
    const ok = await page.evaluate(([g, skip]) => { const w = game.world, t = T(g); if (t.job.size) for (let i = 0; i < 9000 && t.job.size; i++) w.step(); G[g].go(); let left = t.job.size - skip; for (let i = 0; i < 9000; i++) { if (t.job.size <= left && t.mending === 1) return true; w.step(); } return false; }, [g, skip]); expect(ok, `${name}: at work`);
    await page.evaluate(([w, h, c, r]) => { const d = document.createElement('canvas'); d.id = 'strip'; d.width = w * c; d.height = h * r; d.style.cssText = `position:fixed;left:0;top:0;z-index:999;image-rendering:pixelated;width:${w * c}px;height:${h * r}px;visibility:hidden`; document.body.append(d); }, [box[0] * big, box[1] * big, cols, Math.ceil(n / cols)]);
    for (let i = 0; i < n; i++) {
      await page.evaluate(([g, k, z]) => { const w = game.world, t = T(g); while (t.mending < k && t.mending > 0) w.step(); const m = game.view.extra; if (!window.at || window.atG !== g + z + t.job.size) { const s = t.path.at(-1), a = [(s.x + 0.5) * 16, (s.y + 0.5) * 16]; window.at = a; window.atG = g + z + t.job.size; look(...a, 40, z); } }, [g, 1 + Math.round(i * 28 / (n - 1)), z]);
      await frames(page); await settle(page); if (z < 1) { await page.waitForTimeout(80); await settle(page); }
      await page.evaluate(async ([i, w, h, big, cols]) => { const s = document.getElementById('game'), d = document.getElementById('strip'); await new Promise(r => requestAnimationFrame(r)); d.getContext('2d').imageSmoothingEnabled = false; d.getContext('2d').drawImage(s, Math.round(s.width / 2 - w * 0.48), Math.round(s.height / 2 - h * 0.6), w, h, (i % cols) * w * big, Math.floor(i / cols) * h * big, w * big, h * big); }, [i, ...box, big, cols]);
    }
    await page.evaluate(() => { document.getElementById('strip').style.visibility = 'visible'; }); await shot(name); await page.evaluate(() => { document.getElementById('strip').remove(); });
  };
  await strip('straight', '', -1); await strip('back', '-back', -1); await strip('bend', '-bend', -1, { skip: 3 }); await strip('slope', '-slope', -1); await strip('straight', '-2x', 0); await strip('straight', '-1x', 1); await strip('straight', '-night', -1, { hour: 23 }); await strip('straight', '-night1x', 1, { hour: 23 });
  // no iron: the hook hangs still, the men lean on their shovels
  const lean = await page.evaluate(() => { const w = game.world, t = T('slope'); game.hour = 12; for (let i = 0; i < 9000 && t.job.size; i++) w.step(); G.slope.go(); for (let i = 0; i < 9000 && !(t.mending === 5 && t.job.size === 3); i++) w.step(); w.stores.have.iron = 0; for (let i = 0; i < 20; i++) w.step(); const s = t.path.at(-1); look((s.x + 0.5) * 16, (s.y + 0.5) * 16, 46, -1); return t.mending; }); await settle(page); await page.waitForTimeout(300); await settle(page);
  const men = await page.evaluate(() => game.view.extra.filter(e => e.man).map(e => e.man.pose)); expect(lean === 5 && men.length === 2 && men.every(p => p === 'lean'), `waiting for iron (${men}, ${lean})`); await shot('-iron');
  // an old train: two men beside it with hammers, no crane
  const old = await page.evaluate(() => { const w = game.world, t = T('old'); w.stores.have.iron = 9000; G.old.go(); for (let i = 0; i < 9000 && !(t.mending > 14); i++) w.step(); const s = t.path.at(-2); look((s.x + 0.5) * 16, (s.y + 0.5) * 16, 40, -1); return t.mending; }); await settle(page); await page.waitForTimeout(300); await settle(page);
  const two = await page.evaluate(() => [game.view.extra.filter(e => e.man).length, game.view.extra.filter(e => e.name === 'jib' || e.name === 'rail').length]); expect(old > 14 && two[0] === 2 && !two[1], `the old train's men (${two}, ${old})`); await shot('-old');
  // further out nothing but the engine; and what it costs: three engines side by side, at work and at rest
  const cost = await page.evaluate(async () => {
    const w = game.world, { layPath } = await import('./sim/track/lay.js'), { TRACK } = await import('./sim/data.js'), { nextPiece } = await import('./sim/rail/path.js'), list = [130, 134, 138].map(y => set(y, '50S', 12, 6)); const all = list.map(g => w.trains.list.get(g.id)), out = {}; list.forEach(g => g.go());
    for (let i = 0; i < 4000 && !all.every(t => t.mending > 3 && t.mending < 24); i++) w.step(); const s = all[1].path.at(-1), pace = async () => { const l = []; for (let i = 0; i < 60; i++) { const v = game.view, a = performance.now(); v.cam.moved = true; v.draw(); l.push(performance.now() - a); if (i % 10 === 9) await new Promise(r => requestAnimationFrame(r)); } return l.sort((a, b) => a - b)[30]; };
    for (const [z, name] of [[2, 'half'], [1, '1x'], [0, '2x'], [-1, '4x']]) { look((s.x + 0.5) * 16, (s.y + 0.5) * 16, 40, z); await new Promise(r => setTimeout(r, 2500)); out[name] = { men: game.view.extra.filter(e => e.man).length, work: all.filter(t => t.mending > 0).length, at: await pace() }; const kept = all.map(t => t.job); all.forEach(t => { t.job = new Map(); }); await new Promise(r => setTimeout(r, 300)); out[name].rest = await pace(); all.forEach((t, i) => { t.job = kept[i]; }); }
    return out;
  }); console.log('mending:', Object.entries(cost).map(([k, v]) => `${k} ${v.rest.toFixed(1)} ms at rest, ${v.at.toFixed(1)} at work`).join('; ')); expect(cost.half.men === 0 && cost['1x'].men >= 6 && cost['4x'].work === 3, `men by zoom (${JSON.stringify(cost)})`); for (const k of ['1x', '2x', '4x']) expect(cost[k].at < cost[k].rest * 1.25 + 2, `${k}: about as fast at work (${cost[k].at} for ${cost[k].rest})`);
  await settle(page); await shot('-three');
}
