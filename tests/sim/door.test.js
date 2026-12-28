// In and out through the door of a depot (PLAN §122.5): a train rolls in from where it stopped, its track comes free behind it, and rolls out the same way; all eight
// ways a depot can face, short and long trains, forwards and backwards; saved halfway it goes on; and what the drawing cuts off (render/doorcut.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { headingOut } from '../../sim/track/bits.js';
import { STOCK } from '../../sim/data.js';
import { pointBack, held } from '../../sim/rail/path.js';
import { DOOR_MS } from '../../sim/rail/storage.js';
import { carsOf, depotPart } from '../../render/trains.js';
import { before, cutEntry } from '../../render/doorcut.js';
import { drawLive } from '../../render/live.js';
import { touching } from './layouts.js';

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
const again = w => World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map);
const place = (w, tr, back) => pointBack(w.track, tr, back).slice(0, 2).map(v => v / 16);
/** A line of n tiles from the middle of a level map at heading h (0 to 7), a depot at its start. */
function line(h = 0, n = 45) {
  const map = new TileMap(192, 192); map.heights.fill(4); map.sites = { villages: [], industries: [] };
  const w = new World('door', { map }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
  // the line goes east, then turns to h, so that its far end faces the other way: that end carries the depot
  const turns = h > 4 ? 'L '.repeat(8 - h) : 'R '.repeat(h); layPath(w.track, { x: 90, y: 96, side: 2, h: 0, z: 16 }, `8S ${turns} ${n}S`);
  const end = w.stations.depotEnds().map(e => ({ e, ...w.stations.planDepot(...e.from) })).sort((a, b) => Math.hypot(b.x - 90, b.y - 96) - Math.hypot(a.x - 90, a.y - 96))[0], d = w.stations.addDepot(end.x, end.y); assert.ok(d.id, d.why);
  return { w, d, face: headingOut(d.p, d.out) };
}
/** Every step on the way through the door: the train moves on evenly, holds no more than it needs, touches nobody. */
function watch(w, tr, until) {
  let last = null, n = 0; const free = [];
  run(w, 3000, () => {
    if (until()) return true; n++; const p = place(w, tr, tr.len / 2); if (last) assert.ok(Math.hypot(p[0] - last[0], p[1] - last[1]) < DOOR_MS * 0.4 / 16 + 0.02, `no jump (${last} ${p})`); last = p;
    assert.ok(!touching(w).length); free.push(tr.path.length - held(tr)); return false;
  });
  assert.ok(n < 3000, 'it gets through'); return { n, free };
}

test('depots that face all eight ways, short and long trains: in by the door and out again', () => {
  const seen = new Set();
  for (let h = 0; h < 8; h++) for (const [loco, wagons] of [['crane', []], ['mixed', Array(STOCK.maxWagons).fill('longTimber')]]) {
    const { w, d, face } = line(h), t = w.trains.buy(d.id, loco, wagons); assert.ok(t.id, `${h} ${t.why}`); seen.add(face);
    w.orders.toDepot(t); assert.ok(t.inside > 0 && t.v > 0 && t.flip, 'it stood before the door: it backs in at once'); const a = watch(w, t, () => w.storage.has(t));
    assert.ok(a.free[0] >= a.free.at(-1) && a.free.at(-1) <= 3, `the track comes free as it goes in (${a.free[0]} .. ${a.free.at(-1)})`); for (let i = 1; i < a.free.length; i++) assert.ok(a.free[i] <= a.free[i - 1]);
    assert.equal(w.trains.occ.size, 0); assert.equal(w.storage.send(t), null); const o = w.trains.list.get(t.id); assert.ok(Math.abs(o.inside + o.len) < 1e-9, 'all of it is in there still');
    const X = place(w, o, 0); assert.ok(Math.hypot(X[0] - d.x - 0.5, X[1] - d.y - 0.5) < 1, 'its engine at the back wall'); watch(w, o, () => !o.inside);
    assert.equal(o.v, 0); assert.ok(!o.flip && w.trains.inDepot(o)?.id === d.id); const twin = w.trains.place({ ...o }, d, true); assert.deepEqual([o.path, o.d], [twin.path, twin.d], 'it stands where it stood at once before');
  }
  assert.equal(seen.size, 8, [...seen].join());
});

test('it comes in from the line forwards without a stop before the wall; the next one follows it', () => {
  const { w, d } = line(0, 60), s = [w.stations.add(110, 96, 4), w.stations.add(125, 96, 4)], go = () => { const t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); assert.ok(t.id, t.why); w.orders.set(t, s.map(q => ({ id: q.id }))); return t; }; assert.ok(s.every(q => q.id), s.map(q => q.why).join());
  const far = t => Math.hypot(t.path.at(-1).x - d.x, t.path.at(-1).y - d.y), a = go(); run(w, 4000, () => far(a) > 30); const b = go(); run(w, 4000, () => far(b) > 14); w.orders.toDepot(b); w.orders.toDepot(a);
  let slow = 99, both = 0; run(w, 9000, () => { assert.ok(!touching(w).length); if (b.inside > 0) slow = Math.min(slow, b.v); if (b.inside > 0 && a.v > 1) both++; return w.storage.has(a) && w.storage.has(b); });
  assert.ok(w.storage.has(a) && w.storage.has(b)); assert.ok(slow >= DOOR_MS - 1e-9, `${slow}`); assert.ok(both > 5, 'the other one is on its way behind it already');
});

test('saved halfway in and halfway out it goes on the same; sent back while it comes out it goes in again', () => {
  const { w, d } = line(2), t = w.trains.buy(d.id, 'tank', ['coach', 'coach', 'coach']); w.orders.toDepot(t); run(w, 30); assert.ok(t.inside > 0.5 && t.inside < t.len);
  let v = again(w); for (const q of [w, v]) run(q, 200); assert.equal(v.hash(), w.hash()); assert.ok(v.storage.has(v.trains.get(t.id)));
  w.storage.send(t); run(w, 30); const o = w.trains.list.get(t.id); assert.ok(o.inside < -0.5); v = again(w); for (const q of [w, v]) run(q, 200); assert.equal(v.hash(), w.hash()); assert.equal(o.inside, 0);
  w.orders.toDepot(o); run(w, 200, () => w.storage.has(o)); w.storage.send(o); run(w, 25); const p = w.trains.list.get(t.id), was = place(w, p, 0), tail = -p.inside; w.orders.toDepot(p); assert.equal(p.inside, tail); const now = place(w, p, p.len); assert.ok(Math.hypot(was[0] - now[0], was[1] - now[1]) < 0.05, 'from where it was'); watch(w, p, () => w.storage.has(p));
  // no driving, turning or selling one on its way in; one bought by the player rolls out, others stand on the line at once
  w.storage.send(p); run(w, 200); const r = w.trains.list.get(t.id); w.orders.toDepot(r); run(w, 5); w.driving.take(r); assert.ok(!r.drive && !w.trains.turnRound(r.id) && !w.trains.sell(r.id)); w.orders.toDepot(r); run(w, 200); assert.ok(w.storage.has(r));
  const n = w.trains.buy(d.id, 'tank', ['coach'], true); assert.equal(n.inside, -n.len); assert.equal(w.trains.inDepot(n)?.id, d.id); assert.equal(w.trains.buy(d.id).why, 'depotBusy'); run(w, 200); assert.equal(n.inside, 0);
});

test('drawing: cars that are inside are left out, one in the door loses what is behind the far wall and nothing else', () => {
  const { w, d } = line(3), t = w.trains.buy(d.id, 'tank', ['coach', 'coach']); w.orders.toDepot(t); let some = 0;
  run(w, 300, () => {
    if (w.storage.has(t)) return true; const cs = carsOf(w, t), p = cs.plane, o = depotPart(w, d); assert.ok(p); assert.ok(before(p, o.X, o.Y) > 0);
    for (const c of cs) { const a = before(p, c.X, c.Y); assert.equal(c.in, a < -c.len * 8 - 3 ? 'gone' : a < c.len * 8 + 3 ? 'cut' : ''); some |= c.in === 'gone' ? 1 : c.in ? 2 : 4; } return false;
  });
  assert.equal(some, 7);
  // a sprite whose pixels lie on level ground, 40 x 40 at 2 pixels a unit; the engine's gear the same way
  const n = 40, S = 2, spr = { w: n, h: n, ox: -n / 2, oy: -n / 2, col: new Uint32Array(n * n).fill(1), dep: new Float32Array(n * n) }; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) spr.dep[y * n + x] = 2 * (y - n / 2 + 0.5) / S;
  for (let k = 0; k < 8; k++) {
    const p = { X: 100, Y: 50, nx: Math.cos(k * Math.PI / 4), ny: Math.sin(k * Math.PI / 4) }, e = cutEntry({ fine: spr, spr: { w: 0 }, gear: () => [], X: 100 + p.nx, Y: 50 + p.ny, Z: 8 }, p); let gone = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x - n / 2 + 0.5) / S, v = (y - n / 2 + 0.5) / S, a = (v + u / 2) * p.nx + (v - u / 2) * p.ny, off = e.fine.dep[y * n + x] === -Infinity; if (Math.abs(a + 1) > 1e-6) assert.equal(off, a < -1, `${k} ${x} ${y}`); gone += off; }
    assert.ok(gone > 100 && gone < n * n - 100);
    const f = { W: n, H: n, FB: new Uint32Array(n * n), FD: new Float32Array(n * n).fill(-1e9) }, part = { x0: -8, x1: 8, y0: -1, y1: 1, z0: 0, z1: 4, f: () => 'm', n: () => [0, 1] };
    drawLive(f, [part], p.nx === 0 ? Math.PI / 2 : 0, n / 2, n / 2, 0, S, { MAT: [{ r: [7, 7] }], MI: { m: 0 } }, null, e.cut); let left = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (f.FB[y * n + x]) { const u = (x - n / 2 + 0.5) / S, v = (y - n / 2 + 0.5) / S, h = v + (f.FD[y * n + x] - 2 * v) / 3; assert.ok(p.nx * (h + u / 2) + p.ny * (h - u / 2) > -1.01 || f.FB[y * n + x] !== 7); left++; }
    assert.ok(left > 20, `${left}`);
  }
});
