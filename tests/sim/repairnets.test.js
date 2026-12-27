// Repair engines among many trains (S3, PLAN §118.5): on big random networks with worn track everywhere nothing touches, no repair engine makes a circle
// of trains that wait for each other, and the track gets mended.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK } from '../../sim/data.js';
import { findWay } from '../../sim/rail/wayfind.js';
import { flatWorld, bigNetwork, touching } from './layouts.js';

const W = 224, H = 128, STEPS = 24000;
for (const [seed, signals, most] of [[1, '', 8], [5, 'path', 12], [10, 'path', 8]]) test(`four repair engines among ${most} trains (network ${seed}${signals && `, ${signals} signals`})`, () => {
  const w = flatWorld('b' + seed, W, H), net = bigNetwork(w, seed, { W, H, signals }), crews = []; let circles = 0;
  for (let i = 0; i < STEPS; i++) {
    if (i % 100 === 0 && w.trains.list.size - crews.length < most) net.add();
    if (crews.length < 4 && i % 370 === 360) { const t = w.trains.buy(net.depots[(i / 10 * 7) % net.depots.length | 0], 'crane', []); if (t.id) crews.push(t); }
    if (i % 2000 === 1900) {
      const ks = [...w.graph.at.keys()]; for (let j = 0; j < 30; j++) { const at = (j * 7919 + i * 31) % (ks.length - 12); for (let k = 0; k < 8; k++) w.wear.set(ks[at + k], TRACK.life * 0.6); }
      for (const c of crews) for (const k of w.wear.tonnes.keys()) { if (c.job.size >= 25) break; if (w.wear.of(k) < 0.5 || w.repair.by(k)) continue; const p = k % 12, t = (k - p) / 12; if (findWay(w, c, [{ x: t % W, y: Math.floor(t / W), p }], { turn: true })) w.repair.add(c, k); }
    }
    w.step(); if (i % 100 === 0) { assert.deepEqual(touching(w), [], `at ${i}`); if (w.stuck.list.some(q => q.kind === 'circle')) circles++; }
  }
  assert.equal(crews.length, 4); assert.equal(circles, 0, 'nobody waits in a circle'); assert.ok(w.office.mended > 300, `${w.office.mended} pieces mended`);
});
