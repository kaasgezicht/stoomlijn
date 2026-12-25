// The weather (PLAN §94): sim/weather.js, and what draws it: fog, clouds, dull light, wind in the trees.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weatherAt, kindOf, looksOf, coldAt, SPELL, SPELLS, KINDS, NONE } from '../../sim/weather.js';
import { TICKS_PER_YEAR, TICKS_PER_MONTH, lightHour } from '../../sim/clock.js';
import { coverAt } from '../../render/snow.js';
import { stageOf } from '../../render/season.js';
import { Light, lightAt, dulled } from '../../render/light.js';
import { Fog, DEEP } from '../../render/fog.js';
import { Frame } from '../../render/frame.js';
import { readFileSync } from 'node:fs';
import { even } from '../../render/voxel.js';
import { shadeOf } from '../../render/skyfall.js';
import { Steam } from '../../render/steam.js';
import { crowns, stir } from '../../render/stir.js';
import { C } from '../../render/voxel.js';

globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const FIELDS = ['cloud', 'dull', 'rain', 'snow', 'fog', 'wind'], YEARS = 40;

test('the same map and step give the same weather, another map another; it never jumps and stays within 0..1', () => {
  let differ = 0; for (let t = 0; t < TICKS_PER_YEAR; t += 137) { assert.deepEqual(weatherAt('a', t), weatherAt('a', t)); if (weatherAt('a', t).kind !== weatherAt('b', t).kind) differ++; } assert.ok(differ > 40);
  let was = weatherAt('a', 0); for (let t = 5; t < TICKS_PER_YEAR * 2; t += 5) { const w = weatherAt('a', t); for (const k of FIELDS) { assert.ok(w[k] >= 0 && w[k] <= 1, `${k} ${w[k]}`); assert.ok(Math.abs(w[k] - was[k]) < 0.05, `${k} jumps at ${t}`); } was = w; }
});

test('a game begins with a fair month; every kind comes, fair the most and rain at most a third of the time; the look of a kind is that kind', () => {
  const n = Object.fromEntries(KINDS.map(k => [k, 0])); for (const s of ['a', 'b', 'stoomlijn']) { for (let i = 0; i < 3; i++) assert.equal(kindOf(s, i), 'fair'); for (let i = 0; i < SPELLS * YEARS; i++) n[kindOf(s, i)]++; }
  const all = SPELLS * YEARS * 3; for (const k of KINDS) assert.ok(n[k] > all * 0.03, `${k}: ${n[k]}`); assert.ok(n.fair > all * 0.4 && n.rain < all / 3, JSON.stringify(n));
  for (const k of ['rain', 'snow', 'fog']) for (const o of KINDS) assert.equal(looksOf(o)[k] > 0, o === k);
});

test('snow falls only while it lies or is on its way, never together with rain in the cold; it falls whenever the land turns whiter', () => {
  for (const s of ['a', 'b', 'c']) for (let t = 0; t < TICKS_PER_YEAR * 6; t += 50) {
    const w = weatherAt(s, t), soon = coverAt(stageOf(t)) || coverAt(stageOf(t + SPELL * 1.3)); if (w.snow > 0) assert.ok(soon, `snow at ${t / TICKS_PER_MONTH}`); if (coldAt(t) && t % SPELL < SPELL * 0.7) assert.equal(w.rain, 0);
  }
  for (const s of ['a', 'b', 'c']) for (const m of [9, 9.5, 10]) assert.ok([-0.15, -0.1, 0.05].some(d => weatherAt(s, (12 + m + d) * TICKS_PER_MONTH).snow > 0.2), `it snows about month ${m}`);
});

test('fog comes by night and in the morning, and is gone at noon', () => {
  let seen = 0; for (const s of ['a', 'b', 'c']) for (let t = 0; t < TICKS_PER_YEAR * 5; t += 40) { const w = weatherAt(s, t), h = lightHour(t); if (w.fog > 0.3) { seen++; assert.ok(h < 8.1 || h > 21, `fog at ${h}`); } } assert.ok(seen > 50);
});

test('a dull sky dims by day too, all colours of it a little; what shines stays; without it there is nothing to do by day', () => {
  const L = new Light(), grass = C('#6aa846'), f = new Frame(24, 24), run = (h, d) => { f.clear(grass, 0); const s = L.under(h, d); L.grade(f, s, 0, 0, 0); return f.FB[300]; };
  assert.equal(L.under(12, 0), -1); assert.equal(L.under(null, 0), -1); assert.equal(run(12, 0), grass); assert.ok(L.under(null, 0.6) > 0);
  const g = c => c >>> 8 & 255, half = run(12, 0.5), full = run(12, 1); assert.ok(g(half) < g(grass) && g(full) < g(half) && g(full) > g(grass) * 0.6); assert.equal(run(12, 0), grass);
  for (let h = 0; h < 24; h++) for (const [i, v] of dulled(lightAt(h), 1).entries()) assert.ok(v > 0.2 && v <= lightAt(h)[i]);
});

test('fog hides the low land, leaves what stands high clear, touches nothing without a depth, and needs no more than its colour', () => {
  const map = { w: 64, h: 64, corner: () => 4, onChange() {} }, fog = new Fog(map), f = new Frame(64, 64), green = C('#6aa846'), ox = -32, oy = 480, white = [230, 230, 230];
  const at = Z => { for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { f.FB[y * 64 + x] = green; f.FD[y * 64 + x] = 2 * (y + 0.5 + oy) + 3 * Z; } fog.draw(f, 1, ox, oy, 1, white, 0); return f.FB.reduce((n, c) => n + (c & 255), 0) / 4096; };
  const bare = green & 255, low = at(32), mid = at(32 + DEEP / 2), high = at(32 + DEEP * 2); assert.ok(low > mid + 15 && mid > high + 15, `${low} ${mid} ${high}`); assert.ok(high < bare + 25);
  f.clear(0, -Infinity); fog.draw(f, 1, ox, oy, 1, white, 0); assert.ok(f.FB.every(c => c === 0));
});

test('a device that stays slow in fog gets a plain veil, not one that stumbles once or is slow without fog', () => {
  const fog = new Fog({ onChange() {} }), run = (fps, much, s) => { for (let i = 0; i < s * 20; i++) fog.pace(fps, 0.05, much); return !!fog.flat; };
  assert.equal(run(20, 0, 9), false); assert.equal(run(25, 1, 2), false); assert.equal(run(60, 1, 1), false); assert.equal(run(25, 1, 2), false); assert.equal(run(60, 1, 1), false); assert.equal(run(25, 1, 4), true);
});

test('the shadows of clouds cover a part of the land and come again without a seam', () => {
  let n = 0; for (let y = 0; y < 512; y += 3) for (let x = 0; x < 1024; x += 5) if (shadeOf(x, y) > 0.1) n++; const part = n / (171 * 205); assert.ok(part > 0.2 && part < 0.5, `${part}`);
  let far = 0; for (let y = 0; y < 512; y++) far = Math.max(far, Math.abs(shadeOf(1023, y) - shadeOf(0, y))); for (let x = 0; x < 1024; x++) far = Math.max(far, Math.abs(shadeOf(x, 511) - shadeOf(x, 0))); assert.ok(far <= 0.15, `${far}`);
});

test('only crowns stir, more in more wind, and never with a colour that is not theirs', () => {
  const W = 40, under = new Float32Array(1600).fill(100), layer = new Float32Array(1600).fill(-Infinity), now = under.slice(), FB = new Uint32Array(1600).fill(1);
  for (let y = 5; y < 35; y++) for (let x = 8; x < 32; x++) { const k = y * W + x; layer[k] = now[k] = 100 + (35 - y) * 3; FB[k] = 100 + x; } now[20 * W + 20] = 999; FB[20 * W + 20] = 7;      // something stands before it
  const c = crowns(under, layer, now, W, 2), count = wind => { let n = 0; for (let t = 0; t < 5; t++) { const o = FB.slice(); stir(o, W, c, 0, 0, 2, wind, t); o.forEach((v, k) => { if (v !== FB[k]) { n++; assert.equal(v, FB[k] - 1); assert.ok(k / W < 26); } }); assert.equal(o[20 * W + 20], 7); } return n; };
  assert.ok(c.n > 300); const calm = count(0.2), storm = count(1); assert.ok(storm > calm && storm > 100, `${calm} ${storm}`); assert.equal(NONE.rain, 0);
});

test('a train whistles with steam as it leaves a station, shortly when it turned round, and when the player asks', () => {
  const s = new Steam(), t = { id: 3, v: 0, wait: 5, turn: 0 }, w = { tick: 1, trains: { list: new Map([[3, t]]) } }, step = o => { Object.assign(t, o); w.tick++; s.watch(w); };
  s.watch(w); step({ wait: 2 }); assert.equal(s.toots.length, 0); step({ wait: 0 }); assert.equal(s.toots.length, 1); step({ v: 1 }); assert.equal(s.toots.length, 1);
  step({ turn: 4 }); step({ turn: 0 }); assert.equal(s.toots.length, 2); assert.ok(s.toots[1].left < s.toots[0].left); s.toot(3); assert.equal(s.toots.length, 3);
});

test('dots over whole pictures make no lines: every row and column of the pattern has the same share at each tone', () => {
  const at = (f, t) => [0, 1, 2, 3].map(i => [0, 1, 2, 3].filter(j => f(i, j) < t).length); assert.equal(new Set(Array.from({ length: 16 }, (_, i) => even(i & 3, i >> 2))).size, 16);
  for (let k = 1; k < 16; k++) for (const f of [(y, x) => even(x, y), (x, y) => even(x, y)]) { const n = at(f, k / 16); assert.ok(Math.max(...n) - Math.min(...n) <= 1, `tone ${k}: ${n}`); }
  const src = readFileSync(new URL('../../render/sunlight/shaders.js', import.meta.url), 'utf8').match(/EVEN\[16\] = int\[\]\(([^)]*)\)/)[1].split(',').map(Number); assert.deepEqual(src, Array.from({ length: 16 }, (_, i) => Math.floor(even(i & 3, i >> 2) * 16)), 'the same in the shader');
});
