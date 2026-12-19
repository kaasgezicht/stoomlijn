import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { World, kmhToTilesPerStep } from '../../sim/world.js';

test('the same seed gives the same world after many steps', () => {
  const a = new World('x'), b = new World('x');
  for (let i = 0; i < 5000; i++) { a.step(); b.step(); }
  assert.equal(a.hash(), b.hash());
  assert.notEqual(a.hash(), new World('y').hash());
});

test('60 km/h is about one tile per second', () => {
  assert.ok(Math.abs(kmhToTilesPerStep(60) * 10 - 1.04) < 0.01);
});

test('the marker loops and keeps prevD just behind d', () => {
  const w = new World('m');
  for (let i = 0; i < 2000; i++) {
    w.step();
    const m = w.marker;
    assert.ok(m.d >= 0 && m.d < m.loop);
    assert.ok(Math.abs(m.d - m.prevD - kmhToTilesPerStep(60)) < 1e-9);
  }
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
