// The machines of the works and what stands beside the track (PLAN §78): every one at every size, movements without jumps, what is
// shown while the right step is being made, shadows of what hangs in the air, ropes and streams, the water arm and the coal chute.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { MACHINES, stepOf } = await import('../../models/machines.js');
const { partOf } = await import('../../models/parts.js');
const { MODELS } = await import('../../models/index.js');
const { PALETTE } = await import('../../models/palette.js');
const { solid } = await import('../../render/detail.js');
const { makeSprite, turnsOf } = await import('../../render/finemake.js');
const { machine, billboard, rope, stream } = await import('../../render/machines.js');
const { placePose } = await import('../../render/lineside.js');
const { pitPose, PIT } = await import('../../models/wood/pit.js');

const steps = name => MACHINES[name].phases || 1, NAMES = Object.keys(MACHINES);
const box = (s, S) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = 0; k < s.dep.length; k++) if (s.dep[k] > -Infinity) { const x = k % s.w, y = Math.floor(k / s.w); a = Math.min(a, x); c = Math.max(c, x + 1); b = Math.min(b, y); d = Math.max(d, y + 1); } return [a + s.ox, b + s.oy, c + s.ox, d + s.oy].map(v => v / S); };

test('every machine has a sprite in both turns that fills the same place at 1x and 2x, and throws a shadow', () => {
  for (const name of NAMES) for (const k of [0, 3]) { const n = stepOf(name, 0), one = makeSprite(n, k, 1), two = makeSprite(n, k, 2), a = box(one.spr, 1), b = box(two.spr, 2);
    assert.equal(turnsOf(n, 2), 4); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= 3, `${name} ${k}: ${a} and ${b}`)); assert.ok(two.ground.w, `${name}: a shadow`); }
});

test('and at 4x, with a grid that a phone can hold', () => {
  for (const name of NAMES) { const g = solid(MACHINES[name].body(4, 0), PALETTE, 4); assert.ok(g.g.length < 26e6, `${name}: ${g.g.length} cells`); assert.ok(g.g.some(v => v), name); }
  for (const name of ['mine.tub.coal', 'line.water', 'pit.top']) { const n = stepOf(name, 0), a = box(makeSprite(n, 0, 2).spr, 2), b = box(makeSprite(n, 0, 4).spr, 4); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= 1.6, `${name}: ${a} and ${b}`)); }
});

test('what moves is baked for 1x in all its steps, what stands still is not', () => {
  for (const name of NAMES) { assert.equal(!!MODELS[name], !MACHINES[name].still, name); if (MODELS[name]) assert.equal(MODELS[name].phases, steps(name)); }
  assert.equal(partOf('mine.wheel#3').turns, 4); assert.equal(partOf('nothing#1'), undefined); assert.equal(stepOf('mine.wheel', 0.999), 'mine.wheel#7'); assert.equal(stepOf('mine.wheel', -0.125), 'mine.wheel#7'); assert.equal(stepOf('mine.cage', 0.4), 'mine.cage');
});

test('from one step to the next something moves, but nothing far', () => {
  // (a tub: 0 level, 1 on the incline, tipping from 2 on, which follows on 0)
  // what goes round comes back to its first step as smoothly as it goes on
  const ROUND = ['mill.saw', 'mine.wheel', 'gantry.trolley', 'works.belt.coal', 'works.belt.iron', 'works.flame', 'works.tap', 'line.coal.run'], far = { 'line.water.arm': 3.2, 'mine.tub': 3, 'mine.tub.coal': 3, 'mine.tub.iron': 3 };
  for (const name of NAMES) { const p = steps(name); if (p < 2) continue;
    const s = Array.from({ length: p }, (_, k) => makeSprite(stepOf(name, k / p), 0, 2).spr);
    for (let k = 0; k < (ROUND.includes(name) ? p : p - 1); k++) { const a = s[name.startsWith('mine.tub') && k === 1 ? 0 : k], b = s[(k + 1) % p], A = box(a, 2), B = box(b, 2);
      A.forEach((v, i) => assert.ok(Math.abs(v - B[i]) <= (far[name] || 2.6), `${name} ${k}: ${A} and ${B}`)); assert.ok(a.w !== b.w || a.h !== b.h || a.col.some((c, i) => c !== b.col[i]), `${name} ${k} stands still`); } }
});

test('until the right step is made the nearest one shows, and before that the baked one; all are asked for, that one first', () => {
  const asked = [], made = new Map(), atlas = { sprite: (n, th, ph) => ({ baked: n, ph }), close: { part: (n, th, S, later = 0) => { asked.push([n, S, later]); return made.get(n) || null; } } }, get = (ph, vis = 4) => machine(atlas, 'mine.wheel', 0, 10, 20, 90, ph, 50, vis);
  const m = S => ({ S, spr: {}, ground: { w: 4 }, th: 0, shade: {} });
  assert.deepEqual(get(0.3).spr, { baked: 'mine.wheel', ph: 0.3 }); assert.equal(get(0.3).made, undefined); assert.equal(new Set(asked.map(a => a[0])).size, 8); assert.deepEqual([...new Set(asked.filter(a => !a[2]).map(a => a[0]))], ['mine.wheel#2']);
  made.set('mine.wheel#7', m(2)); assert.equal(get(0).fine, made.get('mine.wheel#7').spr); made.set('mine.wheel#4', m(2)); assert.equal(get(0.4).fine, made.get('mine.wheel#4').spr);
  made.set('mine.wheel#3', m(4)); assert.equal(get(0.4).made, made.get('mine.wheel#3')); assert.equal(get(0.4, 1).cast, undefined, 'at 1x the baked one');
  // its shadow falls 50 lower, as far along as the sun is low
  const c = get(0.4).cast, straight = machine(atlas, 'mine.wheel', 0, 10, 20, 90, 0.4, 0, 4).cast; assert.equal(c.Z, 40); assert.deepEqual([straight.X, straight.Y, straight.Z], [10, 20, 90]); assert.ok(c.X > 10 && Math.hypot(c.X - 10, c.Y - 20) < 60);
  assert.equal(machine(atlas, 'mine.wheel', 0, 10, 20, 90, 0.4, null, 4).cast, null);
});

test('ropes and streams are as long as they should be at every size, and go round without a jump', () => {
  for (const S of [1, 2, 4]) { const r = rope(12)(S); assert.equal(r.h, 12 * S); assert.equal(r.dep[r.w * (r.h - 1)] * S, 0.5);
    for (const kind of ['coal', 'iron', 'water']) { const a = stream(kind, 16, 0)(S), b = stream(kind, 16, 1)(S), c = stream(kind, 16, 0.5)(S); assert.equal(a.h, 16 * S); assert.deepEqual(a.col, b.col); assert.notDeepEqual(a.col, c.col);
      // half a round further it is half a loop (4 units) lower
      for (let y = 0; y < 12 * S; y++) for (let x = 0; x < a.w; x++) assert.equal(a.col[y * a.w + x], c.col[(y + 4 * S) * a.w + x], `${kind} ${S}`); } }
  const b = billboard(rope(5), 1, 2, 3, 4); assert.equal(b.spr.h, 5); assert.equal(b.made.spr.h, 20); assert.equal(billboard(rope(5), 1, 2, 3, 2).fine.h, 10); assert.equal(billboard(rope(5), 1, 2, 3, 1).fine, undefined);
});

test('the arm and the chute swing out and back without a jump, and run only when they are out', () => {
  const o = { id: 3, type: 'water', by: 1, from: 100, to: 180 }, tr = { work: 'water', served: 3 }, world = { trains: { list: new Map([[1, tr]]) } }; let last = placePose(world, o, 99); assert.equal(last.out, 0); let ran = 0;
  for (let t = 99; t <= 181; t += 0.25) { const p = placePose(world, o, t); assert.ok(Math.abs(p.out - last.out) < 0.05, `${t}`); if (p.run) { ran++; assert.equal(p.out, 1); } last = p; }
  assert.equal(last.out, 0); assert.ok(ran > 200); tr.work = null; assert.equal(placePose(world, o, 140).out, 0);
});

test('the sawyers stay on the log and in the pit', () => { for (let p = 0.11; p < 0.88; p += 0.01) { const s = pitPose(p).saw; if (s) assert.ok(Math.abs(s[0]) + 2.5 <= PIT.half, `${p}: ${s[0]}`); } });
