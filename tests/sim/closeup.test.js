// The closest zoom (PLAN §69): the running gear as a real linkage, live parts drawn into a frame, sprites made and kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { linkage, liveGear, measures } = await import('../../models/locos/gear.js');
const { GEAR } = await import('../../models/locos/dr01.js');
const { TENDER_GEAR } = await import('../../models/locos/dr01tender.js');
const { Frame } = await import('../../render/frame.js');
const { drawLive } = await import('../../render/live.js');
const { FineSprites } = await import('../../render/finesprites.js');
const { HEADINGS, headingOf, makeSprite, bytesOf } = await import('../../render/finemake.js');
const { FineTrack } = await import('../../render/finetrack.js');
const { TRACK_LIT } = await import('../../render/track.js');
const { PALETTE } = await import('../../models/palette.js');
const { TileMap } = await import('../../sim/map.js');
const { Track } = await import('../../sim/track/track.js');
const { layPath } = await import('../../sim/track/lay.js');
const { renderChunk } = await import('../../render/terrain.js');
const { Camera, CLOSE } = await import('../../render/camera.js');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('the valve gear is a linkage: every rod keeps its length, all round the wheel, and nothing jumps', () => {
  const m = measures(GEAR); let last = null, far = 0;
  for (let i = 0; i <= 360; i++) {
    const k = linkage(GEAR, i * Math.PI / 180), near = (a, b, t) => assert.ok(Math.abs(a - b) < 0.01, `${t} at ${i}: ${a} for ${b}`);
    near(dist(k.pin, k.cross), m.L, 'connecting rod'); near(dist(k.ecc, k.tail), m.rodE, 'eccentric rod'); near(dist(k.die, k.top), m.bar, 'radius rod'); near(dist(k.arm, k.foot), m.union, 'union link'); near(dist(k.top, k.foot), m.up + m.drop, 'lever');
    assert.ok(Math.abs(k.tilt) < 0.7 && Math.abs(k.lean) < 0.6, 'swings within reason');
    if (last) for (const q of ['pin', 'ecc', 'cross', 'tail', 'die', 'top', 'valve', 'foot']) far = Math.max(far, dist(k[q], last[q]));
    last = k;
  }
  assert.ok(far < 0.06, `a degree moves no pin more than ${far}`);
  const at = a => linkage(GEAR, a).valve[0]; assert.ok(at(Math.PI / 4) > at(0) && at(Math.PI / 4) > at(Math.PI / 2), 'the valve is ahead of the piston');
});

test('live parts: hidden behind what is nearer, moved a little by a little turn, whole again after one', () => {
  const pic = (d, depth = -Infinity) => { const f = new Frame(240, 200); f.clear(0, depth); drawLive(f, liveGear(GEAR, d), 0, 110, 90, 0, 4, PALETTE); return f.FB.slice(); }, off = (a, b) => a.reduce((n, c, i) => n + (c !== b[i]), 0), all = 2 * Math.PI * GEAR.R;
  const a = pic(0); assert.ok(off(a, new Uint32Array(a.length)) > 3000); assert.ok(off(a, pic(0, 1e6)) > 3000 && pic(0, 1e6).every(c => c === 0), 'all hidden');
  assert.ok(off(a, pic(0.05)) < off(a, pic(0.8)), 'a little, then more'); const small = { ...GEAR, small: [] }, turn = d => { const f = new Frame(240, 200); f.clear(0); drawLive(f, liveGear(small, d), 0, 110, 90, 0, 4, PALETTE); return f.FB.slice(); };
  assert.ok(off(turn(0), turn(all)) < 40, 'back where it was'); assert.ok(liveGear(TENDER_GEAR, 1).length === 16, 'eight wheels, each a rim and its spokes');
});

test('sprites are made for the headings needed, the nearest shows meanwhile, the cache keeps to its budget', () => {
  const sent = [], w = { postMessage: m => sent.push(m) }, f = new FineSprites({ worker: w, budgetMB: 1 }), tell = data => w.onmessage({ data });
  assert.equal(f.get('loco.tank', 0), null, 'no recipe'); assert.equal(f.get('loco.express', 0), null); tell({ ready: true }); assert.deepEqual([sent[0].name, sent[0].k], ['loco.express', 0], 'the one in view first');
  const made = k => ({ spr: { w: 200, h: 200 }, ground: { on: { length: 10 } }, shade: { on: { length: 10 } }, k }), done = () => { const m = sent.at(-1); tell({ name: m.name, k: m.k, S: m.S, made: made(m.k), ms: 5 }); };
  done(); assert.equal(f.get('loco.express', 0).k, 0); assert.equal(f.get('loco.express', 2 * 2 * Math.PI / HEADINGS).k, 0, 'the nearest one'); assert.equal(f.get('loco.express', 1), null, 'too far off');
  for (let i = 0; i < 40; i++) { f.frame(); f.get('loco.express', i * 0.3); if (f.busy) done(); } assert.ok(f.bytes <= 1048576 * 1.4 && f.made.size >= 1, `${f.bytes}`);
  f.frame(); f.frame(); f.frame(); f.frame(); assert.equal(f.want.size, 0, 'what is no longer in view is not made'); assert.equal(headingOf(-Math.PI / 2), HEADINGS * 3 / 4);
});

test('at 2x the same cache keeps sprites of half the size at half as many headings', () => {
  const sent = [], w = { postMessage: m => sent.push(m) }, f = new FineSprites({ worker: w }), tell = data => w.onmessage({ data }); assert.equal(f.get('loco.express', 0.3, 2), null); tell({ ready: true });
  const q = sent[0], m = makeSprite(q.name, q.k, q.S); assert.deepEqual([q.S, q.k], [2, headingOf(0.3, HEADINGS / 2)]); tell({ ...q, made: m, ms: 5 });
  const s = f.get('loco.express', 0.3, 2).spr; assert.ok(s === m.spr && Math.abs(s.th - 0.3) < 0.05 && s.shade.on.length && s.w < 110 && bytesOf(m) < 120000); assert.equal(f.peek('loco.express', 0.3), null, 'not at 4x'); assert.ok(![...f.want.values()].some(o => o.S === 4), 'a look asks for nothing');
});

test('a made sprite: body, shadow and shade on the gear', () => {
  const m = makeSprite('tender.express', 3); assert.ok(m.spr.w > 90 && m.spr.h > 60 && bytesOf(m) < 700000); assert.ok(m.ground.on.includes(1) && m.shade.on.includes(1) && m.shade.on.includes(0));
});

test('finer track lies where the coarser one does, and only there', () => {
  const m = new TileMap(64, 64); for (let y = 0; y <= 64; y++) for (let x = 0; x <= 64; x++) m.setCorner(x, y, 2);
  m.track = new Track(m); layPath(m.track, { x: 2, y: 8, side: 2, h: 0, z: 8 }, '6S R 3S');
  const im = renderChunk(m.chunkData(0, 0)), a = new Frame(im.w, im.h), f = new Frame(im.w * 4, im.h * 4); a.FB.set(im.col); a.FD.set(im.dep); f.enlarge(a, 4);
  const was = f.FB.slice(), T = new FineTrack(m); let n = 0; do { f.enlarge(a, 4); n++; } while (T.draw(f, 4, im.x, im.y, [[0, 0]]) && n < 9);
  let out = 0, left = 0, all = 0; for (let k = 0; k < was.length; k++) { const on = was[k] >>> 24 === TRACK_LIT || was[k] >>> 24 === 0xfd; if (on) { all++; if (f.FB[k] === was[k]) left++; } else if (f.FB[k] !== was[k]) out++; }
  assert.ok(all > 20000 && left < all * 0.05 && out < all * 0.02, JSON.stringify({ all, left, out, n }));
});

test('4x is one step closer than 2x; the view rests on whole pixels of the screen', () => {
  const c = new Camera(new TileMap(128, 128), 391, 730); c.lookAtTile(60, 60, 0); c.step(-1); for (let i = 0; i < 60; i++) c.update(0.016, { left: 0, right: 0, up: 0, down: 0 });
  assert.deepEqual([c.zoom, c.vis, c.z.name, c.zooming], [CLOSE, 4, '4x', false]); c.step(-1); assert.equal(c.zoom, CLOSE);
  c.x += 0.3; const r = c.frameRect(); for (const v of r.src.slice(0, 2)) assert.equal(v * 4 % 1, 0); assert.ok(r.src[0] + r.src[2] <= r.fw && r.src[1] + r.src[3] <= r.fh);
});
