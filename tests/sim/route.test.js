// C5: the Route tool finds a line from a start to an end (sim/build/route.js, routesteps.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap, FLAG } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { generate } from '../../sim/gen/index.js';
import { routeSteps, routeStarts, routeArea, routeLegs, routeGoal, finishRoute } from '../../sim/build/routesteps.js';
import { cutRoute, RouteMap } from '../../sim/build/routemap.js';
import { planPieces } from '../../sim/build/pieces.js';
import { layPath } from '../../sim/track/lay.js';
import { PIECES, MID } from '../../sim/track/bits.js';
import { ROUTE_PREFS } from '../../sim/build/prefs.js';

/** A world whose land height (levels) at corner (x, y) is f(x, y); water where wet(x, y). */
function world(f = () => 4, size = 96, wet = null) {
  const map = new TileMap(size, size);
  for (let y = 0; y <= size; y++) for (let x = 0; x <= size; x++) map.heights[y * map.vw + x] = f(x, y);
  if (wet) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (wet(x, y)) map.flags[y * size + x] |= FLAG.water;
  return new World('route', { map });
}
/** Plan and check a route's steps: { plan, check }. */
function plan(w, r) {
  const p = planPieces(w.track, r.head, r.steps);
  return { plan: p, check: w.builder.check(p.pieces, p.spans) };
}
const spans = r => r.steps.filter(s => s.span);
const length = p => p.pieces.reduce((a, q) => a + PIECES[q.p].len, 0);

test('on flat land a route is about as short as the straight line, green, and builds', () => {
  const w = world(), r = routeSteps(w.track, { x: 10, y: 10, ground: true }, { x: 60, y: 40, track: false });
  assert.equal(r.error, null);
  const { plan: p, check: c } = plan(w, r);
  assert.equal(c.status, 'green', JSON.stringify(c.reasons));
  const straight = Math.hypot(50, 30);
  assert.ok(length(p) < straight * 1.15, `${length(p).toFixed(1)} tiles for ${straight.toFixed(1)}`);
  assert.equal(w.builder.build(p.pieces, p.spans).status, 'green');
});

test('from a ring it extends the line, and it joins track at the end with a switch', () => {
  const w = world();
  layPath(w.track, { x: 10, y: 20, side: 2, h: 0, z: 16 }, 'S'.repeat(10).split(''));     // a line along y = 20
  layPath(w.track, { x: 40, y: 50, side: 3, h: 2, z: 16 }, 'S'.repeat(20).split(''));     // and one along x = 40
  const ring = { x: 20, y: 20, side: 2, h: 0, z: 16 };
  const r = routeSteps(w.track, ring, { x: 40, y: 60, track: true });
  assert.equal(r.error, null);
  assert.ok(r.joined, 'joins the second line');
  const { plan: p, check: c } = plan(w, r);
  assert.notEqual(c.status, 'red', JSON.stringify(c.reasons));
  w.builder.build(p.pieces, p.spans);
  const kinds = [...w.graph.nodes.values()].map(n => n.kind);
  assert.ok(kinds.includes('switch'), kinds.join(' '));
});

test('a line in the way is crossed flat on a diamond (90 degrees)', () => {
  const w = world();
  layPath(w.track, { x: 5, y: 30, side: 2, h: 0, z: 16 }, 'S'.repeat(80).split(''));      // a long line across
  const r = routeSteps(w.track, { x: 40, y: 10, ground: true }, { x: 40, y: 50, track: false });
  assert.equal(r.error, null);
  const { plan: p, check: c } = plan(w, r);
  assert.notEqual(c.status, 'red', JSON.stringify(c.reasons));
  assert.ok(p.pieces.some(q => q.y === 30 && q.p === 1), 'a Y piece on the line\'s row');
  w.builder.build(p.pieces, p.spans);
  const kinds = [...w.graph.nodes.values()].map(n => n.kind);       // a diamond is no node: two lines, four ends
  assert.deepEqual(kinds, ['end', 'end', 'end', 'end'], kinds.join(' '));
});

test('a river is bridged straight across', () => {
  const w = world(() => 4, 96, x => x >= 44 && x <= 47);
  const r = routeSteps(w.track, { x: 20, y: 30, ground: true }, { x: 70, y: 34, track: false });
  assert.equal(r.error, null);
  assert.ok(spans(r).some(s => s.span === 'bridge'), r.steps.map(s => s.span || s[0]).join(' '));
  assert.notEqual(plan(w, r).check.status, 'red');
});

// a mountain between start and end: a cone of 20 levels on land at 4
const cone = (cx, cy, r) => (x, y) => Math.round(4 + Math.max(0, 20 * (1 - Math.hypot(x - cx, y - cy) / r)));

test('the four preferences over the same mountain', () => {
  const w = world(cone(48, 48, 22)), out = {};
  for (const pref of ROUTE_PREFS) {
    const r = routeSteps(w.track, { x: 10, y: 48, ground: true }, { x: 86, y: 48, track: false }, pref);
    assert.equal(r.error, null, pref);
    const { plan: p, check: c } = plan(w, r);
    assert.notEqual(c.status, 'red', `${pref}: ${JSON.stringify(c.reasons)}`);
    out[pref] = { len: length(p), tunnel: spans(r).some(s => s.span === 'tunnel'), longest: Math.max(0, ...spans(r).map(s => s.n)), cost: c.cost.total };
  }
  assert.ok(out.tunnels.tunnel, `Tunnels goes through (${JSON.stringify(out.tunnels)})`);
  assert.ok(out.ground.longest <= 4, `Follow ground has only short spans (${JSON.stringify(out.ground)})`);
  assert.ok(out.ground.len > out.direct.len, `Follow ground winds more than Direct (${out.ground.len.toFixed(1)} vs ${out.direct.len.toFixed(1)})`);
  assert.ok(out.direct.len <= Math.min(out.cheapest.len, out.ground.len) + 0.5, `Direct is the shortest (${JSON.stringify(out)})`);
  assert.ok(out.cheapest.cost <= Math.min(out.direct.cost, out.tunnels.cost) * 1.05, `Cheapest costs least (${JSON.stringify(out)})`);
});

test('a waypoint pulls the line through it; too far says so; walled in says no route', () => {
  const w = world();
  const r = routeSteps(w.track, { x: 10, y: 10, ground: true }, { x: 60, y: 10, track: false }, 'cheapest', [{ x: 35, y: 40 }]);
  assert.equal(r.error, null);
  const p = planPieces(w.track, r.head, r.steps);
  assert.ok(p.pieces.some(q => q.x === 35 && q.y === 40), 'through the waypoint');
  assert.equal(routeSteps(w.track, { x: 1, y: 1, ground: true }, { x: 500, y: 500, track: false }).error, 'route-far');
  // the goal on an island in a wide lake (wider than the longest bridge)
  const lake = world(() => 4, 96, (x, y) => Math.hypot(x - 60, y - 60) < 30 && Math.hypot(x - 60, y - 60) > 2);
  const r2 = routeSteps(lake.track, { x: 10, y: 10, ground: true }, { x: 60, y: 60, track: false });
  assert.ok(/^route-|^draw-/.test(r2.error || '') || plan(lake, r2).check.status === 'red', `${r2.error}`);
});

test('the cut-out map answers like the world', () => {
  const w = world(cone(30, 30, 10)), cut = new RouteMap(cutRoute(w.track, 10, 12, 50, 44));
  for (const [x, y] of [[10, 12], [30, 30], [50, 44], [22, 40]]) {
    assert.equal(cut.corner(x, y), w.map.corner(x, y));
    assert.equal(cut.flagsAt(x, y), w.map.flagsAt(x, y));
  }
  assert.ok(!cut.inside(9, 20) && cut.inside(10, 20) && !cut.inside(51, 20));
});

test('50 random routes on 3 generated worlds: a route or a clear reason, quick on average', () => {
  let n = 0, ok = 0, ms = 0;
  const seeds = ['s1', 's2', 'hills'], per = [17, 17, 16];
  seeds.forEach((seed, si) => {
    const map = generate(384, seed), w = new World(seed, { map }); Object.assign(w.stores.have, { wood: 1e5, iron: 1e5 });
    let s = si * 7919 + 1;
    const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const dry = () => { for (;;) { const x = 10 + Math.floor(rnd() * 364), y = 10 + Math.floor(rnd() * 364); if (!(map.flagsAt(x, y) & (FLAG.water | FLAG.built | FLAG.site))) return { x, y }; } };
    for (let i = 0; i < per[si]; i++) {
      const a = dry(), b = dry(), t0 = performance.now();
      const r = routeSteps(w.track, { ...a, ground: true }, { ...b, track: false }, ROUTE_PREFS[i % 4]);
      ms += performance.now() - t0; n++;
      if (r.error) { assert.match(r.error, /^route-|^draw-|^height$/, `${seed} ${i}`); continue; }
      const { plan: p, check: c } = plan(w, r);
      assert.ok(!p.error, `${seed} ${i}: ${p.error}`);
      if (c.status === 'red') assert.ok(c.reasons.length, 'red says why');
      else ok++;
    }
  });
  assert.equal(n, 50);
  assert.ok(ok >= 42, `${ok} of 50 can be built`);
  assert.ok(ms / n < 2000, `average ${(ms / n).toFixed(0)} ms`);
});

test('the search in parts (as the worker runs it) gives the same line', () => {
  const w = world(cone(40, 30, 12)), start = { x: 10, y: 30, ground: true }, goal = { x: 70, y: 32, track: false };
  const rm = new RouteMap(cutRoute(w.track, ...routeArea(start, [goal])));
  const legs = routeLegs(rm, routeStarts(w.track, start), [goal], 'cheapest');
  const whole = routeSteps(w.track, start, goal, 'cheapest');
  assert.equal(legs.error, null);
  assert.equal(legs.moves.length, whole.steps.reduce((a, s) => a + (s.span ? s.n : 1), 0));
  assert.ok(MID && PIECES);
});

test('Cross lines off: round the end of the line in the way; no way round is no route', () => {
  const go = (w, cross) => { const start = { x: 40, y: 10, ground: true }, pts = [{ x: 40, y: 50, track: false }], rm = new RouteMap(cutRoute(w.track, ...routeArea(start, pts))); return finishRoute(w.track, routeLegs(rm, routeStarts(w.track, start), pts, 'cheapest', null, null, cross), 'cheapest'); };
  const w = world(); layPath(w.track, { x: 20, y: 30, side: 2, h: 0, z: 16 }, 'S'.repeat(30).split(''));
  const over = plan(w, go(w, true)), round = plan(w, go(w, false));
  assert.ok(over.plan.pieces.some(q => q.y === 30 && q.x >= 20 && q.x < 50)); assert.notEqual(round.check.status, 'red', JSON.stringify(round.check.reasons));
  assert.ok(!round.plan.pieces.some(q => w.track.bitsAt(q.x, q.y)), 'touches no other track'); assert.ok(length(round.plan) > length(over.plan));
  const wall = world(); layPath(wall.track, { x: 1, y: 30, side: 2, h: 0, z: 16 }, 'S'.repeat(94).split('')); assert.equal(go(wall, false).error, 'route-none'); assert.equal(go(wall, true).error, null);
});

test('to a station: it joins at the nearest end of the platform, and never runs through one', () => {
  const w = world(); layPath(w.track, { x: 40, y: 50, side: 2, h: 0, z: 16 }, 'S'.repeat(8).split(''));
  const s = w.stations.add(43, 50, 8); assert.equal(s.len, 8);
  for (const [from, end] of [[{ x: 12, y: 30 }, 40], [{ x: 80, y: 30 }, 47]]) {
    const g = routeGoal(w, 44, 50, from); assert.deepEqual(g, { x: end, y: 50, track: true });
    const r = routeSteps(w.track, { ...from, ground: true }, g); assert.equal(r.error, null); assert.ok(r.joined);
    const c = plan(w, r).check; assert.notEqual(c.status, 'red', JSON.stringify(c.reasons));
  }
  const r = routeSteps(w.track, { x: 44, y: 30, ground: true }, { x: 44, y: 70, track: false }), p = plan(w, r);
  assert.ok(!p.plan.pieces.some(q => w.stations.stationAt(q.x, q.y))); assert.notEqual(p.check.status, 'red', JSON.stringify(p.check.reasons));
});
