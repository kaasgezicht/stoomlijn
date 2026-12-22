// The style study (PLAN §68): a house, a station front and an engine in the game's own world, put in by the same depth and
// light as trains. Sheets: 1, 2, 4 and 8 pixels a world unit (-sizes), three styles and the old way of drawing (main), the
// chosen style at every zoom by day and at night (-zooms), the buildings as they were and as they could be (-before). Also
// measures what a finer picture costs: making a sprite, putting a frame together.
export const query = '?seed=7&map=256&speed=0';
export const device = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };

export async function run(page, { shot, expect }) {
  await page.evaluate(async () => {
    await game.atlasReady; const [{ layPath }, D, { STUDY }, { Frame }, { PALETTE }, V, { Light, inShade }, { cottage }, SB] = await Promise.all(['./sim/track/lay.js', './render/detail.js', './models/study/index.js', './render/frame.js', './models/palette.js', './render/voxel.js', './render/light.js', './models/sites/houses.js', './models/stations/building.js'].map(p => import(new URL(p, location.href))));
    const w = game.world, m = w.map; m.sites.villages.length = 0; m.sites.industries.length = 0; m.objects.length = 0; game.view.waterClock = () => 0;
    for (let y = 40; y <= 90; y++) for (let x = 40; x <= 90; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); }
    layPath(w.track, { x: 48, y: 64, side: 2, h: 0, z: 20 }, '30S');
    const Z = 40, U = 16, made = new Map(), old = pr => V.build(pr, PALETTE);
    // what stands where: [model, turn, x, y (tiles), height]
    const SPOTS = [['villa', 0, 62.7, 63.2, Z], ['station', 0, 65, 63.5 - 0.03, Z], ['engine', 0, 67.6, 64.5, Z + 1.5]];
    const BEFORE = [[() => [...SB.endPart(-1)], Math.PI, 65.5, 63.4], [() => [...SB.endPart(1)], Math.PI, 64.5, 63.4], [() => cottage(0), 0, 62.7, 63.2]];
    const T = { fill: {}, draw: {}, frame: {}, bytes: {} };
    const sprite = (name, S, style) => {
      const key = `${name} ${S} ${style}`; if (made.has(key)) return made.get(key);
      const pr = STUDY[name](S), t0 = performance.now(), g = D.solid(pr, PALETTE, S), t1 = performance.now();
      const spr = style === 'plain' ? V.render(V.build(pr, PALETTE, V.VOXEL / S), 0, PALETTE, S > 1 ? { ...V.FINE, S } : {}) : D.draw(g, 0, PALETTE, D.STYLES[style]), t2 = performance.now();
      if (style === 'rich') { T.fill[`${name}${S}`] = Math.round(t1 - t0); T.draw[`${name}${S}`] = Math.round(t2 - t1); T.bytes[`${name}${S}`] = Math.round(spr.w * spr.h * 8 / 1024); }
      const o = { spr, shade: D.shadowOf(g, 0) }; made.set(key, o); return o;
    };
    window.S = { T };
    /** Paint w x h screen pixels at (x, y) of canvas g: the world at `zoom` screen pixels a unit, the models S pixels a unit. */
    window.S.cell = (g, x0, y0, W, H, { zoom, S, style = 'rich', hour = null, before = false, at = [65.3, 63.7] }) => {
      const cam = game.view.cam, r = cam.frameRect(), base = game.view.frameFor(r.fw, r.fh).frame, d = Math.min(S, Math.max(1, zoom));
      // only what the cell shows, so that a frame here costs what it would on a screen of that size
      const X = at[0] * U, Y = at[1] * U, cw = Math.ceil(W / zoom / 2) * 2 + 8, ch = Math.ceil(H / zoom / 2) * 2 + 8, bx = Math.round(X - Y - r.ox - cw / 2), by = Math.round((X + Y) / 2 - Z - 6 - r.oy - ch / 2), ox = r.ox + bx, oy = r.oy + by;
      let f = new Frame(cw, ch); f.clear(0xff5a4a3a);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const p = by + y, q = bx + x; if (p >= 0 && q >= 0 && p < base.H && q < base.W) { f.FB[y * cw + x] = base.FB[p * base.W + q]; f.FD[y * cw + x] = base.FD[p * base.W + q]; } }
      if (!before) for (const [n] of SPOTS) sprite(n, d, style);
      for (let k = 1; k < d; k *= 2) { const n = new Frame(f.W * 2, f.H * 2); n.enlarge(f, 2); f = n; }
      const t0 = performance.now(), put = (o, X, Y, Zz) => {
        const sx = (X - Y) * d - ox * d, sy = ((X + Y) / 2 - Zz) * d - oy * d, s = o.shade;
        if (s) { const gy = ((X + Y) / 2 - Z) * d - oy * d; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) if (s.on[j * s.w + i]) { const px = Math.round(sx) + s.ox + i, py = Math.round(gy) + s.oy + j; if (px >= 0 && py >= 0 && px < f.W && py < f.H) { const q = py * f.W + px; f.FB[q] = inShade(f.FB[q]); } } }
        return () => f.comp(o.spr, sx, sy, X + Y + Zz);
      };
      const later = before ? BEFORE.map(([pr, th, x, y]) => { const m0 = old(pr()), s = V.render(m0, th, PALETTE); let q = s; for (let k = 1; k < d; k *= 2) q = double(q); return put({ spr: q }, x * U, y * U, Z); })
        : SPOTS.map(([n, , x, y, z]) => put(sprite(n, d, style), x * U, y * U, z));
      if (before) { const e = game.world && ENGINE(d); if (e) later.push(() => f.comp(e, (67.6 * U - 64.5 * U - ox) * d, ((67.6 + 64.5) * U / 2 - Z - 1.5 - oy) * d, (67.6 + 64.5) * U + Z + 1.5)); }
      for (const l of later) l();
      const t1 = performance.now();
      if (hour !== null) game.view.light.grade(f, Light.stepOf(hour), ox * d, oy * d, d > 1 ? -Math.log2(d) : 0);
      if (!before && style === 'rich') T.frame[`x${d}${hour === null ? '' : ' night'}`] = +(performance.now() - (hour === null ? t0 : t1)).toFixed(1);
      const c = new OffscreenCanvas(f.W, f.H); c.getContext('2d').putImageData(f.img, 0, 0);
      const k = zoom / d, mx = f.W / 2, my = f.H / 2;
      g.imageSmoothingEnabled = false; g.drawImage(c, Math.round(mx - W / k / 2), Math.round(my - H / k / 2), W / k, H / k, x0, y0, W, H);
    };
    const ENGINE = d => { let s = game.atlas.fine('loco.express', 0, 0.08); if (!s) return null; for (let k = 2; k < d; k *= 2) s = double(s); return s; }; ENGINE(2);
    const double = s => { const w = s.w * 2, h = s.h * 2, o = { w, h, ox: s.ox * 2, oy: s.oy * 2, col: new Uint32Array(w * h), dep: new Float32Array(w * h) }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y >> 1) * s.w + (x >> 1); o.col[y * w + x] = s.col[k]; o.dep[y * w + x] = s.dep[k]; } return o; };
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = 1280; c.height = 800; c.style.cssText = 'position:fixed;left:0;top:0;z-index:999;background:#222'; document.body.append(c);
    window.S.sheet = (cols, rows, list) => { const g = c.getContext('2d'), W = 1280 / cols, H = 800 / rows; g.fillStyle = '#222'; g.fillRect(0, 0, 1280, 800); list.forEach(([label, o], i) => { const x = i % cols * W, y = Math.floor(i / cols) * H; window.S.cell(g, x, y, W - 4, H - 4, o); g.fillStyle = '#000b'; g.fillRect(x, y, g.measureText(label).width + 12, 20); g.font = '13px sans-serif'; g.fillStyle = '#fff'; g.fillText(label, x + 6, y + 14); }); };
    const cam = game.view.cam; cam.lookAtTile(66, 64, 1); cam.moved = true;
  });
  await settle(page); await page.waitForTimeout(1500); await settle(page);
  await page.evaluate(() => S.sheet(2, 2, [1, 2, 4, 8].map(n => [`${n} pixel${n > 1 ? 's' : ''} a world unit`, { zoom: 8, S: n, at: [66, 63.7] }]))); await shot('-sizes');
  await page.evaluate(() => S.sheet(2, 2, [['plain', 'as sprites are drawn now'], ['clean', 'clean: exact shapes, no shadows'], ['bare', 'bare: with shadows, no outline'], ['rich', 'rich: shadows, darker corners, soft outline']].map(([style, l]) => [l, { zoom: 4, S: 4, style }]))); await shot();
  await page.evaluate(() => S.sheet(4, 2, [null, 22].flatMap(hour => [[4, 4], [2, 2], [1, 1]].map(([zoom, n]) => [`${zoom}x${hour ? ', night' : ''}`, { zoom, S: n, hour }]).concat([[hour ? '4x, evening' : '4x, early', { zoom: 4, S: 4, hour: hour ? 19.2 : 6.4 }]])))); await shot('-zooms');
  await page.evaluate(() => S.sheet(2, 1, [['before, 4x', { zoom: 4, S: 4, before: true }], ['the study, 4x', { zoom: 4, S: 4 }]])); await shot('-before');
  // a whole screen of 1280 x 800
  const full = await page.evaluate(() => { const g = new OffscreenCanvas(1280, 800).getContext('2d'), out = {}; for (const [zoom, S] of [[2, 2], [4, 4], [8, 8]]) for (const hour of [null, 22]) { window.S.cell(g, 0, 0, 1280, 800, { zoom, S, hour }); const t = []; for (let i = 0; i < 9; i++) { const a = performance.now(); window.S.cell(g, 0, 0, 1280, 800, { zoom, S, hour }); t.push(performance.now() - a); } out[`${zoom}x${hour ? ' night' : ''}`] = +t.sort((a, b) => a - b)[4].toFixed(1); } return out; });
  const T = { ...await page.evaluate(() => S.T), full }; console.log('study:', JSON.stringify(T));
  expect(['villa4', 'station4', 'engine4'].every(k => T.fill[k] + T.draw[k] < 4000), `a sprite is made in a few seconds at most (${JSON.stringify(T)})`);
}
