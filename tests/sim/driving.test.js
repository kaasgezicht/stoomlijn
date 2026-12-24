// Driving a train by hand (V4, PLAN §67): the levers, stopping at a platform for the fares, the way at a switch, backwards; what
// is safe stays so whatever the driver does (random driving among other trains); a save holds it; handed back it goes on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { Rng } from '../../sim/rng.js';
import { readSave, SAVE_VERSION } from '../../sim/save.js';
import { flatWorld, lay, randomLayout, touching } from './layouts.js';

const steps = (w, n, f = () => false) => { let i = 0; for (; i < n && !f(); i++) w.step(); return i; };
const head = tr => tr.path[tr.path.length - 1];
function line(name = 'drive', len = 90) {
  const w = flatWorld(name); lay(w, 5, 40, 2, 0, `${len}S`);
  const d = w.stations.addDepot(5, 40), a = w.stations.add(20, 40, 4), b = w.stations.add(60, 40, 4);
  const tr = w.trains.buy(d.id, 'mixed', ['coach', 'coach']); assert.ok(tr.id, tr.why);
  return { w, d, a, b, tr, D: w.driving };
}
/** Drive to the next station and stop there: full steam, then the brake when it is time. */
function driveTo(w, tr, id) {
  const D = w.driving; D.set(tr, 'brake', 0); D.set(tr, 'reg', 4);
  steps(w, 3000, () => { const s = D.look(tr).station; if (s?.id === id && s.at < D.brakingTiles(tr) + 1.2) { D.set(tr, 'reg', 0); D.set(tr, 'brake', 3); } return tr.station === id && tr.wait > 0; });
  return tr.station === id;
}

test('the levers: regulator, coasting, brake; it stops nowhere by itself', () => {
  const { w, tr, a, D } = line(); D.take(tr); assert.equal(D.current, tr);
  steps(w, 50); assert.equal(tr.v, 0, 'nothing happens with the regulator shut'); assert.equal(tr.res.length, 0, 'and it keeps no track from others');
  const after = n => { const { w, tr, D } = line(); D.take(tr); D.set(tr, 'reg', n); steps(w, 40); return tr.v; };
  assert.ok(after(1) > 0 && after(2) > after(1) && after(4) > after(2), 'more steam, more speed');
  D.set(tr, 'reg', 4); steps(w, 200, () => head(tr).x > 26); assert.ok(head(tr).x > 26 && tr.v > 5, 'past the station without a stop'); assert.equal(tr.station, 0); void a;
  D.set(tr, 'reg', 0); const v = tr.v; steps(w, 20); assert.ok(tr.v < v && tr.v > v * 0.7, 'it coasts');
  D.set(tr, 'brake', 1); const v1 = tr.v; steps(w, 5); const soft = v1 - tr.v; D.set(tr, 'brake', 3); const v2 = tr.v; steps(w, 5); assert.ok(v2 - tr.v > soft * 1.8, 'the brake harder');
  steps(w, 100); assert.equal(tr.v, 0); D.set(tr, 'reg', 9); D.set(tr, 'brake', -4); assert.deepEqual([tr.drive.reg, tr.drive.brake], [4, 0]);
});

test('stop at a platform: people get off and on, the fares are paid; off the platform nothing happens', () => {
  const { w, tr, a, b, D } = line(); D.take(tr); w.orders.set(tr, [{ id: b.id, mode: 'auto' }, { id: a.id, mode: 'auto' }]);
  assert.ok(driveTo(w, tr, a.id)); assert.ok(tr.wait > 0, 'the doors are open');
  assert.equal(tr.orders[tr.at].id, a.id, 'its route goes on from here'); steps(w, 500, () => tr.wait === 0); steps(w, 2);
  assert.equal(tr.orders[tr.at].id, b.id); assert.equal(tr.wait, 0, 'one call, not another'); steps(w, 60); assert.equal(tr.wait, 0);
  w.passengers.riders.set(tr.id, [{ n: 30, f: 0, from: a.id, t: w.tick, stops: 1, to: null }]); const paid = () => w.money.trains.get(tr.id)?.year.income || 0, had = paid();
  assert.ok(driveTo(w, tr, b.id)); assert.ok(paid() > had, 'the fares'); assert.equal(D.current, tr);
  steps(w, 500, () => tr.wait === 0); D.set(tr, 'brake', 0); D.set(tr, 'reg', 4); steps(w, 40, () => head(tr).x > 72); D.set(tr, 'reg', 0); D.set(tr, 'brake', 3); steps(w, 120); assert.equal(tr.v, 0); assert.equal(tr.wait, 0, 'out on the line: no doors');
});

test('backwards: standing at once, on the move it stops first and then turns; the end of the track is not passed', () => {
  const { w, tr, D } = line(); D.take(tr); D.set(tr, 'reg', 4); steps(w, 60); assert.ok(tr.v > 3);
  const x = head(tr).x; assert.equal(D.reverse(tr), 'soon'); assert.equal(tr.flip, false, 'not on the move'); assert.deepEqual([tr.drive.reg, tr.drive.brake], [0, 3]); steps(w, 200, () => tr.flip); assert.ok(tr.flip && tr.v === 0 && head(tr).x < x + 8, 'it stops and turns'); assert.deepEqual([tr.drive.reg, tr.drive.brake, tr.drive.turn], [0, 0, false]);
  assert.equal(D.reverse(tr), 'now'); assert.equal(tr.flip, false); D.set(tr, 'reg', 4); steps(w, 30); assert.equal(D.reverse(tr), 'soon'); assert.equal(D.reverse(tr), 'off'); D.reverse(tr); D.set(tr, 'reg', 4); assert.equal(tr.drive.turn, false, 'steam again: not after all'); D.set(tr, 'brake', 0);
  steps(w, 2000, () => tr.v === 0); assert.equal(head(tr).x, 94, 'at the very end'); assert.equal(tr.drive.guard, 'end'); assert.equal(tr.turn, false, 'it does not turn by itself');
  assert.equal(D.reverse(tr), 'now'); assert.equal(tr.flip, true); D.set(tr, 'reg', 4); D.set(tr, 'brake', 0); steps(w, 100); assert.ok(head(tr).x < 90 && w.trains.speedKmh(tr) <= 45.01, 'back, tender first');
  D.set(tr, 'reg', 0); D.set(tr, 'brake', 3); steps(w, 200, () => tr.v === 0); tr.wait = 20; assert.equal(D.reverse(tr), 'soon', 'with the doors open'); steps(w, 30); assert.equal(tr.flip, false, 'turned once they are shut');
});

test('the way at the next switch: chosen in time, refused when it is too late', () => {
  const go = (dir, late) => {
    const w = flatWorld('switch'); lay(w, 5, 40, 2, 0, '90S'); lay(w, 50, 40, 2, 0, 'R 20S'); const d = w.stations.addDepot(5, 40), tr = w.trains.buy(d.id, 'tank', []), D = w.driving; D.take(tr); D.set(tr, 'reg', 4);
    if (late) steps(w, 900, () => D.look(tr).sw.at < 1); else steps(w, 10);
    const sw = D.look(tr).sw; assert.deepEqual(sw.ways.map(o => o.dir), [0, 1]); const was = sw.dir, r = D.choose(tr, dir);
    if (!late && r === null) assert.equal(D.look(tr).sw.dir, dir); assert.equal(D.choose(tr, -1), 'none');
    steps(w, 600, () => head(tr).x > 62 || head(tr).y > 48); return [r, was, head(tr).y > 40 ? 1 : 0];
  };
  assert.deepEqual(go(1, false).filter((_, i) => i !== 1), [null, 1]); assert.deepEqual(go(0, false).filter((_, i) => i !== 1), [null, 0]);
  const [, was] = go(0, false), [r, , took] = go(1 - was, true); assert.equal(r, 'late'); assert.equal(took, was, 'the way it was set');
});

test('a red signal and a train ahead stop it, whatever the levers say', () => {
  const { w, d, tr, D } = line('red'); D.take(tr); D.set(tr, 'reg', 4); steps(w, 2000, () => head(tr).x > 50); D.set(tr, 'reg', 0); D.set(tr, 'brake', 3); steps(w, 200, () => tr.v === 0); D.give(tr); tr.hold = true;
  w.signals.add(35, 40, 0, 0, 'block'); const o = w.trains.buy(d.id, 'mixed', ['coach']); D.take(o); D.set(o, 'reg', 4); steps(w, 1500);
  const see = D.look(o); assert.equal(o.v, 0); assert.equal(o.atRed || see.end !== null || head(o).x < 60, true); assert.ok(['signal', 'train'].includes(o.drive.guard), o.drive.guard); assert.equal(o.behind, tr.id); assert.equal(touching(w).length, 0);
});

test('driven at random among other trains: nothing ever touches, and a save goes on the same', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { w, run } = randomLayout(seed, 6, seed % 2 ? 6 : 0), r = new Rng(`driver ${seed}`), D = w.driving; let id = 0, far = 0, twin = null;
    const drive = (w, a, k) => { const D = w.driving, tr = D.current || [...w.trains.list.values()][k % Math.max(1, w.trains.list.size)]; if (!tr) return; if (!tr.drive) D.take(tr);
      if (a < 0.3) { D.set(tr, 'reg', k % 5); D.set(tr, 'brake', 0); } else if (a < 0.45) { D.set(tr, 'reg', 0); D.set(tr, 'brake', 1 + k % 3); } else if (a < 0.7) D.choose(tr, k % 3 - 1); else if (a < 0.8) D.reverse(tr); else if (a < 0.82) D.give(tr); };
    run(9000, () => {
      if (twin) twin.step();
      if (w.tick % 30 === 0) { const a = r.next(), k = Math.floor(r.next() * 60); drive(w, a, k); if (twin) drive(twin, a, k); }
      if (D.current) { far += D.current.lastMove; id = D.current.id; }
      if (w.tick % 7 === 0) assert.deepEqual(touching(w), [], `layout ${seed}, step ${w.tick}`);
      if (w.tick === 6000) twin = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), w.map);
      if (twin && w.tick === 6800) { assert.equal(JSON.stringify(twin.toSave().game.rail), JSON.stringify(w.toSave().game.rail), `layout ${seed}: the saved game`); twin = null; }
    });
    assert.ok(id && far > 100, `layout ${seed}: it got about (${far.toFixed(0)} tiles)`);
  }
});

test('handed back it goes on by its route; taken over on the move it runs on; one driver at a time', () => {
  const { w, d, tr, a, b, D } = line(); w.orders.set(tr, [{ id: a.id, mode: 'auto' }, { id: b.id, mode: 'auto' }]); steps(w, 60, () => tr.v > 6); const v = tr.v;
  D.take(tr); assert.equal(tr.drive.reg, 2); steps(w, 3); assert.ok(tr.v > v * 0.8, 'no jerk');
  D.give(tr); assert.equal(tr.drive, null); const seen = new Set(); steps(w, 4000, () => { if (tr.station) seen.add(tr.station); return seen.size === 2; }); assert.equal(seen.size, 2);
  steps(w, 3000, () => head(tr).x > 40); const o = w.trains.buy(d.id, 'tank', []); assert.ok(o.id, o.why); D.take(tr); D.take(o); assert.equal(D.current, o); assert.equal(tr.drive, null);
});

test('a save from before has no driver; a new one keeps the levers', () => {
  const { w, tr, D } = line(); D.take(tr); D.set(tr, 'reg', 3); steps(w, 30); const s = JSON.parse(JSON.stringify(w.toSave())); assert.equal(s.v, SAVE_VERSION);
  const back = World.fromSave(s, w.map); assert.deepEqual(back.driving.current.drive, tr.drive); assert.equal(back.trains.list.get(tr.id).v, tr.v);
  const old = JSON.parse(JSON.stringify(s)); old.v = 34; for (const t of old.game.rail.trains.trains) delete t.drive; assert.equal(readSave(old).game.rail.trains.trains[0].drive, null);
});
