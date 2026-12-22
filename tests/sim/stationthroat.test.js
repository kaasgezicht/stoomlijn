// "Connect automatically" (PLAN §2.4, §34; F2b): the ladder into the line, its signals, price and undo, and trains on every platform.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay, touching } from './layouts.js';
import { FLAG } from '../../sim/map.js';

const AX = [{ side: 2, h: 0 }, { side: 3, h: 2 }];
/** A line along axis with a station of 6 tiles in the middle; cls junction. */
function line(axis = 0, n = 60) {
  const w = flatWorld('throat', 160, 160); w.passengers.carried = 5000; for (const u of ['junction', 'grand']) w.upgrades.give(u); const at = (a, b) => (axis ? [b, a] : [a, b]);
  lay(w, ...at(10, 60), AX[axis].side, AX[axis].h, `${n}S`);
  const s = w.stations.add(...at(38, 60), 6); assert.ok(s.id, s.why); w.builder.upgrade(s.id); return { w, s, at };
}
const state = w => JSON.stringify([w.stations.export().stations, w.track.hash(), w.map.exportEdits(), w.signals.export().sort(), Math.round(w.money.cash), w.stores.have]);
const kinds = w => [...w.graph.nodes.values()].map(n => n.kind).sort().join();

test('every new track joins the line at both ends, on every axis and side, and undo takes all of it back', () => {
  for (const axis of [0, 1]) for (const dir of [-1, 1]) for (const steps of [[1], [2], [1, 2], [2, 1], [3]]) {
    const { w, s } = line(axis), was = [state(w)];
    for (const n of steps) {
      const p = w.builder.planTracks(s.id, dir, n, true), cash = w.money.cash; assert.equal(p.why, null); assert.equal(p.throat.joined, 2 * n, `${axis} ${dir} ${steps}`); assert.equal(p.throat.bad.length, 0);
      const r = w.builder.addTracks(s.id, dir, n, true); assert.equal(r.id, s.id, r.why); assert.ok(Math.abs(cash - w.money.cash - p.cost) < 1.5, 'the price'); was.push(state(w));
    }
    assert.ok(w.signals.export().every(([x, y, , sd]) => !(axis ? (y < s.y ? sd === 1 : y >= s.y + 6 && sd === 3) : (x < s.x ? sd === 0 : x >= s.x + 6 && sd === 2))), 'none for trains that come on single track');
    const more = s.tracks.length - 1, nodes = [...w.graph.nodes.values()];
    assert.equal(nodes.filter(q => q.kind === 'end').length, 2, 'no loose ends'); assert.equal(nodes.length - 2, 2 * more, `one switch per track and end (${kinds(w)})`);
    assert.equal(w.builder.planJoin(s.id), null, 'nothing left to join');
    for (const o of s.tracks) for (const end of [-1, 1]) { const [x, y] = w.stations.tiles(s, o).at(end < 0 ? 0 : -1), sd = axis ? (end < 0 ? 3 : 1) : (end < 0 ? 2 : 0); assert.ok([0, 1].some(k => w.signals.get(x + (axis ? 0 : k * end), y + (axis ? k * end : 0), axis, sd)), 'a signal just past the platform'); }
    while (was.length > 1) { was.pop(); assert.equal(w.builder.undo(), 'works'); assert.equal(state(w), was.at(-1)); }
  }
});

test('a signal for trains that come stands only where two tracks run on, and moves out with the ladder', () => {
  const w = flatWorld('double'); w.passengers.carried = 5000; for (const u of ['junction', 'grand']) w.upgrades.give(u); lay(w, 10, 44, 2, 0, '60S'); const s = w.stations.add(38, 44, 6), d = -s.site.side; w.builder.upgrade(s.id);
  lay(w, 10, 44 + d, 2, 0, '60S'); assert.ok(w.builder.addTracks(s.id, d, 1, true).id); assert.equal(w.signals.size, 0, 'both tracks run on already');
  assert.ok(w.builder.addTracks(s.id, d, 1, true).id); const come = () => w.signals.export().filter(([x, y, , side]) => (x < s.x && side === 0) || (x >= s.x + s.len && side === 2)).map(g => g[0]).sort((a, b) => a - b), first = come(); assert.equal(first.length, 2);
  const was = state(w); assert.ok(w.builder.addTracks(s.id, d, 1, true).id); const then = come(); assert.equal(then.length, 2); assert.ok(then[0] < first[0] && then[1] > first[1], `${first} -> ${then}`);
  assert.equal(w.builder.undo(), 'works'); assert.equal(state(w), was);
});

test('at a terminus only the end where the line goes on is joined; a line beside another uses the nearest', () => {
  const w = flatWorld('terminus'); lay(w, 10, 44, 2, 0, '60S'); const s = w.stations.add(14, 44, 6); assert.equal(s.x, 12);
  const dir = -s.site.side, p = w.builder.planTracks(s.id, dir, 1, true); assert.equal(p.throat.joined, 1); assert.equal(p.throat.bad.length, 0);
  const loose = flatWorld('loose'); lay(loose, 10, 44, 2, 0, '8S'); const q = loose.stations.add(13, 44, 6); assert.equal(loose.builder.planTracks(q.id, -1, 1, true).throat, null, 'no line at all');
});

test('tracks laid without it can be joined later; a house in the way moves the ladder, a bend stops it', () => {
  const { w, s } = line(), dir = -s.site.side; w.builder.addTracks(s.id, dir, 1); const was = state(w);
  const a = w.builder.planJoin(s.id); assert.equal(a.throat.joined, 2);
  w.map.setFlags(s.x + s.len, 60 + dir, FLAG.built); const b = w.builder.planJoin(s.id); assert.equal(b.throat.joined, 1); assert.equal(b.bad[0].why, 'built'); assert.equal(b.why, null);
  w.map.setFlags(s.x + s.len, 60 + dir, 0); assert.equal(w.builder.join(s.id).id, s.id); assert.equal(w.builder.undo(), 'works'); assert.equal(state(w), was);
  const c = flatWorld('bend'); lay(c, 20, 44, 2, 0, '6S L 12S'); const t = c.stations.add(23, 44, 6); assert.equal(t.len, 6);
  c.builder.addTracks(t.id, 1, 1); const j = c.builder.planJoin(t.id); assert.equal(j.why, 'throatLine'); assert.equal(c.builder.join(t.id).why, 'throatLine');
});

test('the ladder starts past the end of trains too long for the platform, and says so when it can\'t', () => {
  for (const [n, room] of [[60, true], [28, false]]) {
    const w = flatWorld('over'); lay(w, 20, 44, 2, 0, `${n}S`); if (!room) lay(w, 48, 44, 2, 0, 'L 20S'); const s = w.stations.add(42, 44, 4), d = w.builder.depot(20, 44), t = w.trains.buy(d.id, 'tank', ['coach', 'coach', 'coach']);
    assert.ok(t.id && t.len > 6, t.why); w.trains.world.orders.set(t, [{ id: s.id }]); const p = w.builder.planTracks(s.id, -s.site.side, 1, true), slants = p.throat.pieces.filter(q => q.p > 1 && q.x >= s.x + 4).map(q => q.x - s.x - 4);
    assert.ok(p.throat.joined); assert.equal(p.throat.short, !room); if (room) assert.equal(Math.min(...slants), Math.ceil(t.len + 1 - 4)); else assert.ok(p.throat.joined);
  }
});

test('trains share the platforms: several at once in a station with ladders, none touch, none stay stuck', () => {
  const w = flatWorld('share', 160, 96); w.passengers.carried = 5000; for (const u of ['junction', 'grand']) w.upgrades.give(u); lay(w, 6, 44, 2, 0, '120S');
  const A = w.stations.add(20, 44, 6), B = w.stations.add(100, 44, 6); for (const s of [A, B]) { w.builder.upgrade(s.id); assert.ok(w.builder.addTracks(s.id, -s.site.side, 2, true).id); assert.equal(s.tracks.length, 3); }
  const d = [w.builder.depot(6, 44), w.builder.depot(125, 44)], used = new Map([[A.id, new Set()], [B.id, new Set()]]), stops = new Map(); let most = 0;
  for (let i = 0; i < 24000; i++) {
    if (i % 400 === 0 && w.trains.list.size < 4) { const t = w.trains.buy(d[(i / 400) % 2].id, 'tank', ['coach', 'coach']); if (t.id) w.orders.set(t, [{ id: A.id }, { id: B.id }]); }
    w.step(); const here = new Map();
    for (const t of w.trains.list.values()) { const u = used.get(t.station); if (!u) continue; u.add(t.path.at(-1).y); here.set(t.station, (here.get(t.station) || 0) + 1); stops.set(t.id, (stops.get(t.id) || new Set()).add(Math.floor(i / 4000))); }
    most = Math.max(most, ...here.values()); if (i % 20 === 0) assert.equal(touching(w).length ?? 0, 0);
  }
  assert.equal(w.trains.list.size, 4); assert.ok(most >= 2, 'two trains in one station'); for (const u of used.values()) assert.ok(u.size >= 2, `platforms used: ${[...u]}`);
  for (const [id, s] of stops) assert.ok(s.has(5), `train ${id} still calls at the end`);
});

test('a train longer than its platform leaves only when the whole way is free, though it stands past the signal', () => {
  for (let gap = 300; gap <= 2100; gap += 300) {
    const w = flatWorld('long', 160, 96); lay(w, 6, 44, 2, 0, '120S'); const A = w.stations.add(20, 44, 5), B = w.stations.add(100, 44, 5), side = -B.site.side;
    for (const s of [A, B]) assert.ok(w.builder.addTracks(s.id, side, 1, true).id);
    assert.equal(w.signals.add(27, 44, 0, 2, 'path'), null); assert.equal(w.signals.add(93, 44, 0, 0, 'path'), null);      // the player's own, for trains that come
    const d = [w.builder.depot(6, 44), w.builder.depot(125, 44)], ts = []; let calls = 0, was = 0;
    for (let i = 0; i < 9000; i++) {
      if (i % gap === 0 && ts.length < 2) { const t = w.trains.buy(d[ts.length].id, 'tank', ['coach', 'coach']); assert.ok(t.id); w.orders.set(t, ts.length ? [{ id: B.id }, { id: A.id }] : [{ id: A.id }, { id: B.id }]); ts.push(t); }
      w.step(); const on = ts.filter(t => t.path.at(-1).x > 25 && t.path.at(-1).x < 95);
      assert.ok(on.length < 2 || on[0].orders[on[0].at].id === on[1].orders[on[1].at].id, `gap ${gap}, step ${i}: head on`);
      const now = ts.filter(t => t.station).length; if (now > was) calls++; was = now;
    }
    assert.ok(calls >= 2, `gap ${gap}: both called (${calls})`);      // the end hanging over the switches can still shut the others in: the panel warns of too long trains
  }
});
