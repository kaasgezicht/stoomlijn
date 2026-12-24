// People, animals and signals in the detailed style (PLAN §89): everyone has a sprite at 2x and 4x as large as the 1x one, in the same
// clothes, what shows until it is made, arms and lamps, rabbits off the fields, the size of the "+£".
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { LIFE, KINDS, WALK, RISE } = await import('../../models/life/index.js');
const { dressOf } = await import('../../models/life/people.js');
const { PEOPLE_COLOURS } = await import('../../models/scenery/people.js');
const { MODELS } = await import('../../models/index.js');
const { PALETTE } = await import('../../models/palette.js');
const { build, render } = await import('../../render/voxel.js');
const { makeSprite, turnsOf } = await import('../../render/finemake.js');
const { SPR, figure, popSize } = await import('../../render/people.js');
const { someone, semaphoreAt } = await import('../../render/life.js');
const { animalAt, herds } = await import('../../render/animals.js');
const { TileMap, GROUND } = await import('../../sim/map.js');

const box = (s, S) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = 0; k < s.dep.length; k++) if (s.dep[k] > -Infinity) { const x = k % s.w, y = Math.floor(k / s.w); a = Math.min(a, x); c = Math.max(c, x + 1); b = Math.min(b, y); d = Math.max(d, y + 1); } return [a + s.ox, b + s.oy, c + s.ox, d + s.oy].map(v => v / S); };
const near = (a, b, off, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= off, `${what}: ${a} and ${b}`));

test('every person is as tall as their pixel art, at 2x and 4x, standing and walking, and throws a shadow', () => {
  assert.equal(Object.keys(LIFE).filter(n => n.startsWith('folk')).length, KINDS * (1 + WALK));
  for (let k = 0; k < KINDS; k++) { const one = box(SPR[k].stand[0], 1), n = `folk.${k}`, two = makeSprite(n, k % 4, 2), four = makeSprite(n, k % 4, 4); assert.equal(turnsOf(n, 4), 4); assert.ok(two.ground.w && two.ground.on.some(v => v)); near(box(two.spr, 2), box(four.spr, 4), 1, n); const b = box(four.spr, 4); assert.ok(Math.abs(b[1] - one[1]) < 2.2 && Math.abs(b[2] - b[0] - 6) < 2, `${n}: ${b}, 1x ${one}`); }
  for (let i = 0; i < WALK; i++) { const a = makeSprite(`folk.4#${i}`, 0, 4).spr, b = makeSprite(`folk.4#${(i + 1) % WALK}`, 0, 4).spr; assert.ok(a.w !== b.w || a.h !== b.h || a.col.some((c, q) => c !== b.col[q]), 'each step differs'); }
});

test('they wear the colours of their pixel art', () => {
  const mean = c => [c & 255, (c >> 8) & 255, (c >> 16) & 255], far = (m, hex) => { const n = parseInt(hex.slice(1), 16), p = [n >> 16, (n >> 8) & 255, n & 255]; return Math.min(...PALETTE.MAT[PALETTE.MI[m]].r.map(c => Math.max(...mean(c).map((v, i) => Math.abs(v - p[i]))))); };
  for (const [list, name] of [['coat', 'coat'], ['dress', 'dress'], ['hat', 'hat'], ['flower', 'flower'], ['trousers', 'trousers']]) PEOPLE_COLOURS[list].forEach((c, i) => assert.ok(far(`${name}${i}`, c) < 26, `${name}${i} ${c}`));
  const all = Array.from({ length: KINDS }, (_, k) => dressOf(k)); assert.ok(all.filter(d => d.lady).length > 6 && all.filter(d => !d.lady).length > 6);
});

test('animals fill the place of their pixel art, a signal that of its small one, its arm rises and its lamp turns green', () => {
  for (const [kind, w] of [['sheep.stand', 16], ['rabbit.sit', 10], ['duck.swim', 10]]) { const b = box(makeSprite(kind, 7, 4).spr, 4); assert.ok(Math.abs(b[2] - b[0] - w) < 2, `${kind}: ${b}`); assert.equal(turnsOf(kind, 2), 8); near(box(makeSprite(kind, 7, 2).spr, 2), b, 1, kind); }
  const has = (s, m) => { const r = new Set(PALETTE.MAT[PALETTE.MI[m]].r); return s.col.some(c => r.has(c)); };
  for (const kind of ['block', 'path', 'oneway']) for (const k of [0, 2, 5, 7]) {
    near(box(makeSprite(`signal.${kind}#0`, k, 4).spr, 4), box(render(build(MODELS[`signal.${kind}`].recipe(0), PALETTE), k * Math.PI / 4, PALETTE), 1), 3.2, `${kind} ${k}`);
    for (const S of [2, 4]) { const stop = makeSprite(`signal.${kind}#0`, k, S).spr, go = makeSprite(`signal.${kind}#${RISE - 1}`, k, S).spr; assert.ok(has(stop, 'siglit') && !has(stop, 'siggreen'), `${kind} ${k} ${S}: red at stop`); assert.ok(has(go, 'siggreen') && !has(go, 'siglit'), `${kind} ${k} ${S}: green at go`); }
  }
});

test('until the right sprite is made another shows: a walker standing, the arm at its other end, then the 1x one', () => {
  const asked = [], made = new Map(), close = { part: (n, th, S, later = 0) => { asked.push([n, S, later]); return made.get(n) || null; } }, m = S => ({ S, spr: {}, ground: { w: 4 } }), p = figure(3, 0, -0.1);
  assert.equal(p.spr, SPR[3].step[0]); assert.equal(someone(close, p, 1, 2, 3, 1).spr, p.spr); assert.equal(asked.length, 0, 'at 1x nothing is asked for'); assert.equal(someone(close, p, 1, 2, 3, 4).made, undefined); assert.deepEqual(asked.map(a => a[0]), ['folk.3#3', 'folk.3']);
  made.set('folk.3', m(2)); assert.equal(someone(close, p, 1, 2, 3, 4).fine, made.get('folk.3').spr); made.set('folk.3#3', m(4)); const s = someone(close, p, 1, 2, 3, 4); assert.equal(s.made.spr, made.get('folk.3#3').spr); assert.equal(s.cast.ground, made.get('folk.3#3').ground);
  const atlas = { close, sprite: (n, th, ph) => ({ n, ph }) }; assert.deepEqual(semaphoreAt(atlas, 'path', 0, 1, 0, 0, 0, 1).spr, { n: 'signal.path', ph: 0.8 }); made.set('signal.path#0', m(4)); assert.equal(semaphoreAt(atlas, 'path', 0, 1, 0, 0, 0, 4).made.spr, made.get('signal.path#0').spr);
});

test('rabbits keep to meadows: no field, farm, water or yard under them, and there are still some', () => {
  const bare = (more = {}) => { const m = new TileMap(64, 64); m.heights.fill(3); m.setSites([], { villages: [{ x: 24, y: 24, w: 10, h: 10, cx: 29, cy: 29 }], industries: [], farms: [], pastures: [], ponds: [], ...more }); return m; };
  const zone = m => herds(m).find(a => a.kind === 'rabbit')?.zone.map(v => v / 16), first = zone(bare()); assert.ok(first);
  // whatever lies where they would sit, they sit on another side of the village
  const [x, y] = first, clear = z => z && (z[0] !== x || z[1] !== y); assert.ok(clear(zone(bare({ farms: [{ x: x + 3, y: y + 3, w: 9, h: 9 }] }))), 'a farm');
  for (const g of ['wheat', 'plough', 'water', 'yard']) { const m = bare(); m.setGround(x + 4, y + 4, GROUND[g]); assert.ok(clear(zone(m)), g); }
  assert.equal(zone(bare({ farms: [{ x: 10, y: 10, w: 44, h: 44 }] })), undefined, 'nowhere left: none');
  for (const kind of ['sheep', 'rabbit', 'duck']) for (let t = 0; t < 60; t += 0.31) assert.ok(LIFE[animalAt({ kind, id: 5, zone: [0, 0, 80, 80], ph: 0.3 }, t).name], kind);
});

test('the "+£" grows with the view to 1x and hardly after', () => { assert.deepEqual([0.25, 0.5, 1, 2, 4].map(popSize), [2, 2, 3, 3, 4]); });
