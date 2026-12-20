// Route scene (C5): tap a start and an end on either side of a mountain; the route is searched in a
// worker (progress line), then shown as the ghost. The same two taps under each preference:
// Cheapest, Direct, Tunnels, Follow ground (pictures, with the profile). Then a drag pulls the
// line through a waypoint, a far search is cancelled, and the cheapest one is built.
export const query = '?seed=hills&map=512&speed=0';
export const device = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const settle = async page => { await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page); };
const CW = 420, CH = 300;
const PREFS = ['cheapest', 'direct', 'tunnels', 'ground'];

export async function run(page, { expect }) {
  // a mountain with low, dry land on two sides of it, about 36 tiles apart
  const spot = await page.evaluate(() => {
    const m = game.world.map, bad = 1 | 0x8000 | 0x4000;
    const ok = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (m.flagsAt(x + i, y + j) & bad) return false; return true; };
    let best = null;
    for (let y = 60; y < m.h - 60; y += 4) for (let x = 60; x < m.w - 60; x += 4) {
      const top = m.corner(x, y);
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const ax = x - dx * 18, ay = y - dy * 18, bx = x + dx * 18, by = y + dy * 18;
        if (!ok(ax, ay) || !ok(bx, by)) continue;
        const rise = top - Math.max(m.corner(ax, ay), m.corner(bx, by));
        if (rise >= 6 && rise <= 14 && (!best || rise > best.rise)) best = { a: [ax, ay], b: [bx, by], c: [x, y], rise };
      }
    }
    return best;
  });
  expect(spot, 'a mountain between two dry places');
  const look = async (zoom = 2) => { await page.evaluate(([[x, y], z]) => { const c = game.view.cam, m = game.world.map; c.lookAtTile(x, y, z); c.y -= m.corner(x, y) * 8; c.clamp(); c.moved = true; }, [spot.c, zoom]); await settle(page); };
  await look();
  const at = (x, y) => page.evaluate(([x, y]) => {
    const cam = game.view.cam, m = game.world.map, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = m.corner(x, y) * 8;
    const px = cam.W / 2 + (X - Y - cam.x) * cam.vis, py = cam.H / 2 + ((X + Y) / 2 - Z - cam.y) * cam.vis;
    const r = document.getElementById('game').getBoundingClientRect();
    return [r.left + px * r.width / cam.W, r.top + py * r.height / cam.H];
  }, [x, y]);
  const click = async sel => { await page.click(sel); await frames(page); };
  const done = () => page.waitForFunction(() => !game.build.route.busy, null, { timeout: 30000 });
  const state = () => page.evaluate(() => {
    const s = game.build.state, p = s.plan;
    return { head: !!s.head, status: s.check?.status, reasons: s.check?.reasons, err: s.drawErr || p?.error, pieces: p?.pieces.length || 0,
      spans: (p?.spans || []).map(q => q.span.kind[0] + q.span.n).join(','), cost: s.check?.cost.total || 0, count: game.world.track.count,
      text: document.querySelector('#build .status').innerText };
  });

  await page.evaluate(([CW, CH]) => {
    const c = document.createElement('canvas'); c.id = 'sheet'; c.width = CW * 2; c.height = CH * 3;
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;display:none;background:#000';
    document.body.append(c);
  }, [CW, CH]);
  const cell = (i, label) => page.evaluate(([i, CW, CH, label]) => {
    const src = document.getElementById('game'), g = document.getElementById('sheet').getContext('2d'), col = i % 2, row = Math.floor(i / 2);
    const f = Math.max(CW / src.width, CH / src.height), sw = CW / f, sh = CH / f;          // the whole view, filling the cell
    g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, col * CW, row * CH, CW, CH);
    const pr = document.querySelector('#build .profile');
    if (!pr.hidden) { const cv = pr.querySelector('canvas'); g.fillStyle = '#1c2226e6'; g.fillRect(col * CW, row * CH + CH - 70, 220, 70); g.drawImage(cv, col * CW + 2, row * CH + CH - 68, 216, 66); }
    g.fillStyle = '#000a'; g.fillRect(col * CW, row * CH, 330, 18);
    g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, col * CW + 5, row * CH + 13);
    g.strokeStyle = '#000'; g.strokeRect(col * CW + 0.5, row * CH + 0.5, CW - 1, CH - 1);
  }, [i, CW, CH, label]);

  // 1. tap start and end: hints, then the search, then a ghost
  await click('[data-tool="route"]');
  let s = await state();
  expect(/Tap where the line starts/.test(s.text), `Route starts with its hint (${s.text})`);
  await page.mouse.click(...await at(...spot.a)); await frames(page);
  s = await state();
  expect(/Now tap where it goes/.test(s.text), `after the start it asks for the end (${s.text})`);
  await click('[data-act="profile"]');
  await page.mouse.click(...await at(...spot.b));
  await done(); await frames(page);
  s = await state();
  expect(s.head && !s.err && s.pieces > 30 && s.status !== 'red', `a route over the mountain (${s.pieces} pieces, ${s.status} ${s.err || ''} ${JSON.stringify(s.reasons)})`);

  // 2. each preference over the same mountain
  const got = {};
  for (const [i, pref] of PREFS.entries()) {
    await click(`[data-pref="${pref}"]`); await done(); await settle(page);
    s = await state(); got[pref] = s;
    expect(s.head && !s.err, `${pref}: a route (${s.err || s.status})`);
    await cell(i, `${pref} · ${s.status} · ${s.pieces} pieces${s.spans ? ' · ' + s.spans : ''} · ${s.cost}`);
  }
  expect(got.direct.pieces <= got.ground.pieces, `Direct is no longer than Follow ground (${got.direct.pieces} vs ${got.ground.pieces})`);
  expect(got.cheapest.cost <= got.direct.cost, `Cheapest costs no more than Direct (${got.cheapest.cost} vs ${got.direct.cost})`);

  // 3. drag the line to a point beside it: it goes through there
  await click('[data-pref="cheapest"]'); await done(); await frames(page);
  // grab the ghost in its middle third, at its highest point on screen (clear of the build bar)
  const g = await page.evaluate(() => {
    const cam = game.view.cam, pts = game.build.route.piecePoints(), r = document.getElementById('game').getBoundingClientRect();
    let k = pts.length / 3 | 0;
    for (let i = k; i < pts.length * 2 / 3; i++) if (pts[i][1] < pts[k][1]) k = i;
    const q = game.build.state.plan.pieces[k];
    return { tile: [q.x, q.y], page: [r.left + pts[k][0] * r.width / cam.W, r.top + pts[k][1] * r.height / cam.H] };
  });
  const from = g.page, along = Math.abs(spot.b[0] - spot.a[0]) >= Math.abs(spot.b[1] - spot.a[1]);
  const wp = along ? [g.tile[0], g.tile[1] - 5] : [g.tile[0] - 5, g.tile[1]];
  const to = await at(...wp);
  await page.mouse.move(...from); await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(from[0] + (to[0] - from[0]) * k / 8, from[1] + (to[1] - from[1]) * k / 8);
  await page.mouse.up(); await done(); await settle(page);
  const via = await page.evaluate(([x, y]) => ({ via: game.build.route.via.length, near: game.build.state.plan?.pieces.some(q => Math.abs(q.x - x) <= 1 && Math.abs(q.y - y) <= 1) }), wp);
  expect(via.via === 1 && via.near, `the drag puts a waypoint and the line goes through it (${JSON.stringify([via, from, to])})`);
  await cell(4, `dragged through a waypoint · ${(await state()).status}`);

  // 4. a long search can be cancelled while it runs
  await page.evaluate(() => { const r = game.build.route; r.forget(); r.start = { x: 20, y: 20, ground: true }; r.goal = { x: 250, y: 300, track: false }; r.search('ground'); });
  const busy = await page.evaluate(() => ({ busy: !!game.build.route.busy, text: document.querySelector('#build .status').innerText }));
  await click('[data-act="cancel"]');
  const after = await page.evaluate(() => ({ busy: !!game.build.route.busy, head: !!game.build.state.head }));
  expect(busy.busy && /Searching/.test(busy.text) && !after.busy, `a search shows its progress and Cancel stops it (${JSON.stringify([busy, after])})`);

  // 5. the cheapest route over the mountain is built
  await page.evaluate(() => game.build.route.forget());
  await page.mouse.click(...await at(...spot.a)); await frames(page);
  await page.mouse.click(...await at(...spot.b)); await done(); await frames(page);
  s = await state();
  const before = s.count;
  await click('[data-act="build"]'); await settle(page);
  s = await state();
  expect(s.count > before + 20, `the route is built (${before} -> ${s.count})`);
  await cell(5, 'built');

  await page.evaluate(() => { document.getElementById('sheet').style.display = 'block'; });
  await page.screenshot({ path: 'shots/route.png', clip: { x: 0, y: 0, width: CW * 2, height: CH * 3 } });
}
