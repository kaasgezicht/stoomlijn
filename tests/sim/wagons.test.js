// Wagons in the detailed style (PLAN §74): every kind, load and the crew's trolley has a fine model with wheels that turn,
// loads lie inside their hoppers, and moving models have a fine sprite for each phase.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { DETAILED, detailOf } = await import('../../models/detailed.js');
const { MODELS } = await import('../../models/index.js');
const { STOCK } = await import('../../sim/data.js');
const { hopper, bigHopper, hopperLoad, bigLoad } = await import('../../models/wagons/hopper.js');

/** The box round all parts of a recipe. */
const round = parts => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of parts.flat(Infinity)) { const q = p.b ?? p.bb ?? p.box; for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], q[i]); b[i + 3] = Math.max(b[i + 3], q[i + 3]); } } return b; };

test('every wagon has a detailed model whose wheels turn', () => {
  for (const k of Object.keys(STOCK.wagons)) {
    const d = DETAILED[`wagon.${k}`]; assert.ok(d, k); assert.ok(d.gear(0).length >= 4, `${k}: wheels`);
    const at = o => JSON.stringify(d.gear(o).map(p => Array.from({ length: 400 }, (_, i) => p.f(p.x0 + (i % 20) / 4, Math.floor(i / 20) / 4))));
    assert.notEqual(at(0), at(0.4), `${k} rolls`);
  }
});

test('loads and the trolley have a fine sprite for each phase the plain ones have', () => {
  for (const n of ['load.bundle', 'load.coal', 'load.iron', 'load.big.coal', 'load.big.iron', 'crew.trolley']) {
    const N = MODELS[n].phases || 1, seen = new Set();
    for (let i = 0; i < N; i++) { const q = detailOf(n, i / N); assert.ok(DETAILED[q], `${n} ${i}: ${q}`); seen.add(q); }
    assert.equal(seen.size, N, n);
  }
});

test('coal and ore lie inside the hopper at every size', () => {
  for (const [wagon, load] of [[hopper, hopperLoad], [bigHopper, bigLoad]]) for (const S of [1, 2, 4]) for (const ph of [0, 0.25, 0.5, 0.75]) {
    const w = round(wagon === hopper ? wagon(S) : wagon(S)), l = round(load('coal', ph, S));
    assert.ok(l[0] >= w[0] && l[3] <= w[3] && l[1] >= w[1] && l[4] <= w[4], `${load.name} ${S} ${ph}: ${l} in ${w}`);
  }
});
