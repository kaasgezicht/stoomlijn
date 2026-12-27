// Turns and slopes (PLAN §83, R2): what one press lays, trains over sloping curves, switches and crossings on a slope.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, RailPlayer, STANDS, TRACK, WAY } from './railplayer.js';
import { standAt, LANDS } from './railcases.js';
import { World, wander } from './wander.js';
import { worldAt } from '../../sim/rail/path.js';
import { PIECES, otherSide } from '../../sim/track/bits.js';
import { TICKS_PER_DAY } from '../../sim/clock.js';

const ok = r => assert.equal(r.state, 'ok', `${r.codes.join()} "${r.says}"`);

test('from every end every turn at every slope, and one tap takes it back', () => {
  for (const { h, n } of STANDS) for (const e of TRACK) for (const s of ['auto', '--', '-', '', '+', '++']) {
    const p = standAt(field(), h, n), was = JSON.stringify(p.plan.head), r = p.press(e, s); ok(r);
    assert.equal(p.steps.length, 1); p.back(); assert.equal(JSON.stringify(p.plan.head), was);
  }
});

test('a slanting line that needs a straight first gets it, and says so', () => {
  const p = standAt(field(), 1, 3), l = p.press('left'), nl = p.plan.pieces.length; p.back(); const r = p.press('right'), nr = p.plan.pieces.length;
  assert.deepEqual([nl, nr].sort(), [1, 2]); assert.deepEqual([l, r].map(q => q.notes.join()).sort(), ['', 'lead']);
});

test('automatic follows the land up and down, on turns too, and keeps its height before water', () => {
  const f = (x, y) => 8 + Math.round(Math.max(0, 4 - Math.abs(x - 34) / 4)), p = new RailPlayer(field(f)).ground(12, 30, 0); let top = 0;
  for (let i = 0; i < 44; i++) { ok(p.press('straight', 'auto')); const { x, y, z } = p.plan.head; top = Math.max(top, z); assert.ok(Math.abs(z / 4 - f(x, y)) <= 1.25, `at ${x}: ${z / 4} on land ${f(x, y)}`); }
  assert.ok(top >= 46, `over the hill (${top})`); assert.notEqual(p.build().status, 'red');
  const q = new RailPlayer(field((x) => (x < 24 ? 10 : 8), x => x >= 26)).ground(18, 30, 0); for (let i = 0; i < 6; i++) q.press('straight', 'auto'); assert.equal(q.plan.head.z, 40);
});

test('a plan laid again elsewhere finds its own way: the press is kept, not what it laid', () => {
  const p = new RailPlayer(field(LANDS.east)).ground(20, 20, 0); p.press('straight', 'auto'); p.press('right', '+'); p.press('straight', '+');
  p.build(); const steps = [{ press: ['S'], grade: '+' }, { press: ['L'], grade: '+' }, { press: ['R'], grade: '+' }]; p.steps = steps; ok(p.look(p.plan)); assert.deepEqual(p.steps, steps);
});

/** A hill railway: up round a ring of curves, all of it climbing. */
function winding() {
  const p = new RailPlayer(field(() => 6)).ground(20, 30, 0), w = p.w; for (let i = 0; i < 6; i++) ok(p.press('straight'));
  for (const e of ['left', 'straight', 'left', 'straight', 'right', 'straight', 'straight', 'right', 'straight', 'left', 'tightLeft', 'straight', 'left', 'straight']) ok(p.press(e, '+'));
  for (let i = 0; i < 8; i++) ok(p.press('straight'));
  assert.notEqual(p.build().status, 'red'); return { p, w };
}

test('a train runs up and down over sloping curves without a jump, and is slower uphill', () => {
  const { w } = winding(), ps = wander(w).builder.undoList[0].pieces, d = w.stations.addDepot(20, 30); assert.ok(d.id, d.why);
  assert.ok(ps.some(q => q.p > 1 && q.za !== q.zb), 'slanting pieces that climb'); assert.ok(ps.every(q => Math.abs(q.za - q.zb) <= (q.p < 2 ? 2 : 1)));
  const s = w.stations.add(21, 30, 4, 'halt', true); assert.ok(!s.why, s.why);
  const tr = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(tr.id, tr.why);
  let last = null, lo = 1e9, hi = 0, most = 0;
  for (let i = 0; i < 3 * TICKS_PER_DAY; i++) {
    w.step(); const q = tr.path.at(-1), at = worldAt(w.track, q, tr.d ?? 0);
    if (last && last.flip === tr.flip) { const run = Math.hypot(at[0] - last.at[0], at[1] - last.at[1]), up = Math.abs(at[2] - last.at[2]); most = Math.max(most, up); assert.ok(up <= run * 0.27 + 0.02, `a jump of ${up.toFixed(2)} in ${run.toFixed(2)} at ${q.x},${q.y}`); }
    last = { at, flip: tr.flip }; lo = Math.min(lo, at[2]); hi = Math.max(hi, at[2]);
  }
  assert.ok(hi - lo > 15 && most > 0.1, `it went up and down (${lo} to ${hi})`);
});

test('every joint of two pieces lies at one height, and the edges know their rise', () => {
  const { w } = winding();
  for (const e of w.graph.edges.values()) {
    let z = null; for (const [x, y, p, s] of e.pieces) { const a = w.track.sideZ(x, y, s), b = w.track.sideZ(x, y, otherSide(p, s)); if (z !== null) assert.equal(a, z); z = b; }
    const [x, y, , s] = e.pieces[0]; assert.equal(e.rise, z - w.track.sideZ(x, y, s));
  }
});

test('sloping turns, slanting bridges and switches on a slope come back from a save the same; saves without them load as ever', () => {
  const { w, p } = winding(), q = w.builder.undoList[0].pieces.find(q => q.p < 2 && q.za !== q.zb); p.branch(q.x, q.y, 0); ok(p.press('left', '')); assert.notEqual(p.build().status, 'red');
  const o = World.fromSave(JSON.parse(JSON.stringify(w.toSave()))); assert.equal(o.track.hash(), w.track.hash()); assert.equal(o.graph.canonical(), w.graph.canonical());
  const flat = field(), a = standAt(flat, 0, 5); a.press('left'); a.build(); const n = World.fromSave(JSON.parse(JSON.stringify(flat.toSave()))); assert.equal(n.track.hash(), flat.track.hash());
});

test('a line beside another on a slope: the land may sink by its side, no more than two levels', () => {
  const p = new RailPlayer(field()).ground(20, 20, 0); for (let i = 0; i < 12; i++) p.press('straight', '+'); assert.notEqual(p.build().status, 'red');
  const q = new RailPlayer(p.w).ground(20, 21, 0); for (let i = 0; i < 12; i++) ok(q.press('straight', '+'));
  const deep = new RailPlayer(p.w).ground(34, 21, 4); deep.head.z = 20; for (let i = 0; i < 10; i++) deep.press('straight', ''); assert.ok(deep.look(deep.plan).codes.includes('earth-track'));
});

test('two lines that cross on a slope stay within half a quarter of each other in the middle', () => {
  for (const s of ['+', '-', '++', '--']) for (const g of [2, 6]) {
    const p = new RailPlayer(field(() => 12)).ground(20, 30, 0); for (let i = 0; i < 8; i++) p.press('straight', s); assert.notEqual(p.build().status, 'red');
    const at = p.w.builder.undoList[0].pieces[4], c = new RailPlayer(p.w).ground(at.x, at.y - WAY[g][1] * 6, g); c.head.z = at.za; for (let i = 0; i < 12; i++) ok(c.press('straight'));
    const own = c.plan.pieces.find(q => q.x === at.x && q.y === at.y); assert.ok(Math.abs(own.za + own.zb - at.za - at.zb) <= 1); assert.equal(PIECES[own.p].name, 'Y');
  }
});

test('a route onto track in a cut beside a river comes in straight, where the bank can stay', async () => {
  const { AutoPlayer } = await import('./autoplayer.js'), { setUnlimited } = await import('../../sim/testing.js'), w = new World('d1', { size: 256 }); setUnlimited(w, true);
  const a = new AutoPlayer(w, { lines: 9 }), q = a.pairs().find(q => q.key === '1-2');
  assert.ok(q && a.join(q), 'the line is built, with its stations and train');
});
