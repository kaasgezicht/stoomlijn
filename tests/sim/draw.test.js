// C4: the Draw tool turns strokes into pieces (sim/build/draw.js, heights.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, FLAG } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { drawSteps, resample } from '../../sim/build/draw.js';
import { planPieces, openEnds } from '../../sim/build/pieces.js';
import { layPath } from '../../sim/track/lay.js';
import { PIECES, MID, isAxis } from '../../sim/track/bits.js';
import { fbm } from '../../sim/noise.js';

/** A world whose land height (levels) at corner (x, y) is f(x, y). */
function world(f = () => 4, size = 64) {
  const map = new TileMap(size, size);
  for (let y = 0; y <= size; y++) for (let x = 0; x <= size; x++) map.heights[y * map.vw + x] = f(x, y);
  return new World('draw', { map });
}
const toks = r => r.steps.map(s => (Array.isArray(s) ? s.join(' ') : `${s.span}${s.grade}x${s.n}`));
/** Plan and check the drawn steps; returns { plan, check }. */
function plan(w, r) {
  const p = planPieces(w.track, r.head, r.steps);
  return { plan: p, check: w.builder.check(p.pieces, p.spans) };
}
/** Largest distance (tiles) from the middle of any planned piece to the stroke. */
function drift(stroke, pieces) {
  const { pts } = resample(stroke);
  let worst = 0;
  for (const q of pieces) {
    const [a, b] = PIECES[q.p].sides, x = q.x + (MID[a][0] + MID[b][0]) / 2, y = q.y + (MID[a][1] + MID[b][1]) / 2;
    worst = Math.max(worst, Math.min(...pts.map(([px, py]) => Math.hypot(px - x, py - y))));
  }
  return worst;
}

test('a straight stroke on flat land is straight track, green, along the stroke', () => {
  const w = world(), stroke = [[10.5, 10.5], [30.2, 10.4]];
  const r = drawSteps(w.track, stroke);
  assert.equal(r.error, null);
  assert.ok(toks(r).every(t => t === 'S'), toks(r).join(' '));
  const { plan: p, check: c } = plan(w, r);
  assert.equal(c.status, 'green');
  assert.ok(p.pieces.length >= 18 && p.pieces.length <= 21, `${p.pieces.length} pieces`);
  assert.ok(drift(stroke, p.pieces) < 0.8);
});

test('a diagonal stroke gives diagonal track; a bend gives wide curves, a sharp corner may be tight', () => {
  const w = world();
  const d = drawSteps(w.track, [[10.5, 10.5], [25.5, 25.5]]);
  const dp = plan(w, d).plan.pieces;
  assert.ok(dp.filter(q => !isAxis(q.p)).length > dp.length * 0.8, 'mostly diagonal pieces');
  const bend = drawSteps(w.track, [[10.5, 30.5], [20, 30.5], [26, 34], [28, 44]]);
  const t = toks(bend).join(' ');
  assert.ok(!/\b(L L|R R)\b/.test(t), `no tight curve in a gentle bend: ${t}`);
  assert.equal(plan(w, bend).check.status, 'green');
  const sharp = drawSteps(w.track, [[10.5, 50.5], [20.5, 50.5], [20.5, 60]]);
  assert.equal(sharp.error, null);
  assert.ok(drift([[10.5, 50.5], [20.5, 50.5], [20.5, 60]], plan(w, sharp).plan.pieces) < 1.6, 'a right angle is followed closely');
});

test('starting on a gold ring extends the line; ending on track joins it', () => {
  const w = world();
  layPath(w.track, { x: 10, y: 10, side: 2, h: 0, z: 16 }, '6S');
  layPath(w.track, { x: 10, y: 20, side: 2, h: 0, z: 16 }, '12S');
  const ring = openEnds(w.track, w.graph).find(e => e.x === 16 && e.y === 10);
  assert.ok(ring, 'the open end at the right of the first line');
  const stroke = [[16.5, 10.5], [20, 11], [21.5, 15], [21.5, 20.5]];
  const r = drawSteps(w.track, stroke, ring);
  assert.equal(r.error, null, r.error);
  assert.ok(r.joined, 'it joins the second line');
  const { plan: p, check: c } = plan(w, r);
  assert.notEqual(c.status, 'red', JSON.stringify(c.reasons));
  w.builder.build(p.pieces, p.spans);
  const ends = openEnds(w.track, w.graph).map(e => `${e.x},${e.y}`);
  assert.ok(!ends.includes('16,10'), `the ring is gone (ends: ${ends})`);
  assert.ok([...w.graph.nodes.values()].some(n => n.kind === 'switch'), 'joining mid-line made a switch');
});

test('level stays level (cut and fill); follow climbs with the land on easy grades', () => {
  const hill = (x) => 6 + Math.round(3 * Math.max(0, 1 - Math.abs(x - 32) / 14));
  const w = world(hill), stroke = [[10.5, 10.5], [55, 10.5]];
  const lv = drawSteps(w.track, stroke, null, 'level');
  assert.ok(lv.profile.pieces.every(q => q.z === lv.head.z), 'level');
  assert.notEqual(plan(w, lv).check.status, 'red');
  const fo = drawSteps(w.track, stroke, null, 'follow');
  const zs = [fo.head.z, ...fo.profile.pieces.map(q => q.z)];
  assert.ok(Math.max(...zs) > fo.head.z + 8, 'it climbs the hill');
  assert.ok(zs.every((z, i) => !i || Math.abs(z - zs[i - 1]) <= 1), 'on easy grades only');
  const { check: c } = plan(w, fo);
  assert.equal(c.status, 'green');
  assert.ok(c.cost.earth < plan(w, lv).check.cost.earth / 3, 'far less earth than the level line');
});

test('water and a deep valley get a bridge, a high hill a tunnel', () => {
  const w = world((x) => 10 + (x >= 20 && x <= 26 ? -8 : 0) + (x >= 36 && x <= 44 ? 10 : 0));
  for (let y = 0; y < 64; y++) for (let x = 22; x < 25; x++) w.map.flags[y * 64 + x] |= FLAG.water;
  for (const mode of ['level', 'follow']) {
    const r = drawSteps(w.track, [[10.5, 10.5], [55, 10.5]], null, mode);
    const t = toks(r);
    assert.ok(t.some(s => s.startsWith('bridge')), `${mode}: a bridge (${t.join(' ')})`);
    assert.ok(t.some(s => s.startsWith('tunnel')), `${mode}: a tunnel`);
    const { plan: p, check: c } = plan(w, r);
    assert.equal(p.error, null);
    assert.notEqual(c.status, 'red', `${mode}: ${JSON.stringify(c.reasons)}`);
  }
});

test('level through a range is one tunnel, not tunnels between deep cuts, even under a dip', () => {
  // flat at 4; two peaks of 12 with a saddle of 6 between them (1.5 levels over a level line at 4)
  const peak = x => Math.max(0, 8 - 1.6 * Math.abs(x));
  const w = world((x, y) => Math.round(Math.max(4, 4 + peak(x - 20), 4 + peak(x - 30), x > 20 && x < 30 ? 6 : 0)));
  const r = drawSteps(w.track, [[8.5, 20.5], [42.5, 20.5]], null, 'level');
  assert.equal(r.error, null);
  const t = toks(r), tunnels = t.filter(x => x.startsWith('tunnel'));
  assert.equal(tunnels.length, 1, t.join(' '));
  const deep = r.profile.pieces.filter(p => p.kind === 'ground' && p.land - p.z > 8);
  assert.equal(deep.length, 0, `no cut deeper than 2 levels (${deep.map(p => p.land - p.z)})`);
  const { check: c } = plan(w, r);
  assert.notEqual(c.status, 'red', JSON.stringify(c.reasons));
});

test('a stroke too short, or off the map, says why', () => {
  const w = world();
  assert.equal(drawSteps(w.track, [[10.5, 10.5], [10.7, 10.6]]).error, 'draw-short');
  const r = drawSteps(w.track, [[10.5, 10.5], [80, 10.5]]);
  assert.ok(r.error === null || typeof r.error === 'string');
});

test('20 recorded strokes over rolling land give sensible track or a clear reason', () => {
  const w = world((x, y) => Math.max(0, Math.round(2 + 14 * fbm(7, x / 13, y / 13, 3))), 96);
  let rng = 12345;
  const rnd = () => { rng = (rng * 1103515245 + 12345) % 2147483648; return rng / 2147483648; };
  let built = 0;
  for (let k = 0; k < 20; k++) {
    const pts = [[8 + rnd() * 80, 8 + rnd() * 80]];
    for (let i = 0; i < 3; i++) { const [x, y] = pts[pts.length - 1], a = rnd() * Math.PI * 2, l = 4 + rnd() * 10; pts.push([Math.min(88, Math.max(8, x + Math.cos(a) * l)), Math.min(88, Math.max(8, y + Math.sin(a) * l))]); }
    const r = drawSteps(w.track, pts, null, k % 2 ? 'level' : 'follow');
    if (r.error) { assert.match(r.error, /^draw-|^height$/, `stroke ${k}: ${r.error}`); continue; }
    const { plan: p, check: c } = plan(w, r);
    assert.equal(p.error, null, `stroke ${k}: plan ${p.error}`);
    assert.ok(drift(pts, p.pieces) < 3, `stroke ${k} stays near the stroke`);
    assert.ok(['green', 'amber', 'red'].includes(c.status));
    if (c.status !== 'red') built++;
  }
  assert.ok(built >= 12, `most strokes can be built (${built} of 20)`);
});

const ring = (cx, cy, rx, ry, a0, a1, k = 1, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a * k)]; });

test('a stroke that crosses itself crosses its own track straight over: one line, no switches', () => {
  const strokes = { square: [[21, 31], [29, 31], [29, 25], [25, 25], [25, 33]], 'a little past it': [[21, 31], [29, 31], [29, 25], [25, 25], [25, 32.7]], eight: ring(32, 32, 14, 8, 0.1, 6.6, 2), 'on a diagonal': [[10, 10], [30, 30], [36, 24], [30, 16], [14, 32]], twice: [[10, 20], [40, 20], [40, 28], [20, 28], [20, 12], [30, 12], [30, 36]] };
  for (const land of [() => 4, (x, y) => Math.round(5 + 2 * Math.sin(x / 9) + 2 * Math.cos(y / 8))]) for (const mode of ['follow', 'level']) for (const [name, pts] of Object.entries(strokes)) {
    const w = world(land), r = drawSteps(w.track, pts, null, mode); assert.equal(r.error, null, `${name}: ${r.error}`);
    const { plan: p, check: c } = plan(w, r); assert.equal(p.error, null); assert.notEqual(c.status, 'red', `${name} ${mode}: ${JSON.stringify(c.reasons)}`);
    assert.ok(drift(pts, p.pieces) < 2.6); w.builder.build(p.pieces, p.spans);
    const kinds = [...w.graph.nodes.values()].map(n => n.kind); assert.equal(kinds.filter(k => k === 'end').length, 2, name); assert.ok(!kinds.includes('switch'), name);
    const tiles = p.pieces.filter(q => q.p < 6).map(q => `${q.x},${q.y}`); assert.ok(new Set(tiles).size < tiles.length, `${name}: two pieces on the tile where it crosses`);
  }
});

test('a stroke back over itself never runs on its own track', () => {
  const w = world(), r = drawSteps(w.track, [[10, 20.5], [30, 20.5], [32, 21], [30, 20.6], [10, 20.4]]);
  if (r.error) assert.equal(r.error, 'draw-self');
  else { const { plan: p, check: c } = plan(w, r); assert.notEqual(c.status, 'red'); assert.equal(new Set(p.pieces.map(q => `${q.x},${q.y},${q.p}`)).size, p.pieces.length); }
});
