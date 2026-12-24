// The farms at work (PLAN §79): decoration that follows from the map and the tick alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../sim/gen/index.js';
import { TICKS_PER_MONTH as M, TICKS_PER_YEAR as Y, lightHour } from '../../sim/clock.js';
import { GROUND, TILE } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { planFarm, tripsOf, crewsAt, workOn, JOBS } from '../../render/farms/plan.js';
import { along } from '../../render/farms/ground.js';
import { Farms } from '../../render/farms/index.js';

const TOP = 0.8;      // units a tick on the way
const map = generate(256, '7'), farm = map.sites.farms[2], plan = planFarm(map, farm), ORDER = { 0: ['sow', 'reap', 'straw'], 1: ['mow', 'hay', 'plough'] };

test('farms: the same map gives the same year, and every farm finds a stand and its fields', () => {
  const again = planFarm(generate(256, '7'), farm), key = p => [0, 1].flatMap(o => tripsOf(p, o).map(t => [t.job.kind, t.t0, t.t3, t.path.length, t.stand]));
  assert.deepEqual(key(plan), key(again)); assert.equal(plan.fields.length, 2); assert.equal(plan.stands.length, 2);
  for (const f of map.sites.farms) { const p = planFarm(map, f); assert.ok(p.stands.length >= 1, `farm ${f.id} has a stand`); }
});

test('farms: each field gets its jobs in order, whole, within the year', () => {
  for (const odd of [0, 1]) {
    const trips = tripsOf(plan, odd); assert.ok(trips.at(-1).t3 < Y);
    for (const q of plan.fields) {
      const role = (q.id + odd) % 2, own = trips.filter(t => t.field === q), kinds = [...new Set(own.map(t => t.job.kind))]; assert.deepEqual(kinds, ORDER[role]);
      for (const k of kinds) { const t = own.filter(t => t.job.kind === k); assert.equal(t[0].done, 0); assert.ok(t.at(-1).last); t.slice(1).forEach((b, i) => assert.equal(b.done, t[i].stop)); }
    }
    trips.slice(1).forEach((t, i) => assert.ok(t.t0 >= trips[i].t3, 'one trip at a time'));
  }
});

test('farms: out by daylight, home at night, never a jump', () => {
  for (const f of map.sites.farms.slice(0, 4)) {
    const p = planFarm(map, f); let last = null;
    for (let t = 0; t < 2 * Y; t += 5) for (const c of crewsAt(p, t)) {
      const h = lightHour(t); if (c.moving) assert.ok(h > 5 && h < 21.5, `farm ${f.id} works at ${h.toFixed(1)}`);
      if (!c.trip || c.combine) continue; const at = along(c.trip.path, c.s); if (last && last.trip === c.trip) { const d = Math.hypot(at[0] - last.at[0], at[1] - last.at[1]); assert.ok(d < 5 * TOP + 0.6, `a jump of ${d.toFixed(1)} at ${t}, farm ${f.id}`); }; last = { trip: c.trip, at };
    }
    for (const o of [0, 1]) for (const r of tripsOf(p, o)) { const a = along(r.path, r.s0), b = along(r.path, r.path.length); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1, 'it ends where it began'); }
  }
});

test('farms: what is done on a field only grows, and is whole after the harvest', () => {
  const q = plan.fields.find(q => workOn(plan, q, 100).corn); let was = -1;
  for (let t = 0; t < Y; t += 40) { const v = workOn(plan, q, t).did.reap; assert.ok(v >= was); was = v; } assert.equal(was, Infinity);
  assert.notEqual(workOn(plan, q, Y + 100).corn, true, 'the fields change places each year'); assert.equal(JOBS.length, 6);
});

test('farms: a field drawn bit by bit equals one drawn at once, on every farm', () => {
  const all = [-1e7, -1e7, 1e7, 1e7]; let n = 0;
  for (const f of map.sites.farms) {
    const plan = planFarm(map, f), r = tripsOf(plan, plan.id & 1).find(t => t.job.kind === 'reap'), end = r.t1 + (r.t2 - r.t1) * 0.7, run = ticks => { const F = new Farms(map); F.inView = () => [f]; for (const t of ticks) { do F.update(t, all, 1); while (F.waiting); } return F; };
    const month = Math.floor(end / M * 6) / 6 * M, a = run(Array.from({ length: 60 }, (_, i) => Math.max(r.t0, month) + (end - Math.max(r.t0, month)) * i / 59)), b = run([end]);
    for (const i of plan.fields.keys()) { const p = a.shown[0].fields[i].patch, q = b.shown[0].fields[i].patch; assert.deepEqual(p.m, q.m); assert.deepEqual(p.pic(1).m, q.pic(1).m, `farm ${f.id}, field ${i}`); n++; }
  }
  assert.ok(n >= 8);
});

test('farms: a track across a field takes that ground from it', () => {
  const m = generate(256, '7'), q = planFarm(m, farm).fields[0], F = new Farms(m), x = farm.x + q.x + 2, y = farm.y + q.y + 1; const before = F.get(farm); m.ground[y * m.w + x] = GROUND.grass; m.changed?.(x, y, x, y);
  const p = planFarm(m, farm); assert.ok(!p.fields.some(v => x - farm.x >= v.x && x - farm.x < v.x + v.w && y - farm.y >= v.y && y - farm.y < v.y + v.h)); assert.ok(before.plan && TILE === 16);
});

test('farms: drawing them leaves the game as it is', () => {
  const make = () => new World({ seed: '7', size: 128 }), a = make(), b = make(), F = new Farms(b.map), all = [-1e7, -1e7, 1e7, 1e7];
  for (let i = 0; i < 300; i++) { a.step(); b.step(); if (i % 50 === 0) F.update(b.tick, all, 1); } assert.equal(a.hash(), b.hash());
});
