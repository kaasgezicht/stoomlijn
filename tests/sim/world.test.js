import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACE } from '../../sim/clock.js';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { World, kmhToTilesPerStep } from '../../sim/world.js';

test('the same seed gives the same world after many steps', () => {
  const a = new World('x', { size: 32 }), b = new World('x', { size: 32 });
  for (let i = 0; i < 5000; i++) { a.step(); b.step(); }
  assert.equal(a.hash(), b.hash());
  assert.notEqual(a.hash(), new World('y', { size: 32 }).hash());
});

test('60 km/h is about four tiles per second', () => {
  assert.ok(Math.abs(kmhToTilesPerStep(60) * 10 - 1.04 * PACE) < 0.04);
});

test('the world has a map of the asked size', () => {
  const w = new World('m', { size: 64 });
  assert.equal(w.map.w, 64);
  assert.equal(w.snapshot().size, 64);
});

test('sim/ never uses Math.random, Date or performance (determinism)', () => {
  const files = [];
  const walk = d => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : n.endsWith('.js') && files.push(p); } };
  walk(new URL('../../sim', import.meta.url).pathname);
  for (const f of files) {
    const src = readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!/Math\.random|Date\.now|new Date|performance\./.test(src), `${f} uses real randomness or time`);
  }
});
