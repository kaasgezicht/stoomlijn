// What a tap on the world means (N2, PLAN §102): a depot by its whole picture at every zoom, 44 px across
// for a finger, and small things beside it keep their own taps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld } from './layouts.js';
import { wander } from './wander.js';
import { SIDE_FOR } from '../../sim/build/pieces.js';
import { layPath } from '../../sim/track/lay.js';
import { Camera } from '../../render/camera.js';
import { toScreen, pick } from '../../render/ghost.js';
import { depotPart, carsOf } from '../../render/trains.js';
import { signalSpots } from '../../render/signals.js';
import { partSprite } from '../../render/atlas.js';
import { thingAt, FINGER } from '../../ui/worldtap.js';

const ZOOMS = [4, 2, 1, 0.5, 0.25];
function view(w, x, y, vis) { const c = new Camera(w.map); c.resize(900, 700); c.vis = vis; const Z = w.map.corner(x, y) * 8; c.x = (x - y) * 16; c.y = (x + y) * 8 - Z; return c; }
/** A line of heading h with a depot at its start, in the middle of the map. */
function shed(h, big = false) {
  const w = wander(flatWorld(`tap${h}`)), C = w.map.w >> 1; w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 9999, iron: 9999 });
  layPath(w.track, { x: C, y: C, side: SIDE_FOR[h], h, z: w.map.corner(C, C) * 4 }, '10S');
  const e = w.stations.depotEnds().sort((a, b) => Math.hypot(a.from[0] - C, a.from[1] - C) - Math.hypot(b.from[0] - C, b.from[1] - C))[0], d = w.builder.depot(e.from[0], e.from[1]); assert.ok(d.id, d.why); d.shed = big;
  return { w, d };
}
/** The pixels of its picture on the screen (every few of them). */
function* picture(w, d, c, step = 3) {
  const o = depotPart(w, d), s = partSprite(o.name, o.th), [x, y] = toScreen(c, o.X, o.Y, o.Z);
  for (let j = 0; j < s.h; j += step) for (let i = 0; i < s.w; i += step) if (s.dep[j * s.w + i] !== -Infinity) yield [x + (s.ox + i + 0.5) * c.vis, y + (s.oy + j + 0.5) * c.vis];
}

test('a tap anywhere on a depot\'s picture opens it, in all directions, at every zoom, for a finger and a mouse', () => {
  let n = 0, tile = 0;
  for (let h = 0; h < 8; h++) for (const big of [false, true]) {
    const { w, d } = shed(h, big);
    for (const vis of ZOOMS) { const c = view(w, d.x, d.y, vis); for (const [x, y] of picture(w, d, c)) { n++; for (const reach of [FINGER, 14]) { const t = thingAt(w, c, x, y, reach); assert.ok(t?.kind === 'depot' && t.of === d, `heading ${h}, ${vis}x: ${t?.kind}`); }
      const q = pick(w.map, c, x, y); if (q && w.stations.depotAt(q.x, q.y)) tile++; } }
  }
  assert.ok(n > 5000, `${n}`); if (process.env.SAY) console.log(`the tile alone: ${tile} of ${n}`);
});

test('on a phone at least 44 px round its middle, at every zoom', () => {
  const { w, d } = shed(0), o = depotPart(w, d);
  for (const vis of ZOOMS) for (const dpr of [1, 3]) { const c = view(w, d.x, d.y, vis), [x, y] = toScreen(c, o.X, o.Y, o.Z + 9); for (let a = 0; a < 6.3; a += 0.4) assert.equal(thingAt(w, c, x + Math.cos(a) * 21.5 * dpr, y + Math.sin(a) * 21.5 * dpr, FINGER * dpr)?.kind, 'depot', `${vis}x`); }
});

test('a train and a signal beside a depot keep their own taps, a switch has none (the trains set it); a train inside doesn\'t take the depot\'s', () => {
  const { w, d } = shed(0), C = d.x; layPath(w.track, { x: C + 3, y: d.y, side: 2, h: 0, z: w.track.sideZ(C + 3, d.y, 2) }, 'R 4S');
  const g = w.builder.signals([{ x: C + 6, y: d.y, p: 0, s: 0, kind: 'block' }, { x: C + 6, y: d.y, p: 0, s: 2, kind: 'block' }].filter(q => !w.signals.whyNot(q.x, q.y, q.p, q.s)).slice(0, 1)); assert.ok(g !== null);
  const r = w.trains.buy(d.id, 'tank', []), tr = w.trains.list.get(r.id); assert.ok(tr, r.why);
  for (const vis of ZOOMS) { const c = view(w, C, d.y, vis); for (const [x, y] of picture(w, d, c, 4)) assert.equal(thingAt(w, c, x, y, FINGER)?.kind, 'depot', `a train inside, ${vis}x`); }
  for (let i = 0; i < 400 && carsOf(w, tr).some(q => q.X < (C + 4) * 16); i++) w.step();
  for (const vis of ZOOMS) {
    const c = view(w, C, d.y, vis), q = carsOf(w, tr)[0], at = (...p) => thingAt(w, c, ...p, FINGER);
    assert.equal(at(...toScreen(c, q.X, q.Y, q.Z + 6))?.kind, 'train', `${vis}x`);
    for (const { node: n } of w.trains.switchList()) assert.notEqual(at(...toScreen(c, n.x * 16, n.y * 16, w.map.corner(Math.floor(n.x), Math.floor(n.y)) * 8))?.kind, 'switch', `${vis}x`);
    for (const s of signalSpots(w, c)) assert.equal(at(s.x, s.y)?.kind, 'signal', `${vis}x`);
  }
});

test('a train at a platform opens from end to end, at the rails and at its roof; the platform beside it opens the station', () => {
  for (const loco of ['tank', 'express']) {
    const w = wander(flatWorld(`tapt${loco}`)), y = 30; w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 9999, iron: 9999, coal: 999 }); layPath(w.track, { x: 12, y, side: 2, h: 0, z: w.map.corner(12, y) * 4 }, '26S');
    if (loco !== 'tank') w.builder.plans(loco); const s = w.builder.station(w.stations.plan({ x: 24, y, cls: 'station' })), d = w.builder.depot(12, y), r = w.trains.buy(d.id, loco, ['coach', 'coach']), tr = w.trains.list.get(r.id); assert.ok(s.id && tr, r.why);
    for (let i = 0; i < 3000 && !(tr.wait > 0 && tr.station); i++) w.step(); assert.equal(tr.station, s.id);
    for (const vis of ZOOMS) { const c = view(w, 24, y, vis); for (const q of carsOf(w, tr)) for (const f of [-0.9, -0.5, 0, 0.5, 0.9]) for (const up of [0, 6, 11]) assert.equal(thingAt(w, c, ...toScreen(c, q.X + Math.cos(q.th) * q.len * 8 * f, q.Y, q.Z + up), FINGER)?.of, tr, `${loco} ${vis}x, ${q.model} at ${f}, ${up} up`); }
    const b = w.stations.building(s).tiles[0], c = view(w, 24, y, 2); assert.equal(thingAt(w, c, ...toScreen(c, (b[0] + 0.5) * 16, (b[1] + 0.5) * 16, w.map.corner(...b) * 8 + 8), FINGER)?.of, s);
  }
});

test('a station opens by its platforms and building; open ground further off is nothing', () => {
  const w = flatWorld('tapst'); layPath(w.track, { x: 20, y: 30, side: 2, h: 0, z: w.map.corner(20, 30) * 4 }, '14S'); const p = w.stations.plan({ x: 26, y: 30, cls: 'station' }), s = w.builder.station(p); assert.ok(s.id, s.why);
  const b = w.stations.building(s).tiles[0];
  for (const vis of ZOOMS) { const c = view(w, 26, 30, vis); for (const [x, y] of [[26, 30], b]) for (const up of [0, 8]) assert.equal(thingAt(w, c, ...toScreen(c, (x + 0.5) * 16, (y + 0.5) * 16, w.map.corner(x, y) * 8 + up), FINGER)?.of, s, `${vis}x at ${x},${y}`); }
  const c = view(w, 26, 30, 2); assert.equal(thingAt(w, c, ...toScreen(c, 26 * 16, 40 * 16, w.map.corner(26, 40) * 8), FINGER), null);
});
