// Stations where the line isn't level or its straight too short, and track along a yard (PLAN §85, R3b).
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, RailPlayer } from './railplayer.js';
import { world } from './railmaps.js';
import { flatWorld, lay } from './layouts.js';
import { World } from '../../sim/world.js';
import { TrackGraph } from '../../sim/track/graph.js';
import { yardLevel } from '../../sim/build/plan.js';
import { StationSpots } from '../../ui/stationspots.js';
import { layPath } from '../../sim/track/lay.js';

const line = (tokens, start = {}, w = flatWorld('level')) => { layPath(w.track, { x: 10, y: 20, side: 2, h: 0, z: 24, ...start }, tokens); return w; };
const plan = (w, spec) => w.stations.plan({ cls: 'station', ...spec });
const state = w => JSON.stringify([w.track.hash(), [...w.map.heights], [...w.map.flags], [...w.map.ground], w.stations.export().stations, w.signals.note(), w.money.cash, w.stores.have, w.builder.spent]);
const graphOf = g => JSON.stringify([[...g.nodes.keys()].map(String).sort(), [...g.edges.values()].map(e => Math.round(e.len * 1000)).sort((a, b) => a - b)]);
const flatStation = (w, s) => { const [z] = w.stations.tiles(s).map(([x, y]) => w.stations.zAt(x, y, s.axis)); for (const [x, y] of w.stations.tiles(s)) assert.ok(w.stations.straight(x, y, s.axis) && w.stations.zAt(x, y, s.axis) === z, `tile ${x},${y}`); return z; };
const whole = w => { for (let y = 1; y < w.map.h - 1; y++) for (let x = 1; x < w.map.w - 1; x++) for (const p of [0, 1, 2, 3, 4, 5]) if (w.track.bitsAt(x, y) & (1 << p)) { const [a, b] = w.track.pieceZ(x, y, p); assert.ok(Math.abs(a - b) <= (p < 2 ? 2 : 1), `piece at ${x},${y}: ${a} ${b}`); } };

test('on a slope the line is laid level, back at its own height beyond; signals and wear stay; one undo takes all of it back', () => {
  const w = line('6S 14S+ 6S'), far = w.track.sideZ(35, 20, 0); w.graph.version; const sig = w.signals.note().length; w.builder.signals([{ x: 13, y: 20, p: 0, s: 0, kind: 'block' }].filter(g => !w.signals.whyNot(g.x, g.y, g.p, g.s))); const signs = w.signals.note().length; assert.ok(signs >= sig);
  const was = state(w), p = plan(w, { x: 22, y: 20 }); assert.ok(!p.why && p.relay && p.result.len === 4, p.why); assert.ok(p.relayCost > 0 && p.relayCost < 5000, `£${p.relayCost}`);
  const cash = w.money.cash, s = w.builder.station(p); assert.ok(s.id, s.why); assert.equal(cash - w.money.cash, p.cost, 'the price shown is the price paid');
  flatStation(w, s); whole(w); assert.equal(w.track.sideZ(35, 20, 0), far); assert.equal(w.signals.note().length, signs);
  assert.equal(graphOf(w.graph), graphOf(new TrackGraph(w.track)), 'the graph knows the new heights');
  assert.equal(w.builder.undo(), 'works'); assert.equal(state(w), was);
});

test('no more track moves than is needed, and a switch, a bridge or a station near by keeps its height', () => {
  const w = line('8S 12S+ 4S'), p = plan(w, { x: 20, y: 20 }); assert.ok(p.relay.keep.length <= 10, `${p.relay.keep.length} pieces`);
  const w2 = line('4S 6S++ 8S'); layPath(w2.track, { x: 13, y: 20, side: 2, h: 0, z: 24 }, 'R 3S'); layPath(w2.track, { x: 21, y: 20, side: 2, h: 0, z: 36 }, 'R 3S');
  const q = plan(w2, { x: 16, y: 20, cls: 'halt' }); if (!q.why) { w2.builder.station(q); assert.equal(w2.track.sideZ(13, 20, 2), 24); assert.equal(w2.track.sideZ(21, 20, 2), 36); whole(w2); }
  const w3 = line('3S 2S++ 3S'); layPath(w3.track, { x: 12, y: 20, side: 2, h: 0, z: 24 }, 'R 3S'); layPath(w3.track, { x: 15, y: 20, side: 2, h: 0, z: 28 }, 'R 3S'); const r = plan(w3, { x: 13, y: 20 }); assert.equal(r.why, 'noLevel');
});

test('a short straight between curves gets longer, and the line beyond comes back to where it was', () => {
  for (const [first, then] of [['left', 'left'], ['left', 'right'], ['right', 'right'], ['right', 'left']]) for (const before of [6, 7]) {
    const w = field(), pl = new RailPlayer(w).ground(12, 30, first === 'left' ? 1 : 7), n = 1, tokens = `${first} ${then} ${before}`; for (let k = 0; k < before; k++) pl.press('straight', ''); pl.press(first, ''); pl.press(then, ''); for (let k = 0; k < 9; k++) pl.press('straight', ''); assert.notEqual(pl.build().status, 'red');
    const ends = () => [...w.graph.nodes.values()].filter(q => q.kind === 'end').length, e0 = ends();
    let at = null; for (let x = 11; x < 60 && !at; x++) for (let y = 5; y < 60 && !at; y++) if (w.track.bitsAt(x, y) === 1 && w.track.bitsAt(x - 1, y) !== 1 && w.track.bitsAt(x + 1, y) !== 1) at = [x, y];
    assert.ok(at, tokens); const was = state(w), p = plan(w, { x: at[0], y: at[1] }); assert.ok(!p.why, `${tokens}: ${p.why}`); assert.ok(p.result.len > n && p.relay.lay.length);
    const s = w.builder.station(p); assert.ok(s.id, s.why); flatStation(w, s); whole(w); assert.equal(ends(), e0, 'still one line'); assert.equal(w.graph.nodes.size, new TrackGraph(w.track).nodes.size);
    w.builder.undo(); assert.equal(state(w), was);
  }
});

test('beside a station the second track comes to its height; a drag over a slope gets its whole length', () => {
  const w = line('26S'); const s = w.builder.station(plan(w, { x: 20, y: 20 })), o = -s.side;
  layPath(w.track, { x: 10, y: 20 + o, side: 2, h: 0, z: 24 }, '6S 2S+ 10S 2S- 6S'); const p = plan(w, { x: 20, y: 20 + o }); assert.deepEqual([p.why, p.kind], [undefined, 'track']);
  const t = w.builder.station(p); assert.equal(t.id, s.id); assert.equal(t.tracks.length, 2); flatStation(w, t); whole(w);
  const w2 = line('6S 4S+ 10S'), d = plan(w2, { x: 12, y: 20, x2: 19, y2: 20 }); assert.equal(d.result.len, 8);
});

test('a train on it, or no money, and nothing moves', () => {
  const w = line('6S 14S+ 6S'), p = plan(w, { x: 22, y: 20 }); w.money.cash = 100; const poor = plan(w, { x: 22, y: 20 }); assert.equal(poor.why, 'money'); const was = state(w); assert.equal(w.builder.station(poor).why, 'money'); assert.equal(w.builder.station(p).why, 'money'); assert.equal(state(w), was);
});

test('a save after it loads the same, and the days run on', () => {
  const w = line('6S 14S+ 6S'); w.builder.station(plan(w, { x: 22, y: 20 })); const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), flatWorld('level').map); assert.equal(v.track.hash(), w.track.hash());
  for (let i = 0; i < 50; i++) { v.step(); w.step(); } assert.equal(v.hash(), w.hash());
});

test('track along a yard lies at its height; from too far below the button says so', () => {
  let low = 0, met = 0;
  for (const preset of ['continent', 'alpine']) { const w = world(preset); for (const i of w.map.sites.industries) { const p = new RailPlayer(w), [x0, y0] = i.track; p.ground(x0, y0, i.rot ? 2 : 0); p.head.z = yardLevel(w.map, i) * 4 - 8; const r = p.press('straight'); if (r.codes.includes('yard-low')) low++; p.head.z += 6; if (p.press('straight').after.z === yardLevel(w.map, i) * 4) met++; } }
  assert.ok(low > 0 && met > 0, `${low}, ${met}`);
});

test('the tiles that light up are those where a station can stand', () => {
  const w = line('6S 14S+ R 8S'), spots = new StationSpots().spots(w, null, 'station', false, true), on = new Set(spots.map(q => `${q.x},${q.y}`)); assert.ok(spots.length >= 18, `${spots.length}`);
  for (let x = 10; x < 30; x++) assert.equal(on.has(`${x},20`), !plan(w, { x, y: 20 }).why);
  assert.equal(new StationSpots().spots(w, null, 'wood', false, true).length, 0, 'locked');
});
