// Building rails: one small case for every fault the survey found (PLAN §82.1, R1). They are KNOWN
// faults: each says what should happen, and must fail until its step (R2, R3) mends it. Then this file
// fails and says so: make the case an ordinary test there. A known fault may not be made easier.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, RailPlayer, WAY } from './railplayer.js';
import { standAt, LANDS, river, bridgeAt } from './railcases.js';
import { FAULTS, turned, climbed } from './railjudge.js';
import { world, finger } from './railmaps.js';
import { FLAG } from '../../sim/map.js';
import { Rng } from '../../sim/rng.js';

const seen = new Set();
/** A test that must fail: `should` says what ought to be so (its assertion is the fault). */
function known(fault, name, should) {
  seen.add(fault);
  test(`known fault, ${FAULTS[fault][0]}: ${fault}: ${name}`, () => {
    try { should(); } catch (e) { if (e instanceof assert.AssertionError) return; throw e; }
    assert.fail(`"${fault}" works now: make this an ordinary test (${FAULTS[fault][0]})`);
  });
}
/** A fault that is gone: an ordinary test, so it stays away. */
function mended(fault, name, should) { seen.add(fault); test(`mended: ${fault}: ${name}`, should); }
const ok = (r, what) => assert.equal(r.state, 'ok', `${what}: ${r.codes.join()} "${r.says}"`);
const row = (p, n, slope = '') => { for (let i = 0; i < n; i++) p.press('straight', slope); return p; };

test('what works: straights with a slope, turns from the grid, a bridge from a bank a level up', () => {
  const p = standAt(field(), 0, 3);
  for (const [e, s] of [['straight', '+'], ['straight', ''], ['tightLeft', '']]) { const r = p.press(e, s); ok(r, e); assert.ok(turned(r, e) && climbed(r, s)); }
  assert.notEqual(p.build().status, 'red');
  ok(bridgeAt(river(1, 0, 20, 4, 1, 1), 0, 3).r, 'a bridge');
});

mended('turn-side', 'from a slanting line both ways', () => { const p = standAt(field(), 1, 3); for (const e of ['left', 'right']) { ok(p.press(e), e); p.back(); } });
mended('slope-turn', 'a turn that climbs', () => { const p = standAt(field(), 0, 3), r = p.press('left', '+'); ok(r, 'left+'); assert.ok(climbed(r, '+'), 'the turn is level'); });
mended('slope-diagonal', 'a slanting straight that climbs', () => ok(standAt(field(), 1, 3).press('straight', '+'), 'straight+'));
mended('slope-joint', 'a branch off a line that slopes', () => { const p = standAt(field(LANDS.east), 0, 3, LANDS.east), [q] = p.w.builder.undoList[0].pieces.slice(1); ok(p.branch(q.x, q.y, 0).press('left'), 'left'); });
mended('height-near', 'a line that meets another a quarter of a level lower', () => {
  const w = field(), p = new RailPlayer(w); row(p.ground(30, 20, 0), 6); assert.notEqual(p.build().status, 'red');
  p.ground(20, 20, 0); p.head.z++; let r; for (let i = 0; i < 10; i++) { r = p.press('straight'); if (r.state !== 'ok') break; } ok(r, 'the last piece before it');
});
mended('half-way', 'half-way over a slanting crossing', () => {
  const w = field(), a = row(new RailPlayer(w).ground(28, 28, 1), 9); a.build(); const q = w.builder.undoList[0].pieces[4];
  const p = new RailPlayer(w).ground(q.x + 5, q.y - 5, 3); for (let i = 0; i < 12; i++) ok(p.press('straight'), `straight ${i + 1}`);
});
mended('untrue', 'the sentence when a slope is chosen while walking over level track', () => {
  const p = standAt(field(), 0, 3), q = p.w.builder.undoList[0].pieces[1], r = p.branch(q.x, q.y, 1).press('straight', '+');
  assert.ok(r.state === 'ok' || !/turn/.test(r.says), r.says);
});
mended('water-ahead', 'straight on at a river: a bridge goes over it, and the line goes on', () => {
  const { p, ahead } = bridgeAt(river(1, 0, 20, 3, 1, 1), 0, 3); ok(ahead, 'straight on'); assert.ok(ahead.notes.includes('over'), 'and it says so');
  ok(p.press('straight'), 'the next piece'); assert.ok(p.plan.spans.length); assert.notEqual(p.build().status, 'red');
});
mended('bank-low', 'a bridge from a bank as low as the water', () => ok(bridgeAt(river(1, 0, 20, 3, 0, 0), 0, 3).r, 'bridge'));
mended('bank-high', 'a bridge to a bank one level lower', () => ok(bridgeAt(river(1, 0, 20, 3, 2, 1), 0, 3).r, 'bridge'));
mended('bank-high', 'a bridge to a bank two levels higher', () => ok(bridgeAt(river(1, 0, 20, 3, 1, 3), 0, 3).r, 'bridge'));
mended('bank-earth', 'a line that climbs beside water', () => { const p = new RailPlayer(field((x, y) => (y < 22 ? 9 : 8), (x, y) => y >= 22)).ground(20, 20, 0); for (let i = 0; i < 8; i++) ok(p.press('straight', '+'), `straight+ ${i + 1}`); });
mended('span-slope', 'a slanting bridge that climbs', () => ok(bridgeAt(river(1, 1, 40, 4, 1, 3), 1, 3, null, '+').r, 'bridge+'));
mended('water-wide', 'water 30 tiles wide', () => ok(bridgeAt(river(1, 0, 20, 30, 1, 1), 0, 3).r, 'bridge'));
mended('station-slope', 'a halt on a slope', () => { const p = standAt(field(), 0, 3), z = p.head; row(p, 4, '+'); p.build(); ok(p.station('halt', z.x + 1, z.y), 'halt'); });
mended('station-short', 'a station on one straight tile between curves', () => {
  const p = new RailPlayer(field()).ground(20, 20, 1); p.press('straight'); if (p.press('left').state !== 'ok') { p.press('straight'); p.press('left'); }
  const q = p.plan.pieces.at(-1); p.press('left'); p.build(); ok(p.station('station', q.x, q.y), 'station');
});
mended('yard-height', 'track to a mine\'s yard from beside it, level', () => {
  for (const preset of ['continent', 'alpine']) { const w = world(preset); for (const i of w.map.sites.industries) { const h = i.rot ? 2 : 0, p = new RailPlayer(w).ground(i.track[0] - WAY[h][0] * 3, i.track[1] - WAY[h][1] * 3, h); for (let k = 0; k < 8; k++) { const r = p.press('straight'); assert.ok(!r.codes.includes('earth-built'), r.says); if (r.state !== 'ok') break; } } }
});
mended('line-water', 'a curved stroke over a river', () => { const p = new RailPlayer(river(1, 0, 30, 4, 1, 1)), pts = Array.from({ length: 60 }, (_, i) => [18 + i / 2, 40 + 7 * Math.sin((i - 28) / 9)]); ok(p.draw(pts), 'stroke'); });
mended('line-house', 'a stroke through a village house', () => {
  const w = world('lowlands'), m = w.map; let house = null;
  for (let y = 5; y < m.h - 5 && !house; y++) for (let x = 5; x < m.w - 5 && !house; x++) if (m.flagsAt(x, y) & FLAG.built && m.houseAt(x, y) && ![-4, -3, -2, 2, 3, 4].some(d => m.flagsAt(x + d, y) & (FLAG.built | FLAG.water))) house = [x, y];
  assert.ok(house); ok(new RailPlayer(w).draw(Array.from({ length: 40 }, (_, i) => [house[0] - 4 + i / 4.5, house[1] + 0.5])), 'stroke');
});
/** Strokes over land only, on a made world: none may be refused with one of these codes. */
const overLand = (preset, codes) => () => {
  const w = world(preset), rng = new Rng('known'), bad = q => w.map.flagsAt(Math.floor(q[0]), Math.floor(q[1])) & (FLAG.water | FLAG.built);
  for (let i = 0, n = 0; n < 150 && i < 6000; i++) { const at = [12 + rng.int(232), 12 + rng.int(232)], pts = finger(at, rng, 256).slice(0, 60); if (pts.length < 20 || pts.some(bad)) continue; n++; const r = new RailPlayer(w).draw(pts, i % 2 ? 'level' : 'follow'); assert.ok(!r.codes.some(c => codes.includes(c)), `${at}: ${r.says}`); }
};
mended('line-land', 'strokes over land', overLand('continent', ['draw-height']));
mended('line-red', 'strokes over land near the sea', overLand('archipelago', ['earth-water', 'earth-track', 'earth-built']));
mended('line-join', 'a slanting stroke that ends on a line one level lower', () => {
  const w = field(), p = new RailPlayer(w); row(p.ground(40, 20, 2), 24); p.build(); p.ground(26, 20, 1); p.head.z += 4; row(p, 4); assert.notEqual(p.build().status, 'red'); const h = p.head;
  ok(p.draw(Array.from({ length: 40 }, (_, i) => [h.x + 0.5 + i * (40 - h.x) / 39, h.y + 0.5 + i * (40 - h.x) / 39])), 'stroke');
});

const tapped = (from, to) => { const w = field(), p = new RailPlayer(w); row(p.ground(20, 30, 0), 20); p.build(); const r = new RailPlayer(w).route(from, to); ok(r, 'route'); assert.ok(r.joined || !to, r.says); return r; };
mended('route-join', 'a route to two tiles beside a line', () => { tapped([30, 12], [32, 28]); });
mended('route-loop', 'a route from the end of a line to beside that line', () => { tapped([40, 30], [30, 32]); });
mended('route-start', 'a route from the middle of a line', () => { const w = field(), p = new RailPlayer(w); row(p.ground(20, 30, 0), 20); p.build(); const q = new RailPlayer(w); ok(q.route([30, 30], [46, 12]), 'route'); q.build(); assert.equal([...w.graph.nodes.values()].filter(n => n.kind === 'end').length, 3); });

test('every fault of the survey has its small case here', () => { for (const f of Object.keys(FAULTS)) assert.ok(seen.has(f), f); });
